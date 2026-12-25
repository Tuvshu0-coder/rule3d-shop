import http from 'node:http';
import { readFileSync, existsSync, writeFileSync, mkdirSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join, extname, normalize, sep } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { randomBytes, randomInt, timingSafeEqual, createHash } from 'node:crypto';

const ROOT = import.meta.dirname, PUB = join(ROOT, 'public');
const DATA = process.env.DATA_DIR || join(ROOT, 'data');
const PORT = process.env.PORT ?? 3000;
export const SHIPPING = 5000;
const STATUSES = ['Төлбөр хүлээгдэж буй', 'Төлөгдсөн', 'Бэлтгэж байна', 'Хүргэлтэд гарсан', 'Хүргэгдсэн', 'Цуцлагдсан'];
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };

mkdirSync(DATA, { recursive: true });
const PW_FILE = join(DATA, 'admin-password.txt');
if (!process.env.ADMIN_PASSWORD && !existsSync(PW_FILE)) writeFileSync(PW_FILE, randomBytes(9).toString('base64url'));
const PASSWORD = process.env.ADMIN_PASSWORD || readFileSync(PW_FILE, 'utf8').trim();

const db = new DatabaseSync(join(DATA, 'shop.db'));
db.exec(`CREATE TABLE IF NOT EXISTS orders(id TEXT PRIMARY KEY, created TEXT, name TEXT, phone TEXT, address TEXT, note TEXT, items TEXT, total INTEGER, status TEXT);
CREATE TABLE IF NOT EXISTS sold(product TEXT PRIMARY KEY, qty INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS messages(id INTEGER PRIMARY KEY, created TEXT, type TEXT, name TEXT, phone TEXT, message TEXT);`);

// products.json holds the stock put on sale; what is left = that number minus units in live orders.
const products = () => {
  const sold = new Map(db.prepare('SELECT product, qty FROM sold').all().map(r => [r.product, r.qty]));
  return JSON.parse(readFileSync(join(PUB, 'products.json'), 'utf8')).map(p => ({ ...p, stock: Math.max(0, p.stock - (sold.get(p.id) || 0)) }));
};
const addSold = db.prepare('INSERT INTO sold VALUES(?,?) ON CONFLICT(product) DO UPDATE SET qty = qty + excluded.qty');
const tx = fn => { db.exec('BEGIN IMMEDIATE'); try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } };

class Bad extends Error { constructor(msg, code = 400) { super(msg); this.code = code; } }
const text = (v, label, max, required = true) => {
  const s = typeof v === 'string' ? v.trim() : '';
  if (required && !s) throw new Bad(`${label} оруулна уу.`);
  if (s.length > max) throw new Bad(`${label} хэт урт байна.`);
  return s;
};
const phoneOf = v => {
  const s = String(v ?? '').replace(/[\s-]/g, '').replace(/^\+?976(?=\d{8}$)/, '');
  if (!/^[5-9]\d{7}$/.test(s)) throw new Bad('Утасны дугаар 8 оронтой байх ёстой.');
  return s;
};

function createOrder(b) {
  const name = text(b.name, 'Нэр', 80), phone = phoneOf(b.phone), address = text(b.address, 'Хаяг', 400), note = text(b.note, 'Тэмдэглэл', 500, false);
  if (!Array.isArray(b.items) || !b.items.length || b.items.length > 50) throw new Bad('Сагс хоосон байна.');
  return tx(() => {
    const all = new Map(products().map(p => [p.id, p])), seen = new Set();
    const items = b.items.map(({ id, qty }) => {
      const p = all.get(id);
      if (!p || seen.has(id)) throw new Bad('Сагсанд буруу бараа байна.');
      seen.add(id);
      if (!Number.isInteger(qty) || qty < 1) throw new Bad('Барааны тоо буруу байна.');
      if (qty > p.stock) throw new Bad(`«${p.name}» барааны үлдэгдэл ${p.stock} байна.`, 409);
      return { id, name: p.name, price: p.price, qty };
    });
    const total = items.reduce((s, i) => s + i.price * i.qty, SHIPPING);
    let id; do id = 'SD-' + randomInt(100000, 1000000); while (db.prepare('SELECT 1 FROM orders WHERE id=?').get(id));
    db.prepare('INSERT INTO orders VALUES(?,?,?,?,?,?,?,?,?)').run(id, new Date().toISOString(), name, phone, address, note, JSON.stringify(items), total, STATUSES[0]);
    for (const i of items) addSold.run(i.id, i.qty);
    return { id, total, status: STATUSES[0] };
  });
}
function setStatus(id, status) {
  if (!STATUSES.includes(status)) throw new Bad('Төлөв буруу байна.');
  tx(() => {
    const o = db.prepare('SELECT status, items FROM orders WHERE id=?').get(id);
    if (!o) throw new Bad('Захиалга олдсонгүй.', 404);
    const was = o.status === 'Цуцлагдсан', now = status === 'Цуцлагдсан';
    if (was && !now) throw new Bad('Цуцлагдсан захиалгыг сэргээх боломжгүй.', 409);
    if (now && !was) for (const i of JSON.parse(o.items)) addSold.run(i.id, -i.qty);
    db.prepare('UPDATE orders SET status=? WHERE id=?').run(status, id);
  });
}

const sha = s => createHash('sha256').update(s).digest();
const isAdmin = req => timingSafeEqual(sha(Buffer.from((req.headers.authorization || '').replace(/^Basic /, ''), 'base64').toString()), sha('admin:' + PASSWORD));
// shortcut: per-process memory limiter keyed on socket IP, use the proxy's limiter once hosted behind one.
const hits = new Map(); setInterval(() => hits.clear(), 60_000).unref();
const limit = (req, key, max) => { const k = key + req.socket.remoteAddress, n = (hits.get(k) || 0) + 1; hits.set(k, n); if (n > max) throw new Bad('Хэт олон хүсэлт илгээлээ. Түр хүлээнэ үү.', 429); };

async function body(req) {
  // Requiring JSON makes cross-site form posts fail, which protects the admin endpoints from CSRF.
  if (!/^application\/json/.test(req.headers['content-type'] || '')) throw new Bad('JSON шаардлагатай.', 415);
  let s = 0; const parts = [];
  for await (const c of req) { s += c.length; if (s > 20_000) throw new Bad('Хүсэлт хэт том байна.', 413); parts.push(c); }
  let v; try { v = JSON.parse(Buffer.concat(parts)); } catch { throw new Bad('Буруу хүсэлт.'); }
  if (!v || typeof v !== 'object') throw new Bad('Буруу хүсэлт.');
  return v;
}

async function handle(req, res) {
  const url = new URL(req.url, 'http://x'), path = decodeURIComponent(url.pathname), route = req.method + ' ' + path;
  const json = (v, code = 200) => { res.writeHead(code, { 'content-type': TYPES['.json'], 'cache-control': 'no-store' }); res.end(JSON.stringify(v)); };
  if (path === '/admin' || path.startsWith('/api/admin')) {
    if (!isAdmin(req)) { limit(req, 'login', 20); res.writeHead(401, { 'www-authenticate': 'Basic realm="Stardust admin"' }); return res.end('Нэвтрэх шаардлагатай'); }
    if (route === 'GET /admin') { res.writeHead(200, { 'content-type': TYPES['.html'], 'cache-control': 'no-store' }); return res.end(await readFile(join(ROOT, 'admin.html'))); }
    if (route === 'GET /api/admin') return json({ statuses: STATUSES, orders: db.prepare('SELECT * FROM orders ORDER BY created DESC LIMIT 500').all().map(o => ({ ...o, items: JSON.parse(o.items) })), messages: db.prepare('SELECT * FROM messages ORDER BY id DESC LIMIT 500').all() });
    if (route === 'POST /api/admin/status') { const b = await body(req); setStatus(String(b.id), b.status); return json({ ok: true }); }
    throw new Bad('Олдсонгүй.', 404);
  }
  if (route === 'GET /api/products') return json({ shipping: SHIPPING, products: products() });
  if (route === 'POST /api/orders') { limit(req, 'order', 10); return json(createOrder(await body(req)), 201); }
  if (route === 'POST /api/track') {
    limit(req, 'track', 15); const b = await body(req);
    const o = db.prepare('SELECT id, created, items, total, status FROM orders WHERE id=? AND phone=?').get(String(b.id ?? '').trim().toUpperCase(), phoneOf(b.phone));
    if (!o) throw new Bad('Захиалга олдсонгүй. Дугаар, утсаа шалгана уу.', 404);
    return json({ ...o, items: JSON.parse(o.items) });
  }
  if (route === 'POST /api/messages') {
    limit(req, 'msg', 10); const b = await body(req);
    db.prepare('INSERT INTO messages(created,type,name,phone,message) VALUES(?,?,?,?,?)').run(new Date().toISOString(), b.type === 'print' ? '3D принт' : 'Холбоо барих', text(b.name, 'Нэр', 80), phoneOf(b.phone), text(b.message, 'Мессеж', 2000));
    return json({ ok: true }, 201);
  }
  if (path.startsWith('/api/')) throw new Bad('Олдсонгүй.', 404);
  if (req.method !== 'GET' && req.method !== 'HEAD') throw new Bad('Дэмжигдээгүй хүсэлт.', 405);
  const file = normalize(join(PUB, path));
  if (!file.startsWith(PUB + sep) && file !== PUB && file !== PUB + sep) throw new Bad('Олдсонгүй.', 404);
  const ext = extname(file);
  let data; try { data = await readFile(ext ? file : join(PUB, 'index.html')); } catch { throw new Bad('Олдсонгүй.', 404); }
  res.writeHead(200, { 'content-type': TYPES[ext || '.html'] || 'application/octet-stream', 'x-content-type-options': 'nosniff', 'cache-control': ext === '.jpg' ? 'max-age=3600' : 'no-cache' });
  res.end(req.method === 'HEAD' ? undefined : data);
}

export const server = http.createServer((req, res) => handle(req, res).catch(e => {
  const known = e instanceof Bad || e instanceof URIError;
  if (!known) console.error(e);
  res.writeHead(known ? e.code || 400 : 500, { 'content-type': TYPES['.json'] });
  res.end(JSON.stringify({ error: e instanceof Bad ? e.message : 'Алдаа гарлаа. Дахин оролдоно уу.' }));
})).listen(PORT, () => console.log(`Stardust: http://localhost:${server.address().port}  (админ: /admin, нууц үг: ${process.env.ADMIN_PASSWORD ? 'ADMIN_PASSWORD' : PW_FILE})`));
server.on('error', e => { console.error(e.code === 'EADDRINUSE' ? `${PORT} порт завгүй байна. Өөр PORT сонгоно уу.` : e); process.exit(1); });
