{
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
// Category: name, Arabic name, ground, accent, second color.
const CATS = {
  switches: ['Switches', 'مفاتيح', '#ffd9cf', '#d8351f', '#ffc53d'], buttons: ['Buttons', 'أزرار', '#d3e3ff', '#2457e6', '#ff9dba'], sliders: ['Sliders', 'منزلقات', '#ffe69c', '#c2410c', '#45c4b5'],
  inputs: ['Inputs', 'حقول الإدخال', '#c9eedb', '#0b7a53', '#ffb84d'], navigation: ['Navigation', 'التنقل', '#e3d9ff', '#6236d9', '#ffd23f'], cards: ['Cards', 'بطاقات', '#ffd3e3', '#d0206a', '#7fd6ff'],
  loaders: ['Loaders', 'مؤشرات التحميل', '#c7edff', '#0070ae', '#ffcb47'], text: ['Text', 'نصوص', '#e6f294', '#b8207a', '#5cc0ff'], physics: ['Physics', 'فيزياء', '#ffcfa6', '#c43800', '#8b98ff'],
  backgrounds: ['Backgrounds', 'خلفيات', '#d9d8ff', '#4338ca', '#ff9d5c'], charts: ['Charts', 'مخططات', '#b9ecdf', '#00786b', '#ff9f68'], feedback: ['Feedback', 'تنبيهات', '#ffdc8f', '#a82a5c', '#7ccfb0'], icons: ['Icons', 'أيقونات', '#e4e4ea', '#d4186c', '#ffd54a'],
};
const TEXT = {
  en: { dir: 'ltr', all: 'All', favs: 'Favorites', search: 'Search', motionOn: 'Motion on', motionOff: 'Motion off', none: 'Nothing here yet. Try another word, or tap a heart to save a favorite.', copied: 'Copied', failed: 'Copy failed', close: 'Close', prev: 'Previous', next: 'Next', fav: 'Favorite', broken: 'This code has an error: ', nojs: 'No JavaScript needed.', how: { tap: 'Tap', drag: 'Drag', hover: 'Hover', hold: 'Hold', type: 'Type', scroll: 'Scroll', watch: 'Watch' } },
  ar: { dir: 'rtl', all: 'الكل', favs: 'المفضلة', search: 'بحث', motionOn: 'الحركة تعمل', motionOff: 'الحركة متوقفة', none: 'لا توجد نتائج. جرّب كلمة أخرى، أو اضغط القلب لحفظ عنصر في المفضلة.', copied: 'تم النسخ', failed: 'تعذّر النسخ', close: 'إغلاق', prev: 'السابق', next: 'التالي', fav: 'المفضلة', broken: 'يوجد خطأ في الكود: ', nojs: 'لا يحتاج إلى JavaScript.', how: { tap: 'اضغط', drag: 'اسحب', hover: 'مرّر المؤشر', hold: 'اضغط مطولاً', type: 'اكتب', scroll: 'مرّر', watch: 'شاهد' },
    title: 'عناصر واجهة لن تتوقف عن لمسها', intro: `${ITEMS.length} من المفاتيح والمنزلقات ومؤشرات التحميل والألعاب الصغيرة. جرّبها، غيّر ألوانها، عدّل الكود مباشرة، ثم انسخه إلى مشروعك.`, surprise: 'أرني عنصراً عشوائياً', foot: 'كل عنصر مكتوب من الصفر بلغات HTML وCSS وJavaScript فقط، دون مكتبات، وبرخصة MIT.', accent: 'اللون', ground: 'الخلفية', speed: 'السرعة', reset: 'استعادة', chtml: 'نسخ HTML', creact: 'نسخ React', cprompt: 'نسخ طلب للذكاء الاصطناعي' },
};
$$('[data-t]').forEach(e => TEXT.en[e.dataset.t] = e.textContent);
const FIRST = ['jelly-blob', 'day-and-night', 'truchet-tiles', 'dock-magnifier', 'bendy-slider', 'letter-roll', 'gear-mesh', 'password-bear', 'swipe-deck', 'shadow-stack', 'radar-shape', 'streak-flame', 'zipper', 'sun-to-moon', 'bubble-wrap', 'ball-pit'];
const HERO = ['eye-followers', 'spinner-toy', 'jelly-blob', 'bubble-wrap', 'fader-bank', 'ball-pit', 'bead-maze', 'expand-panels'];

const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('little-touches-' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('little-touches-' + k, JSON.stringify(v)); } catch {} } };
const byId = Object.fromEntries(ITEMS.map(i => [i.id, i]));
let lang = store.get('lang', 'en'), favs = new Set(store.get('favs', [])), cat = 'all', shown = [], cur = null, edit = {}, colors = {}, tab = 'css', speed = 1;
const t = k => TEXT[lang][k], nameOf = i => lang === 'ar' ? i.ar : i.name;
const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const HEART = svg('M12 20S4 15 4 9.2A4.2 4.2 0 0 1 12 7a4.2 4.2 0 0 1 8 2.2C20 15 12 20 12 20Z');

// Colors. Dark mode mixes the same palette toward night.
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, k) => '#' + hex(a).map((v, i) => Math.round(v * k + hex(b)[i] * (1 - k)).toString(16).padStart(2, '0')).join('');
const media = matchMedia('(prefers-color-scheme: dark)');
const isDark = () => { const s = document.documentElement.dataset.theme; return s ? s === 'dark' : media.matches; };
const palette = c => { const [, , g, a, b] = CATS[c]; return isDark() ? { a: mix(a, '#ffffff', .55), b: mix(b, '#121118', .62), i: '#f6f4fb', p: '#16141c', g: mix(a, '#1a1822', .32), l: '#ffffff33' } : { a, b, i: '#1c1a22', p: '#ffffff', g, l: '#1c1a2226' }; };
const paint = (el, pal) => Object.entries(pal).forEach(([k, v]) => el.style.setProperty('--' + k, v));

// Puts an item in its own shadow root, so its styles never leak.
const settle = root => { if (calm()) root.getAnimations?.().forEach(a => { if (a.effect.getTiming().iterations === Infinity) { a.currentTime = 1300; a.pause(); } }); };
const mount = (host, { html, css, js }, pal, { full, rate = 1 } = {}) => {
  const root = host.shadowRoot || host.attachShadow({ mode: 'open' });
  root.innerHTML = `<style>:host{display:block}${BASE}${full ? '' : 'canvas{touch-action:pan-y!important}'}\n${css}</style><fidget-item class="fidget" dir="ltr">${html}</fidget-item>`;
  const el = root.lastChild;
  paint(el, pal);
  el.style.background = '';
  host.style.background = pal.g;
  el.rate = rate;
  js?.(el);
  if (calm()) requestAnimationFrame(() => settle(root));
  else if (rate !== 1) root.getAnimations?.().forEach(a => a.playbackRate = rate);
  return root;
};
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let still = store.get('still', reduced.matches);
globalThis.fidgetStill = still;

// Gallery order: a hand-picked start, then every category spread evenly.
const seen = {}, total = {};
ITEMS.forEach(i => total[i.cat] = (total[i.cat] || 0) + 1);
const rank = i => { const f = FIRST.indexOf(i.id), n = seen[i.cat] = (seen[i.cat] || 0) + 1; return f >= 0 ? f - 100 : (n - .5) / total[i.cat]; };
const order = ITEMS.map(i => [rank(i), i]).sort((a, b) => a[0] - b[0]).map(x => x[1]);

const live = new Set();
const io = new IntersectionObserver(es => es.forEach(e => { const c = e.target; if (e.isIntersecting && !live.has(c)) { live.add(c); draw(c); } }), { rootMargin: '400px' });
const draw = c => { const i = byId[c.dataset.id]; mount(c.firstChild, i, palette(i.cat)); };
const cards = order.map(i => {
  const c = document.createElement('article');
  c.className = 'card'; c.dataset.id = i.id;
  c.innerHTML = `<div class="live"></div><div class="cap"><button class="name"></button><span></span><button class="heart" aria-pressed="false">${HEART}</button></div>`;
  c.querySelector('.name').onclick = () => location.hash = i.id;
  c.querySelector('.heart').onclick = () => like(i.id);
  $('#grid').append(c);
  io.observe(c);
  return c;
});
const paintCards = () => cards.forEach(c => paint(c, palette(byId[c.dataset.id].cat)));
const like = id => { favs.has(id) ? favs.delete(id) : favs.add(id); store.set('favs', [...favs]); hearts(); if (cat === 'favs') filter(); bar(); };
const hearts = () => { cards.forEach(c => c.querySelector('.heart').setAttribute('aria-pressed', favs.has(c.dataset.id))); if (cur) $('#fav').setAttribute('aria-pressed', favs.has(cur.id)); };

const norm = s => s.toLowerCase().normalize('NFKD').replace(/[\u064b-\u065f\u0300-\u036f]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');
const hay = Object.fromEntries(ITEMS.map(i => [i.id, norm([i.name, i.ar, i.cat, ...CATS[i.cat].slice(0, 2), TEXT.en.how[i.how], TEXT.ar.how[i.how]].join(' '))]));
const filter = () => {
  const w = norm($('#search').value).split(/\s+/).filter(Boolean);
  shown = [];
  cards.forEach(c => { const i = byId[c.dataset.id], ok = (cat === 'all' || (cat === 'favs' ? favs.has(i.id) : i.cat === cat)) && w.every(x => hay[i.id].includes(x)); c.hidden = !ok; if (ok) shown.push(i); });
  $('#none').hidden = shown.length > 0;
};
const bar = () => {
  const x = $('#cats').scrollLeft;
  $('#cats').innerHTML = [['all', t('all'), ITEMS.length], ['favs', t('favs'), favs.size], ...Object.entries(CATS).map(([k, v]) => [k, v[lang === 'ar' ? 1 : 0], total[k], v[3]])].map(([k, n, c, col]) => `<button data-k="${k}" class="${k === cat ? 'on' : ''}" aria-pressed="${k === cat}">${col ? `<i style="--c:${col}"></i>` : ''}${n}<s>${c}</s></button>`).join('');
  $('#cats').scrollLeft = x;
};
$('#cats').onclick = e => { const b = e.target.closest('button'); if (!b) return; cat = b.dataset.k; bar(); filter(); const y = $('#grid').getBoundingClientRect().top + scrollY - $('#bar').offsetHeight; if (scrollY > y) scrollTo(0, y); };
$('#search').oninput = filter;

const words = () => {
  document.documentElement.lang = lang; document.documentElement.dir = t('dir');
  $$('[data-t]').forEach(e => e.textContent = t(e.dataset.t));
  $('#lang').textContent = lang === 'ar' ? 'English' : 'العربية'; $('#lang').lang = lang === 'ar' ? 'en' : 'ar';
  $('#search').placeholder = t('search'); $('#search').setAttribute('aria-label', t('search'));
  $('#motion').textContent = still ? t('motionOff') : t('motionOn'); $('#motion').setAttribute('aria-pressed', !still);
  $('#none').textContent = t('none');
  for (const [k, d] of [['close', 'm6 6 12 12M18 6 6 18'], ['prev', 'm15 5-7 7 7 7'], ['next', 'm9 5 7 7-7 7']]) { $('#' + k).innerHTML = svg(d); $('#' + k).setAttribute('aria-label', t(k)); }
  $('#fav').innerHTML = HEART; $('#fav').setAttribute('aria-label', t('fav'));
  cards.forEach(c => { const i = byId[c.dataset.id]; c.querySelector('.name').textContent = nameOf(i); c.querySelector('.cap span').textContent = t('how')[i.how]; c.querySelector('.heart').setAttribute('aria-label', `${t('fav')}: ${nameOf(i)}`); });
  if (hero) $('#bigname').textContent = nameOf(hero);
  if (cur) title();
  bar();
};
$('#lang').onclick = () => { lang = lang === 'ar' ? 'en' : 'ar'; store.set('lang', lang); words(); };
const refresh = () => { document.body.classList.toggle('dark', isDark()); paintCards(); live.clear(); cards.forEach(c => { io.unobserve(c); io.observe(c); }); if (hero) showHero(hero); if (cur) { colors = {}; swatches(); stage(); } };
$('#motion').onclick = () => { still = !still; globalThis.fidgetStill = still; store.set('still', still); words(); refresh(); };
media.addEventListener('change', refresh);
new MutationObserver(refresh).observe(document.documentElement, { attributeFilter: ['data-theme'] });

// Large previews keep the item's own 320 by 220 layout and scale it up.
const fit = (box, room = 1) => { const f = box.shadowRoot?.querySelector('.fidget'); if (!f) return; const w = box.clientWidth, h = box.clientHeight, s = Math.min(w / 320, h / 220, 2.1) * room; f.style.cssText += `;position:absolute;left:50%;top:50%;width:${w / s}px;height:${h / s}px;transform:translate(-50%,-50%) scale(${s})`; };
let hero = null;
const place = (box, item, pal, o) => { box.replaceChildren(); const h = document.createElement('div'); h.style.cssText = 'position:absolute;inset:0;overflow:hidden'; box.append(h); const ghost = { ...item, js: el => { fit(h, o?.room); item.js?.(el); } }; mount(h, ghost, pal, { full: 1, ...o }); return h; };
const showHero = i => { hero = i; place($('#big'), i, palette(i.cat), { room: .92 }); $('#bigname').textContent = nameOf(i); };
$('#bigname').onclick = () => location.hash = hero.id;
$('#surprise').onclick = () => { let i; do i = ITEMS[Math.random() * ITEMS.length | 0]; while (i === hero); showHero(i); };

// Item sheet
const src = () => ({ html: edit.html ?? cur.html, css: edit.css ?? cur.css, js: edit.js ?? (cur.js ? cur.js.toString() : '') });
const pal = () => ({ ...palette(cur.cat), ...colors });
const stage = () => {
  $('#err').textContent = '';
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
const title = () => { $('#dname').textContent = nameOf(cur); $('#dhow').textContent = `${CATS[cur.cat][lang === 'ar' ? 1 : 0]} · ${t('how')[cur.how]}`; };
const code = () => { const s = src()[tab]; $('#code').value = s; $('#code').placeholder = tab === 'js' ? t('nojs') : ''; $('#code').scrollTop = 0; $$('#tabs [data-k]').forEach(b => { b.classList.toggle('on', b.dataset.k === tab); b.setAttribute('aria-pressed', b.dataset.k === tab); }); $('#reset').disabled = !Object.keys(edit).length; };
const open = i => { cur = i; edit = {}; colors = {}; speed = 1; $('#speed').value = 1; $('#speedv').textContent = '1×'; title(); swatches(); hearts(); code(); if (!$('#sheet').open) $('#sheet').showModal(); stage(); };
const step = d => { const l = shown.includes(cur) ? shown : order; location.hash = l[(l.indexOf(cur) + d + l.length) % l.length].id; };
const shut = () => { if ($('#sheet').open) $('#sheet').close(); };
$('#sheet').addEventListener('close', () => { $('#stage').replaceChildren(); cur = null; if (location.hash.length > 1) history.replaceState(null, '', location.pathname + location.search); });
$('#sheet').onclick = e => { if (e.target === $('#sheet')) shut(); };
$('#close').onclick = shut; $('#prev').onclick = () => step(-1); $('#next').onclick = () => step(1); $('#fav').onclick = () => like(cur.id);
$('#tabs').onclick = e => { if (e.target.id === 'reset') { edit = {}; code(); stage(); } else if (e.target.dataset.k) { tab = e.target.dataset.k; code(); } };
let wait;
$('#code').oninput = () => { edit[tab] = $('#code').value; $('#reset').disabled = false; clearTimeout(wait); wait = setTimeout(() => cur && stage(), 300); };
$('#code').onkeydown = e => { if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); $('#code').setRangeText('  ', $('#code').selectionStart, $('#code').selectionEnd, 'end'); $('#code').oninput(); } };
$('#accent').oninput = e => { colors.a = e.target.value; stage(); }; $('#ground').oninput = e => { colors.g = e.target.value; stage(); };
// Speed slows CSS animations and transitions, and the item's own frame loop.
const raf = requestAnimationFrame.bind(globalThis);
$('#speed').oninput = e => { speed = +e.target.value; $('#speedv').textContent = speed + '×'; const f = $('#stage').firstChild?.shadowRoot?.querySelector('.fidget'); if (f) f.rate = speed; };
(function rates() { if (cur && speed !== 1 && !calm()) $('#stage').firstChild?.shadowRoot?.getAnimations?.().forEach(a => { if (a.playbackRate !== speed) a.playbackRate = speed; }); else if (cur && !calm()) $('#stage').firstChild?.shadowRoot?.getAnimations?.().forEach(a => { if (a.playbackRate !== 1) a.playbackRate = 1; }); setTimeout(() => raf(rates), 60); })();
addEventListener('keydown', e => {
  const typing = e.composedPath()[0].matches?.('input,textarea,[role=slider],[tabindex]');
  if (e.key === '/' && !typing && !cur) { e.preventDefault(); $('#search').focus(); }
  if (cur && !typing && e.key === 'ArrowRight') step(lang === 'ar' ? -1 : 1);
  if (cur && !typing && e.key === 'ArrowLeft') step(lang === 'ar' ? 1 : -1);
});

// Copying: one HTML file, a React component, or a prompt for an AI assistant.
const needs = js => { const out = new Set(), scan = s => { for (const k in KIT) if (!out.has(k) && new RegExp(`(?<![\\w.$-])${k}\\(`).test(s)) { out.add(k); scan(KIT[k].slice(KIT[k].indexOf('='))); } }; scan(js); return Object.keys(KIT).filter(k => out.has(k)).map(k => KIT[k]).join('\n'); };
const vars = () => Object.entries(pal()).map(([k, v]) => `--${k}: ${v};`).join(' ');
const asHtml = () => { const s = src(); return `<!DOCTYPE html>\n<html lang="en">\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>${cur.name}</title>\n<!-- ${cur.name} from Little Touches, MIT license. Colors: a accent, b second, i ink, p paper, g ground, l line. -->\n<style>\n:root { ${vars()} }\nbody { margin: 0; min-height: 100vh; display: grid; place-items: center; background: var(--g); }\n.fidget { width: 320px !important; height: 220px !important; }\n${BASE}\n${s.css}\n</style>\n<fidget-item class="fidget">${s.html}</fidget-item>\n${s.js ? `<script>\n${needs(s.js)}\n(${s.js})(document.querySelector('.fidget'));\n</` + 'script>\n' : ''}</html>\n`; };
const asReact = () => { const s = src(), n = cur.name.replace(/[^A-Za-z0-9]+(.)?/g, (_, c) => (c || '').toUpperCase()), q = x => x.replace(/[\\`]|\$\{/g, '\\$&'); return `// ${cur.name} from Little Touches, MIT license.\nimport { useEffect, useRef } from 'react';\n\nconst css = \`${q(BASE)}\n${q(s.css)}\`;\nconst html = \`${q(s.html)}\`;\n${s.js ? `\n${needs(s.js)}\n\nconst setup = ${s.js};\n` : ''}\nexport default function ${n}({ width = 320, height = 220, colors = {} }) {\n  const host = useRef(null);\n  useEffect(() => {\n    const root = host.current.shadowRoot ?? host.current.attachShadow({ mode: 'open' });\n    root.innerHTML = \`<style>\${css}</style><fidget-item class="fidget">\${html}</fidget-item>\`;\n${s.js ? "    setup(root.querySelector('.fidget'));\n" : ''}    return () => { root.innerHTML = ''; };\n  }, []);\n  return <div ref={host} style={{ width, height, ${Object.entries(pal()).map(([k, v]) => `'--${k}': '${v}'`).join(', ')}, ...colors }} />;\n}\n`; };
const asPrompt = () => `Add the "${cur.name}" interaction to my project. Match my framework, file layout, colors and fonts. Keep the motion, the keyboard support and the reduced-motion handling as they are. The variables are: a accent, b second color, i ink, p paper, g ground, l line. Here is a complete working version to start from:\n\n\`\`\`html\n${asHtml()}\`\`\`\n`;
const copy = async s => { try { await navigator.clipboard.writeText(s); return true; } catch { const a = document.createElement('textarea'); a.value = s; $('#sheet').append(a); a.select(); let ok = false; try { ok = document.execCommand('copy'); } catch {} a.remove(); return ok; } };
$('.copy').onclick = async e => { const b = e.target.closest('button'); if (!b || b.dataset.busy) return; b.dataset.busy = 1; const ok = await copy({ html: asHtml, react: asReact, prompt: asPrompt }[b.dataset.c]()); b.textContent = ok ? t('copied') : t('failed'); setTimeout(() => { b.textContent = t(b.dataset.t); delete b.dataset.busy; }, 1300); };

const route = () => { const i = byId[decodeURIComponent(location.hash.slice(1))]; if (i) open(i); else shut(); };
addEventListener('hashchange', route);
let rs, wide = innerWidth; addEventListener('resize', () => { clearTimeout(rs); rs = setTimeout(() => { if (wide !== innerWidth) { wide = innerWidth; live.clear(); cards.forEach(c => { io.unobserve(c); io.observe(c); }); } if (hero) showHero(hero); if (cur) stage(); }, 200); });
document.body.classList.toggle('dark', isDark());
paintCards(); filter(); words(); hearts();
showHero(byId[HERO[Math.random() * HERO.length | 0]]);
route();
globalThis.gallery = { ITEMS, asHtml, asReact, open };
}
