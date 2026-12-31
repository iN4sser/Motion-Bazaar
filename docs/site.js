// The Motion Bazaar page: one board with every piece on it, a small map, and a side panel for the piece you open.
{
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
// Key: English and Arabic name, and the pieces that stand first.
const GROUPS = {
  sliders: ['Sliders', 'منزلقات', 'fader-bank bendy-slider iris-aperture clock-setter xy-pad hat-stack range-pair tape-measure sun-arc slingshot-slider accordion-bars'],
  physics: ['Physics', 'فيزياء', 'cloth-curtain verlet-rope pinball-bumpers spinner-toy'],
  games: ['Games', 'ألعاب', 'four-in-a-row maze-walk brick-breaker table-pong'],
  charts: ['Charts', 'مخططات', 'radar-shape goal-rings draw-your-curve gauge-needle'],
  music: ['Music', 'موسيقى', 'pocket-piano beat-grid drum-kit'],
  switches: ['Switches', 'مفاتيح', 'day-and-night toaster-switch jack-in-the-box zipper'],
  loaders: ['Loaders', 'مؤشرات التحميل', 'dot-sphere gear-mesh hamster-wheel moon-phases'],
  oasis: ['Oasis', 'الواحة', 'fanous-lantern star-lattice camel-walk crescent-watch'],
  text: ['Text', 'نصوص', 'split-flap-board shadow-stack circular-text'],
  buttons: ['Buttons', 'أزرار', 'magnetic-button bubble-wrap neon-sign'],
  navigation: ['Navigation', 'التنقل', 'planet-orbit-nav metro-map cassette-tabs'],
  backgrounds: ['Backgrounds', 'خلفيات', 'flow-field truchet-tiles voronoi-cells topographic-lines'],
  nature: ['Nature', 'الطبيعة', 'bird-on-a-wire firefly-jar spider-web'],
  cards: ['Cards', 'بطاقات', 'hologram-card vinyl-sleeve scratch-card'],
  inputs: ['Inputs', 'حقول الإدخال', 'rotary-phone pattern-lock combination-safe'],
  kitchen: ['Kitchen', 'المطبخ', 'pizza-builder kettle-whistle fruit-slice'],
  icons: ['Icons', 'أيقونات', 'sun-to-moon battery-charge camera-shutter'],
  feedback: ['Feedback', 'تنبيهات', 'streak-flame success-stamp level-up'],
};
const TEXT = {
  en: { dir: 'ltr', search: 'Find a piece', saved: 'Saved', nosaved: 'Nothing saved yet. Open a piece and press the bookmark.', none: 'No piece has that name.', pieces: n => `${n} pieces`, motionOn: 'Motion on', motionOff: 'Motion off', soundOn: 'Sound on', soundOff: 'Sound off', copied: 'Copied', failed: 'Copy failed', close: 'Back to the board', prev: 'Previous piece', next: 'Next piece', save: 'Save', zin: 'Zoom in', zout: 'Zoom out', broken: 'This code has an error: ', nojs: 'No JavaScript needed.', how: { tap: 'Tap it', drag: 'Drag it', hover: 'Move over it', hold: 'Press and hold it', type: 'Type into it', scroll: 'Scroll over it', watch: 'Just watch' } },
  ar: { dir: 'rtl', search: 'ابحث عن عنصر', saved: 'المحفوظات', nosaved: 'لا توجد محفوظات بعد. افتح عنصراً واضغط علامة الحفظ.', none: 'لا يوجد عنصر بهذا الاسم.', pieces: n => `العدد: ${n}`, motionOn: 'الحركة تعمل', motionOff: 'الحركة متوقفة', soundOn: 'الصوت يعمل', soundOff: 'الصوت مكتوم', copied: 'تم النسخ', failed: 'تعذّر النسخ', close: 'العودة إلى اللوحة', prev: 'العنصر السابق', next: 'العنصر التالي', save: 'حفظ', zin: 'تكبير', zout: 'تصغير', broken: 'يوجد خطأ في الكود: ', nojs: 'لا يحتاج إلى JavaScript.', how: { tap: 'اضغطه', drag: 'اسحبه', hover: 'مرّر المؤشر فوقه', hold: 'اضغط مطولاً', type: 'اكتب فيه', scroll: 'مرّر فوقه', watch: 'شاهده فقط' },
    intro: `عدد العناصر ${ITEMS.length}. اسحب لتتجوّل.`, surprise: 'فاجئني', accent: 'اللون', second: 'الثاني', ground: 'الخلفية', speed: 'السرعة', reset: 'استعادة', chtml: 'نسخ HTML', creact: 'نسخ React', cprompt: 'نسخ طلب للذكاء' },
};
$$('[data-t]').forEach(e => TEXT.en[e.dataset.t] = e.textContent);
const NIGHT = { a: '#4fd8ff', b: '#2f86b5', i: '#f2f9ff', p: '#1b4562', g: '#0d2131', l: '#a9c6da33' };

const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('motion-bazaar-' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('motion-bazaar-' + k, JSON.stringify(v)); } catch {} } };
const KEYS = Object.keys(GROUPS), byId = Object.fromEntries(ITEMS.map(i => [i.id, i]));
let lang = store.get('lang', 'en'), saved = new Set(store.get('favs', []).filter(i => byId[i])), cur = null, edit = {}, colors = {}, tab = 'css', speed = 1;
const t = k => TEXT[lang][k], nameOf = i => lang === 'ar' ? i.ar : i.name, groupName = k => GROUPS[k][lang === 'ar' ? 1 : 0];
const icon = (d, c = '') => `<svg class="ic ${c}" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const MARK = 'M6 4h12v16l-6-5-6 5z';
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let still = store.get('still', reduced.matches), mute = store.get('mute', false);
globalThis.fidgetStill = still; globalThis.fidgetMute = mute;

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

// The layout: four rows of groups, each group four pieces tall. The next group goes to the shortest row.
const PW = 390, PH = 306, ROWS = 4, HEAD = 190, GAP = 230, BAND = HEAD + ROWS * PH + 190;
const ends = [0, 0, 0, 0], spots = {}, areas = {};
for (const k of KEYS) {
  const first = GROUPS[k][2].split(' '), rank = i => first.includes(i.id) ? first.indexOf(i.id) : 99;
  const list = ITEMS.filter(i => i.cat === k).sort((a, b) => rank(a) - rank(b)), cols = Math.ceil(list.length / ROWS), row = ends.indexOf(Math.min(...ends)), x = ends[row], y = row * BAND;
  list.forEach((i, n) => spots[i.id] = [x + n % cols * PW, y + HEAD + (n / cols | 0) * PH + (n % cols % 2) * 46]);
  areas[k] = { x, y, w: cols * PW, h: HEAD + Math.ceil(list.length / cols) * PH, list };
  ends[row] += cols * PW + GAP;
}
const WIDE = Math.max(...ends) - GAP, TALL = ROWS * BAND - 190;
const world = $('#world'), view = $('#view'), map = $('#map'), hosts = {};
world.innerHTML = `<div class="dots" style="left:-1600px;top:-1200px;width:${WIDE + 3200}px;height:${TALL + 2400}px"></div>` + KEYS.map(k => `<h2 class="group" data-k="${k}" style="left:${areas[k].x + 10}px;top:${areas[k].y}px"></h2>` + areas[k].list.map(i => `<div class="piece" data-id="${i.id}" style="left:${spots[i.id][0]}px;top:${spots[i.id][1]}px"><div class="live"></div><button></button></div>`).join('')).join('');
const pieces = Object.fromEntries($$('.piece').map(p => [p.dataset.id, p]));
// A piece starts when it comes near the screen.
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); const id = e.target.dataset.id; if (!hosts[id]) wake(id); } }), { root: view, rootMargin: '200px' });
const wake = id => { const h = pieces[id].firstChild; hosts[id] = h; mount(h, byId[id], NIGHT); };
Object.values(pieces).forEach(p => io.observe(p));

// The camera: x and y move the board, z is the zoom.
let x = 0, y = 0, z = 1, flight = 0;
const MINZ = 0.36, MAXZ = 2.4, small = () => innerWidth <= 860;
const free = () => !cur ? [innerWidth / 2, innerHeight / 2] : small() ? [innerWidth / 2, innerHeight * 0.22] : [(innerWidth - 410) / 2 + (lang === 'ar' ? 410 : 0), innerHeight / 2];
const base = () => small() ? 0.7 : Math.min(1.15, Math.max(0.62, innerWidth / 1900));
const boxes = {};
let scale = 1, at0 = null;
const layMap = () => { scale = map.clientWidth / WIDE; map.style.height = TALL * scale + 'px'; $$('#map i').forEach(e => e.remove()); map.insertAdjacentHTML('beforeend', KEYS.map(k => { const a = areas[k]; return `<i data-k="${k}" style="left:${a.x * scale}px;top:${a.y * scale}px;width:${a.w * scale}px;height:${a.h * scale}px"></i>`; }).join('')); KEYS.forEach(k => boxes[k] = $(`#map i[data-k="${k}"]`)); at0 = null; };
const draw = () => {
  x = Math.min(innerWidth / 2 + 200, Math.max(innerWidth / 2 - 200 - WIDE * z, x)); y = Math.min(innerHeight / 2 + 200, Math.max(innerHeight / 2 - 200 - TALL * z, y));
  world.style.transform = `translate(${x}px,${y}px) scale(${z})`;
  const l = Math.max(0, -x / z), u = Math.max(0, -y / z), r = Math.min(WIDE, (innerWidth - x) / z), d = Math.min(TALL, (innerHeight - y) / z);
  map.querySelector('u').style.cssText = `left:${l * scale}px;top:${u * scale}px;width:${Math.max(6, (r - l) * scale)}px;height:${Math.max(6, (d - u) * scale)}px`;
  const [fx, fy] = free(), cx = (fx - x) / z, cy = (fy - y) / z, far = a => Math.hypot(Math.max(a.x - cx, 0, cx - a.x - a.w), Math.max(a.y - cy, 0, cy - a.y - a.h));
  const now = KEYS.reduce((m, k) => far(areas[k]) < far(areas[m]) ? k : m);
  if (now !== at0) { at0 = now; KEYS.forEach(k => boxes[k].classList.toggle('on', k === now)); where(); }
};
const land = () => { cancelAnimationFrame(flight); flight = 0; view.classList.remove('moving'); };
// Move so that the board point (cx, cy) lands in the middle of the free space.
const fly = (cx, cy, nz = z, jump) => {
  land(); const [fx, fy] = free();
  if (jump || calm()) { z = nz; x = fx - cx * z; y = fy - cy * z; return draw(); }
  const px = (fx - x) / z, py = (fy - y) / z, z0 = z, sx = x, sy = y, t0 = performance.now(), long = Math.min(900, 420 + Math.hypot(cx - px, cy - py) / 9);
  view.classList.add('moving');
  const f = now => { const k = Math.min(1, (now - t0) / long), e = 1 - (1 - k) ** 4; z = z0 + (nz - z0) * e; x = sx + (fx - cx * nz - sx) * e; y = sy + (fy - cy * nz - sy) * e; draw(); if (k < 1) flight = requestAnimationFrame(f); else land(); };
  flight = requestAnimationFrame(f);
};
const zoomAt = (nz, px, py) => { nz = Math.min(MAXZ, Math.max(MINZ, nz)); x = px - (px - x) / z * nz; y = py - (py - y) / z * nz; z = nz; draw(); };
const goGroup = (k, jump) => { shut(); const a = areas[k], nz = base(), top = small() ? 128 : 100, w = innerWidth / nz; fly(a.x + (small() ? 170 : Math.min(a.w, w - 40) / 2) - (small() || a.w < w - 40 ? 0 : 10), a.y + innerHeight / 2 / nz - top / nz, nz, jump); };

// Dragging the board. A piece that needs the drag for itself keeps it.
const pts = new Map(); let grab = null, pinch = null, vx = 0, vy = 0, lastT = 0, wheeled = 0;
const owned = e => { for (const n of e.composedPath()) { if (n === view || n.classList?.contains('live')) return false; if (n.nodeType === 1 && (n.matches('input,textarea') || getComputedStyle(n).touchAction === 'none')) return true; } };
const press = (e, mine, tap) => {
  if (e.button) return; closeLists(); land(); pts.set(e.pointerId, [e.clientX, e.clientY]);
  if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), z }; grab = null; return; }
  grab = mine ? null : { x: e.clientX - x, y: e.clientY - y, sx: e.clientX, sy: e.clientY, on: false, open: tap && e.target.closest('.piece')?.dataset.id }; vx = vy = 0;
};
// On a touch screen a swipe always moves the board. A piece that needs dragging opens with a tap, and drags once it is open.
view.addEventListener('pointerdown', e => { if (e.pointerType === 'touch' && !cur && owned(e)) { e.stopPropagation(); press(e, false, true); } }, true);
view.addEventListener('pointerdown', e => press(e, owned(e)));
view.addEventListener('pointermove', e => {
  if (!pts.has(e.pointerId)) return;
  const old = pts.get(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]);
  if (pinch && pts.size === 2) { const [a, b] = [...pts.values()]; return zoomAt(pinch.z * Math.hypot(a[0] - b[0], a[1] - b[1]) / pinch.d, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); }
  if (!grab) return;
  if (!grab.on) { if (Math.hypot(e.clientX - grab.sx, e.clientY - grab.sy) < 7) return; grab.on = true; view.setPointerCapture(e.pointerId); view.classList.add('moving'); }
  const dt = Math.max(1, e.timeStamp - lastT); lastT = e.timeStamp; vx = vx * 0.6 + (e.clientX - old[0]) / dt * 0.4; vy = vy * 0.6 + (e.clientY - old[1]) / dt * 0.4;
  x = e.clientX - grab.x; y = e.clientY - grab.y; draw();
});
const drop = e => {
  pts.delete(e.pointerId); if (pts.size < 2) pinch = null;
  if (!grab) return; const { on, open: id } = grab; grab = null;
  if (!on) { if (id && e.type === 'pointerup') { location.hash = id; return; } if (cur && !e.composedPath().includes(pieces[cur.id])) leave(); return; }
  if (calm() || e.timeStamp - lastT > 60 || Math.hypot(vx, vy) < 0.1) return land();
  let last = performance.now(); const f = now => { const dt = Math.min(40, now - last); last = now; x += vx * dt; y += vy * dt; const k = 0.995 ** dt; vx *= k; vy *= k; draw(); if (Math.hypot(vx, vy) > 0.03) flight = requestAnimationFrame(f); else land(); }; flight = requestAnimationFrame(f);
};
view.addEventListener('pointerup', drop); view.addEventListener('pointercancel', drop);
view.addEventListener('wheel', e => {
  const p = e.target.closest?.('.piece'), now = performance.now();
  if (!e.ctrlKey && !e.metaKey && p && byId[p.dataset.id].how === 'scroll' && now - wheeled > 400) return;
  e.preventDefault(); land(); closeLists();
  const m = e.deltaMode ? 30 : 1;
  if (e.ctrlKey || e.metaKey) return zoomAt(z * Math.exp(-e.deltaY * m * 0.006), e.clientX, e.clientY);
  wheeled = now; x -= (e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX) * m; y -= (e.shiftKey && !e.deltaX ? 0 : e.deltaY) * m; draw();
}, { passive: false });
// Tabbing to a piece brings it into view; the browser must not scroll the board itself.
view.addEventListener('scroll', () => { view.scrollLeft = view.scrollTop = 0; });
let byKey = false; addEventListener('keydown', e => byKey = e.key === 'Tab', true); addEventListener('pointerdown', () => byKey = false, true);
world.addEventListener('focusin', e => { view.scrollLeft = view.scrollTop = 0; const p = e.target.closest('.piece'); if (p && byKey && !cur) { const [a, b] = spots[p.dataset.id]; fly(a + 170, b + 130); } });
{ const go = e => { const r = map.getBoundingClientRect(); if (cur) return; land(); fly((e.clientX - r.left) / scale, (e.clientY - r.top) / scale, z, e.type === 'pointermove'); }; map.onpointerdown = e => { map.setPointerCapture(e.pointerId); go(e); }; map.onpointermove = e => { if (map.hasPointerCapture(e.pointerId)) go(e); }; }
$('#zin').onclick = () => { const [a, b] = free(); fly((a - x) / z, (b - y) / z, Math.min(MAXZ, z * 1.35)); };
$('#zout').onclick = () => { const [a, b] = free(); fly((a - x) / z, (b - y) / z, Math.max(MINZ, z / 1.35)); };

// Search, saved pieces and the list of groups.
const norm = s => s.toLowerCase().normalize('NFKD').replace(/[\u064b-\u065f\u0300-\u036f]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');
const hay = Object.fromEntries(ITEMS.map(i => [i.id, norm([i.name, i.ar, GROUPS[i.cat][0], GROUPS[i.cat][1]].join(' '))]));
const list = $('#list'), search = $('#search'); let mode = '';
const closeLists = () => { mode = ''; list.hidden = true; $('#groups').hidden = true; $('#where').setAttribute('aria-expanded', false); search.setAttribute('aria-expanded', false); };
const fill = (items, none) => { list.innerHTML = items.length ? items.map((i, n) => `<button role="option" data-id="${i.id}" class="${n || mode === 'saved' ? '' : 'on'}"><span>${nameOf(i)}</span><small>${groupName(i.cat)}</small></button>`).join('') : `<p>${none}</p>`; list.hidden = false; list.scrollTop = 0; };
const look = () => { const w = norm(search.value).split(/\s+/).filter(Boolean); if (!w.length) return closeLists(); mode = 'find'; search.setAttribute('aria-expanded', true); const n = i => norm(nameOf(i)).startsWith(w[0]) ? 0 : norm(nameOf(i)).includes(w[0]) ? 1 : 2; fill(ITEMS.filter(i => w.every(q => hay[i.id].includes(q))).sort((a, b) => n(a) - n(b)), t('none')); };
search.oninput = look; search.onfocus = look;
search.onkeydown = e => {
  const all = [...list.querySelectorAll('button')], n = all.findIndex(b => b.classList.contains('on'));
  if (e.key === 'Escape') { search.value = ''; closeLists(); search.blur(); }
  if (e.key === 'Enter' && !list.hidden && all.length) all[Math.max(0, n)].click();
  const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (d && all.length) { e.preventDefault(); all[n]?.classList.remove('on'); const b = all[(n + d + all.length) % all.length]; b.classList.add('on'); b.scrollIntoView({ block: 'nearest' }); }
};
list.onclick = e => { const b = e.target.closest('button'); if (b) { closeLists(); search.blur(); location.hash = b.dataset.id; } };
$('#saved').onclick = () => { if (mode === 'saved') return closeLists(); closeLists(); mode = 'saved'; fill([...saved].map(i => byId[i]), t('nosaved')); };
$('#where').onclick = () => { const on = $('#groups').hidden; closeLists(); $('#groups').hidden = !on; $('#where').setAttribute('aria-expanded', on); };
$('#groups').onclick = e => { const b = e.target.closest('button'); if (b) { closeLists(); goGroup(b.dataset.k); } };
$('#surprise').onclick = () => { closeLists(); location.hash = ITEMS[Math.random() * ITEMS.length | 0].id; };
const where = () => { $('#where').innerHTML = `<span>${groupName(at0 || KEYS[0])}</span>${icon('m5 15 7-7 7 7')}`; $('#groups').innerHTML = KEYS.map(k => `<button data-k="${k}" class="${k === at0 ? 'on' : ''}">${groupName(k)}<small>${areas[k].list.length}</small></button>`).join(''); };

const marks = () => { $('#saved').innerHTML = `<span>${t('saved')}</span><b>${saved.size}</b>`; for (const id in pieces) pieces[id].lastChild.innerHTML = (saved.has(id) ? icon(MARK) : '') + nameOf(byId[id]); $('#fav').innerHTML = icon(MARK); $('#fav').setAttribute('aria-pressed', !!cur && saved.has(cur.id)); $('#fav').setAttribute('aria-label', t('save')); };
const title = () => { if (cur) { $('#dname').textContent = nameOf(cur); $('#dhow').textContent = `${groupName(cur.cat)} · ${t('how')[cur.how]}`; } };
const words = () => {
  document.documentElement.lang = lang; document.documentElement.dir = t('dir');
  $$('[data-t]').forEach(e => e.textContent = t(e.dataset.t));
  $$('.group').forEach(g => { const k = g.dataset.k; g.lang = lang; g.dir = t('dir'); g.innerHTML = `${groupName(k)}<small>${t('pieces')(areas[k].list.length)}</small>`; });
  $('#lang').textContent = lang === 'ar' ? 'English' : 'العربية'; $('#lang').lang = lang === 'ar' ? 'en' : 'ar';
  search.placeholder = t('search'); search.setAttribute('aria-label', t('search'));
  for (const [id, off, on, no] of [['motion', still, 'M6 4l13 8-13 8z', 'M8 5v14M16 5v14'], ['sound', mute, 'M4 9v6h4l5 4V5L8 9zM17 9q3 3 0 6', 'M4 9v6h4l5 4V5L8 9zM17 9l5 6M22 9l-5 6']]) { const s = t(id + (off ? 'Off' : 'On')); $('#' + id).innerHTML = icon(off ? no : on) + s; $('#' + id).setAttribute('aria-label', s); }
  for (const [k, d] of [['close', 'M5 5l14 14M19 5 5 19'], ['prev', 'm15 5-7 7 7 7'], ['next', 'm9 5 7 7-7 7']]) { const b = $('#' + k); b.innerHTML = icon(d, 'turn'); b.setAttribute('aria-label', t(k)); }
  for (const k of ['zin', 'zout']) $('#' + k).setAttribute('aria-label', t(k));
  marks(); title(); where();
};
$('#lang').onclick = () => { closeLists(); lang = lang === 'ar' ? 'en' : 'ar'; store.set('lang', lang); words(); if (cur) focus(); };
$('#motion').onclick = () => { still = !still; globalThis.fidgetStill = still; store.set('still', still); words(); for (const id in hosts) if (cur?.id !== id) mount(hosts[id], byId[id], NIGHT); if (cur) stage(); };
$('#sound').onclick = () => { mute = !mute; globalThis.fidgetMute = mute; store.set('mute', mute); words(); };

// The open piece stays on the board and grows there.
const src = () => ({ html: edit.html ?? cur.html, css: edit.css ?? cur.css, js: edit.js ?? (cur.js ? cur.js.toString() : '') });
const pal = () => ({ ...NIGHT, ...colors });
const stage = () => {
  $('#err').textContent = '';
  const s = src(), h = pieces[cur.id].firstChild; let fn = cur.js;
  if (edit.js !== undefined) {
    globalThis.fidgetEdit = undefined;
    const tag = document.createElement('script'), bad = e => { $('#err').textContent = t('broken') + e.message; e.preventDefault(); };
    addEventListener('error', bad); tag.textContent = `globalThis.fidgetEdit = ${edit.js.trim() || 'null'}`; document.head.append(tag); tag.remove(); removeEventListener('error', bad);
    fn = globalThis.fidgetEdit;
    if (fn === undefined) return;
  }
  h.style.background = colors.g || '';
  try { mount(h, { html: s.html, css: s.css, js: fn }, pal(), speed); } catch (e) { $('#err').textContent = t('broken') + e.message; }
};
const focus = jump => { const [a, b] = spots[cur.id], w = small() ? innerWidth : innerWidth - 410, h = small() ? innerHeight * 0.44 : innerHeight; fly(a + 170, b + 110, Math.min(MAXZ, w * 0.86 / 320, h * 0.8 / 220), jump); };
const swatches = () => { $('#accent').value = pal().a; $('#second').value = pal().b; $('#ground').value = pal().g; };
const code = () => { const s = src()[tab]; $('#code').value = s; $('#code').placeholder = tab === 'js' ? t('nojs') : ''; $('#code').scrollTop = 0; $$('#tabs [data-k]').forEach(b => { b.classList.toggle('on', b.dataset.k === tab); b.setAttribute('aria-pressed', b.dataset.k === tab); }); touched(); };
const touched = () => $('#reset').disabled = !Object.keys(edit).length && !Object.keys(colors).length;
// Put a changed piece back the way it was.
const restore = () => { if (!cur) return; pieces[cur.id].classList.remove('here'); if (Object.keys(edit).length || Object.keys(colors).length || speed !== 1) { const h = pieces[cur.id].firstChild; h.style.background = ''; mount(h, cur, NIGHT); } };
const open = (i, jump) => {
  if (cur === i) return; closeLists(); restore(); cur = i; edit = {}; colors = {}; speed = 1; $('#speed').value = 1; $('#speedv').textContent = '1×';
  if (!hosts[i.id]) wake(i.id);
  pieces[i.id].classList.add('here'); document.body.classList.add('open'); $('#panel').inert = false; $('#panel').scrollTop = 0; $('#err').textContent = '';
  title(); swatches(); code(); marks(); focus(jump);
};
const shut = () => { if (!cur) return; restore(); const id = cur.id; cur = null; document.body.classList.remove('open'); $('#panel').inert = true; history.replaceState(null, '', location.pathname + location.search); return id; };
const leave = () => { const id = shut(); if (id) { const [a, b] = spots[id]; fly(a + 170, b + 130, base()); if (byKey) pieces[id].lastChild.focus({ preventScroll: true }); } };
const step = d => { const l = areas[cur.cat].list, n = l.indexOf(cur) + d, k = KEYS[(KEYS.indexOf(cur.cat) + d + KEYS.length) % KEYS.length]; location.hash = (l[n] || areas[k].list.at(d > 0 ? 0 : -1)).id; };
world.addEventListener('click', e => { const b = e.target.closest('.piece > button'); if (b) location.hash = b.parentNode.dataset.id; });
$('#close').onclick = leave; $('#prev').onclick = () => step(-1); $('#next').onclick = () => step(1);
$('#fav').onclick = () => { saved.has(cur.id) ? saved.delete(cur.id) : saved.add(cur.id); store.set('favs', [...saved]); marks(); };
$('#tabs').onclick = e => { if (e.target.id === 'reset') { edit = {}; colors = {}; swatches(); code(); stage(); } else if (e.target.dataset.k) { tab = e.target.dataset.k; code(); } };
let wait;
$('#code').oninput = () => { edit[tab] = $('#code').value; touched(); clearTimeout(wait); const i = cur; wait = setTimeout(() => cur === i && stage(), 300); };
$('#code').onkeydown = e => { if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); $('#code').setRangeText('  ', $('#code').selectionStart, $('#code').selectionEnd, 'end'); $('#code').oninput(); } };
for (const [id, k] of [['accent', 'a'], ['second', 'b'], ['ground', 'g']]) $('#' + id).oninput = e => { colors[k] = e.target.value; touched(); stage(); };
// Speed slows CSS animations and transitions, and the item's own frame loop.
$('#speed').oninput = e => { speed = +e.target.value; $('#speedv').textContent = speed + '×'; const f = pieces[cur.id].firstChild.shadowRoot?.querySelector('.fidget'); if (f) f.rate = speed; };
setInterval(() => { if (cur && !calm()) pieces[cur.id].firstChild.shadowRoot?.getAnimations?.().forEach(a => { if (a.playbackRate !== speed) a.playbackRate = speed; }); }, 80);
addEventListener('keydown', e => {
  const n = e.composedPath()[0], busy = n.matches?.('input,textarea,[role=slider],[tabindex]');
  if (e.key === 'Escape' && !busy) { if (mode || !$('#groups').hidden) closeLists(); else leave(); }
  if (e.key === '/' && !busy && !cur) { e.preventDefault(); search.focus(); }
  if (busy || e.ctrlKey || e.metaKey || e.altKey) return;
  const d = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
  if (d && cur && d[0]) step(-d[0] * (lang === 'ar' ? -1 : 1));
  if (d && !cur) { e.preventDefault(); land(); x += d[0] * 90; y += d[1] * 90; draw(); }
  if (!cur && (e.key === '+' || e.key === '=')) $('#zin').click();
  if (!cur && e.key === '-') $('#zout').click();
});
addEventListener('pointerdown', e => { if (!e.target.closest('.find,#saved,#nav')) closeLists(); });
let sized; addEventListener('resize', () => { clearTimeout(sized); sized = setTimeout(() => { layMap(); if (cur) focus(1); else draw(); }, 120); });

// Copying: one HTML file, a React component, or a prompt for an AI assistant.
const needs = js => { const out = new Set(), scan = s => { for (const k in KIT) if (!out.has(k) && new RegExp(`(?<![\\w.$-])${k}\\(`).test(s)) { out.add(k); scan(KIT[k].slice(KIT[k].indexOf('='))); } }; scan(js); return Object.keys(KIT).filter(k => out.has(k)).map(k => KIT[k]).join('\n'); };
const vars = () => Object.entries(pal()).map(([k, v]) => `--${k}: ${v};`).join(' ');
const asHtml = () => { const s = src(); return `<!DOCTYPE html>\n<html lang="en">\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>${cur.name}</title>\n<!-- ${cur.name} from Motion Bazaar, MIT license. Colors: a accent, b second, i ink, p paper, g ground, l line. -->\n<style>\n:root { ${vars()} }\nbody { margin: 0; min-height: 100vh; display: grid; place-items: center; background: var(--g); }\n.fidget { width: 320px !important; height: 220px !important; }\n${BASE}\n${s.css}\n</style>\n<fidget-item class="fidget">${s.html}</fidget-item>\n${s.js ? `<script>\n${needs(s.js)}\n(${s.js})(document.querySelector('.fidget'));\n</` + 'script>\n' : ''}</html>\n`; };
const asReact = () => { const s = src(), n = cur.name.replace(/[^A-Za-z0-9]+(.)?/g, (_, c) => (c || '').toUpperCase()), q = x => x.replace(/[\\`]|\$\{/g, '\\$&'); return `// ${cur.name} from Motion Bazaar, MIT license.\nimport { useEffect, useRef } from 'react';\n\nconst css = \`${q(BASE)}\n${q(s.css)}\`;\nconst html = \`${q(s.html)}\`;\n${s.js ? `\n${needs(s.js)}\n\nconst setup = ${s.js};\n` : ''}\nexport default function ${n}({ width = 320, height = 220, colors = {} }) {\n  const host = useRef(null);\n  useEffect(() => {\n    const root = host.current.shadowRoot ?? host.current.attachShadow({ mode: 'open' });\n    root.innerHTML = \`<style>\${css}</style><fidget-item class="fidget">\${html}</fidget-item>\`;\n${s.js ? "    setup(root.querySelector('.fidget'));\n" : ''}    return () => { root.innerHTML = ''; };\n  }, []);\n  return <div ref={host} style={{ width, height, ${Object.entries(pal()).map(([k, v]) => `'--${k}': '${v}'`).join(', ')}, ...colors }} />;\n}\n`; };
const asPrompt = () => `Add the "${cur.name}" interaction to my project. Match my framework, file layout, colors and fonts. Keep the motion, the keyboard support and the reduced-motion handling as they are. The variables are: a accent, b second color, i ink, p paper, g ground, l line. Here is a complete working version to start from:\n\n\`\`\`html\n${asHtml()}\`\`\`\n`;
const copy = async s => { try { await navigator.clipboard.writeText(s); return true; } catch { const a = document.createElement('textarea'); a.value = s; $('#panel').append(a); a.select(); let ok = false; try { ok = document.execCommand('copy'); } catch {} a.remove(); return ok; } };
$('.copy').onclick = async e => { const b = e.target.closest('button'); if (!b || b.dataset.busy) return; b.dataset.busy = 1; const ok = await copy({ html: asHtml, react: asReact, prompt: asPrompt }[b.dataset.c]()); b.textContent = ok ? t('copied') : t('failed'); setTimeout(() => { b.textContent = t(b.dataset.t); delete b.dataset.busy; }, 1300); };

const route = jump => { const h = decodeURIComponent(location.hash.slice(1)), k = h.replace(/^(shop|group)\//, ''); if (byId[h]) open(byId[h], jump); else if (GROUPS[k]) goGroup(k, jump); else if (jump) goGroup(KEYS[0], 1); else leave(); };
addEventListener('hashchange', () => route());
layMap(); words(); route(true);
globalThis.gallery = { ITEMS, GROUPS, asHtml, asReact, open, goGroup, center: id => fly(spots[id][0] + 170, spots[id][1] + 110, 1, 1), get cur() { return cur; } };
}
