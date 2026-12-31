{
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
// The shops, in street order: English, Arabic, wall, accent, second color, piece in the window, line in English and Arabic.
const SHOPS = {
  games: ['Games', 'ألعاب', '#ffd6c9', '#d3321c', '#ffc53d', 'four-in-a-row', 'Quick rounds for a short break.', 'جولات سريعة لاستراحة قصيرة.'],
  kitchen: ['Kitchen', 'المطبخ', '#fff0b8', '#b93a12', '#f5a623', 'kettle-whistle', 'Pour, flip, stir and slice.', 'صبّ واقلب وحرّك وقطّع.'],
  oasis: ['Oasis', 'الواحة', '#f7dcb0', '#8f3b1b', '#e09a2b', 'fanous-lantern', 'Coffee, camels and desert nights.', 'قهوة وجمال وليالي الصحراء.'],
  nature: ['Nature', 'الطبيعة', '#cdeccb', '#c23a2b', '#ffc53d', 'bird-on-a-wire', 'Things that grow, crawl and fly.', 'أشياء تنمو وتزحف وتطير.'],
  music: ['Music', 'الموسيقى', '#ffd1e1', '#b3155a', '#ffb52e', 'pocket-piano', 'Turn your sound on in here.', 'شغّل الصوت هنا.'],
  switches: ['Switches', 'مفاتيح', '#c4e9ff', '#c8321c', '#ffc53d', 'jack-in-the-box', 'On and off, with some drama.', 'تشغيل وإيقاف، مع لمسة مسرحية.'],
  sliders: ['Sliders', 'منزلقات', '#ffe48a', '#b8420c', '#38b6a6', 'giraffe-neck', 'Pick a value by dragging something silly.', 'اختر القيمة بسحب شيء طريف.'],
  buttons: ['Buttons', 'أزرار', '#d6ddff', '#2f49d1', '#ff8fb0', 'bubble-wrap', 'Press them. All of them.', 'اضغطها كلها.'],
  inputs: ['Forms', 'نماذج', '#c6efdc', '#0a7350', '#ffb84d', 'rotary-phone', 'New ways to give an answer.', 'طرق جديدة لإدخال الإجابة.'],
  navigation: ['Wayfinding', 'التنقل', '#e2d6ff', '#5b2fd0', '#ffcf3a', 'signpost', 'Menus that take you somewhere.', 'قوائم تأخذك إلى مكان ما.'],
  loaders: ['Waiting Room', 'غرفة الانتظار', '#c2e7f7', '#00629a', '#ffc340', 'gear-mesh', 'Loaders worth waiting for.', 'مؤشرات تحميل تستحق الانتظار.'],
  text: ['Print Shop', 'المطبعة', '#e7f08e', '#a81a70', '#4fb8f5', 'shadow-stack', 'Words that will not sit still.', 'كلمات لا تهدأ.'],
  icons: ['Icons', 'أيقونات', '#e3e3ea', '#c8125f', '#ffcf45', 'sun-to-moon', 'Small drawings that change their mind.', 'رسوم صغيرة تتبدّل.'],
  cards: ['Cards', 'بطاقات', '#ffcfd6', '#b41d4a', '#6fcff5', 'vinyl-sleeve', 'Open, flip, tear and scratch.', 'افتح واقلب ومزّق واكشط.'],
  charts: ['Numbers', 'الأرقام', '#b9ebdf', '#006d62', '#ff9560', 'radar-shape', 'Charts you can grab.', 'مخططات يمكنك الإمساك بها.'],
  backgrounds: ['Wallpaper', 'ورق الجدران', '#d7d6ff', '#4036c2', '#ff9850', 'truchet-tiles', 'Patterns by the roll.', 'نقوش بالمتر.'],
  feedback: ['Good News', 'أخبار سارّة', '#ffd985', '#9c2352', '#6cc4a4', 'streak-flame', 'Little ways to say it worked.', 'طرق صغيرة لتقول إن الأمر نجح.'],
  physics: ['Toys', 'دمى', '#ffcb9e', '#b43300', '#7f8dff', 'eye-followers', 'Gravity included.', 'الجاذبية مشمولة.'],
};
const TEXT = {
  en: { dir: 'ltr', search: 'Search the market', basket: 'Basket', baskett: 'Your basket', basketl: 'Pieces you picked up on the way.', empty: 'Your basket is empty. Press the plus on any price tag to add a piece.', none: 'No shop sells that. Try another word.', found: 'Found', foundl: n => n === 1 ? '1 piece' : `${n} pieces`, day: 'Switch to day', night: 'Switch to night', motionOn: 'Motion on', motionOff: 'Motion off', soundOn: 'Sound on', soundOff: 'Sound off', copied: 'Copied', failed: 'Copy failed', close: 'Back to the shop', prev: 'Previous', next: 'Next', add: 'Add to basket', added: 'In basket', nextshop: 'Next door:', broken: 'This code has an error: ', nojs: 'No JavaScript needed.', how: { tap: 'Tap', drag: 'Drag', hover: 'Hover', hold: 'Hold', type: 'Type', scroll: 'Scroll', watch: 'Watch' } },
  ar: { dir: 'rtl', search: 'ابحث في السوق', basket: 'السلة', baskett: 'سلتك', basketl: 'عناصر جمعتها في طريقك.', empty: 'سلتك فارغة. اضغط علامة الزائد على أي بطاقة سعر لإضافة عنصر.', none: 'لا يوجد متجر يبيع هذا. جرّب كلمة أخرى.', found: 'النتائج', foundl: n => `عدد العناصر: ${n}`, day: 'التبديل إلى النهار', night: 'التبديل إلى الليل', motionOn: 'الحركة تعمل', motionOff: 'الحركة متوقفة', soundOn: 'الصوت يعمل', soundOff: 'الصوت مكتوم', copied: 'تم النسخ', failed: 'تعذّر النسخ', close: 'العودة إلى المتجر', prev: 'السابق', next: 'التالي', add: 'أضف إلى السلة', added: 'في السلة', nextshop: 'المتجر المجاور:', broken: 'يوجد خطأ في الكود: ', nojs: 'لا يحتاج إلى JavaScript.', how: { tap: 'اضغط', drag: 'اسحب', hover: 'مرّر المؤشر', hold: 'اضغط مطولاً', type: 'اكتب', scroll: 'مرّر', watch: 'شاهد' },
    intro: `تجوّل في الشارع، وادخل أي متجر، والعب بكل ما فيه. ${ITEMS.length} عنصراً، وكلها مجانية لتأخذها معك.`, surprise: 'فاجئني', foot: 'كل عنصر مكتوب من الصفر بلغات HTML وCSS وJavaScript فقط، دون مكتبات، وبرخصة MIT.', accent: 'اللون', ground: 'الجدار', speed: 'السرعة', code: 'الكود', reset: 'استعادة', chtml: 'نسخ HTML', creact: 'نسخ React', cprompt: 'نسخ طلب للذكاء الاصطناعي' },
};
$$('[data-t]').forEach(e => TEXT.en[e.dataset.t] = e.textContent);

const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('motion-bazaar-' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('motion-bazaar-' + k, JSON.stringify(v)); } catch {} } };
const KEYS = Object.keys(SHOPS), byId = Object.fromEntries(ITEMS.map(i => [i.id, i]));
let lang = store.get('lang', 'en'), basket = new Set(store.get('favs', []).filter(i => byId[i])), shop = KEYS[0], shown = [], cur = null, edit = {}, colors = {}, tab = 'css', speed = 1;
const t = k => TEXT[lang][k], nameOf = i => lang === 'ar' ? i.ar : i.name, shopName = k => SHOPS[k][lang === 'ar' ? 1 : 0];
const svg = d => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const PLUS = svg('M12 4v16M4 12h16'), CHECK = svg('m4 13 5 5L20 6'), ARROW = svg('M4 12h16m-6-6 6 6-6 6'), BAG = svg('M4 10h16l-2 10H6zM8 10l3-6M16 10l-3-6');
const signs = (en, ar) => lang === 'ar' ? `<span lang="ar">${ar}</span> <span lang="en">${en}</span>` : `<span lang="en">${en}</span> <span lang="ar">${ar}</span>`;

// Colors. At night every shop keeps its hue: dark walls, bright pieces.
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, k) => '#' + hex(a).map((v, i) => Math.round(v * k + hex(b)[i] * (1 - k)).toString(16).padStart(2, '0')).join('');
const shade = (h, sat, light) => { const [r, g, b] = hex(h).map(v => v / 255), x = Math.max(r, g, b), n = Math.min(r, g, b), d = x - n, H = !d ? 0 : x === r ? ((g - b) / d + 6) % 6 : x === g ? (b - r) / d + 2 : (r - g) / d + 4, S = d < .06 ? .08 : sat, k = i => { const q = (i + H * 2) % 12; return Math.round(255 * (light - S * Math.min(light, 1 - light) * Math.max(-1, Math.min(q - 3, 9 - q, 1)))).toString(16).padStart(2, '0'); }; return '#' + k(0) + k(8) + k(4); };
const media = matchMedia('(prefers-color-scheme: dark)');
let theme = store.get('theme', null);
const isDark = () => (theme ?? document.documentElement.dataset.theme ?? (media.matches ? 'dark' : 'light')) === 'dark';
const HALL = ['', '', '#efe6d6'];
const palette = (c, wall = SHOPS[c][2], dark = isDark()) => { const [, , , a, b] = SHOPS[c]; return dark ? { a: shade(a, .9, .66), b, i: '#f6f4fb', p: '#15131d', g: shade(wall, .42, .17), l: '#ffffff33' } : { a, b, i: '#1c1a22', p: '#ffffff', g: wall, l: '#1c1a2226' }; };
const wood = c => isDark() ? shade(SHOPS[c][3], .5, .33) : mix(SHOPS[c][3], '#1c1a22', .62);
const paint = (el, pal) => Object.entries(pal).forEach(([k, v]) => el.style.setProperty('--' + k, v));

// Puts an item in its own shadow root, so its styles never leak.
const settle = root => { if (calm()) root.getAnimations?.().forEach(a => { if (a.effect.getTiming().iterations === Infinity) { a.currentTime = 1300; a.pause(); } }); };
const mount = (host, { html, css, js }, pal, { full, rate = 1 } = {}) => {
  const root = host.shadowRoot || host.attachShadow({ mode: 'open' });
  root.innerHTML = `<style>:host{display:block}${BASE}${full ? '' : 'canvas{touch-action:pan-y!important}'}\n${css}</style><fidget-item class="fidget" dir="ltr">${html}</fidget-item>`;
  const el = root.lastChild;
  paint(el, pal);
  host.style.background = pal.g;
  el.rate = rate;
  js?.(el);
  if (calm()) requestAnimationFrame(() => settle(root));
  else if (rate !== 1) root.getAnimations?.().forEach(a => a.playbackRate = rate);
  return root;
};
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let still = store.get('still', reduced.matches), mute = store.get('mute', false);
globalThis.fidgetStill = still; globalThis.fidgetMute = mute;

// Items start when they come near the screen.
const jobs = new WeakMap();
const io = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; io.unobserve(e.target); jobs.get(e.target)?.(); }), { rootMargin: '300px' });
const later = (node, fn) => { jobs.set(node, fn); io.unobserve(node); io.observe(node); };

// The street of shopfronts.
const street = () => {
  const s = $('#street'), x = s.scrollLeft;
  s.innerHTML = KEYS.map(k => `<div class="front" data-k="${k}"><button class="board"></button><div class="awning"></div><div class="window"><div></div></div><div class="sill"></div></div>`).join('');
  $$('.front').forEach(f => { const k = f.dataset.k, p = palette(k, SHOPS[k][2], false); paint(f, { ...p, w: isDark() ? shade(SHOPS[k][3], .4, .24) : mix(SHOPS[k][2], SHOPS[k][3], .8), f: mix(SHOPS[k][3], '#1c1a22', isDark() ? .4 : .62) }); f.querySelector('.board').onclick = () => enter(k, 1); later(f.querySelector('.window > div'), () => mount(f.querySelector('.window > div'), byId[SHOPS[k][5]], p)); });
  s.scrollLeft = x; boards();
};
const boards = () => $$('.front').forEach(f => { const [en, ar] = SHOPS[f.dataset.k], a = lang === 'ar'; f.querySelector('.board').innerHTML = `<span lang="${lang}">${a ? ar : en}</span><small lang="${a ? 'en' : 'ar'}">${a ? en : ar}</small>`; f.classList.toggle('here', f.dataset.k === shop); });
{ // Drag the street sideways with a mouse.
  const s = $('#street'); let x = null, from;
  s.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && !e.target.closest('.window,button')) { x = e.clientX; from = s.scrollLeft; } });
  addEventListener('pointermove', e => { if (x !== null) s.scrollLeft = from - (e.clientX - x); });
  addEventListener('pointerup', () => x = null);
}

// Inside a shop, the basket, or the search results.
const norm = s => s.toLowerCase().normalize('NFKD').replace(/[\u064b-\u065f\u0300-\u036f]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');
const hay = Object.fromEntries(ITEMS.map(i => [i.id, norm([i.name, i.ar, i.cat, ...SHOPS[i.cat].slice(0, 2), TEXT.en.how[i.how], TEXT.ar.how[i.how]].join(' '))]));
const isShop = () => shop in SHOPS && !$('#search').value.trim();
const wallOf = c => isShop() ? SHOPS[c][2] : HALL[2];
const shelves = () => {
  const w = norm($('#search').value).split(/\s+/).filter(Boolean), m = $('#shop');
  shown = w.length ? ITEMS.filter(i => w.every(x => hay[i.id].includes(x))) : shop === 'basket' ? [...basket].map(i => byId[i]) : ITEMS.filter(i => i.cat === shop).sort((a, b) => (b.id === SHOPS[shop][5]) - (a.id === SHOPS[shop][5]));
  const c = isShop() ? shop : 'oasis';
  paint(m, { ...palette(c, wallOf(c)), f: wood(c) });
  $('#sname').innerHTML = w.length ? t('found') : shop === 'basket' ? t('baskett') : signs(SHOPS[shop][0], SHOPS[shop][1]);
  $('#sline').textContent = w.length ? t('foundl')(shown.length) : shop === 'basket' ? t('basketl') : SHOPS[shop][lang === 'ar' ? 7 : 6];
  $('#shelves').innerHTML = shown.length ? shown.map(i => `<article class="spot" data-id="${i.id}"><div class="live"></div><div class="plank"></div><div class="tag"><button class="name">${nameOf(i)} <small>${t('how')[i.how]}</small></button><button class="add"></button></div></article>`).join('') : `<p class="empty">${w.length ? t('none') : t('empty')}</p>`;
  $$('.spot').forEach(s => { const i = byId[s.dataset.id], p = palette(i.cat, wallOf(i.cat)), l = s.querySelector('.live'); s.style.setProperty('--a', p.a); s.querySelector('.name').onclick = () => location.hash = i.id; s.querySelector('.add').onclick = () => carry(i.id); later(l, () => mount(l, i, p)); });
  const n = KEYS[(KEYS.indexOf(shop) + 1) % KEYS.length], b = $('#nextshop'), np = palette(n);
  b.hidden = !isShop(); b.className = 'flip'; b.innerHTML = `${t('nextshop')} ${shopName(n)} ${ARROW}`; b.style.setProperty('--na', np.a); b.style.setProperty('--np', np.p); b.onclick = () => enter(n, 1);
  carried(); boards();
};
const enter = (k, go) => {
  shop = k; $('#search').value = ''; shelves();
  if (!cur) history.replaceState(null, '', '#shop/' + k);
  const f = $(`.front[data-k="${k}"]`), s = $('#street');
  if (f) s.scrollTo({ left: s.scrollLeft + f.getBoundingClientRect().left - s.getBoundingClientRect().left - (s.clientWidth - f.offsetWidth) / 2, behavior: calm() ? 'auto' : 'smooth' });
  if (go) $('#shop').scrollIntoView({ behavior: calm() ? 'auto' : 'smooth' });
};
const carry = id => { basket.has(id) ? basket.delete(id) : basket.add(id); store.set('favs', [...basket]); if (shop === 'basket' && !$('#search').value.trim() && !cur) shelves(); else carried(); const b = $('#basket'); b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); };
const carried = () => {
  $('#basket').innerHTML = `${BAG}<span>${t('basket')}</span><b>${basket.size}</b>`;
  $$('.spot').forEach(s => { const on = basket.has(s.dataset.id), b = s.querySelector('.add'); b.innerHTML = on ? CHECK : PLUS; b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', `${t('add')}: ${nameOf(byId[s.dataset.id])}`); });
  if (cur) { const on = basket.has(cur.id); $('#fav').innerHTML = (on ? CHECK : PLUS) + `<span>${t(on ? 'added' : 'add')}</span>`; $('#fav').setAttribute('aria-pressed', on); }
};
let typing;
$('#search').oninput = () => { clearTimeout(typing); typing = setTimeout(() => { shelves(); if ($('#shop').getBoundingClientRect().top < 0) $('#shop').scrollIntoView(); }, 160); };
$('#search').onkeydown = e => { if (e.key === 'Enter') { clearTimeout(typing); shelves(); $('#shop').scrollIntoView(); } };
$('#basket').onclick = () => enter('basket', 1);
$('#surprise').onclick = () => { location.hash = ITEMS[Math.random() * ITEMS.length | 0].id; };

const words = () => {
  document.documentElement.lang = lang; document.documentElement.dir = t('dir');
  $$('[data-t]').forEach(e => e.textContent = t(e.dataset.t));
  $('#lang').textContent = lang === 'ar' ? 'English' : 'العربية'; $('#lang').lang = lang === 'ar' ? 'en' : 'ar';
  $('#search').placeholder = t('search'); $('#search').setAttribute('aria-label', t('search'));
  $('#motion').textContent = t(still ? 'motionOff' : 'motionOn'); $('#sound').textContent = t(mute ? 'soundOff' : 'soundOn');
  $('#sun').setAttribute('aria-label', t(isDark() ? 'day' : 'night')); $('#sun').title = t(isDark() ? 'day' : 'night');
  for (const [k, d] of [['close', 'M20 12H4m6-6-6 6 6 6'], ['prev', 'm15 5-7 7 7 7'], ['next', 'm9 5 7 7-7 7']]) { const b = $('#' + k); b.innerHTML = svg(d); b.classList.add('flip'); b.setAttribute('aria-label', t(k)); }
  if (cur) title();
};
$('#lang').onclick = () => { lang = lang === 'ar' ? 'en' : 'ar'; store.set('lang', lang); words(); shelves(); $('#street').scrollLeft = 0; };
let was;
const refresh = force => { const d = isDark(); if (!force && d === was) return; was = d; document.documentElement.classList.toggle('dark', d); street(); shelves(); words(); if (cur) { colors = {}; swatches(); stage(); } };
$('#sun').onclick = () => { theme = isDark() ? 'light' : 'dark'; store.set('theme', theme); refresh(); };
$('#motion').onclick = () => { still = !still; globalThis.fidgetStill = still; store.set('still', still); refresh(1); };
$('#sound').onclick = () => { mute = !mute; globalThis.fidgetMute = mute; store.set('mute', mute); words(); };
media.addEventListener('change', () => refresh());
new MutationObserver(() => refresh()).observe(document.documentElement, { attributeFilter: ['data-theme'] });

// The counter keeps the item's own 320 by 220 layout and scales it up.
const fit = box => { const f = box.shadowRoot?.querySelector('.fidget'); if (!f) return; const w = box.clientWidth, h = box.clientHeight, s = Math.min(w / 340, (h - 200) / 220, 3); f.style.cssText += `;position:absolute;left:50%;top:50%;width:${w / s}px;height:${h / s}px;transform:translate(-50%,-50%) scale(${s})`; };
const place = (box, item, pal, o) => { box.replaceChildren(); const h = document.createElement('div'); h.style.cssText = 'position:absolute;inset:0;overflow:hidden'; box.append(h); mount(h, { ...item, js: el => { fit(h); item.js?.(el); } }, pal, { full: 1, ...o }); };
const src = () => ({ html: edit.html ?? cur.html, css: edit.css ?? cur.css, js: edit.js ?? (cur.js ? cur.js.toString() : '') });
const pal = () => ({ ...palette(cur.cat), ...colors });
const stage = () => {
  $('#err').textContent = ''; paint($('#counter'), pal());
  const s = src(); let fn = cur.js;
  if (edit.js !== undefined) {
    globalThis.fidgetEdit = undefined;
    const tag = document.createElement('script');
    const bad = e => { $('#err').textContent = t('broken') + e.message; e.preventDefault(); };
    addEventListener('error', bad); tag.textContent = `globalThis.fidgetEdit = ${edit.js.trim() || 'null'}`; document.head.append(tag); tag.remove(); removeEventListener('error', bad);
    fn = globalThis.fidgetEdit;
    if (fn === undefined) return;
  }
  try { place($('#stage'), { html: s.html, css: s.css, js: fn }, pal(), { rate: speed }); } catch (e) { $('#err').textContent = t('broken') + e.message; }
};
const swatches = () => { $('#accent').value = pal().a; $('#ground').value = pal().g; };
const title = () => { $('#dname').textContent = nameOf(cur); $('#dhow').textContent = `${shopName(cur.cat)} · ${t('how')[cur.how]}`; carried(); };
const code = () => { const s = src()[tab]; $('#code').value = s; $('#code').placeholder = tab === 'js' ? t('nojs') : ''; $('#code').scrollTop = 0; $$('#tabs [data-k]').forEach(b => { b.classList.toggle('on', b.dataset.k === tab); b.setAttribute('aria-pressed', b.dataset.k === tab); }); $('#reset').disabled = !Object.keys(edit).length; };
const open = i => { cur = i; edit = {}; colors = {}; speed = 1; $('#speed').value = 1; $('#speedv').textContent = '1×'; title(); swatches(); code(); if (!$('#counter').open) $('#counter').showModal(); stage(); };
const step = d => { const l = shown.includes(cur) ? shown : ITEMS; location.hash = l[(l.indexOf(cur) + d + l.length) % l.length].id; };
const shut = () => { if ($('#counter').open) $('#counter').close(); };
$('#counter').addEventListener('close', () => { $('#stage').replaceChildren(); cur = null; history.replaceState(null, '', '#shop/' + shop); });
$('#close').onclick = shut; $('#prev').onclick = () => step(-1); $('#next').onclick = () => step(1); $('#fav').onclick = () => carry(cur.id);
$('#openc').onclick = () => { const on = $('#counter').classList.toggle('coding'); $('#openc').setAttribute('aria-expanded', on); setTimeout(() => cur && stage(), calm() ? 0 : 470); };
$('#tabs').onclick = e => { if (e.target.id === 'reset') { edit = {}; code(); stage(); } else if (e.target.dataset.k) { tab = e.target.dataset.k; code(); } };
let wait, sized;
addEventListener('resize', () => { clearTimeout(sized); sized = setTimeout(() => cur ? document.activeElement !== $('#code') && stage() : innerWidth !== width && (width = innerWidth, shelves()), 250); });
let width = innerWidth;
$('#code').oninput = () => { edit[tab] = $('#code').value; $('#reset').disabled = false; clearTimeout(wait); wait = setTimeout(() => cur && stage(), 300); };
$('#code').onkeydown = e => { if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); $('#code').setRangeText('  ', $('#code').selectionStart, $('#code').selectionEnd, 'end'); $('#code').oninput(); } };
$('#accent').oninput = e => { colors.a = e.target.value; stage(); }; $('#ground').oninput = e => { colors.g = e.target.value; stage(); };
// Speed slows CSS animations and transitions, and the item's own frame loop.
$('#speed').oninput = e => { speed = +e.target.value; $('#speedv').textContent = speed + '×'; const f = $('#stage').firstChild?.shadowRoot?.querySelector('.fidget'); if (f) f.rate = speed; };
setInterval(() => { if (cur && !calm()) $('#stage').firstChild?.shadowRoot?.getAnimations?.().forEach(a => { if (a.playbackRate !== speed) a.playbackRate = speed; }); }, 80);
addEventListener('keydown', e => {
  const busy = e.composedPath()[0].matches?.('input,textarea,[role=slider],[tabindex]');
  if (e.key === '/' && !busy && !cur) { e.preventDefault(); $('#search').focus(); }
  if (cur && !busy && e.key === 'ArrowRight') step(lang === 'ar' ? -1 : 1);
  if (cur && !busy && e.key === 'ArrowLeft') step(lang === 'ar' ? 1 : -1);
});

// Copying: one HTML file, a React component, or a prompt for an AI assistant.
const needs = js => { const out = new Set(), scan = s => { for (const k in KIT) if (!out.has(k) && new RegExp(`(?<![\\w.$-])${k}\\(`).test(s)) { out.add(k); scan(KIT[k].slice(KIT[k].indexOf('='))); } }; scan(js); return Object.keys(KIT).filter(k => out.has(k)).map(k => KIT[k]).join('\n'); };
const vars = () => Object.entries(pal()).map(([k, v]) => `--${k}: ${v};`).join(' ');
const asHtml = () => { const s = src(); return `<!DOCTYPE html>\n<html lang="en">\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>${cur.name}</title>\n<!-- ${cur.name} from Motion Bazaar, MIT license. Colors: a accent, b second, i ink, p paper, g ground, l line. -->\n<style>\n:root { ${vars()} }\nbody { margin: 0; min-height: 100vh; display: grid; place-items: center; background: var(--g); }\n.fidget { width: 320px !important; height: 220px !important; }\n${BASE}\n${s.css}\n</style>\n<fidget-item class="fidget">${s.html}</fidget-item>\n${s.js ? `<script>\n${needs(s.js)}\n(${s.js})(document.querySelector('.fidget'));\n</` + 'script>\n' : ''}</html>\n`; };
const asReact = () => { const s = src(), n = cur.name.replace(/[^A-Za-z0-9]+(.)?/g, (_, c) => (c || '').toUpperCase()), q = x => x.replace(/[\\`]|\$\{/g, '\\$&'); return `// ${cur.name} from Motion Bazaar, MIT license.\nimport { useEffect, useRef } from 'react';\n\nconst css = \`${q(BASE)}\n${q(s.css)}\`;\nconst html = \`${q(s.html)}\`;\n${s.js ? `\n${needs(s.js)}\n\nconst setup = ${s.js};\n` : ''}\nexport default function ${n}({ width = 320, height = 220, colors = {} }) {\n  const host = useRef(null);\n  useEffect(() => {\n    const root = host.current.shadowRoot ?? host.current.attachShadow({ mode: 'open' });\n    root.innerHTML = \`<style>\${css}</style><fidget-item class="fidget">\${html}</fidget-item>\`;\n${s.js ? "    setup(root.querySelector('.fidget'));\n" : ''}    return () => { root.innerHTML = ''; };\n  }, []);\n  return <div ref={host} style={{ width, height, ${Object.entries(pal()).map(([k, v]) => `'--${k}': '${v}'`).join(', ')}, ...colors }} />;\n}\n`; };
const asPrompt = () => `Add the "${cur.name}" interaction to my project. Match my framework, file layout, colors and fonts. Keep the motion, the keyboard support and the reduced-motion handling as they are. The variables are: a accent, b second color, i ink, p paper, g ground, l line. Here is a complete working version to start from:\n\n\`\`\`html\n${asHtml()}\`\`\`\n`;
const copy = async s => { try { await navigator.clipboard.writeText(s); return true; } catch { const a = document.createElement('textarea'); a.value = s; $('#counter').append(a); a.select(); let ok = false; try { ok = document.execCommand('copy'); } catch {} a.remove(); return ok; } };
$('.copy').onclick = async e => { const b = e.target.closest('button'); if (!b || b.dataset.busy) return; b.dataset.busy = 1; const ok = await copy({ html: asHtml, react: asReact, prompt: asPrompt }[b.dataset.c]()); b.textContent = ok ? t('copied') : t('failed'); setTimeout(() => { b.textContent = t(b.dataset.t); delete b.dataset.busy; }, 1300); };

const route = () => { const h = decodeURIComponent(location.hash.slice(1)), i = byId[h]; if (i) { if (!cur && shop !== 'basket' && !$('#search').value) { shop = i.cat; shelves(); } return open(i); } shut(); const k = h.replace('shop/', ''); if (k !== shop && (k in SHOPS || k === 'basket')) { shop = k; shelves(); } };
addEventListener('hashchange', route);
refresh(1);
route();
globalThis.gallery = { ITEMS, SHOPS, asHtml, asReact, open };
}
