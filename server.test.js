import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
process.env.DATA_DIR = mkdtempSync(join(tmpdir(), 'rule3d-')); process.env.PORT = '0'; process.env.ADMIN_PASSWORD = 'test-only';
const { server, SHIPPING } = await import('./server.js');
if (!server.listening) await new Promise(r => server.once('listening', r));
const base = `http://localhost:${server.address().port}`, auth = { authorization: 'Basic ' + btoa('admin:test-only') };
server.unref();
const post = (p, b, h = {}) => fetch(base + p, { method: 'POST', headers: { 'content-type': 'application/json', ...h }, body: JSON.stringify(b) });
const stock = async id => (await (await fetch(base + '/api/products')).json()).products.find(p => p.id === id);
const buyer = { name: 'Тест', phone: '9911 2233', address: 'УБ' };

test('order uses server prices, takes stock, cancel returns it once', async () => {
  const p = await stock('luffy');
  const r = await post('/api/orders', { ...buyer, items: [{ id: 'luffy', qty: 2, price: 1 }] }); assert.equal(r.status, 201);
  const o = await r.json(); assert.equal(o.total, p.price * 2 + SHIPPING);
  assert.equal((await stock('luffy')).stock, p.stock - 2);
  assert.equal((await post('/api/orders', { ...buyer, items: [{ id: 'luffy', qty: 1 }] })).status, 409);
  assert.equal((await post('/api/track', { id: o.id, phone: '99112233' })).status, 200);
  assert.equal((await post('/api/track', { id: o.id, phone: '88112233' })).status, 404);
  for (let i = 0; i < 2; i++) assert.equal((await post('/api/admin/status', { id: o.id, status: 'Цуцлагдсан' }, auth)).status, 200);
  assert.equal((await stock('luffy')).stock, p.stock);
  assert.equal((await post('/api/admin/status', { id: o.id, status: 'Төлөгдсөн' }, auth)).status, 409);
});
test('rejects bad orders', async () => {
  for (const items of [[], [{ id: 'nope', qty: 1 }], [{ id: 'miku', qty: -1 }], [{ id: 'miku', qty: 1.5 }], [{ id: 'miku', qty: 1 }, { id: 'miku', qty: 4 }]])
    assert.equal((await post('/api/orders', { ...buyer, items })).status, 400);
  assert.equal((await post('/api/orders', { ...buyer, phone: '123', items: [{ id: 'miku', qty: 1 }] })).status, 400);
});
test('admin is locked and private files are not served', async () => {
  assert.equal((await fetch(base + '/admin')).status, 401);
  assert.equal((await fetch(base + '/api/admin')).status, 401);
  assert.equal((await fetch(base + '/admin', { headers: auth })).status, 200);
  for (const p of ['/..%2fserver.js', '/..%5cdata%5cshop.db', '/%2e%2e/package.json']) assert.equal((await fetch(base + p)).status, 404);
});
