const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);
const money = n => n.toLocaleString('en-US') + ' ₮';
const icon = n => `<svg><use href="#i-${n}"/></svg>`;
const store = (k, d) => { try { return JSON.parse(localStorage.getItem('r3d-' + k)) ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem('r3d-' + k, JSON.stringify(v)); } catch { /* private mode: keep going in memory */ } };
// Set only by pages/demo.js, where the shop lives in a subfolder and has no server.
const BASE = window.BASE || '', api = window.demoApi || ((...a) => fetch(...a));
const put = (sel, h) => { $(sel).innerHTML = BASE ? h.replace(/(href|src)="\//g, `$1="${BASE}/`) : h; };
const here = () => decodeURI(location.pathname).slice(BASE.length).replace(/\/index\.html$/, '/').replace(/(.)\/$/, '$1') || '/';
let P = [], SHIPPING = 0;
let cart = store('cart', {}), wish = store('wish', []), seen = store('seen', []);
const by = id => P.find(p => p.id === id);

const CATS = { figure: 'Аниме фигур', chibi: 'Чиби фигур', manga: 'Манга ба комикс', print: '3D принт эдлэл', goods: 'Бэлэг дурсгал' };
const NAV = [['НҮҮР', '/'], ['ШИНЭ БАРАА', '/shop?sort=new'], ['УРЬДЧИЛСАН ЗАХИАЛГА', '/shop?pre=1'],
  ['ФИГУР', '/shop?cat=figure', [['Аниме фигур', '/shop?cat=figure'], ['Чиби фигур', '/shop?cat=chibi'], ['Dragon Ball', '/shop?tag=Dragon Ball']]],
  ['МАНГА ба КОМИКС', '/shop?cat=manga'], ['3D ПРИНТ', '/shop?cat=print', [['Бэлэн эдлэл', '/shop?cat=print'], ['Захиалгаар хэвлүүлэх', '/print']]],
  ['БЭЛЭГ ДУРСГАЛ', '/shop?cat=goods'], ['ХЯМДРАЛ', '/shop?sale=1'], ['♥ ХАДГАЛСАН', '/wishlist'], ['ТҮГЭЭМЭЛ АСУУЛТ', '/faq'], ['ЗАХИАЛГА ХЯНАХ', '/track'], ['БИДНИЙ ТУХАЙ', '/about']];
const HASH = ['Vocaloid', 'Манга', 'Naruto', 'Gundam', 'Чиби', 'Pokémon'];
const NEWS = [['2026.12.24', 'Stardust онлайн дэлгүүр нээгдлээ', '/about', 'sergei', 'Импортын манга, комикс, өөрсдийн хэвлэсэн фигур нэг дор.'], ['2026.12.20', 'Шинэ жилийн хямдрал эхэллээ', '/shop?sale=1', 'dragon-ball', 'Сонгосон фигур, манга, бэлэг дурсгал хямдарлаа.'],
  ['2026.12.22', 'Шинэ фигур: Hatsune Miku, Son Goku, Pikachu', '/shop?sort=new', 'miku', 'Алдартай аниме баатруудын фигур нэмэгдлээ.'], ['2026.12.18', 'Өөрийн санаагаа 3D хэвлүүлээрэй', '/print', 'headphone-stand', 'Санаагаа бичээд илгээхэд бид загварчилж, хэвлэнэ.']];

const title = (ic, t) => `<h2 class="title">${icon(ic)}<span>${t}</span></h2>`;
const img = (id, alt = '') => `<img src="/img/${id}.jpg" alt="${esc(alt)}" loading="lazy" width="800" height="800">`;
const off = p => p.old ? Math.round((1 - p.price / p.old) * 100) : 0;
const price = p => `<p class="price">${p.old ? `<s>${money(p.old)}</s> ` : ''}<b>${money(p.price)}</b></p>`;
const card = p => `<article class="card"><a class="pic" href="/product/${p.id}" tabindex="-1" aria-hidden="true">${img(p.id)}${p.stock ? p.old ? `<em class="flag">-${off(p)}%</em>` : p.preorder ? '<em class="flag pre">УРЬДЧИЛСАН</em>' : '' : '<em class="flag out">ДУУССАН</em>'}</a>
<button class="like" data-act="wish" data-id="${p.id}" aria-pressed="${wish.includes(p.id)}" aria-label="Хадгалах: ${esc(p.name)}">${icon('heart')}</button>
<div class="info"><small>${esc(p.brand)}</small><h3><a href="/product/${p.id}">${esc(p.name)}</a></h3><p class="tags">${p.tags.map(t => `<a href="/shop?tag=${encodeURIComponent(t)}">${esc(t)}</a>`).join('')}</p>${price(p)}</div></article>`;
const grid = l => `<div class="grid">${l.map(card).join('')}</div>`;
const more = h => `<p class="more"><a class="btn dark" href="${h}">Бүгдийг үзэх</a></p>`;
const row = (ic, t, l, h) => `<section class="wrap">${title(ic, t)}${grid(l)}${h ? more(h) : ''}</section>`;
const newest = (a, b) => b.added.localeCompare(a.added);
const crumbs = (...a) => `<p class="crumbs"><a href="/">НҮҮР</a>${a.map(([t, h]) => ` › ${h ? `<a href="${h}">${esc(t)}</a>` : esc(t)}`).join('')}</p>`;
const page = (t, html, cls = '') => ({ t, html: `<div class="wrap page ${cls}"><h1>${esc(t)}</h1>${html}</div>` });
const viewed = skip => { const l = seen.filter(i => i !== skip).map(by).filter(Boolean).slice(0, 5); return l.length ? row('eye', 'Үзсэн бараа', l) : ''; };

const hero = `<div class="hero"><img src="/img/hero.jpg" alt="Stardust-ийн фигурууд өвлийн чимэглэлтэй" width="1616" height="1080" fetchpriority="high">
<svg viewBox="0 0 1340 440" role="img" aria-label="Шинэ жилийн хямдрал"><defs><linearGradient id="g1" x2="0" y2="1"><stop stop-color="#0f8f7c"/><stop offset="1" stop-color="#4bd8bf"/></linearGradient><linearGradient id="g2" x2="0" y2="1"><stop stop-color="#c8000f"/><stop offset="1" stop-color="#ff3d50"/></linearGradient></defs>
<g class="script" text-anchor="middle">${[['#8a5a14', 58, 8], ['#e9c469', 48, 4], ['#fff', 36, 0]].map(([c, w, d]) => `<g fill="${c}" stroke="${c}" stroke-width="${w}" stroke-linejoin="round" transform="translate(0 ${d})"><text x="640" y="150" font-size="138">Шинэ жилийн</text><text x="720" y="312" font-size="190">Хямдрал</text></g>`).join('')}
<text x="640" y="150" font-size="138" fill="url(#g1)" stroke="#0b6f60" stroke-width="3">Шинэ жилийн</text><text x="720" y="312" font-size="190" fill="url(#g2)" stroke="#8f0010" stroke-width="3">Хямдрал</text></g></svg></div>`;
const TILES = [['sale', 'SALE', 'Их хайр. Бага үнэ.', '/shop?sale=1', null], ['blue', 'МАНГА', 'Импортын манга, комикс', '/shop?cat=manga', 'one-piece'], ['sky', 'ЧИБИ', 'Өхөөрдөм бяцхан фигур', '/shop?cat=chibi', 'pikachu'],
  ['teal', 'УРЬДЧИЛСАН<br>ЗАХИАЛГА', 'Удахгүй гарах фигурууд', '/shop?pre=1', 'gundam'], ['red', 'ШИНЭ<br>БАРАА', 'Дөнгөж ирсэн бараанууд', '/shop?sort=new', 'miku'], ['orange', '3D ПРИНТ<br>ХҮСЭЛТ', 'Хүссэн зүйлээ хэвлүүлээрэй!', '/print', 'headphone-stand']];
const FEAT = [['SERGEI', 'x1', 'sergei'], ['HATSUNE MIKU', 'wolf', 'miku'], ['DRAGON BALL', 'luu', 'goku'], ['ONE PIECE', 'moon', 'luffy'], ['NARUTO', 'eagle', 'naruto'], ['GUNDAM', 'guard', 'gundam']];
const circle = l => `<div class="eight">${l.map(p => `<a href="/product/${p.id}">${img(p.id)}<span>${esc(p.name.split(/ — | манга| комикс/)[0])} ›</span></a>`).join('')}</div>`;

const ROUTES = {
  '/': () => ({ t: '', html: `<section class="wrap news"><b>МЭДЭЭ</b><ul>${NEWS.slice(0, 2).map(n => `<li><time>${n[0]}</time><a href="${n[2]}">${n[1]}</a></li>`).join('')}</ul></section>
<section class="wrap">${hero}<div class="intro"><h1>Stardust-ийн ШИНЭ ЖИЛИЙН ХЯМДРАЛ эхэллээ!!!</h1><p>Шинэ жилээ Stardust-ийн <b>өвлийн хямдралтай</b> хамт угтаарай!<br>Аниме фигур, манга, цуглуулгын бараанаас дараагийн дуртай зүйлээ олоорой.</p><p>Найздаа, өөртөө гоё бэлэг бэлдээрэй.</p><h2><a href="/shop?sale=1">ХЯМДРАЛТАЙ БАРАА ҮЗЭХ</a></h2><h2 class="red">Улаанбаатар хотын хэрэглэгчиддээ</h2><p>Захиалгыг тань хаягаар тань хүргэж өгнө. Хүргэлтийн төлбөр ${money(SHIPPING)}.<br>Төлбөрөө QPay-ээр урьдчилж төлнө.</p></div></section>
<section class="wrap tiles">${TILES.map(([c, a, b, h, i]) => `<a class="tile ${c}" href="${h}">${i ? img(i) : ''}<strong>${a}</strong><span>${b}</span>${i ? '' : '<em>ХЯМДРАЛ ҮЗЭХ →</em>'}</a>`).join('')}</section>
${row('rank', 'Эрэлттэй бараа', [...P].sort((a, b) => b.sold - a.sold).slice(0, 5), '/shop?sort=top')}${row('sale', 'Онцгой үнэтэй бараа', P.filter(p => p.old).slice(0, 5), '/shop?sale=1')}${row('new', 'Шинэ бараа', [...P].sort(newest).slice(0, 10), '/shop?sort=new')}
<section class="wrap">${title('fig', 'Онцлох')}<div class="feat">${FEAT.map(([t, c, i]) => `<a class="${c}" href="/product/${i}">${img(i)}<strong>${t}</strong></a>`).join('')}</div></section>
${row('cal', 'Урьдчилсан захиалга', P.filter(p => p.preorder), '/shop?pre=1')}
<section class="wrap">${title('fig', 'Аниме фигур')}${circle(P.filter(p => p.cat === 'figure'))}${more('/shop?cat=figure')}</section>
<section class="wrap">${title('book', 'Манга ба комикс')}${circle(P.filter(p => p.cat === 'manga'))}${more('/shop?cat=manga')}</section>
<section class="wrap">${title('grid', 'Ангилал')}<div class="brands">${Object.entries(CATS).map(([k, v], i) => `<a href="/shop?cat=${k}"><b class="b${i}">${['ФИГУР', 'ЧИБИ', 'МАНГА', '3D<br>ПРИНТ', 'БЭЛЭГ'][i]}</b><span>${v}</span></a>`).join('')}</div></section>
<section class="grey"><div class="wrap">${title('news', 'Мэдээ, нийтлэл')}<div class="posts">${NEWS.map(n => `<a href="${n[2]}">${img(n[3])}<div><h3>${n[1]}</h3><time>${n[0]}</time><p>${n[4]}</p><em>ДЭЛГЭРЭНГҮЙ ›</em></div></a>`).join('')}</div></div></section>
<section class="wrap">${title('print', 'Өөрийн фигуртай болмоор байна уу?')}<a class="wide" href="/print"><img src="/img/printer.jpg" alt="3D принтер фигур хэвлэж байна" loading="lazy" width="1600" height="600"><strong>Санаагаа илгээ. Бид хэвлэе!</strong></a></section>
${viewed()}<section class="wrap">${title('q', 'Stardust яаж ажилладаг вэ?')}<ol class="steps"><li><b>Сонгоно</b>Дуртай бараагаа сагсандаа хийнэ.</li><li><b>Захиална</b>Нэр, утас, хаягаа бичнэ.</li><li><b>QPay-ээр төлнө</b>Нэхэмжлэхийг утсанд тань илгээнэ.</li><li><b>Хүргүүлнэ</b>Улаанбаатар дотор хүргэнэ.</li></ol></section>` }),
  '/shop': q => {
    const cat = q.get('cat'), tag = q.get('tag'), s = (q.get('q') || '').trim(), sort = q.get('sort') || '', low = s.toLowerCase();
    const l = P.filter(p => (!CATS[cat] || p.cat === cat) && (!tag || p.tags.includes(tag)) && (!q.get('sale') || p.old) && (!q.get('pre') || p.preorder) && (!low || [p.name, p.brand, p.desc, CATS[p.cat], ...p.tags].join(' ').toLowerCase().includes(low)));
    l.sort({ new: newest, top: (a, b) => b.sold - a.sold, low: (a, b) => a.price - b.price, high: (a, b) => b.price - a.price }[sort] || (() => 0));
    const t = s ? `Хайлт: ${s}` : tag ? `#${tag}` : CATS[cat] || (q.get('sale') ? 'Хямдрал' : q.get('pre') ? 'Урьдчилсан захиалга' : sort === 'new' ? 'Шинэ бараа' : 'Бүх бараа');
    return page(t, `<div class="filter"><nav aria-label="Ангилал"><a href="/shop" ${!cat ? 'aria-current="true"' : ''}>Бүгд</a>${Object.entries(CATS).map(([k, v]) => `<a href="/shop?cat=${k}" ${k === cat ? 'aria-current="true"' : ''}>${v}</a>`).join('')}</nav><label>Эрэмбэлэх <select id="sort">${[['', 'Онцлох'], ['new', 'Шинэ нь эхэнд'], ['top', 'Эрэлттэй нь эхэнд'], ['low', 'Үнэ: багаас их'], ['high', 'Үнэ: ихээс бага']].map(([v, n]) => `<option value="${v}" ${v === sort ? 'selected' : ''}>${n}</option>`).join('')}</select></label><span>${l.length} бараа</span></div>${l.length ? grid(l) : '<p class="empty">Тохирох бараа олдсонгүй. <a href="/shop">Бүх барааг үзэх</a></p>'}`);
  },
  '/wishlist': () => { const l = wish.map(by).filter(Boolean); return page('Хадгалсан бараа', l.length ? grid(l) : '<p class="empty">Хадгалсан бараа алга. Барааны зүрхэн дээр дарж хадгалаарай.</p>'); },
  '/cart': () => {
    const l = lines(); if (!l.length) return page('Таны сагс', '<p class="empty">Сагс хоосон байна.</p><p class="more"><a class="btn" href="/shop">Дэлгүүр хэсэх</a></p>');
    return page('Таны сагс', `<div class="cart">${l.map(({ p, qty }) => `<div class="line"><a href="/product/${p.id}">${img(p.id, p.name)}</a><div><small>${esc(p.brand)}</small><h3><a href="/product/${p.id}">${esc(p.name)}</a></h3><p>${money(p.price)}</p><button class="link" data-act="del" data-id="${p.id}">Устгах</button></div>${stepper(p, qty)}<b>${money(p.price * qty)}</b></div>`).join('')}</div>${totals()}<p class="end"><a class="btn" href="/checkout">Захиалга өгөх</a></p>`, 'mid');
  },
  '/checkout': () => {
    const l = lines(); if (!l.length) return ROUTES['/cart']();
    return page('Захиалга баталгаажуулах', `<div class="two"><form class="form" data-form="order">${who}<label>Хүргүүлэх хаяг<textarea name="address" rows="3" required maxlength="400" autocomplete="street-address" placeholder="Дүүрэг, хороо, байр, орц, тоот"></textarea></label><label>Нэмэлт тэмдэглэл (заавал биш)<textarea name="note" rows="2" maxlength="500"></textarea></label><p class="qpay"><b>QPay</b> Захиалга бүртгэгдсэний дараа төлбөрийн нэхэмжлэхийг таны утсанд илгээнэ. Төлбөр баталгаажмагц бэлтгэж, хүргэнэ.</p><p class="err" role="alert"></p><button class="btn full">Захиалах</button></form>
<aside><h2>Таны захиалга</h2>${l.map(({ p, qty }) => `<div class="mini">${img(p.id)}<span>${esc(p.name)}<br>${qty} ширхэг</span><b>${money(p.price * qty)}</b></div>`).join('')}${totals()}</aside></div>`);
  },
  '/track': q => page('Захиалга хянах', `<form class="form" data-form="track"><label>Захиалгын дугаар<input name="id" required maxlength="12" placeholder="SD-123456" value="${esc(q.get('id') || '')}"></label>${phone}<p class="err" role="alert"></p><button class="btn full">Шалгах</button></form><div id="result" aria-live="polite"></div>`, 'narrow'),
  '/print': () => page('3D принт захиалах', `<img class="cover" src="/img/printer.jpg" alt="3D принтер фигур хэвлэж байна" width="1600" height="600"><div class="two"><div class="prose"><h2>Санаанаас фигур хүртэл</h2><p>Бид Blender дээр загварчилж, Bambu Lab 3D принтерээр хэвлэдэг. Өөрийн зохиосон дүр, ширээний чимэглэл, тавиур, бэлэг гээд хүссэн зүйлээ бичээрэй.</p><ul><li>Юу хийлгэх, хэдэн см өндөр, ямар өнгөтэй вэ?</li><li>Жишээ зураг эсвэл 3D файлын холбоос байвал хавсаргана уу.</li><li>Бид утсаар холбогдож, үнэ болон хугацааг тохирно.</li></ul><p><a href="/shop?cat=print">Бэлэн 3D принт эдлэл үзэх ›</a></p></div><form class="form" data-form="print">${who}<label>Таны санаа<textarea name="message" rows="7" required maxlength="2000"></textarea></label><p class="err" role="alert"></p><button class="btn full">Хүсэлт илгээх</button></form></div>`),
  '/contact': () => page('Холбоо барих', `<p>Асуулт, санал хүсэлтээ үлдээгээрэй. Бид утсаар эргэн холбогдоно.</p><form class="form" data-form="contact">${who}<label>Мессеж<textarea name="message" rows="6" required maxlength="2000"></textarea></label><p class="err" role="alert"></p><button class="btn full">Илгээх</button></form>`, 'narrow'),
  '/about': () => page('Бидний тухай', `<img class="cover" src="/img/hero.jpg" alt="Stardust-ийн фигурууд" width="1616" height="1080"><div class="prose"><p>Stardust бол аниме, мангад дуртай найзуудын нэг сонирхол дээр нэгдэж байгуулсан онлайн дэлгүүр юм.</p><h2>Бид юу хийдэг вэ?</h2><p>Монголд амархан олддоггүй манга, комикс, аниме барааг гадаадаас оруулж ирдэг. Мөн Blender болон Bambu Lab 3D принтер ашиглан өөрсдийн фигур, хэрэгцээт эдлэлийг бүтээдэг.</p><h2>Яагаад Stardust гэж?</h2><ul><li>Залуус, оюутнуудад боломжийн үнэ</li><li>Хурдан хариу, найрсаг үйлчилгээ</li><li>Өөрсдөө загварчилж хэвлэсэн, өөр хаана ч байхгүй фигур</li><li>Улаанбаатар дотор хүргэлт</li></ul></div>`),
  '/faq': () => page('Түгээмэл асуулт', [['Төлбөрөө яаж төлөх вэ?', 'QPay-ээр урьдчилж төлнө. Захиалга бүртгэгдсэний дараа нэхэмжлэхийг утсанд тань илгээнэ.'], ['Хүргэлт хэд вэ?', `Улаанбаатар хот дотор ${money(SHIPPING)}.`], ['Хөдөө орон нутагт хүргэх үү?', 'Одоогоор зөвхөн Улаанбаатар хот дотор хүргэж байна.'], ['Урьдчилсан захиалга гэж юу вэ?', 'Хараахан гараагүй барааг урьдчилан захиалж, гарсан даруйд нь авах боломж. Гарах хугацаа барааны хуудсанд бий.'], ['Өөрийн дүрээ хэвлүүлж болох уу?', 'Болно. «3D принт захиалах» хуудсаар санаагаа илгээгээрэй.'], ['Захиалгаа яаж шалгах вэ?', '«Захиалга хянах» хуудсанд захиалгын дугаар, утасны дугаараа оруулна.']].map(([a, b]) => `<details><summary>${a}</summary><p>${b}</p></details>`).join(''), 'narrow'),
};
const phone = '<label>Утасны дугаар<input name="phone" type="tel" inputmode="tel" required autocomplete="tel-national" placeholder="8 оронтой дугаар" maxlength="16"></label>';
const who = `<label>Нэр<input name="name" required maxlength="80" autocomplete="name"></label>${phone}`;
const stepper = (p, q) => `<div class="step" data-id="${p.id}"><button type="button" data-act="minus" aria-label="Хасах">−</button><output>${q}</output><button type="button" data-act="plus" aria-label="Нэмэх">+</button></div>`;

function product(id) {
  const p = by(id); if (!p) return missing();
  seen = [id, ...seen.filter(i => i !== id)].slice(0, 6); save('seen', seen);
  const rel = P.filter(x => x.id !== id && (x.cat === p.cat || x.tags.some(t => p.tags.includes(t) && !['бэлэн', 'урьдчилсан'].includes(t)))).slice(0, 5);
  return { t: p.name, html: `<div class="wrap page">${crumbs([CATS[p.cat], '/shop?cat=' + p.cat], [p.name])}<div class="prod"><div class="big">${img(id, p.name)}</div><div><p class="tags lg">${p.tags.map(t => `<a href="/shop?tag=${encodeURIComponent(t)}">${esc(t)}</a>`).join('')}</p><h1>${esc(p.name)}</h1><small>${esc(p.brand)}</small><div class="pr">${price(p)}${p.old ? `<em>-${off(p)}%</em>` : ''}</div><p class="catch">${p.preorder ? 'Урьдчилсан захиалга' : 'Цоо шинэ!!'}</p><p>${esc(p.desc)}</p>
${p.stock ? `<p class="lbl">Тоо ширхэг</p>${stepper(p, 1)}<p class="lbl">${p.preorder ? 'Захиалах боломжтой' : 'Үлдэгдэл'}: ${p.stock} ширхэг</p><button class="btn full" data-act="add" data-id="${id}">Сагсанд хийх</button><button class="btn dark full" data-act="buy" data-id="${id}">Шууд захиалах</button>` : '<p class="catch out">Дууссан</p>'}<button class="btn ghost full" data-act="wish" data-id="${id}" aria-pressed="${wish.includes(id)}">♥ Хадгалах</button>
<table>${Object.entries(p.spec).map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}<tr><th>Хүргэлт</th><td>Улаанбаатар, ${money(SHIPPING)}</td></tr><tr><th>Төлбөр</th><td>QPay, урьдчилж төлнө</td></tr></table></div></div></div>${rel.length ? row('fig', 'Төстэй бараа', rel) : ''}${viewed(id)}` };
}
const missing = () => page('Хуудас олдсонгүй', '<p class="more"><a class="btn" href="/">Нүүр хуудас руу</a></p>', 'narrow');
const lines = () => Object.entries(cart).map(([id, qty]) => ({ p: by(id), qty })).filter(l => l.p);
const sum = () => lines().reduce((s, l) => s + l.p.price * l.qty, 0);
const totals = () => `<dl class="sum"><dt>Бараа</dt><dd>${money(sum())}</dd><dt>Хүргэлт</dt><dd>${money(SHIPPING)}</dd><dt>Нийт</dt><dd><b>${money(sum() + SHIPPING)}</b></dd></dl>`;

function setCart(id, q) {
  const n = Math.min(Math.max(0, Math.trunc(q) || 0), by(id)?.stock ?? 0);
  if (n) cart[id] = n; else delete cart[id];
  save('cart', cart); badge(); return n === q;
}
function badge() { const n = lines().reduce((s, l) => s + l.qty, 0); $('#count').textContent = n; $('#count').hidden = !n; }
let tid; function toast(m) { $('#toast').textContent = m; $('#toast').className = 'on'; clearTimeout(tid); tid = setTimeout(() => $('#toast').className = '', 2600); }

function render(keep) {
  const u = new URL(location), path = here();
  const r = path.startsWith('/product/') ? product(path.slice(9)) : Object.hasOwn(ROUTES, path) ? ROUTES[path](u.searchParams) : missing();
  put('#main', r.html); document.title = (r.t ? r.t + ' — ' : '') + 'Stardust' + (r.t ? '' : ' — Аниме, манга, 3D фигурын онлайн дэлгүүр');
  $('.search input').value = u.searchParams.get('q') || '';
  for (const a of document.querySelectorAll('#nav a')) { const h = new URL(a.href); a.toggleAttribute('aria-current', h.pathname === u.pathname && decodeURIComponent(h.search) === decodeURIComponent(u.search)); }
  if (!keep) { scrollTo(0, 0); $('#main').focus({ preventScroll: true }); }
}
const go = h => { history.pushState(null, '', String(h).startsWith('/') ? BASE + h : h); render(); };
addEventListener('popstate', () => render());

document.addEventListener('click', e => {
  const a = e.target.closest('a');
  if (a && a.origin === location.origin && !a.hash && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.button) { e.preventDefault(); $('#menu').close(); return go(a.href); }
  if (e.target === $('#menu')) return $('#menu').close();
  const b = e.target.closest('[data-act]'); if (!b) return;
  const { act, id } = b.dataset;
  if (act === 'menu') $('#menu').showModal();
  if (act === 'close') $('#menu').close();
  if (act === 'top') scrollTo({ top: 0, behavior: 'smooth' });
  if (act === 'wish') {
    wish = wish.includes(id) ? wish.filter(i => i !== id) : [id, ...wish]; save('wish', wish);
    for (const x of document.querySelectorAll(`[data-act=wish][data-id="${id}"]`)) x.setAttribute('aria-pressed', wish.includes(id));
    toast(wish.includes(id) ? 'Хадгаллаа ♥' : 'Хадгалснаас хаслаа'); if (here() === '/wishlist') render(true);
  }
  if (act === 'del') { setCart(id, 0); render(true); }
  if (act === 'plus' || act === 'minus') {
    const box = b.parentElement, pid = box.dataset.id, out = box.querySelector('output'), n = +out.value + (act === 'plus' ? 1 : -1);
    if (n > by(pid).stock) return toast(`Үлдэгдэл ${by(pid).stock} ширхэг байна`);
    if (here() === '/cart') { setCart(pid, n); render(true); $(`.step[data-id="${pid}"] [data-act=${act}]`)?.focus(); } else if (n > 0) out.value = n;
  }
  if (act === 'add' || act === 'buy') {
    const ok = setCart(id, (cart[id] || 0) + +$('.prod output').value);
    if (act === 'buy') return go('/checkout'); toast(ok ? 'Сагсанд нэмлээ' : `Үлдэгдэл ${by(id).stock} ширхэг. Сагсанд дээд хэмжээгээр хийлээ`);
  }
});
document.addEventListener('change', e => { if (e.target.id === 'sort') { const u = new URL(location); u.searchParams.set('sort', e.target.value); go(u); } });

async function load() {
  const r = await api('/api/products'); if (!r.ok) throw new Error('products ' + r.status);
  const d = await r.json(); P = d.products; SHIPPING = d.shipping;
  for (const [id, q] of Object.entries(cart)) setCart(id, q); badge();
}
document.addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target, kind = f.dataset.form, v = Object.fromEntries(new FormData(f));
  if (f.matches('.search')) return go('/shop?q=' + encodeURIComponent(v.q.trim()));
  const btn = f.querySelector('button'), err = f.querySelector('.err'); btn.disabled = true; err.textContent = '';
  const fail = m => { err.textContent = m; };
  try {
    if (kind === 'order') v.items = lines().map(l => ({ id: l.p.id, qty: l.qty }));
    if (kind === 'print') v.type = 'print';
    const r = await api({ order: '/api/orders', track: '/api/track' }[kind] || '/api/messages', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(v) });
    const d = await r.json(); if (!r.ok) { if (r.status === 409) await load(); return fail(d.error); }
    if (kind === 'track') $('#result').innerHTML = `<h2>${esc(d.id)}</h2><p class="catch">${esc(d.status)}</p><ul>${d.items.map(i => `<li>${esc(i.name)} × ${i.qty}</li>`).join('')}</ul><p>Нийт: <b>${money(d.total)}</b></p>`;
    else if (kind === 'order') { cart = {}; save('cart', cart); badge(); done('Захиалга бүртгэгдлээ!', `<p>Захиалгын дугаар</p><p class="num">${esc(d.id)}</p><p>Нийт дүн: <b>${money(d.total)}</b></p><p>Төлбөрийн QPay нэхэмжлэхийг таны утсанд илгээнэ. Дугаараа хадгалаарай, захиалгаа хянахад хэрэгтэй.</p><p class="more"><a class="btn" href="/track?id=${esc(d.id)}">Захиалга хянах</a></p>`); load().catch(() => {}); }
    else done('Хүсэлтийг хүлээн авлаа', '<p>Бид удахгүй утсаар холбогдоно. Баярлалаа!</p><p class="more"><a class="btn" href="/">Нүүр хуудас руу</a></p>');
  } catch { fail('Сервертэй холбогдож чадсангүй. Дахин оролдоно уу.'); } finally { btn.disabled = false; }
});
const done = (t, h) => { put('#main', page(t, h, 'narrow done').html); scrollTo(0, 0); $('#main').focus({ preventScroll: true }); };

const sub = c => c ? `<ul>${c.map(([t, h]) => `<li><a href="${h}">${t}</a></li>`).join('')}</ul>` : '';
put('#nav', NAV.map(([t, h, c]) => `<div${c ? ' class="has"' : ''}><a href="${h}">${t}</a>${sub(c)}</div>`).join(''));
put('#menulist', NAV.map(([t, h, c]) => `<a href="${h}">${t}</a>${sub(c)}`).join('') + '<a href="/print">3D ПРИНТ ЗАХИАЛАХ</a><a href="/contact">ХОЛБОО БАРИХ</a>');
put('#hash', HASH.map(t => `<a href="/shop?tag=${encodeURIComponent(t)}">#${t}</a>`).join(''));
put('#foot', `<div class="wrap cols">${[['Бараа', Object.entries(CATS).map(([k, v]) => [v, '/shop?cat=' + k])], ['Мэдээлэл', [['Хайлт', '/shop'], ['3D принт захиалах', '/print'], ['Захиалга хянах', '/track'], ['Түгээмэл асуулт', '/faq'], ['Холбоо барих', '/contact']]], ['Stardust', [['Бидний тухай', '/about'], ['Хямдрал', '/shop?sale=1'], ['Урьдчилсан захиалга', '/shop?pre=1'], ['Dragon Ball', '/shop?tag=Dragon Ball']]]].map(([t, l]) => `<div><h2>${t}</h2>${l.map(([a, h]) => `<a href="${h}">${a}</a>`).join('')}</div>`).join('')}<div><h2>Асуух зүйл байна уу?</h2><p>Бид хурдан хариулна.</p><a class="btn dark sm" href="/contact">Бичих ›</a></div></div><div class="legal"><div class="wrap"><span>© 2026, Stardust. Бүх эрх хуулиар хамгаалагдсан.</span><b>QPay</b></div></div>`);
addEventListener('scroll', () => $('#top').classList.toggle('on', scrollY > 500), { passive: true });

load().then(() => render(), () => { $('#main').innerHTML = page('Уучлаарай', '<p class="empty">Барааны мэдээлэл ачаалж чадсангүй. Хуудсаа дахин ачаална уу.</p>').html; });
