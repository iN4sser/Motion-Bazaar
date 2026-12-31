// The Motion Bazaar page: a side list, one section of live tiles per group, and a full view for the piece you open.
{
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
// Key: English and Arabic name, the pieces that stand first, and a line in both languages.
const GROUPS = {
  sliders: ['Sliders', 'منزلقات', 'fader-bank clock-setter bendy-slider xy-pad sun-arc accordion-bars balloon-altitude tape-measure range-pair hat-stack iris-aperture', 'Pick a value by dragging something better than a line.', 'اختر القيمة بسحب شيء أجمل من خط.'],
  physics: ['Physics', 'فيزياء', 'cloth-curtain verlet-rope pinball-bumpers spinner-toy', 'Things with weight, bounce and swing.', 'أشياء لها وزن وارتداد وتأرجح.'],
  games: ['Games', 'ألعاب', 'four-in-a-row maze-walk brick-breaker table-pong', 'Quick rounds for a short break.', 'جولات سريعة لاستراحة قصيرة.'],
  charts: ['Charts', 'مخططات', 'radar-shape goal-rings draw-your-curve gauge-needle', 'Numbers you can grab and move.', 'أرقام يمكنك الإمساك بها وتحريكها.'],
  music: ['Music', 'موسيقى', 'pocket-piano beat-grid drum-kit', 'Turn your sound on for these.', 'شغّل الصوت لهذه المجموعة.'],
  switches: ['Switches', 'مفاتيح', 'day-and-night toaster-switch jack-in-the-box zipper', 'On and off, with some character.', 'تشغيل وإيقاف بشيء من الشخصية.'],
  loaders: ['Loaders', 'مؤشرات التحميل', 'dot-sphere gear-mesh hamster-wheel moon-phases', 'Something good to watch while you wait.', 'شيء جميل تشاهده أثناء الانتظار.'],
  oasis: ['Oasis', 'الواحة', 'fanous-lantern star-lattice camel-walk crescent-watch', 'Coffee, camels and desert nights.', 'قهوة وجمال وليالي الصحراء.'],
  text: ['Text', 'نصوص', 'split-flap-board shadow-stack circular-text', 'Words that move when you touch them.', 'كلمات تتحرك عند لمسها.'],
  buttons: ['Buttons', 'أزرار', 'magnetic-button bubble-wrap neon-sign', 'Buttons that answer when you press.', 'أزرار تتجاوب عند الضغط.'],
  navigation: ['Navigation', 'التنقل', 'planet-orbit-nav metro-map cassette-tabs', 'Menus and tabs that know where you are.', 'قوائم وتبويبات تعرف مكانك.'],
  backgrounds: ['Backgrounds', 'خلفيات', 'flow-field truchet-tiles voronoi-cells topographic-lines', 'Patterns and scenes to put behind things.', 'نقوش ومشاهد لخلفية صفحتك.'],
  nature: ['Nature', 'الطبيعة', 'bird-on-a-wire firefly-jar spider-web', 'Things that grow, crawl and fly.', 'أشياء تنمو وتزحف وتطير.'],
  cards: ['Cards', 'بطاقات', 'hologram-card vinyl-sleeve scratch-card', 'Open them, flip them, tear them.', 'افتحها واقلبها ومزّقها.'],
  inputs: ['Inputs', 'حقول الإدخال', 'rotary-phone pattern-lock combination-safe', 'New ways to give an answer.', 'طرق جديدة لإدخال الإجابة.'],
  kitchen: ['Kitchen', 'المطبخ', 'pizza-builder kettle-whistle fruit-slice', 'Pour, flip, stir and slice.', 'صبّ واقلب وحرّك وقطّع.'],
  icons: ['Icons', 'أيقونات', 'sun-to-moon battery-charge camera-shutter', 'Small drawings that change shape.', 'رسوم صغيرة تغيّر شكلها.'],
  feedback: ['Feedback', 'تنبيهات', 'streak-flame success-stamp level-up', 'Clear ways to say what just happened.', 'طرق واضحة لتقول ما حدث للتو.'],
};
const TEXT = {
  en: { dir: 'ltr', search: 'Search', saved: 'Saved', nosaved: 'Nothing saved yet. Open a piece and press the bookmark.', none: 'No piece matches that. Try another word.', results: 'Results', pieces: n => n === 1 ? '1 piece' : `${n} pieces`, all: n => `Show all ${n}`, less: 'Show fewer', open: 'Open', motionOn: 'Motion is on', motionOff: 'Motion is off', soundOn: 'Sound is on', soundOff: 'Sound is off', copied: 'Copied', failed: 'Copy failed', close: 'Close', prev: 'Previous piece', next: 'Next piece', save: 'Save', broken: 'This code has an error: ', nojs: 'No JavaScript needed.', how: { tap: 'Tap', drag: 'Drag', hover: 'Hover', hold: 'Hold', type: 'Type', scroll: 'Scroll', watch: 'Watch' } },
  ar: { dir: 'rtl', search: 'بحث', saved: 'المحفوظات', nosaved: 'لا توجد محفوظات بعد. افتح عنصراً واضغط علامة الحفظ.', none: 'لا توجد نتيجة. جرّب كلمة أخرى.', results: 'النتائج', pieces: n => `العدد: ${n}`, all: n => `عرض الكل (${n})`, less: 'عرض أقل', open: 'فتح', motionOn: 'الحركة تعمل', motionOff: 'الحركة متوقفة', soundOn: 'الصوت يعمل', soundOff: 'الصوت مكتوم', copied: 'تم النسخ', failed: 'تعذّر النسخ', close: 'إغلاق', prev: 'العنصر السابق', next: 'العنصر التالي', save: 'حفظ', broken: 'يوجد خطأ في الكود: ', nojs: 'لا يحتاج إلى JavaScript.', how: { tap: 'اضغط', drag: 'اسحب', hover: 'مرّر المؤشر', hold: 'اضغط مطولاً', type: 'اكتب', scroll: 'مرّر', watch: 'شاهد' },
    h1: 'واجهات صغيرة صُنعت لتلعب بها', intro: `${ITEMS.length} من المفاتيح والمنزلقات ومؤشرات التحميل والألعاب وغيرها. جرّبها هنا، وعدّلها كما تحب، وانسخ الكود مجاناً.`, surprise: 'فاجئني', source: 'شاهده على GitHub', foot: 'كل عنصر مكتوب من الصفر بلغات HTML وCSS وJavaScript فقط، دون مكتبات، وبرخصة MIT.', accent: 'اللون', second: 'الثاني', ground: 'الخلفية', speed: 'السرعة', reset: 'استعادة', chtml: 'نسخ HTML', creact: 'نسخ React', cprompt: 'نسخ طلب للذكاء' },
};
$$('[data-t]').forEach(e => TEXT.en[e.dataset.t] = e.textContent);

const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('motion-bazaar-' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('motion-bazaar-' + k, JSON.stringify(v)); } catch {} } };
const KEYS = Object.keys(GROUPS), byId = Object.fromEntries(ITEMS.map(i => [i.id, i]));
let lang = store.get('lang', 'en'), saved = new Set(store.get('favs', []).filter(i => byId[i])), cur = null, edit = {}, colors = {}, tab = 'css', speed = 1, cols = 5;
const t = k => TEXT[lang][k], nameOf = i => lang === 'ar' ? i.ar : i.name, groupName = k => GROUPS[k][lang === 'ar' ? 1 : 0];
const icon = (d, c = '') => `<svg class="ic ${c}" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const MARK = 'M6 4h12v16l-6-5-6 5z';
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let still = store.get('still', reduced.matches), mute = store.get('mute', false);
globalThis.fidgetStill = still; globalThis.fidgetMute = mute;

const NIGHT = { a: '#4fd8ff', b: '#2f86b5', i: '#f2f9ff', p: '#1f4f70', g: '#0f2a3e', l: '#a9c6da33' };

// Puts an item in its own shadow root, so its styles never leak.
const mount = (host, { html, css, js }, pal, rate = 1) => {
  const root = host.shadowRoot || host.attachShadow({ mode: 'open' });
  root.innerHTML = `<style>:host{display:block}${BASE}\n${css}</style><fidget-item class="fidget" dir="ltr">${html}</fidget-item>`;
  const el = root.lastChild;
  for (const k in pal) el.style.setProperty('--' + k, pal[k]);
  el.rate = rate;
  js?.(el);
  if (calm()) requestAnimationFrame(() => root.getAnimations?.().forEach(a => { if (a.effect.getTiming().iterations === Infinity) { a.currentTime = 1300; a.pause(); } }));
};

// A piece starts when it comes near the screen, and is scaled to fill its tile.
const boxes = new Map();
const fit = b => { const w = b.clientWidth, h = b.clientHeight, i = byId[b.dataset.id]; if (w) b.firstChild.style.setProperty('--z', (i.cat === 'backgrounds' ? Math.max(w / 320, h / 220) : Math.min(w / 320, h / 220)).toFixed(4)); };
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting && !boxes.has(e.target)) { boxes.set(e.target, 1); io.unobserve(e.target); const i = byId[e.target.dataset.id]; fit(e.target); mount(e.target.firstChild, i, NIGHT); } }), { rootMargin: '400px' });
const size = new ResizeObserver(es => es.forEach(e => fit(e.target)));
const box = i => `<div class="box" data-id="${i.id}"><div class="live"></div></div>`;
const card = (i, big) => `<article class="tile${big ? ' big' : ''}" data-id="${i.id}">${box(i).replace(/<\/div>$/, `<button class="open" tabindex="-1" aria-label="${t('open')}: ${nameOf(i)}">${icon('M8 16 18 6M9 6h9v9')}</button></div>`)}<button class="nm"><span>${nameOf(i)}</span><small>${t('how')[i.how]}</small></button></article>`;
const start = root => { root.querySelectorAll('.box').forEach(b => { io.observe(b); size.observe(b); }); };
const drop = root => root.querySelectorAll('.box').forEach(b => { boxes.delete(b); io.unobserve(b); size.unobserve(b); });
const put = (root, html) => { drop(root); root.innerHTML = html; start(root); };

const listOf = Object.fromEntries(KEYS.map(k => { const first = GROUPS[k][2].split(' '), r = i => first.includes(i.id) ? first.indexOf(i.id) : 99; return [k, ITEMS.filter(i => i.cat === k).sort((a, b) => r(a) - r(b))]; }));
const wide = new Set();
const few = () => cols > 2 ? 1 + (cols - 2) * 2 : 5;
const section = k => { const l = listOf[k], on = wide.has(k), n = few(); return `<div class="top"><div><h2>${groupName(k)}</h2><p>${GROUPS[k][lang === 'ar' ? 4 : 3]}</p></div>${l.length > n ? `<button class="more" data-k="${k}" aria-expanded="${on}">${on ? t('less') : t('all')(l.length)}</button>` : ''}</div><div class="grid">${(on ? l : l.slice(0, n)).map((i, m) => card(i, !m)).join('')}</div>`; };
const count = () => { const w = $('#all').clientWidth || $('#main').clientWidth - 40, c = Math.max(2, Math.min(7, Math.floor(w / 275))); const was = cols; cols = c; document.documentElement.style.setProperty('--cols', c); return was !== c; };
const build = () => { count(); drop($('#all')); $('#all').innerHTML = KEYS.map(k => `<section id="g-${k}" data-k="${k}">${section(k)}</section>`).join(''); start($('#all')); $$('#all section').forEach(s => spy.observe(s)); hero(); if (!$('#found').hidden) look(); };
const hero = () => put($('#trio'), ['iris-aperture', 'dot-sphere', 'pocket-piano'].map(id => box(byId[id])).join(''));
$('#all').addEventListener('click', e => { const b = e.target.closest('.more'); if (!b) return; const k = b.dataset.k, s = $('#g-' + k); wide.has(k) ? wide.delete(k) : wide.add(k); put(s, section(k)); if (!wide.has(k)) s.scrollIntoView(); s.querySelector('.more').focus({ preventScroll: true }); });
$('#main').addEventListener('click', e => { const c = e.target.closest('.tile'); if (c && (e.target.closest('.nm,.open') || innerWidth <= 900)) location.hash = c.dataset.id; else if (innerWidth <= 900 && e.target.closest('#trio .box')) location.hash = e.target.closest('.box').dataset.id; });

// The side list follows the page.
let here = '';
const seen = new Set();
const spy = new IntersectionObserver(es => { es.forEach(e => e.isIntersecting ? seen.add(e.target.dataset.k) : seen.delete(e.target.dataset.k)); mark(KEYS.find(k => seen.has(k)) || ''); }, { rootMargin: '-30% 0px -60% 0px' });
const mark = k => { if (mode) k = mode; if (k === here) return; here = k; $$('#groups a').forEach(a => a.classList.toggle('on', a.dataset.k === k)); const a = $('#groups .on'), n = $('#groups'); if (a) innerWidth <= 900 ? n.scrollTo({ left: a.offsetLeft - n.clientWidth / 2 + a.offsetWidth / 2, behavior: 'smooth' }) : (a.offsetTop < n.scrollTop + n.offsetTop || a.offsetTop + 40 > n.scrollTop + n.offsetTop + n.clientHeight) && n.scrollTo({ top: a.offsetTop - n.offsetTop - 80 }); };
const menu = () => { $('#groups').innerHTML = KEYS.map(k => `<a href="#group/${k}" data-k="${k}">${groupName(k)}<small>${listOf[k].length}</small></a>`).join('') + `<a href="#saved" data-k="saved">${t('saved')}<small>${saved.size}</small></a>`; const k = here; here = null; mark(k || ''); };

// Search and saved pieces replace the sections.
const norm = s => s.toLowerCase().normalize('NFKD').replace(/[\u064b-\u065f\u0300-\u036f]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');
const hay = Object.fromEntries(ITEMS.map(i => [i.id, norm([i.name, i.ar, GROUPS[i.cat][0], GROUPS[i.cat][1]].join(' '))]));
let mode = '';
const search = $('#search');
const look = () => {
  const w = norm(search.value).split(/\s+/).filter(Boolean), n = i => norm(nameOf(i)).startsWith(w[0]) ? 0 : norm(nameOf(i)).includes(w[0]) ? 1 : 2;
  mode = w.length ? 'find' : mode === 'saved' ? 'saved' : '';
  $('#found').hidden = !mode; $('#all').hidden = $('#hero').hidden = !!mode;
  if (mode) { const l = w.length ? ITEMS.filter(i => w.every(q => hay[i.id].includes(q))).sort((a, b) => n(a) - n(b)) : [...saved].map(i => byId[i]); put($('#found'), `<div class="top"><div><h2>${t(w.length ? 'results' : 'saved')}</h2><p>${t('pieces')(l.length)}</p></div></div>${l.length ? `<div class="grid">${l.map(i => card(i)).join('')}</div>` : `<p class="empty">${t(w.length ? 'none' : 'nosaved')}</p>`}`); }
  mark(mode || here || '');
};
const home = () => { search.value = ''; mode = ''; look(); };
let typing; search.oninput = () => { clearTimeout(typing); typing = setTimeout(() => { if (mode !== 'find') scrollTo(0, 0); look(); }, 120); };
search.onkeydown = e => { if (e.key === 'Escape') { home(); search.blur(); } };
$('#surprise').onclick = () => { location.hash = ITEMS[Math.random() * ITEMS.length | 0].id; };

const title = () => { if (cur) { $('#dname').textContent = nameOf(cur); $('#dhow').textContent = `${groupName(cur.cat)} · ${t('how')[cur.how]}`; $('#fav').innerHTML = icon(MARK); $('#fav').setAttribute('aria-pressed', saved.has(cur.id)); $('#fav').setAttribute('aria-label', t('save')); } };
const words = () => {
  document.documentElement.lang = lang; document.documentElement.dir = t('dir');
  $$('[data-t]').forEach(e => e.textContent = t(e.dataset.t));
  $('#lang').textContent = lang === 'ar' ? 'English' : 'العربية'; $('#lang').lang = lang === 'ar' ? 'en' : 'ar';
  search.placeholder = t('search'); search.setAttribute('aria-label', t('search'));
  for (const [id, s, d] of [['motion', t(still ? 'motionOff' : 'motionOn'), still ? 'M7 4l12 8-12 8z' : 'M8 5v14M16 5v14'], ['sound', t(mute ? 'soundOff' : 'soundOn'), mute ? 'M4 9v6h4l5 4V5L8 9zM17 9l5 6M22 9l-5 6' : 'M4 9v6h4l5 4V5L8 9zM17 9q3 3 0 6']]) { const b = $('#' + id); b.innerHTML = icon(d); b.title = s; b.setAttribute('aria-label', s); }
  for (const [k, d] of [['close', 'M5 5l14 14M19 5 5 19'], ['prev', 'm15 5-7 7 7 7'], ['next', 'm9 5 7 7-7 7']]) { const b = $('#' + k); b.innerHTML = icon(d, k === 'close' ? '' : 'turn'); b.setAttribute('aria-label', t(k)); }
  menu(); title();
};
const refresh = () => { words(); build(); if (cur) { swatches(); stage(); } };
$('#lang').onclick = () => { lang = lang === 'ar' ? 'en' : 'ar'; store.set('lang', lang); refresh(); };
$('#motion').onclick = () => { still = !still; globalThis.fidgetStill = still; store.set('still', still); refresh(); };
$('#sound').onclick = () => { mute = !mute; globalThis.fidgetMute = mute; store.set('mute', mute); words(); };

// The open piece.
const src = () => ({ html: edit.html ?? cur.html, css: edit.css ?? cur.css, js: edit.js ?? (cur.js ? cur.js.toString() : '') });
const pal = () => ({ ...NIGHT, ...colors });
const stage = () => {
  $('#err').textContent = '';
  const s = src(); let fn = cur.js;
  if (edit.js !== undefined) {
    globalThis.fidgetEdit = undefined;
    const tag = document.createElement('script'), bad = e => { $('#err').textContent = t('broken') + e.message; e.preventDefault(); };
    addEventListener('error', bad); tag.textContent = `globalThis.fidgetEdit = ${edit.js.trim() || 'null'}`; document.head.append(tag); tag.remove(); removeEventListener('error', bad);
    fn = globalThis.fidgetEdit;
    if (fn === undefined) return;
  }
  const st = $('#stage'); st.style.background = colors.g || '';
  const h = document.createElement('div'); h.className = 'live'; st.replaceChildren(h); grow();
  try { mount(h, { html: s.html, css: s.css, js: fn }, pal(), speed); } catch (e) { $('#err').textContent = t('broken') + e.message; }
};
const grow = () => { const st = $('#stage'), w = st.clientWidth, h = st.clientHeight; st.firstChild?.style.setProperty('--z', cur.cat === 'backgrounds' ? Math.max(w / 320, h / 220) : Math.min(w * 0.9 / 320, h * 0.84 / 220, 3.4)); };
const swatches = () => { $('#accent').value = pal().a; $('#second').value = pal().b; $('#ground').value = pal().g; };
const code = () => { const s = src()[tab]; $('#code').value = s; $('#code').placeholder = tab === 'js' ? t('nojs') : ''; $('#code').scrollTop = 0; $$('#tabs [data-k]').forEach(b => { b.classList.toggle('on', b.dataset.k === tab); b.setAttribute('aria-pressed', b.dataset.k === tab); }); touched(); };
const touched = () => $('#reset').disabled = !Object.keys(edit).length && !Object.keys(colors).length;
const open = i => {
  if (cur === i) return; cur = i; edit = {}; colors = {}; speed = 1; $('#speed').value = 1; $('#speedv').textContent = '1×';
  title(); swatches(); code(); if (!$('#view').open) $('#view').showModal(), $('#dname').focus(); $('#view').scrollTop = 0; stage();
};
const shut = () => { if ($('#view').open) $('#view').close(); };
$('#view').addEventListener('close', () => { $('#stage').replaceChildren(); cur = null; history.replaceState(null, '', location.pathname + location.search); });
const step = d => { const l = mode ? $$('#found .tile').map(x => byId[x.dataset.id]) : KEYS.flatMap(k => listOf[k]), n = l.indexOf(cur); location.hash = l[(n + d + l.length) % l.length].id; };
$('#close').onclick = shut; $('#prev').onclick = () => step(-1); $('#next').onclick = () => step(1);
$('#fav').onclick = () => { saved.has(cur.id) ? saved.delete(cur.id) : saved.add(cur.id); store.set('favs', [...saved]); title(); menu(); if (mode === 'saved') look(); };
$('#tabs').onclick = e => { if (e.target.id === 'reset') { edit = {}; colors = {}; swatches(); code(); stage(); } else if (e.target.dataset.k) { tab = e.target.dataset.k; code(); } };
let wait;
$('#code').oninput = () => { edit[tab] = $('#code').value; touched(); clearTimeout(wait); const i = cur; wait = setTimeout(() => cur === i && stage(), 300); };
$('#code').onkeydown = e => { if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); $('#code').setRangeText('  ', $('#code').selectionStart, $('#code').selectionEnd, 'end'); $('#code').oninput(); } };
for (const [id, k] of [['accent', 'a'], ['second', 'b'], ['ground', 'g']]) $('#' + id).oninput = e => { colors[k] = e.target.value; touched(); stage(); };
// Speed slows CSS animations and transitions, and the item's own frame loop.
$('#speed').oninput = e => { speed = +e.target.value; $('#speedv').textContent = speed + '×'; const f = $('#stage').firstChild?.shadowRoot?.querySelector('.fidget'); if (f) f.rate = speed; };
setInterval(() => { if (cur && !calm()) $('#stage').firstChild?.shadowRoot?.getAnimations?.().forEach(a => { if (a.playbackRate !== speed) a.playbackRate = speed; }); }, 80);
addEventListener('keydown', e => {
  const n = e.composedPath()[0], busy = n.matches?.('input,textarea,[role=slider],[tabindex="0"]');
  if (e.key === '/' && !busy && !cur) { e.preventDefault(); search.focus(); }
  const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d && cur && !busy) step(lang === 'ar' ? -d : d);
});
let sized; addEventListener('resize', () => { clearTimeout(sized); sized = setTimeout(() => { if (count()) build(); if (cur) grow(); }, 150); });

// Copying: one HTML file, a React component, or a prompt for an AI assistant.
const needs = js => { const out = new Set(), scan = s => { for (const k in KIT) if (!out.has(k) && new RegExp(`(?<![\\w.$-])${k}\\(`).test(s)) { out.add(k); scan(KIT[k].slice(KIT[k].indexOf('='))); } }; scan(js); return Object.keys(KIT).filter(k => out.has(k)).map(k => KIT[k]).join('\n'); };
const vars = () => Object.entries(pal()).map(([k, v]) => `--${k}: ${v};`).join(' ');
const asHtml = () => { const s = src(); return `<!DOCTYPE html>\n<html lang="en">\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>${cur.name}</title>\n<!-- ${cur.name} from Motion Bazaar, MIT license. Colors: a accent, b second, i ink, p paper, g ground, l line. -->\n<style>\n:root { ${vars()} }\nbody { margin: 0; min-height: 100vh; display: grid; place-items: center; background: var(--g); }\n.fidget { width: 320px !important; height: 220px !important; }\n${BASE}\n${s.css}\n</style>\n<fidget-item class="fidget">${s.html}</fidget-item>\n${s.js ? `<script>\n${needs(s.js)}\n(${s.js})(document.querySelector('.fidget'));\n</` + 'script>\n' : ''}</html>\n`; };
const asReact = () => { const s = src(), n = cur.name.replace(/[^A-Za-z0-9]+(.)?/g, (_, c) => (c || '').toUpperCase()), q = x => x.replace(/[\\`]|\$\{/g, '\\$&'); return `// ${cur.name} from Motion Bazaar, MIT license.\nimport { useEffect, useRef } from 'react';\n\nconst css = \`${q(BASE)}\n${q(s.css)}\`;\nconst html = \`${q(s.html)}\`;\n${s.js ? `\n${needs(s.js)}\n\nconst setup = ${s.js};\n` : ''}\nexport default function ${n}({ width = 320, height = 220, colors = {} }) {\n  const host = useRef(null);\n  useEffect(() => {\n    const root = host.current.shadowRoot ?? host.current.attachShadow({ mode: 'open' });\n    root.innerHTML = \`<style>\${css}</style><fidget-item class="fidget">\${html}</fidget-item>\`;\n${s.js ? "    setup(root.querySelector('.fidget'));\n" : ''}    return () => { root.innerHTML = ''; };\n  }, []);\n  return <div ref={host} style={{ width, height, ${Object.entries(pal()).map(([k, v]) => `'--${k}': '${v}'`).join(', ')}, ...colors }} />;\n}\n`; };
const asPrompt = () => `Add the "${cur.name}" interaction to my project. Match my framework, file layout, colors and fonts. Keep the motion, the keyboard support and the reduced-motion handling as they are. The variables are: a accent, b second color, i ink, p paper, g ground, l line. Here is a complete working version to start from:\n\n\`\`\`html\n${asHtml()}\`\`\`\n`;
const copy = async s => { try { await navigator.clipboard.writeText(s); return true; } catch { const a = document.createElement('textarea'); a.value = s; $('#view').append(a); a.select(); let ok = false; try { ok = document.execCommand('copy'); } catch {} a.remove(); return ok; } };
$('.copy').onclick = async e => { const b = e.target.closest('button'); if (!b || b.dataset.busy) return; b.dataset.busy = 1; const ok = await copy({ html: asHtml, react: asReact, prompt: asPrompt }[b.dataset.c]()); b.textContent = ok ? t('copied') : t('failed'); setTimeout(() => { b.textContent = t(b.dataset.t); delete b.dataset.busy; }, 1300); };


const route = first => {
  const h = decodeURIComponent(location.hash.slice(1)), k = h.replace(/^(shop|group)\//, '');
  if (byId[h]) return open(byId[h]);
  shut();
  if (GROUPS[k]) { if (mode) home(); $('#g-' + k).scrollIntoView({ behavior: first || calm() ? 'auto' : 'smooth' }); history.replaceState(null, '', location.pathname + location.search); }
  else if (h === 'saved') { search.value = ''; mode = 'saved'; look(); scrollTo(0, 0); }
  else if (!first) { home(); scrollTo(0, 0); }
};
addEventListener('hashchange', () => route());
refresh(); route(true);
globalThis.gallery = { ITEMS, GROUPS, asHtml, asReact, open, showAll: () => { KEYS.forEach(k => wide.add(k)); build(); }, get cur() { return cur; } };
}
