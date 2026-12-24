// GitHub Pages cannot run server.js, so this answers the same API calls from the visitor's own browser. Nothing is sent anywhere.
window.BASE = '/rule3d-shop';
window.demoApi = async (url, opt) => {
  const get = (k, d) => { try { return JSON.parse(localStorage.getItem('r3d-demo-' + k)) ?? d; } catch { return d; } };
  const set = (k, v) => localStorage.setItem('r3d-demo-' + k, JSON.stringify(v));
  const reply = (v, status = 200) => ({ ok: status < 400, status, json: async () => v });
  const SHIPPING = __SHIPPING__, orders = get('orders', []), sold = {};
  for (const o of orders) for (const i of o.items) sold[i.id] = (sold[i.id] || 0) + i.qty;
  const r = await fetch(window.BASE + '/products.json'); if (!r.ok) return reply({}, r.status);
  const products = (await r.json()).map(p => ({ ...p, stock: Math.max(0, p.stock - (sold[p.id] || 0)) }));
  if (url === '/api/products') return reply({ products, shipping: SHIPPING });
  const b = JSON.parse(opt.body), phone = String(b.phone).replace(/[\s-]/g, '').replace(/^\+?976(?=\d{8}$)/, '');
  if (!/^[5-9]\d{7}$/.test(phone)) return reply({ error: 'Утасны дугаар 8 оронтой байх ёстой.' }, 400);
  if (url === '/api/messages') return reply({ ok: true }, 201);
  if (url === '/api/track') {
    const o = orders.find(o => o.id === b.id.trim().toUpperCase() && o.phone === phone);
    return o ? reply(o) : reply({ error: 'Захиалга олдсонгүй. Дугаар, утсаа шалгана уу.' }, 404);
  }
  const items = [];
  for (const { id, qty } of b.items) {
    const p = products.find(p => p.id === id);
    if (!p || qty > p.stock) return reply({ error: `«${p?.name || id}» барааны үлдэгдэл ${p?.stock || 0} байна.` }, 409);
    items.push({ id, name: p.name, qty, price: p.price });
  }
  if (!items.length) return reply({ error: 'Сагс хоосон байна.' }, 400);
  const o = { id: 'R3D-' + (100000 + Math.floor(Math.random() * 900000)), phone, items, status: '__STATUS__', total: items.reduce((s, i) => s + i.price * i.qty, SHIPPING) };
  set('orders', [...orders, o]); return reply(o, 201);
};
