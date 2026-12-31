// Built by build.mjs from src/. Do not edit.
// Motion Bazaar kit: the few helpers the items share. A copied item carries only the ones it uses.
const q = (el, s) => el.querySelector(s);
const qa = (el, s) => [...el.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const rnd = (a, b) => a + Math.random() * (b - a);
const calm = () => globalThis.fidgetStill ?? matchMedia('(prefers-reduced-motion: reduce)').matches;
// Read a color variable from the item, for canvas drawing.
const tint = (el, name) =>
  getComputedStyle(el)
    .getPropertyValue('--' + name)
    .trim();
// Turn a button into an on/off control: sets aria state and the class "on".
const flip = (btn, fn) =>
  btn.addEventListener('click', () => {
    const on = btn.classList.toggle('on');
    btn.setAttribute(btn.getAttribute('role') === 'switch' ? 'aria-checked' : 'aria-pressed', on);
    fn?.(on);
  });
// Pick one of several buttons: fn(index, button).
const pick = (btns, fn, start = 0) => {
  const go = n => {
    btns.forEach((b, i) => {
      b.classList.toggle('on', i === n);
      b.setAttribute('aria-pressed', i === n);
    });
    fn?.(n, btns[n]);
  };
  btns.forEach((b, i) => b.addEventListener('click', () => go(i)));
  go(start);
};
// Run fn(dt, t) every frame while el is on screen. Set el.rate to slow it down or speed it up. Without motion it draws one settled frame, unless live is set.
const loop = (el, fn, live) => {
  if (calm() && !live) {
    for (let i = 0; i < 90; i++) fn(1 / 60, i / 60);
    return;
  }
  let id = 0,
    last = 0,
    t = 0;
  const tick = now => {
    const dt = Math.min(0.04, (now - (last || now)) / 1000) * (el.rate ?? 1);
    last = now;
    t += dt;
    fn(dt, t);
    id = el.isConnected ? requestAnimationFrame(tick) : 0;
  };
  new IntersectionObserver(es => {
    const on = es.at(-1).isIntersecting;
    if (on && !id) {
      last = 0;
      id = requestAnimationFrame(tick);
    }
    if (!on) {
      cancelAnimationFrame(id);
      id = 0;
    }
  }).observe(el);
};
// A spring: spring(fn).to(1) moves the value and calls fn(value, velocity).
const spring = (fn, { k = 220, d = 14, from = 0 } = {}) => {
  let v = from,
    s = 0,
    goal = from,
    id = 0,
    last = 0;
  const tick = now => {
    const dt = Math.min(0.032, (now - (last || now - 16)) / 1000);
    last = now;
    for (let i = 0; i < 4; i++) {
      s += (((goal - v) * k - s * d) * dt) / 4;
      v += (s * dt) / 4;
    }
    if (Math.abs(goal - v) < 0.001 && Math.abs(s) < 0.01) {
      v = goal;
      s = 0;
      id = last = 0;
      fn(v, 0);
      return;
    }
    fn(v, s);
    id = requestAnimationFrame(tick);
  };
  fn(v, 0);
  return {
    to(g, kick = 0) {
      goal = g;
      s += kick;
      if (calm()) return this.set(g);
      if (!id) id = requestAnimationFrame(tick);
    },
    set(g) {
      cancelAnimationFrame(id);
      id = last = 0;
      v = goal = g;
      s = 0;
      fn(v, 0);
    },
    get v() {
      return v;
    },
  };
};
// Pointer position inside node, right at any zoom: x, y in pixels, fx, fy from 0 to 1.
const at = (node, e) => {
  const r = node.getBoundingClientRect(),
    z = r.width / (node.offsetWidth || node.clientWidth || r.width) || 1;
  return {
    x: (e.clientX - r.left) / z,
    y: (e.clientY - r.top) / z,
    fx: clamp((e.clientX - r.left) / r.width),
    fy: clamp((e.clientY - r.top) / r.height),
    z,
  };
};
// Drag on node: move(p) with p.dx, p.dy since the start and p.mx, p.my since the last event.
const drag = (node, move, end, start) => {
  let a = null,
    l;
  node.style.touchAction = 'none';
  node.addEventListener('pointerdown', e => {
    a = l = at(node, e);
    a.cx = l.cx = e.clientX;
    a.cy = l.cy = e.clientY;
    node.setPointerCapture(e.pointerId);
    start?.(a, e);
  });
  node.addEventListener('pointermove', e => {
    if (!a) return;
    const p = at(node, e);
    p.cx = e.clientX;
    p.cy = e.clientY;
    p.dx = (p.cx - a.cx) / p.z;
    p.dy = (p.cy - a.cy) / p.z;
    p.mx = (p.cx - l.cx) / p.z;
    p.my = (p.cy - l.cy) / p.z;
    l = p;
    move(p, e);
  });
  for (const n of ['pointerup', 'pointercancel'])
    node.addEventListener(n, e => {
      if (a) {
        a = null;
        end?.(l, e);
      }
    });
};
// Hover on node: fn(p) while the pointer moves, out() when it leaves.
const hover = (node, fn, out) => {
  node.addEventListener('pointermove', e => fn(at(node, e), e));
  node.addEventListener('pointerleave', () => out?.());
};
// A slider with pointer, arrow keys and screen reader support: fn(value 0..1).
const slide = (node, fn, v = 0.4, { axis = 'x', label = 'Value', get } = {}) => {
  const set = n => {
    v = clamp(n);
    node.setAttribute('aria-valuenow', Math.round(v * 100));
    fn(v);
  };
  const read = p => set(get ? get(p, v) : axis === 'x' ? p.fx : 1 - p.fy);
  Object.entries({
    role: 'slider',
    tabindex: 0,
    'aria-label': label,
    'aria-valuemin': 0,
    'aria-valuemax': 100,
    'aria-orientation': axis === 'x' ? 'horizontal' : 'vertical',
  }).forEach(a => node.setAttribute(...a));
  drag(node, read, null, read);
  node.addEventListener('keydown', e => {
    const s = { ArrowRight: 0.05, ArrowUp: 0.05, ArrowLeft: -0.05, ArrowDown: -0.05, Home: -1, End: 1 }[
      e.key
    ];
    if (s) {
      e.preventDefault();
      set(v + s);
    }
  });
  set(v);
};
// A sharp canvas context, sized to the element.
const pen = c => {
  const x = c.getContext('2d'),
    z = Math.max(2, devicePixelRatio);
  x.w = c.clientWidth || 320;
  x.h = c.clientHeight || 220;
  c.width = x.w * z;
  c.height = x.h * z;
  x.scale(z, z);
  x.lineCap = x.lineJoin = 'round';
  return x;
};
// Throw small pieces from a point inside el.
const burst = (
  el,
  x,
  y,
  { n = 14, colors = ['var(--a)', 'var(--b)', 'var(--i)'], far = 60, size = 7, round = '50%' } = {},
) => {
  if (calm()) return;
  for (let i = 0; i < n; i++) {
    const p = document.createElement('i'),
      a = (i / n) * 6.283 + rnd(-0.2, 0.2),
      r = far * rnd(0.5, 1);
    p.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:${size}px;height:${size}px;margin:${-size / 2}px;border-radius:${round};background:${colors[i % colors.length]};pointer-events:none;z-index:9`;
    el.append(p);
    p.animate(
      [
        { transform: 'none' },
        {
          transform: `translate(${Math.cos(a) * r}px,${Math.sin(a) * r}px) rotate(${rnd(-300, 300)}deg) scale(0)`,
        },
      ],
      { duration: rnd(500, 900), easing: 'cubic-bezier(.1,.8,.3,1)' },
    ).onfinish = () => p.remove();
  }
};
// Repeat markup: rep(3, i => `<i>${i}</i>`).
const rep = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');
// A short soft note. The browser allows sound only after a tap or key press.
const tone = (hz = 440, sec = 0.4, type = 'sine', loud = 0.12) => {
  if (globalThis.fidgetMute) return;
  const C = (globalThis.toneCtx ??= new AudioContext()),
    o = C.createOscillator(),
    g = C.createGain(),
    t = C.currentTime;
  C.resume();
  o.type = type;
  o.frequency.value = hz;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(loud, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + sec);
  o.connect(g).connect(C.destination);
  o.start(t);
  o.stop(t + sec);
};

const KIT = {"q":"const q = (el, s) => el.querySelector(s);","qa":"const qa = (el, s) => [...el.querySelectorAll(s)];","clamp":"const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));","rnd":"const rnd = (a, b) => a + Math.random() * (b - a);","calm":"const calm = () => globalThis.fidgetStill ?? matchMedia('(prefers-reduced-motion: reduce)').matches;","tint":"const tint = (el, name) =>\n  getComputedStyle(el)\n    .getPropertyValue('--' + name)\n    .trim();","flip":"const flip = (btn, fn) =>\n  btn.addEventListener('click', () => {\n    const on = btn.classList.toggle('on');\n    btn.setAttribute(btn.getAttribute('role') === 'switch' ? 'aria-checked' : 'aria-pressed', on);\n    fn?.(on);\n  });","pick":"const pick = (btns, fn, start = 0) => {\n  const go = n => {\n    btns.forEach((b, i) => {\n      b.classList.toggle('on', i === n);\n      b.setAttribute('aria-pressed', i === n);\n    });\n    fn?.(n, btns[n]);\n  };\n  btns.forEach((b, i) => b.addEventListener('click', () => go(i)));\n  go(start);\n};","loop":"const loop = (el, fn, live) => {\n  if (calm() && !live) {\n    for (let i = 0; i < 90; i++) fn(1 / 60, i / 60);\n    return;\n  }\n  let id = 0,\n    last = 0,\n    t = 0;\n  const tick = now => {\n    const dt = Math.min(0.04, (now - (last || now)) / 1000) * (el.rate ?? 1);\n    last = now;\n    t += dt;\n    fn(dt, t);\n    id = el.isConnected ? requestAnimationFrame(tick) : 0;\n  };\n  new IntersectionObserver(es => {\n    const on = es.at(-1).isIntersecting;\n    if (on && !id) {\n      last = 0;\n      id = requestAnimationFrame(tick);\n    }\n    if (!on) {\n      cancelAnimationFrame(id);\n      id = 0;\n    }\n  }).observe(el);\n};","spring":"const spring = (fn, { k = 220, d = 14, from = 0 } = {}) => {\n  let v = from,\n    s = 0,\n    goal = from,\n    id = 0,\n    last = 0;\n  const tick = now => {\n    const dt = Math.min(0.032, (now - (last || now - 16)) / 1000);\n    last = now;\n    for (let i = 0; i < 4; i++) {\n      s += (((goal - v) * k - s * d) * dt) / 4;\n      v += (s * dt) / 4;\n    }\n    if (Math.abs(goal - v) < 0.001 && Math.abs(s) < 0.01) {\n      v = goal;\n      s = 0;\n      id = last = 0;\n      fn(v, 0);\n      return;\n    }\n    fn(v, s);\n    id = requestAnimationFrame(tick);\n  };\n  fn(v, 0);\n  return {\n    to(g, kick = 0) {\n      goal = g;\n      s += kick;\n      if (calm()) return this.set(g);\n      if (!id) id = requestAnimationFrame(tick);\n    },\n    set(g) {\n      cancelAnimationFrame(id);\n      id = last = 0;\n      v = goal = g;\n      s = 0;\n      fn(v, 0);\n    },\n    get v() {\n      return v;\n    },\n  };\n};","at":"const at = (node, e) => {\n  const r = node.getBoundingClientRect(),\n    z = r.width / (node.offsetWidth || node.clientWidth || r.width) || 1;\n  return {\n    x: (e.clientX - r.left) / z,\n    y: (e.clientY - r.top) / z,\n    fx: clamp((e.clientX - r.left) / r.width),\n    fy: clamp((e.clientY - r.top) / r.height),\n    z,\n  };\n};","drag":"const drag = (node, move, end, start) => {\n  let a = null,\n    l;\n  node.style.touchAction = 'none';\n  node.addEventListener('pointerdown', e => {\n    a = l = at(node, e);\n    a.cx = l.cx = e.clientX;\n    a.cy = l.cy = e.clientY;\n    node.setPointerCapture(e.pointerId);\n    start?.(a, e);\n  });\n  node.addEventListener('pointermove', e => {\n    if (!a) return;\n    const p = at(node, e);\n    p.cx = e.clientX;\n    p.cy = e.clientY;\n    p.dx = (p.cx - a.cx) / p.z;\n    p.dy = (p.cy - a.cy) / p.z;\n    p.mx = (p.cx - l.cx) / p.z;\n    p.my = (p.cy - l.cy) / p.z;\n    l = p;\n    move(p, e);\n  });\n  for (const n of ['pointerup', 'pointercancel'])\n    node.addEventListener(n, e => {\n      if (a) {\n        a = null;\n        end?.(l, e);\n      }\n    });\n};","hover":"const hover = (node, fn, out) => {\n  node.addEventListener('pointermove', e => fn(at(node, e), e));\n  node.addEventListener('pointerleave', () => out?.());\n};","slide":"const slide = (node, fn, v = 0.4, { axis = 'x', label = 'Value', get } = {}) => {\n  const set = n => {\n    v = clamp(n);\n    node.setAttribute('aria-valuenow', Math.round(v * 100));\n    fn(v);\n  };\n  const read = p => set(get ? get(p, v) : axis === 'x' ? p.fx : 1 - p.fy);\n  Object.entries({\n    role: 'slider',\n    tabindex: 0,\n    'aria-label': label,\n    'aria-valuemin': 0,\n    'aria-valuemax': 100,\n    'aria-orientation': axis === 'x' ? 'horizontal' : 'vertical',\n  }).forEach(a => node.setAttribute(...a));\n  drag(node, read, null, read);\n  node.addEventListener('keydown', e => {\n    const s = { ArrowRight: 0.05, ArrowUp: 0.05, ArrowLeft: -0.05, ArrowDown: -0.05, Home: -1, End: 1 }[\n      e.key\n    ];\n    if (s) {\n      e.preventDefault();\n      set(v + s);\n    }\n  });\n  set(v);\n};","pen":"const pen = c => {\n  const x = c.getContext('2d'),\n    z = Math.max(2, devicePixelRatio);\n  x.w = c.clientWidth || 320;\n  x.h = c.clientHeight || 220;\n  c.width = x.w * z;\n  c.height = x.h * z;\n  x.scale(z, z);\n  x.lineCap = x.lineJoin = 'round';\n  return x;\n};","burst":"const burst = (\n  el,\n  x,\n  y,\n  { n = 14, colors = ['var(--a)', 'var(--b)', 'var(--i)'], far = 60, size = 7, round = '50%' } = {},\n) => {\n  if (calm()) return;\n  for (let i = 0; i < n; i++) {\n    const p = document.createElement('i'),\n      a = (i / n) * 6.283 + rnd(-0.2, 0.2),\n      r = far * rnd(0.5, 1);\n    p.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:${size}px;height:${size}px;margin:${-size / 2}px;border-radius:${round};background:${colors[i % colors.length]};pointer-events:none;z-index:9`;\n    el.append(p);\n    p.animate(\n      [\n        { transform: 'none' },\n        {\n          transform: `translate(${Math.cos(a) * r}px,${Math.sin(a) * r}px) rotate(${rnd(-300, 300)}deg) scale(0)`,\n        },\n      ],\n      { duration: rnd(500, 900), easing: 'cubic-bezier(.1,.8,.3,1)' },\n    ).onfinish = () => p.remove();\n  }\n};","rep":"const rep = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');","tone":"const tone = (hz = 440, sec = 0.4, type = 'sine', loud = 0.12) => {\n  if (globalThis.fidgetMute) return;\n  const C = (globalThis.toneCtx ??= new AudioContext()),\n    o = C.createOscillator(),\n    g = C.createGain(),\n    t = C.currentTime;\n  C.resume();\n  o.type = type;\n  o.frequency.value = hz;\n  g.gain.setValueAtTime(0.0001, t);\n  g.gain.exponentialRampToValueAtTime(loud, t + 0.01);\n  g.gain.exponentialRampToValueAtTime(0.0001, t + sec);\n  o.connect(g).connect(C.destination);\n  o.start(t);\n  o.stop(t + sec);\n};"};
const BASE = ".fidget {\n  position: relative;\n  width: 100%;\n  height: 100%;\n  display: grid;\n  grid-template-columns: minmax(0, 1fr);\n  place-items: center;\n  overflow: hidden;\n  color: var(--i);\n  font:\n    500 15px/1.3 \"Readex Pro Variable\",\n    \"Readex Pro\",\n    system-ui,\n    sans-serif;\n  user-select: none;\n  -webkit-user-select: none;\n}\n:where(.fidget) *,\n:where(.fidget) ::before,\n:where(.fidget) ::after {\n  box-sizing: border-box;\n}\n:where(.fidget) :where(button) {\n  font: inherit;\n  color: inherit;\n  background: none;\n  border: 0;\n  padding: 0;\n  cursor: pointer;\n  -webkit-tap-highlight-color: transparent;\n}\n:where(.fidget) :where(input) {\n  font: inherit;\n  color: inherit;\n  background: none;\n  border: 0;\n  outline: 0;\n  min-width: 0;\n}\n:where(.fidget) :where(svg) {\n  fill: none;\n  stroke: currentColor;\n  stroke-width: 2.2;\n  stroke-linecap: round;\n  stroke-linejoin: round;\n  display: block;\n  overflow: visible;\n}\n:where(.fidget) :where(p) {\n  margin: 0;\n}\n:where(.fidget) :where(i, b) {\n  font-style: normal;\n  display: block;\n}\n:where(.fidget) :where(canvas, .fill) {\n  position: absolute;\n  inset: 0;\n  width: 100%;\n  height: 100%;\n}\n:where(.fidget) :focus-visible {\n  outline: 3px solid var(--i);\n  outline-offset: 3px;\n}\n:where(.fidget) [role=\"slider\"] {\n  cursor: grab;\n}\n:where(.fidget) .btn {\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  gap: 9px;\n  height: 48px;\n  padding: 0 24px;\n  border-radius: 14px;\n  background: var(--i);\n  color: var(--p);\n  font-weight: 600;\n  white-space: nowrap;\n}\n:where(.fidget) .paper {\n  background: var(--p);\n  border-radius: 16px;\n  box-shadow: 0 2px 0 var(--l);\n}\n:where(.fidget) :where(.scene) {\n  position: relative;\n  width: 320px;\n  height: 220px;\n}\n:where(.fidget) :where(.scene > svg) {\n  position: absolute;\n  inset: 0;\n  width: 100%;\n  height: 100%;\n}\n:where(.fidget) .fa {\n  fill: var(--a);\n  stroke: none;\n}\n:where(.fidget) .fb {\n  fill: var(--b);\n  stroke: none;\n}\n:where(.fidget) .fi {\n  fill: var(--i);\n  stroke: none;\n}\n:where(.fidget) .fp {\n  fill: var(--p);\n  stroke: none;\n}\n:where(.fidget) :where(.mv) {\n  transform-box: fill-box;\n  transform-origin: center;\n  transition: 0.6s cubic-bezier(0.3, 1.4, 0.5, 1);\n}\n";
const ITEMS = [
{...{"id":"aurora-bands","cat":"backgrounds","name":"Aurora Bands","ar":"شفق قطبي","how":"watch","css":".fidget {\n  background: #0c1433;\n}\ni {\n  position: absolute;\n  width: 150%;\n  height: 90px;\n  left: -25%;\n  border-radius: 50%;\n  filter: blur(26px);\n  background: #2ee6a8;\n  top: 20px;\n  animation: a 7s infinite alternate ease-in-out;\n  opacity: 0.8;\n}\ni:nth-child(2) {\n  background: #3b9dff;\n  top: 70px;\n  animation-duration: 9s;\n  animation-direction: alternate-reverse;\n}\ni:nth-child(3) {\n  background: #d35bff;\n  top: 120px;\n  height: 60px;\n  animation-duration: 11s;\n  opacity: 0.6;\n}\n@keyframes a {\n  from {\n    transform: translateX(-18%) rotate(-10deg) scaleY(0.7);\n  }\n  to {\n    transform: translateX(18%) rotate(9deg) scaleY(1.3);\n  }\n}","html":"<i></i><i></i><i></i>"},js:null},
{...{"id":"brick-ripple","cat":"backgrounds","name":"Brick Ripple","ar":"تموج الطوب","how":"hover","css":".g {\n  display: grid;\n  grid-template-columns: repeat(10, 28px);\n  gap: 4px;\n}\ni {\n  height: 26px;\n  border-radius: 5px;\n  background: var(--a);\n  transition: 1.1s;\n  opacity: 0.35;\n}\ni:hover {\n  transition: 0s;\n  opacity: 1;\n  background: var(--i);\n  transform: scale(0.7) rotate(45deg);\n}","html":"<div class=\"g\"><i style=\"--n:0\"></i><i style=\"--n:1\"></i><i style=\"--n:2\"></i><i style=\"--n:3\"></i><i style=\"--n:4\"></i><i style=\"--n:5\"></i><i style=\"--n:6\"></i><i style=\"--n:7\"></i><i style=\"--n:8\"></i><i style=\"--n:9\"></i><i style=\"--n:10\"></i><i style=\"--n:11\"></i><i style=\"--n:12\"></i><i style=\"--n:13\"></i><i style=\"--n:14\"></i><i style=\"--n:15\"></i><i style=\"--n:16\"></i><i style=\"--n:17\"></i><i style=\"--n:18\"></i><i style=\"--n:19\"></i><i style=\"--n:20\"></i><i style=\"--n:21\"></i><i style=\"--n:22\"></i><i style=\"--n:23\"></i><i style=\"--n:24\"></i><i style=\"--n:25\"></i><i style=\"--n:26\"></i><i style=\"--n:27\"></i><i style=\"--n:28\"></i><i style=\"--n:29\"></i><i style=\"--n:30\"></i><i style=\"--n:31\"></i><i style=\"--n:32\"></i><i style=\"--n:33\"></i><i style=\"--n:34\"></i><i style=\"--n:35\"></i><i style=\"--n:36\"></i><i style=\"--n:37\"></i><i style=\"--n:38\"></i><i style=\"--n:39\"></i><i style=\"--n:40\"></i><i style=\"--n:41\"></i><i style=\"--n:42\"></i><i style=\"--n:43\"></i><i style=\"--n:44\"></i><i style=\"--n:45\"></i><i style=\"--n:46\"></i><i style=\"--n:47\"></i><i style=\"--n:48\"></i><i style=\"--n:49\"></i><i style=\"--n:50\"></i><i style=\"--n:51\"></i><i style=\"--n:52\"></i><i style=\"--n:53\"></i><i style=\"--n:54\"></i><i style=\"--n:55\"></i><i style=\"--n:56\"></i><i style=\"--n:57\"></i><i style=\"--n:58\"></i><i style=\"--n:59\"></i></div>"},js:el => {
  const c = qa(el, 'i');
  if (!calm())
    c.forEach(
      (x, i) =>
        (x.onclick = () =>
          c.forEach((y, j) =>
            y.animate(
              [{ transform: 'none' }, { transform: 'scale(.3)', opacity: 1 }, { transform: 'none' }],
              { duration: 500, delay: Math.hypot((i % 10) - (j % 10), ((i / 10) | 0) - ((j / 10) | 0)) * 55 },
            ),
          )),
    );
}},
{...{"id":"confetti-paper","cat":"backgrounds","name":"Confetti Paper","ar":"ورق ملون","how":"watch","css":"i {\n  position: absolute;\n  top: -20px;\n  left: calc(var(--n) * 3.7%);\n  width: 11px;\n  height: 17px;\n  border-radius: 2px;\n  background: var(--a);\n  animation: f calc(2.4s + mod(var(--n), 5) * 0.45s) calc(var(--n) * -0.63s) infinite linear;\n}\ni:nth-child(3n) {\n  background: var(--b);\n  width: 13px;\n  height: 13px;\n  border-radius: 50%;\n}\ni:nth-child(3n + 1) {\n  background: var(--i);\n}\n@keyframes f {\n  to {\n    transform: translate(24px, 280px) rotate(540deg) rotateX(720deg);\n  }\n}","html":"<div class=\"fill\"><i style=\"--n:0\"></i><i style=\"--n:1\"></i><i style=\"--n:2\"></i><i style=\"--n:3\"></i><i style=\"--n:4\"></i><i style=\"--n:5\"></i><i style=\"--n:6\"></i><i style=\"--n:7\"></i><i style=\"--n:8\"></i><i style=\"--n:9\"></i><i style=\"--n:10\"></i><i style=\"--n:11\"></i><i style=\"--n:12\"></i><i style=\"--n:13\"></i><i style=\"--n:14\"></i><i style=\"--n:15\"></i><i style=\"--n:16\"></i><i style=\"--n:17\"></i><i style=\"--n:18\"></i><i style=\"--n:19\"></i><i style=\"--n:20\"></i><i style=\"--n:21\"></i><i style=\"--n:22\"></i><i style=\"--n:23\"></i><i style=\"--n:24\"></i><i style=\"--n:25\"></i><i style=\"--n:26\"></i><i style=\"--n:27\"></i></div>"},js:null},
{...{"id":"constellation-net","cat":"backgrounds","name":"Constellation Net","ar":"شبكة النجوم","how":"hover","css":"","html":"<canvas></canvas>"},js:el => {
  const x = pen(q(el, 'canvas')),
    a = tint(el, 'a'),
    ink = tint(el, 'i'),
    D = Array.from({ length: 34 }, () => ({
      x: rnd(0, x.w),
      y: rnd(0, x.h),
      vx: rnd(-22, 22),
      vy: rnd(-22, 22),
    }));
  let m = null;
  hover(
    el,
    p => (m = p),
    () => (m = null),
  );
  loop(el, dt => {
    x.clearRect(0, 0, x.w, x.h);
    const P = m ? [...D, m] : D;
    for (const d of D) {
      d.x = (d.x + d.vx * dt + x.w) % x.w;
      d.y = (d.y + d.vy * dt + x.h) % x.h;
    }
    P.forEach((p, i) => {
      for (let j = 0; j < i; j++) {
        const o = P[j],
          l = Math.hypot(p.x - o.x, p.y - o.y);
        if (l < 66) {
          x.globalAlpha = 1 - l / 66;
          x.strokeStyle = p === m ? a : ink;
          x.lineWidth = p === m ? 3 : 1.6;
          x.beginPath();
          x.moveTo(p.x, p.y);
          x.lineTo(o.x, o.y);
          x.stroke();
        }
      }
    });
    x.globalAlpha = 1;
    x.fillStyle = a;
    for (const d of D) {
      x.beginPath();
      x.arc(d.x, d.y, 4, 0, 7);
      x.fill();
    }
  });
}},
{...{"id":"fireworks","cat":"backgrounds","name":"Fireworks","ar":"ألعاب نارية","how":"tap","css":"","html":"<canvas></canvas>"},js:el => {
  const c = q(el, 'canvas'),
    x = pen(c),
    P = [],
    C = ['#ffd23f', '#ff5d8f', '#4cc9f0', '#8dff8a'];
  let w = 0.2;
  const boom = (a, b) => {
    const k = C[rnd(0, 4) | 0];
    for (let i = 0; i < 38; i++) {
      const t = (i / 38) * 6.283,
        v = rnd(70, 150);
      P.push({ x: a, y: b, vx: Math.cos(t) * v, vy: Math.sin(t) * v, l: 1, k });
    }
  };
  c.onpointerdown = e => {
    const p = at(c, e);
    boom(p.x, p.y);
  };
  x.fillStyle = '#081422';
  x.fillRect(0, 0, x.w, x.h);
  loop(el, dt => {
    x.globalAlpha = 0.2;
    x.fillStyle = '#081422';
    x.fillRect(0, 0, x.w, x.h);
    w -= dt;
    if (w < 0) {
      w = rnd(0.7, 1.5);
      boom(rnd(50, x.w - 50), rnd(40, x.h * 0.6));
    }
    for (let i = P.length; i--;) {
      const p = P[i];
      p.l -= dt * 0.8;
      if (p.l <= 0) {
        P.splice(i, 1);
        continue;
      }
      p.vx *= 0.97;
      p.vy = p.vy * 0.97 + 60 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      x.globalAlpha = p.l;
      x.fillStyle = p.k;
      x.beginPath();
      x.arc(p.x, p.y, 2.6, 0, 7);
      x.fill();
    }
    x.globalAlpha = 1;
  });
}},
{...{"id":"flow-field","cat":"backgrounds","name":"Flow Field","ar":"حقل التدفق","how":"watch","css":"","html":"<canvas></canvas>"},js:el => {
  const x = pen(q(el, 'canvas')),
    C = ['a', 'b', 'i'].map(n => tint(el, n)),
    g = tint(el, 'g'),
    P = Array.from({ length: 120 }, (_, i) => ({
      x: rnd(0, x.w),
      y: rnd(0, x.h),
      c: C[i % 3],
      l: rnd(0, 3),
    }));
  loop(el, (dt, t) => {
    x.globalAlpha = 0.045;
    x.fillStyle = g;
    x.fillRect(0, 0, x.w, x.h);
    x.globalAlpha = 1;
    x.lineWidth = 2.4;
    for (const p of P) {
      const a = Math.sin(p.x / 60 + t * 0.2) * 2 + Math.cos(p.y / 45) * 2,
        nx = p.x + Math.cos(a) * 60 * dt,
        ny = p.y + Math.sin(a) * 60 * dt;
      x.strokeStyle = p.c;
      x.beginPath();
      x.moveTo(p.x, p.y);
      x.lineTo(nx, ny);
      x.stroke();
      p.x = nx;
      p.y = ny;
      p.l -= dt;
      if (p.l < 0 || nx < 0 || ny < 0 || nx > x.w || ny > x.h) {
        p.x = rnd(0, x.w);
        p.y = rnd(0, x.h);
        p.l = rnd(1, 4);
      }
    }
  });
}},
{...{"id":"game-of-life","cat":"backgrounds","name":"Game of Life","ar":"لعبة الحياة","how":"drag","css":"","html":"<canvas></canvas>"},js:el => {
  const c = q(el, 'canvas'),
    x = pen(c),
    g = 11,
    W = Math.ceil(x.w / g),
    H = Math.ceil(x.h / g),
    col = tint(el, 'a'),
    ink = tint(el, 'i');
  let G = Array.from({ length: W * H }, () => (Math.random() < 0.28 ? 1 : 0)),
    a = 0;
  const paint = p => {
    for (const [i, j] of [
      [0, 0],
      [1, 0],
      [0, 1],
      [-1, 0],
      [1, -1],
    ])
      G[clamp(((p.y / g) | 0) + j, 0, H - 1) * W + clamp(((p.x / g) | 0) + i, 0, W - 1)] = 1;
  };
  drag(c, paint, null, paint);
  loop(el, dt => {
    a += dt;
    if (a < 0.11) return;
    a = 0;
    const n = G.map((v, k) => {
      const i = k % W,
        j = (k / W) | 0;
      let s = 0;
      for (let p = -1; p < 2; p++)
        for (let r = -1; r < 2; r++) if (p || r) s += G[((j + p + H) % H) * W + ((i + r + W) % W)] ? 1 : 0;
      return v ? (s === 2 || s === 3 ? Math.min(v + 1, 9) : 0) : s === 3 ? 1 : 0;
    });
    G = n;
    if (n.filter(Boolean).length < 12) for (let i = 0; i < 90; i++) G[rnd(0, W * H) | 0] = 1;
    x.clearRect(0, 0, x.w, x.h);
    G.forEach((v, k) => {
      if (v) {
        x.fillStyle = v > 3 ? ink : col;
        x.fillRect((k % W) * g + 1, ((k / W) | 0) * g + 1, g - 2, g - 2);
      }
    });
  });
}},
{...{"id":"halftone-fade","cat":"backgrounds","name":"Halftone Fade","ar":"تنقيط متدرج","how":"hover","css":".fill {\n  background:\n    radial-gradient(circle at var(--x, 30%) var(--y, 30%), #000, #fff 95%),\n    radial-gradient(circle, #000, #fff) 0 0/13px 13px;\n  background-blend-mode: screen;\n  filter: contrast(22);\n  mix-blend-mode: multiply;\n}\n.fidget {\n  background: var(--a);\n  isolation: isolate;\n}","html":"<div class=\"fill\"></div>"},js:el => {
  const f = q(el, '.fill').style;
  hover(el, p => {
    f.setProperty('--x', p.fx * 100 + '%');
    f.setProperty('--y', p.fy * 100 + '%');
  });
}},
{...{"id":"hex-glow-grid","cat":"backgrounds","name":"Hex Glow Grid","ar":"شبكة سداسية","how":"hover","css":"","html":"<canvas></canvas>"},js:el => {
  const c = q(el, 'canvas'),
    x = pen(c),
    r = 17,
    w = r * 1.732,
    H = [],
    a = tint(el, 'a'),
    l = tint(el, 'l');
  for (let j = 0; j * r * 1.5 < x.h + r; j++)
    for (let i = 0; i * w < x.w + w; i++) H.push({ x: i * w + ((j % 2) * w) / 2, y: j * r * 1.5, g: 0 });
  hover(c, p => {
    for (const h of H) if (Math.hypot(h.x - p.x, h.y - p.y) < r * 1.5) h.g = 1;
  });
  let k = 0;
  loop(
    el,
    dt => {
      k -= dt;
      if (k < 0) {
        k = 0.12;
        H[rnd(0, H.length) | 0].g = 0.8;
      }
      x.clearRect(0, 0, x.w, x.h);
      for (const h of H) {
        h.g *= 0.965;
        x.beginPath();
        for (let i = 0; i < 6; i++)
          x.lineTo(h.x + Math.sin(i * 1.047) * (r - 2), h.y + Math.cos(i * 1.047) * (r - 2));
        x.closePath();
        x.strokeStyle = l;
        x.lineWidth = 2;
        x.stroke();
        x.globalAlpha = h.g;
        x.fillStyle = a;
        x.fill();
        x.globalAlpha = 1;
      }
    },
    1,
  );
}},
{...{"id":"isometric-blocks","cat":"backgrounds","name":"Isometric Blocks","ar":"مكعبات متساوية","how":"watch","css":".g {\n  display: grid;\n  grid-template-columns: repeat(5, 34px);\n  transform: rotateX(55deg) rotateZ(45deg);\n  transform-style: preserve-3d;\n}\ni {\n  width: 34px;\n  height: 34px;\n  transform-style: preserve-3d;\n  position: relative;\n  background: var(--b);\n  animation: u 2.8s infinite ease-in-out;\n  animation-delay: var(--d);\n}\ni::before {\n  content: \"\";\n  position: absolute;\n  left: 100%;\n  top: 0;\n  width: 30px;\n  height: 34px;\n  background: var(--i);\n  transform-origin: 0 0;\n  transform: rotateY(90deg);\n}\ni::after {\n  content: \"\";\n  position: absolute;\n  top: 100%;\n  left: 0;\n  height: 30px;\n  width: 34px;\n  background: var(--a);\n  transform-origin: 0 0;\n  transform: rotateX(-90deg);\n}\n@keyframes u {\n  0%,\n  100% {\n    transform: translateZ(0);\n  }\n  50% {\n    transform: translateZ(26px);\n  }\n}","html":"<div class=\"g\"><i style=\"--n:0\"></i><i style=\"--n:1\"></i><i style=\"--n:2\"></i><i style=\"--n:3\"></i><i style=\"--n:4\"></i><i style=\"--n:5\"></i><i style=\"--n:6\"></i><i style=\"--n:7\"></i><i style=\"--n:8\"></i><i style=\"--n:9\"></i><i style=\"--n:10\"></i><i style=\"--n:11\"></i><i style=\"--n:12\"></i><i style=\"--n:13\"></i><i style=\"--n:14\"></i><i style=\"--n:15\"></i><i style=\"--n:16\"></i><i style=\"--n:17\"></i><i style=\"--n:18\"></i><i style=\"--n:19\"></i><i style=\"--n:20\"></i><i style=\"--n:21\"></i><i style=\"--n:22\"></i><i style=\"--n:23\"></i><i style=\"--n:24\"></i></div>"},js:el => {
  qa(el, 'i').forEach((x, i) => x.style.setProperty('--d', ((i % 5) + ((i / 5) | 0)) * 0.2 - 3 + 's'));
}},
{...{"id":"layered-waves","cat":"backgrounds","name":"Layered Waves","ar":"أمواج متراكبة","how":"watch","css":"","html":"<canvas></canvas>"},js:el => {
  const x = pen(q(el, 'canvas')),
    C = ['b', 'a', 'i'].map(n => tint(el, n));
  loop(el, (dt, t) => {
    x.clearRect(0, 0, x.w, x.h);
    C.forEach((c, k) => {
      x.fillStyle = c;
      x.beginPath();
      x.moveTo(0, x.h);
      for (let i = 0; i <= x.w + 6; i += 6)
        x.lineTo(
          i,
          x.h * (0.42 + k * 0.19) +
            Math.sin(i / (48 - k * 8) + t * (0.8 + k * 0.4)) * (15 - k * 3) +
            Math.sin(i / 90 - t) * 6,
        );
      x.lineTo(x.w, x.h);
      x.fill();
    });
  });
}},
{...{"id":"lissajous-weave","cat":"backgrounds","name":"Lissajous Weave","ar":"نسيج ليساجو","how":"watch","css":"","html":"<canvas></canvas>"},js:el => {
  const x = pen(q(el, 'canvas')),
    a = tint(el, 'a'),
    b = tint(el, 'b');
  loop(el, (dt, t) => {
    x.clearRect(0, 0, x.w, x.h);
    for (const [c, o] of [
      [b, 0.5],
      [a, 0],
    ]) {
      x.strokeStyle = c;
      x.lineWidth = 4;
      x.beginPath();
      for (let i = 0; i <= 260; i++) {
        const u = (i / 260) * 6.283;
        x.lineTo(
          x.w / 2 + Math.sin(u * 3 + t * 0.5 + o) * x.w * 0.4,
          x.h / 2 + Math.sin(u * 4 + o) * x.h * 0.38,
        );
      }
      x.stroke();
    }
  });
}},
{...{"id":"parallax-hills","cat":"backgrounds","name":"Parallax Hills","ar":"تلال متحركة","how":"hover","css":".fill {\n  left: -8%;\n  width: 116%;\n  height: 100%;\n}\nsvg {\n  position: absolute;\n  inset: 0;\n  width: 100%;\n  height: 100%;\n  stroke: none;\n}\npath {\n  translate: calc(var(--x, 0) * var(--n) * -11px) 0;\n  transition: translate 0.25s ease-out;\n  fill: var(--b);\n}\npath:nth-child(2) {\n  fill: var(--a);\n}\npath:nth-child(3) {\n  fill: var(--i);\n}\nb {\n  position: absolute;\n  left: 58%;\n  top: 34px;\n  width: 58px;\n  height: 58px;\n  border-radius: 50%;\n  background: var(--p);\n  translate: calc(var(--x, 0) * 9px) 0;\n  transition: translate 0.25s;\n}","html":"<div class=\"fill\"><b></b><svg viewBox=\"0 0 400 200\" preserveAspectRatio=\"none\"><path d=\"M0 110Q50 60 110 100T220 90T330 100T400 80V200H0Z\" style=\"--n:1\"/><path d=\"M0 140Q70 90 140 135T270 125T400 130V200H0Z\" style=\"--n:2\"/><path d=\"M0 170Q60 140 130 165T260 155T400 165V200H0Z\" style=\"--n:3\"/></svg></div>"},js:el => {
  hover(
    el,
    p => el.style.setProperty('--x', (p.fx - 0.5) * 2),
    () => el.style.setProperty('--x', 0),
  );
}},
{...{"id":"rainfall","cat":"backgrounds","name":"Rainfall","ar":"هطول المطر","how":"watch","css":"","html":"<canvas></canvas>"},js:el => {
  const x = pen(q(el, 'canvas')),
    a = tint(el, 'a'),
    ink = tint(el, 'i'),
    D = Array.from({ length: 60 }, () => ({ x: rnd(0, x.w + 50), y: rnd(-x.h, x.h), v: rnd(240, 460) })),
    R = [];
  loop(el, dt => {
    x.clearRect(0, 0, x.w, x.h);
    x.lineWidth = 3;
    for (const d of D) {
      d.y += d.v * dt;
      d.x -= d.v * 0.12 * dt;
      if (d.y > x.h - 18 + (d.v % 17)) {
        R.push({ x: d.x, y: d.y, r: 1 });
        d.y = -20;
        d.x = rnd(0, x.w + 50);
      }
      x.strokeStyle = d.v > 350 ? a : ink;
      x.globalAlpha = d.v / 460;
      x.beginPath();
      x.moveTo(d.x, d.y);
      x.lineTo(d.x + 2, d.y - d.v * 0.045);
      x.stroke();
    }
    for (const r of R) {
      r.r += dt * 34;
      x.globalAlpha = Math.max(0, 1 - r.r / 15);
      x.strokeStyle = a;
      x.beginPath();
      x.ellipse(r.x, r.y, r.r, r.r * 0.35, 0, 0, 7);
      x.stroke();
    }
    while (R[0]?.r > 15) R.shift();
    x.globalAlpha = 1;
  });
}},
{...{"id":"sliding-checkers","cat":"backgrounds","name":"Sliding Checkers","ar":"رقعة منزلقة","how":"watch","css":".fill {\n  background: conic-gradient(var(--a) 25%, transparent 0 50%, var(--a) 0 75%, transparent 0) 0 0/64px 64px;\n  animation: c 3s infinite linear;\n}\n@keyframes c {\n  to {\n    background-position: 64px 64px;\n  }\n}","html":"<div class=\"fill\"></div>"},js:null},
{...{"id":"snow-globe","cat":"backgrounds","name":"Snow Globe","ar":"كرة الثلج","how":"tap","css":"","html":"<canvas></canvas>"},js:el => {
  const c = q(el, 'canvas'),
    x = pen(c),
    F = Array.from({ length: 80 }, () => ({
      x: rnd(0, x.w),
      y: rnd(0, x.h),
      r: rnd(1.6, 4.4),
      vx: 0,
      vy: 0,
    }));
  c.onpointerdown = () =>
    F.forEach(f => {
      f.vx = rnd(-320, 320);
      f.vy = rnd(-420, -60);
    });
  loop(
    el,
    (dt, t) => {
      x.fillStyle = '#2b4a7d';
      x.fillRect(0, 0, x.w, x.h);
      x.fillStyle = '#20406e';
      for (const [a, h] of [
        [0.2, 90],
        [0.5, 130],
        [0.82, 100],
      ]) {
        x.beginPath();
        x.moveTo(x.w * a - 40, x.h);
        x.lineTo(x.w * a, x.h - h);
        x.lineTo(x.w * a + 40, x.h);
        x.fill();
      }
      x.fillStyle = '#fff';
      x.fillRect(0, x.h - 14, x.w, 14);
      for (const f of F) {
        f.vx *= 0.97;
        f.vy += (f.r * 13 - f.vy) * 0.03;
        f.x = (f.x + (f.vx + Math.sin(t + f.r * 9) * 12) * dt + x.w) % x.w;
        f.y += f.vy * dt;
        if (f.y > x.h - 10) {
          f.y = -6;
          f.x = rnd(0, x.w);
        }
        if (f.y < -40) f.y = -40;
        x.beginPath();
        x.arc(f.x, f.y, f.r, 0, 7);
        x.fill();
      }
    },
    1,
  );
}},
{...{"id":"spotlight-search","cat":"backgrounds","name":"Spotlight Search","ar":"كشاف البحث","how":"hover","css":"","html":"<canvas></canvas>"},js:el => {
  const x = pen(q(el, 'canvas')),
    a = tint(el, 'a');
  const W = '★●▲■◆';
  const S = Array.from({ length: 60 }, (_, i) => [
    ((i % 10) * x.w) / 10 + 16,
    (((i / 10) | 0) * x.h) / 6 + 24,
    W[rnd(0, 5) | 0],
    i % 7 === 3,
  ]);
  let m = null,
    X = x.w / 2,
    Y = x.h / 2;
  hover(
    el,
    p => (m = p),
    () => (m = null),
  );
  loop(el, (dt, t) => {
    const h = m || { x: x.w / 2 + Math.cos(t) * 80, y: x.h / 2 + Math.sin(t * 1.4) * 50 };
    X += (h.x - X) * 0.12;
    Y += (h.y - Y) * 0.12;
    x.fillStyle = '#081422';
    x.fillRect(0, 0, x.w, x.h);
    x.save();
    x.beginPath();
    x.arc(X, Y, 56, 0, 7);
    x.clip();
    x.fillStyle = '#fff';
    x.fillRect(0, 0, x.w, x.h);
    x.font = '22px sans-serif';
    x.textAlign = 'center';
    for (const [i, j, c, k] of S) {
      x.fillStyle = k ? a : '#081422';
      x.fillText(c, i, j);
    }
    x.restore();
  });
}},
{...{"id":"starfield-warp","cat":"backgrounds","name":"Starfield Warp","ar":"سفر بين النجوم","how":"hover","css":"","html":"<canvas></canvas>"},js:el => {
  const x = pen(q(el, 'canvas')),
    S = Array.from({ length: 130 }, () => [rnd(-1, 1), rnd(-1, 1), rnd(0.05, 1)]);
  let v = 0.25,
    g = 0.25;
  hover(
    el,
    () => (g = 1.3),
    () => (g = 0.25),
  );
  loop(el, dt => {
    v += (g - v) * 0.05;
    x.fillStyle = '#081422';
    x.fillRect(0, 0, x.w, x.h);
    x.strokeStyle = '#fff';
    for (const s of S) {
      const z = s[2];
      s[2] -= dt * v;
      if (s[2] < 0.03) {
        s[0] = rnd(-1, 1);
        s[1] = rnd(-1, 1);
        s[2] = 1;
        continue;
      }
      const f = x.w * 0.3;
      x.lineWidth = (1 - s[2]) * 3.4;
      x.beginPath();
      x.moveTo(x.w / 2 + (s[0] / z) * f, x.h / 2 + (s[1] / z) * f);
      x.lineTo(x.w / 2 + (s[0] / s[2]) * f + 0.5, x.h / 2 + (s[1] / s[2]) * f);
      x.stroke();
    }
  });
}},
{...{"id":"stripe-tunnel","cat":"backgrounds","name":"Stripe Tunnel","ar":"نفق الخطوط","how":"watch","css":"i {\n  position: absolute;\n  width: 420px;\n  height: 420px;\n  border-radius: 26%;\n  border: 15px solid var(--a);\n  animation: t 4.5s calc(var(--n) * -0.5s) infinite linear;\n}\ni:nth-child(even) {\n  border-color: var(--i);\n}\n@keyframes t {\n  from {\n    transform: scale(0) rotate(0);\n  }\n  to {\n    transform: scale(1.3) rotate(90deg);\n  }\n}","html":"<i style=\"--n:0\"></i><i style=\"--n:1\"></i><i style=\"--n:2\"></i><i style=\"--n:3\"></i><i style=\"--n:4\"></i><i style=\"--n:5\"></i><i style=\"--n:6\"></i><i style=\"--n:7\"></i><i style=\"--n:8\"></i>"},js:null},
{...{"id":"sunburst-spin","cat":"backgrounds","name":"Sunburst Spin","ar":"أشعة الشمس","how":"watch","css":".r {\n  position: absolute;\n  width: 700px;\n  height: 700px;\n  background: repeating-conic-gradient(var(--a) 0 12deg, transparent 0 24deg);\n  animation: r 18s linear infinite;\n}\nb {\n  width: 84px;\n  height: 84px;\n  border-radius: 50%;\n  background: var(--b);\n  box-shadow: 0 0 0 12px var(--g);\n  position: relative;\n}\n@keyframes r {\n  to {\n    transform: rotate(360deg);\n  }\n}","html":"<div class=\"r\"></div><b></b>"},js:null},
{...{"id":"topographic-lines","cat":"backgrounds","name":"Topographic Lines","ar":"خطوط الكنتور","how":"watch","css":"","html":"<canvas></canvas>"},js:el => {
  const x = pen(q(el, 'canvas')),
    a = tint(el, 'a'),
    ink = tint(el, 'i');
  loop(el, (dt, t) => {
    x.clearRect(0, 0, x.w, x.h);
    for (let r = 1; r < 15; r++) {
      x.beginPath();
      for (let i = 0; i <= 90; i++) {
        const A = (i / 90) * 6.283,
          R = r * 15 + Math.sin(A * 3 + t * 0.5 + r * 0.16) * (5 + r) + Math.cos(A * 2 - t * 0.35) * r * 1.6;
        x.lineTo(x.w * 0.42 + Math.cos(A) * R * 1.25, x.h * 0.55 + Math.sin(A) * R);
      }
      x.strokeStyle = r % 4 ? ink : a;
      x.globalAlpha = r % 4 ? 0.35 : 1;
      x.lineWidth = r % 4 ? 2 : 4;
      x.stroke();
    }
    x.globalAlpha = 1;
  });
}},
{...{"id":"truchet-tiles","cat":"backgrounds","name":"Truchet Tiles","ar":"بلاط تروشيه","how":"tap","css":".g {\n  position: absolute;\n  inset: -44px;\n  display: grid;\n  grid-template-columns: repeat(auto-fill, 44px);\n  justify-content: center;\n  align-content: center;\n}\nbutton {\n  width: 44px;\n  height: 44px;\n  background:\n    radial-gradient(circle at 0 0, transparent 16px, var(--a) 17px 27px, transparent 28px),\n    radial-gradient(circle at 100% 100%, transparent 16px, var(--a) 17px 27px, transparent 28px);\n  transition: transform 0.4s cubic-bezier(0.4, 0, 0.2, 1.3);\n  transform: rotate(calc(var(--r) * 90deg));\n}","html":"<div class=\"g\"></div>"},js:el => {
  const g = q(el, '.g'),
    n = Math.ceil((el.clientWidth + 88) / 44) * Math.ceil((el.clientHeight + 88) / 44);
  for (let i = 0; i < n; i++) {
    const b = document.createElement('button');
    let r = rnd(0, 4) | 0;
    b.setAttribute('aria-label', 'Turn tile');
    b.style.setProperty('--r', r);
    b.onclick = b.onpointerenter = () => b.style.setProperty('--r', ++r);
    g.append(b);
  }
}},
{...{"id":"voronoi-cells","cat":"backgrounds","name":"Voronoi Cells","ar":"خلايا فورونوي","how":"hover","css":"","html":"<canvas></canvas>"},js:el => {
  const c = q(el, 'canvas'),
    W = 96,
    H = Math.round((96 * (c.clientHeight || 210)) / (c.clientWidth || 290)),
    x = c.getContext('2d'),
    o = document.createElement('canvas').getContext('2d');
  c.width = W;
  c.height = H;
  const rgb = n => {
      o.fillStyle = tint(el, n);
      o.fillRect(0, 0, 1, 1);
      return o.getImageData(0, 0, 1, 1).data;
    },
    C = ['a', 'b', 'p', 'g'].map(rgb),
    I = rgb('i'),
    P = Array.from({ length: 13 }, (_, i) => ({ x: rnd(0, W), y: rnd(0, H), a: rnd(0, 6), c: C[i % 4] })),
    im = x.createImageData(W, H);
  let m = null;
  hover(
    c,
    p => (m = p),
    () => (m = null),
  );
  loop(el, dt => {
    P.forEach((p, i) => {
      p.a += dt * 0.5;
      p.x = clamp(p.x + Math.cos(p.a) * dt * 9, 0, W);
      p.y = clamp(p.y + Math.sin(p.a * 1.3) * dt * 9, 0, H);
    });
    if (m) {
      P[0].x = m.fx * W;
      P[0].y = m.fy * H;
    }
    for (let j = 0, k = 0; j < H; j++)
      for (let i = 0; i < W; i++, k += 4) {
        let a = 1e9,
          b = 1e9,
          w = P[0];
        for (const p of P) {
          const d = (p.x - i) ** 2 + (p.y - j) ** 2;
          if (d < a) {
            b = a;
            a = d;
            w = p;
          } else if (d < b) b = d;
        }
        const q1 = Math.sqrt(b) - Math.sqrt(a) < 1.3 ? I : w.c;
        im.data[k] = q1[0];
        im.data[k + 1] = q1[1];
        im.data[k + 2] = q1[2];
        im.data[k + 3] = 255;
      }
    x.putImageData(im, 0, 0);
  });
}},
{...{"id":"add-to-cart","cat":"buttons","name":"Add to Cart","ar":"أضف إلى السلة","how":"tap","css":".btn {\n  position: relative;\n  width: 180px;\n  height: 58px;\n  overflow: hidden;\n  background: var(--a);\n}\nb {\n  transition: 0.2s;\n}\ni {\n  position: absolute;\n  left: -40px;\n}\ns {\n  position: absolute;\n  left: 84px;\n  top: -20px;\n  width: 13px;\n  height: 13px;\n  border-radius: 3px;\n  background: var(--b);\n}\n.go b {\n  animation: b 1.8s;\n}\n.go i {\n  animation: c 1.8s cubic-bezier(0.5, 0, 0.5, 1);\n}\n.go s {\n  animation: p 1.8s cubic-bezier(0.6, 0, 0.6, 1);\n}\n@keyframes b {\n  8%,\n  86% {\n    opacity: 0;\n    transform: translateY(12px);\n  }\n}\n@keyframes c {\n  30%,\n  58% {\n    transform: translateX(118px);\n  }\n  72% {\n    transform: translateX(112px);\n  }\n  100% {\n    transform: translateX(260px);\n  }\n}\n@keyframes p {\n  28% {\n    transform: none;\n    opacity: 1;\n  }\n  50% {\n    transform: translateY(38px);\n  }\n  51%,\n  100% {\n    transform: translateY(38px);\n    opacity: 0;\n  }\n}","html":"<button class=\"btn\"><b>Add to cart</b><i><svg viewBox=\"0 0 24 24\" width=\"26\" height=\"26\" aria-hidden=\"true\"><path d=\"M3 4h3l2 11h10l2-8H7M9 20h.01M17 20h.01\"/></svg></i><s></s></button>"},js:el => {
  const b = q(el, '.btn');
  b.onclick = () => {
    b.classList.remove('go');
    b.offsetWidth;
    b.classList.add('go');
  };
}},
{...{"id":"arrow-swap","cat":"buttons","name":"Arrow Swap","ar":"تبديل السهم","how":"hover","css":"span {\n  position: relative;\n  overflow: hidden;\n  width: 22px;\n  height: 22px;\n}\nsvg {\n  position: absolute;\n  inset: 0;\n  transition: transform 0.35s cubic-bezier(0.5, 0, 0.2, 1);\n}\nsvg + svg {\n  transform: translateX(-130%);\n}\n.btn:is(:hover, :focus-visible) svg {\n  transform: translateX(130%);\n}\n.btn:is(:hover, :focus-visible) svg + svg {\n  transform: none;\n}\n.btn {\n  height: 54px;\n}","html":"<button class=\"btn\"><b>Next page</b><span><svg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" aria-hidden=\"true\"><path d=\"M4 12h16m-6-6 6 6-6 6\"/></svg><svg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" aria-hidden=\"true\"><path d=\"M4 12h16m-6-6 6 6-6 6\"/></svg></span></button>"},js:null},
{...{"id":"border-runner","cat":"buttons","name":"Border Runner","ar":"إطار راكض","how":"watch","css":"button {\n  position: relative;\n  padding: 4px;\n  border-radius: 18px;\n  overflow: hidden;\n  background: var(--l);\n}\nbutton::before {\n  content: \"\";\n  position: absolute;\n  inset: -80px;\n  background: conic-gradient(transparent 70%, var(--a));\n  animation: r 2.4s linear infinite;\n}\nb {\n  position: relative;\n  display: block;\n  padding: 14px 28px;\n  border-radius: 14px;\n  background: var(--p);\n}\n@keyframes r {\n  to {\n    rotate: 360deg;\n  }\n}","html":"<button><b>Get started</b></button>"},js:null},
{...{"id":"bubble-wrap","cat":"buttons","name":"Bubble Wrap","ar":"فقاعات التغليف","how":"tap","css":"div {\n  display: grid;\n  grid-template-columns: repeat(6, 34px);\n  gap: 7px;\n}\nbutton {\n  width: 34px;\n  height: 34px;\n  border-radius: 50%;\n  background: radial-gradient(\n    circle at 34% 30%,\n    #fff 0 12%,\n    color-mix(in srgb, var(--a) 45%, var(--p)) 14%,\n    var(--a)\n  );\n  transition: 0.1s;\n}\n.x {\n  transform: scale(0.86);\n  background: var(--l);\n  box-shadow: inset 0 3px 0 var(--l);\n}","html":"<div><button aria-label=\"Pop\"></button><button aria-label=\"Pop\"></button><button aria-label=\"Pop\"></button><button aria-label=\"Pop\"></button><button aria-label=\"Pop\"></button><button aria-label=\"Pop\"></button><button aria-label=\"Pop\"></button><button aria-label=\"Pop\"></button><button aria-label=\"Pop\"></button><button aria-label=\"Pop\"></button><button aria-label=\"Pop\"></button><button aria-label=\"Pop\"></button><button aria-label=\"Pop\"></button><button aria-label=\"Pop\"></button><button aria-label=\"Pop\"></button><button aria-label=\"Pop\"></button><button aria-label=\"Pop\"></button><button aria-label=\"Pop\"></button><button aria-label=\"Pop\"></button><button aria-label=\"Pop\"></button><button aria-label=\"Pop\"></button><button aria-label=\"Pop\"></button><button aria-label=\"Pop\"></button><button aria-label=\"Pop\"></button></div>"},js:el => {
  const b = qa(el, 'button');
  b.forEach(
    x =>
      (x.onpointerdown = x.onclick =
        () => {
          x.classList.add('x');
          if (b.every(y => y.classList.contains('x')))
            setTimeout(() => b.forEach((y, i) => setTimeout(() => y.classList.remove('x'), i * 25)), 500);
        }),
  );
}},
{...{"id":"button-to-form","cat":"buttons","name":"Button to Form","ar":"زر يصبح نموذجاً","how":"tap","css":"form {\n  position: relative;\n  width: 150px;\n  height: 56px;\n  border-radius: 16px;\n  background: var(--a);\n  transition: 0.45s cubic-bezier(0.5, 0, 0.2, 1.1);\n}\n.o {\n  position: absolute;\n  inset: 0;\n  color: var(--p);\n  font-weight: 700;\n  transition: 0.2s;\n  width: 100%;\n}\ninput {\n  pointer-events: none;\n  position: absolute;\n  left: 18px;\n  top: 0;\n  height: 56px;\n  width: 170px;\n  opacity: 0;\n  font-size: 16px;\n}\n.s {\n  position: absolute;\n  right: 7px;\n  top: 7px;\n  width: 42px;\n  height: 42px;\n  border-radius: 11px;\n  background: var(--a);\n  color: var(--p);\n  display: grid;\n  place-items: center;\n  transform: scale(0);\n  transition: 0.3s 0.15s;\n}\n.on {\n  width: 250px;\n  background: var(--p);\n}\n.on .o {\n  opacity: 0;\n  pointer-events: none;\n}\n.on input {\n  pointer-events: auto;\n  opacity: 1;\n}\n.on .s {\n  transform: none;\n}","html":"<form><button type=\"button\" class=\"o\">Subscribe</button><input type=\"email\" aria-label=\"Email\" placeholder=\"you@example.com\"><button class=\"s\" aria-label=\"Send\"><svg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" aria-hidden=\"true\"><path d=\"M4 12h16m-6-6 6 6-6 6\"/></svg></button></form>"},js:el => {
  const f = q(el, 'form'),
    o = q(el, '.o'),
    i = q(el, 'input');
  o.onclick = () => {
    f.classList.add('on');
    i.focus();
  };
  f.onsubmit = e => {
    e.preventDefault();
    f.classList.remove('on');
    o.textContent = 'Thank you';
    i.value = '';
  };
}},
{...{"id":"confetti-button","cat":"buttons","name":"Confetti Button","ar":"زر الاحتفال","how":"tap","css":".btn {\n  background: var(--a);\n  height: 56px;\n  padding: 0 30px;\n  transition: transform 0.15s;\n}\n.btn:active {\n  transform: scale(0.93);\n}","html":"<button class=\"btn\">Celebrate</button>"},js:el => {
  q(el, '.btn').onclick = e => {
    const p = at(
      el,
      e.detail
        ? e
        : {
            clientX: el.getBoundingClientRect().x + el.getBoundingClientRect().width / 2,
            clientY: el.getBoundingClientRect().y + el.getBoundingClientRect().height / 2,
          },
    );
    burst(el, p.x, p.y, { n: 34, far: 130, size: 9, round: '2px' });
  };
}},
{...{"id":"corner-brackets","cat":"buttons","name":"Corner Brackets","ar":"أقواس الزوايا","how":"hover","css":"button {\n  position: relative;\n  padding: 16px 26px;\n  font-weight: 700;\n  font-size: 18px;\n}\ni {\n  position: absolute;\n  width: 15px;\n  height: 15px;\n  border: solid var(--a);\n  border-width: 4px 0 0 4px;\n  left: 0;\n  top: 0;\n  transition: 0.3s cubic-bezier(0.4, 0, 0.2, 1.8);\n}\ni:nth-child(2) {\n  left: auto;\n  right: 0;\n  rotate: 90deg;\n}\ni:nth-child(3) {\n  left: auto;\n  top: auto;\n  right: 0;\n  bottom: 0;\n  rotate: 180deg;\n}\ni:nth-child(4) {\n  top: auto;\n  bottom: 0;\n  rotate: 270deg;\n}\nbutton:is(:hover, :focus-visible) i {\n  translate: -8px -8px;\n  width: 22px;\n  height: 22px;\n}\nbutton:is(:hover, :focus-visible) i:nth-child(2) {\n  translate: 8px -8px;\n}\nbutton:is(:hover, :focus-visible) i:nth-child(3) {\n  translate: 8px 8px;\n}\nbutton:is(:hover, :focus-visible) i:nth-child(4) {\n  translate: -8px 8px;\n}\nbutton:active {\n  scale: 0.94;\n}","html":"<button><i></i><i></i><i></i><i></i>Take photo</button>"},js:null},
{...{"id":"deep-key","cat":"buttons","name":"Deep Key","ar":"زر عميق","how":"tap","css":"button {\n  border-radius: 16px;\n  background: color-mix(in srgb, var(--a) 65%, #000);\n  padding: 0;\n}\nb {\n  display: block;\n  padding: 15px 34px;\n  border-radius: 16px;\n  background: var(--a);\n  color: var(--p);\n  font-weight: 700;\n  transform: translateY(-10px);\n  transition: transform 0.12s;\n}\nbutton:hover b {\n  transform: translateY(-12px);\n}\nbutton:active b {\n  transform: translateY(-1px);\n}","html":"<button><b>Enter</b></button>"},js:null},
{...{"id":"follow-light","cat":"buttons","name":"Follow Light","ar":"ضوء يتبعك","how":"hover","css":".btn {\n  position: relative;\n  overflow: hidden;\n  height: 58px;\n  padding: 0 32px;\n  isolation: isolate;\n}\n.btn::before {\n  content: \"\";\n  position: absolute;\n  z-index: -1;\n  left: var(--x, 50%);\n  top: var(--y, 50%);\n  width: 150px;\n  height: 150px;\n  margin: -75px;\n  border-radius: 50%;\n  background: radial-gradient(var(--a), transparent 65%);\n  opacity: 0;\n  transition: opacity 0.3s;\n}\n.btn:hover::before {\n  opacity: 1;\n}","html":"<button class=\"btn\">Move over me</button>"},js:el => {
  const b = q(el, '.btn');
  hover(b, p => {
    b.style.setProperty('--x', p.x + 'px');
    b.style.setProperty('--y', p.y + 'px');
  });
}},
{...{"id":"glitch-button","cat":"buttons","name":"Glitch Button","ar":"زر مشوش","how":"hover","css":".btn {\n  position: relative;\n  height: 60px;\n  font-size: 22px;\n  border-radius: 4px;\n  overflow: hidden;\n}\n.btn::before,\n.btn::after {\n  content: attr(data-t);\n  position: absolute;\n  inset: 0;\n  display: grid;\n  place-items: center;\n  opacity: 0;\n}\n.btn::before {\n  color: var(--a);\n}\n.btn::after {\n  color: var(--b);\n}\n.btn:is(:hover, :focus-visible)::before {\n  opacity: 1;\n  animation: g 0.5s steps(3) infinite;\n}\n.btn:is(:hover, :focus-visible)::after {\n  opacity: 1;\n  animation: g 0.4s steps(4) infinite reverse;\n}\n@keyframes g {\n  0% {\n    clip-path: inset(10% 0 70%);\n    transform: translate(-6px);\n  }\n  33% {\n    clip-path: inset(50% 0 20%);\n    transform: translate(5px);\n  }\n  66% {\n    clip-path: inset(75% 0 5%);\n    transform: translate(-4px);\n  }\n  100% {\n    clip-path: inset(30% 0 50%);\n    transform: translate(6px);\n  }\n}","html":"<button class=\"btn\" data-t=\"System\">System</button>"},js:null},
{...{"id":"letter-roll","cat":"buttons","name":"Letter Roll","ar":"تدحرج الحروف","how":"hover","css":".btn {\n  gap: 0;\n  height: 56px;\n  font-size: 19px;\n  overflow: hidden;\n}\ni {\n  position: relative;\n  transition: transform 0.4s cubic-bezier(0.5, 0, 0.2, 1) calc(var(--n) * 25ms);\n}\ni::after {\n  content: attr(data-c);\n  position: absolute;\n  left: 0;\n  top: 56px;\n  color: var(--a);\n}\n.btn:is(:hover, :focus-visible) i {\n  transform: translateY(-56px);\n}","html":"<button class=\"btn\" aria-label=\"Discover\"><i style=\"--n:0\" data-c=\"D\">D</i><i style=\"--n:1\" data-c=\"i\">i</i><i style=\"--n:2\" data-c=\"s\">s</i><i style=\"--n:3\" data-c=\"c\">c</i><i style=\"--n:4\" data-c=\"o\">o</i><i style=\"--n:5\" data-c=\"v\">v</i><i style=\"--n:6\" data-c=\"e\">e</i><i style=\"--n:7\" data-c=\"r\">r</i></button>"},js:null},
{...{"id":"magnetic-button","cat":"buttons","name":"Magnetic Button","ar":"زر مغناطيسي","how":"hover","css":"div {\n  padding: 50px 60px;\n}\n.btn {\n  border-radius: 26px;\n  height: 52px;\n}","html":"<div><button class=\"btn\">Come closer</button></div>"},js:el => {
  const d = q(el, 'div'),
    b = q(el, '.btn');
  let x = 0,
    y = 0;
  const X = spring(v => {
      x = v;
      b.style.translate = `${x}px ${y}px`;
    }),
    Y = spring(v => {
      y = v;
      b.style.translate = `${x}px ${y}px`;
    });
  hover(
    d,
    p => {
      X.to((p.fx - 0.5) * 70);
      Y.to((p.fy - 0.5) * 50);
    },
    () => {
      X.to(0);
      Y.to(0);
    },
  );
}},
{...{"id":"neon-sign","cat":"buttons","name":"Neon Sign","ar":"لافتة نيون","how":"tap","css":"button {\n  font-size: 42px;\n  font-weight: 300;\n  padding: 10px 26px;\n  border-radius: 20px;\n  border: 4px solid currentColor;\n  color: var(--l);\n  transition: 0.1s;\n}\n.fidget {\n  background: #081422;\n  --l: #2b4a63;\n}\n.on {\n  color: var(--a);\n  text-shadow:\n    0 0 18px var(--a),\n    0 0 3px #fff8;\n  box-shadow:\n    0 0 22px var(--a),\n    inset 0 0 22px color-mix(in srgb, var(--a) 60%, transparent);\n  animation: f 0.7s steps(1);\n}\n@keyframes f {\n  0%,\n  20%,\n  45% {\n    opacity: 0.2;\n  }\n  10%,\n  30%,\n  60% {\n    opacity: 1;\n  }\n}","html":"<button aria-pressed=\"false\" class=\"\">Open</button>"},js:el => {
  flip(q(el, 'button'));
  q(el, 'button').click();
}},
{...{"id":"paint-roller","cat":"buttons","name":"Paint Roller","ar":"فرشاة الطلاء","how":"hover","css":"button {\n  width: 180px;\n  height: 62px;\n  border-radius: 16px;\n  font-weight: 700;\n  font-size: 18px;\n  background: linear-gradient(100deg, var(--a) 0 48%, var(--b) 48% 54%, var(--p) 54%);\n  background-size: 230% 100%;\n  background-position: 100% 0;\n  transition:\n    background-position 0.6s cubic-bezier(0.6, 0, 0.2, 1),\n    color 0.3s 0.15s;\n}\nbutton:is(:hover, :focus-visible) {\n  background-position: 0 0;\n  color: var(--p);\n}","html":"<button><b>Repaint</b></button>"},js:null},
{...{"id":"pixel-fill","cat":"buttons","name":"Pixel Fill","ar":"ملء بالبكسل","how":"hover","css":"button {\n  position: relative;\n  width: 200px;\n  height: 60px;\n  border: 4px solid var(--i);\n  overflow: hidden;\n}\nspan {\n  position: absolute;\n  inset: 0;\n  display: grid;\n  grid-template-columns: repeat(12, 1fr);\n}\ni {\n  background: var(--a);\n  opacity: 0;\n  transition: opacity 0s;\n}\nb {\n  position: relative;\n  font-weight: 700;\n  font-size: 18px;\n}\nbutton:is(:hover, :focus-visible) i {\n  opacity: 1;\n}","html":"<button><span><i style=\"--n:0\"></i><i style=\"--n:1\"></i><i style=\"--n:2\"></i><i style=\"--n:3\"></i><i style=\"--n:4\"></i><i style=\"--n:5\"></i><i style=\"--n:6\"></i><i style=\"--n:7\"></i><i style=\"--n:8\"></i><i style=\"--n:9\"></i><i style=\"--n:10\"></i><i style=\"--n:11\"></i><i style=\"--n:12\"></i><i style=\"--n:13\"></i><i style=\"--n:14\"></i><i style=\"--n:15\"></i><i style=\"--n:16\"></i><i style=\"--n:17\"></i><i style=\"--n:18\"></i><i style=\"--n:19\"></i><i style=\"--n:20\"></i><i style=\"--n:21\"></i><i style=\"--n:22\"></i><i style=\"--n:23\"></i><i style=\"--n:24\"></i><i style=\"--n:25\"></i><i style=\"--n:26\"></i><i style=\"--n:27\"></i><i style=\"--n:28\"></i><i style=\"--n:29\"></i><i style=\"--n:30\"></i><i style=\"--n:31\"></i><i style=\"--n:32\"></i><i style=\"--n:33\"></i><i style=\"--n:34\"></i><i style=\"--n:35\"></i><i style=\"--n:36\"></i><i style=\"--n:37\"></i><i style=\"--n:38\"></i><i style=\"--n:39\"></i><i style=\"--n:40\"></i><i style=\"--n:41\"></i><i style=\"--n:42\"></i><i style=\"--n:43\"></i><i style=\"--n:44\"></i><i style=\"--n:45\"></i><i style=\"--n:46\"></i><i style=\"--n:47\"></i><i style=\"--n:48\"></i><i style=\"--n:49\"></i><i style=\"--n:50\"></i><i style=\"--n:51\"></i><i style=\"--n:52\"></i><i style=\"--n:53\"></i><i style=\"--n:54\"></i><i style=\"--n:55\"></i><i style=\"--n:56\"></i><i style=\"--n:57\"></i><i style=\"--n:58\"></i><i style=\"--n:59\"></i></span><b>Play retro</b></button>"},js:el => {
  qa(el, 'i').forEach(i => (i.style.transitionDelay = rnd(0, 0.35) + 's'));
}},
{...{"id":"record-button","cat":"buttons","name":"Record Button","ar":"زر التسجيل","how":"tap","css":".fidget {\n  align-content: center;\n  gap: 14px;\n}\nbutton {\n  width: 84px;\n  height: 84px;\n  border-radius: 50%;\n  border: 6px solid var(--i);\n  display: grid;\n  place-items: center;\n}\ni {\n  width: 58px;\n  height: 58px;\n  border-radius: 50%;\n  background: #e5383b;\n  transition: 0.3s cubic-bezier(0.4, 0, 0.2, 1.4);\n}\n.on i {\n  width: 30px;\n  height: 30px;\n  border-radius: 8px;\n}\n.on {\n  animation: p 1.4s infinite;\n}\n@keyframes p {\n  0% {\n    box-shadow: 0 0 0 0 #e5383b99;\n  }\n  100% {\n    box-shadow: 0 0 0 22px #e5383b00;\n  }\n}\np {\n  font-variant-numeric: tabular-nums;\n  font-weight: 600;\n}","html":"<button aria-pressed=\"false\" aria-label=\"Record\"><i></i></button><p>0:00</p>"},js:el => {
  let s = 0,
    id;
  flip(q(el, 'button'), on => {
    clearInterval(id);
    if (on) {
      s = 0;
      q(el, 'p').textContent = '0:00';
      id = setInterval(() => {
        if (!el.isConnected) return clearInterval(id);
        q(el, 'p').textContent = `${(++s / 60) | 0}:${String(s % 60).padStart(2, 0)}`;
      }, 1000);
    }
  });
}},
{...{"id":"skewed-shine","cat":"buttons","name":"Skewed Shine","ar":"لمعة مائلة","how":"hover","css":".btn {\n  position: relative;\n  overflow: hidden;\n  background: var(--a);\n  height: 58px;\n  padding: 0 32px;\n}\n.btn::after {\n  content: \"\";\n  position: absolute;\n  top: -20%;\n  height: 140%;\n  width: 38px;\n  left: -70px;\n  background: #fff;\n  opacity: 0.55;\n  transform: skewX(-24deg);\n}\n.btn:is(:hover, :focus-visible)::after {\n  left: 115%;\n  transition: left 0.65s cubic-bezier(0.4, 0, 0.2, 1);\n}","html":"<button class=\"btn\">Go premium</button>"},js:null},
{...{"id":"split-doors","cat":"buttons","name":"Split Doors","ar":"أبواب منفصلة","how":"hover","css":"button {\n  position: relative;\n  width: 170px;\n  height: 58px;\n  border-radius: 14px;\n  overflow: hidden;\n  background: var(--a);\n  color: var(--p);\n  font-weight: 700;\n}\nbutton::before,\nbutton::after {\n  content: \"\";\n  position: absolute;\n  top: 0;\n  bottom: 0;\n  width: 50.5%;\n  background: var(--i);\n  left: 0;\n  transition: transform 0.4s cubic-bezier(0.6, 0, 0.2, 1);\n}\nbutton::after {\n  left: auto;\n  right: 0;\n}\nb {\n  position: relative;\n  z-index: 1;\n}\nbutton:is(:hover, :focus-visible)::before {\n  transform: translateX(-92%);\n}\nbutton:is(:hover, :focus-visible)::after {\n  transform: translateX(92%);\n}","html":"<button data-t=\"Open\"><b>Enter</b></button>"},js:null},
{...{"id":"squash-button","cat":"buttons","name":"Squash Button","ar":"زر مطاطي","how":"tap","css":".btn {\n  background: var(--a);\n  height: 56px;\n  border-radius: 28px;\n  will-change: transform;\n}","html":"<button class=\"btn\">Squeeze me</button>"},js:el => {
  const b = q(el, '.btn'),
    s = spring(v => (b.style.transform = `scale(${1 + v * 0.14},${1 - v * 0.22})`), { k: 420, d: 11 });
  b.onpointerdown = () => s.to(1);
  for (const n of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(n, () => s.to(0));
}},
{...{"id":"sticker-peel","cat":"buttons","name":"Sticker Peel","ar":"ملصق مقشور","how":"hover","css":"button {\n  width: 124px;\n  height: 124px;\n  position: relative;\n  filter: drop-shadow(0 4px 0 var(--l));\n}\nb {\n  position: absolute;\n  inset: 0;\n  border-radius: 50%;\n  background: var(--a);\n  color: var(--p);\n  display: grid;\n  place-items: center;\n  font-size: 27px;\n  font-weight: 700;\n  clip-path: polygon(0 0, 100% 0, 100% var(--c), var(--c) 100%, 0 100%);\n  transition: 0.4s;\n}\nbutton {\n  --c: 86%;\n}\ni {\n  position: absolute;\n  right: 14%;\n  bottom: 14%;\n  width: 0;\n  height: 0;\n  transition: 0.4s;\n  background: var(--b);\n  border-radius: 60% 0 0;\n  clip-path: polygon(0 0, 100% 0, 0 100%);\n  width: var(--s, 2%);\n  height: var(--s, 2%);\n}\nbutton:is(:hover, :focus-visible) b {\n  --c: 58%;\n  clip-path: polygon(0 0, 100% 0, 100% 42%, 42% 100%, 0 100%);\n}\nbutton:is(:hover, :focus-visible) i {\n  --s: 46%;\n  right: 12%;\n  bottom: 12%;\n}","html":"<button><b>New</b><i></i></button>"},js:null},
{...{"id":"tilt-tile","cat":"buttons","name":"Tilt Tile","ar":"بلاطة مائلة","how":"hover","css":"button {\n  perspective: 500px;\n}\nb {\n  width: 170px;\n  height: 110px;\n  border-radius: 22px;\n  background: var(--a);\n  color: var(--p);\n  display: grid;\n  place-items: center;\n  font-size: 19px;\n  font-weight: 700;\n  transition: transform 0.15s;\n  transform: rotateX(var(--x, 0deg)) rotateY(var(--y, 0deg));\n}","html":"<button><b>Press<br>a corner</b></button>"},js:el => {
  const b = q(el, 'button'),
    t = q(el, 'b').style;
  hover(
    b,
    p => {
      t.setProperty('--x', (0.5 - p.fy) * 44 + 'deg');
      t.setProperty('--y', (p.fx - 0.5) * 44 + 'deg');
    },
    () => {
      t.setProperty('--x', '0deg');
      t.setProperty('--y', '0deg');
    },
  );
}},
{...{"id":"trash-lid","cat":"buttons","name":"Trash Lid","ar":"غطاء السلة","how":"tap","css":"svg {\n  stroke-width: 5;\n}\n.t {\n  fill: var(--p);\n}\n.d rect {\n  fill: var(--a);\n  stroke: none;\n  opacity: 0;\n}\n.l {\n  transform-origin: 52px 18px;\n  transition: 0.25s;\n}\nbutton:hover .l {\n  transform: rotate(14deg);\n}\n.go .l {\n  animation: l 1.1s;\n}\n.go .d rect {\n  animation: d 1.1s cubic-bezier(0.5, 0, 1, 0.6);\n}\n.go .t,\n.go .w {\n  animation: s 1.1s;\n}\n@keyframes l {\n  20%,\n  55% {\n    transform: rotate(48deg);\n  }\n  70% {\n    transform: none;\n  }\n}\n@keyframes d {\n  0% {\n    opacity: 0;\n    transform: translateY(-34px);\n  }\n  20% {\n    opacity: 1;\n  }\n  60% {\n    opacity: 1;\n    transform: translateY(38px);\n  }\n  61% {\n    opacity: 0;\n  }\n}\n@keyframes s {\n  65% {\n    transform: none;\n  }\n  75% {\n    transform: translateY(3px) scaleY(0.94);\n  }\n}","html":"<button aria-label=\"Delete\"><svg viewBox=\"0 0 60 70\" width=\"86\"><g class=\"d\"><rect x=\"24\" y=\"-6\" width=\"13\" height=\"16\" rx=\"2\"/></g><g class=\"l\"><path d=\"M8 18h44M23 18v-7h14v7\"/></g><path class=\"t\" d=\"M13 24h34l-3 40H16Z\"/><path class=\"w\" d=\"M25 34v20M35 34v20\"/></svg></button>"},js:el => {
  const b = q(el, 'button');
  b.onclick = () => {
    b.classList.remove('go');
    b.offsetWidth;
    b.classList.add('go');
  };
}},
{...{"id":"underline-draw","cat":"buttons","name":"Underline Draw","ar":"خط مرسوم","how":"hover","css":"button {\n  font-size: 22px;\n  font-weight: 700;\n}\npath {\n  stroke: var(--a);\n  stroke-dasharray: 1 2;\n  stroke-dashoffset: 1.1;\n  transition: stroke-dashoffset 0.5s cubic-bezier(0.5, 0, 0.2, 1);\n}\nbutton:is(:hover, :focus-visible) path {\n  stroke-dashoffset: 0;\n}","html":"<button><b>Read the story</b><svg viewBox=\"0 0 160 16\" width=\"170\" preserveAspectRatio=\"none\"><path pathLength=\"1\" d=\"M3 9c26-8 40 6 66 0s44-6 88 1\" stroke-width=\"5\"/></svg></button>"},js:null},
{...{"id":"undo-timer","cat":"buttons","name":"Undo Timer","ar":"مؤقت التراجع","how":"tap","css":".btn {\n  width: 150px;\n  height: 54px;\n}\nsvg {\n  width: 0;\n  transition: width 0.3s;\n}\ncircle {\n  stroke: var(--a);\n  stroke-dasharray: 1 2;\n  transform: rotate(-90deg);\n  transform-origin: 50% 50%;\n}\n.on svg {\n  width: 24px;\n}\n.on circle {\n  animation: u 3s linear forwards;\n}\n@keyframes u {\n  to {\n    stroke-dashoffset: 1.1;\n  }\n}","html":"<button class=\"btn\"><svg viewBox=\"0 0 24 24\" width=\"24\"><circle pathLength=\"1\" cx=\"12\" cy=\"12\" r=\"9\" stroke-width=\"4\"/></svg><b>Archive</b></button>"},js:el => {
  const b = q(el, '.btn'),
    t = q(el, 'b');
  let id;
  b.onclick = () => {
    clearTimeout(id);
    if (b.classList.toggle('on')) {
      t.textContent = 'Undo';
      id = setTimeout(() => {
        b.classList.remove('on');
        t.textContent = 'Archived';
        id = setTimeout(() => (t.textContent = 'Archive'), 1200);
      }, 3000);
    } else t.textContent = 'Archive';
  };
}},
{...{"id":"wax-seal","cat":"buttons","name":"Wax Seal","ar":"ختم الشمع","how":"tap","css":"i {\n  width: 104px;\n  height: 104px;\n  border-radius: 47% 53% 50% 50%/52% 48% 54% 46%;\n  background: var(--a);\n  color: color-mix(in srgb, var(--a) 60%, #000);\n  display: grid;\n  place-items: center;\n  box-shadow: inset 0 0 0 9px color-mix(in srgb, var(--a) 84%, #000);\n}\n.go i {\n  animation: s 0.6s cubic-bezier(0.5, 0, 0.4, 1);\n}\n@keyframes s {\n  0% {\n    transform: scale(2) rotate(-30deg);\n    opacity: 0;\n  }\n  45% {\n    transform: scale(0.86);\n    opacity: 1;\n  }\n  65% {\n    transform: scale(1.08, 0.95);\n  }\n}","html":"<button><i><svg viewBox=\"0 0 24 24\" width=\"40\" height=\"40\" aria-hidden=\"true\"><path d=\"m12 3 2.7 5.8 6.3.8-4.6 4.4 1.2 6.300L12 17.2 6.4 20.3 7.6 14 3 9.600l6.3-.8Z\"/></svg></i></button>"},js:el => {
  const b = q(el, 'button');
  b.setAttribute('aria-label', 'Stamp');
  b.onclick = () => {
    b.classList.remove('go');
    b.offsetWidth;
    b.classList.add('go');
  };
}},
{...{"id":"bento-swap","cat":"cards","name":"Bento Swap","ar":"تبديل المربعات","how":"tap","css":"div {\n  width: 220px;\n  height: 160px;\n  position: relative;\n}\nbutton {\n  position: absolute;\n  border-radius: 18px;\n  background: var(--p);\n  transition: 0.45s cubic-bezier(0.4, 0, 0.2, 1.15);\n  left: 148px;\n  width: 72px;\n  height: 48px;\n  top: calc(var(--s) * 56px);\n}\nbutton:nth-child(2) {\n  background: var(--a);\n}\nbutton:nth-child(3) {\n  background: var(--b);\n}\nbutton:nth-child(4) {\n  background: var(--i);\n}\n.on {\n  left: 0;\n  top: 0;\n  width: 140px;\n  height: 160px;\n}","html":"<div><button aria-label=\"Enlarge\"></button><button aria-label=\"Enlarge\"></button><button aria-label=\"Enlarge\"></button><button aria-label=\"Enlarge\"></button></div>"},js:el => {
  const b = qa(el, 'button');
  let o = [0, 1, 2, 3];
  const f = () =>
    o.forEach((k, i) => {
      b[k].classList.toggle('on', !i);
      b[k].style.setProperty('--s', i - 1);
    });
  b.forEach(
    (x, k) =>
      (x.onclick = () => {
        const i = o.indexOf(k);
        [o[0], o[i]] = [o[i], o[0]];
        f();
      }),
  );
  f();
}},
{...{"id":"cube-gallery","cat":"cards","name":"Cube Gallery","ar":"معرض المكعب","how":"drag","css":".s {\n  perspective: 700px;\n  padding: 16px 60px;\n}\n.c {\n  width: 130px;\n  height: 130px;\n  transform-style: preserve-3d;\n  transform: translateZ(-65px) rotateY(var(--r, -28deg));\n}\nb {\n  position: absolute;\n  inset: 0;\n  display: grid;\n  place-items: center;\n  font-size: 28px;\n  font-weight: 700;\n  background: var(--a);\n  color: var(--p);\n  transform: rotateY(calc(var(--n) * 90deg)) translateZ(65px);\n  backface-visibility: hidden;\n}\nb:nth-child(2) {\n  background: var(--i);\n}\nb:nth-child(3) {\n  background: var(--p);\n  color: var(--i);\n}\nb:nth-child(4) {\n  background: var(--b);\n  color: var(--i);\n}","html":"<div class=\"s\"><div class=\"c\"><b style=\"--n:0\">Spin</b><b style=\"--n:1\">the</b><b style=\"--n:2\">cube</b><b style=\"--n:3\">now</b></div></div>"},js:el => {
  const s = q(el, '.s'),
    R = spring(v => q(el, '.c').style.setProperty('--r', v + 'deg'), { from: -28, k: 120, d: 16 });
  let r0;
  drag(
    s,
    p => R.set(r0 + p.dx),
    p => R.to(Math.round((R.v + (p.mx || 0) * 3) / 90) * 90),
    () => (r0 = R.v),
  );
  s.tabIndex = 0;
  s.setAttribute('role', 'group');
  s.setAttribute('aria-label', 'Cube, use arrow keys');
  s.onkeydown = e => {
    const d = { ArrowLeft: 90, ArrowRight: -90 }[e.key];
    if (d) R.to(Math.round(R.v / 90) * 90 + d);
  };
}},
{...{"id":"envelope-open","cat":"cards","name":"Envelope Open","ar":"ظرف يفتح","how":"tap","css":"button {\n  width: 170px;\n  height: 108px;\n  position: relative;\n  margin-top: 52px;\n  background: color-mix(in srgb, var(--a) 72%, #000);\n  border-radius: 8px;\n}\ni {\n  position: absolute;\n}\n.l {\n  left: 14px;\n  right: 14px;\n  top: 8px;\n  height: 88px;\n  background: var(--p);\n  border-radius: 7px;\n  display: grid;\n  place-items: center;\n  font-size: 22px;\n  font-weight: 700;\n  transition: 0.45s cubic-bezier(0.4, 0, 0.2, 1.2);\n}\n.f {\n  inset: 0;\n  background:\n    linear-gradient(33deg, var(--a) 50%, transparent 50.5%),\n    linear-gradient(-33deg, var(--a) 50%, transparent 50.5%);\n  border-radius: 8px;\n}\n.t {\n  left: 0;\n  right: 0;\n  top: 0;\n  height: 64px;\n  background: var(--b);\n  clip-path: polygon(0 0, 100% 0, 50% 100%);\n  transform-origin: 50% 0;\n  transition: 0.4s 0.25s;\n}\n.on .t {\n  transform: rotateX(180deg);\n  transition-delay: 0s;\n  z-index: -1;\n  background: color-mix(in srgb, var(--b) 80%, #000);\n}\n.on .l {\n  transform: translateY(-52px);\n  transition-delay: 0.3s;\n}\nbutton {\n  isolation: isolate;\n}","html":"<button aria-pressed=\"false\" aria-label=\"Open letter\"><i class=\"l\">Hello!</i><i class=\"f\"></i><i class=\"t\"></i></button>"},js:el => {
  flip(q(el, 'button'));
}},
{...{"id":"expand-panels","cat":"cards","name":"Expand Panels","ar":"لوحات متمددة","how":"hover","css":"div {\n  display: flex;\n  gap: 7px;\n  width: 250px;\n  height: 150px;\n}\nbutton {\n  flex: 1;\n  border-radius: 18px;\n  background: var(--p);\n  display: grid;\n  place-items: center;\n  transition:\n    flex 0.45s cubic-bezier(0.4, 0, 0.2, 1.1),\n    background 0.3s;\n}\nbutton:is(:hover, :focus),\ndiv:not(:hover, :focus-within) button:first-child {\n  flex: 4;\n  background: var(--a);\n  color: var(--p);\n}","html":"<div><button aria-label=\"sun\"><svg viewBox=\"0 0 24 24\" width=\"28\" height=\"28\" aria-hidden=\"true\"><path d=\"M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.400M17.6 17.6 19 19M19 5l-1.4 1.400M6.4 17.6 5 19\"/></svg></button><button aria-label=\"cloud\"><svg viewBox=\"0 0 24 24\" width=\"28\" height=\"28\" aria-hidden=\"true\"><path d=\"M7 18a4 4 0 0 1 0-8 5.5 5.5 0 0 1 10.5 1A3.5 3.5 0 0 1 17 18Z\"/></svg></button><button aria-label=\"moon\"><svg viewBox=\"0 0 24 24\" width=\"28\" height=\"28\" aria-hidden=\"true\"><path d=\"M20 14.500A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.500Z\"/></svg></button><button aria-label=\"bolt\"><svg viewBox=\"0 0 24 24\" width=\"28\" height=\"28\" aria-hidden=\"true\"><path d=\"M13 3 5 14h6l-1 7 8-11h-6Z\"/></svg></button></div>"},js:null},
{...{"id":"flip-card","cat":"cards","name":"Flip Card","ar":"بطاقة قلابة","how":"tap","css":"button {\n  width: 200px;\n  height: 130px;\n  perspective: 700px;\n  position: relative;\n}\nb {\n  position: absolute;\n  inset: 0;\n  border-radius: 20px;\n  background: var(--p);\n  display: grid;\n  place-items: center;\n  font-size: 23px;\n  font-weight: 700;\n  backface-visibility: hidden;\n  transition: transform 0.65s cubic-bezier(0.4, 0, 0.2, 1.2);\n}\nb + b {\n  background: var(--a);\n  color: var(--p);\n  transform: rotateY(180deg);\n}\n.on b {\n  transform: rotateY(-180deg);\n}\n.on b + b {\n  transform: none;\n}","html":"<button aria-pressed=\"false\"><b>Question</b><b>Answer</b></button>"},js:el => {
  flip(q(el, 'button'));
}},
{...{"id":"folder-peek","cat":"cards","name":"Folder Peek","ar":"مجلد يطل","how":"hover","css":"button {\n  width: 150px;\n  height: 110px;\n  position: relative;\n  perspective: 500px;\n  margin-top: 34px;\n}\nbutton::before {\n  content: \"\";\n  position: absolute;\n  inset: 0;\n  border-radius: 14px;\n  background: color-mix(in srgb, var(--a) 70%, #000);\n}\nbutton::after {\n  content: \"\";\n  position: absolute;\n  left: 0;\n  top: -12px;\n  width: 62px;\n  height: 28px;\n  border-radius: 12px 12px 0 0;\n  background: color-mix(in srgb, var(--a) 70%, #000);\n}\ni {\n  position: absolute;\n  left: 20px;\n  top: 10px;\n  width: 110px;\n  height: 86px;\n  border-radius: 9px;\n  background: var(--p);\n  transition: 0.35s cubic-bezier(0.4, 0, 0.2, 1.4);\n  z-index: 1;\n  box-shadow: 0 0 0 2px var(--l);\n}\nb {\n  position: absolute;\n  inset: 18px 0 0;\n  border-radius: 14px;\n  background: var(--a);\n  z-index: 2;\n  transform-origin: 50% 100%;\n  transition: 0.35s;\n}\nbutton:is(:hover, :focus) b {\n  transform: rotateX(-32deg);\n}\nbutton:is(:hover, :focus) i:nth-child(1) {\n  transform: translate(-22px, -42px) rotate(-13deg);\n}\nbutton:is(:hover, :focus) i:nth-child(2) {\n  transform: translateY(-54px);\n}\nbutton:is(:hover, :focus) i:nth-child(3) {\n  transform: translate(22px, -40px) rotate(13deg);\n}","html":"<button aria-label=\"Folder\"><i></i><i></i><i></i><b></b></button>"},js:null},
{...{"id":"hologram-card","cat":"cards","name":"Hologram Card","ar":"بطاقة هولوغرام","how":"hover","css":".w {\n  perspective: 600px;\n}\n.c {\n  width: 130px;\n  height: 176px;\n  border-radius: 18px;\n  background: var(--i);\n  color: var(--p);\n  display: grid;\n  place-items: center;\n  position: relative;\n  overflow: hidden;\n  transform: rotateX(var(--x, 8deg)) rotateY(var(--y, -14deg));\n  transition: transform 0.12s;\n  border: 6px solid var(--p);\n}\ni {\n  position: absolute;\n  inset: -50%;\n  background: repeating-linear-gradient(115deg, #ff8ad4, #ffe48a, #8affc1, #8ad0ff, #c79bff, #ff8ad4 190px);\n  mix-blend-mode: color-dodge;\n  opacity: 0.65;\n  transform: translate(var(--s, 10%), 0);\n}","html":"<div class=\"w\"><div class=\"c\"><b><svg viewBox=\"0 0 24 24\" width=\"44\" height=\"44\" aria-hidden=\"true\"><path d=\"m12 3 2.7 5.8 6.3.8-4.6 4.4 1.2 6.300L12 17.2 6.4 20.3 7.6 14 3 9.600l6.3-.8Z\"/></svg></b><i></i></div></div>"},js:el => {
  const c = q(el, '.c').style;
  hover(
    q(el, '.w'),
    p => {
      c.setProperty('--x', (0.5 - p.fy) * 36 + 'deg');
      c.setProperty('--y', (p.fx - 0.5) * 44 + 'deg');
      c.setProperty('--s', p.fx * 50 - 25 + '%');
    },
    () => {
      c.setProperty('--x', '8deg');
      c.setProperty('--y', '-14deg');
    },
  );
}},
{...{"id":"origami-menu","cat":"cards","name":"Origami Menu","ar":"أوريغامي","how":"tap","css":".fidget {\n  align-items: start;\n  padding-top: 18px;\n}\nbutton {\n  perspective: 600px;\n  width: 180px;\n}\nb {\n  height: 44px;\n  display: grid;\n  place-items: center;\n  background: var(--p);\n  transform-origin: 50% 0;\n  transition:\n    transform 0.5s cubic-bezier(0.4, 0, 0.2, 1),\n    margin 0.5s cubic-bezier(0.4, 0, 0.2, 1);\n}\nb:nth-child(even) {\n  background: var(--a);\n  color: var(--p);\n  transform-origin: 50% 100%;\n}\nb:first-child {\n  border-radius: 12px 12px 0 0;\n  background: var(--i);\n  color: var(--p);\n}\nbutton:not(.on) b:nth-child(2) {\n  transform: rotateX(75deg);\n  margin-top: -40px;\n}\nbutton:not(.on) b:nth-child(3) {\n  transform: rotateX(-75deg);\n  margin-top: -6px;\n}\nbutton:not(.on) b:nth-child(4) {\n  transform: rotateX(75deg);\n  margin-top: -72px;\n}","html":"<button aria-pressed=\"false\"><b>Fold</b><b>Fold</b><b>Fold</b><b>Fold</b></button>"},js:el => {
  flip(q(el, 'button'));
  q(el, 'button').click();
}},
{...{"id":"pin-board","cat":"cards","name":"Pin Board","ar":"لوحة الملاحظات","how":"drag","css":"div {\n  position: absolute;\n  width: 104px;\n  height: 78px;\n  padding: 20px 12px;\n  background: var(--c);\n  font-weight: 600;\n  translate: var(--x) var(--y);\n  rotate: var(--r);\n  cursor: grab;\n  box-shadow: 0 4px 0 var(--l);\n  transition: scale 0.2s;\n}\ndiv::before {\n  content: \"\";\n  position: absolute;\n  left: 46px;\n  top: -6px;\n  width: 14px;\n  height: 14px;\n  border-radius: 50%;\n  background: var(--i);\n}\n.up {\n  scale: 1.12;\n  box-shadow: 0 14px 20px #0003;\n}","html":"<div style=\"--c:var(--a);--x:-62px;--y:-20px;--r:-7deg;color:var(--p)\">Call mum</div><div style=\"--c:var(--b);--x:58px;--y:-34px;--r:5deg\">Buy ink</div><div style=\"--c:var(--p);--x:14px;--y:48px;--r:-3deg\">Water plants</div>"},js:el => {
  let z = 1;
  qa(el, 'div').forEach(d => {
    const g = n => parseFloat(getComputedStyle(d).getPropertyValue(n));
    let x, y;
    drag(
      d,
      p => {
        d.style.setProperty('--x', clamp(x + p.dx, -100, 100) + 'px');
        d.style.setProperty('--y', clamp(y + p.dy, -66, 66) + 'px');
      },
      () => {
        d.classList.remove('up');
        d.style.setProperty('--r', rnd(-9, 9) + 'deg');
      },
      () => {
        x = g('--x');
        y = g('--y');
        d.style.zIndex = ++z;
        d.classList.add('up');
      },
    );
  });
}},
{...{"id":"polaroid-drop","cat":"cards","name":"Polaroid Drop","ar":"صور متساقطة","how":"tap","css":".btn {\n  position: absolute;\n  bottom: 16px;\n  z-index: 50;\n}\ns {\n  position: absolute;\n  width: 88px;\n  height: 104px;\n  background: #fff;\n  padding: 7px 7px 24px;\n  border-radius: 4px;\n  box-shadow: 0 3px 10px #0003;\n  left: calc(50% - 44px);\n  top: 26px;\n}\ns::before {\n  content: \"\";\n  display: block;\n  height: 100%;\n  background: var(--c);\n}","html":"<button class=\"btn\">Drop a photo</button>"},js:el => {
  let k = 0;
  const C = [
    'linear-gradient(var(--b) 60%,var(--a) 0)',
    'radial-gradient(circle at 60% 40%,var(--p) 24%,var(--a) 25%)',
    'linear-gradient(140deg,var(--i) 50%,var(--b) 0)',
  ];
  const go = () => {
    const s = document.createElement('s'),
      t = `translate(${rnd(-70, 70)}px,${rnd(-14, 14)}px) rotate(${rnd(-22, 22)}deg)`;
    s.style.setProperty('--c', C[k++ % 3]);
    s.style.transform = t;
    el.append(s);
    if (!calm())
      s.animate([{ transform: t + ' scale(2.2)', opacity: 0 }, { transform: t }], {
        duration: 420,
        easing: 'cubic-bezier(.5,0,.4,1.3)',
      });
    const a = qa(el, 's');
    if (a.length > 7) a[0].remove();
  };
  q(el, '.btn').onclick = go;
  go();
  go();
  go();
}},
{...{"id":"receipt-print","cat":"cards","name":"Receipt Print","ar":"طباعة الإيصال","how":"tap","css":".fidget {\n  align-items: start;\n  padding-top: 16px;\n}\nbutton {\n  width: 170px;\n}\ni {\n  height: 20px;\n  border-radius: 10px;\n  background: var(--i);\n  position: relative;\n  z-index: 2;\n}\nsection {\n  margin: -9px 12px 0;\n  background: var(--p);\n  padding: 20px 14px 18px;\n  font-size: 14px;\n  clip-path: polygon(\n    0 0,\n    100% 0,\n    100% calc(100% - 7px),\n    92% 100%,\n    83% calc(100% - 7px),\n    75% 100%,\n    67% calc(100% - 7px),\n    58% 100%,\n    50% calc(100% - 7px),\n    42% 100%,\n    33% calc(100% - 7px),\n    25% 100%,\n    17% calc(100% - 7px),\n    8% 100%,\n    0 calc(100% - 7px)\n  );\n}\np {\n  display: flex;\n  justify-content: space-between;\n  line-height: 26px;\n}\nhr {\n  border: 0;\n  border-top: 3px dashed var(--l);\n  margin: 5px 0;\n}\nbutton {\n  clip-path: inset(0 0 -20px);\n}\n.go section {\n  animation: p 1.8s steps(12);\n}\n@keyframes p {\n  from {\n    transform: translateY(-100%);\n  }\n}","html":"<button aria-label=\"Print\"><i></i><section><p><b>Coffee</b><b>12</b></p><p><b>Bagel</b><b>9</b></p><hr><p><b>Total</b><b>21</b></p></section></button>"},js:el => {
  const b = q(el, 'button');
  b.onclick = () => {
    b.classList.remove('go');
    b.offsetWidth;
    b.classList.add('go');
  };
}},
{...{"id":"reveal-lens","cat":"cards","name":"Reveal Lens","ar":"عدسة كاشفة","how":"hover","css":"div {\n  width: 240px;\n  height: 150px;\n  border-radius: 20px;\n  overflow: hidden;\n  position: relative;\n  background: var(--p);\n  cursor: none;\n}\np {\n  position: absolute;\n  inset: 0;\n  display: grid;\n  place-items: center;\n  text-align: center;\n  font-size: 23px;\n  font-weight: 700;\n  padding: 20px;\n}\n.r {\n  background: var(--a);\n  color: var(--p);\n  clip-path: circle(var(--r, 34px) at var(--x, 70%) var(--y, 60%));\n}","html":"<div><p>Move the lens over me</p><p class=\"r\">There is a secret here</p></div>"},js:el => {
  const d = q(el, 'div'),
    s = q(el, '.r').style;
  hover(d, p => {
    s.setProperty('--x', p.x + 'px');
    s.setProperty('--y', p.y + 'px');
    s.setProperty('--r', '46px');
  });
}},
{...{"id":"scratch-card","cat":"cards","name":"Scratch Card","ar":"بطاقة خدش","how":"drag","css":"div {\n  width: 210px;\n  height: 130px;\n  border-radius: 20px;\n  overflow: hidden;\n  position: relative;\n  background: var(--a);\n  color: var(--p);\n  display: grid;\n  place-items: center;\n  font-size: 30px;\n  cursor: crosshair;\n}","html":"<div><b>You win!</b><canvas></canvas></div>"},js:el => {
  const c = q(el, 'canvas'),
    x = pen(c);
  x.fillStyle = tint(el, 'i');
  x.fillRect(0, 0, x.w, x.h);
  x.fillStyle = tint(el, 'p');
  x.font = '600 18px "Readex Pro Variable",sans-serif';
  x.textAlign = 'center';
  x.fillText('Scratch here', x.w / 2, x.h / 2 + 6);
  x.globalCompositeOperation = 'destination-out';
  x.lineWidth = 34;
  let l,
    n = 0;
  const go = p => {
    x.beginPath();
    x.moveTo(l.x, l.y);
    x.lineTo(p.x, p.y);
    x.stroke();
    n += Math.hypot(p.x - l.x, p.y - l.y);
    l = p;
    if (n > 900) {
      c.style.transition = 'opacity .5s';
      c.style.opacity = 0;
    }
  };
  drag(c, go, null, p => {
    l = p;
    go({ ...p, x: p.x + 0.1 });
  });
}},
{...{"id":"shelf-pull","cat":"cards","name":"Shelf Pull","ar":"رف الكتب","how":"hover","css":"div {\n  display: flex;\n  align-items: end;\n  gap: 4px;\n  border-bottom: 10px solid var(--i);\n  padding: 0 8px;\n  height: 170px;\n}\nbutton {\n  width: 33px;\n  height: calc(118px + var(--n) * 7px - (var(--n) - 2) * (var(--n) - 2) * 4px);\n  border-radius: 5px 5px 0 0;\n  background: var(--a);\n  color: var(--p);\n  writing-mode: vertical-rl;\n  font-weight: 700;\n  transition: 0.3s cubic-bezier(0.4, 0, 0.2, 1.5);\n  border-block: 7px solid var(--b);\n}\nbutton:nth-child(3n) {\n  background: var(--i);\n}\nbutton:nth-child(3n + 2) {\n  background: var(--p);\n  color: var(--i);\n}\nbutton:is(:hover, :focus-visible) {\n  transform: translateY(-14px) rotate(-5deg);\n}","html":"<div><button style=\"--n:0\">Maps</button><button style=\"--n:1\">Clay</button><button style=\"--n:2\">Salt</button><button style=\"--n:3\">Wind</button><button style=\"--n:4\">Moon</button><button style=\"--n:5\">Rice</button></div>"},js:null},
{...{"id":"stack-fan","cat":"cards","name":"Stack Fan","ar":"مروحة البطاقات","how":"hover","css":"button {\n  width: 90px;\n  height: 126px;\n  position: relative;\n  margin-top: 24px;\n}\ni {\n  position: absolute;\n  inset: 0;\n  border-radius: 14px;\n  background: color-mix(in srgb, var(--a) calc(var(--n) * 25%), var(--p));\n  border: 4px solid var(--i);\n  transform-origin: 50% 130%;\n  transform: rotate(calc(var(--n) * 2deg - 4deg));\n  transition: transform 0.4s cubic-bezier(0.4, 0, 0.2, 1.4);\n}\nbutton:is(:hover, :focus) i {\n  transform: rotate(calc(var(--n) * 19deg - 38deg));\n}","html":"<button aria-label=\"Fan out\"><i style=\"--n:0\"></i><i style=\"--n:1\"></i><i style=\"--n:2\"></i><i style=\"--n:3\"></i><i style=\"--n:4\"></i></button>"},js:null},
{...{"id":"swipe-deck","cat":"cards","name":"Swipe Deck","ar":"بطاقات السحب","how":"drag","css":".d {\n  width: 130px;\n  height: 160px;\n  position: relative;\n}\n.d > div {\n  position: absolute;\n  inset: 0;\n  border-radius: 20px;\n  display: grid;\n  place-items: center;\n  font-size: 46px;\n  font-weight: 700;\n  color: var(--p);\n  cursor: grab;\n  transform: translateY(calc(var(--n) * -9px)) scale(calc(1 - var(--n) * 0.07));\n  transition: transform 0.35s cubic-bezier(0.4, 0, 0.2, 1.2);\n  touch-action: none;\n}","html":"<div class=\"d\"></div>"},js:el => {
  const d = q(el, '.d'),
    C = ['var(--a)', 'var(--i)', 'var(--b)'];
  let k = 0;
  const order = () => [...d.children].reverse().forEach((c, i) => c.style.setProperty('--n', Math.min(i, 3)));
  const make = () => {
    const c = document.createElement('div');
    c.textContent = ++k;
    c.style.background = C[k % 3];
    c.style.setProperty('--n', 3);
    d.prepend(c);
    const go = s => {
      c.style.transition = '.4s';
      c.style.transform = `translate(${s * 300}px,30px) rotate(${s * 40}deg)`;
      c.style.opacity = 0;
      setTimeout(() => c.remove(), 400);
      make();
      d.append(c);
      [...d.children]
        .filter(x => x !== c)
        .reverse()
        .forEach((x, i) => x.style.setProperty('--n', i));
    };
    drag(
      c,
      p => {
        c.style.transition = 'none';
        c.style.transform = `translate(${p.dx}px,${p.dy}px) rotate(${p.dx / 9}deg)`;
      },
      p => {
        if (Math.abs(p.dx) > 60) go(Math.sign(p.dx));
        else c.style.transition = c.style.transform = '';
      },
    );
    c.tabIndex = 0;
    c.onkeydown = e => {
      if (e.key === 'ArrowRight') go(1);
      if (e.key === 'ArrowLeft') go(-1);
    };
  };
  make();
  make();
  make();
  order();
}},
{...{"id":"ticket-tear","cat":"cards","name":"Ticket Tear","ar":"تذكرة تتمزق","how":"drag","css":".t {\n  display: flex;\n  height: 104px;\n}\nsection {\n  width: 160px;\n  background: var(--p);\n  border-radius: 16px 6px 6px 16px;\n  padding: 22px 18px;\n  border-right: 4px dashed var(--l);\n}\nb {\n  font-size: 19px;\n}\np {\n  margin-top: 6px;\n}\naside {\n  width: 74px;\n  border-radius: 6px 16px 16px 6px;\n  background: var(--a);\n  color: var(--p);\n  display: grid;\n  place-items: center;\n  font-size: 30px;\n  font-weight: 700;\n  cursor: grab;\n  transform-origin: 0 100%;\n}","html":"<div class=\"t\"><section><b>Night train</b><p>Seat 14, window</p></section><aside>14</aside></div>"},js:el => {
  const a = q(el, 'aside');
  let gone = 0;
  const S = spring(
    v =>
      (a.style.transform = `translateX(${Math.max(0, v - 26) * 1.1}px) rotate(${clamp(v * 0.7, 0, 24)}deg)`),
    { d: 18 },
  );
  const off = () => {
    gone = 1;
    a.animate([{}, { transform: 'translate(130px,150px) rotate(80deg)', opacity: 0 }], {
      duration: 500,
      easing: 'ease-in',
      fill: 'forwards',
    }).onfinish = e =>
      setTimeout(() => {
        e.target.cancel();
        S.set(0);
        gone = 0;
        a.animate([{ opacity: 0 }, { opacity: 1 }], 400);
      }, 700);
  };
  a.tabIndex = 0;
  a.setAttribute('role', 'button');
  a.onkeydown = e => e.key === 'Enter' && off();
  drag(
    a,
    p => !gone && S.set(clamp(p.dx, 0, 90)),
    () => {
      if (gone) return;
      S.v > 45 ? off() : S.to(0);
    },
  );
}},
{...{"id":"vinyl-sleeve","cat":"cards","name":"Vinyl Sleeve","ar":"أسطوانة موسيقية","how":"tap","css":"button {\n  width: 130px;\n  height: 130px;\n  position: relative;\n  margin-right: 40px;\n}\ni {\n  position: absolute;\n  inset: 6px;\n  border-radius: 50%;\n  background:\n    radial-gradient(circle, var(--g) 0 5px, var(--b) 6px 21px, transparent 22px),\n    repeating-radial-gradient(#17171c 0 3px, #2c2c34 4px 5px);\n  translate: 18px;\n  transition: translate 0.5s cubic-bezier(0.4, 0, 0.2, 1.2);\n  animation: s 1.8s linear infinite paused;\n}\ni::after {\n  content: \"\";\n  position: absolute;\n  inset: 0;\n  border-radius: 50%;\n  background: conic-gradient(#fff3 20deg, transparent 40deg 180deg, #fff3 200deg, transparent 220deg);\n}\nb {\n  position: absolute;\n  inset: 0;\n  border-radius: 9px;\n  background: var(--a);\n  color: var(--p);\n  display: grid;\n  place-items: center;\n}\n.on i {\n  translate: 62px;\n  animation-play-state: running;\n}\n@keyframes s {\n  to {\n    rotate: 360deg;\n  }\n}","html":"<button aria-pressed=\"false\" aria-label=\"Play record\"><i></i><b><svg viewBox=\"0 0 24 24\" width=\"36\" height=\"36\" aria-hidden=\"true\"><path d=\"M9 18V5l11-2v13M9 18a3 3 0 1 1-3-3 3 3 0 0 1 3 3Zm11-2a3 3 0 1 1-3-3 3 3 0 0 1 3 3Z\"/></svg></b></button>"},js:el => {
  flip(q(el, 'button'));
}},
{...{"id":"weather-card","cat":"cards","name":"Weather Card","ar":"بطاقة الطقس","how":"tap","css":"button {\n  width: 200px;\n  height: 150px;\n  border-radius: 24px;\n  position: relative;\n  overflow: hidden;\n  color: #fff;\n  text-align: left;\n  background: #38a3e8;\n  transition: background 0.5s;\n}\nb {\n  position: absolute;\n  left: 18px;\n  bottom: 12px;\n  font-size: 38px;\n}\ni {\n  position: absolute;\n  right: 22px;\n  top: 20px;\n  width: 54px;\n  height: 54px;\n  border-radius: 50%;\n  background: #ffd23f;\n  transition: 0.5s cubic-bezier(0.4, 0, 0.2, 1.3);\n}\nspan {\n  position: absolute;\n  inset: 0;\n}\ns {\n  position: absolute;\n  top: -20px;\n  width: 4px;\n  height: 18px;\n  border-radius: 2px;\n  background: #cfe9ff;\n  animation: f 0.7s linear infinite;\n}\n.w1 {\n  background: #5b6b80;\n}\n.w1 i {\n  width: 110px;\n  height: 44px;\n  border-radius: 22px;\n  background: #dfe6ee;\n  box-shadow: -20px -20px 0 -6px #dfe6ee;\n}\n.w2 {\n  background: #1d2352;\n}\n.w2 i {\n  background: transparent;\n  box-shadow: inset -14px -6px 0 #f3eccb;\n}\n@keyframes f {\n  to {\n    transform: translateY(190px);\n  }\n}","html":"<button aria-label=\"Change weather\"><i></i><b>34°</b><span></span></button>"},js:el => {
  const b = q(el, 'button');
  let k = 0;
  b.onclick = () => {
    k = (k + 1) % 3;
    b.className = 'w' + k;
    q(b, 'b').textContent = ['34°', '19°', '12°'][k];
    q(b, 'span').innerHTML =
      k === 1
        ? Array.from(
            { length: 16 },
            () => `<s style="left:${rnd(0, 100)}%;animation-delay:${-rnd(0, 1)}s"></s>`,
          ).join('')
        : '';
  };
}},
{...{"id":"activity-heatmap","cat":"charts","name":"Activity Heatmap","ar":"خريطة النشاط","how":"hover","css":".fidget {\n  align-content: center;\n  gap: 12px;\n}\ndiv {\n  display: grid;\n  grid-template-rows: repeat(7, 15px);\n  grid-auto-flow: column;\n  gap: 4px;\n}\ni {\n  width: 15px;\n  border-radius: 4px;\n  background: color-mix(in srgb, var(--a) var(--v), var(--l));\n  transition: 0.15s;\n}\ni:hover {\n  scale: 1.5;\n  border-radius: 3px;\n}\np {\n  font-weight: 600;\n}","html":"<div><i style=\"--n:0\"></i><i style=\"--n:1\"></i><i style=\"--n:2\"></i><i style=\"--n:3\"></i><i style=\"--n:4\"></i><i style=\"--n:5\"></i><i style=\"--n:6\"></i><i style=\"--n:7\"></i><i style=\"--n:8\"></i><i style=\"--n:9\"></i><i style=\"--n:10\"></i><i style=\"--n:11\"></i><i style=\"--n:12\"></i><i style=\"--n:13\"></i><i style=\"--n:14\"></i><i style=\"--n:15\"></i><i style=\"--n:16\"></i><i style=\"--n:17\"></i><i style=\"--n:18\"></i><i style=\"--n:19\"></i><i style=\"--n:20\"></i><i style=\"--n:21\"></i><i style=\"--n:22\"></i><i style=\"--n:23\"></i><i style=\"--n:24\"></i><i style=\"--n:25\"></i><i style=\"--n:26\"></i><i style=\"--n:27\"></i><i style=\"--n:28\"></i><i style=\"--n:29\"></i><i style=\"--n:30\"></i><i style=\"--n:31\"></i><i style=\"--n:32\"></i><i style=\"--n:33\"></i><i style=\"--n:34\"></i><i style=\"--n:35\"></i><i style=\"--n:36\"></i><i style=\"--n:37\"></i><i style=\"--n:38\"></i><i style=\"--n:39\"></i><i style=\"--n:40\"></i><i style=\"--n:41\"></i><i style=\"--n:42\"></i><i style=\"--n:43\"></i><i style=\"--n:44\"></i><i style=\"--n:45\"></i><i style=\"--n:46\"></i><i style=\"--n:47\"></i><i style=\"--n:48\"></i><i style=\"--n:49\"></i><i style=\"--n:50\"></i><i style=\"--n:51\"></i><i style=\"--n:52\"></i><i style=\"--n:53\"></i><i style=\"--n:54\"></i><i style=\"--n:55\"></i><i style=\"--n:56\"></i><i style=\"--n:57\"></i><i style=\"--n:58\"></i><i style=\"--n:59\"></i><i style=\"--n:60\"></i><i style=\"--n:61\"></i><i style=\"--n:62\"></i><i style=\"--n:63\"></i><i style=\"--n:64\"></i><i style=\"--n:65\"></i><i style=\"--n:66\"></i><i style=\"--n:67\"></i><i style=\"--n:68\"></i><i style=\"--n:69\"></i><i style=\"--n:70\"></i><i style=\"--n:71\"></i><i style=\"--n:72\"></i><i style=\"--n:73\"></i><i style=\"--n:74\"></i><i style=\"--n:75\"></i><i style=\"--n:76\"></i><i style=\"--n:77\"></i><i style=\"--n:78\"></i><i style=\"--n:79\"></i><i style=\"--n:80\"></i><i style=\"--n:81\"></i><i style=\"--n:82\"></i><i style=\"--n:83\"></i></div><p>Hover a day</p>"},js:el => {
  qa(el, 'i').forEach((x, i) => {
    const v = Math.max(0, Math.round((Math.sin(i * 0.37) + Math.sin(i * 1.7) + 1) * 4));
    x.style.setProperty('--v', v * 8 + '%');
    x.onpointerenter = () => (q(el, 'p').textContent = `${v} tasks, week ${((i / 7) | 0) + 1}`);
  });
}},
{...{"id":"bar-race","cat":"charts","name":"Bar Race","ar":"سباق الأعمدة","how":"watch","css":"div {\n  width: 230px;\n  height: 160px;\n  position: relative;\n}\np {\n  position: absolute;\n  left: 0;\n  right: 0;\n  height: 34px;\n  display: flex;\n  align-items: center;\n  gap: 10px;\n  transition: transform 0.45s cubic-bezier(0.4, 0, 0.2, 1);\n}\nb {\n  width: 46px;\n}\ni {\n  height: 28px;\n  border-radius: 8px;\n  background: var(--a);\n}\np:nth-child(2) i {\n  background: var(--i);\n}\np:nth-child(3) i {\n  background: var(--b);\n}\np:nth-child(4) i {\n  background: var(--p);\n}","html":"<div><p><b>Oslo</b><i></i></p><p><b>Cairo</b><i></i></p><p><b>Lima</b><i></i></p><p><b>Seoul</b><i></i></p></div>"},js:el => {
  const P = qa(el, 'p'),
    V = [40, 60, 52, 34],
    G = [2, 2, 2, 2];
  let a = 9;
  loop(el, dt => {
    a += dt;
    if (a > 1) {
      a = 0;
      G.forEach((_, i) => (G[i] = rnd(0, 46)));
    }
    V.forEach((_, i) => (V[i] += G[i] * dt));
    const m = Math.max(...V);
    [0, 1, 2, 3]
      .sort((x, y) => V[y] - V[x])
      .forEach((k, r) => {
        P[k].style.transform = `translateY(${r * 41}px)`;
        P[k].lastChild.style.width = (V[k] / m) * 172 + 'px';
      });
  });
}},
{...{"id":"bubble-cluster","cat":"charts","name":"Bubble Cluster","ar":"عنقود الفقاعات","how":"tap","css":"canvas {\n  cursor: pointer;\n}","html":"<canvas></canvas>"},js:el => {
  const c = q(el, 'canvas'),
    x = pen(c),
    C = ['a', 'i', 'b'].map(n => tint(el, n)),
    t = [tint(el, 'p'), tint(el, 'p'), tint(el, 'i')],
    D = [
      ['JS', 40],
      ['Go', 26],
      ['C#', 30],
      ['Py', 36],
      ['R', 18],
      ['PHP', 25],
      ['Zig', 16],
    ].map(([n, r], i) => ({ n, r, R: r, x: x.w / 2 + rnd(-60, 60), y: x.h / 2 + rnd(-40, 40), c: i % 3 }));
  c.onpointerdown = e => {
    const p = at(c, e);
    for (const d of D) if (Math.hypot(d.x - p.x, d.y - p.y) < d.r) d.R = d.R > 46 ? 20 : d.R + 10;
  };
  loop(
    el,
    () => {
      for (const d of D) {
        d.r += (d.R - d.r) * 0.12;
        d.x += (x.w / 2 - d.x) * 0.02;
        d.y += (x.h / 2 - d.y) * 0.035;
      }
      for (let k = 0; k < 4; k++)
        D.forEach((a, i) => {
          for (let j = 0; j < i; j++) {
            const b = D[j],
              dx = a.x - b.x,
              dy = a.y - b.y,
              l = Math.hypot(dx, dy) || 1,
              o = a.r + b.r + 4 - l;
            if (o > 0) {
              a.x += ((dx / l) * o) / 2;
              a.y += ((dy / l) * o) / 2;
              b.x -= ((dx / l) * o) / 2;
              b.y -= ((dy / l) * o) / 2;
            }
          }
        });
      x.clearRect(0, 0, x.w, x.h);
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      for (const d of D) {
        x.fillStyle = C[d.c];
        x.beginPath();
        x.arc(d.x, d.y, d.r, 0, 7);
        x.fill();
        x.fillStyle = t[d.c];
        x.font = `700 ${d.r * 0.62}px "Readex Pro Variable",sans-serif`;
        x.fillText(d.n, d.x, d.y + 1);
      }
    },
    1,
  );
}},
{...{"id":"budget-splitter","cat":"charts","name":"Budget Splitter","ar":"تقسيم الميزانية","how":"drag","css":".s {\n  width: 240px;\n  height: 92px;\n  display: flex;\n  border-radius: 18px;\n  overflow: hidden;\n  cursor: ew-resize;\n}\ni {\n  display: grid;\n  place-items: center;\n  font-size: 19px;\n  font-weight: 700;\n  background: var(--a);\n  color: var(--p);\n  overflow: hidden;\n}\ni + i {\n  background: var(--i);\n  border-left: 5px solid var(--g);\n}\ni + i + i {\n  background: var(--b);\n  color: var(--i);\n}","html":"<div class=\"s\"><i></i><i></i><i></i></div>"},js:el => {
  const s = q(el, '.s'),
    b = qa(el, 'i'),
    v = [0.45, 0.75];
  const f = () =>
    [v[0], v[1] - v[0], 1 - v[1]].forEach((w, i) => {
      b[i].style.width = w * 100 + '%';
      b[i].textContent = Math.round(w * 100);
    });
  let k = 0;
  const set = n => {
    v[k] = k ? clamp(n, v[0] + 0.12, 0.88) : clamp(n, 0.12, v[1] - 0.12);
    f();
  };
  drag(
    s,
    p => set(p.fx),
    null,
    p => {
      k = Math.abs(p.fx - v[0]) < Math.abs(p.fx - v[1]) ? 0 : 1;
    },
  );
  s.tabIndex = 0;
  s.setAttribute('role', 'group');
  s.setAttribute('aria-label', 'Budget split, arrow keys move the divider, Enter switches divider');
  s.onkeydown = e => {
    if (e.key === 'Enter') k = 1 - k;
    const d = { ArrowLeft: -0.03, ArrowRight: 0.03 }[e.key];
    if (d) set(v[k] + d);
  };
  f();
}},
{...{"id":"candle-sticks","cat":"charts","name":"Candle Sticks","ar":"شموع يابانية","how":"hover","css":"line {\n  stroke: var(--i);\n  stroke-width: 3;\n}\nrect {\n  stroke: none;\n  fill: var(--a);\n}\n.d rect {\n  fill: var(--i);\n}\ng {\n  transition: 0.2s;\n}\nsvg:hover g {\n  opacity: 0.35;\n}\nsvg:hover g:hover {\n  opacity: 1;\n}\nb {\n  position: absolute;\n  top: 12px;\n  font-size: 15px;\n}","html":"<svg viewBox=\"0 0 250 150\" width=\"250\"></svg><b></b>"},js:el => {
  let v = 70;
  const D = Array.from({ length: 14 }, (_, i) => {
    const o = v,
      c = clamp(v + Math.sin(i * 2.1) * 17 + 3, 30, 125);
    v = c;
    return [o, c, Math.max(o, c) + 9, Math.min(o, c) - 8];
  });
  q(el, 'svg').innerHTML = D.map(([o, c, h, l], i) => {
    const x = 12 + i * 17.3;
    return `<g class="${c < o ? 'd' : ''}"><rect x="${x - 8}" y="0" width="17" height="150" style="fill:transparent"/><line x1="${x}" x2="${x}" y1="${150 - h}" y2="${150 - l}"/><rect x="${x - 5.5}" y="${150 - Math.max(o, c)}" width="11" height="${Math.max(4, Math.abs(o - c))}" rx="3"/></g>`;
  }).join('');
  qa(el, 'g').forEach(
    (g, i) =>
      (g.onpointerenter = () =>
        (q(el, 'b').textContent = `Open ${D[i][0].toFixed(0)}, close ${D[i][1].toFixed(0)}`)),
  );
}},
{...{"id":"donut-segments","cat":"charts","name":"Donut Segments","ar":"مخطط حلقي","how":"hover","css":"svg {\n  grid-area: 1/1;\n}\nb {\n  grid-area: 1/1;\n  font-size: 25px;\n}\ncircle {\n  stroke-width: 16;\n  transition: stroke-width 0.25s cubic-bezier(0.4, 0, 0.2, 1.7);\n  cursor: pointer;\n  stroke-linecap: butt;\n  transform: rotate(-90deg);\n  transform-origin: 50% 50%;\n}\ncircle:is(:hover, :focus) {\n  stroke-width: 25;\n  outline: 0;\n}","html":"<svg viewBox=\"0 0 120 120\" width=\"164\"></svg><b>100%</b>"},js:el => {
  const D = [
      ['Food', 38, 'a'],
      ['Rent', 27, 'i'],
      ['Fun', 20, 'b'],
      ['Other', 15, 'p'],
    ],
    s = q(el, 'svg'),
    t = q(el, 'b');
  let o = 0;
  D.forEach(([n, v, c]) => {
    const k = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    Object.entries({
      cx: 60,
      cy: 60,
      r: 44,
      pathLength: 100,
      tabindex: 0,
      role: 'img',
      'aria-label': `${n} ${v}%`,
      'stroke-dasharray': `${v - 1.5} 100`,
      'stroke-dashoffset': -o,
    }).forEach(a => k.setAttribute(...a));
    k.style.stroke = `var(--${c})`;
    k.onpointerenter = k.onfocus = () => (t.textContent = `${n} ${v}`);
    k.onpointerleave = () => (t.textContent = '100%');
    o += v;
    s.append(k);
  });
}},
{...{"id":"draw-your-curve","cat":"charts","name":"Draw Your Curve","ar":"ارسم المنحنى","how":"drag","css":"canvas {\n  cursor: crosshair;\n}\np {\n  position: absolute;\n  top: 14px;\n  font-weight: 700;\n  pointer-events: none;\n}","html":"<canvas></canvas><p>Draw your guess</p>"},js:el => {
  const c = q(el, 'canvas'),
    x = pen(c),
    n = 24,
    U = Array(n).fill(null),
    T = i => 0.25 + 0.3 * Math.sin(i / 5) + i * 0.018,
    g = x.w / (n - 1),
    a = tint(el, 'a'),
    ink = tint(el, 'i');
  let l = -1,
    S = null;
  const draw = k => {
    x.clearRect(0, 0, x.w, x.h);
    x.lineWidth = 6;
    if (k) {
      x.strokeStyle = a;
      x.beginPath();
      for (let i = 0; i < n * k; i++) x.lineTo(i * g, x.h * (1 - T(i)));
      x.stroke();
    }
    x.strokeStyle = ink;
    x.setLineDash([3, 11]);
    x.beginPath();
    U.forEach((v, i) => v !== null && x.lineTo(i * g, v));
    x.stroke();
    x.setLineDash([]);
  };
  drag(
    c,
    p => {
      const i = clamp(Math.round(p.x / g), 0, n - 1);
      if (l >= 0) for (let k = Math.min(l, i); k <= Math.max(l, i); k++) U[k] = p.y;
      U[i] = p.y;
      l = i;
      draw(0);
    },
    () => {
      const f = U.map((v, i) => (v === null ? null : Math.abs(1 - v / x.h - T(i)))).filter(v => v !== null);
      if (f.length < 3) return;
      S.set(0);
      S.to(1);
      q(el, 'p').textContent =
        `${Math.max(0, Math.round(100 - (f.reduce((s, v) => s + v, 0) / f.length) * 220))}% close`;
    },
    () => {
      l = -1;
      U.fill(null);
    },
  );
  S = spring(v => draw(clamp(v)), { k: 30, d: 12 });
  for (let i = 0; i < n; i++) U[i] = x.h * (0.72 - i * 0.016);
  draw(0);
}},
{...{"id":"gauge-needle","cat":"charts","name":"Gauge Needle","ar":"عداد بإبرة","how":"tap","css":"path {\n  stroke-width: 15;\n  stroke: var(--l);\n}\n.v {\n  stroke: var(--a);\n  stroke-dasharray: var(--v) 200;\n}\n.n {\n  stroke: var(--i);\n  stroke-width: 7;\n  transform-origin: 80px 84px;\n  transform: rotate(calc(var(--v) * 1.8deg - 90deg));\n}\ncircle {\n  fill: var(--i);\n  stroke: none;\n}\nb {\n  font-size: 25px;\n}","html":"<button aria-label=\"New reading\"><svg viewBox=\"0 0 160 100\" width=\"210\"><path class=\"t\" d=\"M16 84a64 64 0 0 1 128 0\"/><path class=\"v\" pathLength=\"100\" d=\"M16 84a64 64 0 0 1 128 0\"/><path class=\"n\" d=\"M80 84V34\"/><circle cx=\"80\" cy=\"84\" r=\"9\"/></svg><b></b></button>"},js:el => {
  const b = q(el, 'button'),
    S = spring(
      v => {
        b.style.setProperty('--v', clamp(v, 0, 100));
        q(el, 'b').textContent = Math.round(clamp(v, 0, 100)) + ' km/h';
      },
      { k: 60, d: 7 },
    );
  b.onclick = () => S.to(rnd(8, 96));
  S.to(64);
}},
{...{"id":"goal-rings","cat":"charts","name":"Goal Rings","ar":"حلقات الأهداف","how":"tap","css":"circle {\n  stroke-width: 12;\n  transform: rotate(-90deg);\n  transform-origin: 50% 50%;\n}\n.t {\n  stroke: var(--l);\n}\n.v {\n  stroke-dasharray: var(--v) 100;\n  animation: g 1.3s calc(var(--n) * 0.15s) both cubic-bezier(0.3, 0, 0.2, 1);\n}\n@keyframes g {\n  from {\n    stroke-dasharray: 0 100;\n  }\n}","html":"<button aria-label=\"Replay\"><svg viewBox=\"0 0 120 120\" width=\"170\"><circle class=\"t\" cx=\"60\" cy=\"60\" r=\"50\"/><circle class=\"v\" cx=\"60\" cy=\"60\" r=\"50\" pathLength=\"100\" style=\"--v:86;--n:0;stroke:var(--a)\"/><circle class=\"t\" cx=\"60\" cy=\"60\" r=\"35\"/><circle class=\"v\" cx=\"60\" cy=\"60\" r=\"35\" pathLength=\"100\" style=\"--v:64;--n:1;stroke:var(--i)\"/><circle class=\"t\" cx=\"60\" cy=\"60\" r=\"20\"/><circle class=\"v\" cx=\"60\" cy=\"60\" r=\"20\" pathLength=\"100\" style=\"--v:92;--n:2;stroke:var(--b)\"/></svg></button>"},js:el => {
  const b = q(el, 'button');
  b.onclick = () => {
    const h = b.innerHTML;
    b.innerHTML = h;
  };
}},
{...{"id":"grow-bars","cat":"charts","name":"Grow Bars","ar":"أعمدة نامية","how":"hover","css":"div {\n  display: flex;\n  gap: 9px;\n  align-items: end;\n  height: 164px;\n}\nbutton {\n  width: 26px;\n  font-size: 14px;\n  font-weight: 600;\n  display: grid;\n  justify-items: center;\n  gap: 4px;\n}\ni {\n  width: 100%;\n  height: calc(var(--v) * 1.15px);\n  border-radius: 7px;\n  background: var(--a);\n  transform-origin: 50% 100%;\n  animation: g 0.7s calc(var(--n) * 70ms) both cubic-bezier(0.3, 0, 0.2, 1.3);\n  transition: background 0.2s;\n}\nb {\n  opacity: 0;\n  transform: translateY(8px);\n  transition: 0.2s;\n}\nbutton:is(:hover, :focus) i {\n  background: var(--i);\n}\nbutton:is(:hover, :focus) b {\n  opacity: 1;\n  transform: none;\n}\n@keyframes g {\n  from {\n    transform: scaleY(0);\n  }\n}","html":"<div><button style=\"--v:40;--n:0\" aria-label=\"M 40\"><b>40</b><i></i>M</button><button style=\"--v:65;--n:1\" aria-label=\"T 65\"><b>65</b><i></i>T</button><button style=\"--v:48;--n:2\" aria-label=\"W 48\"><b>48</b><i></i>W</button><button style=\"--v:88;--n:3\" aria-label=\"T 88\"><b>88</b><i></i>T</button><button style=\"--v:72;--n:4\" aria-label=\"F 72\"><b>72</b><i></i>F</button><button style=\"--v:100;--n:5\" aria-label=\"S 100\"><b>100</b><i></i>S</button><button style=\"--v:58;--n:6\" aria-label=\"S 58\"><b>58</b><i></i>S</button></div>"},js:null},
{...{"id":"population-pyramid","cat":"charts","name":"Population Pyramid","ar":"هرم سكاني","how":"hover","css":"div {\n  width: 250px;\n  display: grid;\n  gap: 5px;\n}\np {\n  display: grid;\n  grid-template-columns: 1fr 34px 1fr;\n  align-items: center;\n  text-align: center;\n  font-size: 14px;\n}\ni {\n  height: 20px;\n  border-radius: 6px;\n  background: var(--a);\n  width: calc(var(--v) * 1%);\n  transition: 0.35s cubic-bezier(0.4, 0, 0.2, 1.5);\n}\ni:first-child {\n  justify-self: end;\n  background: var(--i);\n}\np:hover i {\n  height: 25px;\n  border-radius: 9px;\n}\ndiv:hover p:not(:hover) {\n  opacity: 0.45;\n}","html":"<div><p style=\"--n:0\"><i style=\"--v:30\"></i><b>60</b><i style=\"--v:24\"></i></p><p style=\"--n:1\"><i style=\"--v:44\"></i><b>50</b><i style=\"--v:40\"></i></p><p style=\"--n:2\"><i style=\"--v:62\"></i><b>40</b><i style=\"--v:60\"></i></p><p style=\"--n:3\"><i style=\"--v:78\"></i><b>30</b><i style=\"--v:78\"></i></p><p style=\"--n:4\"><i style=\"--v:90\"></i><b>20</b><i style=\"--v:92\"></i></p><p style=\"--n:5\"><i style=\"--v:70\"></i><b>10</b><i style=\"--v:74\"></i></p></div>"},js:null},
{...{"id":"radar-shape","cat":"charts","name":"Radar Shape","ar":"مخطط راداري","how":"drag","css":"svg {\n  touch-action: none;\n}\ng polygon {\n  stroke: var(--l);\n  stroke-width: 2.5;\n}\n.v {\n  fill: color-mix(in srgb, var(--a) 45%, transparent);\n  stroke: var(--a);\n  stroke-width: 5;\n  transition: 0.12s;\n}\ncircle {\n  fill: var(--p);\n  stroke: var(--a);\n  stroke-width: 5;\n  cursor: grab;\n}","html":"<svg viewBox=\"-100 -90 200 180\" width=\"230\"><g></g><polygon class=\"v\"/></svg>"},js:el => {
  const s = q(el, 'svg'),
    V = [0.8, 0.55, 0.9, 0.45, 0.7, 0.6],
    pt = (i, r) => [Math.sin(i * 1.047) * r * 78, -Math.cos(i * 1.047) * r * 78];
  q(el, 'g').innerHTML = [0.33, 0.66, 1]
    .map(r => `<polygon points="${V.map((_, i) => pt(i, r).join()).join(' ')}"/>`)
    .join('');
  const C = V.map(() => {
    const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    c.setAttribute('r', 7);
    s.append(c);
    return c;
  });
  const f = () => {
    q(el, '.v').setAttribute('points', V.map((v, i) => pt(i, v).join()).join(' '));
    C.forEach((c, i) => {
      const [a, b] = pt(i, V[i]);
      c.setAttribute('cx', a);
      c.setAttribute('cy', b);
    });
  };
  let k = 0;
  const loc = p => [(p.fx - 0.5) * 200, (p.fy - 0.5) * 180];
  drag(
    s,
    p => {
      const [a, b] = loc(p);
      V[k] = clamp((a * Math.sin(k * 1.047) - b * Math.cos(k * 1.047)) / 78, 0.15, 1);
      f();
    },
    null,
    p => {
      const [a, b] = loc(p);
      let m = 1e9;
      V.forEach((v, i) => {
        const [x, y] = pt(i, v),
          d = Math.hypot(a - x, b - y);
        if (d < m) {
          m = d;
          k = i;
        }
      });
    },
  );
  f();
}},
{...{"id":"rose-chart","cat":"charts","name":"Rose Chart","ar":"مخطط الوردة","how":"hover","css":"path {\n  stroke: var(--g);\n  stroke-width: 3;\n  fill: var(--a);\n  transition: 0.3s cubic-bezier(0.4, 0, 0.2, 1.6);\n  animation: r 0.7s calc(var(--n) * 60ms) both cubic-bezier(0.3, 0, 0.2, 1.2);\n}\npath:nth-child(3n + 1) {\n  fill: var(--i);\n}\npath:nth-child(3n + 2) {\n  fill: var(--b);\n}\npath:hover {\n  scale: 1.14;\n}\n@keyframes r {\n  from {\n    transform: scale(0) rotate(-60deg);\n  }\n}","html":"<svg viewBox=\"-90 -90 180 180\" width=\"190\"></svg>"},js:el => {
  q(el, 'svg').innerHTML = [60, 82, 48, 70, 55, 78, 40, 64, 74]
    .map((r, i) => {
      const a = i * 0.698,
        b = a + 0.698;
      return `<path style="--n:${i}" d="M0 0L${Math.sin(a) * r} ${-Math.cos(a) * r}A${r} ${r} 0 0 1 ${Math.sin(b) * r} ${-Math.cos(b) * r}Z"/>`;
    })
    .join('');
}},
{...{"id":"spark-tiles","cat":"charts","name":"Spark Tiles","ar":"بطاقات مصغرة","how":"watch","css":"div {\n  display: grid;\n  grid-template-columns: 118px 118px;\n  gap: 8px;\n}\np {\n  background: var(--p);\n  border-radius: 16px;\n  padding: 10px 12px;\n  height: 78px;\n  position: relative;\n}\nspan {\n  font-size: 13px;\n  display: block;\n}\nb {\n  font-size: 22px;\n}\nsvg {\n  position: absolute;\n  right: 9px;\n  bottom: 10px;\n  width: 48px;\n}\npath {\n  stroke: var(--a);\n  stroke-width: 4;\n  stroke-dasharray: 1 2;\n  animation: d 4s infinite;\n}\n@keyframes d {\n  0% {\n    stroke-dashoffset: 1.1;\n  }\n  35%,\n  100% {\n    stroke-dashoffset: 0;\n  }\n}","html":"<div><p><span>Visits</span><b>8.4k</b><svg viewBox=\"0 0 64 28\" width=\"64\"><path pathLength=\"1\" d=\"M2 24 14 18 26 21 38 10 50 13 62 3\"/></svg></p><p><span>Orders</span><b>312</b><svg viewBox=\"0 0 64 28\" width=\"64\"><path pathLength=\"1\" d=\"M2 8 14 14 26 6 38 19 50 12 62 22\"/></svg></p><p><span>Rating</span><b>4.9</b><svg viewBox=\"0 0 64 28\" width=\"64\"><path pathLength=\"1\" d=\"M2 20 14 20 26 12 38 12 50 5 62 5\"/></svg></p><p><span>Refunds</span><b>3</b><svg viewBox=\"0 0 64 28\" width=\"64\"><path pathLength=\"1\" d=\"M2 4 14 9 26 8 38 17 50 19 62 24\"/></svg></p></div>"},js:null},
{...{"id":"stacked-toggle-bars","cat":"charts","name":"Stacked Toggle Bars","ar":"أعمدة مكدسة","how":"tap","css":".fidget {\n  align-content: center;\n  gap: 14px;\n}\ndiv {\n  display: flex;\n  gap: 10px;\n  height: 120px;\n  align-items: end;\n}\nspan {\n  width: 28px;\n  display: flex;\n  flex-direction: column-reverse;\n  gap: 3px;\n}\ni {\n  border-radius: 6px;\n  transition: 0.45s cubic-bezier(0.4, 0, 0.2, 1.1);\n  background: var(--a);\n}\ni:nth-child(2) {\n  background: var(--i);\n}\ni:nth-child(3) {\n  background: var(--b);\n}\nnav {\n  display: flex;\n  gap: 7px;\n}\nbutton {\n  padding: 7px 12px;\n  border-radius: 11px;\n  background: var(--l);\n  font-weight: 600;\n  font-size: 14px;\n}\n.on {\n  background: var(--p);\n}","html":"<div></div><nav><button>One</button><button>Two</button><button>Three</button></nav>"},js:el => {
  const D = [
      [30, 22, 26],
      [42, 16, 20],
      [24, 38, 22],
      [36, 30, 34],
      [50, 20, 14],
      [30, 34, 40],
    ],
    S = [1, 1, 1];
  const w = q(el, 'div');
  w.innerHTML = D.map(() => '<span><i></i><i></i><i></i></span>').join('');
  const f = () =>
    D.forEach((d, i) => d.forEach((v, k) => (w.children[i].children[k].style.height = v * S[k] + 'px')));
  qa(el, 'button').forEach((b, k) => {
    b.classList.add('on');
    b.setAttribute('aria-pressed', true);
    flip(b, on => {
      S[k] = +on;
      f();
    });
  });
  f();
}},
{...{"id":"swarm-sort","cat":"charts","name":"Swarm Sort","ar":"ترتيب النقاط","how":"tap","css":".fidget {\n  align-content: end;\n  padding-bottom: 16px;\n}\ndiv {\n  position: absolute;\n  inset: 0;\n}\ni {\n  position: absolute;\n  left: 0;\n  top: 0;\n  width: 13px;\n  height: 13px;\n  border-radius: 50%;\n  background: var(--a);\n  transition: transform 0.8s cubic-bezier(0.5, 0, 0.2, 1.1) calc(var(--n) * 8ms);\n}\ni:nth-child(3n) {\n  background: var(--i);\n}\ni:nth-child(3n + 1) {\n  background: var(--b);\n}\n.btn {\n  position: relative;\n  height: 42px;\n}","html":"<div><i style=\"--n:0\"></i><i style=\"--n:1\"></i><i style=\"--n:2\"></i><i style=\"--n:3\"></i><i style=\"--n:4\"></i><i style=\"--n:5\"></i><i style=\"--n:6\"></i><i style=\"--n:7\"></i><i style=\"--n:8\"></i><i style=\"--n:9\"></i><i style=\"--n:10\"></i><i style=\"--n:11\"></i><i style=\"--n:12\"></i><i style=\"--n:13\"></i><i style=\"--n:14\"></i><i style=\"--n:15\"></i><i style=\"--n:16\"></i><i style=\"--n:17\"></i><i style=\"--n:18\"></i><i style=\"--n:19\"></i><i style=\"--n:20\"></i><i style=\"--n:21\"></i><i style=\"--n:22\"></i><i style=\"--n:23\"></i><i style=\"--n:24\"></i><i style=\"--n:25\"></i><i style=\"--n:26\"></i><i style=\"--n:27\"></i><i style=\"--n:28\"></i><i style=\"--n:29\"></i><i style=\"--n:30\"></i><i style=\"--n:31\"></i><i style=\"--n:32\"></i><i style=\"--n:33\"></i><i style=\"--n:34\"></i><i style=\"--n:35\"></i><i style=\"--n:36\"></i><i style=\"--n:37\"></i><i style=\"--n:38\"></i><i style=\"--n:39\"></i><i style=\"--n:40\"></i><i style=\"--n:41\"></i><i style=\"--n:42\"></i><i style=\"--n:43\"></i><i style=\"--n:44\"></i><i style=\"--n:45\"></i><i style=\"--n:46\"></i><i style=\"--n:47\"></i></div><button class=\"btn\">Sort by team</button>"},js:el => {
  const o = qa(el, 'i'),
    w = el.clientWidth,
    h = el.clientHeight - 70;
  let s = 0;
  const f = () =>
    o.forEach((x, i) => {
      const k = i % 3,
        j = (i / 3) | 0;
      x.style.transform = s
        ? `translate(${w / 2 - 96 + k * 72 + (j % 4) * 16}px,${h - 8 - ((j / 4) | 0) * 17}px)`
        : `translate(${rnd(20, w - 34)}px,${rnd(14, h)}px)`;
    });
  q(el, '.btn').onclick = e => {
    s = !s;
    e.target.textContent = s ? 'Scatter' : 'Sort by team';
    f();
  };
  f();
}},
{...{"id":"timeline-scrub","cat":"charts","name":"Timeline Scrub","ar":"خط زمني","how":"drag","css":".fidget {\n  align-content: center;\n  gap: 8px;\n}\nb {\n  font-size: 46px;\n  color: var(--a);\n  line-height: 1;\n}\np {\n  font-weight: 600;\n  height: 22px;\n}\n.s {\n  width: 220px;\n  height: 40px;\n  position: relative;\n  margin-top: 10px;\n}\n.s::before {\n  content: \"\";\n  position: absolute;\n  left: 0;\n  right: 0;\n  top: 18px;\n  height: 5px;\n  border-radius: 3px;\n  background: var(--i);\n}\ni {\n  position: absolute;\n  left: calc(var(--n) * 25% - 5px);\n  top: 12px;\n  width: 10px;\n  height: 17px;\n  border-radius: 4px;\n  background: var(--i);\n}\ns {\n  position: absolute;\n  left: calc(var(--v) * 220px - 15px);\n  top: 5px;\n  width: 30px;\n  height: 30px;\n  border-radius: 50%;\n  background: var(--a);\n  border: 6px solid var(--p);\n}","html":"<b></b><p></p><div class=\"s\"><i style=\"--n:0\"></i><i style=\"--n:1\"></i><i style=\"--n:2\"></i><i style=\"--n:3\"></i><i style=\"--n:4\"></i><s></s></div>"},js:el => {
  const T = [
      'The first web page',
      'Phones get cameras',
      'Touch screens arrive',
      'Apps everywhere',
      'Design with AI',
    ],
    Y = [1991, 2000, 2007, 2015, 2024],
    s = q(el, '.s');
  slide(
    s,
    v => {
      s.style.setProperty('--v', v);
      const k = v * 4,
        i = Math.min(3, k | 0);
      q(el, 'b').textContent = Math.round(Y[i] + (Y[i + 1] - Y[i]) * (k - i));
      q(el, 'p').textContent = T[Math.round(k)];
    },
    0.5,
    { label: 'Year' },
  );
}},
{...{"id":"treemap-zoom","cat":"charts","name":"Treemap Zoom","ar":"خريطة شجرية","how":"tap","css":"div {\n  width: 240px;\n  height: 160px;\n  position: relative;\n}\nbutton {\n  position: absolute;\n  padding: 2.5px;\n  transition: 0.45s cubic-bezier(0.4, 0, 0.2, 1.05);\n  font-weight: 700;\n}\nb {\n  width: 100%;\n  height: 100%;\n  border-radius: 11px;\n  background: var(--a);\n  color: var(--p);\n  display: grid;\n  place-items: center;\n}\nbutton:nth-child(2) b {\n  background: var(--i);\n}\nbutton:nth-child(3) b {\n  background: var(--b);\n  color: var(--i);\n}\nbutton:nth-child(4) b {\n  background: var(--p);\n  color: var(--i);\n}\nbutton:nth-child(5) b {\n  background: var(--l);\n  color: var(--i);\n  font-size: 13px;\n}\n.z {\n  left: 0 !important;\n  top: 0 !important;\n  width: 100% !important;\n  height: 100% !important;\n  z-index: 2;\n  font-size: 30px;\n}","html":"<div><button style=\"left:0%;top:0%;width:58%;height:62%\"><b>Video</b></button><button style=\"left:0%;top:62%;width:58%;height:38%\"><b>Music</b></button><button style=\"left:58%;top:0%;width:42%;height:45%\"><b>Docs</b></button><button style=\"left:58%;top:45%;width:24%;height:55%\"><b>Apps</b></button><button style=\"left:82%;top:45%;width:18%;height:55%\"><b>Misc</b></button></div>"},js:el => {
  qa(el, 'button').forEach(b => (b.onclick = () => b.classList.toggle('z')));
}},
{...{"id":"unit-dot-people","cat":"charts","name":"Unit Dot People","ar":"مخطط الأشخاص","how":"drag","css":".fidget {\n  align-content: center;\n  gap: 12px;\n}\ndiv {\n  display: grid;\n  grid-template-columns: repeat(10, 20px);\n  gap: 5px 3px;\n  cursor: ew-resize;\n}\ni {\n  height: 46px;\n  position: relative;\n  color: var(--l);\n  transition: color 0.2s;\n}\ni::before {\n  content: \"\";\n  position: absolute;\n  left: 4px;\n  top: 0;\n  width: 12px;\n  height: 12px;\n  border-radius: 50%;\n  background: currentColor;\n}\ni::after {\n  content: \"\";\n  position: absolute;\n  left: 1px;\n  top: 15px;\n  width: 18px;\n  height: 29px;\n  border-radius: 9px 9px 4px 4px;\n  background: currentColor;\n}\n.u {\n  color: var(--a);\n}\np {\n  font-weight: 700;\n}","html":"<div><i style=\"--n:0\"></i><i style=\"--n:1\"></i><i style=\"--n:2\"></i><i style=\"--n:3\"></i><i style=\"--n:4\"></i><i style=\"--n:5\"></i><i style=\"--n:6\"></i><i style=\"--n:7\"></i><i style=\"--n:8\"></i><i style=\"--n:9\"></i><i style=\"--n:10\"></i><i style=\"--n:11\"></i><i style=\"--n:12\"></i><i style=\"--n:13\"></i><i style=\"--n:14\"></i><i style=\"--n:15\"></i><i style=\"--n:16\"></i><i style=\"--n:17\"></i><i style=\"--n:18\"></i><i style=\"--n:19\"></i></div><p></p>"},js:el => {
  const o = qa(el, 'i');
  slide(
    q(el, 'div'),
    v => {
      const n = Math.round(v * 20);
      o.forEach((x, i) => x.classList.toggle('u', i < n));
      q(el, 'p').textContent = `${n} in 20 people`;
    },
    0.65,
    { label: 'People' },
  );
}},
{...{"id":"word-bubbles","cat":"charts","name":"Word Bubbles","ar":"فقاعات الكلمات","how":"hover","css":"p {\n  display: flex;\n  flex-wrap: wrap;\n  gap: 2px 12px;\n  justify-content: center;\n  align-items: center;\n  width: 250px;\n}\nbutton {\n  font-size: var(--s);\n  font-weight: 700;\n  line-height: 1.15;\n  transition: 0.25s cubic-bezier(0.4, 0, 0.2, 1.7);\n}\nbutton:nth-child(odd) {\n  color: var(--a);\n}\nbutton:is(:hover, :focus-visible) {\n  scale: 1.3;\n  rotate: -5deg;\n}","html":"<p><button style=\"--s:40px\">play</button><button style=\"--s:24px\">color</button><button style=\"--s:32px\">motion</button><button style=\"--s:20px\">type</button><button style=\"--s:27px\">shape</button><button style=\"--s:18px\">sound</button><button style=\"--s:36px\">touch</button><button style=\"--s:22px\">light</button></p>"},js:null},
{...{"id":"achievement-unlock","cat":"feedback","name":"Achievement Unlock","ar":"إنجاز جديد","how":"tap","css":"button {\n  display: flex;\n  align-items: center;\n  background: var(--i);\n  color: var(--p);\n  border-radius: 36px;\n  height: 72px;\n  overflow: hidden;\n  animation: w 4s both cubic-bezier(0.5, 0, 0.2, 1);\n  text-align: left;\n}\ni {\n  width: 56px;\n  height: 56px;\n  margin: 8px;\n  border-radius: 50%;\n  background: var(--a);\n  display: grid;\n  place-items: center;\n  flex: none;\n  animation: s 4s both cubic-bezier(0.4, 0, 0.2, 1.3);\n}\np {\n  white-space: nowrap;\n  padding-right: 22px;\n}\nb {\n  font-size: 17px;\n}\nspan {\n  font-size: 14px;\n  opacity: 0.8;\n}\n@keyframes w {\n  0% {\n    width: 72px;\n    transform: scale(0);\n  }\n  12% {\n    width: 72px;\n    transform: none;\n  }\n  30%,\n  100% {\n    width: 226px;\n  }\n}\n@keyframes s {\n  0%,\n  12% {\n    rotate: 0deg;\n  }\n  30%,\n  100% {\n    rotate: 360deg;\n  }\n}","html":"<button><i><svg viewBox=\"0 0 24 24\" width=\"30\" height=\"30\" aria-hidden=\"true\"><path d=\"m12 3 2.7 5.8 6.3.8-4.6 4.4 1.2 6.300L12 17.2 6.4 20.3 7.6 14 3 9.600l6.3-.8Z\"/></svg></i><p><b>First steps</b><span>Finish one task</span></p></button>"},js:el => {
  const b = q(el, 'button');
  b.setAttribute('aria-label', 'Replay');
  b.onclick = () => {
    b.style.animation = 'none';
    const i = q(b, 'i');
    i.style.animation = 'none';
    b.offsetWidth;
    b.style.animation = i.style.animation = '';
  };
}},
{...{"id":"alarm-snooze","cat":"feedback","name":"Alarm Snooze","ar":"غفوة المنبه","how":"tap","css":"svg {\n  stroke-width: 7;\n}\ncircle {\n  fill: var(--p);\n  stroke: var(--a);\n}\n.k {\n  stroke: var(--a);\n  stroke-width: 11;\n}\nbutton {\n  animation: r 0.12s infinite alternate;\n}\n@keyframes r {\n  from {\n    transform: rotate(-5deg) translateX(-2px);\n  }\n  to {\n    transform: rotate(5deg) translateX(2px);\n  }\n}\ns {\n  position: absolute;\n  left: calc(50% + 52px);\n  top: 60px;\n  text-decoration: none;\n  font-size: 26px;\n  font-weight: 700;\n  opacity: 0;\n}\n.on {\n  animation: n 2s infinite alternate ease-in-out;\n}\n.on ~ s {\n  animation: z 2.4s infinite;\n}\n.on ~ s:nth-of-type(2) {\n  animation-delay: 0.6s;\n}\n.on ~ s:nth-of-type(3) {\n  animation-delay: 1.2s;\n}\n@keyframes n {\n  to {\n    transform: scale(1.03, 0.96);\n  }\n}\n@keyframes z {\n  0% {\n    opacity: 0;\n    transform: scale(0.5);\n  }\n  30% {\n    opacity: 1;\n  }\n  100% {\n    opacity: 0;\n    transform: translate(30px, -50px) scale(1.4);\n  }\n}","html":"<button aria-label=\"Snooze\"><svg viewBox=\"0 0 100 100\" width=\"136\"><path class=\"l\" d=\"M28 84 20 94M72 84l8 10\" /><path class=\"k\" d=\"M10 30A18 18 0 0 1 34 12M90 30A18 18 0 0 0 66 12\"/><circle cx=\"50\" cy=\"54\" r=\"34\"/><path class=\"h\" d=\"M50 36v19l12 8\"/></svg></button><s>z</s><s>z</s><s>z</s>"},js:el => {
  flip(q(el, 'button'));
}},
{...{"id":"error-bonk","cat":"feedback","name":"Error Bonk","ar":"صدمة الخطأ","how":"tap","css":"i {\n  width: 104px;\n  height: 104px;\n  border-radius: 50%;\n  background: #e5484d;\n  color: #fff;\n  display: grid;\n  place-items: center;\n  animation: b 0.7s cubic-bezier(0.3, 0, 0.2, 1);\n}\nsvg {\n  stroke-width: 3.4;\n}\n@keyframes b {\n  0% {\n    transform: translateX(-160px) rotate(-200deg);\n  }\n  45% {\n    transform: translateX(26px) scaleX(0.72);\n  }\n  60% {\n    transform: translateX(-14px) rotate(-14deg);\n  }\n  78% {\n    transform: translateX(6px) rotate(6deg);\n  }\n  100% {\n    transform: none;\n  }\n}","html":"<button aria-label=\"Replay\"><i><svg viewBox=\"0 0 24 24\" width=\"56\" height=\"56\" aria-hidden=\"true\"><path d=\"m6 6 12 12M18 6 6 18\"/></svg></i></button>"},js:el => {
  const b = q(el, 'button');
  b.onclick = () => {
    const h = b.innerHTML;
    b.innerHTML = h;
  };
}},
{...{"id":"level-up","cat":"feedback","name":"Level Up","ar":"ارتقاء المستوى","how":"tap","css":"button {\n  display: grid;\n  justify-items: center;\n  gap: 16px;\n}\nb {\n  width: 96px;\n  height: 96px;\n  display: grid;\n  place-items: center;\n  font-size: 38px;\n  background: var(--a);\n  color: var(--p);\n  clip-path: polygon(50% 0, 95% 25%, 95% 75%, 50% 100%, 5% 75%, 5% 25%);\n  transition: 0.3s;\n}\ni {\n  width: 180px;\n  height: 20px;\n  border-radius: 10px;\n  background: var(--p);\n  padding: 4px;\n}\ns {\n  display: block;\n  height: 100%;\n  border-radius: 6px;\n  background: var(--b);\n  width: var(--v, 30%);\n  transition: width 0.4s cubic-bezier(0.4, 0, 0.2, 1.2);\n}\n.go b {\n  animation: l 0.6s cubic-bezier(0.4, 0, 0.2, 1.4);\n}\n@keyframes l {\n  40% {\n    transform: scale(1.3) rotateY(180deg);\n  }\n  100% {\n    transform: rotateY(360deg);\n  }\n}","html":"<button><b>12</b><i><s></s></i></button>"},js:el => {
  let v = 30,
    n = 12;
  const b = q(el, 'button'),
    s = q(el, 's');
  b.setAttribute('aria-label', 'Gain experience');
  b.onclick = () => {
    v += 24;
    s.style.setProperty('--v', Math.min(100, v) + '%');
    if (v >= 100) {
      v = 0;
      setTimeout(() => {
        q(el, 'b').textContent = ++n;
        b.classList.remove('go');
        b.offsetWidth;
        b.classList.add('go');
        s.style.setProperty('--v', '0%');
        burst(el, el.clientWidth / 2, el.clientHeight / 2 - 20, { n: 22, far: 110 });
      }, 350);
    }
  };
}},
{...{"id":"mascot-nod","cat":"feedback","name":"Mascot Nod","ar":"رد التعويذة","how":"tap","css":".fidget {\n  align-content: center;\n  gap: 14px;\n}\nsvg {\n  stroke: none;\n}\n.a {\n  stroke: var(--i);\n  stroke-width: 5;\n}\n.t,\n.e {\n  fill: var(--b);\n}\nrect {\n  fill: var(--a);\n}\n.s {\n  fill: var(--i);\n}\n.h {\n  transform-origin: 55px 80px;\n}\n.e {\n  transform-origin: 55px 45px;\n  animation: k 3.5s infinite;\n}\ndiv {\n  display: flex;\n  gap: 8px;\n}\n.btn {\n  height: 42px;\n  padding: 0 18px;\n}\n.y .h {\n  animation: y 0.7s;\n}\n.n .h {\n  animation: n 0.7s;\n}\n@keyframes y {\n  25%,\n  75% {\n    transform: translateY(7px) scaleY(0.92);\n  }\n  50% {\n    transform: translateY(-3px);\n  }\n}\n@keyframes n {\n  20%,\n  60% {\n    transform: translateX(-10px) rotate(-6deg);\n  }\n  40%,\n  80% {\n    transform: translateX(10px) rotate(6deg);\n  }\n}\n@keyframes k {\n  0%,\n  92%,\n  100% {\n    transform: none;\n  }\n  96% {\n    transform: scaleY(0.1);\n  }\n}","html":"<svg viewBox=\"0 0 110 90\" width=\"130\"><g class=\"h\"><path class=\"a\" d=\"M55 14V4\"/><circle class=\"t\" cx=\"55\" cy=\"4\" r=\"5\"/><rect x=\"14\" y=\"14\" width=\"82\" height=\"66\" rx=\"24\"/><rect class=\"s\" x=\"24\" y=\"28\" width=\"62\" height=\"34\" rx=\"15\"/><g class=\"e\"><circle cx=\"42\" cy=\"45\" r=\"6\"/><circle cx=\"68\" cy=\"45\" r=\"6\"/></g></g></svg><div><button class=\"btn\">Yes?</button><button class=\"btn\">No?</button></div>"},js:el => {
  qa(el, 'button').forEach(
    (b, i) =>
      (b.onclick = () => {
        el.classList.remove('y', 'n');
        el.offsetWidth;
        el.classList.add(i ? 'n' : 'y');
      }),
  );
}},
{...{"id":"paper-crumple","cat":"feedback","name":"Paper Crumple","ar":"تجعيد الورقة","how":"tap","css":"button {\n  width: 190px;\n  height: 170px;\n  position: relative;\n}\ni {\n  position: absolute;\n  left: 0;\n  top: 14px;\n  width: 90px;\n  height: 112px;\n  border-radius: 7px;\n  background:\n    repeating-linear-gradient(transparent 0 14px, var(--l) 14px 18px) 0 6px,\n    var(--p);\n}\nb {\n  position: absolute;\n  right: 0;\n  bottom: 0;\n  width: 62px;\n  height: 66px;\n  background: var(--a);\n  clip-path: polygon(0 0, 100% 0, 84% 100%, 16% 100%);\n}\n.go i {\n  animation: c 1.4s cubic-bezier(0.4, 0, 0.6, 1);\n}\n.go b {\n  animation: h 0.3s 1s;\n}\n@keyframes c {\n  25% {\n    transform: scale(0.6) rotate(40deg);\n    border-radius: 40%;\n  }\n  40% {\n    transform: scale(0.32) rotate(120deg);\n    border-radius: 46% 54% 40% 60%;\n  }\n  65% {\n    transform: translate(62px, -46px) scale(0.3) rotate(300deg);\n    border-radius: 46% 54% 40% 60%;\n  }\n  85% {\n    transform: translate(114px, 60px) scale(0.26) rotate(420deg);\n    border-radius: 46%;\n    opacity: 1;\n  }\n  86% {\n    opacity: 0;\n    transform: none;\n  }\n  100% {\n    opacity: 1;\n    transform: none;\n  }\n}\n@keyframes h {\n  50% {\n    transform: scale(1.12, 0.92);\n  }\n}","html":"<button aria-label=\"Throw away\"><i></i><b></b></button>"},js:el => {
  const b = q(el, 'button');
  b.onclick = () => {
    b.classList.remove('go');
    b.offsetWidth;
    b.classList.add('go');
  };
}},
{...{"id":"password-vault-door","cat":"feedback","name":"Password Vault Door","ar":"باب الخزنة","how":"tap","css":"button {\n  width: 150px;\n  height: 150px;\n  border-radius: 24px;\n  background: var(--i);\n  padding: 15px;\n  perspective: 500px;\n  position: relative;\n}\ns {\n  position: absolute;\n  inset: 15px;\n  border-radius: 50%;\n  background: var(--b);\n  color: var(--i);\n  display: grid;\n  place-items: center;\n}\ni {\n  position: absolute;\n  inset: 15px;\n  border-radius: 50%;\n  background: var(--a);\n  border: 9px solid var(--p);\n  transform-origin: 0 50%;\n  transition: transform 0.7s 0.35s cubic-bezier(0.4, 0, 0.2, 1);\n  display: grid;\n  place-items: center;\n}\nb {\n  width: 52px;\n  height: 52px;\n  border-radius: 50%;\n  border: 7px solid var(--p);\n  transition: rotate 0.5s;\n  background:\n    linear-gradient(var(--p) 0 0) 50%/100% 7px no-repeat,\n    linear-gradient(var(--p) 0 0) 50%/7px 100% no-repeat;\n}\n.on b {\n  rotate: 270deg;\n}\n.on i {\n  transform: rotateY(-115deg);\n}","html":"<button aria-pressed=\"false\" aria-label=\"Open vault\"><s><svg viewBox=\"0 0 24 24\" width=\"44\" height=\"44\" aria-hidden=\"true\"><path d=\"m12 3 2.7 5.8 6.3.8-4.6 4.4 1.2 6.300L12 17.2 6.4 20.3 7.6 14 3 9.600l6.3-.8Z\"/></svg></s><i><b></b></i></button>"},js:el => {
  flip(q(el, 'button'));
}},
{...{"id":"poll-fill","cat":"feedback","name":"Poll Fill","ar":"نتائج التصويت","how":"tap","css":"div {\n  width: 230px;\n  display: grid;\n  gap: 8px;\n}\nbutton {\n  height: 46px;\n  border-radius: 14px;\n  background: var(--p);\n  position: relative;\n  overflow: hidden;\n  display: flex;\n  justify-content: space-between;\n  align-items: center;\n  padding: 0 16px;\n  font-weight: 700;\n}\ni {\n  position: absolute;\n  inset: 0;\n  background: var(--b);\n  transform: scaleX(0);\n  transform-origin: 0 0;\n  transition: transform 0.7s cubic-bezier(0.4, 0, 0.2, 1);\n}\nb,\ns {\n  position: relative;\n  text-decoration: none;\n}\ns {\n  opacity: 0;\n  transition: 0.3s 0.3s;\n}\n.v s {\n  opacity: 1;\n}\n.v i {\n  transform: scaleX(var(--v));\n}\n.on i {\n  background: var(--a);\n}\n.on b {\n  color: var(--p);\n}","html":"<div><button style=\"--v:41%\"><i></i><b>Tea</b><s>41%</s></button><button style=\"--v:47%\"><i></i><b>Coffee</b><s>47%</s></button><button style=\"--v:12%\"><i></i><b>Water</b><s>12%</s></button></div>"},js:el => {
  const d = q(el, 'div'),
    b = qa(el, 'button');
  b.forEach(
    x =>
      (x.onclick = () => {
        d.classList.add('v');
        b.forEach(y => y.classList.toggle('on', y === x));
      }),
  );
}},
{...{"id":"reaction-shower","cat":"feedback","name":"Reaction Shower","ar":"وابل التفاعلات","how":"tap","css":".fidget {\n  align-content: end;\n  padding-bottom: 20px;\n}\ndiv {\n  display: flex;\n  gap: 8px;\n  background: var(--p);\n  border-radius: 30px;\n  padding: 7px;\n  position: relative;\n  z-index: 2;\n}\nbutton {\n  width: 50px;\n  height: 50px;\n  border-radius: 50%;\n  display: grid;\n  place-items: center;\n  color: var(--a);\n  transition: 0.15s;\n}\nbutton svg {\n  fill: currentColor;\n}\nbutton:active {\n  scale: 0.8;\n}\nbutton:hover {\n  background: var(--l);\n}\ns {\n  position: absolute;\n  bottom: 60px;\n  color: var(--a);\n}\ns svg {\n  fill: currentColor;\n}","html":"<div><button aria-label=\"heart\"><svg viewBox=\"0 0 24 24\" width=\"28\" height=\"28\" aria-hidden=\"true\"><path d=\"M12 20S4 15 4 9.200A4.2 4.2 0 0 1 12 7a4.2 4.2 0 0 1 8 2.200C20 15 12 20 12 20Z\"/></svg></button><button aria-label=\"star\"><svg viewBox=\"0 0 24 24\" width=\"28\" height=\"28\" aria-hidden=\"true\"><path d=\"m12 3 2.7 5.8 6.3.8-4.6 4.4 1.2 6.300L12 17.2 6.4 20.3 7.6 14 3 9.600l6.3-.8Z\"/></svg></button><button aria-label=\"bolt\"><svg viewBox=\"0 0 24 24\" width=\"28\" height=\"28\" aria-hidden=\"true\"><path d=\"M13 3 5 14h6l-1 7 8-11h-6Z\"/></svg></button></div>"},js:el => {
  qa(el, 'button').forEach(
    (b, i) =>
      (b.onclick = () => {
        for (let k = 0; k < 5; k++) {
          const s = document.createElement('s');
          s.append(q(b, 'svg').cloneNode(true));
          s.style.left = `calc(50% + ${(i - 1) * 58 - 14 + rnd(-10, 10)}px)`;
          el.append(s);
          s.animate(
            [
              { transform: 'scale(.4)', opacity: 1 },
              { transform: `translate(${rnd(-26, 26)}px,-70px) rotate(${rnd(-30, 30)}deg)`, opacity: 1 },
              { transform: `translate(${rnd(-50, 50)}px,-150px) scale(.7)`, opacity: 0 },
            ],
            { duration: rnd(900, 1600), delay: k * 80, easing: 'ease-out', fill: 'backwards' },
          ).onfinish = () => s.remove();
        }
      }),
  );
}},
{...{"id":"save-disk-slide","cat":"feedback","name":"Save Disk Slide","ar":"حفظ القرص","how":"tap","css":"button {\n  width: 150px;\n  height: 150px;\n  position: relative;\n  overflow: hidden;\n}\nb {\n  position: absolute;\n  left: 0;\n  right: 0;\n  bottom: 0;\n  height: 52px;\n  border-radius: 14px;\n  background: var(--i);\n  z-index: 2;\n}\nb::before {\n  content: \"\";\n  position: absolute;\n  left: 22px;\n  right: 22px;\n  top: 10px;\n  height: 8px;\n  border-radius: 4px;\n  background: var(--g);\n}\nb::after {\n  content: \"\";\n  position: absolute;\n  right: 20px;\n  bottom: 11px;\n  width: 12px;\n  height: 12px;\n  border-radius: 50%;\n  background: var(--l);\n  background: var(--p);\n}\ni {\n  position: absolute;\n  left: 34px;\n  top: 8px;\n  width: 82px;\n  height: 82px;\n  border-radius: 9px 18px 9px 9px;\n  background:\n    linear-gradient(var(--p) 0 0) 50% 0/46px 28px no-repeat,\n    linear-gradient(var(--b) 0 0) 50% 100%/56px 36px no-repeat,\n    var(--a);\n  transition: transform 0.2s;\n}\n.go i {\n  animation: s 1.6s cubic-bezier(0.6, 0, 0.4, 1);\n}\n.go b::after {\n  animation: l 0.16s 1.1s 4 alternate;\n}\n@keyframes s {\n  35%,\n  75% {\n    transform: translateY(100px);\n  }\n}\n@keyframes l {\n  to {\n    background: var(--a);\n    box-shadow: 0 0 12px var(--a);\n  }\n}","html":"<button aria-label=\"Save\"><i></i><b></b></button>"},js:el => {
  const b = q(el, 'button');
  b.onclick = () => {
    b.classList.remove('go');
    b.offsetWidth;
    b.classList.add('go');
  };
}},
{...{"id":"streak-flame","cat":"feedback","name":"Streak Flame","ar":"شعلة الاستمرار","how":"tap","css":"button {\n  display: flex;\n  align-items: center;\n  gap: 14px;\n}\nsvg {\n  stroke: none;\n}\n.o {\n  fill: var(--a);\n  transform-origin: 40px 96px;\n  animation: f 0.7s infinite alternate ease-in-out;\n}\n.n {\n  fill: var(--b);\n  transform-origin: 40px 92px;\n  animation: f 0.5s infinite alternate-reverse ease-in-out;\n}\nb {\n  font-size: 62px;\n  line-height: 1;\n  min-width: 76px;\n  text-align: left;\n}\n.go svg {\n  animation: u 0.5s;\n}\n.go b {\n  animation: u 0.5s;\n}\n@keyframes f {\n  from {\n    transform: scale(1.04, 0.95) skewX(-2deg);\n  }\n  to {\n    transform: scale(0.95, 1.05) skewX(3deg);\n  }\n}\n@keyframes u {\n  40% {\n    transform: scale(1.25);\n  }\n}","html":"<button aria-label=\"Add a day\"><svg viewBox=\"0 0 80 100\" width=\"96\"><path class=\"o\" d=\"M40 4c6 22 32 32 32 60a32 32 0 0 1-64 0c0-14 8-20 12-32 4 6 8 8 10 14 6-10 12-22 10-42Z\"/><path class=\"n\" d=\"M40 50c4 12 14 16 14 28a14 14 0 0 1-28 0c0-10 10-14 14-28Z\"/></svg><b>7</b></button>"},js:el => {
  const b = q(el, 'button');
  let n = 7;
  b.onclick = () => {
    q(el, 'b').textContent = n = (n % 99) + 1;
    b.classList.remove('go');
    b.offsetWidth;
    b.classList.add('go');
  };
}},
{...{"id":"success-stamp","cat":"feedback","name":"Success Stamp","ar":"ختم النجاح","how":"tap","css":"svg {\n  stroke-width: 9;\n}\ncircle {\n  stroke: var(--a);\n  stroke-dasharray: 1 2;\n  animation:\n    d 0.6s cubic-bezier(0.5, 0, 0.3, 1) both,\n    f 0.3s 0.5s both;\n  transform: rotate(-90deg);\n  transform-origin: 50% 50%;\n}\npath {\n  stroke: var(--p);\n  stroke-dasharray: 1 2;\n  animation: d 0.35s 0.65s both cubic-bezier(0.4, 0, 0.2, 1);\n}\nsvg {\n  animation: p 0.45s 0.5s cubic-bezier(0.4, 0, 0.2, 1.5);\n}\n@keyframes d {\n  from {\n    stroke-dashoffset: 1.1;\n    opacity: 0;\n  }\n  1% {\n    opacity: 1;\n  }\n}\n@keyframes f {\n  from {\n    fill: transparent;\n  }\n  to {\n    fill: var(--a);\n  }\n}\n@keyframes p {\n  50% {\n    transform: scale(1.15);\n  }\n}","html":"<button aria-label=\"Replay\"><svg viewBox=\"0 0 100 100\" width=\"140\"><circle cx=\"50\" cy=\"50\" r=\"42\" pathLength=\"1\"/><path pathLength=\"1\" d=\"m30 52 14 14 28-31\"/></svg></button>"},js:el => {
  const b = q(el, 'button');
  b.onclick = () => {
    const h = b.innerHTML;
    b.innerHTML = h;
  };
}},
{...{"id":"basketball-hoop","cat":"games","name":"Basketball Hoop","ar":"كرة السلة","how":"tap","css":"canvas {\n  cursor: pointer;\n}","html":"<canvas></canvas>"},js:el => {
  const c = q(el, 'canvas'),
    x = pen(c),
    A = tint(el, 'a'),
    I = tint(el, 'i'),
    P = tint(el, 'p'),
    hx = x.w / 2 + 82,
    hy = 82;
  let b = { x: x.w / 2 - 90, y: x.h - 26, vx: 0, vy: 0 },
    f = 0,
    n = 0,
    net = 0,
    was = 0;
  c.onpointerdown = e => {
    if (f) return;
    const p = at(c, e),
      T = 0.95;
    const ex = (p.x - hx) * 0.5;
    b.vx = (hx + clamp(ex, -34, 34) - b.x) / T;
    b.vy = (hy - 6 - b.y - 210 * T * T) / T;
    f = 1;
    was = 0;
  };
  loop(
    el,
    dt => {
      if (f) {
        const y0 = b.y;
        b.vy += 420 * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        if (b.vy > 0 && y0 < hy && b.y >= hy) {
          if (Math.abs(b.x - hx) < 15) {
            n++;
            net = 1;
            was = 1;
            b.vx *= 0.1;
          } else if (Math.abs(b.x - hx) < 36) {
            b.vy *= -0.5;
            b.vx = (b.x - hx) * 4;
          }
        }
        if (b.y > x.h + 20) {
          b = { x: x.w / 2 - 90, y: x.h - 26, vx: 0, vy: 0 };
          f = 0;
        }
      }
      net *= 0.93;
      x.clearRect(0, 0, x.w, x.h);
      x.fillStyle = P;
      x.beginPath();
      x.roundRect(hx + 28, 20, 12, 84, 5);
      x.fill();
      x.fillStyle = I;
      x.fillRect(hx + 40, 60, 8, x.h);
      x.font = '700 30px "Readex Pro Variable",system-ui';
      x.fillText(n, 20, 42);
      x.fillStyle = A;
      x.beginPath();
      x.arc(b.x, b.y, 16, 0, 7);
      x.fill();
      x.strokeStyle = I;
      x.lineWidth = 2;
      x.beginPath();
      x.moveTo(b.x - 16, b.y);
      x.lineTo(b.x + 16, b.y);
      x.moveTo(b.x, b.y - 16);
      x.lineTo(b.x, b.y + 16);
      x.stroke();
      x.strokeStyle = P;
      x.lineWidth = 2.5;
      for (let i = 0; i < 5; i++) {
        x.beginPath();
        x.moveTo(hx - 24 + i * 12, hy);
        x.lineTo(hx - 14 + i * 7, hy + 34 + net * 12);
        x.stroke();
      }
      x.strokeStyle = I;
      x.lineWidth = 6;
      x.beginPath();
      x.moveTo(hx - 26, hy);
      x.lineTo(hx + 28, hy);
      x.stroke();
    },
    1,
  );
}},
{...{"id":"brick-breaker","cat":"games","name":"Brick Breaker","ar":"كسر الطوب","how":"drag","css":"canvas {\n  cursor: none;\n}","html":"<canvas></canvas>"},js:el => {
  const c = q(el, 'canvas'),
    x = pen(c),
    A = tint(el, 'a'),
    I = tint(el, 'i'),
    P = tint(el, 'b'),
    W = x.w,
    H = x.h,
    cw = (W - 32) / 8;
  let B,
    b,
    m = W / 2;
  const set = () => {
    B = Array.from({ length: 24 }, (_, i) => ({
      x: 16 + (i % 8) * cw,
      y: 22 + ((i / 8) | 0) * 18,
      c: (i / 8) | 0,
    }));
    b = { x: W / 2, y: 150, vx: 90, vy: -150 };
  };
  set();
  const mv = p => (m = clamp(p.x, 34, W - 34));
  hover(c, mv);
  drag(c, mv);
  loop(el, dt => {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.x < 7 || b.x > W - 7) {
      b.vx *= -1;
      b.x = clamp(b.x, 7, W - 7);
    }
    if (b.y < 7) b.vy = Math.abs(b.vy);
    if (b.vy > 0 && b.y > H - 27 && b.y < H - 14 && Math.abs(b.x - m) < 38) {
      b.vy = -Math.abs(b.vy);
      b.vx = (b.x - m) * 6;
    }
    if (b.y > H + 20) {
      b.x = m;
      b.y = H - 40;
      b.vy = -155;
      b.vx = 60;
    }
    const h = B.findIndex(r => b.x > r.x - 4 && b.x < r.x + cw + 2 && b.y > r.y - 6 && b.y < r.y + 20);
    if (h >= 0) {
      B.splice(h, 1);
      b.vy *= -1;
      if (!B.length) set();
    }
    x.clearRect(0, 0, W, H);
    for (const r of B) {
      x.fillStyle = [A, P, I][r.c];
      x.beginPath();
      x.roundRect(r.x + 2, r.y, cw - 4, 14, 4);
      x.fill();
    }
    x.fillStyle = I;
    x.beginPath();
    x.roundRect(m - 32, H - 20, 64, 10, 5);
    x.fill();
    x.fillStyle = A;
    x.beginPath();
    x.arc(b.x, b.y, 7, 0, 7);
    x.fill();
  });
}},
{...{"id":"bullseye-archery","cat":"games","name":"Bullseye","ar":"إصابة الهدف","how":"tap","css":".t {\n  transform-origin: 226px 108px;\n}\n.a {\n  transform: translate(0, var(--y));\n}\n.g {\n  animation: g 1.1s alternate infinite ease-in-out;\n}\n.hold .g {\n  animation-play-state: paused;\n}\n@keyframes g {\n  from {\n    transform: translateY(-58px);\n  }\n  to {\n    transform: translateY(62px);\n  }\n}\n.fly {\n  transition: 0.18s linear;\n  transform: translateX(142px);\n}\np {\n  position: absolute;\n  left: 18px;\n  bottom: 16px;\n  font-size: 24px;\n  font-weight: 700;\n}","html":"<button class=\"scene\" aria-label=\"Shoot\">\n  <svg viewBox=\"0 0 320 220\">\n    <g class=\"fp\"><ellipse cx=\"240\" cy=\"108\" rx=\"34\" ry=\"84\" /></g>\n    <ellipse class=\"fa\" cx=\"240\" cy=\"108\" rx=\"25\" ry=\"62\" />\n    <ellipse class=\"fp\" cx=\"240\" cy=\"108\" rx=\"16\" ry=\"40\" />\n    <ellipse class=\"fa\" cx=\"240\" cy=\"108\" rx=\"8\" ry=\"18\" />\n    <g class=\"g\">\n      <path stroke-width=\"6\" d=\"M46 66q44 42 0 84\" />\n      <path stroke-width=\"2\" d=\"M46 66v84\" />\n      <g class=\"w\">\n        <path stroke-width=\"4\" d=\"M40 108h58\" />\n        <path class=\"fi\" d=\"m108 108-14-7v14z\" />\n        <path stroke=\"var(--b)\" stroke-width=\"5\" d=\"m40 108-9-8M40 108l-9 8M50 108l-9-8M50 108l-9 8\" />\n      </g>\n    </g>\n  </svg>\n  <p>0</p>\n</button>"},js:el => {
  const b = q(el, 'button'),
    w = q(el, '.w');
  let n = 0,
    busy;
  b.onclick = () => {
    if (busy) return;
    busy = 1;
    b.classList.add('hold');
    w.classList.add('fly');
    const y =
        Math.abs(
          w.getBoundingClientRect().top +
            w.getBoundingClientRect().height / 2 -
            b.getBoundingClientRect().top -
            (b.getBoundingClientRect().height * 108) / 220,
        ) /
        (b.getBoundingClientRect().height / 220),
      s = y < 18 ? 50 : y < 40 ? 25 : y < 62 ? 10 : 5;
    setTimeout(() => {
      n += s;
      q(el, 'p').textContent = `${n} (+${s})`;
    }, 190);
    setTimeout(() => {
      w.classList.remove('fly');
      b.classList.remove('hold');
      busy = 0;
    }, 900);
  };
}},
{...{"id":"echo-pads","cat":"games","name":"Echo Pads","ar":"كرّر النغمة","how":"tap","css":".g {\n  display: grid;\n  grid-template-columns: 86px 86px;\n  gap: 8px;\n}\nbutton {\n  height: 82px;\n  background: var(--c);\n  opacity: 0.45;\n  transition:\n    opacity 0.15s,\n    transform 0.15s;\n}\nbutton:nth-child(1) {\n  border-radius: 70px 14px 14px;\n  --c: var(--a);\n}\nbutton:nth-child(2) {\n  border-radius: 14px 70px 14px 14px;\n  --c: var(--b);\n}\nbutton:nth-child(3) {\n  border-radius: 14px 14px 14px 70px;\n  --c: var(--i);\n}\nbutton:nth-child(4) {\n  border-radius: 14px 14px 70px;\n  --c: var(--p);\n}\n.lit {\n  opacity: 1;\n  transform: scale(1.05);\n}\np {\n  position: absolute;\n  inset: 0;\n  margin: auto;\n  width: 52px;\n  height: 52px;\n  border-radius: 50%;\n  background: var(--g);\n  display: grid;\n  place-items: center;\n  font-weight: 700;\n  font-size: 20px;\n  pointer-events: none;\n}","html":"<div class=\"g\">\n  <button aria-label=\"Pad 1\"></button>\n  <button aria-label=\"Pad 2\"></button>\n  <button aria-label=\"Pad 3\"></button>\n  <button aria-label=\"Pad 4\"></button>\n</div>\n<p>Go</p>"},js:el => {
  const B = qa(el, 'button'),
    N = [262, 330, 392, 523];
  let S = [],
    at = 0,
    busy = 0;
  const lit = i => {
    B[i].classList.add('lit');
    tone(N[i], 0.35, 'triangle');
    setTimeout(() => B[i].classList.remove('lit'), 260);
  };
  const next = () => {
    busy = 1;
    at = 0;
    S.push((Math.random() * 4) | 0);
    q(el, 'p').textContent = S.length;
    S.forEach((s, i) =>
      setTimeout(
        () => {
          if (el.isConnected) lit(s);
          if (i === S.length - 1) busy = 0;
        },
        600 + i * 420,
      ),
    );
  };
  B.forEach(
    (b, i) =>
      (b.onclick = () => {
        if (busy) return;
        lit(i);
        if (!S.length) return next();
        if (S[at] !== i) {
          S = [];
          q(el, 'p').textContent = 'Go';
          tone(110, 0.5, 'sawtooth', 0.06);
        } else if (++at === S.length) next();
      }),
  );
}},
{...{"id":"four-in-a-row","cat":"games","name":"Four in a Row","ar":"أربعة على خط","how":"tap","css":".g {\n  display: flex;\n  gap: 2px;\n  background: var(--a);\n  padding: 8px;\n  border-radius: 16px;\n}\nbutton {\n  display: grid;\n  gap: 4px;\n  padding: 1px 2px;\n  border-radius: 12px;\n}\nbutton:hover {\n  background: #fff3;\n}\ni {\n  width: 26px;\n  height: 26px;\n  border-radius: 50%;\n  background: var(--g);\n  overflow: hidden;\n}\ni::after {\n  content: \"\";\n  display: block;\n  width: 100%;\n  height: 100%;\n  border-radius: 50%;\n  background: var(--d, none);\n  animation: d 0.4s cubic-bezier(0.5, 0, 0.9, 0.6);\n}\n.r {\n  --d: var(--i);\n}\n.y {\n  --d: var(--b);\n}\n@keyframes d {\n  from {\n    transform: translateY(-120%);\n  }\n}\n.w {\n  box-shadow: 0 0 0 4px var(--p);\n}","html":"<div class=\"g\"></div>"},js:el => {
  const g = q(el, '.g');
  g.innerHTML = rep(7, i => `<button aria-label="Column ${i + 1}">${'<i></i>'.repeat(6)}</button>`);
  const C = qa(g, 'button').map(b => [...b.children]);
  let over = 0;
  const has = (x, y, k) => C[x]?.[y]?.classList.contains(k),
    drop = (x, k) => {
      const y = C[x].findLastIndex(n => !n.classList.contains('r') && !n.classList.contains('y'));
      if (y >= 0) C[x][y].classList.add(k);
      return y;
    };
  const won = (x, y, k) =>
    [
      [1, 0],
      [0, 1],
      [1, 1],
      [1, -1],
    ]
      .map(([a, b]) => {
        const l = [[x, y]];
        for (const s of [1, -1])
          for (let i = 1; has(x + a * i * s, y + b * i * s, k); i++) l.push([x + a * i * s, y + b * i * s]);
        return l;
      })
      .find(l => l.length > 3);
  const test = (x, k) => {
    const y = drop(x, k);
    if (y < 0) return -1;
    const w = won(x, y, k);
    C[x][y].classList.remove(k);
    return w ? 1 : 0;
  };
  const play = (x, k) => {
    const y = drop(x, k);
    if (y < 0) return 0;
    const w = won(x, y, k);
    if (w) {
      over = 2;
      w.forEach(([a, b]) => C[a][b].classList.add('w'));
    }
    return 1;
  };
  qa(g, 'button').forEach(
    (b, x) =>
      (b.onclick = () => {
        if (over === 1) return;
        const free = [3, 2, 4, 1, 5, 0, 6].filter(i => test(i, 'y') >= 0);
        if (over || !free.length) {
          over = 0;
          C.flat().forEach(n => (n.className = ''));
          return;
        }
        if (!play(x, 'r') || over) return;
        over = 1;
        setTimeout(() => {
          over = 0;
          const f = free.filter(i => test(i, 'y') >= 0);
          const m =
            f.find(i => test(i, 'y') === 1) ??
            f.find(i => test(i, 'r') === 1) ??
            f[(Math.random() * Math.min(3, f.length)) | 0];
          if (m !== undefined) play(m, 'y');
        }, 420);
      }),
  );
}},
{...{"id":"fruit-catch","cat":"games","name":"Fruit Catch","ar":"التقط الفاكهة","how":"drag","css":"canvas {\n  cursor: none;\n}","html":"<canvas></canvas>"},js:el => {
  const c = q(el, 'canvas'),
    x = pen(c),
    A = tint(el, 'a'),
    I = tint(el, 'i'),
    Y = tint(el, 'b');
  let m = x.w / 2,
    n = 0,
    w = 0,
    F = [
      { x: 90, y: 60, k: 0 },
      { x: 210, y: 10, k: 1 },
    ],
    sq = 0;
  const mv = p => (m = p.x);
  hover(c, mv);
  drag(c, mv, null, mv);
  loop(el, dt => {
    x.clearRect(0, 0, x.w, x.h);
    if ((w -= dt) < 0) {
      w = 0.9;
      F.push({ x: rnd(30, x.w - 30), y: -16, k: (Math.random() * 2) | 0 });
    }
    sq *= 0.85;
    F = F.filter(f => {
      f.y += (90 + n) * dt;
      if (f.y > x.h - 52 && f.y < x.h - 28 && Math.abs(f.x - m) < 36) {
        n++;
        sq = 1;
        return 0;
      }
      x.fillStyle = f.k ? A : Y;
      x.beginPath();
      x.arc(f.x, f.y, 12, 0, 7);
      x.fill();
      x.strokeStyle = I;
      x.lineWidth = 3;
      x.beginPath();
      x.moveTo(f.x, f.y - 11);
      x.lineTo(f.x + 4, f.y - 19);
      x.stroke();
      return f.y < x.h + 20;
    });
    const y = x.h - 44 + sq * 6;
    x.fillStyle = I;
    x.beginPath();
    x.moveTo(m - 38, y);
    x.lineTo(m + 38, y);
    x.lineTo(m + 26, x.h - 12);
    x.lineTo(m - 26, x.h - 12);
    x.fill();
    x.font = '700 22px "Readex Pro Variable",system-ui';
    x.fillText(n, 16, 32);
  });
}},
{...{"id":"lights-out","cat":"games","name":"Lights Out","ar":"أطفئ الأنوار","how":"tap","css":".g {\n  display: grid;\n  grid-template-columns: repeat(4, 44px);\n  gap: 6px;\n}\nbutton {\n  height: 44px;\n  border-radius: 12px;\n  background: var(--i);\n  transition: 0.25s;\n}\n.on {\n  background: var(--b);\n  box-shadow: 0 0 18px var(--b);\n}\n.won button {\n  background: var(--a);\n}","html":"<div class=\"g\"></div>"},js:el => {
  const g = q(el, '.g');
  g.innerHTML = rep(16, i => `<button aria-label="Light ${i + 1}"></button>`);
  const B = qa(g, 'button');
  const hit = i =>
    [i, i - 4, i + 4, i % 4 ? i - 1 : -1, i % 4 < 3 ? i + 1 : -1].forEach(k => {
      const b = B[k];
      if (b) b.setAttribute('aria-pressed', b.classList.toggle('on'));
    });
  const mix = () => {
    g.classList.remove('won');
    [1, 6, 9, 12].forEach((i, n) => hit((i + ((n * Math.random() * 4) | 0)) % 16));
  };
  mix();
  B.forEach(
    (b, i) =>
      (b.onclick = () => {
        if (g.classList.contains('won')) return mix();
        hit(i);
        if (!q(g, '.on')) g.classList.add('won');
      }),
  );
}},
{...{"id":"maze-walk","cat":"games","name":"Maze Walk","ar":"المتاهة","how":"drag","css":".g {\n  position: relative;\n  width: 204px;\n  height: 204px;\n}\nsvg {\n  width: 100%;\n  height: 100%;\n}\n.p {\n  transition: 0.12s;\n}\n.g:focus-visible {\n  outline-offset: 6px;\n}","html":"<div class=\"g\" tabindex=\"0\" role=\"application\" aria-label=\"Maze, use the arrow keys or drag\">\n  <svg viewBox=\"-3 -3 206 206\">\n    <path class=\"m\" stroke-width=\"5\" />\n    <path class=\"e fb\" d=\"M165 165h30v30h-30z\" />\n    <circle class=\"p fa\" r=\"12\" />\n  </svg>\n</div>"},js:el => {
  const g = q(el, '.g'),
    p = q(el, '.p');
  let W, X, Y;
  const set = () => {
    W = Array.from({ length: 25 }, () => [1, 1, 1, 1]);
    const D = [
        [0, -1],
        [1, 0],
        [0, 1],
        [-1, 0],
      ],
      seen = new Set([0]),
      s = [0];
    while (s.length) {
      const c = s.at(-1),
        o = D.map(([a, b], k) => [(c % 5) + a, ((c / 5) | 0) + b, k]).filter(
          ([a, b]) => a >= 0 && b >= 0 && a < 5 && b < 5 && !seen.has(b * 5 + a),
        );
      if (!o.length) {
        s.pop();
        continue;
      }
      const [a, b, k] = o[(Math.random() * o.length) | 0],
        n = b * 5 + a;
      W[c][k] = 0;
      W[n][(k + 2) % 4] = 0;
      seen.add(n);
      s.push(n);
    }
    let d = '';
    W.forEach((w, i) => {
      const x = (i % 5) * 40,
        y = ((i / 5) | 0) * 40;
      if (w[0]) d += `M${x} ${y}h40`;
      if (w[3]) d += `M${x} ${y}v40`;
      if (w[1]) d += `M${x + 40} ${y}v40`;
      if (w[2]) d += `M${x} ${y + 40}h40`;
    });
    q(el, '.m').setAttribute('d', d);
    X = Y = 0;
    go();
  };
  const go = k => {
    if (k !== undefined && !W[Y * 5 + X][k]) {
      X += [0, 1, 0, -1][k];
      Y += [-1, 0, 1, 0][k];
    }
    p.style.transform = `translate(${X * 40 + 20}px,${Y * 40 + 20}px)`;
    if (X === 4 && Y === 4) setTimeout(set, 500);
  };
  set();
  g.onkeydown = e => {
    const k = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'].indexOf(e.key);
    if (k >= 0) {
      e.preventDefault();
      go(k);
    }
  };
  drag(g, e => {
    const a = ((e.x / 204) * 5) | 0,
      b = ((e.y / 204) * 5) | 0;
    if (a !== X && b === Y) go(a > X ? 1 : 3);
    else if (b !== Y && a === X) go(b > Y ? 2 : 0);
  });
}},
{...{"id":"memory-pairs","cat":"games","name":"Memory Pairs","ar":"لعبة الذاكرة","how":"tap","css":".g {\n  display: grid;\n  grid-template-columns: repeat(4, 58px);\n  gap: 8px;\n  perspective: 500px;\n}\nbutton {\n  height: 58px;\n  position: relative;\n  transform-style: preserve-3d;\n  transition: 0.4s;\n}\n.up {\n  transform: rotateY(180deg);\n}\ni {\n  position: absolute;\n  inset: 0;\n  border-radius: 14px;\n  backface-visibility: hidden;\n  background: var(--a);\n}\ni::after {\n  content: \"\";\n  position: absolute;\n  inset: 16px;\n  border-radius: 50%;\n  border: 5px solid var(--p);\n  opacity: 0.5;\n}\n.f {\n  background: var(--p);\n  transform: rotateY(180deg);\n  display: grid;\n  place-items: center;\n}\n.f::after {\n  display: none;\n}\n.f svg {\n  width: 34px;\n  height: 34px;\n}\n.ok .f {\n  background: var(--b);\n}","html":"<div class=\"g\"></div>"},js:el => {
  const P = [
    '<circle class="fa" cx="12" cy="12" r="10"/>',
    '<path class="fi" d="M12 2 23 21H1z"/>',
    '<path class="fa" d="M3 3h18v18H3z"/>',
    '<path class="fi" d="m12 1 3 7 8 1-6 5 2 8-7-4-7 4 2-8-6-5 8-1z"/>',
    '<path class="fa" d="M12 21S2 15 2 8a5 5 0 0 1 10-1 5 5 0 0 1 10 1c0 7-10 13-10 13z"/>',
    '<path class="fi" d="M9 2h6v7h7v6h-7v7H9v-7H2V9h7z"/>',
  ];
  const g = q(el, '.g'),
    deal = () => {
      const D = [...P.keys(), ...P.keys()].map(v => [Math.random(), v]).sort((a, b) => a[0] - b[0]);
      let open = [],
        left = 6;
      g.innerHTML = D.map(
        d =>
          `<button aria-label="Card"><i></i><i class="f"><svg viewBox="0 0 24 24">${P[d[1]]}</svg></i></button>`,
      ).join('');
      qa(g, 'button').forEach(
        (b, i) =>
          (b.onclick = () => {
            if (open.length > 1 || b.classList.contains('up')) return;
            b.classList.add('up');
            open.push([b, D[i][1]]);
            if (open.length < 2) return;
            const [x, y] = open,
              same = x[1] === y[1];
            setTimeout(
              () => {
                [x[0], y[0]].forEach(
                  n => n.classList.add(same ? 'ok' : 'x') || same || n.classList.remove('up'),
                );
                open = [];
                if (same && !--left) setTimeout(deal, 1300);
              },
              same ? 350 : 800,
            );
          }),
      );
    };
  deal();
}},
{...{"id":"mine-field","cat":"games","name":"Mine Field","ar":"حقل الألغام","how":"tap","css":".g {\n  display: grid;\n  grid-template-columns: repeat(7, 32px);\n  gap: 4px;\n}\nbutton {\n  height: 32px;\n  border-radius: 8px;\n  background: var(--a);\n  font-weight: 700;\n  font-size: 16px;\n}\n.o {\n  background: var(--p);\n}\n.x {\n  background: var(--i);\n  position: relative;\n}\n.x::after {\n  content: \"\";\n  position: absolute;\n  inset: 8px;\n  border-radius: 50%;\n  background: var(--b);\n}\n.won button:not(.o) {\n  background: var(--b);\n}","html":"<div class=\"g\"></div>"},js:el => {
  const g = q(el, '.g');
  let M, done;
  const near = i => {
    const r = [];
    for (let y = -1; y < 2; y++)
      for (let x = -1; x < 2; x++) {
        const X = (i % 7) + x,
          Y = ((i / 7) | 0) + y;
        if ((x || y) && X >= 0 && X < 7 && Y >= 0 && Y < 5) r.push(Y * 7 + X);
      }
    return r;
  };
  const set = () => {
    done = 0;
    M = null;
    g.className = 'g';
    g.innerHTML = rep(35, i => `<button aria-label="Tile ${i + 1}"></button>`);
    qa(g, 'button').forEach((b, i) => (b.onclick = () => dig(i)));
  };
  const dig = i => {
    if (done) return set();
    if (!M) {
      const ok = [i, ...near(i)];
      M = new Set();
      while (M.size < 6) {
        const k = (Math.random() * 35) | 0;
        if (!ok.includes(k)) M.add(k);
      }
    }
    if (M.has(i)) {
      done = 1;
      M.forEach(k => (g.children[k].className = 'x'));
      return;
    }
    const go = [i];
    while (go.length) {
      const k = go.pop(),
        b = g.children[k];
      if (b.className) continue;
      b.className = 'o';
      const c = near(k).filter(z => M.has(z)).length;
      if (c) b.textContent = c;
      else go.push(...near(k));
    }
    if (qa(g, '.o').length === 29) {
      done = 1;
      g.classList.add('won');
    }
  };
  set();
}},
{...{"id":"odd-one-out","cat":"games","name":"Odd One Out","ar":"أوجد المختلف","how":"tap","css":".g {\n  display: grid;\n  grid-template-columns: repeat(var(--n), 1fr);\n  gap: 6px;\n  width: 176px;\n}\nbutton {\n  aspect-ratio: 1;\n  border-radius: 24%;\n  background: var(--a);\n  transition: scale 0.1s;\n}\nbutton:active {\n  scale: 0.9;\n}\np {\n  position: absolute;\n  left: 16px;\n  top: 14px;\n  font-size: 22px;\n  font-weight: 700;\n}\n.bad {\n  animation: s 0.3s;\n}\n@keyframes s {\n  25% {\n    transform: translateX(-7px);\n  }\n  75% {\n    transform: translateX(7px);\n  }\n}","html":"<p></p>\n<div class=\"g\"></div>"},js:el => {
  const g = q(el, '.g');
  let l = 1;
  const set = () => {
    const n = Math.min(5, 1 + Math.ceil((l + 1) / 2)),
      k = (Math.random() * n * n) | 0;
    g.style.setProperty('--n', n);
    g.innerHTML = rep(n * n, i => `<button aria-label="Tile ${i + 1}"></button>`);
    g.children[k].style.background = `color-mix(in oklab,var(--a),var(--p) ${Math.max(9, 38 - l * 2.5)}%)`;
    q(el, 'p').textContent = l;
    [...g.children].forEach(
      (b, i) =>
        (b.onclick = () => {
          if (i === k) l++;
          else {
            l = Math.max(1, l - 1);
            g.classList.remove('bad');
            void g.offsetWidth;
            g.classList.add('bad');
          }
          set();
        }),
    );
  };
  set();
}},
{...{"id":"reaction-timer","cat":"games","name":"Reaction Timer","ar":"سرعة رد الفعل","how":"tap","css":"button {\n  position: absolute;\n  inset: 0;\n  width: 100%;\n  font-size: 26px;\n  font-weight: 700;\n  background: var(--b);\n  color: #1c1a22;\n  transition: background 0.1s;\n}\n.w {\n  background: var(--i);\n  color: var(--p);\n}\n.go {\n  background: var(--a);\n  color: var(--p);\n}\nsmall {\n  display: block;\n  font-size: 14px;\n  font-weight: 500;\n  margin-top: 6px;\n}","html":"<button aria-live=\"polite\">\n  Tap to start\n  <small>Then wait for the color</small>\n</button>"},js:el => {
  const b = q(el, 'button');
  let s = 0,
    t0,
    id;
  const say = (k, a, c) => {
    b.className = k;
    b.innerHTML = `${a}<small>${c}</small>`;
  };
  b.onclick = () => {
    if (s === 0) {
      s = 1;
      say('w', 'Wait…', 'Not yet');
      id = setTimeout(
        () => {
          s = 2;
          t0 = performance.now();
          say('go', 'Now!', 'Tap');
        },
        rnd(1200, 3200),
      );
    } else if (s === 1) {
      clearTimeout(id);
      s = 0;
      say('', 'Too early', 'Tap to try again');
    } else {
      s = 0;
      const m = Math.round(performance.now() - t0);
      say('', m + ' ms', m < 260 ? 'Fast! Tap to beat it' : 'Tap to try again');
    }
  };
}},
{...{"id":"ring-toss","cat":"games","name":"Ring Toss","ar":"رمي الحلقات","how":"tap","css":"canvas {\n  cursor: pointer;\n}","html":"<canvas></canvas>"},js:el => {
  const c = q(el, 'canvas'),
    x = pen(c),
    A = tint(el, 'a'),
    I = tint(el, 'i'),
    Y = tint(el, 'b'),
    g = x.h - 34,
    pegs = [-84, 0, 84].map(d => ({ x: x.w / 2 + d, n: 0 }));
  let r = null,
    m = x.w / 2,
    t2 = 0;
  hover(c, p => (m = p.x));
  c.onpointerdown = e => {
    if (!r) r = { x: at(c, e).x, y: 30, v: 0 };
  };
  const ring = (X, y, col) => {
    x.strokeStyle = col;
    x.lineWidth = 8;
    x.beginPath();
    x.ellipse(X, y, 25, 8, 0, 0, 7);
    x.stroke();
  };
  loop(
    el,
    (dt, t) => {
      x.clearRect(0, 0, x.w, x.h);
      x.fillStyle = I;
      x.beginPath();
      x.roundRect(x.w / 2 - 130, g, 260, 12, 6);
      x.fill();
      pegs.forEach(p => {
        x.fillStyle = I;
        x.beginPath();
        x.roundRect(p.x - 5, g - 74, 10, 78, 5);
        x.fill();
        for (let i = 0; i < p.n; i++) ring(p.x, g - 8 - i * 13, [A, Y][i % 2]);
      });
      if (r) {
        r.v += 500 * dt;
        const y = r.y;
        r.y += r.v * dt;
        const p = pegs.find(p => Math.abs(p.x - r.x) < 20);
        if (p) {
          if (r.y > g - 74) r.x += (p.x - r.x) * 0.3;
          if (r.y > g - 8 - p.n * 13) {
            p.n = p.n > 3 ? 0 : p.n + 1;
            r = null;
          }
        } else if (r.y > g - 6) {
          r.v *= -0.4;
          r.y = g - 6;
          r.x += r.x > x.w / 2 ? 3 : -3;
          if (Math.abs(r.v) < 30) r = null;
        }
      }
      if (r) ring(r.x, r.y, Y);
      else ring(m, 30 + Math.sin(t * 3) * 3, Y);
    },
    1,
  );
}},
{...{"id":"rock-paper-scissors","cat":"games","name":"Rock Paper Scissors","ar":"حجر ورقة مقص","how":"tap","css":".r {\n  display: flex;\n  justify-content: center;\n  align-items: center;\n  gap: 26px;\n  height: 104px;\n}\n.r svg {\n  width: 92px;\n  height: 92px;\n}\n.r svg:last-child {\n  scale: -1 1;\n}\n.sh svg {\n  animation: s 0.22s 4 alternate ease-in-out;\n}\n@keyframes s {\n  to {\n    translate: 0 -20px;\n  }\n}\n.b {\n  display: flex;\n  gap: 8px;\n  margin-top: 14px;\n}\n.b button {\n  padding: 0 14px;\n  height: 42px;\n  border-radius: 12px;\n  background: var(--p);\n  font-size: 14px;\n  font-weight: 600;\n}\np {\n  text-align: center;\n  height: 22px;\n  font-weight: 600;\n}\n.r b {\n  font-size: 18px;\n}","html":"<div>\n  <div class=\"r\">\n    <svg viewBox=\"0 0 64 64\"></svg>\n    <b>vs</b>\n    <svg viewBox=\"0 0 64 64\"></svg>\n  </div>\n  <p>Pick one</p>\n  <div class=\"b\">\n    <button>Rock</button>\n    <button>Paper</button>\n    <button>Scissors</button>\n  </div>\n</div>"},js:el => {
  const H = [
    '<rect class="fa" x="10" y="16" width="38" height="36" rx="14"/><path stroke="var(--p)" stroke-width="3" d="M34 24h12M34 33h13M34 42h12"/>',
    '<path class="fa" d="M8 20h30l20 2v6H42l19 3v6H42l16 3v6l-20-1-2 8H18L8 46z"/>',
    '<path class="fa" d="M8 22h24l26-10 3 7-22 11 24 6-2 8-27-4-2 12H16L8 44z"/>',
  ];
  const S = qa(el, 'svg'),
    r = q(el, '.r'),
    p = q(el, 'p');
  let busy;
  S.forEach(s => (s.innerHTML = H[0]));
  qa(el, 'button').forEach(
    (b, i) =>
      (b.onclick = () => {
        if (busy) return;
        busy = 1;
        S.forEach(s => (s.innerHTML = H[0]));
        r.classList.add('sh');
        p.textContent = '…';
        setTimeout(() => {
          busy = 0;
          const k = (Math.random() * 3) | 0;
          r.classList.remove('sh');
          S[0].innerHTML = H[i];
          S[1].innerHTML = H[k];
          p.textContent = ['Draw', 'You win', 'You lose'][(i - k + 3) % 3];
        }, 880);
      }),
  );
}},
{...{"id":"shell-game","cat":"games","name":"Shell Game","ar":"لعبة الأكواب","how":"tap","css":"button {\n  position: absolute;\n  top: 58px;\n  width: 76px;\n  height: 86px;\n  left: calc(34px + var(--p2) * 88px);\n  transition:\n    left 0.32s ease-in-out,\n    translate 0.25s;\n}\nbutton svg {\n  width: 76px;\n  height: 86px;\n}\n.up {\n  translate: 0 -46px;\n}\ni {\n  position: absolute;\n  top: 122px;\n  width: 26px;\n  height: 26px;\n  border-radius: 50%;\n  background: var(--b);\n  left: calc(59px + var(--p2) * 88px);\n  transition: opacity 0.1s;\n  opacity: 0;\n}\n.see {\n  opacity: 1;\n}\np {\n  position: absolute;\n  bottom: 18px;\n  left: 0;\n  right: 0;\n  text-align: center;\n  font-weight: 600;\n}","html":"<div class=\"scene\">\n  <i></i>\n  <p>Tap a cup to shuffle</p>\n</div>"},js:el => {
  const s = q(el, '.scene');
  s.insertAdjacentHTML(
    'beforeend',
    rep(
      3,
      i =>
        `<button aria-label="Cup ${i + 1}"><svg viewBox="0 0 76 86"><path class="fa" d="M16 4h44l14 78H2z"/><path stroke="var(--p)" stroke-width="5" d="M7 66h62"/></svg></button>`,
    ),
  );
  const B = qa(s, 'button'),
    i = q(s, 'i'),
    P = [0, 1, 2],
    p = q(s, 'p');
  let k = 1,
    st = 0;
  const put = () => B.forEach((b, n) => b.style.setProperty('--p2', P[n])),
    ball = on => {
      i.style.setProperty('--p2', P[k]);
      i.classList.toggle('see', on);
    };
  put();
  ball(1);
  B[k].classList.add('up');
  B.forEach(
    (b, n) =>
      (b.onclick = () => {
        if (st === 1) return;
        if (st === 2) {
          b.classList.add('up');
          B[k].classList.add('up');
          ball(1);
          p.textContent = n === k ? 'Found it! Tap to play again' : 'Not there. Tap to try again';
          st = 0;
          return;
        }
        st = 1;
        p.textContent = 'Watch…';
        B.forEach(x => x.classList.remove('up'));
        setTimeout(() => ball(0), 240);
        let c = 0;
        const go = () => {
          if (c++ > 6) {
            st = 2;
            p.textContent = 'Where is it?';
            return;
          }
          const a = (Math.random() * 3) | 0,
            z = (a + 1 + ((Math.random() * 2) | 0)) % 3;
          [P[a], P[z]] = [P[z], P[a]];
          put();
          setTimeout(go, 350);
        };
        setTimeout(go, 420);
      }),
  );
}},
{...{"id":"table-pong","cat":"games","name":"Table Pong","ar":"بونغ","how":"drag","css":"canvas {\n  cursor: ns-resize;\n}","html":"<canvas></canvas>"},js:el => {
  const c = q(el, 'canvas'),
    x = pen(c),
    A = tint(el, 'a'),
    I = tint(el, 'i'),
    Y = tint(el, 'b'),
    W = x.w,
    H = x.h;
  let m = H / 2,
    o = H / 2,
    b = { x: W / 2, y: H / 2, vx: -150, vy: 60 },
    s = [0, 0];
  const mv = p => (m = clamp(p.y, 28, H - 28));
  hover(c, mv);
  drag(c, mv);
  loop(el, dt => {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.y < 8 || b.y > H - 8) {
      b.vy *= -1;
      b.y = clamp(b.y, 8, H - 8);
    }
    o += clamp(b.y - o, -95 * dt, 95 * dt);
    if (b.vx < 0 && b.x < 32 && b.x > 16 && Math.abs(b.y - m) < 34) {
      b.vx = Math.min(300, -b.vx * 1.05);
      b.vy = (b.y - m) * 6;
    }
    if (b.vx > 0 && b.x > W - 32 && b.x < W - 16 && Math.abs(b.y - o) < 34) {
      b.vx *= -1;
      b.vy = (b.y - o) * 6;
    }
    if (b.x < -10 || b.x > W + 10) {
      s[b.x < 0 ? 1 : 0]++;
      b = { x: W / 2, y: H / 2, vx: b.x < 0 ? 150 : -150, vy: rnd(-80, 80) };
    }
    x.clearRect(0, 0, W, H);
    x.setLineDash([2, 14]);
    x.strokeStyle = I;
    x.lineWidth = 5;
    x.beginPath();
    x.moveTo(W / 2, 8);
    x.lineTo(W / 2, H);
    x.stroke();
    x.setLineDash([]);
    x.font = '700 34px "Readex Pro Variable",system-ui';
    x.fillStyle = I;
    x.textAlign = 'center';
    x.fillText(s[0], W / 2 - 40, 44);
    x.fillText(s[1], W / 2 + 40, 44);
    for (const [X, y, k] of [
      [18, m, A],
      [W - 28, o, Y],
    ]) {
      x.fillStyle = k;
      x.beginPath();
      x.roundRect(X, y - 28, 10, 56, 5);
      x.fill();
    }
    x.fillStyle = I;
    x.beginPath();
    x.arc(b.x, b.y, 8, 0, 7);
    x.fill();
  });
}},
{...{"id":"tic-tac-toe","cat":"games","name":"Tic Tac Toe","ar":"إكس أو","how":"tap","css":".g {\n  display: grid;\n  grid-template-columns: repeat(3, 56px);\n  gap: 5px;\n}\nbutton {\n  width: 56px;\n  height: 56px;\n  border-radius: 12px;\n  background: var(--p);\n  font-size: 36px;\n  font-weight: 700;\n  line-height: 1;\n}\nbutton b {\n  animation: p 0.3s;\n}\n.o {\n  color: var(--a);\n}\n.w {\n  background: var(--b);\n}\n@keyframes p {\n  from {\n    transform: scale(0) rotate(-90deg);\n  }\n}","html":"<div class=\"g\"></div>"},js:el => {
  const g = q(el, '.g'),
    L = [
      [0, 1, 2],
      [3, 4, 5],
      [6, 7, 8],
      [0, 3, 6],
      [1, 4, 7],
      [2, 5, 8],
      [0, 4, 8],
      [2, 4, 6],
    ];
  g.innerHTML = rep(9, i => `<button aria-label="Square ${i + 1}"></button>`);
  const B = qa(g, 'button');
  let S = Array(9).fill(''),
    over = 0;
  const win = m => L.find(l => l.every(i => S[i] === m));
  const put = (i, m) => {
    S[i] = m;
    B[i].innerHTML = `<b class="${m === 'O' ? 'o' : ''}">${m}</b>`;
    const w = win(m);
    if (w) w.forEach(k => B[k].classList.add('w'));
    over = w || S.every(Boolean);
  };
  B.forEach(
    (b, i) =>
      (b.onclick = () => {
        if (over) {
          S = Array(9).fill('');
          over = 0;
          B.forEach(x => {
            x.innerHTML = '';
            x.className = '';
          });
          return;
        }
        if (S[i]) return;
        put(i, 'X');
        if (over) return;
        const free = S.flatMap((x, k) => (x ? [] : [k])),
          try1 = m =>
            free.find(k => {
              S[k] = m;
              const w = win(m);
              S[k] = '';
              return w;
            });
        const k = try1('O') ?? try1('X') ?? (S[4] ? free[(Math.random() * free.length) | 0] : 4);
        over = 1;
        setTimeout(() => {
          over = 0;
          put(k, 'O');
        }, 320);
      }),
  );
}},
{...{"id":"tower-stack-puzzle","cat":"games","name":"Tower of Hanoi","ar":"برج هانوي","how":"tap","css":".r {\n  display: flex;\n  gap: 4px;\n}\nbutton {\n  width: 98px;\n  height: 150px;\n  position: relative;\n  border-radius: 14px;\n}\nbutton::before {\n  content: \"\";\n  position: absolute;\n  left: 46px;\n  top: 30px;\n  bottom: 10px;\n  width: 6px;\n  border-radius: 3px;\n  background: var(--i);\n}\nbutton::after {\n  content: \"\";\n  position: absolute;\n  left: 4px;\n  right: 4px;\n  bottom: 4px;\n  height: 10px;\n  border-radius: 5px;\n  background: var(--i);\n}\ni {\n  position: absolute;\n  left: 50%;\n  translate: -50%;\n  height: 24px;\n  border-radius: 12px;\n  background: var(--a);\n  width: calc(30px + var(--n) * 19px);\n  bottom: calc(14px + var(--y) * 25px);\n  z-index: 1;\n  transition: 0.2s;\n}\ni:nth-of-type(2n) {\n  filter: none;\n}\n.n2 {\n  background: var(--b);\n}\n.up {\n  transform: translateY(-22px);\n}\np {\n  text-align: center;\n  font-weight: 600;\n  margin-bottom: 4px;\n}","html":"<div>\n  <p>0 moves</p>\n  <div class=\"r\">\n    <button aria-label=\"Left peg\"></button>\n    <button aria-label=\"Middle peg\"></button>\n    <button aria-label=\"Right peg\"></button>\n  </div>\n</div>"},js:el => {
  const B = qa(el, 'button');
  let S = [[3, 2, 1], [], []],
    h = -1,
    n = 0;
  const draw = () => {
    B.forEach(
      (b, i) =>
        (b.innerHTML = S[i]
          .map(
            (d, y) =>
              `<i class="${d === 2 ? 'n2' : ''} ${h === i && y === S[i].length - 1 ? 'up' : ''}" style="--n:${d};--y:${y}"></i>`,
          )
          .join('')),
    );
    q(el, 'p').textContent = S[2].length === 3 ? `Solved in ${n}` : n + ' moves';
  };
  B.forEach(
    (b, i) =>
      (b.onclick = () => {
        if (S[2].length === 3) {
          S = [[3, 2, 1], [], []];
          n = 0;
          h = -1;
        } else if (h < 0) h = S[i].length ? i : -1;
        else {
          const d = S[h].at(-1);
          if (h !== i && (S[i].at(-1) ?? 9) > d) {
            S[i].push(S[h].pop());
            n++;
          }
          h = -1;
        }
        draw();
      }),
  );
  draw();
}},
{...{"id":"tug-of-war","cat":"games","name":"Tug of War","ar":"شد الحبل","how":"tap","css":".r {\n  position: absolute;\n  left: -60px;\n  width: 440px;\n  height: 80px;\n  top: 42px;\n  transform: translateX(var(--x));\n  transition: 0.12s;\n}\nbutton {\n  position: absolute;\n  bottom: 20px;\n  left: 50%;\n  translate: -50%;\n}\n.m {\n  position: absolute;\n  left: 159px;\n  top: 30px;\n  height: 92px;\n  border-left: 3px dashed var(--i);\n}","html":"<div class=\"scene\">\n  <i class=\"m\"></i>\n  <svg class=\"r\" viewBox=\"0 0 440 80\">\n    <path stroke-width=\"6\" stroke=\"var(--b)\" d=\"M60 42h320\" />\n    <path class=\"fa\" d=\"M220 42l-12 24h24z\" />\n    <g class=\"fa\">\n      <circle cx=\"106\" cy=\"16\" r=\"12\" />\n      <path d=\"m92 30 22 2 4 22 16 24h-16L100 58 80 78H66l22-28z\" />\n    </g>\n    <path stroke=\"var(--a)\" stroke-width=\"7\" d=\"m106 36 24 6\" />\n    <g class=\"fi\">\n      <circle cx=\"334\" cy=\"16\" r=\"12\" />\n      <path d=\"m348 30-22 2-4 22-16 24h16l18-20 20 20h14l-22-28z\" />\n    </g>\n    <path stroke-width=\"7\" d=\"m334 36-24 6\" />\n  </svg>\n  <button class=\"btn\">Pull!</button>\n</div>"},js:el => {
  let v = 0,
    over = 0;
  const b = q(el, 'button'),
    set = () => el.style.setProperty('--x', v + 'px');
  set();
  b.onclick = () => {
    if (over) {
      over = v = 0;
      b.textContent = 'Pull!';
      return set();
    }
    v -= 11;
    set();
  };
  loop(
    el,
    dt => {
      if (over || (!v && !over && b.textContent !== 'Pull!')) return;
      if (v !== 0) v += 26 * dt * (v < 0 ? 1 : 1);
      if (v < -78) {
        over = 1;
        b.textContent = 'You win. Again?';
      }
      if (v > 0) v = 0;
      set();
    },
    1,
  );
}},
{...{"id":"whack-a-mole","cat":"games","name":"Whack a Mole","ar":"اضرب الخلد","how":"tap","css":".g {\n  display: grid;\n  grid-template-columns: repeat(3, 84px);\n  gap: 6px 10px;\n}\nbutton {\n  height: 78px;\n  overflow: hidden;\n  position: relative;\n  border-radius: 0 0 42px 42px/0 0 18px 18px;\n}\nbutton::before {\n  content: \"\";\n  position: absolute;\n  inset: 52px 0 0;\n  border-radius: 50%;\n  background: var(--i);\n}\nsvg {\n  position: absolute;\n  left: 12px;\n  top: 8px;\n  width: 60px;\n  height: 64px;\n  transform: translateY(70px);\n  transition: 0.18s;\n}\n.up svg {\n  transform: none;\n}\n.hit svg {\n  transform: translateY(20px) scale(1.2, 0.6);\n}\nbutton::after {\n  content: \"\";\n  position: absolute;\n  inset: 66px -6px -8px;\n  background: var(--g);\n}\np {\n  position: absolute;\n  right: 16px;\n  top: 10px;\n  font-size: 22px;\n  font-weight: 700;\n}","html":"<div class=\"g\"></div>\n<p>0</p>"},js:el => {
  const g = q(el, '.g');
  g.innerHTML = rep(
    6,
    i =>
      `<button aria-label="Hole ${i + 1}"><svg viewBox="0 0 60 64"><path class="fa" d="M4 70V32a26 28 0 0 1 52 0v38z"/><circle class="fi" cx="21" cy="28" r="4"/><circle class="fi" cx="39" cy="28" r="4"/><ellipse class="fb" cx="30" cy="38" rx="7" ry="5"/></svg></button>`,
  );
  const B = qa(g, 'button');
  let n = 0,
    w = 0,
    k = 1;
  B.forEach(
    b =>
      (b.onclick = () => {
        if (!b.classList.contains('up') || b.classList.contains('hit')) return;
        b.classList.add('hit');
        q(el, 'p').textContent = ++n;
        w = 0.25;
      }),
  );
  B[1].classList.add('up');
  loop(
    el,
    dt => {
      w += dt * -1;
      if (w > 0) return;
      B[k].classList.remove('up', 'hit');
      k = (k + 1 + ((Math.random() * 5) | 0)) % 6;
      B[k].classList.add('up');
      w = 1.1;
    },
    1,
  );
}},
{...{"id":"word-guess","cat":"games","name":"Word Guess","ar":"خمّن الكلمة","how":"tap","css":".w {\n  display: flex;\n  gap: 6px;\n  justify-content: center;\n  margin-bottom: 12px;\n}\n.w b {\n  width: 36px;\n  height: 40px;\n  border-radius: 10px;\n  background: var(--p);\n  display: grid;\n  place-items: center;\n  font-size: 24px;\n  font-weight: 700;\n}\n.w .in {\n  background: var(--b);\n  color: #1c1a22;\n}\n.k {\n  display: flex;\n  flex-wrap: wrap;\n  gap: 5px;\n  width: 296px;\n  justify-content: center;\n}\nbutton {\n  width: 28px;\n  height: 30px;\n  border-radius: 8px;\n  background: var(--i);\n  color: var(--p);\n  font-weight: 600;\n}\nbutton:disabled {\n  opacity: 0.2;\n  cursor: default;\n}\np {\n  text-align: center;\n  margin-bottom: 8px;\n  letter-spacing: 6px;\n  color: var(--a);\n  font-size: 18px;\n}","html":"<div>\n  <p></p>\n  <div class=\"w\"></div>\n  <div class=\"k\"></div>\n</div>"},js:el => {
  const W = ['CAMEL', 'MAPLE', 'PIANO', 'OCEAN', 'LEMON', 'TIGER'];
  let n = 0;
  const set = () => {
    const w = W[n++ % W.length],
      G = new Set();
    let life = 6;
    const k = q(el, '.k'),
      draw = () => {
        q(el, '.w').innerHTML = [...w]
          .map(c => (G.has(c) || !life ? `<b class="${G.has(c) ? 'in' : ''}">${c}</b>` : '<b></b>'))
          .join('');
        q(el, 'p').textContent = '●'.repeat(life) + '○'.repeat(6 - life);
      };
    k.innerHTML = rep(26, i => `<button>${String.fromCharCode(65 + i)}</button>`);
    qa(k, 'button').forEach(
      b =>
        (b.onclick = () => {
          b.disabled = true;
          w.includes(b.textContent) ? G.add(b.textContent) : life--;
          draw();
          if (!life || [...w].every(c => G.has(c))) {
            qa(k, 'button').forEach(x => (x.disabled = true));
            setTimeout(set, 1500);
          }
        }),
    );
    draw();
  };
  set();
}},
{...{"id":"battery-charge","cat":"icons","name":"Battery Charge","ar":"شحن البطارية","how":"tap","css":"svg {\n  stroke-width: 4;\n}\nsvg * {\n  transition: 0.35s cubic-bezier(0.4, 0, 0.2, 1.2);\n}\nbutton {\n  border-radius: 28px;\n  padding: 10px;\n}\n.f {\n  fill: var(--a);\n  stroke: none;\n  transform: scaleX(0.18);\n  transform-origin: 9px 24px;\n}\n.z {\n  fill: var(--i);\n  stroke: var(--g);\n  stroke-width: 2.5;\n  transform: scale(0);\n  transform-origin: 23px 24px;\n}\n.on .f {\n  transform: none;\n  transition-duration: 1.6s;\n}\n.on .z {\n  transform: none;\n}","html":"<button aria-pressed=\"false\" aria-label=\"Battery Charge\"><svg viewBox=\"0 0 48 48\" width=\"124\"><rect x=\"4\" y=\"13\" width=\"35\" height=\"22\" rx=\"6\"/><path d=\"M44 21v6\"/><rect class=\"f\" x=\"9\" y=\"18\" width=\"25\" height=\"12\" rx=\"2\"/><path class=\"z\" d=\"m23 14-6 11h7l-2 9 7-12h-7Z\"/></svg></button>"},js:el => {
  flip(q(el, 'button'));
}},
{...{"id":"bookmark-drop","cat":"icons","name":"Bookmark Drop","ar":"إشارة مرجعية","how":"tap","css":"svg {\n  stroke-width: 4;\n}\nsvg * {\n  transition: 0.35s cubic-bezier(0.4, 0, 0.2, 1.2);\n}\nbutton {\n  border-radius: 28px;\n  padding: 10px;\n}\n.f {\n  fill: var(--a);\n  stroke: none;\n  transform-origin: 24px 6px;\n  transform: scaleY(0);\n}\n.on .f {\n  transform: none;\n}\n.on path + path {\n  stroke: var(--a);\n}\n.on svg {\n  animation: d 0.4s;\n}\n@keyframes d {\n  50% {\n    transform: translateY(7px);\n  }\n}","html":"<button aria-pressed=\"false\" aria-label=\"Bookmark Drop\"><svg viewBox=\"0 0 48 48\" width=\"124\"><path class=\"f\" d=\"M13 6h22v36L24 33 13 42Z\"/><path d=\"M13 6h22v36L24 33 13 42Z\"/></svg></button>"},js:el => {
  flip(q(el, 'button'));
}},
{...{"id":"camera-shutter","cat":"icons","name":"Camera Shutter","ar":"غالق الكاميرا","how":"tap","css":"svg {\n  stroke-width: 4;\n}\nsvg * {\n  transition: 0.35s cubic-bezier(0.4, 0, 0.2, 1.2);\n}\nbutton {\n  border-radius: 28px;\n  padding: 10px;\n}\n.l {\n  fill: var(--a);\n  transform-origin: 24px 26px;\n}\n.x {\n  fill: #fff;\n  stroke: none;\n  opacity: 0;\n  pointer-events: none;\n}\n.go .x {\n  animation: x 0.5s;\n}\n.go .l {\n  animation: l 0.4s;\n}\n@keyframes x {\n  10% {\n    opacity: 1;\n  }\n}\n@keyframes l {\n  40% {\n    transform: scale(0.25);\n  }\n}","html":"<button aria-pressed=\"false\" aria-label=\"Camera Shutter\"><svg viewBox=\"0 0 48 48\" width=\"124\"><path d=\"M6 15h9l3-5h12l3 5h9v24H6Z\"/><circle class=\"l\" cx=\"24\" cy=\"26\" r=\"8\"/><rect class=\"x\" x=\"-10\" y=\"-10\" width=\"70\" height=\"70\"/></svg></button>"},js:el => {
  const b = q(el, 'button');
  b.onclick = () => {
    b.classList.remove('go');
    b.offsetWidth;
    b.classList.add('go');
  };
}},
{...{"id":"chevron-accordion","cat":"icons","name":"Chevron Accordion","ar":"سهم مزدوج","how":"tap","css":"svg {\n  stroke-width: 4;\n}\nsvg * {\n  transition: 0.35s cubic-bezier(0.4, 0, 0.2, 1.2);\n}\nbutton {\n  border-radius: 28px;\n  padding: 10px;\n}\npath {\n  stroke-width: 6;\n}\n.on .a {\n  d: path(\"M12 30 24 18 36 30\");\n  stroke: var(--a);\n}","html":"<button aria-pressed=\"false\" aria-label=\"Chevron Accordion\"><svg viewBox=\"0 0 48 48\" width=\"124\"><path class=\"a\" d=\"M12 20 24 32 36 20\"/></svg></button>"},js:el => {
  flip(q(el, 'button'));
}},
{...{"id":"cloud-sync","cat":"icons","name":"Cloud Sync","ar":"مزامنة السحابة","how":"tap","css":"svg {\n  stroke-width: 4;\n}\nsvg * {\n  transition: 0.35s cubic-bezier(0.4, 0, 0.2, 1.2);\n}\nbutton {\n  border-radius: 28px;\n  padding: 10px;\n}\n.u {\n  stroke: var(--a);\n}\n.k {\n  stroke: var(--p);\n  stroke-dasharray: 1 2;\n  stroke-dashoffset: 1.1;\n  opacity: 0;\n}\n.on .u {\n  transform: translateY(-14px);\n  opacity: 0;\n}\n.on path:first-child {\n  fill: var(--a);\n  stroke: var(--a);\n}\n.on .k {\n  stroke-dashoffset: 0;\n  opacity: 1;\n  transition-delay: 0.2s;\n}","html":"<button aria-pressed=\"false\" aria-label=\"Cloud Sync\"><svg viewBox=\"0 0 48 48\" width=\"124\"><path d=\"M14 37a9 9 0 0 1-1-18 12 12 0 0 1 23 2 8 8 0 0 1-1 16Z\"/><path class=\"u\" d=\"M24 34V24m-5 5 5-5 5 5\"/><path class=\"k\" d=\"m18 28 4 4 8-9\" pathLength=\"1\"/></svg></button>"},js:el => {
  flip(q(el, 'button'));
}},
{...{"id":"expand-arrows","cat":"icons","name":"Expand Arrows","ar":"تكبير الشاشة","how":"tap","css":"svg {\n  stroke-width: 4;\n}\nsvg * {\n  transition: 0.35s cubic-bezier(0.4, 0, 0.2, 1.2);\n}\nbutton {\n  border-radius: 28px;\n  padding: 10px;\n}\npath {\n  stroke-width: 5;\n}\n.a {\n  transform-origin: 34px 14px;\n}\n.b {\n  transform-origin: 14px 34px;\n}\n.on .a,\n.on .b {\n  transform: rotate(180deg);\n  stroke: var(--a);\n}","html":"<button aria-pressed=\"false\" aria-label=\"Expand Arrows\"><svg viewBox=\"0 0 48 48\" width=\"124\"><g class=\"a\"><path d=\"M28 20 40 8M30 8h10v10\"/></g><g class=\"b\"><path d=\"M20 28 8 40M8 30v10h10\"/></g></svg></button>"},js:el => {
  flip(q(el, 'button'));
}},
{...{"id":"filter-sliders","cat":"icons","name":"Filter Sliders","ar":"أدوات التصفية","how":"tap","css":"svg {\n  stroke-width: 4;\n}\nsvg * {\n  transition: 0.35s cubic-bezier(0.4, 0, 0.2, 1.2);\n}\nbutton {\n  border-radius: 28px;\n  padding: 10px;\n}\ncircle {\n  fill: var(--a);\n  stroke: var(--g);\n  stroke-width: 3;\n}\n.on .x {\n  transform: translateX(16px);\n}\n.on .y {\n  transform: translateX(-14px);\n}\n.on .z {\n  transform: translateX(12px);\n}","html":"<button aria-pressed=\"false\" aria-label=\"Filter sliders\"><svg viewBox=\"0 0 48 48\" width=\"124\"><path class=\"a\" d=\"M8 12H40\"/><path class=\"b\" d=\"M8 24H40\"/><path class=\"c\" d=\"M8 36H40\"/><circle class=\"x\" cx=\"16\" cy=\"12\" r=\"5\"/><circle class=\"y\" cx=\"32\" cy=\"24\" r=\"5\"/><circle class=\"z\" cx=\"20\" cy=\"36\" r=\"5\"/></svg></button>"},js:el => {
  flip(q(el, 'button'));
}},
{...{"id":"grid-to-list","cat":"icons","name":"Grid to List","ar":"شبكة إلى قائمة","how":"tap","css":"svg {\n  stroke-width: 4;\n}\nsvg * {\n  transition: 0.35s cubic-bezier(0.4, 0, 0.2, 1.2);\n}\nbutton {\n  border-radius: 28px;\n  padding: 10px;\n}\nrect {\n  stroke: none;\n  fill: var(--i);\n}\n.a,\n.d {\n  fill: var(--a);\n}\n.on rect {\n  height: 6px;\n  rx: 3px;\n}\n.on .a {\n  width: 32px;\n}\n.on .b {\n  x: 8px;\n  y: 17.5px;\n  width: 32px;\n}\n.on .c {\n  y: 26px;\n  width: 32px;\n}\n.on .d {\n  x: 8px;\n  y: 35px;\n  width: 32px;\n}\n.on .a {\n  y: 8px;\n}","html":"<button aria-pressed=\"false\" aria-label=\"Grid to List\"><svg viewBox=\"0 0 48 48\" width=\"124\"><rect class=\"a\" x=\"8\" y=\"8\" width=\"14\" height=\"14\" rx=\"4\"/><rect class=\"b\" x=\"26\" y=\"8\" width=\"14\" height=\"14\" rx=\"4\"/><rect class=\"c\" x=\"8\" y=\"26\" width=\"14\" height=\"14\" rx=\"4\"/><rect class=\"d\" x=\"26\" y=\"26\" width=\"14\" height=\"14\" rx=\"4\"/></svg></button>"},js:el => {
  flip(q(el, 'button'));
}},
{...{"id":"layers-spread","cat":"icons","name":"Layers Spread","ar":"تباعد الطبقات","how":"tap","css":"svg {\n  stroke-width: 4;\n}\nsvg * {\n  transition: 0.35s cubic-bezier(0.4, 0, 0.2, 1.2);\n}\nbutton {\n  border-radius: 28px;\n  padding: 10px;\n}\n.a {\n  fill: var(--a);\n}\n.b {\n  fill: var(--b);\n}\n.c {\n  fill: var(--p);\n}\n.on .a {\n  transform: translateY(-10px);\n}\n.on .c {\n  transform: translateY(10px);\n}","html":"<button aria-pressed=\"false\" aria-label=\"Layers Spread\"><svg viewBox=\"0 0 48 48\" width=\"124\"><path class=\"c\" d=\"m8 24 16 8 16-8-16-8Z\"/><path class=\"b\" d=\"m8 24 16 8 16-8-16-8Z\"/><path class=\"a\" d=\"m8 24 16 8 16-8-16-8Z\"/></svg></button>"},js:el => {
  flip(q(el, 'button'));
}},
{...{"id":"lock-open","cat":"icons","name":"Lock Open","ar":"قفل مفتوح","how":"tap","css":"svg {\n  stroke-width: 4;\n}\nsvg * {\n  transition: 0.35s cubic-bezier(0.4, 0, 0.2, 1.2);\n}\nbutton {\n  border-radius: 28px;\n  padding: 10px;\n}\nrect {\n  fill: var(--i);\n}\ncircle {\n  fill: var(--p);\n  stroke: none;\n}\n.h {\n  transform-origin: 33px 22px;\n}\n.on .h {\n  transform: rotateY(180deg);\n}\n.on rect {\n  fill: var(--a);\n  stroke: var(--a);\n}","html":"<button aria-pressed=\"false\" aria-label=\"Lock\"><svg viewBox=\"0 0 48 48\" width=\"124\"><path class=\"h\" d=\"M15 22v-7a9 9 0 0 1 18 0v7\"/><rect x=\"9\" y=\"21\" width=\"30\" height=\"21\" rx=\"5\"/><circle cx=\"24\" cy=\"31\" r=\"3\"/></svg></button>"},js:el => {
  flip(q(el, 'button'));
}},
{...{"id":"mail-open","cat":"icons","name":"Mail Open","ar":"فتح البريد","how":"tap","css":"svg {\n  stroke-width: 4;\n}\nsvg * {\n  transition: 0.35s cubic-bezier(0.4, 0, 0.2, 1.2);\n}\nbutton {\n  border-radius: 28px;\n  padding: 10px;\n}\n.b {\n  fill: var(--p);\n}\n.l {\n  fill: var(--a);\n  stroke: none;\n}\n.n {\n  fill: var(--p);\n}\n.on .l {\n  transform: translateY(-13px);\n}\n.f {\n  fill: var(--p);\n}\n.on .f {\n  fill: none;\n  d: path(\"M6 16 24 4 42 16\");\n}","html":"<button aria-pressed=\"false\" aria-label=\"Mail Open\"><svg viewBox=\"0 0 48 48\" width=\"124\"><path class=\"b\" d=\"M6 16h36v24H6Z\"/><path class=\"l\" d=\"M12 20h24v14H12Z\"/><path class=\"n\" d=\"M6 40 20 28h8l14 12\"/><path class=\"f\" d=\"M6 16 24 30 42 16\"/></svg></button>"},js:el => {
  flip(q(el, 'button'));
}},
{...{"id":"microphone-live","cat":"icons","name":"Microphone Live","ar":"ميكروفون مباشر","how":"tap","css":"svg {\n  stroke-width: 4;\n}\nsvg * {\n  transition: 0.35s cubic-bezier(0.4, 0, 0.2, 1.2);\n}\nbutton {\n  border-radius: 28px;\n  padding: 10px;\n}\n.w {\n  stroke: var(--a);\n  opacity: 0;\n}\n.on .m {\n  fill: var(--a);\n  stroke: var(--a);\n  animation: m 0.5s infinite alternate;\n}\n.on .w {\n  animation: w 0.5s infinite alternate;\n  opacity: 1;\n}\n.m {\n  transform-origin: 24px 30px;\n}\n.w {\n  transform-origin: 24px 22px;\n}\n@keyframes m {\n  to {\n    transform: scaleY(1.08);\n  }\n}\n@keyframes w {\n  from {\n    transform: scaleY(0.3);\n  }\n  to {\n    transform: scaleY(1.6);\n  }\n}","html":"<button aria-pressed=\"false\" aria-label=\"Microphone Live\"><svg viewBox=\"0 0 48 48\" width=\"124\"><path class=\"m\" d=\"M24 30a7 7 0 0 0 7-7V12a7 7 0 0 0-14 0v11a7 7 0 0 0 7 7Z\"/><path d=\"M11 23a13 13 0 0 0 26 0M24 36v7\"/><path class=\"w\" d=\"M5 17v10M43 17v10\"/></svg></button>"},js:el => {
  flip(q(el, 'button'));
}},
{...{"id":"pin-drop","cat":"icons","name":"Pin Drop","ar":"دبوس الموقع","how":"tap","css":"svg {\n  stroke-width: 4;\n}\nsvg * {\n  transition: 0.35s cubic-bezier(0.4, 0, 0.2, 1.2);\n}\nbutton {\n  border-radius: 28px;\n  padding: 10px;\n}\n.s {\n  fill: var(--l);\n  stroke: none;\n  transform-origin: 24px 42px;\n}\n.p path {\n  fill: var(--a);\n  stroke: var(--a);\n}\n.p circle {\n  fill: var(--p);\n  stroke: none;\n}\n.p {\n  transform-origin: 24px 40px;\n}\n.on .p {\n  animation: d 0.75s;\n}\n.on .s {\n  animation: s 0.75s;\n}\nbutton:not(.on) .p {\n  animation: e 0.75s;\n}\n@keyframes d {\n  0% {\n    transform: translateY(-44px);\n  }\n  45% {\n    transform: scale(1.2, 0.75);\n  }\n  65% {\n    transform: translateY(-7px);\n  }\n  85% {\n    transform: scale(1.06, 0.95);\n  }\n}\n@keyframes e {\n  0% {\n    transform: translateY(-44px);\n  }\n  45% {\n    transform: scale(1.2, 0.75);\n  }\n  65% {\n    transform: translateY(-7px);\n  }\n}\n@keyframes s {\n  0% {\n    transform: scale(0.3);\n  }\n}","html":"<button aria-pressed=\"false\" aria-label=\"Pin Drop\"><svg viewBox=\"0 0 48 48\" width=\"124\"><ellipse class=\"s\" cx=\"24\" cy=\"42\" rx=\"9\" ry=\"3\"/><g class=\"p\"><path d=\"M24 40S38 28 38 18a14 14 0 0 0-28 0c0 10 14 22 14 22Z\"/><circle cx=\"24\" cy=\"18\" r=\"5\"/></g></svg></button>"},js:el => {
  flip(q(el, 'button'));
}},
{...{"id":"play-to-pause","cat":"icons","name":"Play to Pause","ar":"تشغيل وإيقاف","how":"tap","css":"svg {\n  stroke-width: 4;\n}\nsvg * {\n  transition: 0.35s cubic-bezier(0.4, 0, 0.2, 1.2);\n}\nbutton {\n  border-radius: 28px;\n  padding: 10px;\n}\npath {\n  fill: var(--a);\n  stroke: var(--a);\n}\n.on .l {\n  d: path(\"M12 10 20 10V38L12 38Z\");\n}\n.on .r {\n  d: path(\"M29 10 37 10 37 38 29 38Z\");\n}","html":"<button aria-pressed=\"false\" aria-label=\"Play to Pause\"><svg viewBox=\"0 0 48 48\" width=\"124\"><path class=\"l\" d=\"M12 8 24 16V32L12 40Z\"/><path class=\"r\" d=\"M24 16 36 24 36 24 24 32Z\"/></svg></button>"},js:el => {
  flip(q(el, 'button'));
}},
{...{"id":"plus-to-check","cat":"icons","name":"Plus to Check","ar":"زائد إلى صح","how":"tap","css":"svg {\n  stroke-width: 4;\n}\nsvg * {\n  transition: 0.35s cubic-bezier(0.4, 0, 0.2, 1.2);\n}\nbutton {\n  border-radius: 28px;\n  padding: 10px;\n}\npath {\n  stroke-width: 6;\n}\n.on .a {\n  d: path(\"M20 35 38 13\");\n  stroke: var(--a);\n}\n.on .b {\n  d: path(\"M10 25 20 35\");\n  stroke: var(--a);\n}","html":"<button aria-pressed=\"false\" aria-label=\"Plus to Check\"><svg viewBox=\"0 0 48 48\" width=\"124\"><path class=\"a\" d=\"M24 10V38\"/><path class=\"b\" d=\"M10 24H38\"/></svg></button>"},js:el => {
  flip(q(el, 'button'));
}},
{...{"id":"refresh-spin","cat":"icons","name":"Refresh Spin","ar":"تحديث","how":"tap","css":"svg {\n  stroke-width: 4;\n}\nsvg * {\n  transition: 0.35s cubic-bezier(0.4, 0, 0.2, 1.2);\n}\nbutton {\n  border-radius: 28px;\n  padding: 10px;\n}\ng {\n  transform-origin: 24px 24px;\n  transform: rotate(calc(var(--r, 0) * 360deg));\n  transition: transform 0.8s cubic-bezier(0.5, 0, 0.2, 1.15) !important;\n}\nbutton:hover g {\n  stroke: var(--a);\n}","html":"<button aria-pressed=\"false\" aria-label=\"Refresh Spin\"><svg viewBox=\"0 0 48 48\" width=\"124\"><g><path d=\"M40 24A16 16 0 1 1 34 11.500\"/><path d=\"M35 3v10H25\"/></g></svg></button>"},js:el => {
  const b = q(el, 'button');
  let r = 0;
  b.onclick = () => b.style.setProperty('--r', ++r);
}},
{...{"id":"search-to-close","cat":"icons","name":"Search to Close","ar":"بحث إلى إغلاق","how":"tap","css":"svg {\n  stroke-width: 4;\n}\nsvg * {\n  transition: 0.35s cubic-bezier(0.4, 0, 0.2, 1.2);\n}\nbutton {\n  border-radius: 28px;\n  padding: 10px;\n}\ncircle {\n  stroke-dasharray: 1 2;\n  transform: rotate(45deg);\n  transform-origin: 21px 21px;\n}\npath {\n  stroke-width: 5;\n}\n.on circle {\n  stroke-dashoffset: 1.1;\n}\n.on .a {\n  d: path(\"M10 10 38 38\");\n  stroke: var(--a);\n}\n.on .b {\n  d: path(\"M38 10 10 38\");\n  stroke: var(--a);\n}\n.b {\n  opacity: 0;\n}\n.on .b {\n  opacity: 1;\n}","html":"<button aria-pressed=\"false\" aria-label=\"Search to Close\"><svg viewBox=\"0 0 48 48\" width=\"124\"><circle cx=\"21\" cy=\"21\" r=\"13\" pathLength=\"1\"/><path class=\"a\" d=\"M31 31 41 41\"/><path class=\"b\" d=\"M38 10 38 10\"/></svg></button>"},js:el => {
  flip(q(el, 'button'));
}},
{...{"id":"speaker-mute","cat":"icons","name":"Speaker Mute","ar":"كتم الصوت","how":"tap","css":"svg {\n  stroke-width: 4;\n}\nsvg * {\n  transition: 0.35s cubic-bezier(0.4, 0, 0.2, 1.2);\n}\nbutton {\n  border-radius: 28px;\n  padding: 10px;\n}\n.s {\n  fill: var(--i);\n}\n.w {\n  stroke: var(--a);\n}\n.m {\n  opacity: 0;\n  transform: scale(0.4);\n  transform-origin: 37px 24px;\n  stroke: var(--a);\n}\n.on .w {\n  opacity: 0;\n  transform: translateX(-7px);\n}\n.on .m {\n  opacity: 1;\n  transform: none;\n}","html":"<button aria-pressed=\"false\" aria-label=\"Speaker Mute\"><svg viewBox=\"0 0 48 48\" width=\"124\"><path class=\"s\" d=\"M8 19h7l10-8v26l-10-8H8Z\"/><path class=\"w\" d=\"M31 18q5 6 0 12\"/><path class=\"w x\" d=\"M36 13q9 11 0 22\"/><path class=\"m\" d=\"m32 19 10 10m0-10L32 29\"/></svg></button>"},js:el => {
  flip(q(el, 'button'));
}},
{...{"id":"star-burst","cat":"icons","name":"Star Burst","ar":"انفجار نجمي","how":"tap","css":"svg {\n  stroke-width: 4;\n}\nsvg * {\n  transition: 0.35s cubic-bezier(0.4, 0, 0.2, 1.2);\n}\nbutton {\n  border-radius: 28px;\n  padding: 10px;\n}\n.r {\n  stroke: var(--a);\n  transform: scale(0.55);\n  transform-origin: 24px 24px;\n  opacity: 0;\n}\n.s {\n  transform-origin: 24px 25px;\n}\n.on .s {\n  fill: var(--a);\n  stroke: var(--a);\n  transform: rotate(72deg);\n}\n.on .r {\n  animation: r 0.6s;\n}\n@keyframes r {\n  30% {\n    opacity: 1;\n  }\n  100% {\n    transform: scale(1.05);\n    opacity: 0;\n  }\n}","html":"<button aria-pressed=\"false\" aria-label=\"Star Burst\"><svg viewBox=\"0 0 48 48\" width=\"124\"><path class=\"s\" d=\"m24 7 5.200 10.800 11.800 1.600-8.600 8.200 2.100 11.800L24 33.700l-10.500 5.700 2.100-11.800L7 19.400l11.800-1.600Z\"/><g class=\"r\"><path d=\"M24 -1v-5\" transform=\"rotate(0 24 24)\"/><path d=\"M24 -1v-5\" transform=\"rotate(72 24 24)\"/><path d=\"M24 -1v-5\" transform=\"rotate(144 24 24)\"/><path d=\"M24 -1v-5\" transform=\"rotate(216 24 24)\"/><path d=\"M24 -1v-5\" transform=\"rotate(288 24 24)\"/></g></svg></button>"},js:el => {
  flip(q(el, 'button'));
}},
{...{"id":"sun-to-moon","cat":"icons","name":"Sun to Moon","ar":"شمس إلى قمر","how":"tap","css":"svg {\n  stroke-width: 4;\n}\nsvg * {\n  transition: 0.35s cubic-bezier(0.4, 0, 0.2, 1.2);\n}\nbutton {\n  border-radius: 28px;\n  padding: 10px;\n}\nmask * {\n  stroke: none;\n}\n.d {\n  fill: var(--a);\n  stroke: none;\n  transform-origin: 50% 50%;\n}\n.r {\n  transform-origin: 24px 24px;\n  stroke: var(--a);\n}\n.on .d {\n  transform: scale(1.7);\n  fill: var(--i);\n}\n.on .r {\n  transform: rotate(90deg) scale(0.4);\n  opacity: 0;\n}\n.on .k {\n  transform: translate(-13px, 12px);\n}","html":"<button aria-pressed=\"false\" aria-label=\"Sun to Moon\"><svg viewBox=\"0 0 48 48\" width=\"124\"><mask id=\"mm\"><rect width=\"48\" height=\"48\" fill=\"#fff\"/><circle class=\"k\" cx=\"44\" cy=\"4\" r=\"12\" fill=\"#000\"/></mask><circle class=\"d\" cx=\"24\" cy=\"24\" r=\"9\" mask=\"url(#mm)\"/><g class=\"r\"><path d=\"M24 4v5\" transform=\"rotate(0 24 24)\"/><path d=\"M24 4v5\" transform=\"rotate(45 24 24)\"/><path d=\"M24 4v5\" transform=\"rotate(90 24 24)\"/><path d=\"M24 4v5\" transform=\"rotate(135 24 24)\"/><path d=\"M24 4v5\" transform=\"rotate(180 24 24)\"/><path d=\"M24 4v5\" transform=\"rotate(225 24 24)\"/><path d=\"M24 4v5\" transform=\"rotate(270 24 24)\"/><path d=\"M24 4v5\" transform=\"rotate(315 24 24)\"/></g></svg></button>"},js:el => {
  flip(q(el, 'button'));
}},
{...{"id":"thumbs-flip","cat":"icons","name":"Thumbs Flip","ar":"إبهام مقلوب","how":"tap","css":"svg {\n  stroke-width: 4;\n}\nsvg * {\n  transition: 0.35s cubic-bezier(0.4, 0, 0.2, 1.2);\n}\nbutton {\n  border-radius: 28px;\n  padding: 10px;\n}\npath + path {\n  stroke-width: 6;\n}\n.t {\n  fill: var(--a);\n}\ng {\n  transform-origin: 24px 24px;\n  transition-duration: 0.5s !important;\n}\n.on g {\n  transform: rotate(180deg) scaleX(-1);\n}\n.on .t {\n  fill: var(--i);\n}","html":"<button aria-pressed=\"false\" aria-label=\"Thumbs Flip\"><svg viewBox=\"0 0 48 48\" width=\"124\"><g><path class=\"t\" d=\"M16 22 23 7c4 0 5 3 4 7l-1 5h11c3 0 4 2 3.500 4.500l-3 13C37 39 35 40 33 40H16Z\"/><path d=\"M8 22v18\"/></g></svg></button>"},js:el => {
  flip(q(el, 'button'));
}},
{...{"id":"wi-fi-climb","cat":"icons","name":"Wi-Fi Climb","ar":"إشارة الواي فاي","how":"tap","css":"svg {\n  stroke-width: 4;\n}\nsvg * {\n  transition: 0.35s cubic-bezier(0.4, 0, 0.2, 1.2);\n}\nbutton {\n  border-radius: 28px;\n  padding: 10px;\n}\ncircle {\n  fill: var(--a);\n  stroke: none;\n}\npath {\n  stroke: var(--l);\n  transition-delay: 0s;\n}\n.on path {\n  stroke: var(--a);\n}\n.on path:nth-child(3) {\n  transition-delay: 0.15s;\n}\n.on path:nth-child(4) {\n  transition-delay: 0.3s;\n}","html":"<button aria-pressed=\"false\" aria-label=\"Wi-Fi Climb\"><svg viewBox=\"0 0 48 48\" width=\"124\"><circle cx=\"24\" cy=\"37\" r=\"3.500\"/><path d=\"M16 29a11 11 0 0 1 16 0\"/><path d=\"M10 22a20 20 0 0 1 28 0\"/><path d=\"M4 15a29 29 0 0 1 40 0\"/></svg></button>"},js:el => {
  flip(q(el, 'button'));
  q(el, 'button').click();
}},
{...{"id":"balance-scale","cat":"inputs","name":"Balance Scale","ar":"ميزان","how":"tap","css":".b {\n  transform-origin: 160px 60px;\n  rotate: var(--r);\n  transition: 0.7s cubic-bezier(0.3, 1.7, 0.5, 1);\n}\n.p {\n  rotate: calc(var(--r) * -1);\n  transition: inherit;\n}\n.l {\n  transform-origin: 70px 60px;\n}\n.r {\n  transform-origin: 250px 60px;\n}\nbutton {\n  position: absolute;\n  bottom: 8px;\n  width: 44px;\n  height: 40px;\n  border-radius: 12px;\n  background: var(--p);\n  font-size: 20px;\n  font-weight: 700;\n}\ntext {\n  font:\n    700 18px \"Readex Pro Variable\",\n    system-ui;\n  fill: var(--p);\n  stroke: none;\n  text-anchor: middle;\n}","html":"<div class=\"scene\">\n  <svg viewBox=\"0 0 320 220\">\n    <path class=\"fi\" d=\"M155 54h10v122h26v10h-62v-10h26z\" />\n    <g class=\"b\">\n      <path stroke-width=\"7\" d=\"M70 60h180\" />\n      <g class=\"p l\">\n        <path stroke-width=\"3\" d=\"M70 60 40 118M70 60l30 58\" />\n        <path class=\"fb\" d=\"M32 118h76q-6 22-38 22t-38-22z\" />\n        <rect class=\"fa x\" x=\"50\" width=\"40\" />\n        <text class=\"tx\" x=\"70\" y=\"112\"></text>\n      </g>\n      <g class=\"p r\">\n        <path stroke-width=\"3\" d=\"M250 60l-30 58M250 60l30 58\" />\n        <path class=\"fb\" d=\"M212 118h76q-6 22-38 22t-38-22z\" />\n        <rect class=\"fi y\" x=\"230\" width=\"40\" />\n        <text class=\"ty\" x=\"250\" y=\"112\"></text>\n      </g>\n    </g>\n    <circle class=\"fa\" cx=\"160\" cy=\"56\" r=\"10\" />\n  </svg>\n  <button style=\"left: 24px\" aria-label=\"Less on the left\">−</button>\n  <button style=\"left: 74px\" aria-label=\"More on the left\">+</button>\n  <button style=\"right: 74px\" aria-label=\"Less on the right\">−</button>\n  <button style=\"right: 24px\" aria-label=\"More on the right\">+</button>\n</div>"},js:el => {
  const V = [4, 3],
    B = qa(el, 'button');
  const set = () => {
    el.style.setProperty('--r', clamp((V[1] - V[0]) * 4.5, -18, 18) + 'deg');
    [
      ['x', 0],
      ['y', 1],
    ].forEach(([k, i]) => {
      const h = 16 + V[i] * 3,
        r = q(el, '.' + k);
      r.setAttribute('height', h);
      r.setAttribute('y', 118 - h);
      q(el, '.t' + k).textContent = V[i];
    });
  };
  set();
  B.forEach(
    (b, i) =>
      (b.onclick = () => {
        const k = i >> 1;
        V[k] = clamp(V[k] + (i % 2 ? 1 : -1), 1, 9);
        set();
      }),
  );
}},
{...{"id":"card-number","cat":"inputs","name":"Card Number","ar":"رقم البطاقة","how":"type","css":".fidget {\n  align-content: center;\n  gap: 12px;\n}\n.c {\n  width: 206px;\n  height: 112px;\n  border-radius: 16px;\n  background: var(--a);\n  color: var(--p);\n  padding: 16px;\n  display: grid;\n  align-content: space-between;\n}\ni {\n  width: 34px;\n  height: 25px;\n  border-radius: 6px;\n  background: var(--b);\n}\np {\n  font-size: 17px;\n  font-weight: 600;\n  letter-spacing: 0.03em;\n  font-variant-numeric: tabular-nums;\n  white-space: nowrap;\n}\ninput {\n  width: 206px;\n  height: 42px;\n  border-radius: 12px;\n  background: var(--p);\n  padding: 0 14px;\n}","html":"<div class=\"c\"><i></i><p>•••• •••• •••• ••••</p></div><input inputmode=\"numeric\" aria-label=\"Sample card number\" maxlength=\"19\" placeholder=\"Type any digits\">"},js:el => {
  q(el, 'input').oninput = e => {
    const v = e.target.value.replace(/\D/g, '').slice(0, 16);
    e.target.value = v.replace(/(.{4})(?=.)/g, '$1 ');
    q(el, 'p').textContent = v.padEnd(16, '•').replace(/(.{4})(?=.)/g, '$1 ');
  };
}},
{...{"id":"clothesline-days","cat":"inputs","name":"Clothesline Days","ar":"أيام على الحبل","how":"tap","css":"button {\n  position: absolute;\n  top: 54px;\n  width: 38px;\n  height: 78px;\n  left: calc(12px + var(--n) * 43px);\n  transform-origin: 50% 0;\n  animation: s 2.4s infinite alternate ease-in-out;\n  animation-delay: calc(var(--n) * -0.4s);\n}\n@keyframes s {\n  from {\n    rotate: -4deg;\n  }\n  to {\n    rotate: 4deg;\n  }\n}\nsvg.t {\n  width: 38px;\n  height: 78px;\n}\n.k {\n  fill: var(--p);\n  stroke: none;\n  transition: 0.2s;\n}\n.on .k {\n  fill: var(--a);\n}\nspan {\n  position: absolute;\n  left: 0;\n  right: 0;\n  top: 32px;\n  font-size: 15px;\n  font-weight: 700;\n  text-align: center;\n}\n.on span {\n  color: var(--p);\n}\np {\n  position: absolute;\n  left: 0;\n  right: 0;\n  bottom: 22px;\n  text-align: center;\n  font-weight: 700;\n}","html":"<div class=\"scene\">\n  <svg viewBox=\"0 0 320 220\"><path stroke-width=\"4\" d=\"M0 52q160 18 320 0\" /></svg>\n  <p></p>\n</div>"},js:el => {
  const s = q(el, '.scene'),
    D = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    P = q(el, 'p');
  s.insertAdjacentHTML(
    'beforeend',
    D.map(
      (d, i) =>
        `<button style="--n:${i};margin-top:${Math.round((1 - ((i - 3) / 3.6) ** 2) * 7)}px" aria-label="${d}" class="${i === 1 || i === 4 ? 'on' : ''}" aria-pressed="${i === 1 || i === 4}"><svg class="t" viewBox="0 0 38 78"><path class="k" d="${i % 2 ? 'M8 4h22v52q0 14-14 14H2V56h6z' : 'M10 4h4q5 6 10 0h4l10 12-7 8-3-3v45H10V21l-3 3-7-8z'}"/><path class="fi" d="M15-4h8v14h-8z"/></svg><span>${d[0]}</span></button>`,
    ).join(''),
  );
  const B = qa(s, 'button'),
    say = () => (P.textContent = D.filter((d, i) => B[i].classList.contains('on')).join(', ') || 'No days');
  say();
  B.forEach(b => flip(b, say));
}},
{...{"id":"coin-counter","cat":"inputs","name":"Coin Counter","ar":"عدّاد النقود","how":"tap","css":".j {\n  position: absolute;\n  left: 24px;\n  top: 30px;\n  width: 124px;\n  height: 166px;\n  border-radius: 18px 18px 28px 28px;\n  background: var(--p);\n  overflow: hidden;\n  opacity: 0.95;\n}\n.j i {\n  position: absolute;\n  border-radius: 50%;\n  background: var(--b);\n  box-shadow: inset 0 0 0 4px #0002;\n  display: grid;\n  place-items: center;\n  font-size: 12px;\n  font-weight: 700;\n  color: #1c1a22;\n  animation: d 0.45s cubic-bezier(0.5, 0, 0.8, 1.1);\n}\n@keyframes d {\n  from {\n    transform: translateY(-190px);\n  }\n}\n.k {\n  position: absolute;\n  right: 20px;\n  top: 86px;\n  display: grid;\n  grid-template-columns: 62px 62px;\n  gap: 8px;\n}\n.k button {\n  height: 50px;\n  border-radius: 14px;\n  background: var(--a);\n  color: var(--p);\n  font-weight: 700;\n  font-size: 17px;\n}\n.k button:last-child {\n  background: var(--i);\n}\np {\n  position: absolute;\n  right: 20px;\n  top: 32px;\n  font-size: 34px;\n  font-weight: 700;\n}","html":"<div class=\"scene\">\n  <div class=\"j\"></div>\n  <p>0</p>\n  <div class=\"k\">\n    <button>+1</button>\n    <button>+5</button>\n    <button>+10</button>\n    <button aria-label=\"Empty the jar\">↺</button>\n  </div>\n</div>"},js:el => {
  const j = q(el, '.j'),
    p = q(el, 'p');
  let n = 0,
    c = 0;
  const add = v => {
    n += v;
    p.textContent = n;
    const s = v === 1 ? 26 : v === 5 ? 31 : 37,
      r = (c / 4) | 0;
    if (r > 4) {
      j.innerHTML = '';
      c = 0;
    }
    j.insertAdjacentHTML(
      'beforeend',
      `<i style="width:${s}px;height:${s}px;left:${3 + (c % 4) * 29 + (((c / 4) | 0) % 2) * 4}px;bottom:${4 + ((c / 4) | 0) * 28}px">${v}</i>`,
    );
    c++;
  };
  [5, 1, 10].forEach(add);
  qa(el, 'button').forEach(
    (b, i) =>
      (b.onclick = () => {
        if (i < 3) return add([1, 5, 10][i]);
        n = c = 0;
        p.textContent = 0;
        j.innerHTML = '';
      }),
  );
}},
{...{"id":"combination-safe","cat":"inputs","name":"Combination Lock","ar":"قفل الأرقام","how":"tap","css":".r {\n  display: flex;\n  gap: 8px;\n  background: var(--a);\n  padding: 16px;\n  border-radius: 18px;\n  position: relative;\n  margin-top: 44px;\n}\n.r::before {\n  content: \"\";\n  position: absolute;\n  left: 62px;\n  right: 62px;\n  top: -62px;\n  height: 66px;\n  border: 14px solid var(--i);\n  border-bottom: 0;\n  border-radius: 50px 50px 0 0;\n  z-index: -1;\n  transition: 0.4s cubic-bezier(0.3, 1.6, 0.5, 1);\n}\n.ok::before {\n  transform: translateY(-14px) rotate(-14deg);\n  transform-origin: 0 100%;\n}\n.w {\n  width: 44px;\n  background: var(--p);\n  border-radius: 10px;\n  overflow: hidden;\n  text-align: center;\n  font-weight: 700;\n}\n.w button {\n  width: 44px;\n  height: 28px;\n  font-size: 13px;\n  display: block;\n}\n.n {\n  height: 40px;\n  overflow: hidden;\n}\n.n i {\n  transition: 0.3s;\n  transform: translateY(calc(var(--n) * -40px));\n}\n.n b {\n  height: 40px;\n  font-size: 26px;\n  line-height: 40px;\n}\n.fidget {\n  z-index: 0;\n}\np {\n  position: absolute;\n  bottom: 4px;\n  font-size: 14px;\n  font-weight: 600;\n}","html":"<div class=\"r\"></div>\n<p>Hint: 3 1 4</p>"},js:el => {
  const r = q(el, '.r'),
    V = [3, 1, 0];
  r.innerHTML = rep(
    3,
    () =>
      `<div class="w"><button aria-label="Up">▲</button><div class="n"><i>${rep(10, i => `<b>${i}</b>`)}</i></div><button aria-label="Down">▼</button></div>`,
  );
  const set = () => {
    qa(r, 'i').forEach((n, i) => n.style.setProperty('--n', V[i]));
    const ok = V.join('') === '314';
    r.classList.toggle('ok', ok);
    q(el, 'p').textContent = ok ? 'Open!' : 'Hint: 3 1 4';
  };
  set();
  qa(r, 'button').forEach(
    (b, k) =>
      (b.onclick = () => {
        const i = k >> 1;
        V[i] = (V[i] + (k % 2 ? 9 : 1)) % 10;
        set();
      }),
  );
}},
{...{"id":"dartboard-pick","cat":"inputs","name":"Dartboard Picker","ar":"لوحة السهام","how":"tap","css":"canvas {\n  cursor: crosshair;\n}","html":"<canvas></canvas>"},js:el => {
  const c = q(el, 'canvas'),
    x = pen(c),
    A = tint(el, 'a'),
    Y = tint(el, 'b'),
    I = tint(el, 'i'),
    P = tint(el, 'p'),
    X = x.w / 2 - 46,
    Z = x.h / 2,
    N = [6, 13, 4, 18, 1, 20, 5, 12, 9, 14, 11, 8],
    R = 88;
  let d = { x: X + 40, y: Z - 34, k: 1 },
    s = null,
    t = 0;
  const hit = () => {
    const r = Math.hypot(d.x - X, d.y - Z);
    if (r > R) return 0;
    if (r < 16) return 50;
    const a = (Math.atan2(d.y - Z, d.x - X) + 6.283 + 0.2618) % 6.283;
    s = (a / 0.5236) | 0;
    return N[s] * (r > 50 && r < 62 ? 2 : 1);
  };
  t = hit();
  c.onpointerdown = e => {
    const p = at(c, e);
    d = { x: p.x, y: p.y, k: 0 };
    s = null;
  };
  loop(
    el,
    dt => {
      if (d.k < 1) {
        d.k = Math.min(1, d.k + dt * 5);
        if (d.k === 1) t = hit();
      }
      x.clearRect(0, 0, x.w, x.h);
      for (let i = 0; i < 12; i++) {
        const a = i * 0.5236 - 0.2618;
        x.fillStyle = s === i ? Y : i % 2 ? I : P;
        x.beginPath();
        x.moveTo(X, Z);
        x.arc(X, Z, R, a, a + 0.5236);
        x.fill();
        x.strokeStyle = A;
        x.lineWidth = 11;
        x.lineCap = 'butt';
        if (i % 2) {
          x.beginPath();
          x.arc(X, Z, 56, a, a + 0.5236);
          x.stroke();
        }
        x.fillStyle = s === i ? '#1c1a22' : i % 2 ? P : I;
        x.font = '700 13px "Readex Pro Variable",system-ui';
        x.textAlign = 'center';
        x.fillText(N[i], X + Math.cos(a + 0.2618) * 75, Z + 5 + Math.sin(a + 0.2618) * 75);
      }
      x.lineCap = 'round';
      x.fillStyle = A;
      x.beginPath();
      x.arc(X, Z, 16, 0, 7);
      x.fill();
      const z = 1 + (1 - d.k) * 3;
      x.strokeStyle = I;
      x.lineWidth = 4 * z;
      x.beginPath();
      x.moveTo(d.x, d.y);
      x.lineTo(d.x + 18 * z, d.y + 18 * z);
      x.stroke();
      x.fillStyle = Y;
      x.beginPath();
      x.moveTo(d.x + 14 * z, d.y + 14 * z);
      x.lineTo(d.x + 34 * z, d.y + 20 * z);
      x.lineTo(d.x + 20 * z, d.y + 34 * z);
      x.fill();
      x.fillStyle = I;
      x.font = '700 52px "Readex Pro Variable",system-ui';
      x.textAlign = 'center';
      x.fillText(d.k === 1 ? t : '', X + 162, Z + 18);
    },
    1,
  );
}},
{...{"id":"fridge-magnets","cat":"inputs","name":"Fridge Magnets","ar":"حروف الثلاجة","how":"drag","css":"b {\n  position: absolute;\n  font-size: 46px;\n  font-weight: 700;\n  line-height: 1;\n  cursor: grab;\n  touch-action: none;\n  transition: scale 0.15s;\n  padding: 2px;\n}\nb:active {\n  scale: 1.2;\n  cursor: grabbing;\n  z-index: 9;\n}\n.scene {\n  background: var(--p);\n  border-radius: 20px 20px 0 0;\n  top: 14px;\n  width: 290px;\n}\n.scene::after {\n  content: \"\";\n  position: absolute;\n  right: 14px;\n  top: 74px;\n  width: 10px;\n  height: 80px;\n  border-radius: 5px;\n  background: var(--i);\n}","html":"<div class=\"scene\"></div>"},js:el => {
  const s = q(el, '.scene'),
    K = ['var(--a)', '#3d9fe0', 'var(--i)', '#2f8f4e', '#d99a1e'];
  s.innerHTML = [...'HELLOBAZAR']
    .map(
      (c, i) =>
        `<b tabindex="0" aria-label="Letter ${c}" style="left:${16 + (i % 5) * 47}px;top:${i < 5 ? 34 : 116 + (i % 2) * 14}px;color:${K[i % 5]};rotate:${[-7, 5, -3, 8, -5][i % 5]}deg">${c}</b>`,
    )
    .join('');
  qa(s, 'b').forEach(b => {
    let X = b.offsetLeft,
      Y = b.offsetTop;
    const go = (dx, dy) => {
      X = clamp(X + dx, 0, 236);
      Y = clamp(Y + dy, 0, 158);
      b.style.left = X + 'px';
      b.style.top = Y + 'px';
    };
    drag(b, p => go(p.mx, p.my));
    b.onkeydown = e => {
      const k = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, -10], ArrowDown: [0, 10] }[e.key];
      if (k) {
        e.preventDefault();
        go(...k);
      }
    };
  });
}},
{...{"id":"inline-edit","cat":"inputs","name":"Inline Edit","ar":"تحرير مباشر","how":"tap","css":"form {\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  font-size: 25px;\n  font-weight: 700;\n}\nb {\n  border-bottom: 4px dashed var(--l);\n  cursor: text;\n  font-weight: 700;\n}\nb:hover {\n  border-color: var(--a);\n}\ninput {\n  width: 190px;\n  border-bottom: 4px solid var(--a);\n}\nbutton {\n  width: 44px;\n  height: 44px;\n  border-radius: 12px;\n  background: var(--a);\n  color: var(--p);\n  display: grid;\n  place-items: center;\n}\n[hidden] {\n  display: none;\n}","html":"<form><b tabindex=\"0\" role=\"button\">Weekend trip</b><input aria-label=\"Title\" hidden><button hidden><svg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" aria-hidden=\"true\"><path d=\"m5 12.5 4.5 4.500L19 7.5\"/></svg></button></form>"},js:el => {
  const f = q(el, 'form'),
    b = q(el, 'b'),
    i = q(el, 'input'),
    k = q(el, 'button');
  const m = on => {
    b.hidden = on;
    i.hidden = k.hidden = !on;
  };
  b.onclick = b.onfocus = () => {
    m(true);
    i.value = b.textContent;
    i.focus();
    i.select();
  };
  f.onsubmit = e => {
    e.preventDefault();
    b.textContent = i.value.trim() || b.textContent;
    m(false);
  };
}},
{...{"id":"morse-key","cat":"inputs","name":"Morse Key","ar":"مفتاح مورس","how":"hold","css":".k {\n  position: absolute;\n  left: 60px;\n  bottom: 28px;\n  width: 200px;\n  height: 64px;\n}\n.a {\n  transform-origin: 150px 26px;\n  transition: 0.06s;\n}\n.d .a {\n  transform: rotate(-7deg);\n}\n.t {\n  position: absolute;\n  left: 0;\n  right: 0;\n  top: 20px;\n  text-align: center;\n  font-size: 44px;\n  font-weight: 700;\n  height: 54px;\n  line-height: 54px;\n}\n.c {\n  position: absolute;\n  left: 0;\n  right: 0;\n  top: 80px;\n  display: flex;\n  gap: 6px;\n  justify-content: center;\n  height: 12px;\n}\n.c i {\n  height: 12px;\n  width: 12px;\n  border-radius: 6px;\n  background: var(--a);\n}\n.c .l {\n  width: 34px;\n}\nbutton.scene {\n  cursor: pointer;\n}","html":"<button class=\"scene\" aria-label=\"Morse key, hold for a dash\">\n  <div class=\"t\">SOS</div>\n  <div class=\"c\"></div>\n  <svg viewBox=\"0 0 320 220\">\n    <rect class=\"fi\" x=\"60\" y=\"184\" width=\"200\" height=\"14\" rx=\"7\" />\n    <path class=\"fi\" d=\"M200 150h16v36h-16zM112 172h14v14h-14z\" />\n    <g class=\"a\">\n      <rect class=\"fa\" x=\"90\" y=\"146\" width=\"150\" height=\"11\" rx=\"5\" />\n      <rect class=\"fb\" x=\"82\" y=\"126\" width=\"52\" height=\"20\" rx=\"10\" />\n    </g>\n  </svg>\n</button>"},js:el => {
  const M = {
      '.-': 'A',
      '-...': 'B',
      '-.-.': 'C',
      '-..': 'D',
      '.': 'E',
      '..-.': 'F',
      '--.': 'G',
      '....': 'H',
      '..': 'I',
      '.---': 'J',
      '-.-': 'K',
      '.-..': 'L',
      '--': 'M',
      '-.': 'N',
      '---': 'O',
      '.--.': 'P',
      '--.-': 'Q',
      '.-.': 'R',
      '...': 'S',
      '-': 'T',
      '..-': 'U',
      '...-': 'V',
      '.--': 'W',
      '-..-': 'X',
      '-.--': 'Y',
      '--..': 'Z',
    },
    b = q(el, 'button'),
    t = q(el, '.t'),
    c = q(el, '.c');
  let s = '',
    w = '',
    t0 = 0,
    id;
  q(el, '.a').style.transformOrigin = '208px 152px';
  const down = () => {
      if (t0) return;
      clearTimeout(id);
      t0 = performance.now();
      b.classList.add('d');
      tone(600, 0.12);
    },
    up = () => {
      if (!t0) return;
      const l = performance.now() - t0 > 190;
      t0 = 0;
      b.classList.remove('d');
      s += l ? '-' : '.';
      c.insertAdjacentHTML('beforeend', `<i class="${l ? 'l' : ''}"></i>`);
      id = setTimeout(() => {
        w = (w.length > 7 ? '' : w) + (M[s] ?? '?');
        t.textContent = w;
        s = '';
        c.innerHTML = '';
      }, 750);
    };
  b.onpointerdown = down;
  b.onpointerup = b.onpointerleave = up;
  b.onkeydown = e => {
    if (e.key === ' ' && !e.repeat) down();
  };
  b.onkeyup = up;
}},
{...{"id":"number-crane","cat":"inputs","name":"Number Crane","ar":"رافعة الأرقام","how":"tap","css":".c {\n  position: absolute;\n  left: 0;\n  top: 0;\n  transition: transform 0.6s cubic-bezier(0.4, 0, 0.3, 1);\n}\n.o {\n  position: absolute;\n  left: -1px;\n  top: 26px;\n  width: 3px;\n  background: var(--i);\n  height: calc(30px + var(--h) * 52px);\n  transition: 0.35s;\n}\n.h {\n  position: absolute;\n  left: -14px;\n  width: 28px;\n  height: 12px;\n  border-radius: 6px 6px 0 0;\n  background: var(--i);\n  top: calc(54px + var(--h) * 52px);\n  transition: 0.35s;\n}\nbutton {\n  position: absolute;\n  bottom: 22px;\n  width: 44px;\n  height: 50px;\n  border-radius: 10px;\n  background: var(--a);\n  color: var(--p);\n  font-size: 20px;\n  font-weight: 700;\n  transition: 0.6s cubic-bezier(0.4, 0, 0.3, 1);\n}\n.r {\n  position: absolute;\n  left: 0;\n  right: 0;\n  top: 18px;\n  height: 10px;\n  background: var(--b);\n}\n.g {\n  position: absolute;\n  left: 0;\n  right: 0;\n  bottom: 12px;\n  height: 10px;\n  background: var(--i);\n}\np {\n  position: absolute;\n  right: 14px;\n  top: 40px;\n  font-size: 30px;\n  font-weight: 700;\n}","html":"<div class=\"scene\">\n  <i class=\"r\"></i>\n  <i class=\"g\"></i>\n  <div class=\"c\">\n    <i class=\"o\"></i>\n    <i class=\"h\"></i>\n  </div>\n  <p>0</p>\n</div>"},js:el => {
  const s = q(el, '.scene'),
    c = q(el, '.c'),
    p = q(el, 'p');
  let n = 0,
    busy;
  s.insertAdjacentHTML(
    'beforeend',
    rep(6, i => `<button style="left:${12 + i * 51}px">${i + 1}</button>`),
  );
  const go = (x, h) => {
      c.style.transform = `translateX(${x}px)`;
      c.style.setProperty('--h', h);
    },
    z = k => new Promise(r => setTimeout(r, calm() ? 0 : k));
  go(160, 0);
  qa(s, 'button').forEach(
    (b, i) =>
      (b.onclick = async () => {
        if (busy) return;
        busy = 1;
        const x = 34 + i * 51;
        go(x, 0);
        await z(620);
        go(x, 1);
        await z(360);
        go(x, 0);
        b.style.transitionDuration = '.35s';
        b.style.transform = 'translateY(-52px)';
        await z(380);
        n += i + 1;
        p.textContent = n;
        await z(260);
        b.style.transform = '';
        busy = 0;
      }),
  );
}},
{...{"id":"password-bear","cat":"inputs","name":"Password Bear","ar":"الدب الخجول","how":"type","css":".fidget {\n  align-content: center;\n  gap: 0;\n}\nsvg {\n  stroke: none;\n  fill: var(--b);\n}\n.e,\n.n {\n  fill: var(--i);\n}\n.e {\n  transition: 0.15s;\n  transform: translateX(var(--x, 0));\n}\n.h {\n  fill: color-mix(in srgb, var(--b) 75%, #000);\n  transition: 0.35s cubic-bezier(0.4, 0, 0.2, 1.2);\n}\n.fidget:focus-within .h {\n  transform: translateY(-49px);\n}\ninput {\n  width: 210px;\n  height: 50px;\n  border-radius: 14px;\n  background: var(--p);\n  padding: 0 16px;\n  font-size: 17px;\n  z-index: 1;\n}","html":"<svg viewBox=\"0 0 100 70\" width=\"116\"><circle cx=\"24\" cy=\"18\" r=\"13\"/><circle cx=\"76\" cy=\"18\" r=\"13\"/><circle cx=\"50\" cy=\"44\" r=\"36\"/><g class=\"e\"><circle cx=\"38\" cy=\"38\" r=\"4.5\"/><circle cx=\"62\" cy=\"38\" r=\"4.5\"/></g><ellipse class=\"n\" cx=\"50\" cy=\"52\" rx=\"7\" ry=\"5\"/><g class=\"h\"><circle cx=\"34\" cy=\"86\" r=\"14\"/><circle cx=\"66\" cy=\"86\" r=\"14\"/></g></svg><input type=\"password\" aria-label=\"Password\" placeholder=\"Password\">"},js:null},
{...{"id":"pattern-lock","cat":"inputs","name":"Pattern Lock","ar":"قفل النمط","how":"drag","css":"div {\n  width: 160px;\n  height: 160px;\n  position: relative;\n  display: grid;\n  grid-template-columns: repeat(3, 1fr);\n  place-items: center;\n  cursor: pointer;\n}\nsvg {\n  position: absolute;\n  inset: 0;\n}\npolyline {\n  stroke: var(--a);\n  stroke-width: 8;\n}\ni {\n  width: 22px;\n  height: 22px;\n  border-radius: 50%;\n  background: var(--i);\n  transition: 0.2s;\n  pointer-events: none;\n}\n.u {\n  background: var(--a);\n  scale: 1.5;\n}","html":"<div><svg viewBox=\"0 0 160 160\"><polyline/></svg><i style=\"--n:0\"></i><i style=\"--n:1\"></i><i style=\"--n:2\"></i><i style=\"--n:3\"></i><i style=\"--n:4\"></i><i style=\"--n:5\"></i><i style=\"--n:6\"></i><i style=\"--n:7\"></i><i style=\"--n:8\"></i></div>"},js:el => {
  const d = q(el, 'div'),
    o = qa(el, 'i'),
    l = q(el, 'polyline');
  let s = [];
  const pos = i => [26.7 + (i % 3) * 53.3, 26.7 + ((i / 3) | 0) * 53.3];
  const hit = p => {
    o.forEach((x, i) => {
      const [a, b] = pos(i);
      if (!s.includes(i) && Math.hypot(p.x - a, p.y - b) < 20) {
        s.push(i);
        x.classList.add('u');
      }
    });
    l.setAttribute('points', [...s.map(pos), ...(s.length ? [[p.x, p.y]] : [])].join(' '));
  };
  drag(
    d,
    hit,
    () => l.setAttribute('points', s.map(pos).join(' ')),
    p => {
      s = [];
      o.forEach(x => x.classList.remove('u'));
      hit(p);
    },
  );
  [0, 1, 4, 7, 8].forEach(i => {
    s.push(i);
    o[i].classList.add('u');
  });
  l.setAttribute('points', s.map(pos).join(' '));
}},
{...{"id":"quantity-dots","cat":"inputs","name":"Quantity Dots","ar":"نقاط الكمية","how":"drag","css":".fidget {\n  align-content: center;\n  gap: 12px;\n}\ndiv {\n  display: grid;\n  grid-template-columns: repeat(10, 1fr);\n  width: 220px;\n  border-radius: 12px;\n}\ni {\n  height: 22px;\n  display: grid;\n  place-items: center;\n}\ni::after {\n  content: \"\";\n  width: 12px;\n  height: 12px;\n  border-radius: 50%;\n  background: var(--l);\n  transition: 0.2s cubic-bezier(0.4, 0, 0.2, 1.8);\n}\n.u::after {\n  background: var(--a);\n  scale: 1.5;\n}\np {\n  font-weight: 700;\n}","html":"<div><i style=\"--n:0\"></i><i style=\"--n:1\"></i><i style=\"--n:2\"></i><i style=\"--n:3\"></i><i style=\"--n:4\"></i><i style=\"--n:5\"></i><i style=\"--n:6\"></i><i style=\"--n:7\"></i><i style=\"--n:8\"></i><i style=\"--n:9\"></i><i style=\"--n:10\"></i><i style=\"--n:11\"></i><i style=\"--n:12\"></i><i style=\"--n:13\"></i><i style=\"--n:14\"></i><i style=\"--n:15\"></i><i style=\"--n:16\"></i><i style=\"--n:17\"></i><i style=\"--n:18\"></i><i style=\"--n:19\"></i></div><p></p>"},js:el => {
  const o = qa(el, 'i');
  slide(
    q(el, 'div'),
    v => {
      const n = Math.max(1, Math.round(v * 20));
      o.forEach((x, i) => x.classList.toggle('u', i < n));
      q(el, 'p').textContent = n + (n > 1 ? ' guests' : ' guest');
    },
    0.4,
    { label: 'Guests', get: p => ((p.fy > 0.5 ? 10 : 0) + Math.ceil(p.fx * 10)) / 20 },
  );
}},
{...{"id":"rotary-phone","cat":"inputs","name":"Rotary Dial","ar":"هاتف قرصي","how":"tap","css":".d {\n  position: absolute;\n  left: 70px;\n  top: 36px;\n  width: 180px;\n  height: 180px;\n  border-radius: 50%;\n  background: var(--a);\n  transition: rotate 0.5s;\n}\nbutton {\n  position: absolute;\n  left: 72px;\n  top: 72px;\n  width: 36px;\n  height: 36px;\n  border-radius: 50%;\n  background: var(--p);\n  font-weight: 700;\n  transform: rotate(var(--r)) translateY(-68px) rotate(calc(var(--r) * -1));\n}\n.d::after {\n  content: \"\";\n  position: absolute;\n  inset: 58px;\n  border-radius: 50%;\n  background: var(--b);\n}\n.s {\n  position: absolute;\n  left: 222px;\n  top: 158px;\n  width: 34px;\n  height: 9px;\n  border-radius: 5px;\n  background: var(--i);\n  rotate: 35deg;\n  transform-origin: 0 50%;\n}\np {\n  position: absolute;\n  left: 0;\n  right: 0;\n  top: 4px;\n  text-align: center;\n  font-size: 21px;\n  font-weight: 700;\n  letter-spacing: 3px;\n  height: 28px;\n}","html":"<div class=\"scene\">\n  <p></p>\n  <div class=\"d\"></div>\n  <i class=\"s\"></i>\n</div>"},js:el => {
  const d = q(el, '.d'),
    p = q(el, 'p');
  d.innerHTML = rep(10, i => `<button style="--r:${60 - i * 30}deg">${(i + 1) % 10}</button>`);
  let busy,
    n = '05';
  const show = () => (p.textContent = n);
  show();
  qa(d, 'button').forEach(
    (b, i) =>
      (b.onclick = () => {
        if (busy) return;
        busy = 1;
        const a = 64 + i * 30,
          t = calm() ? 0 : 200 + i * 45;
        d.style.transitionDuration = t + 'ms';
        d.style.rotate = a + 'deg';
        setTimeout(() => {
          d.style.transitionDuration = t * 1.6 + 'ms';
          d.style.rotate = '0deg';
          n = (n.length > 9 ? '' : n) + b.textContent;
          show();
          setTimeout(() => (busy = 0), t * 1.6);
        }, t + 60);
      }),
  );
}},
{...{"id":"signature-pad","cat":"inputs","name":"Signature Pad","ar":"لوحة التوقيع","how":"drag","css":".paper {\n  width: 240px;\n  height: 150px;\n  position: relative;\n  cursor: crosshair;\n}\ni {\n  position: absolute;\n  left: 20px;\n  right: 20px;\n  bottom: 36px;\n  height: 3px;\n  background: var(--l);\n  pointer-events: none;\n}\nbutton {\n  position: absolute;\n  right: 10px;\n  top: 8px;\n  padding: 6px;\n  font-size: 13px;\n  font-weight: 600;\n}","html":"<div class=\"paper\"><canvas></canvas><i></i><button>Clear</button></div>"},js:el => {
  const c = q(el, 'canvas'),
    x = pen(c);
  x.strokeStyle = tint(el, 'a');
  x.lineWidth = 4;
  let l;
  const line = p => {
    x.beginPath();
    x.moveTo(l.x, l.y);
    x.lineTo(p.x, p.y);
    x.stroke();
    l = p;
  };
  drag(c, line, null, p => {
    l = p;
    line(p);
  });
  q(el, 'button').onclick = () => x.clearRect(0, 0, x.w, x.h);
}},
{...{"id":"theater-seats","cat":"inputs","name":"Pick Your Seats","ar":"اختر مقعدك","how":"tap","css":".g {\n  display: grid;\n  gap: 7px;\n}\n.w {\n  display: flex;\n  gap: 7px;\n  justify-content: center;\n}\nbutton {\n  width: 28px;\n  height: 27px;\n  border-radius: 9px 9px 5px 5px;\n  background: var(--a);\n  transition: 0.2s cubic-bezier(0.3, 1.6, 0.5, 1);\n}\n.on {\n  background: var(--b);\n  transform: translateY(-3px) scale(1.1);\n}\nbutton:disabled {\n  background: var(--l);\n  cursor: default;\n}\n.s {\n  width: 200px;\n  height: 10px;\n  border-radius: 50%/100% 100% 0 0;\n  background: var(--i);\n  margin: 0 auto 12px;\n}\np {\n  text-align: center;\n  font-weight: 700;\n  margin-top: 10px;\n  height: 20px;\n}","html":"<div>\n  <i class=\"s\"></i>\n  <div class=\"g\"></div>\n  <p></p>\n</div>"},js:el => {
  const T = new Set(['A3', 'B2', 'B6', 'C5', 'D1', 'D2']),
    S = new Set(['C3', 'C4']);
  q(el, '.g').innerHTML = [6, 7, 8, 7]
    .map(
      (n, r) =>
        `<div class="w">${rep(n, i => {
          const k = 'ABCD'[r] + (i + 1);
          return `<button aria-label="Seat ${k}" ${T.has(k) ? 'disabled' : ''} class="${S.has(k) ? 'on' : ''}" aria-pressed="${S.has(k)}" data-k="${k}"></button>`;
        })}</div>`,
    )
    .join('');
  const say = () => (q(el, 'p').textContent = [...S].sort().join(', ') || 'No seats yet');
  say();
  qa(el, 'button:not(:disabled)').forEach(b =>
    flip(b, on => {
      on ? S.add(b.dataset.k) : S.delete(b.dataset.k);
      say();
    }),
  );
}},
{...{"id":"typing-echo","cat":"inputs","name":"Typing Echo","ar":"صدى الكتابة","how":"type","css":"input {\n  width: 220px;\n  height: 56px;\n  border-radius: 16px;\n  background: var(--p);\n  padding: 0 18px;\n  font-size: 18px;\n  position: relative;\n  z-index: 1;\n}\ns {\n  position: absolute;\n  top: 50%;\n  font-size: 34px;\n  font-weight: 700;\n  color: var(--a);\n  text-decoration: none;\n  pointer-events: none;\n}","html":"<input aria-label=\"Type here\" placeholder=\"Type here\">"},js:el => {
  q(el, 'input').oninput = e => {
    if (!e.data) return;
    const s = document.createElement('s');
    s.textContent = e.data.slice(-1);
    s.style.left = el.clientWidth / 2 - 90 + Math.min(170, e.target.value.length * 10) + 'px';
    el.append(s);
    s.animate(
      [
        { transform: 'translateY(-20px)', opacity: 1 },
        { transform: `translate(${rnd(-40, 40)}px,-110px) rotate(${rnd(-50, 50)}deg)`, opacity: 0 },
      ],
      { duration: 900, easing: 'ease-out' },
    ).onfinish = () => s.remove();
  };
}},
{...{"id":"wheel-picker","cat":"inputs","name":"Wheel Picker","ar":"منتقي العجلة","how":"scroll","css":".w {\n  display: flex;\n  position: relative;\n  height: 150px;\n  padding: 0 14px;\n  -webkit-mask: linear-gradient(transparent, #000 40% 60%, transparent);\n  mask: linear-gradient(transparent, #000 40% 60%, transparent);\n}\ni {\n  position: absolute;\n  inset: 52px 0;\n  border-radius: 14px;\n  background: var(--p);\n}\nul {\n  list-style: none;\n  margin: 0;\n  padding: 52px 0;\n  width: 76px;\n  height: 150px;\n  overflow-y: auto;\n  scroll-snap-type: y mandatory;\n  scrollbar-width: none;\n  position: relative;\n}\nli {\n  height: 46px;\n  display: grid;\n  place-items: center;\n  scroll-snap-align: center;\n  font-size: 27px;\n  font-weight: 700;\n}","html":"<div class=\"w\"><i></i><ul tabindex=\"0\" aria-label=\"Hour\"><li>1</li><li>2</li><li>3</li><li>4</li><li>5</li><li>6</li><li>7</li><li>8</li><li>9</li><li>10</li><li>11</li><li>12</li></ul><ul tabindex=\"0\" aria-label=\"Minute\"><li>00</li><li>05</li><li>10</li><li>15</li><li>20</li><li>25</li><li>30</li><li>35</li><li>40</li><li>45</li><li>50</li><li>55</li></ul></div>"},js:el => {
  qa(el, 'ul').forEach((u, i) => (u.scrollTop = 46 * [8, 6][i]));
}},
{...{"id":"birthday-candles","cat":"kitchen","name":"Birthday Candles","ar":"شموع الميلاد","how":"tap","css":"button {\n  position: absolute;\n  top: 26px;\n  width: 36px;\n  height: 74px;\n}\nbutton::before {\n  content: \"\";\n  position: absolute;\n  left: 13px;\n  top: 30px;\n  width: 10px;\n  height: 44px;\n  border-radius: 3px;\n  background: repeating-linear-gradient(\n    -45deg,\n    var(--p) 0 6px,\n    var(--b) 6px 12px\n  );\n}\nbutton i {\n  position: absolute;\n  left: 10px;\n  top: 4px;\n  width: 16px;\n  height: 24px;\n  border-radius: 50% 50% 50% 50%/65% 65% 35% 35%;\n  background: var(--b);\n  transform-origin: 50% 100%;\n  animation: f 0.4s infinite alternate;\n  transition: scale 0.2s;\n}\n@keyframes f {\n  to {\n    transform: scale(0.85, 1.12) skewX(5deg);\n  }\n}\n.off i {\n  scale: 0;\n}\nbutton::after {\n  content: \"\";\n  position: absolute;\n  left: 16px;\n  top: 20px;\n  width: 5px;\n  height: 5px;\n  border-radius: 50%;\n  background: var(--i);\n  opacity: 0;\n}\n.off::after {\n  animation: s 0.9s;\n}\n@keyframes s {\n  0% {\n    opacity: 0.8;\n  }\n  to {\n    opacity: 0;\n    transform: translateY(-30px) scale(4);\n  }\n}","html":"<div class=\"scene\">\n  <svg viewBox=\"0 0 320 220\">\n    <rect class=\"fa\" x=\"60\" y=\"98\" width=\"200\" height=\"98\" rx=\"14\" />\n    <path\n      class=\"fp\"\n      d=\"M60 112q0-14 14-14h172q14 0 14 14v14q-14 18-28 0-14 22-29 0-14 14-28 0-14 24-29 0-14 14-29 0-14 20-29 0-14 14-28 0z\"\n    />\n    <path class=\"fi\" d=\"M44 196h232v8H44z\" />\n  </svg>\n</div>"},js:el => {
  const s = q(el, '.scene');
  s.insertAdjacentHTML(
    'beforeend',
    rep(5, i => `<button aria-label="Candle ${i + 1}" style="left:${68 + i * 37}px"><i></i></button>`),
  );
  const B = qa(s, 'button');
  B.forEach(
    b =>
      (b.onclick = () => {
        b.classList.toggle('off');
        if (B.every(x => x.classList.contains('off'))) {
          burst(s, 160, 70, { n: 30, far: 120 });
          setTimeout(() => B.forEach(x => x.classList.remove('off')), 1500);
        }
      }),
  );
}},
{...{"id":"blender-whirl","cat":"kitchen","name":"Blender","ar":"خلاط","how":"hold","css":".on .j {\n  animation: j 0.08s infinite alternate;\n}\n@keyframes j {\n  from {\n    transform: translateX(-1.5px);\n  }\n  to {\n    transform: translateX(1.5px);\n  }\n}\n.f > * {\n  transform-box: fill-box;\n  transform-origin: center;\n  transition: 0.4s;\n  opacity: calc(1 - var(--v, 0));\n}\n.on .f > * {\n  animation: f 0.35s linear infinite;\n}\n@keyframes f {\n  to {\n    transform: translate(0, 0) rotate(360deg);\n  }\n}\n.l {\n  opacity: var(--v, 0);\n}\n.w {\n  transform-origin: 160px 60px;\n}\n.b2 {\n  transition: 0.2s;\n}\n.on .b2 {\n  fill: var(--b);\n}","html":"<button class=\"scene\" aria-label=\"Hold to blend\">\n  <svg viewBox=\"0 0 320 220\">\n    <g class=\"j\">\n      <path class=\"fp\" opacity=\".75\" d=\"M112 30h96l-12 104h-72z\" />\n      <path class=\"l fa\" d=\"M116 62q22 14 44 0t44 0l-9 72h-70z\" />\n      <g class=\"f\">\n        <circle class=\"fa\" cx=\"140\" cy=\"112\" r=\"15\" />\n        <circle class=\"fb\" cx=\"172\" cy=\"116\" r=\"14\" />\n        <path class=\"fi\" d=\"M150 76h20v20h-20z\" />\n        <circle class=\"fa\" cx=\"184\" cy=\"84\" r=\"11\" />\n        <circle class=\"fb\" cx=\"134\" cy=\"80\" r=\"11\" />\n      </g>\n      <rect class=\"fi\" x=\"106\" y=\"18\" width=\"108\" height=\"14\" rx=\"6\" />\n      <path class=\"fi\" d=\"m150 130 10-8 10 8-10 4z\" />\n    </g>\n    <path class=\"fi\" d=\"M118 138h84l14 56H104z\" />\n    <circle class=\"b2 fp\" cx=\"160\" cy=\"170\" r=\"10\" />\n  </svg>\n</button>"},js:el => {
  const b = q(el, 'button');
  let v = 0,
    on = 0;
  const s = k => {
    if (k && v >= 1) v = 0;
    on = k;
    b.classList.toggle('on', k);
  };
  b.onpointerdown = () => s(true);
  b.onpointerup = b.onpointerleave = b.onkeyup = () => s(false);
  b.onkeydown = e => {
    if (e.key === ' ' && !on) s(true);
  };
  loop(
    el,
    dt => {
      if (on) v = Math.min(1, v + dt * 0.6);
      b.style.setProperty('--v', v);
    },
    1,
  );
}},
{...{"id":"egg-crack","cat":"kitchen","name":"Crack an Egg","ar":"كسر البيضة","how":"tap","css":".t,\n.u {\n  transition: 0.35s;\n}\n.on .t {\n  transform: translate(-34px, -24px) rotate(-38deg);\n  transform-origin: 160px 60px;\n}\n.on .u {\n  transform: translate(34px, -24px) rotate(38deg);\n  transform-origin: 160px 60px;\n}\n.e {\n  transform: translateY(-70px) scale(0);\n  transform-origin: 160px 160px;\n  opacity: 0;\n}\n.on .e {\n  transform: none;\n  opacity: 1;\n  transition: 0.45s 0.15s cubic-bezier(0.3, 1.5, 0.5, 1);\n}\n.t path,\n.u path {\n  stroke: var(--a);\n  stroke-width: 1;\n}\n.k {\n  stroke-dasharray: 130;\n  stroke-dashoffset: 131;\n  opacity: 0;\n}\n.c1 .k {\n  stroke-dashoffset: 0;\n  opacity: 1;\n  transition: stroke-dashoffset 0.2s;\n}\n.c1:not(.on) .z {\n  animation: z 0.15s 2;\n}\n@keyframes z {\n  50% {\n    transform: rotate(6deg);\n  }\n}\n.z {\n  transform-origin: 160px 90px;\n}","html":"<button class=\"scene\" aria-label=\"Crack\">\n  <svg viewBox=\"0 0 320 220\">\n    <g class=\"e\">\n      <path class=\"fp\" d=\"M96 170q-10-22 24-24 10-20 44-14 36-8 48 12 30 4 16 26-10 18-62 16-62 4-70-16z\" />\n      <ellipse class=\"fb\" cx=\"162\" cy=\"156\" rx=\"26\" ry=\"16\" />\n    </g>\n    <g class=\"z\">\n      <g class=\"t\">\n        <path class=\"fa\" d=\"M160 24c-26 0-42 34-42 58l12 8 10-10 10 12 10-10z\" />\n        <path class=\"fa\" d=\"M118 82c0 28 18 40 42 40V82l-10 10-10-12-10 10z\" />\n      </g>\n      <g class=\"u\"><path class=\"fa\" d=\"M160 24c26 0 42 34 42 58 0 28-18 40-42 40z\" /></g>\n      <path class=\"k\" d=\"M120 84l14 8 10-14 14 14 12-12 12 10 18-8\" />\n    </g>\n  </svg>\n</button>"},js:el => {
  const b = q(el, 'button');
  let n = 0;
  b.onclick = () => {
    n = (n + 1) % 3;
    b.classList.toggle('c1', n > 0);
    b.classList.toggle('on', n > 1);
  };
}},
{...{"id":"fortune-cookie","cat":"kitchen","name":"Fortune Cookie","ar":"بسكويت الحظ","how":"tap","css":"button {\n  position: absolute;\n  inset: 0;\n  width: 100%;\n}\n.l,\n.r {\n  transition: 0.5s cubic-bezier(0.3, 1.4, 0.5, 1);\n}\n.on .l {\n  transform: translate(-62px, 8px) rotate(-24deg);\n  transform-origin: 130px 110px;\n}\n.on .r {\n  transform: translate(62px, 8px) rotate(24deg);\n  transform-origin: 190px 110px;\n}\np {\n  position: absolute;\n  left: 50%;\n  top: 92px;\n  translate: -50%;\n  background: var(--p);\n  padding: 8px 14px;\n  white-space: nowrap;\n  font-size: 14px;\n  font-weight: 600;\n  transform: scaleX(0);\n  transition: 0.4s;\n  border-radius: 3px;\n}\n.on p {\n  transform: none;\n  transition: 0.4s 0.2s;\n}","html":"<button class=\"scene\" style=\"inset: auto\">\n  <svg viewBox=\"0 0 320 220\">\n    <path class=\"l fb\" d=\"M160 66q-70-6-76 62 24 24 50 4 4-14 26-14l-8-16 8-14z\" />\n    <path class=\"r fb\" d=\"M160 66q70-6 76 62-24 24-50 4-4-14-26-14l-8-16 8-14z\" />\n  </svg>\n  <p></p>\n</button>"},js:el => {
  const F = [
    'A good idea is on its way',
    'Say yes to the next trip',
    'Your patience pays off soon',
    'Call an old friend today',
    'Small steps, long road',
  ];
  let n = (Math.random() * 5) | 0;
  const b = q(el, 'button'),
    p = q(el, 'p');
  b.setAttribute('aria-label', 'Open the cookie');
  p.textContent = F[n];
  b.onclick = () => {
    if (!b.classList.toggle('on')) setTimeout(() => (p.textContent = F[(n = (n + 1) % 5)]), 400);
  };
}},
{...{"id":"fruit-slice","cat":"kitchen","name":"Slice the Fruit","ar":"قطّع الفاكهة","how":"tap","css":"button {\n  position: absolute;\n  inset: 0;\n}\n.f {\n  transition: 0.4s cubic-bezier(0.3, 1.4, 0.5, 1);\n}\n.on .x {\n  transform: translateX(-40px) rotate(-14deg);\n  transform-origin: 110px 150px;\n}\n.on .y {\n  transform: translateX(40px) rotate(14deg);\n  transform-origin: 210px 150px;\n}\n.in {\n  opacity: 0;\n  transition: 0.05s 0.08s;\n}\n.on .in {\n  opacity: 1;\n}\n.k {\n  transform: translateY(-122px);\n  transition: 0.35s;\n}\n.cut .k {\n  animation: k 0.35s ease-in;\n}\n@keyframes k {\n  45% {\n    transform: translateY(30px);\n  }\n}","html":"<button class=\"scene\" aria-label=\"Slice\">\n  <svg viewBox=\"0 0 320 220\">\n    <g class=\"f x\">\n      <path class=\"fa\" d=\"M160 46a64 64 0 0 0 0 128z\" />\n      <path stroke=\"var(--p)\" stroke-width=\"7\" opacity=\".5\" d=\"M116 92q-10 18-4 38\" />\n      <g class=\"in\">\n        <path class=\"fp\" d=\"M160 46a30 64 0 0 1 0 128 30 64 0 0 1 0-128z\" />\n        <path class=\"fb\" d=\"M160 54a24 56 0 0 1 0 112 24 56 0 0 1 0-112z\" />\n        <path stroke=\"var(--p)\" d=\"M160 56v108M138 88l44 44M182 88l-44 44\" />\n      </g>\n    </g>\n    <g class=\"f y\">\n      <path class=\"fa\" d=\"M160 46a64 64 0 0 1 0 128z\" />\n      <path fill=\"#2f8f4e\" stroke=\"none\" d=\"M162 48q10-28 46-24-8 30-46 24z\" />\n    </g>\n    <g class=\"k\">\n      <path class=\"fp\" stroke=\"var(--i)\" style=\"stroke: var(--i)\" d=\"M152 40h16v110q-16-6-16-30z\" />\n      <path class=\"fi\" d=\"M150 0h20v42h-20z\" />\n    </g>\n  </svg>\n</button>"},js:el => {
  const b = q(el, 'button');
  b.onclick = () => {
    if (b.classList.contains('on')) {
      b.classList.remove('on', 'cut');
      return;
    }
    b.classList.add('cut');
    setTimeout(() => b.classList.add('on'), calm() ? 0 : 150);
  };
}},
{...{"id":"honey-dipper","cat":"kitchen","name":"Honey Dipper","ar":"ملعقة العسل","how":"drag","css":"canvas {\n  cursor: grab;\n}","html":"<canvas></canvas>"},js:el => {
  const c = q(el, 'canvas'),
    x = pen(c),
    Y = tint(el, 'b'),
    A = tint(el, 'a'),
    I = tint(el, 'i'),
    P = tint(el, 'p'),
    W = x.w,
    H = x.h;
  let X = W / 2,
    y = 60,
    D = [],
    pile = 0,
    tx = X,
    ty = 60;
  const mv = p => {
    tx = p.x;
    ty = clamp(p.y, 30, 100);
  };
  hover(c, mv);
  drag(c, mv);
  loop(
    el,
    (dt, t) => {
      X += (tx - X) * 0.15;
      y += (ty - y) * 0.15;
      D.unshift(X);
      if (D.length > 60) D.pop();
      const g = H - 26;
      pile = Math.min(1, pile + dt * 0.05);
      x.clearRect(0, 0, W, H);
      x.fillStyle = P;
      x.beginPath();
      x.ellipse(W / 2, g + 6, 108, 13, 0, 0, 7);
      x.fill();
      x.fillStyle = Y;
      x.beginPath();
      x.ellipse(W / 2, g + 2, 26 + pile * 60, 5 + pile * 5, 0, 0, 7);
      x.fill();
      x.beginPath();
      for (let i = 0; i <= 30; i++) {
        const k = i / 30,
          xx = (D[(k * (D.length - 1)) | 0] ?? X) + Math.sin(k * 14 - t * 9) * k * k * 7;
        x.lineTo(xx, y + 30 + (g - y - 28) * k);
      }
      x.strokeStyle = Y;
      x.lineWidth = 8;
      x.stroke();
      x.strokeStyle = A;
      x.lineWidth = 9;
      x.beginPath();
      x.moveTo(X, y);
      x.lineTo(X + 34, y - 90);
      x.stroke();
      x.fillStyle = Y;
      x.beginPath();
      x.ellipse(X, y + 12, 24, 27, 0, 0, 7);
      x.fill();
      x.strokeStyle = I;
      x.lineWidth = 4;
      for (let i = -2; i < 3; i++) {
        const w = Math.sqrt(1 - (i / 3) ** 2) * 19;
        x.beginPath();
        x.moveTo(X - w, y + 12 + i * 9);
        x.lineTo(X + w, y + 12 + i * 9);
        x.stroke();
      }
    },
    1,
  );
}},
{...{"id":"kettle-whistle","cat":"kitchen","name":"Kettle","ar":"غلاية","how":"tap","css":".on .k {\n  animation: k 0.12s infinite alternate;\n}\n@keyframes k {\n  from {\n    transform: rotate(-1.2deg);\n  }\n  to {\n    transform: rotate(1.2deg);\n  }\n}\n.k {\n  transform-origin: 150px 170px;\n}\n.v {\n  opacity: 0;\n  transition: 0.4s;\n}\n.on .v {\n  opacity: 1;\n  transition: 0.5s 0.5s;\n}\n.v circle {\n  animation: v 1s infinite;\n}\n.v circle:nth-child(2) {\n  animation-delay: 0.33s;\n}\n.v circle:nth-child(3) {\n  animation-delay: 0.66s;\n}\n@keyframes v {\n  from {\n    transform: translate(0, 0) scale(0.3);\n  }\n  to {\n    transform: translate(46px, -40px) scale(1.6);\n    opacity: 0;\n  }\n}\n.v circle {\n  transform-box: fill-box;\n}\n.h {\n  opacity: 0.2;\n  transition: 0.3s;\n}\n.on .h {\n  opacity: 1;\n}","html":"<button class=\"scene\" role=\"switch\" aria-checked=\"false\" aria-label=\"Boil\">\n  <svg viewBox=\"0 0 320 220\">\n    <g class=\"v fp\">\n      <circle cx=\"228\" cy=\"72\" r=\"11\" />\n      <circle cx=\"228\" cy=\"72\" r=\"11\" />\n      <circle cx=\"228\" cy=\"72\" r=\"11\" />\n    </g>\n    <g class=\"k\">\n      <path class=\"fa\" d=\"M96 172q-10-84 54-84t54 84z\" />\n      <path stroke=\"var(--a)\" stroke-width=\"16\" d=\"M190 128q20-8 28-42\" />\n      <path stroke-width=\"9\" d=\"M106 98q0-54 44-54t44 54\" />\n      <circle class=\"fb\" cx=\"150\" cy=\"84\" r=\"8\" />\n    </g>\n    <rect class=\"fi\" x=\"76\" y=\"174\" width=\"148\" height=\"10\" rx=\"5\" />\n    <g class=\"h fb\"><path d=\"M110 206l8-16 8 16zM142 206l8-16 8 16zM174 206l8-16 8 16z\" /></g>\n  </svg>\n</button>"},js:el => flip(q(el, 'button'))},
{...{"id":"pancake-flip","cat":"kitchen","name":"Pancake Flip","ar":"اقلب الفطيرة","how":"tap","css":"canvas {\n  cursor: pointer;\n}","html":"<canvas></canvas>"},js:el => {
  const c = q(el, 'canvas'),
    x = pen(c),
    A = tint(el, 'a'),
    Y = tint(el, 'b'),
    I = tint(el, 'i'),
    P = tint(el, 'p'),
    X = x.w / 2 - 24,
    G = 164;
  let y = 0,
    v = 0,
    r = 0,
    w = 0,
    n = 0,
    k = 0;
  c.onpointerdown = () => {
    if (!y) {
      v = 330;
      w = rnd(1, 2.6) * 3.14;
      k = 1;
    }
  };
  loop(
    el,
    dt => {
      k *= 0.86;
      if (y || v) {
        y += v * dt;
        v -= 560 * dt;
        r += w * dt;
        if (y <= 0) {
          y = v = 0;
          const f = Math.round(r / 3.1416);
          n = Math.abs(r - f * 3.1416) < 0.6 ? n + 1 : 0;
          r = f * 3.1416;
        }
      }
      x.clearRect(0, 0, x.w, x.h);
      const T = -k * 10;
      x.save();
      x.translate(0, T);
      x.fillStyle = I;
      x.beginPath();
      x.roundRect(X - 74, G, 148, 18, [2, 2, 14, 14]);
      x.fill();
      x.beginPath();
      x.roundRect(X + 70, G + 2, 92, 12, 6);
      x.fill();
      x.restore();
      x.save();
      x.translate(X, G - 8 - y + (y ? 0 : T));
      x.rotate(r);
      x.fillStyle = Math.cos(r) > 0 ? A : Y;
      x.beginPath();
      x.roundRect(-54, -8, 108, 16, 8);
      x.fill();
      x.fillStyle = Math.cos(r) > 0 ? Y : A;
      x.beginPath();
      x.roundRect(-54, 0, 108, 8, [0, 0, 8, 8]);
      x.fill();
      x.restore();
      x.fillStyle = I;
      x.font = '700 24px "Readex Pro Variable",system-ui';
      x.fillText(n, 18, 36);
    },
    1,
  );
}},
{...{"id":"pizza-builder","cat":"kitchen","name":"Pizza Builder","ar":"اصنع البيتزا","how":"tap","css":".p {\n  position: absolute;\n  inset: 14px 128px 14px 0;\n  width: 192px;\n  height: 192px;\n}\n.b {\n  position: absolute;\n  right: 8px;\n  top: 22px;\n  display: grid;\n  gap: 8px;\n}\n.b button {\n  width: 96px;\n  height: 52px;\n  border-radius: 14px;\n  background: var(--p);\n  font-weight: 600;\n  font-size: 14px;\n}\n.t > * {\n  animation: t 0.4s cubic-bezier(0.3, 1.6, 0.5, 1);\n  transform-box: fill-box;\n  transform-origin: center;\n}\n@keyframes t {\n  from {\n    transform: scale(3);\n    opacity: 0;\n  }\n}","html":"<div class=\"scene\">\n  <svg class=\"p\" viewBox=\"0 0 200 200\" style=\"inset: 14px auto auto 14px; width: 192px; height: 192px\">\n    <circle fill=\"#d99a4e\" stroke=\"none\" cx=\"100\" cy=\"100\" r=\"96\" />\n    <circle fill=\"#f6c945\" stroke=\"none\" cx=\"100\" cy=\"100\" r=\"80\" />\n    <g class=\"t\"></g>\n  </svg>\n  <div class=\"b\">\n    <button>Pepperoni</button>\n    <button>Olives</button>\n    <button>Basil</button>\n  </div>\n</div>"},js:el => {
  const g = q(el, '.t'),
    S = [
      '<circle fill="#cf3a24" stroke="none" cx="X" cy="Y" r="12"/>',
      '<circle fill="none" stroke="#1c1a22" stroke-width="5" cx="X" cy="Y" r="6"/>',
      '<ellipse fill="#2f8f4e" stroke="none" cx="X" cy="Y" rx="13" ry="7"/>',
    ];
  let n = 0;
  const add = i => {
    if (n > 34) {
      g.innerHTML = '';
      n = 0;
    }
    for (let k = 0; k < 4; k++) {
      const a = n * 2.4,
        r = 16 + Math.sqrt(n) * 10.5;
      n++;
      g.insertAdjacentHTML(
        'beforeend',
        S[i].replace('X', 100 + Math.cos(a) * r).replace('Y', 100 + Math.sin(a) * r),
      );
    }
  };
  add(0);
  qa(el, 'button').forEach((b, i) => (b.onclick = () => add(i)));
}},
{...{"id":"popcorn-pop","cat":"kitchen","name":"Popcorn","ar":"فشار","how":"tap","css":".b {\n  position: absolute;\n  left: 110px;\n  bottom: 16px;\n  width: 100px;\n  height: 96px;\n  background: repeating-linear-gradient(\n    90deg,\n    var(--a) 0 20px,\n    var(--p) 20px 40px\n  );\n  clip-path: polygon(0 0, 100% 0, 86% 100%, 14% 100%);\n  z-index: 2;\n}\nbutton {\n  position: absolute;\n  inset: 0;\n  width: 100%;\n}\ni.k {\n  position: absolute;\n  width: 24px;\n  height: 22px;\n  background:\n    radial-gradient(circle at 30% 34%, var(--p) 8px, transparent 9px),\n    radial-gradient(circle at 70% 34%, var(--p) 8px, transparent 9px),\n    radial-gradient(circle at 50% 72%, var(--p) 8px, transparent 9px),\n    radial-gradient(circle, var(--b) 5px, transparent 6px);\n  filter: drop-shadow(0 1px 1px #0004);\n}","html":"<div class=\"scene\">\n  <button aria-label=\"Pop\"></button>\n  <i class=\"b\"></i>\n</div>"},js:el => {
  const s = q(el, '.scene');
  let n = 0;
  const put = (X, Y) => {
    const k = document.createElement('i');
    k.className = 'k';
    k.style.cssText = `left:${X}px;top:${Y}px;pointer-events:none`;
    s.append(k);
    return k;
  };
  for (let i = 0; i < 9; i++) put(106 + (i % 5) * 19 + (i > 4 ? 10 : 0), 88 - (i > 4 ? 15 : 0) + (i % 2) * 4);
  q(el, 'button').onclick = () => {
    for (let i = 0; i < 6; i++) {
      const k = put(148, 80),
        x = rnd(-120, 120);
      k.animate(
        [
          { transform: 'scale(.2)' },
          {
            transform: `translate(${x * 0.6}px,${rnd(-90, -50)}px) rotate(${x * 2}deg)`,
            easing: 'ease-in',
            offset: 0.45,
          },
          { transform: `translate(${x}px,${150}px) rotate(${x * 4}deg)` },
        ],
        { duration: rnd(800, 1200), delay: i * 60, easing: 'ease-out', fill: 'both' },
      ).onfinish = () => k.remove();
    }
  };
}},
{...{"id":"salt-shaker","cat":"kitchen","name":"Salt Shaker","ar":"رشّ الملح","how":"drag","css":"canvas {\n  cursor: grab;\n}","html":"<canvas></canvas>"},js:el => {
  const c = q(el, 'canvas'),
    x = pen(c),
    A = tint(el, 'a'),
    I = tint(el, 'i'),
    P = tint(el, 'p'),
    W = x.w,
    H = x.h;
  let X = W / 2,
    y = 56,
    tx = X,
    ty = y,
    F = [],
    G = new Float32Array(Math.ceil(W / 4)),
    l = 0;
  drag(c, p => {
    tx = p.x;
    ty = clamp(p.y, 30, 130);
    l += Math.abs(p.my) + Math.abs(p.mx) * 0.5;
  });
  loop(
    el,
    dt => {
      X += (tx - X) * 0.3;
      y += (ty - y) * 0.3;
      while (l > 5) {
        l -= 5;
        F.push({ x: X + rnd(-14, 14), y: y + 40, v: rnd(20, 90), u: rnd(-20, 20) });
      }
      F = F.filter(f => {
        f.v += 500 * dt;
        f.y += f.v * dt;
        f.x += f.u * dt;
        const k = clamp((f.x / 4) | 0, 1, G.length - 2);
        if (f.y > H - 18 - G[k]) {
          const n = G[k - 1] < G[k] ? k - 1 : G[k + 1] < G[k] ? k + 1 : k;
          G[n] = Math.min(60, G[n] + 1.4);
          return 0;
        }
        return 1;
      });
      x.clearRect(0, 0, W, H);
      x.fillStyle = A;
      x.fillRect(0, H - 18, W, 18);
      x.fillStyle = P;
      G.forEach((h, i) => h && x.fillRect(i * 4, H - 18 - h, 4.5, h));
      F.forEach(f => x.fillRect(f.x, f.y, 4, 4));
      x.save();
      x.translate(X, y);
      x.rotate(3.1416 + clamp((tx - X) * 0.02, -0.5, 0.5));
      x.fillStyle = I;
      x.beginPath();
      x.roundRect(-20, -40, 40, 18, [16, 16, 0, 0]);
      x.fill();
      x.fillStyle = P;
      x.beginPath();
      x.moveTo(-20, -22);
      x.lineTo(20, -22);
      x.lineTo(26, 40);
      x.lineTo(-26, 40);
      x.fill();
      x.fillStyle = A;
      x.fillRect(-23, 6, 46, 14);
      x.restore();
    },
    1,
  );
}},
{...{"id":"scoop-stack","cat":"kitchen","name":"Scoop Stack","ar":"كرات الآيس كريم","how":"tap","css":".c {\n  position: absolute;\n  left: 128px;\n  bottom: 12px;\n}\n.s {\n  position: absolute;\n  left: 124px;\n  width: 72px;\n  height: 56px;\n  border-radius: 36px 36px 20px 20px;\n  background: var(--c);\n  animation: d 0.45s cubic-bezier(0.3, 1.5, 0.5, 1);\n}\n.s::after {\n  content: \"\";\n  position: absolute;\n  bottom: -6px;\n  left: 8px;\n  width: 14px;\n  height: 14px;\n  border-radius: 50%;\n  background: inherit;\n  box-shadow:\n    20px 2px var(--c),\n    40px -1px var(--c);\n}\n@keyframes d {\n  from {\n    translate: 0 -120px;\n  }\n  60% {\n    translate: 0 0;\n    scale: 1.15 0.8;\n  }\n}\n.w {\n  animation: w 1s infinite alternate ease-in-out;\n  transform-origin: 50% 100%;\n}\n@keyframes w {\n  from {\n    rotate: -2deg;\n  }\n  to {\n    rotate: 2deg;\n  }\n}\nbutton {\n  position: absolute;\n  inset: 0;\n  width: 100%;\n}","html":"<div class=\"scene w\">\n  <svg class=\"c\" viewBox=\"0 0 64 84\" style=\"width: 64px; height: 84px; inset: auto auto 12px 128px\">\n    <path fill=\"#d99a4e\" stroke=\"none\" d=\"M0 0h64L32 84z\" />\n    <path stroke=\"#1c1a2233\" stroke-width=\"3\" d=\"M12 0 40 62M34 0l16 36M52 0 24 62M30 0 14 36\" />\n  </svg>\n  <button aria-label=\"Add a scoop\"></button>\n</div>"},js:el => {
  const s = q(el, '.scene');
  let n = 0;
  const add = () => {
    if (n === 4) {
      qa(el, '.s').forEach(x => x.remove());
      n = 0;
    }
    const i = document.createElement('i');
    i.className = 's';
    i.style.cssText = `bottom:${78 + n * 32}px;--c:${['var(--a)', 'var(--p)', 'var(--b)', 'var(--i)'][n]};z-index:${n}`;
    s.insertBefore(i, q(el, 'button'));
    n++;
  };
  add();
  q(el, 'button').onclick = add;
  q(el, 'button').style.zIndex = 9;
}},
{...{"id":"soup-stir","cat":"kitchen","name":"Stir the Soup","ar":"حرّك الحساء","how":"drag","css":"canvas {\n  cursor: grab;\n}","html":"<canvas></canvas>"},js:el => {
  const c = q(el, 'canvas'),
    x = pen(c),
    A = tint(el, 'a'),
    Y = tint(el, 'b'),
    I = tint(el, 'i'),
    P = tint(el, 'p'),
    X = x.w / 2,
    Z = x.h / 2,
    R = 92;
  let w = 0.6,
    a = 0,
    l;
  const B = Array.from({ length: 14 }, (_, i) => ({ a: i * 2.4, r: 16 + i * 4.4, k: i % 3 }));
  let s = { x: 40, y: 0 };
  const mv = p => {
    s = { x: p.x - X, y: p.y - Z };
    const d = Math.hypot(s.x, s.y);
    if (d > 74) {
      s.x *= 74 / d;
      s.y *= 74 / d;
    }
    const n = Math.atan2(s.y, s.x);
    if (l !== undefined) {
      let e = n - l;
      e = Math.atan2(Math.sin(e), Math.cos(e));
      w = clamp(w + e * 0.8, -9, 9);
    }
    l = n;
  };
  hover(c, mv, () => (l = undefined));
  drag(c, mv);
  loop(
    el,
    dt => {
      w *= 0.985;
      x.clearRect(0, 0, x.w, x.h);
      x.fillStyle = P;
      x.beginPath();
      x.arc(X, Z, R + 12, 0, 7);
      x.fill();
      x.fillStyle = A;
      x.beginPath();
      x.arc(X, Z, R, 0, 7);
      x.fill();
      a += w * dt;
      x.strokeStyle = Y;
      x.globalAlpha = 0.5;
      x.lineWidth = 4;
      for (let i = 0; i < 3; i++) {
        x.beginPath();
        for (let k = 0; k < 24; k++) {
          const r = 10 + k * 3.2,
            u = a + i * 2.1 - k * 0.05 * w;
          x.lineTo(X + Math.cos(u) * r, Z + Math.sin(u) * r);
        }
        x.stroke();
      }
      x.globalAlpha = 1;
      B.forEach(b => {
        b.a += w * dt * (1.4 - b.r / 100);
        const u = X + Math.cos(b.a) * b.r,
          v = Z + Math.sin(b.a) * b.r;
        x.fillStyle = [Y, P, I][b.k];
        x.beginPath();
        b.k ? x.arc(u, v, b.k === 1 ? 7 : 4, 0, 7) : x.roundRect(u - 7, v - 7, 14, 14, 4);
        x.fill();
      });
      x.strokeStyle = I;
      x.lineWidth = 9;
      x.beginPath();
      x.moveTo(X + s.x, Z + s.y);
      x.lineTo(X + s.x * 0.4 + 96, Z + s.y * 0.4 - 110);
      x.stroke();
      x.fillStyle = I;
      x.beginPath();
      x.ellipse(X + s.x, Z + s.y, 17, 12, -0.8, 0, 7);
      x.fill();
    },
    1,
  );
}},
{...{"id":"sushi-belt","cat":"kitchen","name":"Sushi Belt","ar":"حزام السوشي","how":"hover","css":".b {\n  position: absolute;\n  left: 0;\n  right: 0;\n  top: 120px;\n  height: 26px;\n  background: repeating-linear-gradient(\n    100deg,\n    var(--i) 0 36px,\n    color-mix(in oklab, var(--i) 86%, var(--p)) 36px 72px\n  );\n  animation: b 3s linear infinite;\n}\n@keyframes b {\n  to {\n    background-position-x: -73px;\n  }\n}\n.t {\n  position: absolute;\n  top: 44px;\n  left: 0;\n  display: flex;\n  animation: t 12s linear infinite;\n}\n@keyframes t {\n  to {\n    transform: translateX(-520px);\n  }\n}\n.t svg {\n  width: 104px;\n  height: 84px;\n  padding: 0 6px;\n  transition: translate 0.25s;\n  flex: none;\n}\n.t svg:hover {\n  translate: 0 -16px;\n}\n.fidget:hover * {\n  animation-play-state: paused;\n}\ndiv {\n  width: 100%;\n  height: 220px;\n  position: relative;\n  overflow: hidden;\n}\n.t {\n  overflow: visible;\n  height: auto;\n  width: max-content;\n}","html":"<div>\n  <i class=\"b\"></i>\n  <i class=\"t\"></i>\n</div>"},js:el => {
  const S = [
    '<rect class="fp" x="22" y="34" width="56" height="26" rx="12"/><path class="fa" d="M16 38q4-20 34-20t34 20q-34-8-68 0z"/><path stroke="var(--p)" stroke-width="2.5" d="m38 22-4 12M54 20l-4 13"/>',
    '<rect class="fi" x="28" y="18" width="44" height="42" rx="6"/><ellipse class="fp" cx="50" cy="20" rx="22" ry="9"/><ellipse class="fb" cx="50" cy="20" rx="9" ry="4"/>',
    '<path class="fp" d="M50 10 80 60H20z"/><path class="fi" d="M38 38h24v22H38z"/>',
    '<rect class="fp" x="22" y="34" width="56" height="26" rx="12"/><path class="fb" d="M16 26h68v14H16z"/><path class="fi" d="M44 24h12v36H44z"/>',
    '<rect class="fi" x="16" y="24" width="32" height="36" rx="5"/><ellipse class="fa" cx="32" cy="25" rx="16" ry="7"/><rect class="fi" x="52" y="24" width="32" height="36" rx="5"/><ellipse class="fa" cx="68" cy="25" rx="16" ry="7"/>',
  ];
  q(el, '.t').innerHTML = rep(
    10,
    i => `<svg viewBox="0 0 100 76">${S[i % 5]}<path class="fp" d="M8 62h84l-10 12H18z"/></svg>`,
  );
}},
{...{"id":"tea-pour","cat":"kitchen","name":"Pour Tea","ar":"صبّ الشاي","how":"hold","css":".p {\n  transform-origin: 110px 80px;\n  transition: 0.4s;\n}\n.on .p {\n  transform: rotate(32deg);\n}\n.s {\n  opacity: 0;\n  transition: 0.2s;\n}\n.on .s {\n  opacity: 1;\n  transition: 0.2s 0.25s;\n}\n.l {\n  transform-box: fill-box;\n  transform-origin: 50% 100%;\n  transform: scaleY(var(--v, 0));\n}\n.v path {\n  opacity: var(--v, 0);\n  animation: v 1.8s infinite ease-in-out alternate;\n}\n@keyframes v {\n  to {\n    transform: translateY(-8px);\n  }\n}","html":"<button class=\"scene\" aria-label=\"Hold to pour\">\n  <svg viewBox=\"0 0 320 220\">\n    <g class=\"p\">\n      <path class=\"fa\" d=\"M60 60h72q14 0 14 20 0 40-50 40T46 80q0-20 14-20z\" />\n      <path stroke=\"var(--a)\" stroke-width=\"13\" d=\"M138 92q26-4 34-28\" />\n      <path stroke=\"var(--a)\" stroke-width=\"9\" d=\"M50 74q-28 2-22 20 6 14 30 8\" />\n      <rect class=\"fi\" x=\"72\" y=\"46\" width=\"48\" height=\"14\" rx=\"7\" />\n      <circle class=\"fi\" cx=\"96\" cy=\"40\" r=\"7\" />\n    </g>\n    <path class=\"s\" stroke=\"var(--b)\" stroke-width=\"7\" d=\"M184 92q14 10 16 70\" />\n    <g class=\"v\" stroke-width=\"3\" stroke=\"var(--p)\">\n      <path d=\"M194 120q-6-8 0-16\" />\n      <path d=\"M216 120q-6-8 0-16\" />\n    </g>\n    <clipPath id=\"c\"><path d=\"M170 134h64l-8 56h-48z\" /></clipPath>\n    <path class=\"fp\" opacity=\".7\" d=\"M170 134h64l-8 56h-48z\" />\n    <g clip-path=\"url(#c)\"><rect class=\"l fb\" x=\"168\" y=\"142\" width=\"70\" height=\"50\" /></g>\n    <rect class=\"fi\" x=\"152\" y=\"190\" width=\"100\" height=\"8\" rx=\"4\" />\n  </svg>\n</button>"},js:el => {
  const b = q(el, 'button');
  let v = 0,
    on = 0;
  const set = k => {
    on = k;
    b.classList.toggle('on', k);
  };
  b.onpointerdown = () => {
    if (v >= 1) v = 0;
    set(true);
  };
  b.onpointerup = b.onpointerleave = () => set(false);
  b.onkeydown = e => {
    if (e.key === ' ' && !on) set(true);
  };
  b.onkeyup = () => set(false);
  loop(
    el,
    dt => {
      if (on) {
        v = Math.min(1, v + dt * 0.5);
        if (v === 1) set(false);
      }
      b.style.setProperty('--v', v);
    },
    1,
  );
}},
{...{"id":"abacus","cat":"loaders","name":"Abacus","ar":"معداد","how":"watch","css":".load {\n  border: solid var(--i);\n  border-width: 0 7px;\n  border-radius: 6px;\n  padding: 6px 0;\n  display: grid;\n  gap: 9px;\n  width: 170px;\n}\nb {\n  display: flex;\n  height: 24px;\n  background: linear-gradient(var(--l) 0 0) 50%/100% 4px no-repeat;\n}\ni {\n  width: 21px;\n  height: 24px;\n  border-radius: 8px;\n  background: var(--a);\n  animation: a 2.6s calc(0.45s - var(--n) * 0.12s) infinite both cubic-bezier(0.6, 0, 0.2, 1);\n}\nb:nth-child(2) i {\n  background: var(--b);\n  animation-duration: 3.2s;\n}\n@keyframes a {\n  0%,\n  15% {\n    transform: none;\n  }\n  45%,\n  60% {\n    transform: translateX(72px);\n  }\n  90%,\n  100% {\n    transform: none;\n  }\n}","html":"<div class=\"load\" role=\"status\" aria-label=\"Loading\"><b style=\"--n:0\"><i style=\"--n:0\"></i><i style=\"--n:1\"></i><i style=\"--n:2\"></i><i style=\"--n:3\"></i></b><b style=\"--n:1\"><i style=\"--n:0\"></i><i style=\"--n:1\"></i><i style=\"--n:2\"></i><i style=\"--n:3\"></i></b><b style=\"--n:2\"><i style=\"--n:0\"></i><i style=\"--n:1\"></i><i style=\"--n:2\"></i><i style=\"--n:3\"></i></b></div>"},js:null},
{...{"id":"bookworm","cat":"loaders","name":"Bookworm","ar":"دودة الكتب","how":"watch","css":".load {\n  display: flex;\n  margin-top: 14px;\n}\ni {\n  width: 30px;\n  height: 30px;\n  margin-left: -5px;\n  border-radius: 50%;\n  background: var(--a);\n  animation: w 0.9s calc(var(--n) * -0.13s) infinite alternate ease-in-out;\n}\ni:nth-child(even) {\n  background: color-mix(in srgb, var(--a) 75%, #000);\n}\ni:last-child {\n  background: radial-gradient(circle at 70% 38%, var(--i) 0 3px, transparent 4px), var(--a);\n  width: 36px;\n  height: 36px;\n  margin-top: -4px;\n}\n@keyframes w {\n  from {\n    transform: translateY(-13px);\n  }\n  to {\n    transform: translateY(11px);\n  }\n}","html":"<div class=\"load\" role=\"status\" aria-label=\"Loading\"><i style=\"--n:0\"></i><i style=\"--n:1\"></i><i style=\"--n:2\"></i><i style=\"--n:3\"></i><i style=\"--n:4\"></i></div>"},js:null},
{...{"id":"brick-shuffle","cat":"loaders","name":"Brick Shuffle","ar":"خلط الطوب","how":"watch","css":".load {\n  width: 76px;\n  height: 76px;\n  position: relative;\n}\ni {\n  position: absolute;\n  width: 34px;\n  height: 34px;\n  border-radius: 8px;\n  background: var(--a);\n  animation: m 2.4s calc(var(--n) * -0.8s) infinite cubic-bezier(0.6, 0, 0.2, 1);\n}\ni + i {\n  background: var(--i);\n}\ni + i + i {\n  background: var(--b);\n}\n@keyframes m {\n  0%,\n  8% {\n    transform: none;\n  }\n  25%,\n  33% {\n    transform: translate(42px);\n  }\n  50%,\n  58% {\n    transform: translate(42px, 42px);\n  }\n  75%,\n  83% {\n    transform: translateY(42px);\n  }\n}","html":"<div class=\"load\" role=\"status\" aria-label=\"Loading\"><i style=\"--n:0\"></i><i style=\"--n:1\"></i><i style=\"--n:2\"></i></div>"},js:null},
{...{"id":"coffee-fill","cat":"loaders","name":"Coffee Fill","ar":"فنجان يمتلئ","how":"watch","css":"svg {\n  stroke-width: 5;\n}\n.f {\n  fill: var(--a);\n  stroke: none;\n  animation: f 2.4s infinite cubic-bezier(0.4, 0, 0.2, 1);\n}\n.s {\n  stroke: var(--a);\n  animation: u 1.2s infinite;\n}\n@keyframes f {\n  0% {\n    transform: translateY(44px);\n  }\n  70%,\n  100% {\n    transform: translateY(6px);\n  }\n}\n@keyframes u {\n  0% {\n    opacity: 0;\n    transform: translateY(5px);\n  }\n  50% {\n    opacity: 1;\n  }\n  100% {\n    opacity: 0;\n    transform: translateY(-6px);\n  }\n}","html":"<div class=\"load\" role=\"status\" aria-label=\"Loading\"><svg viewBox=\"0 0 90 80\" width=\"116\"><clipPath id=\"cp\"><path d=\"M12 28h52v24a18 18 0 0 1-18 18H30a18 18 0 0 1-18-18Z\"/></clipPath><rect clip-path=\"url(#cp)\" class=\"f\" x=\"10\" y=\"28\" width=\"56\" height=\"44\"/><path d=\"M12 28h52v24a18 18 0 0 1-18 18H30a18 18 0 0 1-18-18ZM64 34h7a9 9 0 0 1 0 18h-7\"/><path class=\"s\" d=\"M28 18q-5-5 0-10M40 18q-5-5 0-10M52 18q-5-5 0-10\"/></svg></div>"},js:null},
{...{"id":"conveyor","cat":"loaders","name":"Conveyor","ar":"سير ناقل","how":"watch","css":".load {\n  width: 190px;\n  overflow: hidden;\n}\nspan {\n  display: flex;\n  gap: 14px;\n  animation: c 1s linear infinite;\n  margin-left: -44px;\n}\ni {\n  width: 36px;\n  height: 36px;\n  flex: none;\n  border-radius: 8px;\n  background: var(--a);\n}\ni:nth-child(1n) {\n  box-shadow: inset 0 9px 0 color-mix(in srgb, var(--a) 70%, #000);\n}\nb {\n  height: 16px;\n  border-radius: 8px;\n  margin-top: 3px;\n  background:\n    radial-gradient(circle, var(--p) 3px, transparent 4px) 0/25px 16px,\n    var(--i);\n  animation: g 1s linear infinite;\n}\n@keyframes c {\n  to {\n    transform: translateX(50px);\n  }\n}\n@keyframes g {\n  to {\n    background-position:\n      50px 0,\n      0;\n  }\n}","html":"<div class=\"load\" role=\"status\" aria-label=\"Loading\"><span><i style=\"--n:0\"></i><i style=\"--n:1\"></i><i style=\"--n:2\"></i><i style=\"--n:3\"></i><i style=\"--n:4\"></i></span><b></b></div>"},js:null},
{...{"id":"dot-sphere","cat":"loaders","name":"Dot Sphere","ar":"كرة النقاط","how":"watch","css":".load {\n  width: 150px;\n  height: 150px;\n  position: relative;\n}","html":"<div class=\"load\" role=\"status\" aria-label=\"Loading\"><canvas></canvas></div>"},js:el => {
  const x = pen(q(el, 'canvas')),
    c = tint(el, 'a'),
    P = Array.from({ length: 140 }, (_, i) => {
      const y = 1 - i / 69.5,
        r = Math.sqrt(1 - y * y),
        a = i * 2.4;
      return [Math.cos(a) * r, y, Math.sin(a) * r];
    });
  loop(el, (dt, t) => {
    x.clearRect(0, 0, 150, 150);
    x.fillStyle = c;
    const s = Math.sin(t),
      k = Math.cos(t);
    for (const [a, b, d] of P) {
      const X = a * k + d * s,
        Z = d * k - a * s;
      x.globalAlpha = 0.25 + (Z + 1) * 0.375;
      x.beginPath();
      x.arc(75 + X * 62, 75 + b * 62, 1.4 + (Z + 1) * 1.5, 0, 7);
      x.fill();
    }
  });
}},
{...{"id":"dough-roll","cat":"loaders","name":"Dough Roll","ar":"عجين يتدحرج","how":"watch","css":".load {\n  width: 180px;\n}\ni {\n  width: 46px;\n  height: 46px;\n  border-radius: 12px;\n  background: var(--a);\n  animation: r 1.6s infinite cubic-bezier(0.5, 0, 0.3, 1) alternate;\n}\nb {\n  height: 7px;\n  border-radius: 4px;\n  background: var(--i);\n  margin-top: 3px;\n}\n@keyframes r {\n  from {\n    transform: none;\n    border-radius: 12px;\n  }\n  50% {\n    border-radius: 50%;\n  }\n  to {\n    transform: translateX(134px) rotate(360deg);\n  }\n}","html":"<div class=\"load\" role=\"status\" aria-label=\"Loading\"><i></i><b></b></div>"},js:null},
{...{"id":"ferris-wheel","cat":"loaders","name":"Ferris Wheel","ar":"دولاب الهواء","how":"watch","css":".w {\n  transform-origin: 160px 96px;\n  animation: w 12s linear infinite;\n}\n.c {\n  transform-origin: 160px 18px;\n  animation: w 12s linear infinite reverse;\n}\n@keyframes w {\n  to {\n    transform: rotate(360deg);\n  }\n}","html":"<div class=\"scene\" role=\"status\" aria-label=\"Loading\">\n  <svg viewBox=\"0 0 320 220\">\n    <path stroke-width=\"9\" d=\"M160 96l-44 116M160 96l44 116M98 212h124\" />\n    <g class=\"w\"></g>\n    <circle class=\"fi\" cx=\"160\" cy=\"96\" r=\"11\" />\n  </svg>\n</div>"},js:el => {
  q(el, '.w').innerHTML =
    '<circle cx="160" cy="96" r="78" stroke="var(--i)" stroke-width="5"/>' +
    rep(
      8,
      i =>
        `<g transform="rotate(${i * 45} 160 96)"><path stroke-width="3" d="M160 96V18"/><g transform="rotate(${-i * 45} 160 18)"><g class="c"><path class="${i % 2 ? 'fb' : 'fa'}" d="M146 24h28v8q0 12-14 12t-14-12z"/><path stroke-width="3" d="M160 18l-12 7M160 18l12 7"/></g></g></g>`,
    );
}},
{...{"id":"fish-tank","cat":"loaders","name":"Fish Tank","ar":"حوض السمك","how":"watch","css":".load {\n  width: 200px;\n  height: 110px;\n  border-radius: 20px;\n  border: 5px solid var(--i);\n  border-top: 0;\n  background: color-mix(in srgb, var(--a) 25%, transparent);\n  position: relative;\n  overflow: hidden;\n}\nsvg {\n  position: absolute;\n  top: 34px;\n  left: 62px;\n  stroke: none;\n  fill: var(--a);\n  animation: s 4s infinite ease-in-out;\n}\ncircle {\n  fill: var(--i);\n}\ni {\n  position: absolute;\n  bottom: -12px;\n  left: calc(40px + var(--n) * 48px);\n  width: 11px;\n  height: 11px;\n  border-radius: 50%;\n  border: 3px solid var(--p);\n  animation: b 2.2s calc(var(--n) * 0.7s) infinite;\n}\n@keyframes s {\n  0%,\n  100% {\n    transform: translateX(-66px) scaleX(-1);\n  }\n  45% {\n    transform: translateX(66px) scaleX(-1);\n  }\n  50% {\n    transform: translateX(66px);\n  }\n  95% {\n    transform: translateX(-66px);\n  }\n}\n@keyframes b {\n  to {\n    transform: translateY(-120px);\n  }\n}","html":"<div class=\"load\" role=\"status\" aria-label=\"Loading\"><svg viewBox=\"0 0 60 36\" width=\"66\"><path d=\"M4 18c8-15 28-17 38-2l13-10v24L42 20C32 35 12 33 4 18Z\"/><circle cx=\"17\" cy=\"15\" r=\"3\"/></svg><i style=\"--n:0\"></i><i style=\"--n:1\"></i><i style=\"--n:2\"></i></div>"},js:null},
{...{"id":"gear-mesh","cat":"loaders","name":"Gear Mesh","ar":"تروس متشابكة","how":"watch","css":".load {\n  display: flex;\n  align-items: start;\n}\nsvg {\n  stroke: none;\n  fill: var(--a);\n  animation: r 4s linear infinite;\n}\n.b {\n  fill: var(--i);\n  margin: 52px 0 0 -23px;\n  animation-direction: reverse;\n  rotate: 22deg;\n}\n.load {\n  margin-top: -46px;\n}\n.h {\n  fill: var(--g);\n}\n@keyframes r {\n  to {\n    transform: rotate(360deg);\n  }\n}","html":"<div class=\"load\" role=\"status\" aria-label=\"Loading\"><svg class=\"a\" viewBox=\"-50 -50 100 100\" width=\"84\"><g><rect x=\"-9\" y=\"-48\" width=\"18\" height=\"24\" rx=\"4\" transform=\"rotate(0)\"/><rect x=\"-9\" y=\"-48\" width=\"18\" height=\"24\" rx=\"4\" transform=\"rotate(45)\"/><rect x=\"-9\" y=\"-48\" width=\"18\" height=\"24\" rx=\"4\" transform=\"rotate(90)\"/><rect x=\"-9\" y=\"-48\" width=\"18\" height=\"24\" rx=\"4\" transform=\"rotate(135)\"/><rect x=\"-9\" y=\"-48\" width=\"18\" height=\"24\" rx=\"4\" transform=\"rotate(180)\"/><rect x=\"-9\" y=\"-48\" width=\"18\" height=\"24\" rx=\"4\" transform=\"rotate(225)\"/><rect x=\"-9\" y=\"-48\" width=\"18\" height=\"24\" rx=\"4\" transform=\"rotate(270)\"/><rect x=\"-9\" y=\"-48\" width=\"18\" height=\"24\" rx=\"4\" transform=\"rotate(315)\"/><circle r=\"34\"/></g><circle class=\"h\" r=\"12\"/></svg><svg class=\"b\" viewBox=\"-50 -50 100 100\" width=\"84\"><g><rect x=\"-9\" y=\"-48\" width=\"18\" height=\"24\" rx=\"4\" transform=\"rotate(0)\"/><rect x=\"-9\" y=\"-48\" width=\"18\" height=\"24\" rx=\"4\" transform=\"rotate(45)\"/><rect x=\"-9\" y=\"-48\" width=\"18\" height=\"24\" rx=\"4\" transform=\"rotate(90)\"/><rect x=\"-9\" y=\"-48\" width=\"18\" height=\"24\" rx=\"4\" transform=\"rotate(135)\"/><rect x=\"-9\" y=\"-48\" width=\"18\" height=\"24\" rx=\"4\" transform=\"rotate(180)\"/><rect x=\"-9\" y=\"-48\" width=\"18\" height=\"24\" rx=\"4\" transform=\"rotate(225)\"/><rect x=\"-9\" y=\"-48\" width=\"18\" height=\"24\" rx=\"4\" transform=\"rotate(270)\"/><rect x=\"-9\" y=\"-48\" width=\"18\" height=\"24\" rx=\"4\" transform=\"rotate(315)\"/><circle r=\"34\"/></g><circle class=\"h\" r=\"12\"/></svg></div>"},js:null},
{...{"id":"hamster-wheel","cat":"loaders","name":"Hamster Wheel","ar":"عجلة الهامستر","how":"watch","css":".w {\n  transform-origin: 160px 100px;\n  animation: w 2.4s linear infinite;\n}\n.h {\n  animation: h 0.3s infinite alternate ease-in-out;\n}\n.l {\n  transform-box: fill-box;\n  transform-origin: top;\n  animation: l 0.3s infinite alternate ease-in-out;\n}\n.l + .l {\n  animation-direction: alternate-reverse;\n}\n@keyframes w {\n  to {\n    transform: rotate(-360deg);\n  }\n}\n@keyframes h {\n  to {\n    transform: translateY(-4px);\n  }\n}\n@keyframes l {\n  from {\n    transform: rotate(35deg);\n  }\n  to {\n    transform: rotate(-35deg);\n  }\n}","html":"<div class=\"scene\" role=\"status\" aria-label=\"Loading\">\n  <svg viewBox=\"0 0 320 220\">\n    <path stroke-width=\"9\" d=\"M126 176l-14 32M194 176l14 32M96 208h128\" />\n    <g class=\"w\"><circle cx=\"160\" cy=\"100\" r=\"80\" stroke=\"var(--a)\" stroke-width=\"10\" /><g class=\"r\" stroke=\"var(--a)\" stroke-width=\"5\"></g></g>\n    <g class=\"h\">\n      <path class=\"l\" stroke=\"var(--i)\" stroke-width=\"7\" d=\"M142 154v16\" /><path class=\"l\" stroke=\"var(--i)\" stroke-width=\"7\" d=\"M176 154v16\" />\n      <circle class=\"fp\" cx=\"117\" cy=\"142\" r=\"6\" />\n      <ellipse class=\"fb\" cx=\"157\" cy=\"138\" rx=\"40\" ry=\"24\" />\n      <ellipse class=\"fp\" cx=\"160\" cy=\"150\" rx=\"26\" ry=\"11\" />\n      <circle class=\"fb\" cx=\"190\" cy=\"126\" r=\"19\" />\n      <circle class=\"fa\" cx=\"180\" cy=\"108\" r=\"7\" />\n      <circle class=\"fi\" cx=\"196\" cy=\"122\" r=\"3.2\" />\n      <circle class=\"fa\" cx=\"209\" cy=\"128\" r=\"3.6\" />\n    </g>\n  </svg>\n</div>"},js:el => {
  q(el, '.r').innerHTML = rep(12, i => `<path d="M160 25v12" transform="rotate(${i * 30} 160 100)"/>`);
}},
{...{"id":"heartbeat-line","cat":"loaders","name":"Heartbeat Line","ar":"نبض القلب","how":"watch","css":"path {\n  stroke: var(--l);\n  stroke-width: 7;\n}\n.v {\n  stroke: var(--a);\n  stroke-dasharray: 24 100;\n  stroke-dashoffset: 24;\n  animation: h 1.7s infinite cubic-bezier(0.4, 0.2, 0.6, 0.8);\n}\n@keyframes h {\n  to {\n    stroke-dashoffset: -100;\n  }\n}","html":"<div class=\"load\" role=\"status\" aria-label=\"Loading\"><svg viewBox=\"0 0 180 70\" width=\"210\"><path d=\"M4 36h46l9-14 13 32 14-48 13 44 8-14h69\"/><path class=\"v\" pathLength=\"100\" d=\"M4 36h46l9-14 13 32 14-48 13 44 8-14h69\"/></svg></div>"},js:null},
{...{"id":"infinity-trail","cat":"loaders","name":"Infinity Trail","ar":"مسار اللانهاية","how":"watch","css":"path {\n  stroke: var(--l);\n  stroke-width: 9;\n}\n.v {\n  stroke: var(--a);\n  stroke-dasharray: 28 72;\n  animation: i 1.8s linear infinite;\n}\n@keyframes i {\n  to {\n    stroke-dashoffset: -100;\n  }\n}","html":"<div class=\"load\" role=\"status\" aria-label=\"Loading\"><svg viewBox=\"0 0 120 60\" width=\"170\"><path d=\"M60 30C75 8 108 8 108 30S75 52 60 30 12 8 12 30s33 22 48 0Z\"/><path class=\"v\" pathLength=\"100\" d=\"M60 30C75 8 108 8 108 30S75 52 60 30 12 8 12 30s33 22 48 0Z\"/></svg></div>"},js:null},
{...{"id":"knight-rider","cat":"loaders","name":"Knight Rider","ar":"ضوء متنقل","how":"watch","css":".load {\n  display: flex;\n  gap: 7px;\n}\ni {\n  width: 20px;\n  height: 20px;\n  border-radius: 5px;\n  background: var(--a);\n  opacity: 0.15;\n  animation: k 1.4s infinite alternate;\n  animation-delay: calc(var(--n) * 0.1s);\n}\n@keyframes k {\n  0%,\n  12% {\n    opacity: 0.15;\n  }\n  20% {\n    opacity: 1;\n  }\n  45%,\n  100% {\n    opacity: 0.15;\n  }\n}","html":"<div class=\"load\" role=\"status\" aria-label=\"Loading\"><i style=\"--n:0\"></i><i style=\"--n:1\"></i><i style=\"--n:2\"></i><i style=\"--n:3\"></i><i style=\"--n:4\"></i><i style=\"--n:5\"></i><i style=\"--n:6\"></i><i style=\"--n:7\"></i></div>"},js:null},
{...{"id":"ladder-climb","cat":"loaders","name":"Ladder Climb","ar":"صعود السلم","how":"watch","css":".load {\n  width: 150px;\n  height: 96px;\n  position: relative;\n}\ni {\n  position: absolute;\n  left: calc(var(--n) * 30px);\n  bottom: 0;\n  width: 28px;\n  height: calc(14px + var(--n) * 13px);\n  background: var(--i);\n  border-radius: 5px 5px 0 0;\n}\nb {\n  position: absolute;\n  left: 4px;\n  bottom: 14px;\n  width: 20px;\n  height: 20px;\n  border-radius: 50%;\n  background: var(--a);\n  animation: c 2s infinite linear;\n}\n@keyframes c {\n  0% {\n    transform: none;\n  }\n  10% {\n    transform: translate(15px, -36px);\n  }\n  20% {\n    transform: translate(30px, -13px);\n  }\n  30% {\n    transform: translate(45px, -49px);\n  }\n  40% {\n    transform: translate(60px, -26px);\n  }\n  50% {\n    transform: translate(75px, -62px);\n  }\n  60% {\n    transform: translate(90px, -39px);\n  }\n  70% {\n    transform: translate(105px, -75px);\n  }\n  80% {\n    transform: translate(120px, -52px);\n  }\n  90% {\n    transform: translate(120px, -90px);\n    opacity: 1;\n  }\n  100% {\n    transform: translate(120px, -120px);\n    opacity: 0;\n  }\n}","html":"<div class=\"load\" role=\"status\" aria-label=\"Loading\"><i style=\"--n:0\"></i><i style=\"--n:1\"></i><i style=\"--n:2\"></i><i style=\"--n:3\"></i><i style=\"--n:4\"></i><b></b></div>"},js:null},
{...{"id":"lava-lamp","cat":"loaders","name":"Lava Lamp","ar":"مصباح الحمم","how":"watch","css":".load {\n  width: 74px;\n  height: 150px;\n  border-radius: 37px;\n  background: var(--i);\n  overflow: hidden;\n  position: relative;\n  filter: contrast(1);\n}\ni {\n  position: absolute;\n  left: 18px;\n  bottom: -20px;\n  width: 38px;\n  height: 38px;\n  border-radius: 50%;\n  background: var(--a);\n  animation: l 4s infinite alternate ease-in-out;\n}\ni:nth-child(2) {\n  left: 8px;\n  width: 28px;\n  height: 28px;\n  animation-delay: -1.4s;\n  animation-duration: 3s;\n  background: var(--b);\n}\ni:nth-child(3) {\n  left: 36px;\n  width: 30px;\n  height: 30px;\n  animation-delay: -2.6s;\n  animation-duration: 5s;\n}\n@keyframes l {\n  0% {\n    transform: scale(1.4, 0.8);\n  }\n  50% {\n    transform: translateY(-80px) scale(0.85, 1.25);\n  }\n  100% {\n    transform: translateY(-138px) scale(1.2, 0.9);\n  }\n}","html":"<div class=\"load\" role=\"status\" aria-label=\"Loading\"><i></i><i></i><i></i></div>"},js:null},
{...{"id":"moon-phases","cat":"loaders","name":"Moon Phases","ar":"أطوار القمر","how":"watch","css":".load {\n  width: 86px;\n  height: 86px;\n  border-radius: 50%;\n  background: var(--i);\n  overflow: hidden;\n  position: relative;\n}\ni {\n  position: absolute;\n  inset: 0;\n  border-radius: 50%;\n  background: var(--b);\n  animation: m 2.6s infinite ease-in-out;\n}\n@keyframes m {\n  0% {\n    transform: translateX(-102%);\n  }\n  50% {\n    transform: none;\n  }\n  100% {\n    transform: translateX(102%);\n  }\n}","html":"<div class=\"load\" role=\"status\" aria-label=\"Loading\"><i></i></div>"},js:null},
{...{"id":"morph-shape","cat":"loaders","name":"Morph Shape","ar":"شكل متحول","how":"watch","css":"i {\n  width: 84px;\n  height: 84px;\n  background: var(--a);\n  animation: m 3.6s infinite cubic-bezier(0.6, 0, 0.2, 1);\n}\n@keyframes m {\n  0%,\n  100% {\n    border-radius: 50%;\n    transform: none;\n  }\n  25% {\n    border-radius: 14px;\n    transform: rotate(90deg);\n  }\n  50% {\n    border-radius: 50% 0;\n    transform: rotate(180deg);\n    background: var(--b);\n  }\n  75% {\n    border-radius: 50% 50% 14px 14px;\n    transform: rotate(270deg);\n  }\n}","html":"<div class=\"load\" role=\"status\" aria-label=\"Loading\"><i></i></div>"},js:null},
{...{"id":"radar-sweep","cat":"loaders","name":"Radar Sweep","ar":"مسح الرادار","how":"watch","css":".load {\n  width: 120px;\n  height: 120px;\n  border-radius: 50%;\n  background: repeating-radial-gradient(circle, transparent 0 17px, var(--l) 18px 20px);\n  border: 5px solid var(--i);\n  position: relative;\n}\ni {\n  position: absolute;\n  inset: 0;\n  border-radius: 50%;\n  background: conic-gradient(transparent 60%, var(--a));\n  animation: r 2s linear infinite;\n}\nb {\n  position: absolute;\n  left: 72px;\n  top: 28px;\n  width: 10px;\n  height: 10px;\n  border-radius: 50%;\n  background: var(--i);\n  animation: b 2s -1.75s infinite;\n}\nb + b {\n  left: 28px;\n  top: 70px;\n  animation-delay: -0.7s;\n}\n@keyframes r {\n  to {\n    transform: rotate(360deg);\n  }\n}\n@keyframes b {\n  0% {\n    opacity: 1;\n    scale: 1.6;\n  }\n  80%,\n  100% {\n    opacity: 0;\n  }\n}","html":"<div class=\"load\" role=\"status\" aria-label=\"Loading\"><i></i><b></b><b></b></div>"},js:null},
{...{"id":"rain-cloud","cat":"loaders","name":"Rain Cloud","ar":"سحابة ممطرة","how":"watch","css":".load {\n  position: relative;\n}\nsvg {\n  stroke: none;\n  fill: var(--i);\n  position: relative;\n  z-index: 1;\n}\ni {\n  position: absolute;\n  left: calc(24px + var(--n) * 22px);\n  top: 50px;\n  width: 6px;\n  height: 19px;\n  border-radius: 3px;\n  background: var(--a);\n  animation: r 0.8s calc(var(--n) * -0.27s) infinite linear;\n}\n.load {\n  margin-top: -34px;\n}\n@keyframes r {\n  to {\n    transform: translateY(58px);\n    opacity: 0;\n  }\n}","html":"<div class=\"load\" role=\"status\" aria-label=\"Loading\"><svg viewBox=\"0 0 90 50\" width=\"120\"><path d=\"M24 46a17 17 0 1 1 3-34 23 23 0 0 1 43 7 14 14 0 0 1-1 27Z\"/></svg><i style=\"--n:0\"></i><i style=\"--n:1\"></i><i style=\"--n:2\"></i><i style=\"--n:3\"></i></div>"},js:null},
{...{"id":"rocket-launch","cat":"loaders","name":"Rocket Launch","ar":"إطلاق الصاروخ","how":"watch","css":".load {\n  width: 150px;\n  height: 140px;\n  display: grid;\n  place-items: center;\n  position: relative;\n  overflow: hidden;\n}\nsvg {\n  stroke: none;\n  animation: s 0.12s infinite alternate;\n}\n.r {\n  fill: var(--p);\n}\n.w {\n  fill: var(--a);\n}\ncircle {\n  fill: var(--a);\n}\n.f {\n  fill: var(--b);\n  transform-origin: 25px 62px;\n  animation: f 0.16s infinite alternate;\n}\ni {\n  position: absolute;\n  left: calc(8px + var(--n) * 42px);\n  width: 5px;\n  height: 30px;\n  border-radius: 3px;\n  background: var(--l);\n  top: -40px;\n  animation: l 0.7s calc(var(--n) * -0.31s) linear infinite;\n}\n@keyframes s {\n  to {\n    transform: translateX(1.5px);\n  }\n}\n@keyframes f {\n  to {\n    transform: scaleY(0.6);\n  }\n}\n@keyframes l {\n  to {\n    transform: translateY(200px);\n  }\n}","html":"<div class=\"load\" role=\"status\" aria-label=\"Loading\"><svg viewBox=\"0 0 50 90\" width=\"64\"><path class=\"f\" d=\"M17 62q8 28 8 26t8-26Z\"/><path class=\"w\" d=\"M12 40 3 58l12-2M38 40l9 18-12-2\"/><path class=\"r\" d=\"M25 4c14 12 15 36 9 58H16C10 40 11 16 25 4Z\"/><circle cx=\"25\" cy=\"30\" r=\"6\"/></svg><i style=\"--n:0\"></i><i style=\"--n:1\"></i><i style=\"--n:2\"></i><i style=\"--n:3\"></i></div>"},js:null},
{...{"id":"spring-coil","cat":"loaders","name":"Spring Coil","ar":"نابض","how":"watch","css":"svg {\n  stroke-width: 6;\n}\npath {\n  transform-origin: 50% 92px;\n  animation: c 0.9s infinite alternate cubic-bezier(0.5, 0, 0.3, 1);\n}\nrect {\n  fill: var(--a);\n  stroke: none;\n  animation: t 0.9s infinite alternate cubic-bezier(0.5, 0, 0.3, 1);\n}\n@keyframes c {\n  from {\n    transform: scaleY(0.42);\n  }\n}\n@keyframes t {\n  from {\n    transform: translateY(39px);\n  }\n}","html":"<div class=\"load\" role=\"status\" aria-label=\"Loading\"><svg viewBox=\"0 0 60 100\" width=\"70\"><path d=\"M12 92h36M14 84 46 74 14 64 46 54 14 44 46 34 14 24\"/><rect x=\"8\" y=\"8\" width=\"44\" height=\"16\" rx=\"6\"/></svg></div>"},js:null},
{...{"id":"triangle-chase","cat":"loaders","name":"Triangle Chase","ar":"مثلث مطارد","how":"watch","css":".load {\n  position: relative;\n  width: 100px;\n}\nsvg {\n  stroke: var(--l);\n  stroke-width: 6;\n}\ni {\n  position: absolute;\n  z-index: 1;\n  left: 0;\n  top: 0;\n  width: 24px;\n  height: 24px;\n  border-radius: 50%;\n  background: var(--a);\n  offset-path: path(\"M50 11 89 78H11Z\");\n  animation: c 2.1s calc(var(--n) * -0.7s) infinite cubic-bezier(0.6, 0, 0.4, 1);\n}\ni:nth-child(2) {\n  background: var(--i);\n}\ni:nth-child(3) {\n  background: var(--b);\n}\n@keyframes c {\n  to {\n    offset-distance: 100%;\n  }\n}","html":"<div class=\"load\" role=\"status\" aria-label=\"Loading\"><i style=\"--n:0\"></i><i style=\"--n:1\"></i><i style=\"--n:2\"></i><svg viewBox=\"0 0 90 80\" width=\"100\"><path d=\"M45 10 80 70H10Z\"/></svg></div>"},js:null},
{...{"id":"windmill","cat":"loaders","name":"Windmill","ar":"طاحونة هواء","how":"watch","css":".load {\n  width: 100px;\n  height: 100px;\n  position: relative;\n  animation: w 2s infinite cubic-bezier(0.6, 0, 0.3, 1);\n}\ni {\n  position: absolute;\n  left: 50px;\n  top: 50px;\n  width: 46px;\n  height: 46px;\n  border-radius: 0 100% 0 0;\n  transform-origin: 0 0;\n  rotate: calc(var(--n) * 90deg);\n  background: var(--a);\n}\ni:nth-child(even) {\n  background: var(--i);\n}\n@keyframes w {\n  to {\n    transform: rotate(360deg);\n  }\n}","html":"<div class=\"load\" role=\"status\" aria-label=\"Loading\"><i style=\"--n:0\"></i><i style=\"--n:1\"></i><i style=\"--n:2\"></i><i style=\"--n:3\"></i></div>"},js:null},
{...{"id":"accordion-squeeze","cat":"music","name":"Squeeze Box","ar":"أكورديون","how":"drag","css":".a {\n  position: absolute;\n  top: 44px;\n  height: 132px;\n  width: 46px;\n  background: var(--a);\n  border-radius: 14px 4px 4px 14px;\n  left: calc(114px - var(--v) * 84px);\n}\n.z {\n  left: auto;\n  right: calc(114px - var(--v) * 84px);\n  border-radius: 4px 14px 14px 4px;\n  background:\n    radial-gradient(circle, var(--p) 6px, transparent 7px) 0 6px/23px 24px,\n    var(--a);\n}\n.b {\n  position: absolute;\n  top: 52px;\n  height: 116px;\n  left: calc(158px - var(--v) * 84px);\n  right: calc(158px - var(--v) * 84px);\n  background: repeating-linear-gradient(\n    90deg,\n    var(--i) 0 6%,\n    var(--b) 6% 12.5%\n  );\n}","html":"<div class=\"scene\">\n  <i class=\"b\"></i>\n  <i class=\"a\"></i>\n  <i class=\"a z\"></i>\n</div>"},js:el => {
  let l,
    k = 0;
  const N = [262, 330, 392, 523, 659];
  slide(
    q(el, '.scene'),
    v => {
      el.style.setProperty('--v', v);
      if (l !== undefined && Math.abs(v - l) > 0.05) {
        const n = N[Math.round(v * 4)];
        tone(n, 0.3, 'sawtooth', 0.035);
        tone(n * 1.5, 0.3, 'sawtooth', 0.02);
        l = v;
      }
      l ??= v;
    },
    0.5,
    { label: 'Bellows', get: p => Math.abs(p.fx - 0.5) * 2 },
  );
}},
{...{"id":"air-theremin","cat":"music","name":"Air Theremin","ar":"ثيرمين","how":"hold","css":"canvas {\n  cursor: crosshair;\n}","html":"<canvas></canvas>"},js:el => {
  const c = q(el, 'canvas'),
    x = pen(c),
    A = tint(el, 'a'),
    Y = tint(el, 'b'),
    I = tint(el, 'i');
  let o,
    g,
    C,
    p = { fx: 0.5, fy: 0.5 },
    on = 0,
    v = 0;
  const set = e => {
    p = e;
    if (o) {
      o.frequency.setTargetAtTime(130 * 2 ** (p.fx * 3), C.currentTime, 0.03);
      g.gain.setTargetAtTime(on ? (1 - p.fy) * 0.14 : 0, C.currentTime, 0.04);
    }
  };
  drag(
    c,
    set,
    () => {
      on = 0;
      set(p);
    },
    e => {
      on = globalThis.fidgetMute ? 0 : 1;
      if (!o) {
        C = new AudioContext();
        o = C.createOscillator();
        g = C.createGain();
        g.gain.value = 0;
        o.connect(g).connect(C.destination);
        o.start();
      }
      C.resume();
      set(e);
    },
  );
  loop(
    el,
    (dt, t) => {
      if (!el.isConnected) return;
      v += ((on ? 1 - p.fy : 0.16) - v) * 0.1;
      x.clearRect(0, 0, x.w, x.h);
      for (let k = 0; k < 3; k++) {
        x.strokeStyle = [A, Y, I][k];
        x.lineWidth = 7 - k * 2;
        x.beginPath();
        for (let i = 0; i <= x.w; i += 4)
          x.lineTo(
            i,
            x.h / 2 +
              Math.sin(i * (0.02 + p.fx * 0.07) + t * (9 + k * 2) + k) *
                Math.sin((i / x.w) * 3.14) *
                v *
                (90 - k * 22),
          );
        x.stroke();
      }
      if (on) {
        x.fillStyle = I;
        x.beginPath();
        x.arc(p.fx * x.w, p.fy * x.h, 12, 0, 7);
        x.fill();
      }
    },
    1,
  );
  new MutationObserver(() => {
    if (!el.isConnected) C?.close();
  }).observe(el.getRootNode(), { childList: true });
}},
{...{"id":"beat-grid","cat":"music","name":"Beat Grid","ar":"شبكة الإيقاع","how":"tap","css":".g {\n  display: grid;\n  grid-template-columns: repeat(8, 28px);\n  gap: 6px;\n}\nbutton.c {\n  height: 30px;\n  border-radius: 8px;\n  background: var(--p);\n  transition: 0.1s;\n}\n.c.on {\n  background: var(--k);\n}\n.now {\n  box-shadow: 0 0 0 3px var(--i);\n}\n.now.on {\n  transform: scale(1.16);\n}\n.play {\n  height: 40px;\n  margin: 12px auto 0;\n  display: flex;\n}","html":"<div>\n  <div class=\"g\"></div>\n  <button class=\"btn play\">Play</button>\n</div>"},js:el => {
  const g = q(el, '.g'),
    P = q(el, '.play'),
    K = ['var(--b)', 'var(--a)', 'var(--i)', '#3d9fe0'];
  g.innerHTML = rep(
    32,
    i =>
      `<button class="c" style="--k:${K[(i / 8) | 0]}" aria-label="Row ${((i / 8) | 0) + 1}, beat ${(i % 8) + 1}"></button>`,
  );
  const B = qa(g, '.c');
  [0, 3, 6, 10, 14, 17, 21, 24, 28].forEach(i => B[i].classList.add('on'));
  B.forEach(b => flip(b));
  const S = [
    () => tone(659, 0.15, 'triangle'),
    () => tone(440, 0.18, 'triangle'),
    () => tone(196, 0.22, 'square', 0.06),
    () => tone(70, 0.25, 'sine', 0.4),
  ];
  let on = 0,
    t = 0,
    k = -1;
  P.onclick = () => {
    on = !on;
    t = 0;
    k = -1;
    P.textContent = on ? 'Stop' : 'Play';
    B.forEach(b => b.classList.remove('now'));
  };
  loop(
    el,
    dt => {
      if (!on) return;
      t += dt;
      const n = ((t / 0.19) | 0) % 8;
      if (n === k) return;
      k = n;
      B.forEach((b, i) => {
        const m = i % 8 === n;
        b.classList.toggle('now', m);
        if (m && b.classList.contains('on')) S[(i / 8) | 0]();
      });
    },
    1,
  );
}},
{...{"id":"drum-kit","cat":"music","name":"Drum Kit","ar":"طقم طبول","how":"tap","css":"button {\n  position: absolute;\n  border-radius: 50%;\n}\n.hit {\n  animation: h 0.22s;\n}\n@keyframes h {\n  40% {\n    transform: scale(0.9);\n  }\n}\n.d {\n  background: var(--p);\n  border: 9px solid var(--a);\n}\n.c {\n  background: var(--b);\n  height: 22px;\n}\n.c.hit {\n  animation: c 0.4s;\n}\n@keyframes c {\n  25% {\n    transform: rotate(-9deg);\n  }\n  60% {\n    transform: rotate(6deg);\n  }\n}\n.d.s {\n  border-color: var(--i);\n}\ni.p {\n  position: absolute;\n  width: 5px;\n  background: var(--i);\n  z-index: -1;\n}\n.scene {\n  z-index: 0;\n}","html":"<div class=\"scene\">\n  <i class=\"p\" style=\"left: 52px; top: 54px; height: 150px\"></i>\n  <i class=\"p\" style=\"left: 264px; top: 42px; height: 162px\"></i>\n  <button class=\"c\" style=\"left: 14px; top: 44px; width: 82px\" aria-label=\"Hi-hat\"></button>\n  <button class=\"c\" style=\"left: 220px; top: 32px; width: 94px\" aria-label=\"Cymbal\"></button>\n  <button class=\"d\" style=\"left: 104px; top: 86px; width: 120px; height: 120px\" aria-label=\"Kick\"></button>\n  <button class=\"d s\" style=\"left: 84px; top: 32px; width: 70px; height: 70px\" aria-label=\"High tom\"></button>\n  <button class=\"d s\" style=\"left: 160px; top: 28px; width: 76px; height: 76px\" aria-label=\"Low tom\"></button>\n  <button class=\"d\" style=\"left: 26px; top: 120px; width: 72px; height: 72px\" aria-label=\"Snare\"></button>\n</div>"},js:el => {
  const S = [
    [() => tone(7200, 0.08, 'square', 0.03)],
    [
      () => {
        tone(5200, 0.7, 'square', 0.02);
        tone(6700, 0.5, 'square', 0.02);
      },
    ],
    [
      () => {
        tone(62, 0.35, 'sine', 0.5);
        tone(110, 0.06, 'triangle', 0.3);
      },
    ],
    [() => tone(210, 0.25, 'sine', 0.3)],
    [() => tone(140, 0.3, 'sine', 0.35)],
    [
      () => {
        tone(190, 0.1, 'triangle', 0.3);
        tone(3300, 0.12, 'sawtooth', 0.04);
      },
    ],
  ];
  qa(el, 'button').forEach((b, i) => {
    const hit = () => {
      S[i][0]();
      b.classList.remove('hit');
      void b.offsetWidth;
      b.classList.add('hit');
    };
    b.onpointerdown = hit;
    b.onkeydown = e => {
      if (e.key === 'Enter' || e.key === ' ') hit();
    };
  });
}},
{...{"id":"maraca-shake","cat":"music","name":"Maracas","ar":"ماراكاس","how":"drag","css":"canvas {\n  cursor: grab;\n}","html":"<canvas></canvas>"},js:el => {
  const c = q(el, 'canvas'),
    x = pen(c),
    A = tint(el, 'a'),
    Y = tint(el, 'b'),
    I = tint(el, 'i'),
    P = tint(el, 'p');
  let X = x.w / 2,
    y = 130,
    tx = X,
    ty = y,
    v = 0,
    L = [],
    s = 0;
  drag(c, p => {
    tx = clamp(p.x, 40, x.w - 40);
    ty = clamp(p.y + 30, 90, 190);
    const d = Math.sign(p.mx);
    if (d && d !== s) {
      s = d;
      tone(5200, 0.06, 'square', 0.035);
      tone(6900, 0.05, 'sawtooth', 0.025);
      for (let i = 0; i < 3; i++) L.push({ x: X, y: y - 60, a: 0, d: rnd(-2.6, -0.5) });
    }
  });
  loop(
    el,
    (dt, t) => {
      const o = X;
      X += (tx - X) * 0.35;
      y += (ty - y) * 0.3;
      v += (clamp((X - o) * 0.06, -0.8, 0.8) - v) * 0.3;
      x.clearRect(0, 0, x.w, x.h);
      L = L.filter(l => {
        l.a += dt;
        x.strokeStyle = I;
        x.lineWidth = 4;
        x.globalAlpha = clamp(1 - l.a * 2);
        x.beginPath();
        const r = 50 + l.a * 90;
        x.moveTo(l.x + Math.cos(l.d) * r, l.y + Math.sin(l.d) * r);
        x.lineTo(l.x + Math.cos(l.d) * (r + 12), l.y + Math.sin(l.d) * (r + 12));
        x.stroke();
        return l.a < 0.5;
      });
      x.globalAlpha = 1;
      for (const [d, r, k] of [
        [-30, -0.3, Y],
        [30, 0.3, A],
      ]) {
        x.save();
        x.translate(X + d * 0.4, y + 30);
        x.rotate(r + v);
        x.strokeStyle = I;
        x.lineWidth = 11;
        x.beginPath();
        x.moveTo(0, 20);
        x.lineTo(0, -60);
        x.stroke();
        x.fillStyle = k;
        x.beginPath();
        x.ellipse(0, -90, 29, 37, 0, 0, 7);
        x.fill();
        x.strokeStyle = P;
        x.lineWidth = 5;
        x.beginPath();
        x.moveTo(-28, -88);
        for (let i = 1; i < 7; i++) x.lineTo(-28 + i * 9.3, -88 + (i % 2 ? -10 : 0));
        x.stroke();
        x.restore();
      }
    },
    1,
  );
}},
{...{"id":"music-box","cat":"music","name":"Music Box","ar":"صندوق الموسيقى","how":"drag","css":"canvas {\n  cursor: grab;\n}","html":"<canvas tabindex=\"0\" role=\"button\" aria-label=\"Turn the handle\"></canvas>"},js:el => {
  const c = q(el, 'canvas'),
    x = pen(c),
    A = tint(el, 'a'),
    Y = tint(el, 'b'),
    I = tint(el, 'i'),
    P = tint(el, 'p'),
    X = x.w / 2 - 28,
    H = 116,
    N = [523, 587, 659, 698, 784, 880],
    S = [2, 4, 5, 4, 2, 0, 1, 2, 3, 2, 1, 0, 4, 5, 4, 2];
  let a = 0,
    w = 0,
    l,
    k = 0;
  const hx = x.w / 2 + 104,
    hy = 124;
  drag(
    c,
    p => {
      const n = Math.atan2(p.y - hy, p.x - hx);
      if (l !== undefined) {
        const d = Math.atan2(Math.sin(n - l), Math.cos(n - l));
        w = clamp(d / 0.016, -14, 14);
      }
      l = n;
    },
    () => (l = undefined),
  );
  c.onkeydown = e => {
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      w = 6;
    }
  };
  loop(
    el,
    dt => {
      w *= 0.97;
      a += w * dt;
      const n = Math.floor(a / 1.0472);
      if (n !== k) {
        k = n;
        tone(N[S[((n % 16) + 16) % 16]] * 2, 0.9, 'sine', 0.08);
      }
      x.clearRect(0, 0, x.w, x.h);
      x.fillStyle = A;
      x.beginPath();
      x.roundRect(X - 104, 62, 208, 126, 16);
      x.fill();
      x.fillStyle = I;
      x.beginPath();
      x.roundRect(X - 88, 78, 176, 78, 8);
      x.fill();
      x.save();
      x.beginPath();
      x.roundRect(X - 84, 82, 168, 70, 6);
      x.clip();
      x.fillStyle = Y;
      x.fillRect(X - 84, 90, 168, 54);
      x.fillStyle = I;
      for (let i = -8; i < 24; i++) {
        const y = H + (i - a / 1.0472) * 18;
        if (y < 88 || y > 146) continue;
        const s = S[((i % 16) + 16) % 16];
        x.beginPath();
        x.arc(X - 62 + s * 25, y, 4.5, 0, 7);
        x.fill();
      }
      x.fillStyle = P;
      for (let i = 0; i < 6; i++)
        x.fillRect(
          X - 70 + i * 25,
          82,
          16,
          34 - Math.max(0, S[((k % 16) + 16) % 16] === i ? Math.abs(w) * 0.5 : 0),
        );
      x.restore();
      x.strokeStyle = I;
      x.lineWidth = 8;
      x.beginPath();
      x.moveTo(X + 104, hy);
      x.lineTo(hx, hy);
      x.lineTo(hx + Math.cos(a) * 30, hy + Math.sin(a) * 30);
      x.stroke();
      x.fillStyle = Y;
      x.beginPath();
      x.arc(hx + Math.cos(a) * 30, hy + Math.sin(a) * 30, 12, 0, 7);
      x.fill();
    },
    1,
  );
}},
{...{"id":"pocket-piano","cat":"music","name":"Pocket Piano","ar":"بيانو الجيب","how":"tap","css":".k {\n  position: relative;\n  display: flex;\n  gap: 3px;\n  padding: 14px 12px 12px;\n  background: var(--a);\n  border-radius: 16px;\n}\n.w {\n  width: 34px;\n  height: 130px;\n  border-radius: 4px 4px 9px 9px;\n  background: #fff;\n  transition: 0.08s;\n  box-shadow: inset 0 -6px 0 #0003;\n}\n.b {\n  position: absolute;\n  top: 14px;\n  width: 22px;\n  height: 78px;\n  background: #0b141c;\n  border-radius: 0 0 7px 7px;\n  transition: 0.08s;\n}\n.d {\n  transform: translateY(4px);\n  background: var(--b);\n  box-shadow: none;\n}","html":"<div class=\"k\"></div>"},js:el => {
  const k = q(el, '.k'),
    W = [0, 2, 4, 5, 7, 9, 11],
    B = [
      [1, 0],
      [3, 1],
      [6, 3],
      [8, 4],
      [10, 5],
    ];
  k.innerHTML =
    W.map(n => `<button class="w" data-n="${n}" aria-label="Key ${n + 1}"></button>`).join('') +
    B.map(
      ([n, i]) =>
        `<button class="b" data-n="${n}" aria-label="Key ${n + 1}" style="left:${12 + i * 37 + 24}px"></button>`,
    ).join('');
  qa(k, 'button').forEach(b => {
    const on = () => {
        tone(262 * 2 ** (b.dataset.n / 12), 0.9, 'triangle');
        b.classList.add('d');
      },
      off = () => b.classList.remove('d');
    b.onpointerdown = e => {
      b.releasePointerCapture?.(e.pointerId);
      on();
    };
    b.onpointerenter = e => e.buttons && on();
    b.onpointerup = b.onpointerleave = b.onkeyup = off;
    b.onkeydown = e => {
      if (!e.repeat && (e.key === 'Enter' || e.key === ' ')) on();
    };
  });
}},
{...{"id":"record-scratch","cat":"music","name":"Record Scratch","ar":"خدش الأسطوانة","how":"drag","css":".d {\n  position: absolute;\n  left: 40px;\n  top: 14px;\n  width: 192px;\n  height: 192px;\n  border-radius: 50%;\n  background: repeating-radial-gradient(\n    circle,\n    var(--i) 0 5px,\n    color-mix(in oklab, var(--i) 88%, var(--p)) 5px 7px\n  );\n  rotate: var(--r);\n  cursor: grab;\n}\n.d::before {\n  content: \"\";\n  position: absolute;\n  inset: 62px;\n  border-radius: 50%;\n  background: conic-gradient(\n    var(--a) 0 30%,\n    var(--b) 0 50%,\n    var(--a) 0 80%,\n    var(--b) 0\n  );\n}\n.d::after {\n  content: \"\";\n  position: absolute;\n  inset: 91px;\n  border-radius: 50%;\n  background: var(--p);\n}","html":"<div class=\"scene\">\n  <i class=\"d\" tabindex=\"0\" role=\"application\" aria-label=\"Record\"></i>\n  <svg viewBox=\"0 0 320 220\" style=\"pointer-events: none\">\n    <circle class=\"fa\" cx=\"272\" cy=\"40\" r=\"18\" />\n    <path stroke-width=\"8\" stroke=\"var(--a)\" d=\"M272 40v88l-44 34\" />\n    <path class=\"fi\" d=\"m236 150-22 12 8 12 22-14z\" />\n  </svg>\n</div>"},js:el => {
  const d = q(el, '.d');
  let r = 0,
    w = 1.4,
    l,
    h = 0,
    z = 0;
  const ang = p => Math.atan2(p.fy - 0.5, p.fx - 0.5);
  drag(
    q(el, '.scene'),
    p => {
      const n = Math.atan2(p.y - 110, p.x - 136),
        e = Math.atan2(Math.sin(n - l), Math.cos(n - l));
      l = n;
      r += e;
      w = clamp(e / 0.016, -20, 20);
      if ((z += Math.abs(e)) > 0.22) {
        z = 0;
        tone(300 + Math.abs(w) * 60, 0.07, 'sawtooth', 0.04);
      }
    },
    () => (h = 0),
    p => {
      h = 1;
      l = Math.atan2(p.y - 110, p.x - 136);
    },
  );
  loop(el, dt => {
    if (!h) {
      w += (1.4 - w) * 0.03;
      r += w * dt;
    }
    d.style.setProperty('--r', r + 'rad');
  });
}},
{...{"id":"wind-chimes","cat":"music","name":"Wind Chimes","ar":"أجراس الريح","how":"hover","css":"canvas {\n}","html":"<canvas></canvas>"},js:el => {
  const c = q(el, 'canvas'),
    x = pen(c),
    A = tint(el, 'a'),
    Y = tint(el, 'b'),
    I = tint(el, 'i'),
    P = tint(el, 'p'),
    X = x.w / 2,
    N = [523, 587, 659, 784, 880, 1047, 1175],
    T = N.map((n, i) => ({ x: X - 108 + i * 36, L: 122 - i * 11, a: 0, v: 0, n }));
  let m,
    ok = 0;
  c.addEventListener('pointerdown', () => {
    ok = 1;
    tone(1047, 0.6, 'sine', 0.05);
  });
  const go = p => {
    if (m)
      for (const t of T) {
        const y = 34 + 26 + t.L;
        if ((m.x - t.x) * (p.x - t.x) <= 0 && p.y > 40 && p.y < y + 10 && m.x !== p.x) {
          t.v += clamp((p.x - m.x) * 0.22, -4, 4);
          if (ok) tone(t.n, 1.1, 'sine', 0.06);
        }
      }
    m = p;
  };
  hover(c, go, () => (m = null));
  loop(el, (dt, t) => {
    x.clearRect(0, 0, x.w, x.h);
    x.fillStyle = I;
    x.beginPath();
    x.roundRect(X - 126, 22, 252, 14, 7);
    x.fill();
    for (const k of T) {
      k.v += (-k.a * 30 + Math.sin(t * 1.1 + k.x) * 0.25) * dt;
      k.v *= 0.985;
      k.a = clamp(k.a + k.v * dt, -0.6, 0.6);
      x.save();
      x.translate(k.x, 36);
      x.rotate(-k.a);
      x.strokeStyle = I;
      x.lineWidth = 2;
      x.beginPath();
      x.moveTo(0, 0);
      x.lineTo(0, 24);
      x.stroke();
      x.fillStyle = T.indexOf(k) % 2 ? Y : A;
      x.beginPath();
      x.roundRect(-8, 24, 16, k.L, 8);
      x.fill();
      x.fillStyle = P;
      x.globalAlpha = 0.5;
      x.fillRect(-4, 32, 3, k.L - 18);
      x.globalAlpha = 1;
      x.restore();
    }
  });
}},
{...{"id":"xylophone","cat":"music","name":"Xylophone","ar":"إكسيليفون","how":"tap","css":".r {\n  display: flex;\n  align-items: center;\n  gap: 6px;\n}\nbutton {\n  width: 30px;\n  height: calc(170px - var(--n) * 13px);\n  border-radius: 10px;\n  background: color-mix(in oklab, var(--a), var(--b) calc(var(--n) * 14%));\n  position: relative;\n  transition: transform 0.1s;\n}\nbutton::before,\nbutton::after {\n  content: \"\";\n  position: absolute;\n  left: 11px;\n  width: 8px;\n  height: 8px;\n  border-radius: 50%;\n  background: var(--p);\n}\nbutton::before {\n  top: 14px;\n}\nbutton::after {\n  bottom: 14px;\n}\n.hit {\n  animation: h 0.35s;\n}\n@keyframes h {\n  20% {\n    transform: translateY(6px);\n  }\n  50% {\n    transform: translateY(-3px);\n  }\n}","html":"<div class=\"r\"></div>"},js:el => {
  const r = q(el, '.r'),
    N = [262, 294, 330, 349, 392, 440, 494, 523];
  r.innerHTML = rep(8, i => `<button aria-label="${'CDEFGABC'[i]}" style="--n:${i}"></button>`);
  qa(r, 'button').forEach((b, i) => {
    const hit = () => {
      tone(N[i] * 2, 0.7);
      b.classList.remove('hit');
      void b.offsetWidth;
      b.classList.add('hit');
    };
    b.onpointerdown = hit;
    b.onkeydown = e => {
      if (e.key === 'Enter' || e.key === ' ') hit();
    };
    b.onpointerenter = e => e.buttons && hit();
  });
}},
{...{"id":"bee-garden","cat":"nature","name":"Bee Garden","ar":"حديقة النحل","how":"hover","css":"canvas {\n  cursor: none;\n}","html":"<canvas></canvas>"},js:el => {
  const c = q(el, 'canvas'),
    x = pen(c),
    A = tint(el, 'a'),
    Y = tint(el, 'b'),
    I = tint(el, 'i'),
    P = tint(el, 'p'),
    W = x.w,
    H = x.h;
  const F = Array.from({ length: 6 }, (_, i) => ({
    x: 34 + (i * (W - 68)) / 5,
    y: H - 56 - ((i * 53) % 70),
    s: 0,
  }));
  let b = { x: W / 2, y: 50 },
    m = null,
    tr = [];
  hover(
    c,
    p => (m = p),
    () => (m = null),
  );
  drag(
    c,
    p => (m = p),
    () => (m = null),
  );
  loop(el, (dt, t) => {
    const g = m ?? F[((t / 1.6) | 0) % 6],
      gx = g.x,
      gy = g.y - (m ? 0 : 16);
    b.x += (gx - b.x) * Math.min(1, dt * 4) + Math.sin(t * 9) * 0.7;
    b.y += (gy - b.y) * Math.min(1, dt * 4) + Math.cos(t * 11) * 0.9;
    tr.push([b.x, b.y]);
    if (tr.length > 46) tr.shift();
    x.clearRect(0, 0, W, H);
    F.forEach((f, i) => {
      const d = Math.hypot(f.x - b.x, f.y - b.y);
      f.s += ((d < 40 ? 1 : 0) - f.s) * 0.12;
      x.strokeStyle = '#2f8f4e';
      x.lineWidth = 5;
      x.beginPath();
      x.moveTo(f.x, H);
      x.quadraticCurveTo(f.x + 6, (H + f.y) / 2, f.x, f.y);
      x.stroke();
      x.fillStyle = i % 2 ? P : A;
      const r = 10 + f.s * 5;
      for (let k = 0; k < 6; k++) {
        const a = k * 1.047 + f.s;
        x.beginPath();
        x.arc(f.x + Math.cos(a) * r, f.y + Math.sin(a) * r, 8 + f.s * 2, 0, 7);
        x.fill();
      }
      x.fillStyle = Y;
      x.beginPath();
      x.arc(f.x, f.y, 8, 0, 7);
      x.fill();
    });
    x.setLineDash([1, 9]);
    x.strokeStyle = I;
    x.lineWidth = 2.5;
    x.beginPath();
    tr.forEach(p => x.lineTo(...p));
    x.stroke();
    x.setLineDash([]);
    x.save();
    x.translate(b.x, b.y);
    x.scale(gx < b.x ? -1 : 1, 1);
    x.fillStyle = P;
    x.globalAlpha = 0.85;
    const w = Math.abs(Math.sin(t * 40)) * 6;
    x.beginPath();
    x.ellipse(-4, -13, 6, 7 + w, -0.4, 0, 7);
    x.ellipse(5, -13, 6, 7 + w, 0.4, 0, 7);
    x.fill();
    x.globalAlpha = 1;
    x.fillStyle = Y;
    x.beginPath();
    x.ellipse(0, 0, 16, 11, 0, 0, 7);
    x.fill();
    x.fillStyle = I;
    x.fillRect(-7, -10, 5, 20);
    x.fillRect(2, -10.5, 5, 21);
    x.beginPath();
    x.arc(13, -2, 2.4, 0, 7);
    x.fill();
    x.restore();
  });
}},
{...{"id":"bird-on-a-wire","cat":"nature","name":"Birds on a Wire","ar":"طيور على السلك","how":"tap","css":"svg {\n  cursor: pointer;\n}\n.b {\n  transition: transform 0.5s cubic-bezier(0.3, 1.5, 0.5, 1);\n}\n.b.off {\n  transform: translate(var(--x), -240px) !important;\n  transition: 0.8s cubic-bezier(0.5, 0, 0.8, 0.4);\n}\n.b:hover .h {\n  transform: translateY(-3px);\n}\n.h {\n  transition: 0.2s;\n}","html":"<div class=\"scene\">\n  <svg viewBox=\"0 0 320 220\">\n    <path class=\"w\" stroke-width=\"4\" d=\"M-10 130q170 30 340 0\" />\n    <g class=\"g\"></g>\n  </svg>\n</div>"},js:el => {
  const g = q(el, '.g'),
    C = ['fa', 'fb', 'fi', 'fa', 'fp'];
  g.innerHTML = rep(5, i => {
    const x = 44 + i * 58,
      y = 130 + (1 - ((x - 160) / 170) ** 2) * 15;
    return `<g class="b" tabindex="0" role="button" aria-label="Bird ${i + 1}" style="--x:${(i - 2) * 60}px"><g transform="translate(${x} ${y})"><path stroke-width="3" d="M-4-6v7M4-6v7"/><path class="${C[i]}" d="M-18-24q0-22 20-22 18 0 18 20 0 22-20 22-8 0-14-6l-14 8z"/><g class="h"><circle class="${C[i] === 'fi' ? 'fp' : 'fi'}" cx="8" cy="-32" r="3"/><path class="${C[i] === 'fb' ? 'fa' : 'fb'}" d="m19-32 11 4-11 4z"/></g></g></g>`;
  });
  qa(g, '.b').forEach((b, i, L) => {
    const go = () => {
      for (let k = 0; k < 5; k++) setTimeout(() => L[k].classList.add('off'), Math.abs(k - i) * 90);
      setTimeout(() => L.forEach((x, k) => setTimeout(() => x.classList.remove('off'), k * 130)), 1900);
    };
    b.onclick = go;
    b.onkeydown = e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        go();
      }
    };
  });
}},
{...{"id":"caterpillar-crawl","cat":"nature","name":"Caterpillar","ar":"يرقة","how":"hover","css":"canvas {\n  cursor: none;\n}","html":"<canvas></canvas>"},js:el => {
  const c = q(el, 'canvas'),
    x = pen(c),
    A = tint(el, 'a'),
    Y = tint(el, 'b'),
    I = tint(el, 'i'),
    P = tint(el, 'p'),
    W = x.w,
    H = x.h,
    S = Array.from({ length: 9 }, (_, i) => ({ x: W / 2 - i * 20, y: H / 2 }));
  let m = null,
    n = 9,
    L = { x: W * 0.75, y: 60 };
  hover(
    c,
    p => (m = p),
    () => (m = null),
  );
  drag(
    c,
    p => (m = p),
    () => (m = null),
  );
  loop(el, (dt, t) => {
    const g = m ?? L,
      h = S[0],
      d = Math.hypot(g.x - h.x, g.y - h.y);
    if (d > 6) {
      h.x += ((g.x - h.x) / d) * Math.min(d, 110 * dt);
      h.y += ((g.y - h.y) / d) * Math.min(d, 110 * dt);
    }
    for (let i = 1; i < S.length; i++) {
      const a = S[i - 1],
        b = S[i],
        k = Math.hypot(a.x - b.x, a.y - b.y) || 1,
        z = 15 + Math.sin(t * 9 - i) * 3;
      b.x = a.x - ((a.x - b.x) / k) * z;
      b.y = a.y - ((a.y - b.y) / k) * z;
    }
    if (Math.hypot(h.x - L.x, h.y - L.y) < 22) {
      L = { x: rnd(30, W - 30), y: rnd(30, H - 30) };
      if (S.length < 16) S.push({ ...S.at(-1) });
    }
    x.clearRect(0, 0, W, H);
    x.fillStyle = '#2f8f4e';
    x.beginPath();
    x.ellipse(L.x, L.y, 16, 9, -0.6, 0, 7);
    x.fill();
    for (let i = S.length - 1; i >= 0; i--) {
      x.fillStyle = i % 2 ? A : Y;
      x.beginPath();
      x.arc(S[i].x, S[i].y, i ? 13 : 16, 0, 7);
      x.fill();
    }
    x.fillStyle = P;
    x.beginPath();
    x.arc(h.x - 6, h.y - 3, 5, 0, 7);
    x.arc(h.x + 6, h.y - 3, 5, 0, 7);
    x.fill();
    x.fillStyle = I;
    x.beginPath();
    x.arc(h.x - 5, h.y - 3, 2.4, 0, 7);
    x.arc(h.x + 7, h.y - 3, 2.4, 0, 7);
    x.fill();
    x.strokeStyle = I;
    x.lineWidth = 3;
    x.beginPath();
    x.moveTo(h.x - 5, h.y - 14);
    x.lineTo(h.x - 10, h.y - 25);
    x.moveTo(h.x + 5, h.y - 14);
    x.lineTo(h.x + 10, h.y - 25);
    x.stroke();
  });
}},
{...{"id":"firefly-jar","cat":"nature","name":"Firefly Jar","ar":"جرّة اليراعات","how":"tap","css":"canvas {\n  cursor: pointer;\n  background: #0a1a2b;\n}","html":"<canvas></canvas>"},js:el => {
  const c = q(el, 'canvas'),
    x = pen(c),
    W = x.w,
    H = x.h,
    X = W / 2,
    Y = H / 2 + 14;
  let F = Array.from({ length: 9 }, (_, i) => ({
      a: i * 1.7,
      r: rnd(10, 36),
      s: rnd(0.6, 1.5),
      o: 0,
      x: 0,
      y: 0,
    })),
    open = 0,
    k = 0;
  c.onpointerdown = () => (open = !open);
  loop(
    el,
    (dt, t) => {
      k += ((open ? 1 : 0) - k) * 0.08;
      x.clearRect(0, 0, W, H);
      x.fillStyle = '#ffffff18';
      x.strokeStyle = '#ffffffbb';
      x.lineWidth = 4;
      x.beginPath();
      x.roundRect(X - 50, Y - 50, 100, 120, 22);
      x.fill();
      x.stroke();
      x.save();
      x.translate(X + k * 60, Y - 62 - k * 24);
      x.rotate(k * 0.7);
      x.fillStyle = '#e8a13a';
      x.beginPath();
      x.roundRect(-42, -10, 84, 20, 6);
      x.fill();
      x.restore();
      for (const f of F) {
        f.o += ((open ? 1 : 0) - f.o) * 0.012 * (f.s + 0.4);
        const R = f.r + f.o * 40,
          u = X + Math.cos(f.a + t * f.s) * R * (1 + f.o * 2.2),
          v = Y + 10 + Math.sin(f.a * 2 + t * f.s * 1.3) * R * (1 + f.o * 0.3) - f.o * 24,
          b = 0.5 + 0.5 * Math.sin(t * 2.4 * f.s + f.a * 5);
        const g = x.createRadialGradient(u, v, 0, u, v, 20);
        g.addColorStop(0, `rgba(255,224,102,${0.25 + b * 0.7})`);
        g.addColorStop(1, 'rgba(255,224,102,0)');
        x.fillStyle = g;
        x.beginPath();
        x.arc(u, v, 20, 0, 7);
        x.fill();
        x.fillStyle = '#fff6c9';
        x.beginPath();
        x.arc(u, v, 2.6, 0, 7);
        x.fill();
      }
    },
    1,
  );
}},
{...{"id":"fogged-window","cat":"nature","name":"Foggy Window","ar":"نافذة ضبابية","how":"drag","css":"canvas {\n  cursor: grab;\n}\n.v {\n  position: absolute;\n  inset: 0;\n  width: 100%;\n  height: 100%;\n}\n.f {\n  pointer-events: none;\n  position: absolute;\n  inset: 0;\n  border: 12px solid var(--i);\n}\n.f::before {\n  content: \"\";\n  position: absolute;\n  left: 50%;\n  top: 0;\n  bottom: 0;\n  width: 8px;\n  margin-left: -4px;\n  background: var(--i);\n}","html":"<svg class=\"v\" viewBox=\"0 0 320 220\" preserveAspectRatio=\"xMidYMid slice\">\n  <path fill=\"#7cc6f2\" stroke=\"none\" d=\"M0 0h320v220H0z\" />\n  <circle class=\"fb\" cx=\"240\" cy=\"60\" r=\"26\" />\n  <path fill=\"#2f8f4e\" stroke=\"none\" d=\"M-40 170q80-60 180-10t220-20v90H-40z\" />\n  <path class=\"fa\" d=\"M70 110l34-26 34 26v46H70z\" />\n  <path class=\"fp\" d=\"M94 124h20v32H94z\" />\n</svg>\n<canvas></canvas>\n<i class=\"f\"></i>"},js:el => {
  const c = q(el, 'canvas'),
    x = pen(c);
  x.fillStyle = '#e4eef4';
  x.fillRect(0, 0, x.w, x.h);
  let l;
  const wipe = (a, b) => {
    x.globalCompositeOperation = 'destination-out';
    x.lineWidth = 34;
    x.beginPath();
    x.moveTo(a.x, a.y);
    x.lineTo(b.x, b.y);
    x.stroke();
  };
  [
    [-96, 70, 40, 62],
    [-90, 104, 60, 92],
    [-60, 136, 96, 124],
    [40, 60, 100, 56],
  ].forEach(([a, b, d, e]) => wipe({ x: x.w / 2 + a, y: b }, { x: x.w / 2 + d, y: e }));
  drag(
    c,
    p => {
      wipe(l, p);
      l = p;
    },
    null,
    p => {
      l = p;
      wipe(p, { x: p.x + 1, y: p.y });
    },
  );
  hover(c, () => {});
  loop(
    el,
    dt => {
      x.globalCompositeOperation = 'source-over';
      x.fillStyle = `rgba(228,238,244,${dt * 0.12})`;
      x.fillRect(0, 0, x.w, x.h);
    },
    1,
  );
}},
{...{"id":"four-seasons","cat":"nature","name":"Four Seasons","ar":"الفصول الأربعة","how":"tap","css":".t circle {\n  transition: 0.6s;\n  transform-box: fill-box;\n  transform-origin: center;\n}\n.d {\n  animation: d 2.4s linear infinite;\n}\n@keyframes d {\n  from {\n    transform: translateY(-20px);\n  }\n  to {\n    transform: translateY(130px) translateX(20px) rotate(200deg);\n    opacity: 0;\n  }\n}\np {\n  position: absolute;\n  left: 16px;\n  top: 16px;\n  font-size: 18px;\n  font-weight: 700;\n}","html":"<button class=\"scene\" aria-label=\"Next season\">\n  <svg viewBox=\"0 0 320 220\">\n    <path stroke-width=\"16\" d=\"M160 206v-76\" />\n    <path stroke-width=\"8\" d=\"m160 146 34-34M160 158l-34-36M160 130V84\" />\n    <g class=\"t\" stroke=\"none\"></g>\n    <g class=\"f\" stroke=\"none\"></g>\n    <path class=\"g\" stroke-width=\"10\" d=\"M70 208h180\" />\n  </svg>\n  <p></p>\n</button>"},js:el => {
  const S = [
      ['Spring', '#f49ac1', '#fbc7dc', 1, 0],
      ['Summer', '#2f8f4e', '#4bb06c', 1.15, 0],
      ['Autumn', '#d9661f', '#efa62f', 0.95, 1],
      ['Winter', '#fff', '#fff', 0.12, 1],
    ],
    P = [
      [160, 70, 34],
      [118, 92, 30],
      [202, 90, 30],
      [136, 56, 24],
      [186, 54, 24],
      [100, 116, 20],
      [220, 114, 20],
    ];
  let n = 0;
  const t = q(el, '.t'),
    f = q(el, '.f');
  t.innerHTML = P.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('');
  const set = () => {
    const [k, a, b, s, d] = S[n];
    q(el, 'p').textContent = k;
    [...t.children].forEach((c, i) => {
      c.style.cssText = `fill:${i % 2 ? b : a};transform:scale(${s});transition-delay:${i * 50}ms`;
    });
    f.innerHTML = d
      ? rep(
          8,
          i =>
            `<g transform="translate(${90 + i * 20} ${60 + ((i * 37) % 50)})"><${n === 3 ? 'circle r="4"' : 'ellipse rx="7" ry="4"'} class="d" fill="${i % 2 ? a : b}" style="animation-delay:${-i * 0.3}s"/></g>`,
        )
      : '';
    q(el, '.g').style.stroke = n === 3 ? '#fff' : n === 2 ? '#d9661f' : '#2f8f4e';
  };
  set();
  q(el, 'button').onclick = () => {
    n = (n + 1) % 4;
    set();
  };
}},
{...{"id":"hatching-eggs","cat":"nature","name":"Hatching Nest","ar":"عش يفقس","how":"tap","css":"button {\n  position: absolute;\n  top: 82px;\n  width: 62px;\n  height: 84px;\n}\nsvg.e {\n  position: absolute;\n  inset: 0;\n  width: 62px;\n  height: 84px;\n  overflow: visible;\n}\n.t {\n  transition: 0.4s cubic-bezier(0.3, 1.5, 0.5, 1);\n  transform-origin: 50px 44px;\n}\n.on .t {\n  transform: translateY(-30px) rotate(24deg);\n}\n.c {\n  transform: translateY(34px);\n  transition: 0.45s 0.1s cubic-bezier(0.3, 1.7, 0.5, 1);\n}\n.on .c {\n  transform: none;\n}\nbutton:not(.on):hover {\n  animation: w 0.2s 4 alternate;\n}\n@keyframes w {\n  from {\n    rotate: -5deg;\n  }\n  to {\n    rotate: 5deg;\n  }\n}\n.n {\n  position: absolute;\n  left: 36px;\n  bottom: 16px;\n  width: 248px;\n  height: 62px;\n  z-index: 3;\n  pointer-events: none;\n}","html":"<div class=\"scene\">\n  <svg class=\"n\" viewBox=\"0 0 248 62\" style=\"inset: auto auto 16px 36px; width: 248px; height: 62px\">\n    <path class=\"fi\" d=\"M0 8h248q-16 54-70 54H70Q16 62 0 8z\" />\n    <path\n      stroke=\"var(--b)\"\n      stroke-width=\"4\"\n      d=\"m20 20 60 12M60 16l70 26M110 40l66-22M150 44l70-22M90 50l80-4\"\n    />\n  </svg>\n</div>"},js:el => {
  q(el, '.scene').insertAdjacentHTML(
    'afterbegin',
    rep(
      3,
      i =>
        `<button aria-label="Egg ${i + 1}" style="left:${58 + i * 70}px"><svg class="e" viewBox="0 0 62 84"><g class="c"><circle class="fb" cx="31" cy="36" r="21"/><circle class="fi" cx="24" cy="32" r="3"/><circle class="fi" cx="38" cy="32" r="3"/><path class="fa" d="m25 38 6 8 6-8z"/></g><path class="${i === 1 ? 'fa' : 'fp'}" d="m2 48 10-8 10 8 10-8 9 8 10-8 9 8q0 34-29 34T2 48z"/><path class="t ${i === 1 ? 'fa' : 'fp'}" d="m2 48 10-8 10 8 10-8 9 8 10-8 9 8Q58 4 31 4T2 48z"/></svg></button>`,
    ),
  );
  qa(el, 'button').forEach((b, i) => flip(b, on => on && tone(900 + i * 160, 0.12, 'triangle', 0.07)));
}},
{...{"id":"hedgehog-roll","cat":"nature","name":"Hedgehog Roll","ar":"قنفذ متدحرج","how":"tap","css":".h {\n  transition: transform 1.1s cubic-bezier(0.4, 0, 0.3, 1);\n}\n.b {\n  transition: 0.25s;\n}\n.r {\n  transform-box: fill-box;\n  transform-origin: center;\n}\n.go .r {\n  animation: r 1.1s cubic-bezier(0.4, 0, 0.3, 1);\n}\n@keyframes r {\n  to {\n    transform: rotate(720deg);\n  }\n}\n.f {\n  transition: 0.2s 0.9s;\n}\n.go .f {\n  opacity: 0;\n  transition: 0.15s;\n}\n.ball {\n  opacity: 0;\n  transition: 0.1s 1s;\n}\n.go .ball {\n  opacity: 1;\n  transition: 0.1s;\n}\n.go .body {\n  opacity: 0;\n  transition: 0.1s;\n}\n.body {\n  transition: 0.1s 1s;\n}","html":"<button class=\"scene\" aria-label=\"Roll\">\n  <svg viewBox=\"0 0 320 220\">\n    <path stroke-width=\"8\" d=\"M20 186h280\" />\n    <g class=\"h\">\n      <g class=\"ball r\">\n        <circle class=\"fa\" cx=\"90\" cy=\"142\" r=\"36\" />\n        <path\n          stroke=\"var(--a)\"\n          stroke-width=\"7\"\n          d=\"M90 98v88M46 142h88M59 111l62 62M121 111l-62 62M73 101l34 82M107 101l-34 82\"\n        />\n        <path stroke=\"var(--p)\" stroke-width=\"3\" d=\"M90 142a8 8 0 0 1 10 8 16 16 0 0 1-28-6\" />\n      </g>\n      <g class=\"body\">\n        <path\n          class=\"fa\"\n          d=\"m42 172 2-12-12-2 14-10-8-12 16-2-2-14 14 4 4-14 12 9 10-12 6 14 14-5 2 15 14 1-5 13 9 10z\"\n        />\n        <g class=\"f\">\n          <path class=\"fb\" d=\"M96 136q28-6 46 28 4 10-8 10H60q-10-18 36-38z\" />\n          <circle class=\"fi\" cx=\"141\" cy=\"164\" r=\"6\" />\n          <circle class=\"fi\" cx=\"114\" cy=\"153\" r=\"4\" />\n          <path stroke-width=\"6\" d=\"M74 176v8M120 176v8\" />\n        </g>\n      </g>\n    </g>\n  </svg>\n</button>"},js:el => {
  const b = q(el, 'button'),
    h = q(el, '.h');
  let s = 0,
    busy;
  b.onclick = () => {
    if (busy) return;
    busy = 1;
    s = !s;
    b.classList.add('go');
    h.style.transform = s ? 'translateX(136px)' : 'none';
    setTimeout(() => {
      b.classList.remove('go');
      busy = 0;
    }, 1150);
  };
}},
{...{"id":"ladybug-count","cat":"nature","name":"Ladybug Spots","ar":"نقاط الدعسوقة","how":"tap","css":".w1,\n.w2 {\n  transition: 0.4s;\n  transform-origin: 160px 60px;\n}\n.fly .w1 {\n  transform: rotate(28deg);\n}\n.fly .w2 {\n  transform: rotate(-28deg);\n}\n.fly {\n  animation: f 1.2s ease-in-out;\n}\n@keyframes f {\n  50% {\n    transform: translateY(-34px) rotate(8deg);\n  }\n}\n.d circle {\n  animation: p 0.3s;\n  transform-box: fill-box;\n  transform-origin: center;\n}\n@keyframes p {\n  from {\n    transform: scale(0);\n  }\n}","html":"<button class=\"scene\" aria-label=\"Add a spot\">\n  <svg viewBox=\"0 0 320 220\">\n    <ellipse class=\"fp\" cx=\"160\" cy=\"122\" rx=\"52\" ry=\"58\" />\n    <g stroke-width=\"6\">\n      <path\n        d=\"m102 92-20-10M94 126H70M104 156l-18 14M218 92l20-10M226 126h24M216 156l18 14M146 44l-14-18M174 44l14-18\"\n      />\n    </g>\n    <path class=\"fi\" d=\"M124 66a36 34 0 0 1 72 0z\" />\n    <g class=\"w1\">\n      <path class=\"fa\" d=\"M160 60a70 68 0 0 0 0 134z\" />\n      <g class=\"d\"></g>\n    </g>\n    <g class=\"w2\">\n      <path class=\"fa\" d=\"M160 60a70 68 0 0 1 0 134z\" />\n      <g class=\"d\"></g>\n    </g>\n  </svg>\n</button>"},js:el => {
  const P = [
      [128, 98],
      [138, 134],
      [112, 130],
      [134, 168],
      [146, 104],
      [118, 158],
    ],
    G = qa(el, '.d'),
    b = q(el, 'button');
  let n = 1;
  const draw = () =>
    G.forEach((g, m) => {
      while (g.children.length > n) g.lastChild.remove();
      for (let i = g.children.length; i < n; i++)
        g.insertAdjacentHTML(
          'beforeend',
          `<circle class="fi" cx="${m ? 320 - P[i][0] : P[i][0]}" cy="${P[i][1]}" r="8"/>`,
        );
    });
  draw();
  b.onclick = () => {
    if (n === 6) {
      n = 0;
      b.classList.add('fly');
      setTimeout(() => b.classList.remove('fly'), 1200);
    }
    n++;
    draw();
  };
}},
{...{"id":"leaf-blower","cat":"nature","name":"Leaf Pile","ar":"كومة أوراق","how":"hover","css":"canvas {\n}","html":"<canvas></canvas>"},js:el => {
  const c = q(el, 'canvas'),
    x = pen(c),
    K = [tint(el, 'a'), tint(el, 'b'), '#2f8f4e'],
    W = x.w,
    H = x.h;
  let m;
  const L = Array.from({ length: 70 }, (_, i) => ({
    x: W / 2 + rnd(-110, 110),
    y: H - rnd(12, 70),
    u: 0,
    v: 0,
    r: rnd(0, 6),
    w: 0,
    k: i % 3,
    g: rnd(10, 46),
    s: rnd(0.8, 1.3),
  }));
  const go = p => {
    if (m)
      for (const l of L) {
        const d = Math.hypot(l.x - p.x, l.y - p.y);
        if (d < 52) {
          l.u += (p.x - m.x) * 6 + (l.x - p.x) * 1.5;
          l.v += (p.y - m.y) * 5 - 70;
          l.w = rnd(-7, 7);
        }
      }
    m = p;
  };
  hover(c, go, () => (m = null));
  drag(c, go);
  loop(el, (dt, t) => {
    x.clearRect(0, 0, W, H);
    for (const l of L) {
      const f = H - l.g;
      if (l.y < f || l.v < 0) {
        l.v += 210 * dt;
        l.v = Math.min(l.v, 60);
        l.u += Math.sin(t * 3 + l.r) * 60 * dt;
        l.x += l.u * dt;
        l.y += l.v * dt;
        l.r += l.w * dt;
      } else {
        l.y = f;
        l.u = l.w = 0;
      }
      l.u *= 0.98;
      l.x = clamp(l.x, 6, W - 6);
      l.y = Math.max(l.y, 8);
      x.save();
      x.translate(l.x, l.y);
      x.rotate(l.r);
      x.scale(l.s, l.s);
      x.fillStyle = K[l.k];
      x.beginPath();
      x.moveTo(-14, 0);
      x.quadraticCurveTo(0, -13, 14, 0);
      x.quadraticCurveTo(0, 13, -14, 0);
      x.fill();
      x.strokeStyle = '#0003';
      x.lineWidth = 1.5;
      x.beginPath();
      x.moveTo(-10, 0);
      x.lineTo(16, 0);
      x.stroke();
      x.restore();
    }
  });
}},
{...{"id":"mushroom-bounce","cat":"nature","name":"Mushroom Bounce","ar":"فطر نطّاط","how":"tap","css":"canvas {\n  cursor: pointer;\n}","html":"<canvas></canvas>"},js:el => {
  const c = q(el, 'canvas'),
    x = pen(c),
    A = tint(el, 'a'),
    P = tint(el, 'p'),
    I = tint(el, 'i'),
    Y = tint(el, 'b'),
    H = x.h,
    M = [
      [-92, 104, 38],
      [0, 74, 46],
      [94, 118, 34],
    ].map(([d, y, r]) => ({ x: x.w / 2 + d, y, r, s: 0, v: 0 }));
  let B = [{ x: x.w / 2 + 6, y: 10, u: 12, v: 0 }];
  c.onpointerdown = e => {
    const p = at(c, e);
    B.push({ x: p.x, y: Math.min(p.y, 40), u: rnd(-30, 30), v: 0 });
    if (B.length > 12) B.shift();
  };
  loop(
    el,
    dt => {
      x.clearRect(0, 0, x.w, H);
      for (const m of M) {
        m.v += (-m.s * 300 - m.v * 9) * dt;
        m.s += m.v * dt;
        const y = m.y + m.s * 10;
        x.fillStyle = P;
        x.beginPath();
        x.moveTo(m.x - 10, y);
        x.lineTo(m.x + 10, y);
        x.lineTo(m.x + 15, H);
        x.lineTo(m.x - 15, H);
        x.fill();
        x.fillStyle = A;
        x.beginPath();
        x.ellipse(m.x, y, m.r * (1 + m.s * 0.12), m.r * 0.8 * (1 - m.s * 0.25), 0, Math.PI, 0);
        x.fill();
        x.fillStyle = P;
        for (const [a, b, r] of [
          [-0.5, -0.3, 0.14],
          [0.1, -0.5, 0.17],
          [0.55, -0.25, 0.11],
        ]) {
          x.beginPath();
          x.arc(m.x + a * m.r, y + b * m.r * (1 - m.s * 0.25), r * m.r, 0, 7);
          x.fill();
        }
      }
      for (const b of B) {
        b.v += 420 * dt;
        b.x += b.u * dt;
        b.y += b.v * dt;
        for (const m of M) {
          const k = (b.x - m.x) / m.r;
          if (b.v > 0 && Math.abs(k) < 1 && b.y > m.y - Math.sqrt(1 - k * k) * m.r * 0.8 - 8 && b.y < m.y) {
            b.v = -rnd(210, 270);
            b.u = k * 70 + rnd(-40, 40);
            m.v += 10;
          }
        }
        if (b.y > H + 20) {
          b.y = -10;
          b.v = 0;
          b.x = M[(Math.random() * 3) | 0].x + rnd(-10, 10);
          b.u = 0;
        }
        b.x = clamp(b.x, 8, x.w - 8);
        x.fillStyle = Y;
        x.beginPath();
        x.arc(b.x, b.y, 8, 0, 7);
        x.fill();
        x.fillStyle = I;
        x.beginPath();
        x.arc(b.x - 2, b.y - 1, 1.6, 0, 7);
        x.arc(b.x + 3, b.y - 1, 1.6, 0, 7);
        x.fill();
      }
    },
    1,
  );
}},
{...{"id":"shooting-star","cat":"nature","name":"Shooting Stars","ar":"شهب","how":"tap","css":"canvas {\n  cursor: pointer;\n  background: #081422;\n}","html":"<canvas></canvas>"},js:el => {
  const c = q(el, 'canvas'),
    x = pen(c),
    W = x.w,
    H = x.h,
    S = Array.from({ length: 60 }, () => [rnd(0, W), rnd(0, H), rnd(0.5, 1.8), rnd(0, 6)]);
  let M = [],
    w = 1;
  const add = (X, Y) => M.push({ x: X, y: Y, a: 0, u: rnd(200, 300), v: rnd(90, 140), T: [] });
  c.onpointerdown = e => {
    const p = at(c, e);
    add(p.x - 40, p.y - 18);
  };
  loop(el, (dt, t) => {
    if ((w -= dt) < 0) {
      w = rnd(1.6, 3);
      add(rnd(-20, W * 0.6), rnd(0, H * 0.4));
    }
    x.clearRect(0, 0, W, H);
    x.fillStyle = '#fff';
    for (const [a, b, r, p] of S) {
      x.globalAlpha = 0.4 + 0.5 * Math.sin(t * 1.5 + p);
      x.beginPath();
      x.arc(a, b, r, 0, 7);
      x.fill();
    }
    M = M.filter(m => {
      m.a += dt;
      m.x += m.u * dt;
      m.y += m.v * dt;
      m.T.push([m.x, m.y]);
      if (m.T.length > 24) m.T.shift();
      m.T.forEach(([a, b], i) => {
        x.globalAlpha = (i / 24) * clamp(1.6 - m.a);
        x.fillStyle = i > 18 ? '#fff' : '#ffd45c';
        x.beginPath();
        x.arc(a, b, (i / 24) * 5, 0, 7);
        x.fill();
      });
      return m.a < 1.6;
    });
    x.globalAlpha = 1;
  });
}},
{...{"id":"spider-web","cat":"nature","name":"Spider Web","ar":"بيت العنكبوت","how":"hover","css":"canvas {\n}","html":"<canvas></canvas>"},js:el => {
  const c = q(el, 'canvas'),
    x = pen(c),
    A = tint(el, 'a'),
    I = tint(el, 'i'),
    P = tint(el, 'p'),
    X = x.w / 2,
    Y = x.h / 2,
    K = 12,
    N = 7;
  const V = Array.from({ length: K * N }, () => ({ x: 0, y: 0, u: 0, v: 0 }));
  let m = null,
    s = { x: 0, y: 0 };
  const go = p => (m = { x: p.x - X, y: p.y - Y });
  hover(c, go, () => (m = null));
  drag(c, go);
  loop(el, (dt, t) => {
    const pt = (i, r) => {
      const a = (i / K) * 6.283,
        R = r * 15.5;
      return [Math.cos(a) * R * 1.25, Math.sin(a) * R];
    };
    x.clearRect(0, 0, x.w, x.h);
    x.save();
    x.translate(X, Y);
    x.strokeStyle = P;
    x.lineWidth = 2;
    V.forEach((o, k) => {
      const [a, b] = pt(k % K, ((k / K) | 0) + 1);
      if (m) {
        const d = Math.hypot(a - m.x, b - m.y);
        if (d < 34) {
          o.u += (m.x - a) * dt * 14;
          o.v += (m.y - b) * dt * 14;
        }
      }
      o.u += -o.x * 160 * dt;
      o.v += -o.y * 160 * dt;
      o.u *= 0.92;
      o.v *= 0.92;
      o.x += o.u * dt * 4;
      o.y += o.v * dt * 4;
    });
    const g = (i, r) => {
      const [a, b] = pt(i, r),
        o = r ? V[(r - 1) * K + (i % K)] : V[0];
      return r ? [a + o.x, b + o.y] : [0, 0];
    };
    for (let i = 0; i < K; i++) {
      x.beginPath();
      for (let r = 0; r <= N; r++) x.lineTo(...g(i, r));
      x.stroke();
    }
    for (let r = 1; r <= N; r++) {
      x.beginPath();
      for (let i = 0; i < K; i++) {
        const a = g(i, r),
          b = g((i + 1) % K, r);
        x.moveTo(...a);
        x.quadraticCurveTo((a[0] + b[0]) * 0.45, (a[1] + b[1]) * 0.45, ...b);
      }
      x.stroke();
    }
    const tx = m?.x ?? 0,
      ty = m?.y ?? 0,
      dx = clamp(tx - s.x, -90 * dt, 90 * dt),
      dy = clamp(ty - s.y, -90 * dt, 90 * dt);
    s.x += dx;
    s.y += dy;
    const mv = Math.abs(dx) + Math.abs(dy) > 0.3;
    x.translate(s.x, s.y);
    x.strokeStyle = I;
    x.lineWidth = 3;
    for (const k of [-1, 1])
      for (let i = 0; i < 4; i++) {
        const w = mv ? Math.sin(t * 18 + i * 2) * 3 : 0;
        x.beginPath();
        x.moveTo(0, 0);
        x.lineTo(k * 16, -14 + i * 8 + w);
        x.lineTo(k * 24, -8 + i * 9 - w);
        x.stroke();
      }
    x.fillStyle = I;
    x.beginPath();
    x.arc(0, 0, 11, 0, 7);
    x.fill();
    x.fillStyle = A;
    x.beginPath();
    x.arc(0, 2, 4, 0, 7);
    x.fill();
    x.restore();
  });
}},
{...{"id":"sprout-grow","cat":"nature","name":"Grow a Sprout","ar":"ازرع نبتة","how":"tap","css":".s {\n  stroke-dasharray: 150;\n  stroke-dashoffset: calc(150 - var(--v) * 150);\n  transition: 0.6s;\n}\n.f {\n  transform-box: fill-box;\n  transform: scale(0);\n  transition: 0.5s 0.3s cubic-bezier(0.3, 1.6, 0.5, 1);\n}\n.on {\n  transform: none;\n}\n.L {\n  transform-origin: 100% 100%;\n}\n.R {\n  transform-origin: 0 100%;\n}\n.C {\n  transform-origin: center;\n}\n.w path {\n  opacity: 0;\n  stroke: #3d9fe0;\n}\n.wet .w path {\n  animation: w 0.5s 2;\n}\n.w path:nth-child(2n) {\n  animation-delay: 0.2s !important;\n}\n@keyframes w {\n  0% {\n    opacity: 1;\n  }\n  to {\n    opacity: 0;\n    transform: translateY(70px);\n  }\n}","html":"<button class=\"scene\" aria-label=\"Water\">\n  <svg viewBox=\"0 0 320 220\">\n    <g class=\"w\" stroke-width=\"5\">\n      <path d=\"M136 20v14\" />\n      <path d=\"M160 8v14\" />\n      <path d=\"M184 20v14\" />\n    </g>\n    <path class=\"s\" stroke=\"#2f8f4e\" stroke-width=\"8\" d=\"M160 160C150 130 172 110 160 66\" />\n    <path class=\"f L\" data-n=\"1\" fill=\"#2f8f4e\" stroke=\"none\" d=\"M156 140q-44 4-50-30 42-6 50 30z\" />\n    <path class=\"f R\" data-n=\"2\" fill=\"#2f8f4e\" stroke=\"none\" d=\"M164 116q42 4 48-28-40-6-48 28z\" />\n    <path class=\"f L\" data-n=\"3\" fill=\"#2f8f4e\" stroke=\"none\" d=\"M162 94q-34 2-40-22 32-6 40 22z\" />\n    <g class=\"f C\" data-n=\"4\">\n      <circle class=\"fa\" cx=\"160\" cy=\"34\" r=\"15\" />\n      <circle class=\"fa\" cx=\"137\" cy=\"50\" r=\"15\" />\n      <circle class=\"fa\" cx=\"183\" cy=\"50\" r=\"15\" />\n      <circle class=\"fa\" cx=\"146\" cy=\"75\" r=\"15\" />\n      <circle class=\"fa\" cx=\"174\" cy=\"75\" r=\"15\" />\n      <circle class=\"fb\" cx=\"160\" cy=\"56\" r=\"14\" />\n    </g>\n    <path class=\"fi\" d=\"M116 158h88v14h-88zM122 176h76l-10 36h-56z\" />\n  </svg>\n</button>"},js:el => {
  const b = q(el, 'button');
  let n = 1;
  const set = () => {
    b.style.setProperty('--v', 0.25 + n * 0.19);
    qa(b, '.f').forEach(f => f.classList.toggle('on', +f.dataset.n <= n));
  };
  set();
  b.onclick = () => {
    n = (n + 1) % 5;
    b.classList.remove('wet');
    void b.offsetWidth;
    b.classList.add('wet');
    setTimeout(set, calm() ? 0 : 350);
  };
}},
{...{"id":"thunder-cloud","cat":"nature","name":"Thunder Cloud","ar":"سحابة رعد","how":"tap","css":".c {\n  transition: 0.2s;\n}\n.go .c {\n  animation: c 0.1s 5 alternate;\n}\n@keyframes c {\n  from {\n    transform: translateX(-4px);\n  }\n  to {\n    transform: translateX(4px);\n  }\n}\n.b {\n  opacity: 0;\n}\n.go .b {\n  animation: b 0.7s;\n}\n@keyframes b {\n  0%,\n  30%,\n  60% {\n    opacity: 1;\n  }\n  20%,\n  45%,\n  to {\n    opacity: 0;\n  }\n}\n.fl {\n  position: absolute;\n  inset: 0;\n  background: var(--p);\n  opacity: 0;\n  pointer-events: none;\n}\n.go ~ .fl {\n  animation: fl 0.5s;\n}\n@keyframes fl {\n  0%,\n  40% {\n    opacity: 0.8;\n  }\n  20%,\n  to {\n    opacity: 0;\n  }\n}\n.e {\n  transition: 0.15s;\n}\n.go .e {\n  transform: translateY(2px) scaleY(0.5);\n  transform-origin: 0 86px;\n}","html":"<button class=\"scene\" aria-label=\"Thunder\">\n  <svg viewBox=\"0 0 320 220\">\n    <path class=\"b fb\" stroke=\"none\" />\n    <g class=\"c\">\n      <path class=\"fi\" d=\"M88 130a34 34 0 0 1 2-68 52 52 0 0 1 98-12 40 40 0 0 1 52 38 21 21 0 0 1-4 42z\" />\n      <g class=\"e fp\">\n        <circle cx=\"140\" cy=\"88\" r=\"6\" />\n        <circle cx=\"184\" cy=\"88\" r=\"6\" />\n      </g>\n      <path stroke=\"var(--p)\" stroke-width=\"4\" d=\"M152 106q10-7 20 0\" />\n    </g>\n  </svg>\n</button>\n<i class=\"fl\"></i>"},js:el => {
  const b = q(el, 'button'),
    p = q(el, '.b');
  b.onclick = () => {
    let X = 160,
      L = [[X, 126]],
      R = [];
    for (let y = 146; y < 214; y += 18) {
      X += rnd(-26, 26);
      L.push([X, y]);
      R.unshift([X + 9, y - 3]);
    }
    p.setAttribute('d', 'M' + [...L, ...R, [172, 126]].map(a => a.join(' ')).join('L') + 'z');
    b.classList.remove('go');
    void b.offsetWidth;
    b.classList.add('go');
  };
}},
{...{"id":"tide-shells","cat":"nature","name":"Tide Pool","ar":"المد والجزر","how":"drag","css":".w {\n  position: absolute;\n  inset: 0 0 0 0;\n  transform: translateX(calc(var(--v) * 78% - 78%));\n}\n.scene {\n  width: 100%;\n  height: 100%;\n  background: color-mix(in oklab, var(--b) 60%, var(--g));\n  overflow: hidden;\n}\n.w::before {\n  content: \"\";\n  position: absolute;\n  inset: 0 26px 0 0;\n  background: #3d9fe0;\n}\n.w svg {\n  position: absolute;\n  right: 0;\n  top: 0;\n  width: 52px;\n  height: 100%;\n}\n.s {\n  position: absolute;\n  width: 44px;\n  height: 44px;\n  transition: 0.5s cubic-bezier(0.3, 1.5, 0.5, 1);\n}\n.s.in {\n  transform: rotate(-140deg) scale(0.7);\n}","html":"<div class=\"scene\">\n  <div class=\"w\">\n    <svg viewBox=\"0 0 52 220\" preserveAspectRatio=\"none\">\n      <path fill=\"#3d9fe0\" stroke=\"none\" d=\"M0 0h26q22 18 0 37t0 37 0 37 0 37 0 37 0 35H0z\" />\n      <path stroke=\"var(--p)\" stroke-width=\"7\" d=\"M26 0q22 18 0 37t0 37 0 37 0 37 0 37 0 35\" />\n    </svg>\n  </div>\n</div>"},js:el => {
  const s = q(el, '.scene'),
    P = [
      [18, 24],
      [36, 62],
      [52, 20],
      [66, 56],
      [80, 26],
    ],
    G = [
      '<path class="fa" d="M22 4q20 6 18 28l-18 8-18-8Q2 10 22 4z"/><path stroke="var(--p)" d="M22 8v30M12 12l8 26M32 12l-8 26"/>',
      '<path class="fp" d="m22 2 6 14 15 1-12 10 4 15-13-8-13 8 4-15L1 17l15-1z"/>',
    ];
  s.insertAdjacentHTML(
    'afterbegin',
    P.map(
      ([x, y], i) => `<svg class="s" viewBox="0 0 44 44" style="left:${x}%;top:${y}%">${G[i % 2]}</svg>`,
    ).join(''),
  );
  const S = qa(s, '.s');
  slide(
    s,
    v => {
      s.style.setProperty('--v', v);
      S.forEach((n, i) => n.classList.toggle('in', v * 78 + 6 > P[i][0] + 8));
    },
    0.35,
    { label: 'Tide' },
  );
}},
{...{"id":"bookshelf-tabs","cat":"navigation","name":"Bookshelf Tabs","ar":"رف الكتب","how":"tap","css":".r {\n  display: flex;\n  align-items: end;\n  height: 166px;\n  border-bottom: 10px solid var(--i);\n  padding: 0 8px;\n  gap: 3px;\n}\nbutton {\n  width: 40px;\n  height: var(--h);\n  background: var(--c);\n  border-radius: 4px 4px 0 0;\n  transition: 0.45s cubic-bezier(0.3, 1.3, 0.5, 1);\n  overflow: hidden;\n  color: var(--t);\n  position: relative;\n}\nspan {\n  position: absolute;\n  left: 50%;\n  top: 50%;\n  translate: -50% -50%;\n  rotate: -90deg;\n  font-weight: 600;\n  font-size: 14px;\n  white-space: nowrap;\n  transition: 0.35s;\n}\n.on {\n  width: 104px;\n  height: 152px;\n}\n.on span {\n  rotate: 0deg;\n  font-size: 18px;\n  font-weight: 700;\n}","html":"<div class=\"r\"></div>"},js:el => {
  const r = q(el, '.r');
  r.innerHTML = [
    ['Novels', 'a', 130],
    ['Travel', 'b', 146],
    ['Science', 'i', 120],
    ['Poetry', 'p', 138],
    ['Art', 'a', 112],
  ]
    .map(
      ([n, c, h]) =>
        `<button style="--c:var(--${c});--h:${h}px;--t:${c === 'p' ? 'var(--i)' : c === 'b' ? '#1c1a22' : 'var(--p)'}"><span>${n}</span></button>`,
    )
    .join('');
  pick(qa(r, 'button'), null, 1);
}},
{...{"id":"cassette-tabs","cat":"navigation","name":"Cassette Tabs","ar":"أشرطة الكاسيت","how":"tap","css":".s {\n  position: absolute;\n  left: 62px;\n  top: 18px;\n  width: 196px;\n  height: 122px;\n  border-radius: 14px;\n  background: var(--c);\n  transition: 0.45s cubic-bezier(0.4, 0, 0.3, 1.2);\n  padding: 12px;\n}\n.s b {\n  background: var(--p);\n  border-radius: 8px;\n  height: 30px;\n  display: grid;\n  place-items: center;\n  font-size: 15px;\n  color: var(--i);\n}\n.w {\n  position: absolute;\n  left: 38px;\n  right: 38px;\n  top: 54px;\n  height: 44px;\n  border-radius: 22px;\n  background: var(--i);\n}\n.w::before,\n.w::after {\n  content: \"\";\n  position: absolute;\n  top: 7px;\n  width: 30px;\n  height: 30px;\n  border-radius: 50%;\n  border: 8px dashed var(--p);\n  animation: r 3s linear infinite;\n}\n.w::before {\n  left: 9px;\n}\n.w::after {\n  right: 9px;\n}\n@keyframes r {\n  to {\n    rotate: 360deg;\n  }\n}\n.k {\n  position: absolute;\n  left: 0;\n  right: 0;\n  bottom: 16px;\n  display: flex;\n  gap: 6px;\n  justify-content: center;\n}\nbutton {\n  height: 44px;\n  padding: 0 14px;\n  border-radius: 6px 6px 12px 12px;\n  background: var(--p);\n  font-weight: 600;\n  transition: 0.15s;\n  box-shadow: 0 5px 0 var(--l);\n}\nbutton.on {\n  transform: translateY(5px);\n  box-shadow: none;\n  background: var(--i);\n  color: var(--p);\n}","html":"<div class=\"scene\">\n  <div class=\"s\">\n    <b></b>\n    <i class=\"w\"></i>\n  </div>\n  <div class=\"k\">\n    <button>Road Trip</button>\n    <button>Rainy Day</button>\n    <button>Gym</button>\n  </div>\n</div>"},js:el => {
  const s = q(el, '.s'),
    T = ['Road Trip', 'Rainy Day', 'Gym'],
    K = ['var(--a)', '#3d9fe0', 'var(--b)'];
  let go = 0;
  pick(qa(el, 'button'), i => {
    const set = () => {
      q(s, 'b').textContent = T[i] + ' mix';
      s.style.setProperty('--c', K[i]);
    };
    if (!go || calm()) {
      go = 1;
      return set();
    }
    s.animate(
      [
        { transform: 'none' },
        { transform: 'translateY(-160px) rotate(-10deg)', easing: 'ease-out' },
        { transform: 'none' },
      ],
      { duration: 640, easing: 'ease-in' },
    );
    setTimeout(set, 320);
  });
}},
{...{"id":"dock-magnifier","cat":"navigation","name":"Dock Magnifier","ar":"شريط مكبّر","how":"hover","css":"nav {\n  display: flex;\n  align-items: end;\n  gap: 5px;\n  height: 56px;\n  padding: 7px;\n  background: var(--p);\n  border-radius: 18px;\n}\nbutton {\n  width: calc(34px * var(--s, 1));\n  height: calc(34px * var(--s, 1));\n  border-radius: 28%;\n  background: var(--a);\n  color: var(--p);\n  display: grid;\n  place-items: center;\n  transition:\n    width 0.12s,\n    height 0.12s;\n}\nbutton:nth-child(even) {\n  background: var(--i);\n}\nsvg {\n  width: 58%;\n  height: 58%;\n}","html":"<nav><button aria-label=\"mail\"><svg viewBox=\"0 0 24 24\" width=\"20\" height=\"20\" aria-hidden=\"true\"><path d=\"M3 6h18v13H3Zm0 1 9 7 9-7\"/></svg></button><button aria-label=\"date\"><svg viewBox=\"0 0 24 24\" width=\"20\" height=\"20\" aria-hidden=\"true\"><path d=\"M4 6h16v14H4ZM4 10h16M8 3v4M16 3v4\"/></svg></button><button aria-label=\"music\"><svg viewBox=\"0 0 24 24\" width=\"20\" height=\"20\" aria-hidden=\"true\"><path d=\"M9 18V5l11-2v13M9 18a3 3 0 1 1-3-3 3 3 0 0 1 3 3Zm11-2a3 3 0 1 1-3-3 3 3 0 0 1 3 3Z\"/></svg></button><button aria-label=\"image\"><svg viewBox=\"0 0 24 24\" width=\"20\" height=\"20\" aria-hidden=\"true\"><path d=\"M4 5h16v14H4Zm0 11 5-5 4 4 2-2 5 5\"/></svg></button><button aria-label=\"gear\"><svg viewBox=\"0 0 24 24\" width=\"20\" height=\"20\" aria-hidden=\"true\"><path d=\"M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.600l2.2 2.200M16.2 16.200l2.2 2.200M18.4 5.600l-2.2 2.200M7.8 16.200l-2.2 2.2\"/></svg></button><button aria-label=\"folder\"><svg viewBox=\"0 0 24 24\" width=\"20\" height=\"20\" aria-hidden=\"true\"><path d=\"M3 6h7l2 2h9v11H3Z\"/></svg></button></nav>"},js:el => {
  const n = q(el, 'nav'),
    b = qa(el, 'button');
  hover(
    n,
    p =>
      b.forEach(x => {
        const d = p.x - x.offsetLeft - x.offsetWidth / 2;
        x.style.setProperty('--s', 1 + 0.9 * Math.exp((-d * d) / 1800));
      }),
    () => b.forEach(x => x.style.setProperty('--s', 1)),
  );
}},
{...{"id":"elevator-panel","cat":"navigation","name":"Elevator","ar":"مصعد","how":"tap","css":".r {\n  display: flex;\n  gap: 26px;\n  align-items: center;\n}\n.h {\n  width: 130px;\n  height: 184px;\n  background: var(--i);\n  border-radius: 10px;\n  overflow: hidden;\n  position: relative;\n  padding-top: 30px;\n}\n.f {\n  height: 154px;\n  overflow: hidden;\n  position: relative;\n  background: var(--b);\n}\n.s {\n  transition: transform 0.9s cubic-bezier(0.5, 0, 0.4, 1);\n}\n.s b {\n  height: 154px;\n  display: grid;\n  place-items: center;\n  font-size: 24px;\n  font-weight: 700;\n  color: #1c1a22;\n}\n.d {\n  position: absolute;\n  top: 0;\n  bottom: 0;\n  width: 50%;\n  background: var(--p);\n  transition: 0.4s;\n}\n.d.x {\n  left: 0;\n  border-right: 2px solid var(--i);\n}\n.d.y {\n  right: 0;\n}\n.open .x {\n  transform: translateX(-94%);\n}\n.open .y {\n  transform: translateX(94%);\n}\np {\n  position: absolute;\n  top: 4px;\n  left: 0;\n  right: 0;\n  text-align: center;\n  color: var(--b);\n  font-weight: 700;\n}\n.k {\n  display: grid;\n  gap: 7px;\n}\n.k button {\n  width: 46px;\n  height: 40px;\n  border-radius: 50%;\n  background: var(--p);\n  font-weight: 700;\n}\n.k .on {\n  background: var(--a);\n  color: var(--p);\n}","html":"<div class=\"r\">\n  <div class=\"h open\">\n    <p></p>\n    <div class=\"f\">\n      <div class=\"s\">\n        <b>Rooftop</b>\n        <b>Office</b>\n        <b>Shops</b>\n        <b>Lobby</b>\n      </div>\n      <i class=\"d x\"></i>\n      <i class=\"d y\"></i>\n    </div>\n  </div>\n  <div class=\"k\">\n    <button>3</button>\n    <button>2</button>\n    <button>1</button>\n    <button>G</button>\n  </div>\n</div>"},js:el => {
  const h = q(el, '.h'),
    s = q(el, '.s'),
    p = q(el, 'p');
  let c = 3,
    id;
  const G = '321G';
  pick(
    qa(el, '.k button'),
    i => {
      if (i === c) {
        p.textContent = G[i];
        s.style.transform = `translateY(${-i * 154}px)`;
        return;
      }
      clearTimeout(id);
      h.classList.remove('open');
      p.textContent = i < c ? '▲' : '▼';
      setTimeout(() => (s.style.transform = `translateY(${-i * 154}px)`), 380);
      id = setTimeout(() => {
        p.textContent = G[i];
        h.classList.add('open');
      }, 1300);
      c = i;
    },
    3,
  );
}},
{...{"id":"filing-cabinet","cat":"navigation","name":"Filing Cabinet","ar":"خزانة الملفات","how":"tap","css":".c {\n  width: 190px;\n  padding: 10px;\n  background: var(--i);\n  border-radius: 12px;\n  display: grid;\n  gap: 8px;\n  perspective: 600px;\n}\nbutton {\n  height: 50px;\n  border-radius: 6px;\n  background: var(--a);\n  color: var(--p);\n  font-weight: 700;\n  position: relative;\n  transition: 0.45s cubic-bezier(0.3, 1.4, 0.5, 1);\n  display: flex;\n  flex-direction: column;\n  align-items: center;\n  justify-content: center;\n  gap: 4px;\n}\nbutton::after {\n  content: \"\";\n  width: 44px;\n  height: 7px;\n  border-radius: 4px;\n  background: var(--p);\n}\n.on {\n  transform: translateY(8px) scale(1.18);\n  background: var(--b);\n  color: #1c1a22;\n  z-index: 2;\n  box-shadow: 0 10px 0 #0003;\n}\n.on::after {\n  background: #1c1a22;\n}\n.on::before {\n  content: \"\";\n  position: absolute;\n  left: 12px;\n  right: 12px;\n  top: -15px;\n  height: 15px;\n  background: linear-gradient(\n    90deg,\n    var(--p) 30%,\n    transparent 30% 34%,\n    var(--p) 34% 64%,\n    transparent 64% 68%,\n    var(--p) 68%\n  );\n  border-radius: 4px 4px 0 0;\n}","html":"<div class=\"c\">\n  <button>Invoices</button>\n  <button>Contracts</button>\n  <button>Photos</button>\n</div>"},js:el => pick(qa(el, 'button'), null, 1)},
{...{"id":"floating-island","cat":"navigation","name":"Floating Island","ar":"الجزيرة العائمة","how":"tap","css":".fidget {\n  align-items: start;\n  padding-top: 24px;\n}\nbutton {\n  background: #0e0e12;\n  color: #fff;\n  border-radius: 28px;\n  width: 120px;\n  height: 44px;\n  padding: 0 14px;\n  display: flex;\n  justify-content: space-between;\n  align-items: center;\n  transition: 0.45s cubic-bezier(0.4, 0, 0.2, 1.25);\n  overflow: hidden;\n}\nb {\n  display: flex;\n  gap: 10px;\n  align-items: center;\n}\ni {\n  white-space: nowrap;\n}\nb i {\n  opacity: 0;\n  width: 0;\n  transition: 0.2s;\n}\nspan {\n  display: flex;\n  gap: 3px;\n  align-items: center;\n  height: 24px;\n}\nspan i {\n  width: 4px;\n  height: 100%;\n  border-radius: 2px;\n  background: var(--a);\n  animation: e 0.7s calc(var(--n) * -0.17s) infinite alternate ease-in-out;\n}\n@keyframes e {\n  from {\n    transform: scaleY(0.2);\n  }\n}\n.on {\n  width: 236px;\n  height: 88px;\n  border-radius: 32px;\n  padding: 0 22px;\n}\n.on b i {\n  opacity: 1;\n  width: 92px;\n  transition-delay: 0.15s;\n}","html":"<button><b><svg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" aria-hidden=\"true\"><path d=\"M9 18V5l11-2v13M9 18a3 3 0 1 1-3-3 3 3 0 0 1 3 3Zm11-2a3 3 0 1 1-3-3 3 3 0 0 1 3 3Z\"/></svg><i>Now playing</i></b><span><i style=\"--n:0\"></i><i style=\"--n:1\"></i><i style=\"--n:2\"></i><i style=\"--n:3\"></i><i style=\"--n:4\"></i></span></button>"},js:el => {
  flip(q(el, 'button'));
}},
{...{"id":"hopping-frog-pager","cat":"navigation","name":"Frog Pager","ar":"ضفدع الصفحات","how":"tap","css":"button {\n  position: absolute;\n  bottom: 34px;\n  width: 50px;\n  height: 40px;\n  left: calc(15px + var(--n) * 60px);\n}\nbutton::after {\n  content: attr(data-n);\n  position: absolute;\n  inset: 12px 0 0;\n  border-radius: 50%;\n  background: #2f8f4e;\n  color: #fff;\n  font-weight: 700;\n  display: grid;\n  place-items: center;\n}\n.on::after {\n  background: #1f6b39;\n}\n.f {\n  position: absolute;\n  left: 12px;\n  bottom: 54px;\n  width: 56px;\n  height: 50px;\n  pointer-events: none;\n}\n.w {\n  position: absolute;\n  inset: auto 0 0;\n  height: 62px;\n  background: #3d9fe0;\n}\n.scene {\n  width: 320px;\n}","html":"<i class=\"w\"></i>\n<div class=\"scene\">\n  <svg class=\"f\" viewBox=\"0 0 56 50\" style=\"inset: auto auto 54px 12px; width: 56px; height: 50px\">\n    <path class=\"fa\" d=\"M4 48q-4-16 12-20Q18 12 28 12t12 16q16 4 12 20z\" />\n    <circle class=\"fa\" cx=\"17\" cy=\"11\" r=\"9\" />\n    <circle class=\"fa\" cx=\"39\" cy=\"11\" r=\"9\" />\n    <circle class=\"fp\" cx=\"17\" cy=\"10\" r=\"5\" />\n    <circle class=\"fp\" cx=\"39\" cy=\"10\" r=\"5\" />\n    <circle class=\"fi\" cx=\"18\" cy=\"10\" r=\"2.6\" />\n    <circle class=\"fi\" cx=\"40\" cy=\"10\" r=\"2.6\" />\n    <path d=\"M20 25q8 6 16 0\" />\n  </svg>\n</div>"},js:el => {
  const s = q(el, '.scene'),
    f = q(el, '.f');
  s.insertAdjacentHTML(
    'afterbegin',
    rep(5, i => `<button data-n="${i + 1}" aria-label="Page ${i + 1}" style="--n:${i}"></button>`),
  );
  let c = 0;
  pick(
    qa(s, 'button'),
    i => {
      const a = c * 60,
        b = i * 60,
        h = -40 - Math.abs(i - c) * 14;
      c = i;
      f.style.transform = `translateX(${b}px)`;
      if (a !== b && !calm())
        f.animate(
          [
            { transform: `translateX(${a}px) scaleY(.7)` },
            {
              transform: `translate(${(a + b) / 2}px,${Math.max(-88, h)}px) scaleY(1.15)`,
              easing: 'ease-in',
            },
            { transform: `translateX(${b}px) scaleY(.75)`, offset: 0.9 },
            { transform: `translateX(${b}px)` },
          ],
          { duration: 480, easing: 'ease-out' },
        );
    },
    0,
  );
}},
{...{"id":"key-ring-menu","cat":"navigation","name":"Key Ring Menu","ar":"حلقة المفاتيح","how":"tap","css":".k {\n  position: absolute;\n  left: 138px;\n  top: 54px;\n  width: 44px;\n  height: 128px;\n  transform-origin: 22px -8px;\n  transition: 0.6s cubic-bezier(0.3, 1.5, 0.5, 1);\n  rotate: calc(var(--d) * 32deg);\n}\n.k svg {\n  width: 44px;\n  height: 128px;\n}\n.k:hover {\n  scale: 1.04;\n}\n.on svg .b {\n  fill: var(--a);\n}\n.b {\n  fill: var(--i);\n  stroke: none;\n}\n.o {\n  position: absolute;\n  left: 134px;\n  top: 20px;\n  width: 52px;\n  height: 52px;\n  border: 6px solid var(--b);\n  border-radius: 50%;\n  pointer-events: none;\n}\np {\n  position: absolute;\n  left: 0;\n  right: 0;\n  bottom: 8px;\n  text-align: center;\n  font-weight: 700;\n  font-size: 18px;\n}","html":"<div class=\"scene\">\n  <i class=\"o\"></i>\n  <p></p>\n</div>"},js:el => {
  const s = q(el, '.scene'),
    N = ['House', 'Car', 'Office', 'Locker', 'Bike'];
  s.insertAdjacentHTML(
    'afterbegin',
    N.map(
      n =>
        `<button class="k" aria-label="${n}"><svg viewBox="0 0 44 128"><path class="b" fill-rule="evenodd" d="M22 0a20 20 0 0 1 7 39v81l-7 8-7-8v-8l-7-5v-8l7-4v-6l-9-5v-8l9-4V39A20 20 0 0 1 22 0zm0 8a7 7 0 1 0 0 14 7 7 0 0 0 0-14z"/></svg></button>`,
    ).join(''),
  );
  const B = qa(s, '.k');
  pick(
    B,
    i => {
      B.forEach((b, k) => {
        let d = k - i;
        if (d > 2) d -= 5;
        if (d < -2) d += 5;
        b.style.setProperty('--d', d);
        b.style.zIndex = 5 - Math.abs(d);
      });
      q(el, 'p').textContent = N[i];
    },
    2,
  );
}},
{...{"id":"language-flip","cat":"navigation","name":"Language Flip","ar":"مبدل اللغة","how":"tap","css":"button {\n  width: 170px;\n  height: 64px;\n  position: relative;\n  perspective: 300px;\n}\nb {\n  position: absolute;\n  inset: 0;\n  border-radius: 16px;\n  display: grid;\n  place-items: center;\n  font-size: 22px;\n  font-weight: 700;\n  background: var(--p);\n  transition: 0.5s cubic-bezier(0.4, 0, 0.2, 1);\n  transform: rotateX(-90deg);\n  transform-origin: 50% 100%;\n  opacity: 0;\n}\nb:nth-child(2) {\n  background: var(--a);\n  color: var(--p);\n}\nb:nth-child(3) {\n  background: var(--i);\n  color: var(--p);\n}\n.c {\n  transform: none;\n  opacity: 1;\n}\n.p {\n  transform: rotateX(90deg);\n  transform-origin: 50% 0;\n  opacity: 0;\n}","html":"<button><b>English</b><b lang=\"ar\">العربية</b><b>Français</b></button>"},js:el => {
  const b = qa(el, 'b');
  let k = 0;
  const f = () => b.forEach((x, i) => (x.className = i === k ? 'c' : i === (k + 2) % 3 ? 'p' : ''));
  q(el, 'button').onclick = () => {
    k = (k + 1) % 3;
    f();
  };
  f();
}},
{...{"id":"metro-map","cat":"navigation","name":"Metro Map","ar":"خريطة المترو","how":"tap","css":"button {\n  position: absolute;\n  width: 44px;\n  height: 44px;\n  translate: -22px -22px;\n}\nbutton::after {\n  content: \"\";\n  position: absolute;\n  inset: 10px;\n  border-radius: 50%;\n  background: var(--p);\n  border: 5px solid var(--i);\n  transition: 0.2s;\n}\n.on::after {\n  inset: 6px;\n  background: var(--b);\n}\n.t {\n  transition: transform 0.001s;\n}\np {\n  position: absolute;\n  left: 18px;\n  bottom: 14px;\n  font-size: 20px;\n  font-weight: 700;\n}","html":"<div class=\"scene\">\n  <svg viewBox=\"0 0 320 220\">\n    <path class=\"l\" stroke=\"var(--a)\" stroke-width=\"12\" d=\"M34 52h72l54 54h62l56 52\" />\n    <path stroke=\"var(--b)\" stroke-width=\"12\" d=\"M34 158h60l66-52V30h118\" />\n    <g class=\"t\"><rect class=\"fi\" x=\"-16\" y=\"-9\" width=\"32\" height=\"18\" rx=\"7\" /></g>\n  </svg>\n  <p></p>\n</div>"},js:el => {
  const s = q(el, '.scene'),
    S = [
      [34, 52, 'Home', 0],
      [106, 52, 'Market', 0.23],
      [160, 106, 'Center', 0.49],
      [222, 106, 'Library', 0.7],
      [278, 158, 'Harbor', 1],
    ],
    l = q(el, '.l'),
    t = q(el, '.t'),
    L = l.getTotalLength(),
    sp = spring(
      v => {
        const a = l.getPointAtLength(clamp(v) * L),
          b = l.getPointAtLength(clamp(v + 0.01) * L),
          c = l.getPointAtLength(clamp(v - 0.01) * L);
        t.style.transform = `translate(${a.x}px,${a.y - 20}px) rotate(${Math.atan2(b.y - c.y, b.x - c.x)}rad)`;
      },
      { k: 40, d: 12 },
    );
  s.insertAdjacentHTML(
    'beforeend',
    S.map(a => `<button aria-label="${a[2]}" style="left:${a[0]}px;top:${a[1]}px"></button>`).join(''),
  );
  pick(
    qa(s, 'button'),
    i => {
      sp.to(S[i][3]);
      q(el, 'p').textContent = S[i][2];
    },
    1,
  );
}},
{...{"id":"planet-orbit-nav","cat":"navigation","name":"Planet Menu","ar":"قائمة الكواكب","how":"tap","css":"button {\n  position: absolute;\n  left: 160px;\n  top: 104px;\n  width: 56px;\n  height: 56px;\n  margin: -28px;\n  border-radius: 50%;\n  transform: translate(var(--x), var(--y)) scale(var(--s));\n}\nbutton::before {\n  content: \"\";\n  position: absolute;\n  inset: 6px;\n  border-radius: 50%;\n  background: var(--c);\n}\n.sat::after {\n  content: \"\";\n  position: absolute;\n  inset: 16px -6px;\n  border: 4px solid var(--i);\n  border-radius: 50%;\n  rotate: -18deg;\n}\np {\n  position: absolute;\n  left: 0;\n  right: 0;\n  bottom: 3px;\n  text-align: center;\n  font-weight: 700;\n  font-size: 19px;\n}","html":"<div class=\"scene\">\n  <svg viewBox=\"0 0 320 220\">\n    <ellipse cx=\"160\" cy=\"104\" rx=\"112\" ry=\"52\" stroke-width=\"2\" stroke-dasharray=\"1 8\" />\n    <circle class=\"fb\" cx=\"160\" cy=\"104\" r=\"24\" />\n  </svg>\n  <p></p>\n</div>"},js:el => {
  const s = q(el, '.scene'),
    N = ['Mercury', 'Venus', 'Mars', 'Saturn', 'Neptune'],
    K = ['var(--i)', 'var(--p)', 'var(--a)', 'var(--b)', '#3d9fe0'];
  s.insertAdjacentHTML(
    'beforeend',
    N.map(
      (n, i) => `<button class="${i === 3 ? 'sat' : ''}" aria-label="${n}" style="--c:${K[i]}"></button>`,
    ).join(''),
  );
  const B = qa(s, 'button');
  let r = 0;
  const sp = spring(
    v =>
      B.forEach((b, i) => {
        const a = 1.5708 + (i - v) * 1.2566,
          z = Math.sin(a);
        b.style.setProperty('--x', Math.cos(a) * 112 + 'px');
        b.style.setProperty('--y', z * 52 + 'px');
        b.style.setProperty('--s', 0.75 + (z + 1) * 0.32);
        b.style.zIndex = z > 0 ? 2 : 0;
      }),
    { k: 70, d: 13 },
  );
  pick(
    B,
    i => {
      let d = (((i - r) % 5) + 5) % 5;
      if (d > 2) d -= 5;
      r += d;
      sp.to(r);
      q(el, 'p').textContent = N[i];
    },
    0,
  );
}},
{...{"id":"reorder-list","cat":"navigation","name":"Reorder List","ar":"قائمة قابلة للترتيب","how":"drag","css":"ul {\n  list-style: none;\n  margin: 0;\n  padding: 0;\n  width: 190px;\n  height: 172px;\n  position: relative;\n}\nli {\n  position: absolute;\n  left: 0;\n  right: 0;\n  height: 38px;\n  border-radius: 12px;\n  background: var(--p);\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  padding: 0 14px;\n  font-weight: 700;\n  transform: translateY(var(--y));\n  transition:\n    transform 0.25s cubic-bezier(0.4, 0, 0.2, 1.2),\n    background 0.2s;\n  cursor: grab;\n}\ni {\n  width: 16px;\n  height: 10px;\n  border: solid var(--l);\n  border-width: 3px 0;\n}\n.up {\n  transition: background 0.2s;\n  background: var(--a);\n  color: var(--p);\n  z-index: 2;\n  box-shadow: 0 8px 18px #0003;\n}","html":"<ul><li tabindex=\"0\">Plan<i></i></li><li tabindex=\"0\">Sketch<i></i></li><li tabindex=\"0\">Build<i></i></li><li tabindex=\"0\">Ship<i></i></li></ul>"},js:el => {
  let o = qa(el, 'li');
  const put = s => o.forEach((x, i) => x !== s && x.style.setProperty('--y', i * 44 + 'px')),
    mv = (l, n) => {
      o = o.filter(x => x !== l);
      o.splice(n, 0, l);
    };
  o.slice().forEach(l => {
    let y0;
    drag(
      l,
      p => {
        const y = clamp(y0 + p.dy, -8, 140);
        l.style.setProperty('--y', y + 'px');
        const n = clamp(Math.round(y / 44), 0, 3);
        if (o.indexOf(l) !== n) {
          mv(l, n);
          put(l);
        }
      },
      () => {
        l.classList.remove('up');
        put();
      },
      () => {
        y0 = o.indexOf(l) * 44;
        l.classList.add('up');
      },
    );
    l.onkeydown = e => {
      const d = { ArrowUp: -1, ArrowDown: 1 }[e.key];
      if (d) {
        e.preventDefault();
        mv(l, clamp(o.indexOf(l) + d, 0, 3));
        put();
      }
    };
  });
  put();
}},
{...{"id":"signpost","cat":"navigation","name":"Signpost","ar":"لوحة الاتجاهات","how":"tap","css":"button {\n  position: absolute;\n  left: 92px;\n  width: 142px;\n  height: 38px;\n  background: var(--c);\n  clip-path: polygon(0 0, 86% 0, 100% 50%, 86% 100%, 0 100%);\n  font-weight: 700;\n  color: var(--t);\n  transition: 0.5s cubic-bezier(0.3, 1.5, 0.5, 1);\n}\nbutton:nth-of-type(2n) {\n  clip-path: polygon(14% 0, 100% 0, 100% 100%, 14% 100%, 0 50%);\n}\n.on {\n  transform: scale(1.16);\n}\nbutton:not(.on) {\n  transform: rotate(var(--r)) scale(0.92);\n}\ni {\n  position: absolute;\n  left: 153px;\n  top: 14px;\n  width: 14px;\n  height: 200px;\n  border-radius: 7px 7px 0 0;\n  background: var(--i);\n}","html":"<div class=\"scene\"><i></i></div>"},js:el => {
  const s = q(el, '.scene');
  s.insertAdjacentHTML(
    'beforeend',
    [
      ['Beach', 'b', 74],
      ['Old Town', 'a', 86],
      ['Museum', 'p', 74],
      ['Station', 'a', 86],
    ]
      .map(
        ([n, c, l], i) =>
          `<button style="top:${26 + i * 43}px;left:${l + 10}px;--c:var(--${c});--t:${c === 'a' ? 'var(--p)' : c === 'b' ? '#1c1a22' : 'var(--i)'};--r:${i % 2 ? 5 : -5}deg">${n}</button>`,
      )
      .join(''),
  );
  pick(qa(s, 'button'), null, 0);
}},
{...{"id":"story-ring-row","cat":"navigation","name":"Story Ring Row","ar":"حلقات القصص","how":"tap","css":"div {\n  display: flex;\n  gap: 10px;\n}\nbutton {\n  width: 58px;\n  height: 58px;\n  border-radius: 50%;\n  padding: 5px;\n  background: repeating-conic-gradient(var(--a) 0 80deg, transparent 0 90deg);\n  transition: 0.4s;\n}\nb {\n  width: 100%;\n  height: 100%;\n  border-radius: 50%;\n  background: var(--p);\n  display: grid;\n  place-items: center;\n  font-size: 20px;\n  box-shadow: 0 0 0 3px var(--g);\n}\n.w {\n  animation: r 1.1s cubic-bezier(0.5, 0, 0.3, 1);\n}\n.w b {\n  animation: r 1.1s cubic-bezier(0.5, 0, 0.3, 1) reverse;\n}\n.x {\n  background: var(--l);\n}\n@keyframes r {\n  to {\n    transform: rotate(360deg);\n  }\n}","html":"<div><button aria-label=\"Story A\"><b>A</b></button><button aria-label=\"Story M\"><b>M</b></button><button aria-label=\"Story S\"><b>S</b></button><button aria-label=\"Story K\"><b>K</b></button></div>"},js:el => {
  qa(el, 'button').forEach(
    b =>
      (b.onclick = () => {
        b.classList.remove('x', 'w');
        b.offsetWidth;
        b.classList.add('w');
        setTimeout(() => b.classList.add('x'), 1100);
      }),
  );
}},
{...{"id":"camel-walk","cat":"oasis","name":"Camel Walk","ar":"مشية الجمل","how":"watch","css":".l {\n  transform-box: fill-box;\n  transform-origin: 50% 0;\n  animation: l 1.1s ease-in-out infinite alternate;\n}\n.l:nth-child(2n) {\n  animation-direction: alternate-reverse;\n}\n@keyframes l {\n  from {\n    transform: rotate(-20deg);\n  }\n  to {\n    transform: rotate(20deg);\n  }\n}\n.b {\n  animation: b 0.55s ease-in-out infinite alternate;\n}\n@keyframes b {\n  to {\n    transform: translateY(-4px);\n  }\n}\n.h {\n  transform-origin: 206px 112px;\n  animation: h 1.1s ease-in-out infinite alternate;\n}\n@keyframes h {\n  from {\n    transform: rotate(-4deg);\n  }\n  to {\n    transform: rotate(5deg);\n  }\n}\n.d {\n  animation: d 6s linear infinite;\n}\n@keyframes d {\n  to {\n    transform: translateX(-320px);\n  }\n}","html":"<div class=\"scene\">\n  <svg viewBox=\"0 0 320 220\">\n    <g class=\"d fb\"><path d=\"M0 190q80-34 160 0t160 0 160 0 160 0v40H0z\" /></g>\n    <g class=\"l2\" stroke=\"var(--a)\" stroke-width=\"11\">\n      <path class=\"l\" d=\"M118 130v58\" />\n      <path class=\"l\" d=\"M132 130v58\" />\n      <path class=\"l\" d=\"M188 130v58\" />\n      <path class=\"l\" d=\"M202 130v58\" />\n    </g>\n    <g class=\"b\">\n      <path class=\"fa\" d=\"M96 126q0-28 28-30 14-44 34-44t30 44q22 2 24 24 0 24-26 24h-64q-26 0-26-18z\" />\n      <g class=\"h\">\n        <path stroke=\"var(--a)\" stroke-width=\"15\" d=\"M200 118q34 8 36-54\" />\n        <path class=\"fa\" d=\"M226 48h26q14 2 14 13t-14 10h-26z\" />\n        <circle class=\"fi\" cx=\"243\" cy=\"56\" r=\"3\" />\n        <path class=\"fa\" d=\"m228 38 8 14h-10z\" />\n      </g>\n      <path stroke=\"var(--a)\" stroke-width=\"5\" d=\"M97 122q-10 8-7 26\" />\n      <path class=\"fi\" d=\"M132 92q26-14 52 0l4 34h-60z\" />\n      <path stroke=\"var(--b)\" stroke-width=\"4\" d=\"M130 112h56\" />\n    </g>\n  </svg>\n</div>"},js:null},
{...{"id":"coffee-finjan","cat":"oasis","name":"Arabic Coffee","ar":"قهوة عربية","how":"tap","css":".d {\n  transform-origin: 96px 100px;\n  transition: 0.45s;\n}\n.pour .d {\n  transform: rotate(26deg);\n}\n.s {\n  opacity: 0;\n}\n.pour .s {\n  opacity: 1;\n  transition: 0.1s 0.35s;\n}\n.l {\n  transform-box: fill-box;\n  transform-origin: 50% 100%;\n  transform: scaleY(0);\n  transition: 0.8s 0.4s;\n}\n.f .l {\n  transform: none;\n}\n.c.shake {\n  animation: s 0.12s 6 alternate;\n}\n@keyframes s {\n  from {\n    transform: translateX(-5px);\n  }\n  to {\n    transform: translateX(5px);\n  }\n}\np {\n  position: absolute;\n  right: 16px;\n  top: 18px;\n  font-size: 15px;\n  font-weight: 600;\n  max-width: 130px;\n  text-align: right;\n}","html":"<button class=\"scene\" aria-label=\"Pour\">\n  <svg viewBox=\"0 0 320 220\">\n    <g class=\"d\">\n      <path class=\"fa\" d=\"M70 62h48l6 26q24 30 8 72H56q-16-42 8-72z\" />\n      <path class=\"fb\" d=\"M66 58q28-40 56 0z\" />\n      <path class=\"fb\" d=\"M94 14l5 18H89z\" />\n      <path class=\"fa\" d=\"M118 84q36-6 60 12-26 4-50 30z\" />\n      <path stroke=\"var(--a)\" stroke-width=\"8\" d=\"M66 76q-40 6-14 66\" />\n      <path stroke=\"var(--b)\" stroke-width=\"5\" d=\"M56 104h76\" />\n    </g>\n    <path class=\"s\" stroke=\"#a8702c\" stroke-width=\"5\" d=\"M194 128q16 6 18 40\" />\n    <g class=\"c\">\n      <clipPath id=\"c\"><path d=\"M186 148h56q0 44-28 44t-28-44z\" /></clipPath>\n      <path class=\"fp\" d=\"M186 148h56q0 44-28 44t-28-44z\" />\n      <g clip-path=\"url(#c)\">\n        <rect class=\"l\" fill=\"#a8702c\" stroke=\"none\" x=\"186\" y=\"166\" width=\"56\" height=\"28\" />\n      </g>\n      <path stroke=\"var(--a)\" stroke-width=\"4\" d=\"M188 158h52\" />\n    </g>\n  </svg>\n  <p></p>\n</button>"},js:el => {
  const b = q(el, 'button'),
    c = q(el, '.c'),
    p = q(el, 'p'),
    T = ['Tap to pour', 'Tap to drink', 'Shake the cup: no more'];
  let n = 0,
    k = 0;
  const say = () => (p.textContent = T[n]);
  say();
  b.onclick = () => {
    c.classList.remove('shake');
    if (n === 0) {
      b.classList.add('pour', 'f');
      setTimeout(() => b.classList.remove('pour'), 1200);
      n = 1;
    } else if (n === 1) {
      b.classList.remove('f');
      n = ++k % 3 ? 0 : 2;
    } else {
      void c.getBoundingClientRect();
      c.classList.add('shake');
      n = 0;
    }
    say();
  };
}},
{...{"id":"crescent-watch","cat":"oasis","name":"Crescent Watch","ar":"ترائي الهلال","how":"drag","css":".scene {\n  width: 100%;\n  height: 100%;\n  background: #081422;\n  overflow: hidden;\n}\n.m {\n  position: absolute;\n  width: 44px;\n  height: 44px;\n  border-radius: 50%;\n  box-shadow: inset 7px -7px 0 -1px var(--b);\n  left: 68%;\n  top: 22%;\n}\n.d {\n  position: absolute;\n  inset: 0;\n  background: #081422;\n  opacity: 0.93;\n  -webkit-mask: radial-gradient(\n    circle 46px at var(--x) var(--y),\n    transparent 98%,\n    #000\n  );\n  mask: radial-gradient(\n    circle 46px at var(--x) var(--y),\n    transparent 98%,\n    #000\n  );\n}\n.o {\n  position: absolute;\n  width: 104px;\n  height: 104px;\n  margin: -52px;\n  left: var(--x);\n  top: var(--y);\n  border: 8px solid var(--a);\n  border-radius: 50%;\n}\n.o::after {\n  content: \"\";\n  position: absolute;\n  left: 78px;\n  top: 78px;\n  width: 62px;\n  height: 16px;\n  border-radius: 8px;\n  background: var(--a);\n  rotate: 45deg;\n  transform-origin: 0 50%;\n}\np {\n  position: absolute;\n  left: 0;\n  right: 0;\n  bottom: 16px;\n  text-align: center;\n  color: #fff;\n  font-weight: 600;\n}\n.st {\n  position: absolute;\n  inset: 0;\n  background:\n    radial-gradient(2px 2px at 20% 30%, #fff, transparent),\n    radial-gradient(2px 2px at 40% 16%, #fff, transparent),\n    radial-gradient(3px 3px at 86% 50%, #fff, transparent),\n    radial-gradient(2px 2px at 30% 62%, #fff, transparent),\n    radial-gradient(2px 2px at 56% 44%, #fff, transparent);\n}","html":"<div class=\"scene\">\n  <i class=\"st\"></i>\n  <i class=\"m\"></i>\n  <i class=\"d\"></i>\n  <i class=\"o\"></i>\n  <p>Find the crescent</p>\n</div>"},js:el => {
  const s = q(el, '.scene'),
    m = q(el, '.m'),
    p = q(el, 'p');
  let X = 0.3,
    Y = 0.45;
  const set = e => {
    s.style.setProperty('--x', e.fx * 100 + '%');
    s.style.setProperty('--y', e.fy * 100 + '%');
    const a = q(el, '.o').getBoundingClientRect(),
      b = m.getBoundingClientRect(),
      d = Math.hypot(a.x + a.width / 2 - b.x - b.width / 2, a.y + a.height / 2 - b.y - b.height / 2);
    p.textContent = d < a.width * 0.3 ? 'There it is!' : 'Find the crescent';
  };
  set({ fx: X, fy: Y });
  hover(s, set);
  drag(s, set);
}},
{...{"id":"date-harvest","cat":"oasis","name":"Date Harvest","ar":"جني التمر","how":"tap","css":"button {\n  position: absolute;\n  width: 30px;\n  height: 36px;\n}\nbutton i {\n  position: absolute;\n  inset: 4px 5px;\n  border-radius: 50%;\n  background: var(--a);\n  transition: 0.15s;\n}\nbutton:hover i {\n  scale: 1.1;\n}\n.go {\n  pointer-events: none;\n}\n.go i {\n  transition:\n    transform 0.5s cubic-bezier(0.5, 0, 0.9, 0.6),\n    opacity 0.1s 0.5s;\n  transform: translateY(var(--d));\n  opacity: 0;\n}\np {\n  position: absolute;\n  left: 0;\n  right: 0;\n  bottom: 19px;\n  text-align: center;\n  font-weight: 700;\n  color: var(--p);\n  font-size: 20px;\n  z-index: 2;\n}\n.b {\n  position: absolute;\n  left: 100px;\n  bottom: 10px;\n  width: 120px;\n  height: 48px;\n  background: var(--i);\n  clip-path: polygon(0 0, 100% 0, 86% 100%, 14% 100%);\n  z-index: 1;\n}","html":"<div class=\"scene\">\n  <svg viewBox=\"0 0 320 220\">\n    <g stroke=\"var(--b)\" stroke-width=\"5\">\n      <path\n        d=\"M160-6v30M160 20q-60 6-66 74M160 20q-30 10-32 90M160 20v100M160 20q30 10 32 90M160 20q60 6 66 74\"\n      />\n    </g>\n  </svg>\n  <i class=\"b\"></i>\n  <p>0</p>\n</div>"},js:el => {
  const s = q(el, '.scene');
  let n = 0;
  const P = [
    [78, 62],
    [92, 88],
    [66, 88],
    [110, 80],
    [126, 104],
    [104, 112],
    [144, 70],
    [146, 104],
    [130, 66],
    [168, 104],
    [178, 76],
    [190, 108],
    [210, 62],
    [204, 88],
    [224, 90],
  ];
  const grow = () => {
    s.insertAdjacentHTML(
      'beforeend',
      P.map(
        ([x, y], i) =>
          `<button aria-label="Date ${i + 1}" style="left:${x}px;top:${y - 26}px;--d:${190 - y}px"><i></i></button>`,
      ).join(''),
    );
    qa(s, 'button:not(.go)').forEach(
      b =>
        (b.onclick = () => {
          b.classList.add('go');
          setTimeout(() => {
            b.remove();
            q(el, 'p').textContent = ++n;
            if (!q(s, 'button')) grow();
          }, 600);
        }),
    );
  };
  grow();
}},
{...{"id":"dune-wind","cat":"oasis","name":"Wind on the Dunes","ar":"ريح على الكثبان","how":"drag","css":"canvas {\n  cursor: grab;\n}","html":"<canvas></canvas>"},js:el => {
  const c = q(el, 'canvas'),
    x = pen(c),
    A = tint(el, 'a'),
    Y = tint(el, 'b'),
    I = tint(el, 'i'),
    P = tint(el, 'p'),
    W = x.w,
    H = x.h;
  let w = 26,
    o = 0;
  const S = Array.from({ length: 60 }, () => ({ x: rnd(0, W), y: rnd(90, H), s: rnd(0.5, 1.6) }));
  drag(c, p => (w = clamp(w + p.mx * 4, -420, 420)));
  loop(el, dt => {
    w += (Math.sign(w || 1) * 26 - w) * 0.02;
    o += w * dt * 0.3;
    x.clearRect(0, 0, W, H);
    x.fillStyle = P;
    x.beginPath();
    x.arc(W * 0.7, 58, 26, 0, 7);
    x.fill();
    [
      [118, 26, 90, Y, 0.4],
      [150, 22, 70, A, 0.7],
      [186, 16, 54, I, 1.1],
    ].forEach(([y, h, l, k, s], n) => {
      x.fillStyle = k;
      x.beginPath();
      x.moveTo(0, H);
      for (let i = 0; i <= W; i += 4) {
        const u = (i - o * s) / l,
          f = u - Math.floor(u / 6.283) * 6.283;
        const v = f < 4.4 ? Math.sin((f / 4.4) * 1.5708) : Math.cos(((f - 4.4) / 1.883) * 1.5708);
        x.lineTo(i, y - v * h * (n ? 1 : 1.3));
      }
      x.lineTo(W, H);
      x.fill();
    });
    x.strokeStyle = P;
    x.lineWidth = 2;
    x.globalAlpha = clamp(Math.abs(w) / 160);
    for (const s of S) {
      s.x = (s.x + w * s.s * dt * 2 + W) % W;
      x.beginPath();
      x.moveTo(s.x, s.y);
      x.lineTo(s.x - w * 0.06 * s.s, s.y);
      x.stroke();
    }
    x.globalAlpha = 1;
  });
}},
{...{"id":"falcon-glide","cat":"oasis","name":"Falcon Glide","ar":"تحليق الصقر","how":"hover","css":"canvas {\n  cursor: none;\n}","html":"<canvas></canvas>"},js:el => {
  const c = q(el, 'canvas'),
    x = pen(c),
    A = tint(el, 'a'),
    Y = tint(el, 'b'),
    I = tint(el, 'i'),
    P = tint(el, 'p'),
    W = x.w,
    H = x.h;
  let X = W / 2,
    y = H / 2,
    a = 0,
    m = null;
  const C = Array.from({ length: 5 }, (_, i) => ({
    x: (i * W) / 4,
    y: 30 + ((i * 47) % (H - 50)),
    s: rnd(0.6, 1.2),
  }));
  hover(
    c,
    p => (m = p),
    () => (m = null),
  );
  drag(
    c,
    p => (m = p),
    () => (m = null),
  );
  loop(el, (dt, t) => {
    const g = m ?? { x: W / 2 + Math.cos(t * 0.7) * 80, y: H / 2 + Math.sin(t * 1.4) * 40 },
      vx = (g.x - X) * 3,
      vy = (g.y - y) * 3;
    X += vx * dt;
    y += vy * dt;
    a += (clamp(vx * 0.004, -0.7, 0.7) - a) * 0.1;
    x.clearRect(0, 0, W, H);
    x.fillStyle = P;
    C.forEach(k => {
      k.x -= 34 * k.s * dt;
      if (k.x < -60) {
        k.x = W + 60;
        k.y = rnd(20, H - 20);
      }
      x.beginPath();
      x.roundRect(k.x - 34 * k.s, k.y, 68 * k.s, 16 * k.s, 8);
      x.fill();
    });
    const f = Math.sin(t * 5) * clamp(1 - Math.abs(a) * 1.5) * 12 - 8;
    x.save();
    x.translate(X, y);
    x.rotate(a);
    x.fillStyle = I;
    for (const s of [1, -1]) {
      x.beginPath();
      x.moveTo(0, -8);
      x.quadraticCurveTo(s * 34, -26 + f, s * 78, f);
      x.lineTo(s * 62, 6 + f * 0.6);
      x.lineTo(s * 56, 0 + f * 0.6);
      x.lineTo(s * 44, 12 + f * 0.4);
      x.lineTo(s * 36, 6 + f * 0.4);
      x.lineTo(0, 14);
      x.fill();
    }
    x.fillStyle = A;
    x.beginPath();
    x.ellipse(0, 2, 10, 22, 0, 0, 7);
    x.fill();
    x.beginPath();
    x.moveTo(-6, 18);
    x.lineTo(-13, 38);
    x.lineTo(13, 38);
    x.lineTo(6, 18);
    x.fill();
    x.fillStyle = Y;
    x.beginPath();
    x.moveTo(-4, -18);
    x.lineTo(0, -29);
    x.lineTo(4, -18);
    x.fill();
    x.restore();
  });
}},
{...{"id":"fanous-lantern","cat":"oasis","name":"Lantern","ar":"فانوس","how":"tap","css":".r {\n  opacity: 0;\n  transform-origin: 160px 118px;\n  transition: opacity 0.5s;\n}\n.on .r {\n  opacity: 0.9;\n  animation: r 14s linear infinite;\n}\n@keyframes r {\n  to {\n    transform: rotate(360deg);\n  }\n}\n.g {\n  fill: var(--i);\n  opacity: 0.35;\n  transition: 0.4s;\n}\n.on .g {\n  fill: var(--b);\n  opacity: 1;\n}\n.s {\n  animation: s 3s ease-in-out infinite alternate;\n  transform-origin: 160px 0;\n}\n@keyframes s {\n  from {\n    transform: rotate(-4deg);\n  }\n  to {\n    transform: rotate(4deg);\n  }\n}","html":"<button class=\"scene\" role=\"switch\" aria-checked=\"false\" aria-label=\"Lantern\">\n  <svg viewBox=\"0 0 320 220\">\n    <g class=\"r\" stroke=\"var(--b)\" stroke-width=\"6\">\n      <path\n        d=\"M160 10v24M160 202v24M52 118h24M244 118h24M84 42l16 16M220 178l16 16M84 194l16-16M220 58l16-16\"\n      />\n    </g>\n    <g class=\"s\">\n      <path stroke-width=\"3\" d=\"M160 0v30\" />\n      <circle cx=\"160\" cy=\"36\" r=\"7\" stroke=\"var(--a)\" stroke-width=\"5\" />\n      <path class=\"fa\" d=\"M128 68q32-44 64 0zM120 68h80v10h-80zM126 162h68l10 18h-88z\" />\n      <path class=\"g\" stroke=\"none\" d=\"M126 78h68l6 42-6 42h-68l-6-42z\" />\n      <path\n        stroke=\"var(--a)\"\n        stroke-width=\"5\"\n        d=\"M126 78l-6 42 6 42M194 78l6 42-6 42M160 78v84M142 78v84M178 78v84M120 120h80\"\n      />\n    </g>\n  </svg>\n</button>"},js:el => flip(q(el, 'button'))},
{...{"id":"henna-draw","cat":"oasis","name":"Henna Drawing","ar":"رسم الحناء","how":"drag","css":"canvas {\n  cursor: crosshair;\n}\nbutton {\n  position: absolute;\n  right: 12px;\n  bottom: 12px;\n  height: 40px;\n  padding: 0 14px;\n  border-radius: 12px;\n  background: var(--p);\n  font-weight: 600;\n  font-size: 14px;\n}","html":"<canvas></canvas>\n<button>Clear</button>"},js:el => {
  const c = q(el, 'canvas'),
    x = pen(c),
    A = tint(el, 'a'),
    X = x.w / 2,
    Y = x.h / 2,
    N = 8;
  let l;
  x.strokeStyle = x.fillStyle = A;
  x.lineWidth = 3;
  const put = (a, b) => {
    for (let i = 0; i < N; i++)
      for (const m of [1, -1]) {
        x.save();
        x.translate(X, Y);
        x.rotate((i * 6.2832) / N);
        x.scale(1, m);
        x.beginPath();
        x.moveTo(a.x - X, a.y - Y);
        x.lineTo(b.x - X, b.y - Y);
        x.stroke();
        x.restore();
      }
  };
  drag(
    c,
    p => {
      put(l, p);
      l = p;
    },
    null,
    p => {
      l = p;
      put(p, { x: p.x + 0.1, y: p.y });
    },
  );
  const start = () => {
    x.clearRect(0, 0, x.w, x.h);
    let a = { x: X + 18, y: Y };
    for (let t = 0; t <= 1; t += 0.04) {
      const b = { x: X + 18 + t * 66, y: Y - Math.sin(t * 3.14) * 24 * (1 - t * 0.4) };
      put(a, b);
      a = b;
    }
    for (let t = 0; t <= 6.3; t += 0.3) {
      const b = { x: X + 56 + Math.cos(t) * 7, y: Y - 7 + Math.sin(t) * 7 };
      if (t) put(a, b);
      a = b;
    }
  };
  start();
  q(el, 'button').onclick = () => x.clearRect(0, 0, x.w, x.h);
}},
{...{"id":"incense-smoke","cat":"oasis","name":"Incense Burner","ar":"مبخرة","how":"hover","css":"canvas {\n}","html":"<canvas></canvas>\n<svg viewBox=\"0 0 320 220\" class=\"v\">\n  <path class=\"fa\" d=\"M124 146h72l-14 26h-44zM138 172h44l12 28h-68z\" />\n  <path class=\"fi\" d=\"M118 138h84v10h-84z\" />\n  <path class=\"fb\" d=\"M160 178l8 12h-16z\" />\n  <path stroke=\"var(--b)\" stroke-width=\"4\" d=\"M134 157h52\" />\n</svg>"},js:el => {
  const v = q(el, '.v');
  v.style.cssText =
    'position:absolute;width:320px;height:220px;left:50%;top:50%;translate:-50% -50%;pointer-events:none';
  const c = q(el, 'canvas'),
    x = pen(c),
    P = tint(el, 'p'),
    I = tint(el, 'i');
  let S = [],
    m = null,
    w = 0;
  hover(
    c,
    p => {
      if (m) w = clamp(w + (p.x - m.x) * 1.4, -120, 120);
      m = p;
    },
    () => (m = null),
  );
  const X = x.w / 2,
    Y = x.h / 2 + 26;
  let e = 0;
  loop(el, (dt, t) => {
    w *= 0.97;
    if ((e -= dt) < 0) {
      e = 0.035;
      S.push({ x: X + Math.sin(t * 2) * 5, y: Y, a: 0, p: t });
    }
    x.clearRect(0, 0, x.w, x.h);
    x.fillStyle = P;
    S = S.filter(s => {
      s.a += dt;
      s.y -= 42 * dt;
      s.x += (Math.sin(s.p * 2.2 + s.a * 2.4) * 22 * s.a * 0.6 + w * s.a * 0.6) * dt;
      x.globalAlpha = clamp(0.42 - s.a * 0.1);
      x.beginPath();
      x.arc(s.x, s.y, 4 + s.a * 6, 0, 7);
      x.fill();
      return s.a < 4;
    });
    x.globalAlpha = 1;
  });
}},
{...{"id":"misbaha-beads","cat":"oasis","name":"Prayer Beads","ar":"مسبحة","how":"tap","css":"canvas {\n  cursor: pointer;\n}","html":"<canvas tabindex=\"0\" role=\"button\" aria-label=\"Count a bead\"></canvas>"},js:el => {
  const c = q(el, 'canvas'),
    x = pen(c),
    A = tint(el, 'a'),
    Y = tint(el, 'b'),
    I = tint(el, 'i'),
    X = x.w / 2,
    Z = 104,
    N = 33;
  let n = 0;
  let k = 0;
  const s = spring(v => (k = v), { k: 180, d: 16 });
  const go = () => {
    n++;
    s.to(n);
  };
  c.onpointerdown = go;
  c.onkeydown = e => {
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      go();
    }
  };
  loop(
    el,
    () => {
      x.clearRect(0, 0, x.w, x.h);
      x.strokeStyle = I;
      x.lineWidth = 2;
      x.beginPath();
      x.ellipse(X, Z, 116, 78, 0, 0, 7);
      x.stroke();
      for (let i = 0; i < N; i++) {
        const p = (i + k) / N,
          f = p % 1,
          a = 1.5708 + 0.2 + f * (6.283 - 0.4),
          u = X + Math.cos(a) * 116,
          v = Z + Math.sin(a) * 78;
        x.fillStyle = i % 11 ? A : Y;
        x.beginPath();
        x.arc(u, v, i % 11 ? 9 : 7, 0, 7);
        x.fill();
        x.fillStyle = '#ffffff66';
        x.beginPath();
        x.arc(u - 3, v - 3, 2.6, 0, 7);
        x.fill();
      }
      x.fillStyle = Y;
      x.beginPath();
      x.roundRect(X - 6, Z + 74, 12, 22, 5);
      x.fill();
      x.strokeStyle = I;
      x.lineWidth = 2.5;
      for (let i = -2; i < 3; i++) {
        x.beginPath();
        x.moveTo(X, Z + 94);
        x.lineTo(X + i * 4, x.h - 6);
        x.stroke();
      }
      x.fillStyle = I;
      x.font = '700 40px "Readex Pro Variable",system-ui';
      x.textAlign = 'center';
      x.fillText(n % N || (n ? N : 0), X, Z + 14);
    },
    1,
  );
}},
{...{"id":"palm-sway","cat":"oasis","name":"Palm Breeze","ar":"نخلة في النسيم","how":"hover","css":"canvas {\n}","html":"<canvas></canvas>"},js:el => {
  const c = q(el, 'canvas'),
    x = pen(c),
    A = tint(el, 'a'),
    Y = tint(el, 'b'),
    I = tint(el, 'i'),
    X = x.w / 2,
    G = x.h - 22;
  let w = 0,
    l;
  const D = [];
  hover(
    c,
    p => {
      if (l !== undefined) w = clamp(w + (p.x - l) * 0.012, -1.4, 1.4);
      l = p.x;
    },
    () => (l = undefined),
  );
  c.addEventListener('click', () => {
    for (let i = 0; i < 3; i++) D.push({ x: X + rnd(-20, 20), y: 78, v: 0 });
  });
  loop(el, (dt, t) => {
    w *= 0.97;
    const b = w + Math.sin(t * 1.3) * 0.12,
      T = X + b * 46;
    x.clearRect(0, 0, x.w, x.h);
    x.fillStyle = Y;
    x.beginPath();
    x.ellipse(X, G + 14, 150, 26, 0, 0, 7);
    x.fill();
    x.strokeStyle = I;
    x.lineWidth = 13;
    x.beginPath();
    x.moveTo(X - 10, G + 4);
    x.quadraticCurveTo(X - 14, 120, T, 64);
    x.stroke();
    x.strokeStyle = '#ffffff55';
    x.lineWidth = 2;
    for (let i = 1; i < 9; i++) {
      const k = i / 9,
        u = (1 - k) ** 2 * (X - 10) + 2 * (1 - k) * k * (X - 14) + k * k * T,
        v = (1 - k) ** 2 * (G + 4) + 2 * (1 - k) * k * 120 + k * k * 64;
      x.beginPath();
      x.moveTo(u - 5, v);
      x.lineTo(u + 5, v + 2);
      x.stroke();
    }
    x.strokeStyle = A;
    for (let i = 0; i < 9; i++) {
      const a = -3.5 + i * 0.485 + b * 0.25 + Math.sin(t * 2 + i) * 0.03,
        L = 82,
        ex = T + Math.cos(a) * L,
        ey = 64 + Math.sin(a) * L * 0.5 + 34;
      x.lineWidth = 9;
      x.beginPath();
      x.moveTo(T, 64);
      x.quadraticCurveTo(T + Math.cos(a) * L * 0.6, 64 + Math.sin(a) * L * 0.7 - 8, ex, ey);
      x.stroke();
    }
    x.fillStyle = Y;
    [
      [-10, 78],
      [6, 82],
      [-2, 88],
      [14, 76],
    ].forEach(([p, r]) => {
      x.beginPath();
      x.ellipse(T + p, r, 6, 8, 0, 0, 7);
      x.fill();
    });
    for (const d of D) {
      d.v += 500 * dt;
      d.y = Math.min(G, d.y + d.v * dt);
      x.beginPath();
      x.ellipse(d.x, d.y, 6, 8, 0, 0, 7);
      x.fillStyle = I;
      x.fill();
    }
    if (D.length > 24) D.splice(0, 3);
  });
}},
{...{"id":"reed-pen","cat":"oasis","name":"Reed Pen","ar":"قلم القصب","how":"drag","css":"canvas {\n  cursor: crosshair;\n  touch-action: none;\n}\nbutton {\n  position: absolute;\n  right: 12px;\n  bottom: 12px;\n  height: 40px;\n  padding: 0 14px;\n  border-radius: 12px;\n  background: var(--p);\n  font-weight: 600;\n  font-size: 14px;\n}","html":"<canvas></canvas>\n<button>Clear</button>"},js:el => {
  const c = q(el, 'canvas'),
    x = pen(c),
    I = tint(el, 'i');
  let l;
  const dx = 7,
    dy = -9;
  x.fillStyle = I;
  const nib = (a, b) => {
    x.beginPath();
    x.moveTo(a.x - dx, a.y - dy);
    x.lineTo(a.x + dx, a.y + dy);
    x.lineTo(b.x + dx, b.y + dy);
    x.lineTo(b.x - dx, b.y - dy);
    x.fill();
    x.strokeStyle = I;
    x.lineWidth = 1.5;
    x.beginPath();
    x.moveTo(b.x - dx, b.y - dy);
    x.lineTo(b.x + dx, b.y + dy);
    x.stroke();
  };
  drag(
    c,
    p => {
      nib(l, p);
      l = p;
    },
    null,
    p => {
      l = p;
      nib(p, p);
    },
  );
  const cx = x.w / 2,
    cy = x.h / 2;
  let a,
    t = 0;
  const at2 = k =>
    k < 0.72
      ? { x: cx + 92 - (k / 0.72) * 178, y: cy - 16 + Math.sin((k / 0.72) * 3.14) * 52 }
      : { x: cx - 86 + (k - 0.72) * 34, y: cy - 16 - (k - 0.72) * 70 };
  loop(el, dt => {
    if (t >= 1) return;
    for (let i = 0; i < 4; i++) {
      t += dt * 0.2;
      const b = at2(Math.min(1, t));
      if (a) nib(a, b);
      a = b;
    }
    if (t >= 1) nib({ x: cx, y: cy - 34 }, { x: cx + 8, y: cy - 26 });
  });
  q(el, 'button').onclick = () => {
    t = 1;
    x.clearRect(0, 0, x.w, x.h);
  };
}},
{...{"id":"sadu-weave","cat":"oasis","name":"Sadu Weave","ar":"نسيج السدو","how":"tap","css":".g {\n  display: grid;\n  grid-template-columns: repeat(14, 1fr);\n  width: 280px;\n  height: 160px;\n  overflow: hidden;\n  border-radius: 4px;\n  align-content: end;\n}\ni {\n  height: 16px;\n  transition: 0.2s;\n}\nbutton {\n  position: absolute;\n  inset: 0;\n  width: 100%;\n}\ni.n {\n  animation: n 0.3s backwards;\n}\n@keyframes n {\n  from {\n    transform: scaleX(0);\n  }\n}\n.s {\n  position: absolute;\n  width: 30px;\n  height: 12px;\n  border-radius: 12px;\n  background: var(--i);\n  top: 12px;\n  left: 20px;\n  transition: left 0.45s ease-in-out;\n}\n.k .s {\n  left: 270px;\n}","html":"<div class=\"scene\" style=\"display: grid; place-items: center\">\n  <i class=\"s\"></i>\n  <div class=\"g\"></div>\n  <button aria-label=\"Weave a row\"></button>\n</div>"},js:el => {
  const g = q(el, '.g'),
    s = q(el, '.scene'),
    C = ['var(--a)', 'var(--p)', 'var(--b)', 'var(--i)'];
  let n = 0;
  const row = an => {
    const y = n % 20,
      o = [];
    for (let x = 0; x < 14; x++) {
      const d = Math.abs(x - 6.5) + 0.5,
        z = y % 10,
        t = Math.min(z, 9 - z);
      o.push(y % 10 === 0 ? 3 : (d + t) % 7 < 1 ? 1 : (d + t) % 7 < 3 ? 0 : (d + t) % 7 < 4 ? 2 : 0);
    }
    g.insertAdjacentHTML(
      'afterbegin',
      o
        .map(
          (k, i) =>
            `<i ${an ? `class="n" style="animation-delay:${i * 25}ms;background:${C[k]}"` : `style="background:${C[k]}"`}></i>`,
        )
        .join(''),
    );
    n++;
    while (g.children.length > 140) g.lastChild.remove();
  };
  for (let i = 0; i < 6; i++) row();
  q(el, 'button').onclick = () => {
    s.classList.toggle('k');
    row(1);
  };
}},
{...{"id":"star-lattice","cat":"oasis","name":"Star Lattice","ar":"زخرفة هندسية","how":"drag","css":".s {\n  position: absolute;\n  inset: 0;\n}","html":"<canvas></canvas>\n<div class=\"s\"></div>"},js:el => {
  const x = pen(q(el, 'canvas')),
    A = tint(el, 'a'),
    Y = tint(el, 'b'),
    P = tint(el, 'p'),
    R = 40;
  slide(
    q(el, '.s'),
    v => {
      x.clearRect(0, 0, x.w, x.h);
      const n = 8,
        a0 = 0.3927,
        th = 0.5 + v * 0.75;
      for (let y = R - 10; y < x.h + R; y += R * 2)
        for (let X = ((x.w / 2) % (R * 2)) - R * 2; X < x.w + R; X += R * 2) {
          const pt = (r, a) => [X + Math.cos(a) * r, y + Math.sin(a) * r],
            r2 = R * (0.32 + v * 0.5);
          x.beginPath();
          for (let i = 0; i < n * 2; i++) x.lineTo(...pt(i % 2 ? r2 : R * 1.08, i * a0));
          x.closePath();
          x.fillStyle = A;
          x.fill();
          x.strokeStyle = P;
          x.lineWidth = 2.5;
          x.stroke();
          x.beginPath();
          for (let i = 0; i < n * 2; i++) x.lineTo(...pt(i % 2 ? r2 * 0.34 : r2 * 0.72, i * a0 + th));
          x.closePath();
          x.fillStyle = Y;
          x.fill();
          x.stroke();
          x.beginPath();
          for (let i = 0; i < 8; i++) {
            const a = i * 0.7854,
              r = i % 2 ? R * 0.2 : R * 0.44;
            x.lineTo(X + R + Math.cos(a + th) * r, y + R + Math.sin(a + th) * r);
          }
          x.closePath();
          x.fillStyle = Y;
          x.fill();
          x.stroke();
        }
    },
    0.4,
    { label: 'Pattern' },
  );
}},
{...{"id":"tent-open","cat":"oasis","name":"Desert Tent","ar":"خيمة","how":"tap","css":".l,\n.r {\n  transition: 0.7s cubic-bezier(0.4, 0, 0.3, 1.2);\n}\n.on .l {\n  transform: scaleX(0.22);\n  transform-origin: 112px 0;\n}\n.on .r {\n  transform: scaleX(0.22);\n  transform-origin: 208px 0;\n}\n.i {\n  opacity: 0.3;\n  transition: 0.6s;\n}\n.on .i {\n  opacity: 1;\n}\n.st {\n  animation: t 2s infinite alternate;\n}\n.st:nth-child(2n) {\n  animation-delay: -1s;\n}\n@keyframes t {\n  to {\n    opacity: 0.2;\n  }\n}\n.f {\n  animation: f 1.2s infinite alternate ease-in-out;\n  transform-origin: 160px 24px;\n}\n@keyframes f {\n  to {\n    transform: skewY(10deg);\n  }\n}","html":"<button class=\"scene\" role=\"switch\" aria-checked=\"false\" aria-label=\"Tent\">\n  <svg viewBox=\"0 0 320 220\">\n    <g class=\"fp\">\n      <circle class=\"st\" cx=\"40\" cy=\"40\" r=\"3\" />\n      <circle class=\"st\" cx=\"76\" cy=\"22\" r=\"2\" />\n      <circle class=\"st\" cx=\"250\" cy=\"30\" r=\"3\" />\n      <circle class=\"st\" cx=\"286\" cy=\"62\" r=\"2\" />\n    </g>\n    <path class=\"fa\" d=\"M160 44 296 150v40H24v-40z\" />\n    <path stroke=\"var(--p)\" stroke-width=\"6\" stroke-dasharray=\"12 10\" d=\"M34 160h252\" />\n    <path class=\"fi\" d=\"M160 90l52 100H108z\" />\n    <g class=\"i\">\n      <circle class=\"fb\" cx=\"160\" cy=\"160\" r=\"14\" />\n      <path class=\"fa\" d=\"M136 178h48v12h-48z\" />\n      <path stroke-width=\"2\" stroke=\"var(--b)\" d=\"M160 112v34\" />\n    </g>\n    <path class=\"l fp\" d=\"M160 90v100h-52z\" />\n    <path class=\"r fp\" d=\"M160 90v100h52z\" />\n    <path stroke-width=\"5\" d=\"M160 46V22\" />\n    <path class=\"f fb\" d=\"M160 22l28 9-28 9z\" />\n  </svg>\n</button>"},js:el => flip(q(el, 'button'))},
{...{"id":"ball-pit","cat":"physics","name":"Ball Pit","ar":"حوض الكرات","how":"drag","css":"","html":"<canvas></canvas>"},js:el => {
  const c = q(el, 'canvas'),
    x = pen(c),
    C = ['a', 'b', 'i', 'p'].map(n => tint(el, n)),
    B = Array.from({ length: 26 }, (_, i) => ({
      x: rnd(20, x.w - 20),
      y: rnd(-120, x.h - 20),
      r: rnd(11, 20),
      vx: 0,
      vy: 0,
      c: C[i % 4],
    }));
  let m = null;
  hover(
    c,
    p => (m = p),
    () => (m = null),
  );
  drag(
    c,
    p => (m = p),
    () => (m = null),
    p => (m = p),
  );
  loop(
    el,
    dt => {
      for (let k = 0; k < 2; k++) {
        const h = dt / 2;
        for (const b of B) {
          b.vy += 700 * h;
          if (m) {
            const dx = b.x - m.x,
              dy = b.y - m.y,
              d = Math.hypot(dx, dy) || 1;
            if (d < 62) {
              b.vx += (dx / d) * 3800 * h;
              b.vy += (dy / d) * 3800 * h;
            }
          }
          b.vx *= 0.995;
          b.x += b.vx * h;
          b.y += b.vy * h;
          if (b.x < b.r) {
            b.x = b.r;
            b.vx *= -0.5;
          }
          if (b.x > x.w - b.r) {
            b.x = x.w - b.r;
            b.vx *= -0.5;
          }
          if (b.y > x.h - b.r) {
            b.y = x.h - b.r;
            b.vy *= -0.4;
            b.vx *= 0.97;
          }
        }
        for (let i = 0; i < B.length; i++)
          for (let j = 0; j < i; j++) {
            const a = B[i],
              b = B[j],
              dx = a.x - b.x,
              dy = a.y - b.y,
              d = Math.hypot(dx, dy) || 1,
              o = a.r + b.r - d;
            if (o > 0) {
              const nx = dx / d,
                ny = dy / d;
              a.x += (nx * o) / 2;
              a.y += (ny * o) / 2;
              b.x -= (nx * o) / 2;
              b.y -= (ny * o) / 2;
              const v = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
              if (v < 0) {
                a.vx -= v * nx * 0.7;
                a.vy -= v * ny * 0.7;
                b.vx += v * nx * 0.7;
                b.vy += v * ny * 0.7;
              }
            }
          }
      }
      x.clearRect(0, 0, x.w, x.h);
      for (const b of B) {
        x.fillStyle = b.c;
        x.beginPath();
        x.arc(b.x, b.y, b.r, 0, 7);
        x.fill();
      }
    },
    1,
  );
}},
{...{"id":"bead-maze","cat":"physics","name":"Bead Maze","ar":"خرز السلك","how":"drag","css":"svg {\n  touch-action: none;\n}\npath {\n  stroke: var(--i);\n}\ncircle {\n  stroke: none;\n  cursor: grab;\n}","html":"<svg viewBox=\"0 0 240 150\" width=\"240\"><path id=\"w\" d=\"M20 130C20 20 70 20 80 80S130 150 140 70 190 10 220 130\" stroke-width=\"7\"/></svg>"},js:el => {
  const s = q(el, 'svg'),
    w = q(el, 'path'),
    L = w.getTotalLength(),
    v = [0.12, 0.24, 0.7],
    C = ['a', 'b', 'a'];
  const c = v.map((_, i) => {
    const o = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    o.setAttribute('r', 15);
    o.style.fill = `var(--${C[i]})`;
    s.append(o);
    return o;
  });
  const put = () =>
    c.forEach((o, i) => {
      const p = w.getPointAtLength(v[i] * L);
      o.setAttribute('cx', p.x);
      o.setAttribute('cy', p.y);
    });
  const T = Array.from({ length: 121 }, (_, i) => {
    const p = w.getPointAtLength((i / 120) * L);
    return [p.x, p.y];
  });
  let k = 0;
  drag(
    s,
    p => {
      let b = v[k],
        bd = 1e9;
      T.forEach(([x, y], i) => {
        const t = i / 120;
        if (Math.abs(t - v[k]) > 0.12) return;
        const d = Math.hypot(x - p.x, y - p.y);
        if (d < bd) {
          bd = d;
          b = t;
        }
      });
      const g = 30 / L;
      v[k] = clamp(b, k ? v[k - 1] + g : 0.02, k < 2 ? v[k + 1] - g : 0.98);
      put();
    },
    null,
    p => {
      let m = 1e9;
      c.forEach((o, i) => {
        const d = Math.hypot(o.cx.baseVal.value - p.x, o.cy.baseVal.value - p.y);
        if (d < m) {
          m = d;
          k = i;
        }
      });
    },
  );
  put();
}},
{...{"id":"cloth-curtain","cat":"physics","name":"Cloth Curtain","ar":"ستارة قماشية","how":"hover","css":"","html":"<canvas></canvas>"},js:el => {
  const c = q(el, 'canvas'),
    x = pen(c),
    W = 15,
    H = 9,
    g = 14,
    x0 = (x.w - (W - 1) * g) / 2,
    P = [];
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++)
      P.push({
        x: x0 + i * g,
        y: 22 + j * g,
        px: x0 + i * g,
        py: 22 + j * g,
        f: !j && i % 2 === 0,
        hx: x0 + i * g,
      });
  const col = [tint(el, 'a'), tint(el, 'b')];
  let m = null,
    l;
  hover(
    c,
    p => {
      l = m || p;
      m = p;
    },
    () => (m = null),
  );
  loop(
    el,
    dt => {
      for (const p of P) {
        if (p.f) {
          p.x = p.hx;
          p.y = 22;
          continue;
        }
        const vx = (p.x - p.px) * 0.98,
          vy = (p.y - p.py) * 0.98;
        p.px = p.x;
        p.py = p.y;
        p.x += vx;
        p.y += vy + 520 * dt * dt;
        if (m && Math.hypot(p.x - m.x, p.y - m.y) < 26) {
          p.x += clamp(m.x - l.x, -6, 6) * 0.5;
          p.y += clamp(m.y - l.y, -6, 6) * 0.5;
        }
      }
      if (m) l = m;
      const link = (a, b) => {
        const dx = b.x - a.x,
          dy = b.y - a.y,
          d = Math.hypot(dx, dy) || 1,
          f = (d - g) / d / 2;
        a.x += dx * f;
        a.y += dy * f;
        b.x -= dx * f;
        b.y -= dy * f;
      };
      for (let k = 0; k < 4; k++)
        for (let j = 0; j < H; j++)
          for (let i = 0; i < W; i++) {
            const p = P[j * W + i];
            if (i < W - 1) link(p, P[j * W + i + 1]);
            if (j < H - 1) link(p, P[(j + 1) * W + i]);
          }
      x.clearRect(0, 0, x.w, x.h);
      for (let j = 0; j < H - 1; j++)
        for (let i = 0; i < W - 1; i++) {
          const a = P[j * W + i],
            b = P[j * W + i + 1],
            d = P[(j + 1) * W + i + 1],
            e = P[(j + 1) * W + i];
          x.fillStyle = x.strokeStyle = col[(i >> 1) % 2];
          x.lineWidth = 1;
          x.beginPath();
          x.moveTo(a.x, a.y);
          x.lineTo(b.x, b.y);
          x.lineTo(d.x, d.y);
          x.lineTo(e.x, e.y);
          x.closePath();
          x.fill();
          x.stroke();
        }
    },
    1,
  );
}},
{...{"id":"compass-needle","cat":"physics","name":"Compass Needle","ar":"إبرة البوصلة","how":"hover","css":"div {\n  width: 158px;\n  height: 158px;\n  border-radius: 50%;\n  background: var(--p);\n  border: 9px solid var(--i);\n  position: relative;\n}\ndiv::before {\n  content: \"N\";\n  position: absolute;\n  left: 0;\n  right: 0;\n  top: 4px;\n  text-align: center;\n  font-weight: 700;\n}\ni {\n  position: absolute;\n  left: 58px;\n  top: 14px;\n  width: 24px;\n  height: 112px;\n  clip-path: polygon(50% 0, 100% 50%, 50% 100%, 0 50%);\n  background: linear-gradient(var(--a) 50%, var(--i) 50%);\n  rotate: var(--r, 20deg);\n}\nb {\n  position: absolute;\n  inset: 62px;\n  border-radius: 50%;\n  background: var(--p);\n}","html":"<div><i></i><b></b></div>"},js:el => {
  const d = q(el, 'div'),
    S = spring(v => q(el, 'i').style.setProperty('--r', v + 'deg'), { k: 60, d: 4, from: 20 });
  let g = 20;
  el.addEventListener('pointermove', e => {
    const r = d.getBoundingClientRect();
    let a = Math.atan2(e.clientX - r.x - r.width / 2, r.y + r.height / 2 - e.clientY) * 57.3;
    while (a - g > 180) a -= 360;
    while (a - g < -180) a += 360;
    S.to((g = a));
  });
  el.addEventListener('pointerleave', () => S.to((g = Math.round(g / 360) * 360)));
}},
{...{"id":"dandelion-blow","cat":"physics","name":"Dandelion Blow","ar":"هندباء","how":"tap","css":"canvas {\n  cursor: pointer;\n}","html":"<canvas></canvas>"},js:el => {
  const c = q(el, 'canvas'),
    x = pen(c),
    cx = x.w / 2 - 30,
    cy = 78,
    ink = tint(el, 'i'),
    a = tint(el, 'a');
  let S;
  const seed = () =>
    (S = Array.from({ length: 46 }, (_, i) => ({
      a: i * 2.4,
      r: 12 + Math.sqrt(i) * 6,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      f: 0,
    })));
  seed();
  c.onpointerdown = () => {
    if (S.every(s => s.f)) return seed();
    S.forEach(s => {
      s.f = 1;
      s.vx = rnd(40, 190);
      s.vy = rnd(-70, 20);
    });
  };
  loop(
    el,
    (dt, t) => {
      x.clearRect(0, 0, x.w, x.h);
      x.strokeStyle = ink;
      x.lineWidth = 4;
      x.beginPath();
      x.moveTo(cx, cy);
      x.quadraticCurveTo(cx + 8, cy + 70, cx - 6, x.h);
      x.stroke();
      x.fillStyle = a;
      x.beginPath();
      x.arc(cx, cy, 8, 0, 7);
      x.fill();
      x.lineWidth = 1.5;
      for (const s of S) {
        if (s.f) {
          s.x += (s.vx + Math.sin(t * 3 + s.a) * 30) * dt;
          s.y += s.vy * dt;
        }
        const w = s.f ? 0 : Math.sin(t * 1.5 + s.a) * 1.5,
          X = cx + Math.cos(s.a) * s.r + s.x + w,
          Y = cy + Math.sin(s.a) * s.r + s.y;
        x.beginPath();
        x.moveTo(s.f ? X - Math.cos(s.a) * 12 : cx, s.f ? Y - Math.sin(s.a) * 12 : cy);
        x.lineTo(X, Y);
        x.globalAlpha = 0.4;
        x.stroke();
        x.globalAlpha = 1;
        x.beginPath();
        x.arc(X, Y, 3.6, 0, 7);
        x.fillStyle = s.a % 0.5 > 0.25 ? a : ink;
        x.fill();
      }
    },
    1,
  );
}},
{...{"id":"dice-throw","cat":"physics","name":"Dice Throw","ar":"رمي النرد","how":"tap","css":"button {\n  perspective: 600px;\n  padding: 34px;\n}\nspan {\n  display: block;\n  width: 76px;\n  height: 76px;\n  transform-style: preserve-3d;\n  transition: transform 1s cubic-bezier(0.2, 0.7, 0.2, 1.08);\n  transform: rotateX(-24deg) rotateY(-32deg);\n}\nb {\n  position: absolute;\n  inset: 0;\n  border-radius: 15px;\n  background: var(--a);\n  --d: radial-gradient(circle, var(--p) 8px, transparent 9px);\n  background-image: var(--d);\n  background-repeat: no-repeat;\n}\nb:nth-child(1) {\n  transform: translateZ(38px);\n}\nb:nth-child(2) {\n  transform: rotateY(90deg) translateZ(38px);\n  background-image: var(--d), var(--d);\n  background-position:\n    -20px -20px,\n    20px 20px;\n}\nb:nth-child(3) {\n  transform: rotateX(90deg) translateZ(38px);\n  background-image: var(--d), var(--d), var(--d);\n  background-position:\n    -22px -22px,\n    0 0,\n    22px 22px;\n}\nb:nth-child(4) {\n  transform: rotateX(-90deg) translateZ(38px);\n  background-image: var(--d), var(--d), var(--d), var(--d);\n  background-position:\n    -20px -20px,\n    20px 20px,\n    -20px 20px,\n    20px -20px;\n}\nb:nth-child(5) {\n  transform: rotateY(-90deg) translateZ(38px);\n  background-image: var(--d), var(--d), var(--d), var(--d), var(--d);\n  background-position:\n    -20px -20px,\n    20px 20px,\n    -20px 20px,\n    20px -20px,\n    0 0;\n}\nb:nth-child(6) {\n  transform: rotateY(180deg) translateZ(38px);\n  background-image: var(--d), var(--d), var(--d), var(--d), var(--d), var(--d);\n  background-position:\n    -18px -23px,\n    -18px 0,\n    -18px 23px,\n    18px -23px,\n    18px 0,\n    18px 23px;\n}","html":"<button aria-label=\"Roll the dice\"><span><b style=\"--n:0\"></b><b style=\"--n:1\"></b><b style=\"--n:2\"></b><b style=\"--n:3\"></b><b style=\"--n:4\"></b><b style=\"--n:5\"></b></span></button>"},js:el => {
  const F = [
      [0, 0],
      [0, -90],
      [-90, 0],
      [90, 0],
      [0, 90],
      [0, 180],
    ],
    s = q(el, 'span');
  let t = 0;
  q(el, 'button').onclick = () => {
    t++;
    const n = rnd(0, 6) | 0,
      [a, b] = F[n];
    s.style.transform = `rotateX(${-20 + 0}deg) rotateY(-24deg) rotateX(${a + t * 360}deg) rotateY(${b + t * 720}deg)`;
    q(el, 'button').setAttribute('aria-label', `Rolled ${n + 1}, roll again`);
  };
}},
{...{"id":"eye-followers","cat":"physics","name":"Eye Followers","ar":"عيون تتبعك","how":"hover","css":"div {\n  display: grid;\n  grid-template-columns: repeat(3, 1fr);\n  gap: 12px;\n}\nb {\n  width: 58px;\n  height: 58px;\n  border-radius: 50%;\n  background: var(--p);\n  display: grid;\n  place-items: center;\n}\ni {\n  width: 28px;\n  height: 28px;\n  border-radius: 50%;\n  background: radial-gradient(circle at 68% 30%, var(--p) 0 4px, transparent 5px), var(--i);\n  translate: var(--x, 0) var(--y, 0);\n  transition: translate 0.08s;\n}","html":"<div><b><i></i></b><b><i></i></b><b><i></i></b><b><i></i></b><b><i></i></b><b><i></i></b></div>"},js:el => {
  const e = qa(el, 'b');
  el.addEventListener('pointermove', p =>
    e.forEach(b => {
      const r = b.getBoundingClientRect(),
        a = Math.atan2(p.clientY - r.y - r.height / 2, p.clientX - r.x - r.width / 2);
      b.firstChild.style.setProperty('--x', Math.cos(a) * 13 + 'px');
      b.firstChild.style.setProperty('--y', Math.sin(a) * 13 + 'px');
    }),
  );
}},
{...{"id":"marble-tilt","cat":"physics","name":"Marble Tilt","ar":"كرة على لوح","how":"hover","css":".fidget {\n  perspective: 500px;\n}\n.b {\n  width: 180px;\n  height: 140px;\n  border-radius: 20px;\n  background: var(--p);\n  border: 8px solid var(--i);\n  position: relative;\n  transform: rotateX(var(--x, 0deg)) rotateY(var(--y, 0deg));\n}\ni {\n  position: absolute;\n  left: 0;\n  top: 0;\n  width: 30px;\n  height: 30px;\n  border-radius: 50%;\n  background: radial-gradient(circle at 35% 30%, #fff 0 4px, var(--a) 6px);\n}\ns {\n  position: absolute;\n  right: 20px;\n  top: 18px;\n  width: 36px;\n  height: 36px;\n  border-radius: 50%;\n  background: var(--i);\n}\n.w s {\n  background: var(--b);\n  box-shadow: 0 0 0 8px color-mix(in srgb, var(--b) 40%, transparent);\n}","html":"<div class=\"b\"><s></s><i></i></div>"},js:el => {
  const b = q(el, '.b'),
    i = q(el, 'i');
  let gx = 0,
    gy = 0,
    x = 10,
    y = 80,
    vx = 0,
    vy = 0;
  hover(
    el,
    p => {
      gx = (p.fx - 0.5) * 2;
      gy = (p.fy - 0.5) * 2;
      b.style.setProperty('--x', -gy * 24 + 'deg');
      b.style.setProperty('--y', gx * 24 + 'deg');
    },
    () => {
      gx = gy = 0;
      b.style.setProperty('--x', '0deg');
      b.style.setProperty('--y', '0deg');
    },
  );
  loop(
    el,
    dt => {
      vx = (vx + gx * 900 * dt) * 0.99;
      vy = (vy + gy * 900 * dt) * 0.99;
      x += vx * dt;
      y += vy * dt;
      if (x < 0 || x > 134) {
        x = clamp(x, 0, 134);
        vx *= -0.5;
      }
      if (y < 0 || y > 94) {
        y = clamp(y, 0, 94);
        vy *= -0.5;
      }
      i.style.translate = `${x}px ${y}px`;
      b.classList.toggle('w', Math.hypot(x - 108, y - 21) < 16);
    },
    1,
  );
}},
{...{"id":"paper-boat","cat":"physics","name":"Paper Boat","ar":"قارب ورقي","how":"hover","css":".scene {\n  cursor: crosshair;\n}","html":"<div class=\"scene\">\n  <svg viewBox=\"0 0 320 220\">\n    <circle class=\"fb\" cx=\"262\" cy=\"48\" r=\"24\" />\n    <g class=\"b\"><path class=\"fp\" d=\"M-46-20h92L28 8h-56z\" /><path class=\"fp\" d=\"M0-56 26-20h-52z\" /><path stroke-width=\"2.500\" d=\"M-46-20h92L28 8h-56zM0-56 26-20h-52zM0-56V-20\" /></g>\n    <path class=\"w\" fill=\"#3d9fe0\" stroke=\"none\" />\n  </svg>\n</div>"},js:el => {
  const N = 41,
    y = Array(N).fill(0),
    s = Array(N).fill(0),
    boat = q(el, '.b'),
    sea = q(el, '.w');
  let x = 160,
    vx = 0,
    lx = 0;
  hover(q(el, '.scene'), p => {
    const i = Math.round(p.fx * (N - 1)),
      f = clamp(Math.abs(p.x - lx) / 8);
    lx = p.x;
    for (let k = -2; k < 3; k++) if (s[i + k] !== undefined) s[i + k] += f * 46 * (1 - Math.abs(k) / 3);
  });
  loop(el, (dt, t) => {
    for (let r = 0; r < 3; r++) {
      const h = dt / 3;
      for (let i = 0; i < N; i++) s[i] += (((y[i - 1] ?? y[i]) + (y[i + 1] ?? y[i]) - 2 * y[i]) * 420 - y[i] * 5 - s[i] * 0.9) * h;
      for (let i = 0; i < N; i++) y[i] = clamp(y[i] + s[i] * h, -34, 34);
    }
    const at = i => 146 + y[clamp(Math.round(i), 0, N - 1)] + Math.sin(t * 1.6 + i / 4) * 3,
      c = x / 8,
      tilt = (at(c + 4) - at(c - 4)) / 64;
    vx = (vx + tilt * 220 * dt) * (1 - dt);
    x += vx * dt;
    if (x < 50 || x > 270) vx *= -0.6;
    x = clamp(x, 50, 270);
    boat.setAttribute('transform', `translate(${x} ${(at(c - 2) + at(c) + at(c + 2)) / 3 + 4}) rotate(${clamp(tilt * 50, -28, 28)})`);
    sea.setAttribute('d', `M0 220${rep(N, i => `L${i * 8} ${at(i).toFixed(1)}`)}V220z`);
  });
}},
{...{"id":"pinball-bumpers","cat":"physics","name":"Pinball Bumpers","ar":"مصدات البينبول","how":"tap","css":"canvas {\n  cursor: pointer;\n}","html":"<canvas></canvas>"},js:el => {
  const c = q(el, 'canvas'),
    x = pen(c),
    K = [
      [0.28, 0.35, 24],
      [0.7, 0.3, 27],
      [0.5, 0.68, 30],
    ].map(([a, b, r]) => ({ x: a * x.w, y: b * x.h, r, h: 0 })),
    C = ['a', 'b', 'i', 'p'].map(n => tint(el, n));
  let B = [{ x: x.w / 2, y: 20, vx: 120, vy: 60 }];
  c.onpointerdown = e => {
    const p = at(c, e);
    B.push({ x: p.x, y: p.y, vx: rnd(-200, 200), vy: rnd(-200, 200) });
    if (B.length > 9) B.shift();
  };
  loop(el, dt => {
    x.clearRect(0, 0, x.w, x.h);
    for (const b of B) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.x < 9 || b.x > x.w - 9) {
        b.vx *= -1;
        b.x = clamp(b.x, 9, x.w - 9);
      }
      if (b.y < 9 || b.y > x.h - 9) {
        b.vy *= -1;
        b.y = clamp(b.y, 9, x.h - 9);
      }
      for (const k of K) {
        const dx = b.x - k.x,
          dy = b.y - k.y,
          d = Math.hypot(dx, dy) || 1;
        if (d < k.r + 9) {
          const nx = dx / d,
            ny = dy / d;
          b.vx = nx * 260;
          b.vy = ny * 260;
          b.x = k.x + nx * (k.r + 9);
          b.y = k.y + ny * (k.r + 9);
          k.h = 1;
        }
      }
    }
    for (const k of K) {
      k.h *= 0.92;
      x.fillStyle = C[1];
      x.beginPath();
      x.arc(k.x, k.y, k.r + k.h * 9, 0, 7);
      x.fill();
      x.fillStyle = k.h > 0.2 ? C[0] : C[3];
      x.beginPath();
      x.arc(k.x, k.y, k.r * 0.6, 0, 7);
      x.fill();
    }
    x.fillStyle = C[2];
    for (const b of B) {
      x.beginPath();
      x.arc(b.x, b.y, 9, 0, 7);
      x.fill();
    }
  });
}},
{...{"id":"ribbon-cursor","cat":"physics","name":"Ribbon Cursor","ar":"شريط المؤشر","how":"hover","css":"p {\n  position: relative;\n  pointer-events: none;\n  font-weight: 700;\n  opacity: 0.5;\n}","html":"<canvas></canvas><p>Draw a ribbon</p>"},js:el => {
  const x = pen(q(el, 'canvas')),
    n = 26,
    P = Array.from({ length: n }, () => ({ x: x.w / 2, y: x.h / 2 })),
    a = tint(el, 'a'),
    b = tint(el, 'b');
  let m = null;
  hover(
    el,
    p => (m = p),
    () => (m = null),
  );
  loop(el, (dt, t) => {
    const h = m || { x: x.w / 2 + Math.cos(t * 1.7) * x.w * 0.34, y: x.h / 2 + Math.sin(t * 3.4) * 50 };
    P[0].x += (h.x - P[0].x) * 0.5;
    P[0].y += (h.y - P[0].y) * 0.5;
    for (let i = 1; i < n; i++) {
      P[i].x += (P[i - 1].x - P[i].x) * 0.42;
      P[i].y += (P[i - 1].y - P[i].y) * 0.42;
    }
    x.clearRect(0, 0, x.w, x.h);
    for (let i = n - 1; i > 0; i--) {
      x.strokeStyle = i % 6 < 3 ? a : b;
      x.lineWidth = 20 * (1 - i / n) + 2;
      x.beginPath();
      x.moveTo(P[i].x, P[i].y);
      x.lineTo(P[i - 1].x, P[i - 1].y);
      x.stroke();
    }
  });
}},
{...{"id":"rubber-duck","cat":"physics","name":"Rubber Duck","ar":"بطة مطاطية","how":"tap","css":"svg {\n  stroke: none;\n}\n.b {\n  fill: #ffcf33;\n}\n.k {\n  fill: #f0702a;\n}\n.e {\n  fill: #222;\n}\n.w {\n  fill: none;\n  stroke: #d99e0b;\n  stroke-width: 5;\n}\nbutton {\n  transform-origin: 50% 100%;\n  animation: f 2.2s infinite alternate ease-in-out;\n}\n@keyframes f {\n  from {\n    rotate: -5deg;\n    translate: 0 4px;\n  }\n  to {\n    rotate: 5deg;\n  }\n}\ns {\n  position: absolute;\n  text-decoration: none;\n  font-weight: 700;\n  color: var(--i);\n  font-size: 20px;\n}","html":"<button aria-label=\"Squeak\"><svg viewBox=\"0 0 120 100\" width=\"150\"><path class=\"b\" d=\"M18 56c14 6 30 4 34-6 14-4 54 2 60-8 6 34-12 52-46 52S14 82 18 56Z\"/><circle class=\"b\" cx=\"42\" cy=\"32\" r=\"24\"/><path class=\"k\" d=\"M22 30 4 36l17 8Z\"/><circle class=\"e\" cx=\"36\" cy=\"27\" r=\"4\"/><path class=\"w\" d=\"M62 66c12 8 26 4 30-8\" /></svg></button>"},js:el => {
  const b = q(el, 'button'),
    S = spring(v => (b.style.transform = `scale(${1 + v * 0.2},${1 - v * 0.3})`), { k: 380, d: 9 });
  b.onclick = () => {
    S.set(1);
    S.to(0);
    const s = document.createElement('s');
    s.textContent = ['quack', 'squeak', 'honk'][rnd(0, 3) | 0];
    s.style.left = rnd(15, 65) + '%';
    s.style.top = '20px';
    el.append(s);
    s.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateY(-24px)' }], 800).onfinish = () =>
      s.remove();
  };
}},
{...{"id":"sand-painter","cat":"physics","name":"Sand Painter","ar":"رسم بالرمل","how":"drag","css":"canvas {\n  cursor: crosshair;\n  image-rendering: pixelated;\n}","html":"<canvas></canvas>"},js:el => {
  const c = q(el, 'canvas'),
    W = 80,
    H = Math.round((80 * (c.clientHeight || 210)) / (c.clientWidth || 290)),
    x = c.getContext('2d'),
    G = new Uint8Array(W * H),
    C = ['', ...['a', 'b', 'i', 'p'].map(n => tint(el, n))];
  c.width = W;
  c.height = H;
  let m = null,
    k = 1;
  drag(
    c,
    p => (m = p),
    () => {
      m = null;
      k = (k % 4) + 1;
    },
    p => (m = p),
  );
  for (let i = 0; i < 900; i++)
    G[rnd(0, H) * 0.5 * 0 + (rnd(0, H * 0.4) | 0) * W + ((40 + rnd(-14, 14)) | 0)] = (i % 4) + 1;
  loop(
    el,
    () => {
      if (m)
        for (let i = 0; i < 9; i++) {
          const a = clamp((m.fx * W + rnd(-3, 3)) | 0, 0, W - 1),
            b = clamp((m.fy * H + rnd(-3, 3)) | 0, 0, H - 1);
          G[b * W + a] = k;
        }
      for (let n = 0; n < 2; n++)
        for (let y = H - 2; y >= 0; y--)
          for (let i = 0; i < W; i++) {
            const o = y * W + i,
              v = G[o];
            if (!v) continue;
            const s = Math.random() < 0.5 ? 1 : -1,
              d = o + W;
            const t = !G[d]
              ? d
              : i + s >= 0 && i + s < W && !G[d + s]
                ? d + s
                : i - s >= 0 && i - s < W && !G[d - s]
                  ? d - s
                  : 0;
            if (t) {
              G[t] = v;
              G[o] = 0;
            }
          }
      x.clearRect(0, 0, W, H);
      for (let i = 0; i < G.length; i++)
        if (G[i]) {
          x.fillStyle = C[G[i]];
          x.fillRect(i % W, (i / W) | 0, 1, 1);
        }
    },
    1,
  );
}},
{...{"id":"slide-puzzle","cat":"physics","name":"Slide Puzzle","ar":"أحجية الانزلاق","how":"tap","css":"div {\n  width: 168px;\n  height: 168px;\n  position: relative;\n  background: var(--i);\n  border-radius: 20px;\n  padding: 6px;\n  box-sizing: content-box;\n}\nbutton {\n  position: absolute;\n  left: 8px;\n  top: 8px;\n  width: 52px;\n  height: 52px;\n  border-radius: 13px;\n  background: var(--p);\n  font-size: 23px;\n  font-weight: 700;\n  transform: translate(calc(var(--x) * 56px), calc(var(--y) * 56px));\n  transition:\n    transform 0.22s cubic-bezier(0.4, 0, 0.2, 1.2),\n    background 0.3s;\n}\n.ok {\n  background: var(--a);\n  color: var(--p);\n}","html":"<div></div>"},js:el => {
  const d = q(el, 'div');
  let g = [1, 2, 3, 4, 5, 6, 7, 8, 0];
  const near = (a, b) => Math.abs((a % 3) - (b % 3)) + Math.abs(((a / 3) | 0) - ((b / 3) | 0)) === 1,
    swap = i => {
      const e = g.indexOf(0);
      if (near(i, e)) {
        g[e] = g[i];
        g[i] = 0;
      }
    };
  const mix = () => {
    for (let k = 0; k < 160; k++) swap(rnd(0, 9) | 0);
  };
  const B = [1, 2, 3, 4, 5, 6, 7, 8].map(n => {
    const b = document.createElement('button');
    b.textContent = n;
    b.onclick = () => {
      swap(g.indexOf(n));
      draw();
      if (g.join('') === '123456780') {
        burst(el, el.clientWidth / 2, el.clientHeight / 2, { n: 30, far: 130 });
        setTimeout(() => {
          mix();
          draw();
        }, 1400);
      }
    };
    d.append(b);
    return b;
  });
  const draw = () =>
    B.forEach((b, i) => {
      const k = g.indexOf(i + 1);
      b.style.setProperty('--x', k % 3);
      b.style.setProperty('--y', (k / 3) | 0);
      b.classList.toggle('ok', k === i);
    });
  mix();
  draw();
}},
{...{"id":"smoke-trail","cat":"physics","name":"Smoke Trail","ar":"أثر الدخان","how":"hover","css":"","html":"<canvas></canvas>"},js:el => {
  const x = pen(q(el, 'canvas')),
    C = ['a', 'b', 'p'].map(n => tint(el, n)),
    P = [];
  let m = null,
    k = 0;
  hover(
    el,
    p => (m = p),
    () => (m = null),
  );
  loop(el, (dt, t) => {
    const h = m || { x: x.w / 2 + Math.sin(t * 1.3) * 70, y: x.h - 46 };
    P.push({
      x: h.x + rnd(-6, 6),
      y: h.y,
      vx: rnd(-14, 14),
      vy: rnd(-70, -34),
      r: rnd(9, 17),
      l: 1,
      c: C[k++ % 3],
    });
    if (P.length > 90) P.shift();
    x.clearRect(0, 0, x.w, x.h);
    for (const p of P) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.l -= dt * 0.75;
      if (p.l <= 0) continue;
      x.fillStyle = p.c;
      x.beginPath();
      x.arc(p.x, p.y, p.r * p.l, 0, 7);
      x.fill();
    }
  });
}},
{...{"id":"spinner-toy","cat":"physics","name":"Spinner Toy","ar":"سبينر","how":"drag","css":".s {\n  cursor: grab;\n  border-radius: 50%;\n}\npath {\n  stroke: var(--a);\n}\ncircle {\n  fill: var(--a);\n  stroke: none;\n}\n.h {\n  fill: var(--g);\n}\n.c {\n  fill: var(--i);\n}","html":"<div class=\"s\"><svg viewBox=\"-60 -60 120 120\" width=\"164\"><g><path d=\"M0 0V-38M0 0 33 19M0 0-33 19\" stroke-width=\"32\"/><circle cy=\"-38\" r=\"17\"/><circle cx=\"33\" cy=\"19\" r=\"17\"/><circle cx=\"-33\" cy=\"19\" r=\"17\"/><circle class=\"h\" cy=\"-38\" r=\"8\"/><circle class=\"h\" cx=\"33\" cy=\"19\" r=\"8\"/><circle class=\"h\" cx=\"-33\" cy=\"19\" r=\"8\"/></g><circle class=\"c\" r=\"12\"/></svg></div>"},js:el => {
  const s = q(el, '.s'),
    g = q(el, 'g');
  let r = 10,
    w = 0,
    l;
  const an = e => {
    const b = s.getBoundingClientRect();
    return Math.atan2(e.clientY - b.y - b.height / 2, e.clientX - b.x - b.width / 2) * 57.3;
  };
  let held = 0,
    lt = 0;
  drag(
    s,
    (p, e) => {
      let d = an(e) - l;
      if (d > 180) d -= 360;
      if (d < -180) d += 360;
      l = an(e);
      r += d;
      const n = performance.now();
      w = w * 0.5 + (d / Math.max(8, n - lt)) * 500;
      lt = n;
    },
    p => {
      held = 0;
      if (!p.dx && !p.dy) w += 1400;
    },
    (p, e) => {
      l = an(e);
      held = 1;
      w = 0;
      lt = performance.now();
    },
  );
  loop(
    el,
    dt => {
      if (!held) {
        r += w * dt;
        w *= 0.992;
      }
      g.setAttribute('transform', `rotate(${r})`);
    },
    1,
  );
}},
{...{"id":"swinging-sign","cat":"physics","name":"Swinging Sign","ar":"لافتة متأرجحة","how":"hover","css":".fidget {\n  align-items: start;\n}\n.s {\n  transform-origin: 50% 0;\n  width: 150px;\n  transform: rotate(var(--r, 0deg));\n  padding-bottom: 20px;\n}\ni {\n  height: 66px;\n  margin: 0 24px;\n  border: solid var(--i);\n  border-width: 0 5px;\n  clip-path: none;\n}\nb {\n  background: var(--a);\n  color: var(--p);\n  border-radius: 16px;\n  padding: 18px 0;\n  text-align: center;\n  font-size: 29px;\n}","html":"<div class=\"s\"><i></i><b>OPEN</b></div>"},js:el => {
  const s = q(el, '.s');
  let r = 14,
    w = 0;
  s.addEventListener('pointermove', e => (w += clamp(e.movementX, -14, 14) * 5));
  loop(
    el,
    dt => {
      w += (-r * 32 - w * 0.7) * dt;
      r = clamp(r + w * dt, -70, 70);
      s.style.setProperty('--r', r + 'deg');
    },
    1,
  );
}},
{...{"id":"trampoline","cat":"physics","name":"Trampoline","ar":"ترامبولين","how":"tap","css":"svg {\n  cursor: pointer;\n}\n.m {\n  stroke: var(--i);\n}\ncircle {\n  fill: var(--a);\n  stroke: none;\n}","html":"<svg viewBox=\"0 0 240 170\" width=\"240\"><path class=\"l\" d=\"M30 160V120M210 160V120\" stroke-width=\"7\"/><path class=\"m\" stroke-width=\"8\"/><circle r=\"20\"/></svg>"},js:el => {
  const m = q(el, '.m'),
    c = q(el, 'circle');
  let y = 40,
    v = 0;
  q(el, 'svg').onpointerdown = () => (v -= 260);
  loop(
    el,
    dt => {
      v += 900 * dt;
      const f = y + 20 - 120;
      if (f > 0) {
        v -= f * 130 * dt * 5;
      }
      y += v * dt;
      v *= f > 0 ? 0.996 : 1;
      if (y < 22) {
        y = 22;
        v = Math.abs(v) * 0.5;
      }
      const s = Math.max(0, y + 20 - 120);
      m.setAttribute('d', `M30 120Q120 ${120 + s * 2} 210 120`);
      c.setAttribute('cx', 120);
      c.setAttribute('cy', y);
      c.setAttribute(
        'transform',
        `translate(120 ${y}) scale(${1 + s * 0.006} ${1 - s * 0.008}) translate(-120 ${-y})`,
      );
    },
    1,
  );
}},
{...{"id":"verlet-rope","cat":"physics","name":"Verlet Rope","ar":"حبل متأرجح","how":"drag","css":"canvas {\n  cursor: grab;\n}","html":"<canvas></canvas>"},js:el => {
  const c = q(el, 'canvas'),
    x = pen(c),
    n = 15,
    P = Array.from({ length: n }, (_, i) => ({
      x: x.w / 2 + i * 6,
      y: 12 + i * 8,
      px: x.w / 2 + i * 6 - 2,
      py: 12 + i * 8,
    })),
    a = tint(el, 'a'),
    ink = tint(el, 'i');
  let m = null;
  drag(
    c,
    p => (m = p),
    () => (m = null),
    p => (m = p),
  );
  loop(
    el,
    dt => {
      P.forEach((p, i) => {
        if (!i) return;
        const vx = (p.x - p.px) * 0.995,
          vy = (p.y - p.py) * 0.995;
        p.px = p.x;
        p.py = p.y;
        p.x += vx;
        p.y += vy + 900 * dt * dt;
      });
      for (let k = 0; k < 14; k++) {
        P[0].x = x.w / 2;
        P[0].y = 12;
        if (m) {
          P[n - 1].x = m.x;
          P[n - 1].y = m.y;
        }
        for (let i = 1; i < n; i++) {
          const A = P[i - 1],
            B = P[i],
            dx = B.x - A.x,
            dy = B.y - A.y,
            d = Math.hypot(dx, dy) || 1,
            f = (d - 9) / d / 2;
          A.x += dx * f;
          A.y += dy * f;
          B.x -= dx * f;
          B.y -= dy * f;
        }
      }
      x.clearRect(0, 0, x.w, x.h);
      x.beginPath();
      P.forEach((p, i) => (i ? x.lineTo(p.x, p.y) : x.moveTo(p.x, p.y)));
      x.lineWidth = 6;
      x.strokeStyle = ink;
      x.stroke();
      const e = P[n - 1];
      x.fillStyle = a;
      x.beginPath();
      x.arc(e.x, e.y, 20, 0, 7);
      x.fill();
    },
    1,
  );
}},
{...{"id":"accordion-bars","cat":"sliders","name":"Accordion Bars","ar":"أعمدة أكورديون","how":"drag","css":".s {\n  display: flex;\n  align-items: center;\n  gap: 4px;\n  height: 130px;\n  width: 220px;\n}\ni {\n  flex: 1;\n  border-radius: 4px;\n  background: var(--l);\n  height: 18%;\n}","html":"<div class=\"s\"><i style=\"--n:0\"></i><i style=\"--n:1\"></i><i style=\"--n:2\"></i><i style=\"--n:3\"></i><i style=\"--n:4\"></i><i style=\"--n:5\"></i><i style=\"--n:6\"></i><i style=\"--n:7\"></i><i style=\"--n:8\"></i><i style=\"--n:9\"></i><i style=\"--n:10\"></i><i style=\"--n:11\"></i><i style=\"--n:12\"></i><i style=\"--n:13\"></i><i style=\"--n:14\"></i><i style=\"--n:15\"></i><i style=\"--n:16\"></i><i style=\"--n:17\"></i><i style=\"--n:18\"></i><i style=\"--n:19\"></i><i style=\"--n:20\"></i></div>"},js:el => {
  const b = qa(el, 'i');
  slide(
    q(el, '.s'),
    v =>
      b.forEach((x, i) => {
        const d = Math.abs(i / 20 - v);
        x.style.height = 18 + 82 * Math.exp(-d * d * 60) + '%';
        x.style.background = i / 20 <= v ? 'var(--a)' : 'var(--l)';
      }),
    0.5,
  );
}},
{...{"id":"balloon-altitude","cat":"sliders","name":"Balloon Altitude","ar":"ارتفاع المنطاد","how":"drag","css":".b {\n  position: absolute;\n  left: 112px;\n  top: calc((1 - var(--v)) * 104px);\n  width: 96px;\n  height: 116px;\n  transition: 0.25s;\n}\np {\n  position: absolute;\n  left: 22px;\n  top: 22px;\n  font-size: 26px;\n  font-weight: 600;\n  font-variant-numeric: tabular-nums;\n}\n.c {\n  position: absolute;\n  height: 20px;\n  border-radius: 10px;\n  background: var(--p);\n  transform: translateY(calc(var(--v) * var(--k)));\n}\n.h {\n  position: absolute;\n  inset: auto 0 0;\n  height: 34px;\n  background: var(--b);\n  transform: translateY(calc(var(--v) * 34px));\n}","html":"<div class=\"scene\">\n  <i class=\"c\" style=\"left: 230px; top: 36px; width: 70px; --k: 70px\"></i>\n  <i class=\"c\" style=\"left: 24px; top: 84px; width: 56px; --k: 44px\"></i>\n  <i class=\"h\"></i>\n  <p></p>\n  <svg class=\"b\" viewBox=\"0 0 96 116\">\n    <path class=\"fa\" d=\"M48 0c62 0 60 56 14 82H34C-12 56-14 0 48 0Z\" />\n    <path stroke=\"var(--p)\" stroke-width=\"5\" d=\"M48 2v78M36 80C8 50 14 12 36 3M60 80c28-30 22-68 0-77\" />\n    <path class=\"fi\" d=\"M34 96h28l-4 20H38z\" />\n    <path d=\"m34 82 2 14M62 82l-2 14\" />\n  </svg>\n</div>"},js:el =>
  slide(
    q(el, '.scene'),
    v => {
      el.style.setProperty('--v', v);
      q(el, 'p').textContent = Math.round(v * 900) + ' m';
    },
    0.45,
    { axis: 'y', label: 'Altitude' },
  )},
{...{"id":"balloon-pump","cat":"sliders","name":"Balloon Pump","ar":"منفاخ البالون","how":"drag","css":".fidget {\n  align-content: end;\n  padding-bottom: 24px;\n}\n.o {\n  height: 130px;\n  display: grid;\n  align-content: end;\n  justify-items: center;\n  transform-origin: 50% 100%;\n}\ni {\n  width: 100px;\n  height: 116px;\n  border-radius: 50% 50% 50% 50%/45% 45% 55% 55%;\n  background: var(--a);\n  scale: calc(0.25 + var(--v) * 0.85);\n  transform-origin: 50% 100%;\n  position: relative;\n}\ni::before {\n  content: \"\";\n  position: absolute;\n  left: 22px;\n  top: 20px;\n  width: 20px;\n  height: 28px;\n  border-radius: 50%;\n  background: #fff8;\n  rotate: 24deg;\n}\ni::after {\n  content: \"\";\n  position: absolute;\n  left: 41px;\n  bottom: -9px;\n  border: 9px solid transparent;\n  border-bottom-color: var(--a);\n  border-top: 0;\n}\n.s {\n  width: 190px;\n  height: 22px;\n  border-radius: 11px;\n  background: var(--p);\n  position: relative;\n  margin-top: 16px;\n}\nb {\n  position: absolute;\n  left: calc(var(--v) * 160px);\n  top: -4px;\n  width: 30px;\n  height: 30px;\n  border-radius: 50%;\n  background: var(--i);\n}","html":"<div class=\"o\"><i></i></div><div class=\"s\"><b></b></div>"},js:el => {
  slide(q(el, '.s'), v => el.style.setProperty('--v', v), 0.6, { label: 'Air' });
}},
{...{"id":"before-and-after","cat":"sliders","name":"Before and After","ar":"قبل وبعد","how":"drag","css":".s {\n  width: 240px;\n  height: 150px;\n  border-radius: 18px;\n  overflow: hidden;\n  position: relative;\n}\ni {\n  position: absolute;\n  inset: 0;\n  background:\n    radial-gradient(circle at 74% 28%, #fff3b0 0 20px, transparent 21px),\n    radial-gradient(circle at 20% 118%, #2f9e6e 0 86px, transparent 87px),\n    radial-gradient(circle at 80% 130%, #57bd84 0 100px, transparent 101px), #8fd3f5;\n}\n.n {\n  filter: grayscale(1) contrast(1.1);\n}\n.d {\n  clip-path: inset(0 calc(100% - var(--v) * 100%) 0 0);\n}\nb {\n  position: absolute;\n  left: calc(var(--v) * 100%);\n  top: 0;\n  bottom: 0;\n  width: 5px;\n  margin-left: -2px;\n  background: #fff;\n}\nb::after {\n  content: \"\";\n  position: absolute;\n  left: -13px;\n  top: 60px;\n  width: 31px;\n  height: 31px;\n  border-radius: 50%;\n  background: #fff;\n  box-shadow: 0 2px 8px #0004;\n}","html":"<div class=\"s\"><i class=\"n\"></i><i class=\"d\"></i><b></b></div>"},js:el => {
  const s = q(el, '.s');
  slide(s, v => s.style.setProperty('--v', v), 0.5, { label: 'Compare' });
}},
{...{"id":"bendy-slider","cat":"sliders","name":"Bendy Slider","ar":"منزلق مرن","how":"drag","css":"path {\n  stroke-width: 7;\n  stroke: var(--l);\n}\n.v {\n  stroke: var(--a);\n}\ncircle {\n  fill: var(--i);\n  stroke: none;\n}","html":"<div class=\"s\"><svg viewBox=\"0 0 230 110\" width=\"230\"><path class=\"t\"/><path class=\"v\"/><circle r=\"14\"/></svg></div>"},js:el => {
  const s = q(el, '.s'),
    [t, f] = qa(el, 'path'),
    c = q(el, 'circle');
  let x = 100,
    y = 55;
  const draw = () => {
    t.setAttribute('d', `M${x} ${y}Q${(x + 222) / 2 + 12} ${y} 222 55`);
    f.setAttribute('d', `M8 55Q${(x + 8) / 2 - 12} ${y} ${x} ${y}`);
    c.setAttribute('cx', x);
    c.setAttribute('cy', y);
  };
  const Y = spring(
    v => {
      y = 55 + v;
      draw();
    },
    { k: 300, d: 8 },
  );
  slide(
    s,
    v => {
      x = 22 + v * 186;
      draw();
    },
    0.45,
  );
  s.addEventListener('pointermove', e => {
    if (s.hasPointerCapture(e.pointerId)) Y.set(clamp(at(s, e).y - 55, -38, 38));
  });
  s.addEventListener('pointerup', () => Y.to(0));
}},
{...{"id":"candle-height","cat":"sliders","name":"Candle Height","ar":"طول الشمعة","how":"drag","css":".c {\n  position: absolute;\n  left: 136px;\n  bottom: 30px;\n  width: 48px;\n  height: calc(20px + var(--v) * 104px);\n  background: var(--a);\n  border-radius: 8px 8px 0 0;\n}\n.c::after {\n  content: \"\";\n  position: absolute;\n  left: 4px;\n  top: -4px;\n  width: 12px;\n  height: 30px;\n  border-radius: 8px;\n  background: color-mix(in oklab, var(--a) 70%, var(--p));\n}\n.k {\n  position: absolute;\n  left: 158px;\n  bottom: calc(48px + var(--v) * 104px);\n  width: 4px;\n  height: 12px;\n  background: var(--i);\n}\n.f {\n  position: absolute;\n  left: 147px;\n  bottom: calc(56px + var(--v) * 104px);\n  width: 26px;\n  height: 38px;\n  border-radius: 50% 50% 50% 50%/65% 65% 35% 35%;\n  background: var(--b);\n  transform-origin: 50% 100%;\n  animation: f 0.4s alternate infinite;\n}\n@keyframes f {\n  to {\n    transform: scale(0.88, 1.1) skewX(3deg);\n  }\n}\n.p {\n  position: absolute;\n  left: 100px;\n  bottom: 18px;\n  width: 120px;\n  height: 14px;\n  border-radius: 7px;\n  background: var(--i);\n}","html":"<div class=\"scene\">\n  <i class=\"c\"></i>\n  <i class=\"k\"></i>\n  <i class=\"f\"></i>\n  <i class=\"p\"></i>\n</div>"},js:el => slide(q(el, '.scene'), v => el.style.setProperty('--v', v), 0.6, { axis: 'y', label: 'Candle' })},
{...{"id":"chili-heat","cat":"sliders","name":"Chili Heat","ar":"درجة الحرارة الحارة","how":"drag","css":".f {\n  opacity: clamp(0, (var(--v) - 0.7) * 4, 1);\n  animation: f 0.3s alternate infinite;\n  transform-origin: 50% 100%;\n  transform-box: fill-box;\n}\n@keyframes f {\n  to {\n    transform: scale(1.1, 0.9);\n  }\n}\np {\n  position: absolute;\n  left: 0;\n  right: 0;\n  bottom: 22px;\n  text-align: center;\n  font-size: 19px;\n  font-weight: 600;\n}\n.c {\n  fill: color-mix(in oklab, var(--a) calc(var(--v) * 100%), var(--b));\n  stroke: none;\n}\n.k {\n  animation: k 0.09s linear infinite alternate;\n  animation-play-state: var(--q);\n}\n@keyframes k {\n  to {\n    translate: 3px 0;\n  }\n}","html":"<div class=\"scene\">\n  <svg viewBox=\"0 0 320 220\">\n    <path class=\"f fa\" d=\"M236 76c0 26 28 30 28 58a28 28 0 0 1-56 0c0-20 22-26 28-58Z\" />\n    <g class=\"k\">\n      <path class=\"c\" d=\"M70 96q0-34 34-34 38 0 58 34t88 40q-26 26-88 16T70 96Z\" />\n      <path stroke-width=\"9\" d=\"M84 68Q74 48 86 34\" />\n    </g>\n  </svg>\n  <p></p>\n</div>"},js:el =>
  slide(
    q(el, '.scene'),
    v => {
      el.style.setProperty('--v', v);
      el.style.setProperty('--q', v > 0.85 ? 'running' : 'paused');
      q(el, 'p').textContent = ['Mild', 'Warm', 'Hot', 'Very hot', 'Call for milk'][Math.min(4, (v * 5) | 0)];
    },
    0.5,
    { label: 'Heat' },
  )},
{...{"id":"clock-setter","cat":"sliders","name":"Clock Setter","ar":"ضبط الساعة","how":"drag","css":".fidget {\n  display: flex;\n  justify-content: center;\n  align-items: center;\n  gap: 22px;\n}\n.k {\n  flex: none;\n  width: 150px;\n  height: 150px;\n  border-radius: 50%;\n  background: var(--p);\n  border: 7px solid var(--i);\n  position: relative;\n}\n.k::before {\n  content: \"\";\n  position: absolute;\n  inset: 6px;\n  border-radius: 50%;\n  background: repeating-conic-gradient(from -1deg, var(--i) 0 2deg, transparent 0 30deg);\n  -webkit-mask: radial-gradient(transparent 54px, #000 55px);\n  mask: radial-gradient(transparent 54px, #000 55px);\n}\ni {\n  position: absolute;\n  left: 50%;\n  bottom: 50%;\n  transform-origin: 50% 100%;\n  border-radius: 4px;\n  background: var(--i);\n  width: 8px;\n  height: 34px;\n  margin-left: -4px;\n  rotate: var(--h);\n}\n.m {\n  width: 6px;\n  height: 52px;\n  margin-left: -3px;\n  background: var(--a);\n  rotate: var(--m);\n}\nb {\n  position: absolute;\n  inset: 0;\n  margin: auto;\n  width: 14px;\n  height: 14px;\n  border-radius: 50%;\n  background: var(--i);\n}\np {\n  font-size: 26px;\n  font-weight: 700;\n  font-variant-numeric: tabular-nums;\n}","html":"<div class=\"k\"><i class=\"h\"></i><i class=\"m\"></i><b></b></div><p></p>"},js:el => {
  let t = 610,
    l;
  const k = q(el, '.k');
  const set = n => {
    t = (Math.round(n) + 720) % 720;
    k.style.setProperty('--h', t / 2 + 'deg');
    k.style.setProperty('--m', t * 6 + 'deg');
    q(el, 'p').textContent = `${Math.floor(t / 60) || 12}:${String(t % 60).padStart(2, 0)}`;
    k.setAttribute('aria-valuetext', q(el, 'p').textContent);
    k.setAttribute('aria-valuenow', t);
  };
  const ang = p => Math.atan2(p.fx - 0.5, 0.5 - p.fy) * 57.3;
  k.tabIndex = 0;
  k.setAttribute('role', 'slider');
  k.setAttribute('aria-label', 'Time');
  let f = t;
  drag(
    k,
    p => {
      let d = ang(p) - l;
      if (d > 180) d -= 360;
      if (d < -180) d += 360;
      l = ang(p);
      f += d / 6;
      set(f);
    },
    null,
    p => {
      l = ang(p);
      f = t;
    },
  );
  k.onkeydown = e => {
    const d = { ArrowUp: 5, ArrowRight: 5, ArrowDown: -5, ArrowLeft: -5 }[e.key];
    if (d) set(t + d);
  };
  set(t);
}},
{...{"id":"fader-bank","cat":"sliders","name":"Fader Bank","ar":"لوحة فيدرات","how":"drag","css":".g {\n  display: flex;\n  gap: 16px;\n  background: var(--i);\n  padding: 18px 20px;\n  border-radius: 18px;\n}\n.s {\n  width: 26px;\n  height: 120px;\n  position: relative;\n}\n.s::before {\n  content: \"\";\n  position: absolute;\n  left: 11px;\n  top: 0;\n  bottom: 0;\n  width: 4px;\n  border-radius: 2px;\n  background: linear-gradient(\n    0deg,\n    var(--a) calc(var(--v) * 100%),\n    color-mix(in srgb, var(--p) 25%, transparent) 0\n  );\n}\nb {\n  position: absolute;\n  left: 0;\n  bottom: calc(var(--v) * 100px);\n  width: 26px;\n  height: 20px;\n  border-radius: 5px;\n  background: linear-gradient(var(--p) 42%, var(--a) 42% 58%, var(--p) 58%);\n}","html":"<div class=\"g\"><div class=\"s\"><b></b></div><div class=\"s\"><b></b></div><div class=\"s\"><b></b></div><div class=\"s\"><b></b></div><div class=\"s\"><b></b></div></div>"},js:el => {
  qa(el, '.s').forEach((s, i) =>
    slide(s, v => s.style.setProperty('--v', v), [0.7, 0.4, 0.85, 0.55, 0.3][i], {
      axis: 'y',
      label: 'Channel ' + (i + 1),
    }),
  );
}},
{...{"id":"fishing-depth","cat":"sliders","name":"Fishing Line","ar":"عمق الصنارة","how":"drag","css":".w {\n  position: absolute;\n  inset: 64px 0 0;\n  background: #3d9fe0;\n}\n.scene,\nsvg {\n  width: 100% !important;\n  height: 100% !important;\n}\n.scene {\n  overflow: hidden;\n}","html":"<div class=\"scene\">\n  <i class=\"w\"></i>\n  <svg viewBox=\"0 0 320 220\">\n    <path stroke-width=\"5\" d=\"M20 40 160 18\" />\n    <path class=\"l\" stroke-width=\"2\" />\n    <path class=\"h\" stroke-width=\"4\" d=\"M0 0v14a8 8 0 0 1-16 0v-4\" />\n    <g class=\"f fa\"></g>\n  </svg>\n</div>"},js:el => {
  const F = [
      [90, 100, 1],
      [230, 130, 0.9],
      [110, 168, 1.2],
      [240, 196, 0.8],
    ],
    f = q(el, '.f');
  let d = 0;
  f.innerHTML = rep(4, () => '<path d="M-20 0q18-18 36 0l12-9v18l-12-9q-18 18-36 0Z"/>');
  slide(
    q(el, '.scene'),
    v => {
      d = 40 + v * 140;
      q(el, '.l').setAttribute('d', `M160 18V${d}`);
      q(el, '.h').style.transform = `translate(160px,${d}px)`;
    },
    0.45,
    { axis: 'y', label: 'Depth', get: p => p.fy },
  );
  loop(el, (dt, t) =>
    [...f.children].forEach((n, i) => {
      const [x, y, s] = F[i],
        near = Math.abs(y - d) < 22,
        X = near ? 160 + (i % 2 ? 26 : -26) : x + Math.sin(t * 0.8 + i * 2) * 40,
        D = near ? i % 2 : Math.cos(t * 0.8 + i * 2) < 0;
      n.x = (n.x ?? x) + (X - (n.x ?? x)) * Math.min(1, dt * 4);
      n.style.transform = `translate(${n.x}px,${y}px) scale(${D ? s : -s},${s})`;
    }),
  );
}},
{...{"id":"giraffe-neck","cat":"sliders","name":"Giraffe Neck","ar":"رقبة الزرافة","how":"drag","css":".n {\n  height: calc(24px + var(--v) * 86px);\n  bottom: 78px;\n  left: 166px;\n  width: 20px;\n  background: var(--b);\n}\n.n,\n.h,\n.b,\n.l {\n  position: absolute;\n}\n.n::before {\n  content: \"\";\n  position: absolute;\n  inset: 0;\n  background: radial-gradient(circle at 6px 8px, var(--a) 4px, transparent 5px)\n    0 0/20px 18px;\n}\n.b {\n  left: 96px;\n  bottom: 54px;\n  width: 90px;\n  height: 42px;\n  border-radius: 20px 8px 10px 16px;\n  background: var(--b);\n}\n.b::before {\n  content: \"\";\n  position: absolute;\n  inset: 6px;\n  background: radial-gradient(circle at 9px 9px, var(--a) 6px, transparent 7px)\n    0 0/24px 17px;\n}\n.l {\n  bottom: 14px;\n  width: 10px;\n  height: 46px;\n  background: var(--b);\n  border-radius: 0 0 4px 4px;\n}\n.h {\n  left: 160px;\n  bottom: calc(98px + var(--v) * 86px);\n  width: 50px;\n  height: 24px;\n  border-radius: 10px 14px 12px 6px;\n  background: var(--b);\n}\n.h::before {\n  content: \"\";\n  position: absolute;\n  left: 8px;\n  top: -11px;\n  width: 12px;\n  height: 13px;\n  border: solid var(--a);\n  border-width: 0 4px;\n}\n.h::after {\n  content: \"\";\n  position: absolute;\n  left: 22px;\n  top: 7px;\n  width: 6px;\n  height: 6px;\n  border-radius: 50%;\n  background: var(--i);\n}","html":"<div class=\"scene\">\n  <i class=\"l\" style=\"left: 104px\"></i>\n  <i class=\"l\" style=\"left: 122px\"></i>\n  <i class=\"l\" style=\"left: 156px\"></i>\n  <i class=\"l\" style=\"left: 172px\"></i>\n  <i class=\"b\"></i>\n  <i class=\"n\"></i>\n  <i class=\"h\"></i>\n</div>"},js:el => slide(q(el, '.scene'), v => el.style.setProperty('--v', v), 0.4, { axis: 'y', label: 'Neck' })},
{...{"id":"hat-stack","cat":"sliders","name":"Hat Stack","ar":"كومة القبعات","how":"drag","css":"g.mv {\n  transform: translateY(-60px) rotate(12deg);\n  opacity: 0;\n  transition-duration: 0.35s;\n}\ng.mv.on {\n  transform: none;\n  opacity: 1;\n}","html":"<div class=\"scene\">\n  <svg viewBox=\"0 0 320 220\">\n    <path class=\"fa\" d=\"M112 220c0-30 20-40 48-40s48 10 48 40z\" />\n    <circle class=\"fb\" cx=\"160\" cy=\"160\" r=\"32\" />\n    <circle class=\"fi\" cx=\"149\" cy=\"160\" r=\"3.5\" />\n    <circle class=\"fi\" cx=\"171\" cy=\"160\" r=\"3.5\" />\n    <path d=\"M150 173q10 8 20 0\" />\n    <g class=\"h\"></g>\n  </svg>\n</div>"},js:el => {
  q(el, '.h').innerHTML = rep(6, i => {
    const y = 142 - i * 21,
      x = 160 + (i % 2 ? 5 : -4) * (i > 0),
      c = ['fa', 'fi', 'fp'][i % 3];
    return `<g class="mv"><path class="${c}" d="M${x - 24} ${y}l4-26h40l4 26z"/><rect class="${c}" x="${x - 38}" y="${y - 5}" width="76" height="8" rx="4"/><path class="fb" d="M${x - 23} ${y - 13}h46l1 7h-48z"/></g>`;
  });
  const hats = qa(el, 'g.mv');
  slide(q(el, '.scene'), v => hats.forEach((h, i) => h.classList.toggle('on', i < Math.round(v * 6))), 0.5, {
    axis: 'y',
    label: 'Hats',
  });
}},
{...{"id":"iris-aperture","cat":"sliders","name":"Lens Aperture","ar":"فتحة العدسة","how":"drag","css":"p {\n  position: absolute;\n  right: 22px;\n  bottom: 20px;\n  font-size: 20px;\n  font-weight: 600;\n}","html":"<div class=\"scene\">\n  <svg viewBox=\"0 0 320 220\">\n    <circle class=\"fi\" cx=\"160\" cy=\"108\" r=\"94\" />\n    <circle class=\"fb\" cx=\"160\" cy=\"108\" r=\"78\" />\n    <clipPath id=\"c\"><circle cx=\"160\" cy=\"108\" r=\"78\" /></clipPath>\n    <g class=\"b\" clip-path=\"url(#c)\" stroke=\"var(--p)\" stroke-width=\"2.5\"></g>\n  </svg>\n  <p></p>\n</div>"},js:el => {
  const g = q(el, '.b');
  g.innerHTML = rep(7, () => '<path fill="var(--a)"/>');
  slide(
    q(el, '.scene'),
    v => {
      const r = 6 + v * 66,
        P = (i, R, o = 0) => {
          const a = (i / 7) * 6.283 + o + v;
          return `${160 + Math.cos(a) * R},${108 + Math.sin(a) * R}`;
        };
      [...g.children].forEach((n, i) =>
        n.setAttribute('d', `M${P(i, r)}L${P(i + 1, r)}L${P(i + 1.9, 190)}L${P(i + 0.6, 190)}Z`),
      );
      q(el, 'p').textContent = 'f/' + [22, 16, 11, 8, 5.6, 4, 2.8, 2][Math.round(v * 7)];
    },
    0.45,
    { label: 'Aperture' },
  );
}},
{...{"id":"lighthouse-beam","cat":"sliders","name":"Lighthouse Beam","ar":"ضوء المنارة","how":"drag","css":".scene {\n  background: #0a1a2e;\n}\n.r {\n  transform-origin: 70px 62px;\n  transform: rotate(calc(var(--v) * 44deg - 8deg));\n}\n.s {\n  opacity: 0.12;\n  transition: 0.3s;\n}\n.s.on {\n  opacity: 1;\n}","html":"<div class=\"scene\">\n  <svg viewBox=\"0 0 320 220\">\n    <path fill=\"#28549c\" stroke=\"none\" d=\"M0 188q40-10 80 0t80 0 80 0 80 0v32H0z\" />\n    <g class=\"s\"><path fill=\"#fff\" stroke=\"none\" d=\"M242 92h5v28h22q-6-22-22-28z\" /><path class=\"fa\" d=\"M224 124h52l-10 14h-32z\" /></g>\n    <g class=\"s\"><path fill=\"#fff\" stroke=\"none\" d=\"M172 126h5v28h22q-6-22-22-28z\" /><path class=\"fa\" d=\"M154 158h52l-10 14h-32z\" /></g>\n    <g class=\"s\"><path fill=\"#fff\" stroke=\"none\" d=\"M272 32l5-10 5 10 11 1-8 8 2 11-10-5-10 5 2-11-8-8z\" /></g>\n    <path class=\"r\" fill=\"#ffe48a\" opacity=\"0.75\" stroke=\"none\" d=\"M70 62 470 10v104z\" />\n    <path fill=\"#fff\" stroke=\"none\" d=\"M54 78h32l10 120H44z\" />\n    <path class=\"fa\" d=\"M51.500 108h37l2 24h-41zM48 156h44l2 24H46z\" />\n    <path fill=\"#0b0b1c\" stroke=\"none\" d=\"M48 72h44v8H48zM52 48q18-26 36 0z\" />\n    <rect fill=\"#ffe48a\" stroke=\"none\" x=\"58\" y=\"48\" width=\"24\" height=\"24\" />\n  </svg>\n</div>"},js:el => {
  const [a, b, c] = qa(el, '.s');
  slide(q(el, '.scene'), v => {
    el.style.setProperty('--v', v);
    const d = v * 44 - 8;
    c.classList.toggle('on', d < 4);
    a.classList.toggle('on', d > 8 && d < 26);
    b.classList.toggle('on', d > 26);
  }, 0.5, { axis: 'y', label: 'Beam angle', get: p => p.fy });
}},
{...{"id":"mood-slider","cat":"sliders","name":"Mood Slider","ar":"منزلق المزاج","how":"drag","css":".fidget {\n  align-content: center;\n  gap: 16px;\n}\n.f {\n  stroke-width: 7;\n}\n.f circle {\n  stroke: none;\n  fill: color-mix(in oklch, var(--a), var(--b) calc(var(--v) * 100%));\n}\n.f path {\n  stroke: var(--p);\n}\n.s {\n  width: 190px;\n  height: 26px;\n  border-radius: 13px;\n  background: var(--p);\n  position: relative;\n}\nb {\n  position: absolute;\n  left: calc(var(--v) * 164px + 3px);\n  top: 3px;\n  width: 20px;\n  height: 20px;\n  border-radius: 50%;\n  background: var(--i);\n}","html":"<svg class=\"f\" viewBox=\"0 0 100 100\" width=\"104\"><circle cx=\"50\" cy=\"50\" r=\"46\"/><path class=\"e\" d=\"M34 36v10M66 36v10\"/><path class=\"m\"/></svg><div class=\"s\"><b></b></div>"},js:el => {
  slide(
    q(el, '.s'),
    v => {
      el.style.setProperty('--v', v);
      q(el, '.m').setAttribute('d', `M30 ${74 - v * 10}Q50 ${50 + v * 42} 70 ${74 - v * 10}`);
    },
    0.75,
    { label: 'Mood' },
  );
}},
{...{"id":"number-scrubber","cat":"sliders","name":"Number Scrubber","ar":"رقم قابل للسحب","how":"drag","css":".s {\n  padding: 12px 26px;\n  cursor: ew-resize;\n  border-radius: 18px;\n}\np {\n  font-size: 68px;\n  font-weight: 700;\n  font-variant-numeric: tabular-nums;\n  line-height: 1;\n  transform: skewX(var(--k, 0deg));\n  transition: transform 0.15s;\n}\ni {\n  height: 7px;\n  border-radius: 4px;\n  background: linear-gradient(90deg, var(--a) calc(var(--v) * 100%), var(--l) 0);\n  margin-top: 12px;\n}","html":"<div class=\"s\"><p></p><i></i></div>"},js:el => {
  const s = q(el, '.s');
  let id;
  slide(
    s,
    v => {
      s.style.setProperty('--v', v);
      q(el, 'p').textContent = String(Math.round(v * 100)).padStart(3, 0);
    },
    0.42,
  );
  s.addEventListener('pointermove', e => {
    if (!e.buttons) return;
    q(el, 'p').style.setProperty('--k', clamp(-e.movementX * 3, -24, 24) + 'deg');
    clearTimeout(id);
    id = setTimeout(() => q(el, 'p').style.setProperty('--k', '0deg'), 60);
  });
}},
{...{"id":"opacity-checker","cat":"sliders","name":"Opacity Checker","ar":"شفافية","how":"drag","css":".s {\n  width: 220px;\n  height: 44px;\n  border-radius: 22px;\n  position: relative;\n  background: repeating-conic-gradient(#bbb 0 25%, #fff 0 50%) 0/16px 16px;\n  border: 4px solid var(--p);\n}\ni {\n  position: absolute;\n  inset: 0;\n  border-radius: 18px;\n  background: linear-gradient(90deg, transparent, var(--a));\n}\nb {\n  position: absolute;\n  top: -6px;\n  left: calc(var(--v) * 172px - 4px);\n  width: 48px;\n  height: 48px;\n  border-radius: 50%;\n  border: 6px solid var(--p);\n  background:\n    linear-gradient(color-mix(in srgb, var(--a) calc(var(--v) * 100%), transparent) 0 0),\n    repeating-conic-gradient(#bbb 0 25%, #fff 0 50%) 0/16px 16px;\n  box-shadow: 0 2px 6px #0004;\n}","html":"<div class=\"s\"><i></i><b></b></div>"},js:el => {
  const s = q(el, '.s');
  slide(s, v => s.style.setProperty('--v', v), 0.6, { label: 'Opacity' });
}},
{...{"id":"range-pair","cat":"sliders","name":"Range Pair","ar":"نطاق سعري","how":"drag","css":".fidget {\n  align-content: center;\n  gap: 20px;\n}\np {\n  font-weight: 700;\n  font-size: 20px;\n}\n.s {\n  width: 210px;\n  height: 34px;\n  position: relative;\n  touch-action: none;\n}\n.s::before,\ni {\n  content: \"\";\n  position: absolute;\n  top: 14px;\n  height: 6px;\n  left: 0;\n  right: 0;\n  background: var(--l);\n  border-radius: 3px;\n}\ni {\n  left: var(--x);\n  right: calc(100% - var(--y));\n  background: var(--a);\n}\nb {\n  position: absolute;\n  top: 3px;\n  left: calc(var(--x) - 14px);\n  width: 28px;\n  height: 28px;\n  border-radius: 50%;\n  background: var(--p);\n  border: 6px solid var(--a);\n  cursor: grab;\n}\nb + b {\n  left: calc(var(--y) - 14px);\n}","html":"<p></p><div class=\"s\"><i></i><b tabindex=\"0\"></b><b tabindex=\"0\"></b></div>"},js:el => {
  const s = q(el, '.s'),
    v = [0.25, 0.7],
    bs = qa(el, 'b');
  const draw = () => {
    s.style.setProperty('--x', v[0] * 100 + '%');
    s.style.setProperty('--y', v[1] * 100 + '%');
    q(el, 'p').textContent = `${Math.round(v[0] * 500)} to ${Math.round(v[1] * 500)}`;
    bs.forEach((b, i) => b.setAttribute('aria-valuenow', Math.round(v[i] * 500)));
  };
  const set = (k, n) => {
    v[k] = k ? clamp(n, v[0] + 0.05, 1) : clamp(n, 0, v[1] - 0.05);
    draw();
  };
  let k = 0;
  drag(
    s,
    p => set(k, p.fx),
    null,
    p => {
      k = Math.abs(p.fx - v[0]) < Math.abs(p.fx - v[1]) ? 0 : 1;
      set(k, p.fx);
    },
  );
  bs.forEach((b, i) => {
    b.setAttribute('role', 'slider');
    b.setAttribute('aria-label', i ? 'Maximum' : 'Minimum');
    b.onkeydown = e => {
      const d = { ArrowLeft: -0.02, ArrowRight: 0.02 }[e.key];
      if (d) set(i, v[i] + d);
    };
  });
  draw();
}},
{...{"id":"ruler-scroll","cat":"sliders","name":"Ruler Scroll","ar":"مسطرة قياس","how":"drag","css":".fidget {\n  align-content: center;\n  gap: 4px;\n}\np {\n  font-size: 42px;\n  font-weight: 700;\n}\n.n {\n  border: 9px solid transparent;\n  border-top: 12px solid var(--a);\n  border-bottom: 0;\n}\n.s {\n  width: 260px;\n  height: 54px;\n  overflow: hidden;\n  position: relative;\n  -webkit-mask: linear-gradient(90deg, transparent, #000 30% 70%, transparent);\n  mask: linear-gradient(90deg, transparent, #000 30% 70%, transparent);\n}\nb {\n  position: absolute;\n  inset: 0;\n  background:\n    repeating-linear-gradient(90deg, var(--i) 0 4px, transparent 4px 60px) var(--x) 0/60px 38px repeat-x,\n    repeating-linear-gradient(90deg, var(--l) 0 3px, transparent 3px 12px) var(--x) 0/60px 22px repeat-x;\n}","html":"<p>62</p><i class=\"n\"></i><div class=\"s\"><b></b></div>"},js:el => {
  const s = q(el, '.s');
  let v = 62,
    a = 62;
  const set = n => {
    v = clamp(n, 0, 200);
    q(el, 'p').textContent = Math.round(v);
    q(el, 'b').style.setProperty('--x', 128 - v * 12 + 'px');
    s.setAttribute('aria-valuenow', Math.round(v));
  };
  Object.entries({
    role: 'slider',
    tabindex: 0,
    'aria-label': 'Weight',
    'aria-valuemin': 0,
    'aria-valuemax': 200,
  }).forEach(x => s.setAttribute(...x));
  drag(
    s,
    p => set(a - p.dx / 12),
    () => set(Math.round(v)),
    () => (a = v),
  );
  s.onkeydown = e => {
    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (d) set(Math.round(v) + d);
  };
  set(62);
}},
{...{"id":"slingshot-slider","cat":"sliders","name":"Slingshot Slider","ar":"منزلق المقلاع","how":"drag","css":".fidget {\n  align-content: center;\n  gap: 22px;\n}\n.s {\n  width: 230px;\n  height: 46px;\n  border-radius: 23px;\n  background: var(--p);\n  position: relative;\n  overflow: hidden;\n}\nb {\n  position: absolute;\n  top: 5px;\n  left: calc(5px + var(--x) * 1px);\n  width: 36px;\n  height: 36px;\n  border-radius: 50%;\n  background: var(--a);\n}\ni {\n  position: absolute;\n  top: 20px;\n  left: 0;\n  height: 6px;\n  background: var(--b);\n  width: calc(var(--w, 0) * 1px);\n}","html":"<div class=\"s\"><i></i><b></b></div><p>Pull back and let go</p>"},js:el => {
  const s = q(el, '.s');
  const X = spring(
    v => {
      s.style.setProperty('--x', clamp(v, 0, 184));
      s.style.setProperty('--w', v + 10);
    },
    { k: 60, d: 9, from: 90 },
  );
  let p0 = 0;
  drag(
    s,
    p => X.set(clamp(90 + p.dx, 0, 184)),
    p => {
      p0 = 90 - X.v;
      X.to(90, p0 * 26);
      q(el, 'p').textContent = `Power ${Math.abs(Math.round(p0))}`;
    },
  );
}},
{...{"id":"snail-trail","cat":"sliders","name":"Snail Trail","ar":"أثر الحلزون","how":"drag","css":".t {\n  position: absolute;\n  left: 20px;\n  top: 152px;\n  height: 12px;\n  width: calc(20px + var(--v) * 220px);\n  border-radius: 6px;\n  background: var(--b);\n}\n.r {\n  position: absolute;\n  left: 20px;\n  right: 20px;\n  top: 152px;\n  height: 12px;\n  border-radius: 6px;\n  background: var(--l);\n}\n.n {\n  position: absolute;\n  left: calc(6px + var(--v) * 216px);\n  top: 82px;\n  width: 84px;\n  height: 80px;\n}\n.e {\n  animation: e 1.6s ease-in-out infinite alternate;\n  transform-origin: 62px 50px;\n}\n@keyframes e {\n  from {\n    transform: rotate(-8deg);\n  }\n  to {\n    transform: rotate(6deg);\n  }\n}","html":"<div class=\"scene\">\n  <i class=\"r\"></i>\n  <i class=\"t\"></i>\n  <svg class=\"n\" viewBox=\"0 0 84 80\">\n    <path class=\"fi\" d=\"M4 78q0-14 18-14h36q4-20 12-20 12 0 12 14 0 20-20 20z\" />\n    <g class=\"e\">\n      <path d=\"M68 46 64 28M76 46l4-17\" />\n      <circle class=\"fi\" cx=\"64\" cy=\"26\" r=\"4\" />\n      <circle class=\"fi\" cx=\"80\" cy=\"27\" r=\"4\" />\n    </g>\n    <circle class=\"fa\" cx=\"34\" cy=\"38\" r=\"30\" />\n    <path stroke=\"var(--p)\" stroke-width=\"4\" d=\"M34 38a7 7 0 0 1 8 8 13 13 0 0 1-22-8 17 17 0 0 1 32-6\" />\n  </svg>\n</div>"},js:el => slide(q(el, '.scene'), v => el.style.setProperty('--v', v), 0.5, { label: 'Progress' })},
{...{"id":"sun-arc","cat":"sliders","name":"Time of Day","ar":"وقت النهار","how":"drag","css":".scene {\n  overflow: hidden;\n  width: 100%;\n  height: 100%;\n  background: color-mix(in oklab, var(--b) calc(var(--d) * 70%), var(--g));\n}\nsvg {\n  position: absolute;\n  left: 50%;\n  margin-left: -160px;\n  top: 0;\n  width: 320px;\n  height: 220px;\n}\np {\n  position: absolute;\n  left: 0;\n  right: 0;\n  bottom: 16px;\n  text-align: center;\n  font-size: 22px;\n  font-weight: 600;\n  color: var(--p);\n}","html":"<div class=\"scene\">\n  <svg viewBox=\"0 0 320 220\">\n    <path d=\"M30 164a130 130 0 0 1 260 0\" stroke-dasharray=\"1 12\" stroke-width=\"4\" />\n    <circle class=\"s fa\" r=\"22\" />\n    <path class=\"fi\" d=\"M-200 164h720v60h-720z\" />\n  </svg>\n  <p></p>\n</div>"},js:el =>
  slide(
    q(el, '.scene'),
    v => {
      const a = Math.PI * (1 - v),
        s = q(el, '.s'),
        m = Math.round((5 + v * 14) * 12) * 5;
      s.setAttribute('cx', 160 + Math.cos(a) * 130);
      s.setAttribute('cy', 164 - Math.sin(a) * 130);
      el.style.setProperty('--d', Math.sin(a));
      q(el, 'p').textContent = `${(m / 60) | 0}:${String(m % 60).padStart(2, 0)}`;
    },
    0.35,
    { label: 'Time of day' },
  )},
{...{"id":"tape-measure","cat":"sliders","name":"Tape Measure","ar":"شريط القياس","how":"drag","css":".t {\n  position: absolute;\n  left: 104px;\n  top: 120px;\n  height: 30px;\n  width: calc(16px + var(--v) * 180px);\n  background:\n    repeating-linear-gradient(90deg, var(--i) 0 2px, transparent 2px 18px) 0\n      0/100% 12px no-repeat,\n    var(--b);\n  border-right: 7px solid var(--i);\n}\n.b {\n  position: absolute;\n  left: 18px;\n  top: 62px;\n  width: 96px;\n  height: 92px;\n  border-radius: 26px 26px 10px 10px;\n  background: var(--a);\n  display: grid;\n  place-items: center;\n}\n.b b {\n  width: 60px;\n  height: 60px;\n  border-radius: 50%;\n  background: var(--p);\n  display: grid;\n  place-items: center;\n  font-size: 14px;\n}","html":"<div class=\"scene\">\n  <i class=\"t\"></i>\n  <i class=\"b\"><b></b></i>\n</div>"},js:el =>
  slide(
    q(el, '.scene'),
    v => {
      el.style.setProperty('--v', v);
      q(el, 'b').textContent = Math.round(v * 200) + ' cm';
    },
    0.55,
    { label: 'Length', get: p => (p.x - 120) / 180 },
  )},
{...{"id":"temperature-stick","cat":"sliders","name":"Temperature Stick","ar":"ميزان الحرارة","how":"drag","css":".fidget {\n  display: flex;\n  justify-content: center;\n  align-items: center;\n  gap: 22px;\n}\n.s {\n  flex: none;\n  width: 34px;\n  height: 160px;\n  position: relative;\n  border-radius: 17px;\n  background: var(--p);\n  margin-bottom: 0;\n}\n.s::after {\n  content: \"\";\n  position: absolute;\n  left: -9px;\n  bottom: -6px;\n  width: 52px;\n  height: 52px;\n  border-radius: 50%;\n  background: var(--c);\n  border: 8px solid var(--p);\n}\ni {\n  position: absolute;\n  left: 10px;\n  bottom: 20px;\n  width: 14px;\n  border-radius: 7px;\n  height: calc(14px + var(--v) * 114px);\n  background: var(--c);\n}\np {\n  font-size: 36px;\n  font-weight: 700;\n  color: var(--c);\n  width: 90px;\n}","html":"<div class=\"s\"><i></i></div><p></p>"},js:el => {
  slide(
    q(el, '.s'),
    v => {
      el.style.setProperty('--v', v);
      el.style.setProperty('--c', `hsl(${215 - v * 215} 80% 52%)`);
      q(el, 'p').textContent = Math.round(v * 50 - 5) + '°';
    },
    0.65,
    { axis: 'y', label: 'Temperature' },
  );
}},
{...{"id":"trombone","cat":"sliders","name":"Trombone Slide","ar":"مزلاج الترومبون","how":"drag","css":".s {\n  transform: translateX(calc(var(--v) * 90px));\n}\np {\n  position: absolute;\n  left: 0;\n  right: 0;\n  bottom: 22px;\n  text-align: center;\n  font-size: 20px;\n  font-weight: 600;\n}","html":"<div class=\"scene\">\n  <svg viewBox=\"0 0 320 220\">\n    <g stroke-width=\"9\" stroke=\"var(--a)\">\n      <path d=\"M60 80h130M60 116h130\" />\n      <path d=\"M60 80a18 18 0 0 0 0 36\" />\n    </g>\n    <path class=\"fa\" d=\"M22 52q30 24 60 24v8q-30 0-60 24z\" />\n    <g class=\"s\">\n      <path stroke-width=\"15\" stroke=\"var(--i)\" d=\"M104 80h94a18 18 0 0 1 0 36h-94\" />\n      <path stroke=\"var(--b)\" stroke-width=\"8\" d=\"M166 74v48\" />\n    </g>\n  </svg>\n  <p></p>\n</div>"},js:el => {
  const N = ['C', 'B', 'B♭', 'A', 'A♭', 'G', 'F♯'],
    n = q(el, 'p');
  let k;
  const s = q(el, '.scene');
  slide(
    s,
    v => {
      el.style.setProperty('--v', v);
      const i = Math.round(v * 6);
      n.textContent = N[i];
      if (k !== undefined && k !== i) tone(262 * 2 ** (-i / 12), 0.35, 'triangle');
      k = i;
    },
    0.3,
    { label: 'Slide' },
  );
}},
{...{"id":"xy-pad","cat":"sliders","name":"XY Pad","ar":"لوحة ثنائية","how":"drag","css":".s {\n  width: 210px;\n  height: 150px;\n  border-radius: 18px;\n  background: var(--p);\n  position: relative;\n  overflow: hidden;\n  cursor: crosshair;\n}\ni {\n  position: absolute;\n  inset: 0;\n  background:\n    linear-gradient(var(--l), var(--l)) var(--x) 0/3px 100% no-repeat,\n    linear-gradient(var(--l), var(--l)) 0 var(--y) / 100% 3px no-repeat;\n}\nb {\n  position: absolute;\n  left: 0;\n  top: 0;\n  width: 34px;\n  height: 34px;\n  margin: -17px;\n  border-radius: 50%;\n  background: var(--a);\n  translate: var(--x) var(--y);\n  box-shadow: 0 0 0 10px color-mix(in srgb, var(--a) 25%, transparent);\n}","html":"<div class=\"s\" tabindex=\"0\"><i></i><b></b></div>"},js:el => {
  const s = q(el, '.s');
  let x = 130,
    y = 60;
  const set = (a, b) => {
    x = clamp(a, 0, 210);
    y = clamp(b, 0, 150);
    s.style.setProperty('--x', x + 'px');
    s.style.setProperty('--y', y + 'px');
    s.setAttribute('aria-label', `Pad, x ${Math.round(x / 2.1)}, y ${Math.round(100 - y / 1.5)}`);
  };
  s.setAttribute('role', 'application');
  drag(
    s,
    p => set(p.x, p.y),
    null,
    p => set(p.x, p.y),
  );
  s.onkeydown = e => {
    const d = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, -8], ArrowDown: [0, 8] }[e.key];
    if (d) {
      e.preventDefault();
      set(x + d[0], y + d[1]);
    }
  };
  set(x, y);
}},
{...{"id":"bouncing-peg","cat":"switches","name":"Bouncing Peg","ar":"وتد نطاط","how":"tap","css":"button {\n  width: 120px;\n  height: 14px;\n  border-radius: 7px;\n  background: var(--i);\n  position: relative;\n  margin-top: 30px;\n}\nbutton::before {\n  content: \"\";\n  position: absolute;\n  inset: -46px 0 -16px;\n}\ni {\n  position: absolute;\n  bottom: 14px;\n  left: 4px;\n  width: 34px;\n  height: 34px;\n  border-radius: 50%;\n  background: var(--p);\n  transition:\n    left 0.6s linear,\n    background 0.4s;\n}\n.on i {\n  left: 82px;\n  background: var(--a);\n}\n.go i {\n  animation: h 0.6s cubic-bezier(0.3, 0, 0.7, 1);\n}\n@keyframes h {\n  0%,\n  100% {\n    transform: scale(1.15, 0.8);\n  }\n  15% {\n    transform: none;\n  }\n  50% {\n    transform: translateY(-44px);\n  }\n  85% {\n    transform: none;\n  }\n}","html":"<button role=\"switch\" aria-checked=\"false\" aria-label=\"Switch\"><i></i></button>"},js:el => {
  const b = q(el, 'button');
  flip(b, () => {
    b.classList.remove('go');
    b.offsetWidth;
    b.classList.add('go');
  });
}},
{...{"id":"campfire","cat":"switches","name":"Campfire","ar":"نار المخيم","how":"tap","css":".f {\n  transform-origin: 50% 100%;\n  transform: scale(0);\n}\n.on .f {\n  transform: none;\n}\n.on .f path {\n  animation: l 0.5s alternate infinite;\n}\n.on .f path + path {\n  animation-duration: 0.37s;\n}\n.f path {\n  transform-box: fill-box;\n  transform-origin: 50% 100%;\n}\n@keyframes l {\n  to {\n    transform: scale(1.08, 0.88) skewX(4deg);\n  }\n}\n.g {\n  opacity: 0;\n  transition: 0.6s;\n}\n.on .g {\n  opacity: 0.25;\n}","html":"<button class=\"scene\" role=\"switch\" aria-checked=\"false\" aria-label=\"Campfire\">\n  <svg viewBox=\"0 0 320 220\">\n    <circle class=\"fb g\" cx=\"160\" cy=\"135\" r=\"88\" />\n    <g class=\"f mv\">\n      <path\n        class=\"fa\"\n        d=\"M160 50c10 30 42 42 42 78a42 42 0 0 1-84 0c0-22 14-30 18-48 8 6 12 12 12 20 10-12 14-28 12-50Z\"\n      />\n      <path class=\"fb\" d=\"M162 98c4 16 20 22 20 40a21 21 0 0 1-42 0c0-16 16-22 22-40Z\" />\n    </g>\n    <g stroke-width=\"16\"><path d=\"m110 188 100-24M110 164l100 24\" /></g>\n  </svg>\n</button>"},js:el => flip(q(el, 'button'))},
{...{"id":"cuckoo-clock","cat":"switches","name":"Cuckoo Clock","ar":"ساعة الوقواق","how":"tap","css":".k {\n  transform: scale(0.2);\n  opacity: 0;\n}\n.on .k {\n  transform: none;\n  opacity: 1;\n}\n.d {\n  transform-box: fill-box;\n  transition: transform 0.3s;\n}\n.d.r {\n  transform-origin: right;\n}\n.on .d {\n  transform: scaleX(0.15);\n}\n.w {\n  transform-origin: 160px 140px;\n  animation: w 1.6s infinite alternate ease-in-out;\n}\n@keyframes w {\n  from {\n    transform: rotate(14deg);\n  }\n  to {\n    transform: rotate(-14deg);\n  }\n}","html":"<button class=\"scene\" role=\"switch\" aria-checked=\"false\" aria-label=\"Cuckoo\">\n  <svg viewBox=\"0 0 320 220\">\n    <g class=\"w\"><path stroke=\"var(--i)\" stroke-width=\"4\" d=\"M160 150v42\" /><circle class=\"fb\" cx=\"160\" cy=\"196\" r=\"11\" /></g>\n    <path class=\"fa\" d=\"M108 82h104v82H108z\" />\n    <path class=\"fi\" d=\"M160 14 92 78l10 12 58-52 58 52 10-12z\" />\n    <path class=\"fa\" d=\"M118 82l42-38 42 38z\" />\n    <rect class=\"fi\" x=\"142\" y=\"58\" width=\"36\" height=\"34\" rx=\"4\" />\n    <rect class=\"d fb\" x=\"142\" y=\"58\" width=\"18\" height=\"34\" />\n    <rect class=\"d r fb\" x=\"160\" y=\"58\" width=\"18\" height=\"34\" />\n    <g class=\"k mv\"><circle class=\"fp\" cx=\"160\" cy=\"78\" r=\"15\" /><path class=\"fb\" d=\"M172 72l20 7-20 7z\" /><circle class=\"fi\" cx=\"165\" cy=\"74\" r=\"2.6\" /></g>\n    <circle class=\"fp\" cx=\"160\" cy=\"130\" r=\"26\" />\n    <path stroke-width=\"4\" d=\"M160 114v16l11 7\" />\n  </svg>\n</button>"},js:el =>
  flip(q(el, 'button'), on => {
    if (!on) return;
    tone(784, 0.25);
    setTimeout(() => tone(622, 0.4), 260);
  })},
{...{"id":"curtain-switch","cat":"switches","name":"Curtain Switch","ar":"ستارة","how":"tap","css":"button {\n  width: 150px;\n  height: 104px;\n  border-radius: 10px;\n  overflow: hidden;\n  position: relative;\n  background: var(--p);\n  border-top: 8px solid var(--i);\n}\ns {\n  color: var(--a);\n  display: grid;\n  place-items: center;\n  height: 100%;\n}\ni {\n  position: absolute;\n  top: 0;\n  bottom: 0;\n  left: 0;\n  width: 51%;\n  background: repeating-linear-gradient(90deg, var(--b) 0 9px, color-mix(in srgb, var(--b) 80%, #000) 0 15px);\n  transform-origin: 0 0;\n  transition: transform 0.7s cubic-bezier(0.5, 0, 0.2, 1);\n}\ni + i {\n  left: auto;\n  right: 0;\n  transform-origin: 100% 0;\n}\n.on i {\n  transform: scaleX(0.2);\n}","html":"<button role=\"switch\" aria-checked=\"false\" aria-label=\"Curtain\"><s><svg viewBox=\"0 0 24 24\" width=\"40\" height=\"40\" aria-hidden=\"true\"><path d=\"M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.400M17.6 17.6 19 19M19 5l-1.4 1.400M6.4 17.6 5 19\"/></svg></s><i></i><i></i></button>"},js:el => {
  flip(q(el, 'button'));
}},
{...{"id":"day-and-night","cat":"switches","name":"Day and Night","ar":"ليل ونهار","how":"tap","css":"button {\n  width: 116px;\n  height: 54px;\n  border-radius: 27px;\n  background: #7cc7f2;\n  position: relative;\n  overflow: hidden;\n  transition: background 0.5s;\n}\ni {\n  position: absolute;\n  left: 7px;\n  top: 7px;\n  width: 40px;\n  height: 40px;\n  border-radius: 50%;\n  background: #ffd23f;\n  transition: 0.5s cubic-bezier(0.5, 0, 0.2, 1.2);\n  box-shadow: inset 0 0 0 0 #1c2350;\n}\nb {\n  position: absolute;\n  width: 4px;\n  height: 4px;\n  border-radius: 50%;\n  background: #fff;\n  left: 24px;\n  top: 14px;\n  transform: translateY(-40px);\n  transition: 0.5s;\n}\nb:nth-of-type(2) {\n  left: 44px;\n  top: 30px;\n  transition-delay: 0.08s;\n}\nb:nth-of-type(3) {\n  left: 20px;\n  top: 36px;\n  transition-delay: 0.15s;\n}\ns {\n  position: absolute;\n  right: 14px;\n  bottom: 10px;\n  width: 34px;\n  height: 13px;\n  border-radius: 9px;\n  background: #fff;\n  transition: 0.5s;\n  box-shadow: 10px -7px 0 -1px #fff;\n}\n.on {\n  background: #1c2350;\n}\n.on i {\n  left: 69px;\n  background: #f2eee0;\n  box-shadow: inset -11px -4px 0 #bfc0cf;\n}\n.on b {\n  transform: none;\n}\n.on s {\n  transform: translateY(40px);\n}","html":"<button role=\"switch\" aria-checked=\"false\" aria-label=\"Night mode\"><i></i><b></b><b></b><b></b><s></s></button>"},js:el => {
  flip(q(el, 'button'));
}},
{...{"id":"door-latch","cat":"switches","name":"Door Latch","ar":"مزلاج الباب","how":"tap","css":"button {\n  width: 130px;\n  height: 44px;\n  position: relative;\n}\nb {\n  position: absolute;\n  top: 0;\n  width: 26px;\n  height: 44px;\n  border-radius: 8px;\n  background: var(--i);\n  left: 14px;\n}\nb:last-child {\n  left: auto;\n  right: 0;\n}\ni {\n  position: absolute;\n  top: 13px;\n  left: 0;\n  width: 76px;\n  height: 18px;\n  border-radius: 9px;\n  background: var(--a);\n  transition: 0.35s cubic-bezier(0.6, 0, 0.3, 1.3);\n}\ni::after {\n  content: \"\";\n  position: absolute;\n  left: 48px;\n  top: -9px;\n  width: 10px;\n  height: 18px;\n  border-radius: 5px;\n  background: inherit;\n}\n.on i {\n  left: 48px;\n}","html":"<button role=\"switch\" aria-checked=\"false\" aria-label=\"Latch\"><b></b><i></i><b></b></button>"},js:el => {
  flip(q(el, 'button'));
}},
{...{"id":"drawbridge","cat":"switches","name":"Drawbridge","ar":"جسر متحرك","how":"tap","css":".d {\n  transform-origin: 104px 150px;\n  transform: rotate(-78deg);\n  transition: 1s cubic-bezier(0.5, 0, 0.4, 1.15);\n}\n.on .d {\n  transform: none;\n}\n.c {\n  opacity: 0;\n  transform: translateX(-70px);\n  transition: 0.3s;\n}\n.on .c {\n  opacity: 1;\n  transform: translateX(130px);\n  transition: 1.4s 0.9s ease-in-out;\n}\n.w {\n  animation: w 2s linear infinite;\n}\n@keyframes w {\n  to {\n    transform: translateX(-40px);\n  }\n}","html":"<button class=\"scene\" role=\"switch\" aria-checked=\"false\" aria-label=\"Drawbridge\">\n  <svg viewBox=\"0 0 320 220\">\n    <path\n      class=\"fa\"\n      d=\"M30 60h14v12h14V60h14v12h14V60h18v130H30zM216 60h14v12h14V60h14v12h14V60h18v130h-74z\"\n    />\n    <path class=\"fi\" d=\"M54 150a14 14 0 0 1 28 0v40H54zM238 150a14 14 0 0 1 28 0v40h-28z\" />\n    <g class=\"c\">\n      <circle class=\"fb\" cx=\"66\" cy=\"124\" r=\"10\" />\n      <path class=\"fb\" d=\"M54 148c0-18 24-18 24 0z\" />\n    </g>\n    <rect class=\"d fi\" x=\"104\" y=\"146\" width=\"112\" height=\"9\" rx=\"3\" />\n    <path class=\"w\" stroke=\"#3d9fe0\" stroke-width=\"4\" d=\"M104 186q10-10 20 0t20 0 20 0 20 0 20 0 20 0 20 0\" />\n  </svg>\n</button>"},js:el => flip(q(el, 'button'))},
{...{"id":"dynamo-ring","cat":"switches","name":"Dynamo Ring","ar":"حلقة تشغيل","how":"tap","css":"circle {\n  stroke: var(--l);\n}\n.r {\n  stroke: var(--a);\n  stroke-dasharray: 1 2;\n  stroke-dashoffset: 1.1;\n  transition: stroke-dashoffset 0.7s cubic-bezier(0.5, 0, 0.2, 1);\n  transform: rotate(-90deg);\n  transform-origin: 50% 50%;\n}\npath {\n  transition: 0.3s 0.4s;\n}\n.on .r {\n  stroke-dashoffset: 0;\n}\n.on path {\n  stroke: var(--a);\n}\nbutton {\n  border-radius: 50%;\n}","html":"<button role=\"switch\" aria-checked=\"false\" aria-label=\"Power\"><svg viewBox=\"0 0 80 80\" width=\"104\"><circle cx=\"40\" cy=\"40\" r=\"34\" stroke-width=\"7\"/><circle class=\"r\" cx=\"40\" cy=\"40\" r=\"34\" pathLength=\"1\" stroke-width=\"7\"/><path d=\"M40 24v16M29 30a15 15 0 1 0 22 0\" stroke-width=\"5\"/></svg></button>"},js:el => {
  flip(q(el, 'button'));
}},
{...{"id":"eye-blink","cat":"switches","name":"Eye Blink","ar":"رمشة عين","how":"tap","css":"button {\n  width: 120px;\n  height: 74px;\n  display: grid;\n  place-items: center;\n}\ni {\n  width: 110px;\n  height: 66px;\n  border-radius: 50%;\n  background: var(--p);\n  display: grid;\n  place-items: center;\n  overflow: hidden;\n  transition: 0.25s cubic-bezier(0.5, 0, 0.3, 1.5);\n  border: 4px solid var(--i);\n  height: 8px;\n}\nb {\n  width: 34px;\n  height: 34px;\n  border-radius: 50%;\n  background: radial-gradient(circle, var(--i) 32%, var(--a) 34%);\n  flex: none;\n}\n.on i {\n  height: 62px;\n}","html":"<button role=\"switch\" aria-checked=\"false\" aria-label=\"Show\"><i><b></b></i></button>"},js:el => {
  flip(q(el, 'button'));
  q(el, 'button').click();
}},
{...{"id":"faucet","cat":"switches","name":"Faucet","ar":"صنبور","how":"tap","css":".v {\n  transform-origin: 50% 50%;\n}\n.on .v {\n  transform: rotate(180deg);\n}\n.w {\n  transform: scaleY(0);\n  transform-box: fill-box;\n  transform-origin: 50% 0;\n  transition: 0.4s;\n}\n.on .w {\n  transform: none;\n}\n.r {\n  opacity: 0;\n  transition: 0.4s 0.2s;\n}\n.on .r {\n  opacity: 1;\n}\n.on .r ellipse {\n  animation: r 0.9s infinite;\n}\n@keyframes r {\n  from {\n    transform: scaleX(0.4);\n  }\n  to {\n    transform: scaleX(1.2);\n    opacity: 0;\n  }\n}\n.r ellipse {\n  transform-origin: 220px 188px;\n}","html":"<button class=\"scene\" role=\"switch\" aria-checked=\"false\" aria-label=\"Faucet\">\n  <svg viewBox=\"0 0 320 220\">\n    <rect class=\"w\" fill=\"#3d9fe0\" stroke=\"none\" x=\"211\" y=\"118\" width=\"18\" height=\"70\" rx=\"6\" />\n    <g class=\"r\"><ellipse cx=\"220\" cy=\"188\" rx=\"40\" ry=\"7\" stroke=\"#3d9fe0\" stroke-width=\"4\" /></g>\n    <path class=\"fa\" d=\"M40 78h34v64H40zM74 92h110q48 0 48 36h-24q0-10-20-10H74z\" />\n    <rect class=\"fa\" x=\"124\" y=\"66\" width=\"18\" height=\"30\" />\n    <g class=\"v mv\">\n      <rect class=\"fi\" x=\"98\" y=\"50\" width=\"70\" height=\"16\" rx=\"8\" />\n      <circle class=\"fb\" cx=\"107\" cy=\"58\" r=\"5\" />\n    </g>\n  </svg>\n</button>"},js:el => flip(q(el, 'button'))},
{...{"id":"garage-door","cat":"switches","name":"Garage Door","ar":"باب الكراج","how":"tap","css":".d {\n  transition: 0.9s cubic-bezier(0.6, 0, 0.3, 1);\n}\n.on .d {\n  transform: translateY(-92px);\n}\n.c {\n  transform: scale(0.8);\n  transition: 0.6s;\n}\n.on .c {\n  transform: none;\n  transition: 0.6s 0.4s;\n}\n.y {\n  opacity: 0;\n}\n.on .y {\n  opacity: 1;\n  transition: 0.2s 1s;\n}","html":"<button class=\"scene\" role=\"switch\" aria-checked=\"false\" aria-label=\"Garage door\">\n  <svg viewBox=\"0 0 320 220\">\n    <path class=\"fa\" d=\"M50 88 160 30l110 58v102H50z\" />\n    <clipPath id=\"c\"><path d=\"M82 98h156v92H82z\" /></clipPath>\n    <path class=\"fi\" d=\"M82 98h156v92H82z\" />\n    <g clip-path=\"url(#c)\">\n      <g class=\"c mv\">\n        <path class=\"fb\" d=\"M112 156l12-28h72l12 28v26h-96z\" />\n        <path class=\"fi\" d=\"m126 152 8-16h52l8 16z\" />\n        <circle class=\"y fp\" cx=\"126\" cy=\"167\" r=\"7\" />\n        <circle class=\"y fp\" cx=\"194\" cy=\"167\" r=\"7\" />\n      </g>\n      <g class=\"d\">\n        <path class=\"fp\" d=\"M82 98h156v92H82z\" />\n        <path stroke=\"var(--l)\" stroke-width=\"4\" d=\"M82 121h156M82 144h156M82 167h156\" />\n        <path stroke-width=\"5\" d=\"M148 178h24\" />\n      </g>\n    </g>\n  </svg>\n</button>"},js:el => flip(q(el, 'button'))},
{...{"id":"jack-in-the-box","cat":"switches","name":"Jack in the Box","ar":"علبة المفاجآت","how":"tap","css":".j {\n  transform: translateY(96px);\n}\n.on .j {\n  transform: none;\n}\n.l {\n  transform-origin: 102px 126px;\n  transition: 0.35s cubic-bezier(0.3, 1.5, 0.5, 1);\n}\n.on .l {\n  transform: rotate(-112deg);\n}\n.h {\n  transform-origin: 50% 100%;\n}\n.on .h {\n  animation: w 0.5s 0.3s 4 alternate ease-in-out;\n}\n@keyframes w {\n  to {\n    transform: rotate(7deg);\n  }\n}\n.k {\n  transform-origin: 0 50%;\n}\n.on .k {\n  transform: rotate(360deg);\n}\nsvg {\n  clip-path: inset(0);\n}","html":"<button class=\"scene\" role=\"switch\" aria-checked=\"false\" aria-label=\"Jack in the box\">\n  <svg viewBox=\"0 0 320 220\">\n    <clipPath id=\"c\"><path d=\"M0 0h320v132H0z\" /></clipPath>\n    <g clip-path=\"url(#c)\">\n      <g class=\"j mv\">\n        <path stroke-width=\"6\" d=\"M146 134l28-10-28-10 28-10-28-10 28-10\" />\n        <g class=\"h mv\">\n          <circle class=\"fb\" cx=\"160\" cy=\"62\" r=\"26\" />\n          <path class=\"fa\" d=\"M134 52 160 8l26 44z\" />\n          <circle class=\"fp\" cx=\"160\" cy=\"9\" r=\"8\" />\n          <circle class=\"fi\" cx=\"151\" cy=\"62\" r=\"3.5\" />\n          <circle class=\"fi\" cx=\"169\" cy=\"62\" r=\"3.5\" />\n          <path d=\"M150 72q10 9 20 0\" />\n        </g>\n      </g>\n    </g>\n    <rect class=\"l fi\" x=\"98\" y=\"122\" width=\"124\" height=\"12\" rx=\"4\" />\n    <rect class=\"fa\" x=\"102\" y=\"132\" width=\"116\" height=\"66\" rx=\"6\" />\n    <path class=\"fp\" d=\"m160 144 6 14 15 1-12 10 4 15-13-8-13 8 4-15-12-10 15-1z\" />\n    <path class=\"k mv\" stroke-width=\"6\" d=\"M218 168h22v-14\" />\n  </svg>\n</button>"},js:el => flip(q(el, 'button'))},
{...{"id":"padlock","cat":"switches","name":"Padlock","ar":"قفل","how":"tap","css":"rect {\n  fill: var(--i);\n  stroke: none;\n}\n.k {\n  stroke: var(--p);\n  transition: 0.3s;\n  transform-origin: 30px 47px;\n}\n.h {\n  transition: transform 0.35s cubic-bezier(0.4, 0, 0.3, 1.6);\n  transform: translateY(-9px) rotate(-12deg);\n  transform-origin: 18px 32px;\n}\nrect {\n  transition: 0.3s;\n}\n.on .h {\n  transform: none;\n}\n.on rect {\n  fill: var(--a);\n}\n.on .k {\n  transform: rotate(90deg);\n}","html":"<button role=\"switch\" aria-checked=\"false\" aria-label=\"Lock\"><svg viewBox=\"0 0 60 70\" width=\"80\"><path class=\"h\" d=\"M18 32V20a12 12 0 0 1 24 0v12\" stroke-width=\"6\"/><rect x=\"8\" y=\"30\" width=\"44\" height=\"34\" rx=\"8\"/><path class=\"k\" d=\"M30 43v8\" stroke-width=\"5\"/></svg></button>"},js:el => {
  flip(q(el, 'button'));
}},
{...{"id":"page-flip-switch","cat":"switches","name":"Page Flip Switch","ar":"مفتاح الصفحة","how":"tap","css":"button {\n  width: 132px;\n  height: 70px;\n  position: relative;\n  perspective: 400px;\n  border-radius: 12px;\n  font-weight: 700;\n}\nbutton > b,\ni {\n  position: absolute;\n  top: 0;\n  width: 66px;\n  height: 70px;\n  display: grid;\n  place-items: center;\n  border-radius: 12px 0 0 12px;\n  background: var(--p);\n  left: 0;\n}\nbutton > b:last-child {\n  left: 66px;\n  border-radius: 0 12px 12px 0;\n  background: var(--a);\n  color: var(--p);\n}\ni {\n  left: 66px;\n  transform-origin: 0 50%;\n  transform-style: preserve-3d;\n  transition: transform 0.6s cubic-bezier(0.4, 0, 0.2, 1);\n  background: none;\n}\ni b {\n  position: absolute;\n  inset: 0;\n  display: grid;\n  place-items: center;\n  backface-visibility: hidden;\n  border-radius: 0 12px 12px 0;\n  background: var(--i);\n  color: var(--p);\n}\ni b:last-child {\n  transform: rotateY(180deg);\n  border-radius: 12px 0 0 12px;\n}\n.on i {\n  transform: rotateY(-180deg);\n}","html":"<button role=\"switch\" aria-checked=\"false\" aria-label=\"Switch\"><b>OFF</b><i><b>OFF</b><b>ON</b></i><b>ON</b></button>"},js:el => {
  flip(q(el, 'button'));
}},
{...{"id":"plug-and-socket","cat":"switches","name":"Plug and Socket","ar":"قابس ومقبس","how":"tap","css":"button {\n  width: 170px;\n  height: 60px;\n  position: relative;\n}\ni {\n  position: absolute;\n  left: 0;\n  top: 14px;\n  width: 62px;\n  height: 32px;\n  border-radius: 8px 14px 14px 8px;\n  background: var(--i);\n  transition: 0.3s cubic-bezier(0.6, 0, 0.3, 1.4);\n}\ni::before {\n  content: \"\";\n  position: absolute;\n  right: -16px;\n  top: 7px;\n  width: 16px;\n  height: 18px;\n  border: solid var(--i);\n  border-width: 5px 0;\n}\ni::after {\n  content: \"\";\n  position: absolute;\n  right: 100%;\n  top: 13px;\n  width: 60px;\n  height: 6px;\n  background: var(--i);\n}\nb {\n  position: absolute;\n  right: 0;\n  top: 6px;\n  width: 70px;\n  height: 48px;\n  border-radius: 14px;\n  background: var(--p);\n  transition: 0.3s;\n}\nb::after {\n  content: \"\";\n  position: absolute;\n  right: 14px;\n  top: 18px;\n  width: 12px;\n  height: 12px;\n  border-radius: 50%;\n  background: var(--l);\n  transition: 0.2s 0.2s;\n}\n.on i {\n  left: 38px;\n}\n.on b::after {\n  background: var(--a);\n  box-shadow: 0 0 0 6px color-mix(in srgb, var(--a) 30%, transparent);\n}","html":"<button role=\"switch\" aria-checked=\"false\" aria-label=\"Power\"><i></i><b></b><s></s></button>"},js:el => {
  flip(q(el, 'button'));
}},
{...{"id":"raise-the-sail","cat":"switches","name":"Raise the Sail","ar":"ارفع الشراع","how":"tap","css":".s {\n  transform-origin: 0 100%;\n  transform: scale(1, 0.08);\n}\n.on .s {\n  transform: none;\n}\n.b {\n  animation: b 3s ease-in-out infinite alternate;\n  transform-origin: 160px 180px;\n}\n@keyframes b {\n  from {\n    transform: rotate(-3deg);\n  }\n  to {\n    transform: rotate(3deg);\n  }\n}\n.on .m {\n  transform: translateX(24px);\n}\n.m {\n  transition: 1.6s;\n}\n.w {\n  animation: w 1.6s linear infinite;\n}\n@keyframes w {\n  to {\n    transform: translateX(-40px);\n  }\n}","html":"<button class=\"scene\" role=\"switch\" aria-checked=\"false\" aria-label=\"Sail\">\n  <svg viewBox=\"0 0 320 220\">\n    <g class=\"m\">\n      <g class=\"b\">\n        <path stroke-width=\"6\" d=\"M150 158V34\" />\n        <path class=\"s mv fa\" d=\"M156 38q74 40 66 108h-66z\" />\n        <path class=\"s mv fb\" d=\"M144 58q-44 40-44 88h44z\" />\n        <path class=\"fi\" d=\"M80 156h160q-14 34-40 34h-80q-26 0-40-34z\" />\n      </g>\n    </g>\n    <path\n      class=\"w\"\n      stroke=\"#3d9fe0\"\n      stroke-width=\"6\"\n      d=\"M-20 194q10-12 20 0t20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0\"\n    />\n  </svg>\n</button>"},js:el => flip(q(el, 'button'))},
{...{"id":"rolling-ball","cat":"switches","name":"Rolling Ball","ar":"كرة متدحرجة","how":"tap","css":"button {\n  width: 112px;\n  height: 48px;\n  border-radius: 24px;\n  border: 4px solid var(--i);\n  position: relative;\n  background: var(--p);\n  transition: 0.4s;\n}\ni {\n  position: absolute;\n  left: 3px;\n  top: 3px;\n  width: 34px;\n  height: 34px;\n  border-radius: 50%;\n  background: conic-gradient(var(--a) 25%, var(--i) 0 50%, var(--a) 0 75%, var(--i) 0);\n  transition: 0.6s cubic-bezier(0.4, 0, 0.2, 1);\n}\n.on i {\n  left: 67px;\n  transform: rotate(360deg);\n}\n.on {\n  background: var(--b);\n}","html":"<button role=\"switch\" aria-checked=\"false\" aria-label=\"Switch\"><i></i></button>"},js:el => {
  flip(q(el, 'button'));
}},
{...{"id":"rope-knot","cat":"switches","name":"Rope Knot","ar":"عقدة حبل","how":"tap","css":"path {\n  stroke: var(--i);\n  d: path(\"M6 35C45 35 45 35 80 35S115 35 154 35\");\n  transition:\n    d 0.5s cubic-bezier(0.4, 0, 0.2, 1.3),\n    stroke 0.4s;\n}\n.on path {\n  stroke: var(--a);\n  d: path(\"M6 35C110 35 110 6 80 6S50 64 154 35\");\n}","html":"<button role=\"switch\" aria-checked=\"false\" aria-label=\"Knot\"><svg viewBox=\"0 0 160 70\" width=\"190\"><path stroke-width=\"8\"/></svg></button>"},js:el => {
  flip(q(el, 'button'));
}},
{...{"id":"safety-cover","cat":"switches","name":"Safety Cover","ar":"غطاء أمان","how":"tap","css":"div {\n  width: 96px;\n  height: 96px;\n  border-radius: 18px;\n  background: repeating-linear-gradient(45deg, #facc15 0 12px, #1b1b1b 0 24px);\n  position: relative;\n  perspective: 400px;\n  padding: 16px;\n}\n.s {\n  width: 64px;\n  height: 64px;\n  border-radius: 50%;\n  background: #dc2626;\n  box-shadow: inset 0 -6px 0 #0004;\n  transition: 0.1s;\n}\n.s.on {\n  background: #ff6b6b;\n  box-shadow: 0 0 30px #ef4444;\n}\n.s:active {\n  transform: scale(0.93);\n}\n.c {\n  position: absolute;\n  inset: 8px;\n  border-radius: 14px;\n  background: #fff6;\n  border: 3px solid #fffb;\n  transform-origin: 50% 0;\n  transition: transform 0.5s cubic-bezier(0.4, 0, 0.3, 1.2);\n}\n.c.on {\n  transform: rotateX(125deg);\n}","html":"<div><button class=\"s\" aria-pressed=\"false\" aria-label=\"Fire\"></button><button class=\"c\" aria-pressed=\"false\" aria-label=\"Cover\"></button></div>"},js:el => {
  flip(q(el, '.s'));
  flip(q(el, '.c'));
}},
{...{"id":"seesaw","cat":"switches","name":"Seesaw","ar":"أرجوحة","how":"tap","css":"button {\n  width: 150px;\n  height: 80px;\n  position: relative;\n}\ni {\n  position: absolute;\n  left: 0;\n  top: 44px;\n  width: 150px;\n  height: 8px;\n  border-radius: 4px;\n  background: var(--i);\n  transform: rotate(-14deg);\n  transition: transform 0.5s cubic-bezier(0.4, 0, 0.3, 1.6);\n}\nb {\n  position: absolute;\n  left: 112px;\n  top: 0;\n  width: 26px;\n  height: 26px;\n  border-radius: 50%;\n  background: var(--a);\n  transform: translate(-104px, 34px);\n  transition: transform 0.5s cubic-bezier(0.5, 0, 0.3, 1);\n}\ns {\n  position: absolute;\n  left: 61px;\n  top: 52px;\n  border: 14px solid transparent;\n  border-top: 0;\n  border-bottom: 24px solid var(--i);\n}\nbutton:not(.on) i {\n  transform: rotate(-14deg) scaleX(1);\n}\n.on i {\n  transform: rotate(14deg);\n}\n.on b {\n  transform: translate(0, 34px);\n}","html":"<button role=\"switch\" aria-checked=\"false\" aria-label=\"Switch\"><i></i><b></b><s></s></button>"},js:el => {
  flip(q(el, 'button'));
}},
{...{"id":"three-way-lever","cat":"switches","name":"Three Way Lever","ar":"ذراع ثلاثي","how":"tap","css":".fidget {\n  align-content: center;\n  gap: 12px;\n}\ndiv {\n  display: flex;\n  width: 156px;\n  height: 52px;\n  border-radius: 26px;\n  background: var(--p);\n  position: relative;\n  padding: 0 4px;\n}\nbutton {\n  flex: 1;\n  border-radius: 26px;\n  position: relative;\n}\nbutton::after {\n  content: \"\";\n  position: absolute;\n  inset: 22px 20px;\n  border-radius: 4px;\n  background: var(--l);\n}\nb {\n  position: absolute;\n  z-index: 1;\n  pointer-events: none;\n  top: 4px;\n  left: calc(4px + var(--x, 0) * 52px);\n  width: 44px;\n  height: 44px;\n  border-radius: 50%;\n  background: var(--a);\n  transition: left 0.4s cubic-bezier(0.5, 0, 0.2, 1.5);\n}","html":"<div><b></b><button aria-label=\"Low\"></button><button aria-label=\"Medium\"></button><button aria-label=\"High\"></button></div><p>Low</p>"},js:el => {
  pick(qa(el, 'button'), n => {
    q(el, 'div').style.setProperty('--x', n);
    q(el, 'p').textContent = ['Low', 'Medium', 'High'][n];
  });
}},
{...{"id":"toaster-switch","cat":"switches","name":"Toaster","ar":"محمصة","how":"tap","css":".t {\n  transform: translateY(-58px);\n}\n.on .t {\n  transform: none;\n  transition: 0.25s;\n}\n.k {\n  transform: translateY(-34px);\n}\n.on .k {\n  transform: none;\n  transition: 0.2s;\n}\n.s {\n  opacity: 0;\n  transition: 0.4s;\n}\n.on .s {\n  opacity: 1;\n}","html":"<button class=\"scene\" role=\"switch\" aria-checked=\"false\" aria-label=\"Toaster\">\n  <svg viewBox=\"0 0 320 220\">\n    <g class=\"t mv\">\n      <path\n        class=\"fb\"\n        d=\"M116 96q-14-24 10-26h26q22 2 10 26v60h-46zM172 96q-14-24 10-26h26q22 2 10 26v60h-46z\"\n      />\n    </g>\n    <rect class=\"fa\" x=\"84\" y=\"94\" width=\"156\" height=\"90\" rx=\"22\" />\n    <path class=\"fi\" d=\"M96 184h22v10H96zM206 184h22v10h-22z\" />\n    <path stroke=\"var(--p)\" stroke-width=\"5\" d=\"M222 116v46\" />\n    <rect class=\"k mv fp\" x=\"210\" y=\"146\" width=\"24\" height=\"12\" rx=\"6\" />\n    <g class=\"s\" stroke=\"var(--b)\" stroke-width=\"5\"><path d=\"M108 124h78M108 140h78M108 156h78\" /></g>\n  </svg>\n</button>"},js:el => flip(q(el, 'button'))},
{...{"id":"track-switch","cat":"switches","name":"Rail Switch","ar":"مفرق القطار","how":"tap","css":"path.t {\n  transition: 0.5s;\n}\n.c {\n  offset-path: path(\"M20 110H130C190 110 200 60 300 60\");\n  animation: go 2.6s linear infinite;\n  offset-rotate: auto;\n}\n.on .c {\n  offset-path: path(\"M20 110H130C190 110 200 165 300 165\");\n}\n@keyframes go {\n  from {\n    offset-distance: 0%;\n  }\n  to {\n    offset-distance: 100%;\n  }\n}\n.m {\n  stroke: var(--a);\n  opacity: 0.2;\n  transition: 0.3s;\n}\n.u {\n  opacity: 1;\n}\n.on .u {\n  opacity: 0.2;\n}\n.on .n {\n  opacity: 1;\n}","html":"<button class=\"scene\" role=\"switch\" aria-checked=\"false\" aria-label=\"Rail switch\">\n  <svg viewBox=\"0 0 320 220\">\n    <g stroke-width=\"10\">\n      <path class=\"m n\" d=\"M130 110C190 110 200 165 300 165\" />\n      <path class=\"m u\" d=\"M130 110C190 110 200 60 300 60\" />\n      <path stroke=\"var(--a)\" d=\"M10 110h120\" />\n    </g>\n    <circle class=\"fi\" cx=\"130\" cy=\"110\" r=\"9\" />\n    <g class=\"c\">\n      <rect class=\"fi\" x=\"-22\" y=\"-13\" width=\"44\" height=\"26\" rx=\"8\" />\n      <rect class=\"fb\" x=\"4\" y=\"-7\" width=\"12\" height=\"14\" rx=\"3\" />\n    </g>\n  </svg>\n</button>"},js:el => flip(q(el, 'button'))},
{...{"id":"traffic-light","cat":"switches","name":"Traffic Light","ar":"إشارة مرور","how":"tap","css":"div {\n  background: #20242c;\n  padding: 12px;\n  border-radius: 24px;\n  display: grid;\n  gap: 9px;\n}\nbutton {\n  width: 40px;\n  height: 40px;\n  border-radius: 50%;\n  background: color-mix(in srgb, var(--c) 22%, #20242c);\n  transition: 0.25s;\n}\n.on {\n  background: var(--c);\n  box-shadow: 0 0 22px var(--c);\n}","html":"<div><button aria-label=\"Red\" style=\"--c:#ef4444\"></button><button aria-label=\"Yellow\" style=\"--c:#facc15\"></button><button aria-label=\"Green\" style=\"--c:#22c55e\"></button></div>"},js:el => {
  pick(qa(el, 'button'), null, 2);
}},
{...{"id":"turtle-shell","cat":"switches","name":"Shy Turtle","ar":"سلحفاة خجولة","how":"tap","css":".h {\n  transform: translateX(-52px);\n}\n.on .h {\n  transform: none;\n}\n.l {\n  transform: translateY(-22px);\n}\n.on .l {\n  transform: none;\n}\n.on .b {\n  animation: b 1.2s infinite alternate ease-in-out;\n}\n@keyframes b {\n  to {\n    transform: translateY(-4px);\n  }\n}","html":"<button class=\"scene\" role=\"switch\" aria-checked=\"false\" aria-label=\"Turtle\">\n  <svg viewBox=\"0 0 320 220\">\n    <g class=\"h mv\">\n      <rect class=\"fb\" x=\"200\" y=\"112\" width=\"68\" height=\"34\" rx=\"17\" />\n      <circle class=\"fi\" cx=\"252\" cy=\"124\" r=\"4\" />\n      <path d=\"M256 136q-6 4-12 0\" />\n    </g>\n    <g class=\"l mv fb\">\n      <rect x=\"92\" y=\"146\" width=\"30\" height=\"36\" rx=\"13\" />\n      <rect x=\"180\" y=\"146\" width=\"30\" height=\"36\" rx=\"13\" />\n    </g>\n    <g class=\"b\">\n      <path class=\"fa\" d=\"M70 156a82 88 0 0 1 164 0q0 8-8 8H78q-8 0-8-8Z\" />\n      <path\n        stroke=\"var(--p)\"\n        stroke-width=\"4\"\n        d=\"m152 90 24 18-8 28h-32l-8-28zM152 90V70M176 108l24-14M168 136l12 27M136 136l-12 27M128 108l-24-14\"\n      />\n    </g>\n  </svg>\n</button>"},js:el => flip(q(el, 'button'))},
{...{"id":"umbrella-switch","cat":"switches","name":"Umbrella","ar":"مظلة","how":"tap","css":".u {\n  transform-origin: 50% 50%;\n  transform: scale(0.16, 1.15);\n}\n.on .u {\n  transform: none;\n}\n.r path {\n  stroke: #3d9fe0;\n  animation: r 0.7s linear infinite;\n  opacity: 0.9;\n}\n.r path:nth-child(2n) {\n  animation-delay: -0.35s;\n}\n@keyframes r {\n  from {\n    transform: translateY(-60px);\n  }\n  to {\n    transform: translateY(210px);\n  }\n}\n.r {\n  clip-path: inset(0);\n}\n.on .r {\n  clip-path: polygon(\n    0 0,\n    100% 0,\n    100% 45%,\n    84% 45%,\n    84% 100%,\n    100% 100%,\n    100% 100%,\n    0 100%,\n    16% 100%,\n    16% 45%,\n    0 45%\n  );\n}","html":"<button class=\"scene\" role=\"switch\" aria-checked=\"false\" aria-label=\"Umbrella\">\n  <svg viewBox=\"0 0 320 220\">\n    <g class=\"r\" stroke-width=\"3\">\n      <path d=\"M30 0v18\" />\n      <path d=\"M75 20v18\" />\n      <path d=\"M120 0v18\" />\n      <path d=\"M165 30v18\" />\n      <path d=\"M210 8v18\" />\n      <path d=\"M255 30v18\" />\n      <path d=\"M295 0v18\" />\n    </g>\n    <path d=\"M160 60v112a14 14 0 0 1-28 0\" stroke-width=\"6\" />\n    <g class=\"u mv\">\n      <path\n        class=\"fa\"\n        d=\"M70 120a90 80 0 0 1 180 0q-15-14-30 0-15-14-30 0-15-14-30 0-15-14-30 0-15-14-30 0-15-14-30 0Z\"\n      />\n      <path stroke=\"var(--p)\" d=\"M130 120q0-60 30-80 30 20 30 80\" />\n    </g>\n  </svg>\n</button>"},js:el => flip(q(el, 'button'))},
{...{"id":"zipper","cat":"switches","name":"Zipper","ar":"سحّاب","how":"drag","css":"div {\n  width: 200px;\n  height: 90px;\n  position: relative;\n  border-radius: 12px;\n  overflow: hidden;\n  background: var(--a);\n}\ni {\n  position: absolute;\n  left: 0;\n  right: 0;\n  height: 50%;\n  background: var(--i);\n  top: 0;\n  clip-path: polygon(0 0, 100% 0, 100% 100%, var(--x) 100%, 0 10%);\n}\n.r {\n  top: 50%;\n  clip-path: polygon(0 100%, 100% 100%, 100% 0, var(--x) 0, 0 90%);\n}\ni::after {\n  content: \"\";\n  position: absolute;\n  left: 0;\n  right: 0;\n  bottom: 0;\n  height: 6px;\n  background: repeating-linear-gradient(90deg, var(--p) 0 5px, transparent 0 10px);\n}\n.r::after {\n  top: 0;\n  transform: translateX(5px);\n}\nb {\n  position: absolute;\n  left: calc(var(--x) - 12px);\n  top: 33px;\n  width: 34px;\n  height: 24px;\n  border-radius: 7px;\n  background: var(--b);\n  box-shadow: inset 0 0 0 4px var(--p);\n}","html":"<div><i class=\"l\"></i><i class=\"r\"></i><b></b></div>"},js:el => {
  const d = q(el, 'div');
  slide(d, v => d.style.setProperty('--x', 14 + v * 164 + 'px'), 0.3, { label: 'Zipper' });
}},
{...{"id":"blur-focus-reader","cat":"text","name":"Blur Focus Reader","ar":"قراءة مركزة","how":"hover","css":"p {\n  width: 236px;\n  font-size: 22px;\n  font-weight: 700;\n  line-height: 1.55;\n}\nspan {\n  transition: 0.3s;\n  display: inline-block;\n}\np:hover span {\n  opacity: 0.25;\n  filter: blur(2.5px);\n}\np:hover span:hover {\n  opacity: 1;\n  filter: none;\n  color: var(--a);\n  scale: 1.12;\n}\np:hover span:hover + span {\n  opacity: 0.7;\n  filter: blur(0.6px);\n}","html":"<p><span>Follow</span> <span>one</span> <span>word</span> <span>at</span> <span>a</span> <span>time</span> <span>and</span> <span>let</span> <span>everything</span> <span>else</span> <span>fade</span> <span>away</span></p>"},js:null},
{...{"id":"circular-text","cat":"text","name":"Circular Text","ar":"نص دائري","how":"watch","css":"p {\n  width: 150px;\n  height: 150px;\n  position: relative;\n  animation: r 9s linear infinite;\n  font-weight: 700;\n  font-size: 17px;\n  grid-area: 1/1;\n}\ni {\n  position: absolute;\n  left: 65px;\n  top: 0;\n  width: 20px;\n  height: 150px;\n  text-align: center;\n  rotate: calc(var(--n) * 18.95deg);\n}\nb {\n  grid-area: 1/1;\n  color: var(--a);\n}\nsvg {\n  fill: currentColor;\n}\n@keyframes r {\n  to {\n    transform: rotate(360deg);\n  }\n}","html":"<p><i style=\"--n:0\">k</i><i style=\"--n:1\">e</i><i style=\"--n:2\">e</i><i style=\"--n:3\">p</i><i style=\"--n:4\">&nbsp;</i><i style=\"--n:5\">o</i><i style=\"--n:6\">n</i><i style=\"--n:7\">&nbsp;</i><i style=\"--n:8\">f</i><i style=\"--n:9\">i</i><i style=\"--n:10\">d</i><i style=\"--n:11\">g</i><i style=\"--n:12\">e</i><i style=\"--n:13\">t</i><i style=\"--n:14\">i</i><i style=\"--n:15\">n</i><i style=\"--n:16\">g</i><i style=\"--n:17\">&nbsp;</i><i style=\"--n:18\">•</i><i style=\"--n:19\">&nbsp;</i></p><b><svg viewBox=\"0 0 24 24\" width=\"34\" height=\"34\" aria-hidden=\"true\"><path d=\"m12 3 2.7 5.8 6.3.8-4.6 4.4 1.2 6.300L12 17.2 6.4 20.3 7.6 14 3 9.600l6.3-.8Z\"/></svg></b>"},js:null},
{...{"id":"elastic-tracking","cat":"text","name":"Elastic Tracking","ar":"تباعد مرن","how":"drag","css":"p {\n  display: flex;\n  font-size: 36px;\n  font-weight: 700;\n  padding: 40px 20px;\n  cursor: ew-resize;\n}\ni {\n  margin: 0 calc(var(--s, 0) * 1px);\n  transform: scaleX(calc(1 + var(--s, 0) * 0.022));\n}","html":"<p><i style=\"--n:0\">s</i><i style=\"--n:1\">t</i><i style=\"--n:2\">r</i><i style=\"--n:3\">e</i><i style=\"--n:4\">t</i><i style=\"--n:5\">c</i><i style=\"--n:6\">h</i></p>"},js:el => {
  const p = q(el, 'p'),
    S = spring(v => p.style.setProperty('--s', v), { d: 8 });
  drag(
    p,
    e => S.set(clamp(Math.abs(e.dx) / 8, 0, 13)),
    () => S.to(0),
  );
}},
{...{"id":"falling-letters","cat":"text","name":"Falling Letters","ar":"حروف متساقطة","how":"tap","css":"button {\n  display: flex;\n  font-size: 46px;\n  font-weight: 700;\n  margin-top: -60px;\n}\ni {\n  color: var(--a);\n}","html":"<button><i style=\"--n:0\">G</i><i style=\"--n:1\">r</i><i style=\"--n:2\">a</i><i style=\"--n:3\">v</i><i style=\"--n:4\">i</i><i style=\"--n:5\">t</i><i style=\"--n:6\">y</i></button>"},js:el => {
  const l = qa(el, 'i');
  let on = 0;
  q(el, 'button').onclick = () => {
    on = !on;
    l.forEach((x, i) => {
      x.style.transition = on
        ? `transform ${rnd(0.5, 0.9)}s cubic-bezier(.5,0,.9,.6) ${rnd(0, 0.25)}s`
        : `transform .6s cubic-bezier(.3,0,.2,1.3) ${i * 0.04}s`;
      x.style.transform = on
        ? `translate(${rnd(-10, 10)}px,${el.clientHeight / 2 + 6}px) rotate(${rnd(-80, 80)}deg)`
        : '';
    });
  };
}},
{...{"id":"gradient-sweep","cat":"text","name":"Gradient Sweep","ar":"تدرج متحرك","how":"watch","css":"p {\n  font-size: 56px;\n  font-weight: 700;\n  background: linear-gradient(100deg, var(--i) 40%, var(--a) 48% 52%, var(--i) 60%) 0/250% 100%;\n  -webkit-background-clip: text;\n  background-clip: text;\n  color: transparent;\n  animation: g 2.6s infinite linear;\n}\n@keyframes g {\n  from {\n    background-position: 110% 0;\n  }\n  to {\n    background-position: -40% 0;\n  }\n}","html":"<p>Shimmer</p>"},js:null},
{...{"id":"highlighter","cat":"text","name":"Highlighter","ar":"قلم التمييز","how":"tap","css":"p {\n  font-size: 23px;\n  font-weight: 600;\n  width: 230px;\n  line-height: 1.6;\n}\nmark {\n  color: inherit;\n  background: linear-gradient(var(--b) 0 0) 0 70%/0 68% no-repeat;\n  cursor: pointer;\n  transition: background-size 0.5s cubic-bezier(0.4, 0, 0.2, 1);\n  border-radius: 4px;\n  border-bottom: 3px solid var(--b);\n}\n.on {\n  background-size: 100% 68%;\n}","html":"<p>Read <mark>the good part</mark> twice, and <mark>skip the rest</mark>.</p>"},js:el => {
  qa(el, 'mark').forEach((m, i) => {
    m.tabIndex = 0;
    m.setAttribute('role', 'button');
    m.onclick = () => m.classList.toggle('on');
    m.onkeydown = e => e.key === 'Enter' && m.click();
    if (!i) m.classList.add('on');
  });
}},
{...{"id":"ink-bleed-text","cat":"text","name":"Ink Bleed Text","ar":"نص حبري","how":"hover","css":"p {\n  font-size: 58px;\n  font-weight: 700;\n  filter: url(#ib);\n  padding: 20px;\n  color: var(--a);\n}","html":"<svg width=\"0\" height=\"0\" style=\"position:absolute\"><filter id=\"ib\"><feTurbulence baseFrequency=\".035\" numOctaves=\"2\"/><feDisplacementMap in=\"SourceGraphic\" scale=\"0\"/></filter></svg><p tabindex=\"0\">Wobbly</p>"},js:el => {
  const m = q(el, 'feDisplacementMap'),
    t = q(el, 'feTurbulence'),
    S = spring(v => m.setAttribute('scale', v), { k: 50, d: 6 }),
    p = q(el, 'p');
  p.onpointerenter = p.onfocus = () => {
    t.setAttribute('seed', (Math.random() * 99) | 0);
    S.to(4, 380);
  };
}},
{...{"id":"karaoke-line","cat":"text","name":"Karaoke Line","ar":"سطر الكاريوكي","how":"watch","css":"p {\n  font-size: 26px;\n  font-weight: 700;\n  position: relative;\n  opacity: 1;\n  color: var(--l);\n}\np::after {\n  content: attr(data-t);\n  position: absolute;\n  inset: 0;\n  color: var(--a);\n  white-space: nowrap;\n  overflow: hidden;\n  animation: k 3.6s infinite steps(18);\n}\ni {\n  position: absolute;\n  width: 18px;\n  height: 18px;\n  border-radius: 50%;\n  background: var(--i);\n  left: 50%;\n  top: 50%;\n  margin: -52px 0 0 -128px;\n  animation:\n    x 3.6s infinite linear,\n    y 0.45s infinite alternate cubic-bezier(0.2, 0.6, 0.4, 1);\n}\n@keyframes k {\n  0% {\n    width: 0;\n  }\n  85%,\n  100% {\n    width: 100%;\n  }\n}\n@keyframes x {\n  85%,\n  100% {\n    translate: 236px;\n  }\n}\n@keyframes y {\n  to {\n    transform: translateY(-22px);\n  }\n}","html":"<p data-t=\"Sing along with me\">Sing along with me</p><i></i>"},js:null},
{...{"id":"marquee-pair","cat":"text","name":"Marquee Pair","ar":"شريط متحرك","how":"watch","css":"div {\n  width: 130%;\n  rotate: -7deg;\n  display: grid;\n  gap: 9px;\n}\np {\n  display: flex;\n  width: max-content;\n  gap: 16px;\n  background: var(--a);\n  color: var(--p);\n  padding: 11px 0;\n  font-size: 24px;\n  font-weight: 700;\n  animation: m 9s linear infinite;\n  white-space: nowrap;\n}\np + p {\n  background: var(--i);\n  animation-direction: reverse;\n}\ns {\n  text-decoration: none;\n}\n@keyframes m {\n  to {\n    transform: translateX(-50%);\n  }\n}","html":"<div><p><b>Fresh drop</b><s>✦</s><b>Fresh drop</b><s>✦</s><b>Fresh drop</b><s>✦</s><b>Fresh drop</b><s>✦</s><b>Fresh drop</b><s>✦</s><b>Fresh drop</b><s>✦</s><b>Fresh drop</b><s>✦</s><b>Fresh drop</b><s>✦</s></p><p><b>Limited run</b><s>✦</s><b>Limited run</b><s>✦</s><b>Limited run</b><s>✦</s><b>Limited run</b><s>✦</s><b>Limited run</b><s>✦</s><b>Limited run</b><s>✦</s><b>Limited run</b><s>✦</s><b>Limited run</b><s>✦</s></p></div>"},js:null},
{...{"id":"matrix-column","cat":"text","name":"Matrix Column","ar":"أعمدة رقمية","how":"watch","css":".fidget {\n  background: #07130c;\n}\nb {\n  position: relative;\n  font-size: 32px;\n  color: #eafff2;\n  background: #07130c;\n  padding: 5px 14px;\n  font-family: ui-monospace, Menlo, monospace;\n}","html":"<canvas></canvas><b>WAKE UP</b>"},js:el => {
  const x = pen(q(el, 'canvas')),
    n = Math.ceil(x.w / 15),
    y = Array.from({ length: n }, () => rnd(-20, 14));
  let a = 0;
  x.font = '600 14px ui-monospace,monospace';
  x.fillStyle = '#07130c';
  x.fillRect(0, 0, x.w, x.h);
  loop(el, dt => {
    a += dt;
    if (a < 0.06) return;
    a = 0;
    x.fillStyle = '#07130c30';
    x.fillRect(0, 0, x.w, x.h);
    y.forEach((v, i) => {
      x.fillStyle = '#3df07f';
      x.fillText(String.fromCharCode(0x30a0 + rnd(0, 90)), i * 15, v * 16);
      y[i] = v * 16 > x.h && Math.random() > 0.93 ? 0 : v + 1;
    });
  });
}},
{...{"id":"morphing-words","cat":"text","name":"Morphing Words","ar":"كلمات متحولة","how":"watch","css":"p {\n  filter: url(#mw);\n  display: grid;\n  place-items: center;\n  font-size: 58px;\n  font-weight: 700;\n  width: 100%;\n  height: 100px;\n  color: var(--a);\n}\nb {\n  grid-area: 1/1;\n  animation: m 6s infinite both;\n}\nb:nth-child(2) {\n  animation-delay: 2s;\n}\nb:nth-child(3) {\n  animation-delay: 4s;\n}\n@keyframes m {\n  0% {\n    opacity: 0;\n    filter: blur(14px);\n  }\n  8%,\n  28% {\n    opacity: 1;\n    filter: blur(0);\n  }\n  38%,\n  100% {\n    opacity: 0;\n    filter: blur(14px);\n  }\n}","html":"<svg width=\"0\" height=\"0\" style=\"position:absolute\"><filter id=\"mw\" color-interpolation-filters=\"sRGB\"><feGaussianBlur stdDeviation=\"2.5\"/><feColorMatrix values=\"1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 22 -8\"/></filter></svg><p><b>Water</b><b>Stone</b><b>Cloud</b></p>"},js:null},
{...{"id":"neon-outline-fill","cat":"text","name":"Neon Outline Fill","ar":"ملء الحدود","how":"hover","css":"p {\n  font-size: 72px;\n  font-family: \"Arial Black\", Impact, sans-serif;\n  font-weight: 700;\n  position: relative;\n  color: transparent;\n  -webkit-text-stroke: 3px var(--i);\n  line-height: 1;\n}\np::after {\n  content: attr(data-t);\n  position: absolute;\n  inset: 0;\n  color: var(--a);\n  -webkit-text-stroke: 3px var(--a);\n  clip-path: inset(var(--h, 72%) -4px -4px);\n  transition: clip-path 0.7s cubic-bezier(0.4, 0, 0.2, 1);\n}\np:is(:hover, :focus) {\n  --h: -4px;\n}","html":"<p tabindex=\"0\" data-t=\"FILL\">FILL</p>"},js:null},
{...{"id":"peekaboo-words","cat":"text","name":"Peekaboo Words","ar":"كلمات خجولة","how":"hover","css":"p {\n  width: 240px;\n  font-size: 23px;\n  font-weight: 700;\n  line-height: 1.7;\n  text-align: center;\n}\nspan {\n  display: inline-block;\n  transition: 0.5s cubic-bezier(0.4, 0, 0.2, 1.3);\n}\nspan:hover {\n  transform: translateY(-9px) rotate(14deg) scale(0.3);\n  opacity: 0.35;\n  transition-duration: 0.15s;\n}","html":"<p><span>Some</span> <span>words</span> <span>are</span> <span>shy</span> <span>when</span> <span>you</span> <span>get</span> <span>near</span> <span>them</span></p>"},js:null},
{...{"id":"ransom-note","cat":"text","name":"Ransom Note","ar":"حروف مقصوصة","how":"tap","css":"button {\n  display: flex;\n  gap: 3px;\n}\nb {\n  min-width: 36px;\n  height: 52px;\n  display: grid;\n  place-items: center;\n  padding: 0 5px;\n  transition: transform 0.35s cubic-bezier(0.4, 0, 0.2, 1.6);\n}","html":"<button><b style=\"--n:0\">R</b><b style=\"--n:1\">A</b><b style=\"--n:2\">N</b><b style=\"--n:3\">D</b><b style=\"--n:4\">O</b><b style=\"--n:5\">M</b></button>"},js:el => {
  const b = qa(el, 'b'),
    F = ['Georgia,serif', 'Impact,sans-serif', 'monospace', 'inherit'],
    C = [
      ['a', 'p'],
      ['i', 'p'],
      ['p', 'i'],
      ['b', 'i'],
    ],
    go = () =>
      b.forEach(x => {
        const c = C[rnd(0, 4) | 0];
        Object.assign(x.style, {
          background: `var(--${c[0]})`,
          color: `var(--${c[1]})`,
          fontFamily: F[rnd(0, 4) | 0],
          fontSize: rnd(28, 40) + 'px',
          transform: `rotate(${rnd(-11, 11)}deg) translateY(${rnd(-6, 6)}px)`,
        });
      });
  q(el, 'button').onclick = go;
  go();
}},
{...{"id":"scramble-decode","cat":"text","name":"Scramble Decode","ar":"فك التشفير","how":"hover","css":"button {\n  font-size: 32px;\n  font-weight: 700;\n  font-family: ui-monospace, Menlo, Consolas, monospace;\n  padding: 12px;\n}","html":"<button>Top secret</button>"},js:el => {
  const b = q(el, 'button'),
    W = b.textContent,
    C = '#%&@$?!<>/=+*';
  let id;
  const go = () => {
    let f = 0;
    clearInterval(id);
    if (calm()) return;
    id = setInterval(() => {
      f += 0.5;
      b.textContent = [...W]
        .map((c, i) => (c === ' ' || i < f - 4 ? c : C[(Math.random() * C.length) | 0]))
        .join('');
      if (f > W.length + 4) {
        b.textContent = W;
        clearInterval(id);
      }
    }, 40);
  };
  b.onpointerenter = b.onclick = b.onfocus = go;
}},
{...{"id":"shadow-stack","cat":"text","name":"Shadow Stack","ar":"ظلال متراكمة","how":"hover","css":"p {\n  font-size: 88px;\n  font-weight: 700;\n  color: var(--p);\n  line-height: 1;\n  padding: 10px 20px;\n  -webkit-text-stroke: 2px var(--i);\n}","html":"<p>POP</p>"},js:el => {
  const p = q(el, 'p'),
    f = (x, y) =>
      (p.style.textShadow = Array.from(
        { length: 12 },
        (_, i) => `${(x * (i + 1)) / 12}px ${(y * (i + 1)) / 12}px 0 var(--${i > 9 ? 'i' : 'a'})`,
      ).join());
  hover(el, e => f((0.5 - e.fx) * 40, (0.5 - e.fy) * 40));
  f(12, 12);
}},
{...{"id":"split-flap-board","cat":"text","name":"Split Flap Board","ar":"لوحة المطار","how":"tap","css":"button {\n  display: flex;\n  gap: 4px;\n  background: #16181d;\n  padding: 12px;\n  border-radius: 12px;\n}\nb {\n  width: 32px;\n  height: 50px;\n  border-radius: 5px;\n  background: linear-gradient(#2c3038 48%, #0c0d10 48% 52%, #23262d 52%);\n  color: #ffd84d;\n  display: grid;\n  place-items: center;\n  font-size: 29px;\n  font-weight: 600;\n}\n.f {\n  animation: f 0.09s linear;\n}\n@keyframes f {\n  50% {\n    transform: scaleY(0.1);\n  }\n}","html":"<button aria-label=\"Next city\"><b style=\"--n:0\"></b><b style=\"--n:1\"></b><b style=\"--n:2\"></b><b style=\"--n:3\"></b><b style=\"--n:4\"></b><b style=\"--n:5\"></b></button>"},js:el => {
  const W = ['RIYADH', 'DAMMAM', 'LISBON', 'TOKYO ', 'BERLIN'],
    A = ' ABCDEFGHIJKLMNOPQRSTUVWXYZ',
    b = qa(el, 'b');
  let k = 0,
    cur = [...W[0]],
    id;
  const show = () => b.forEach((x, i) => (x.textContent = cur[i]));
  show();
  q(el, 'button').onclick = () => {
    k = (k + 1) % W.length;
    clearInterval(id);
    if (calm()) {
      cur = [...W[k]];
      return show();
    }
    id = setInterval(() => {
      let go = 0;
      b.forEach((x, i) => {
        if (cur[i] === W[k][i]) return;
        go = 1;
        cur[i] = A[(A.indexOf(cur[i]) + 1) % 27];
        x.textContent = cur[i];
        x.classList.remove('f');
        x.offsetWidth;
        x.classList.add('f');
      });
      if (!go) clearInterval(id);
    }, 55);
  };
}},
{...{"id":"split-slice","cat":"text","name":"Split Slice","ar":"شريحة مقسومة","how":"hover","css":"p {\n  font-size: 58px;\n  font-weight: 700;\n  position: relative;\n  color: transparent;\n  cursor: default;\n}\np::before,\np::after {\n  content: attr(data-t);\n  position: absolute;\n  inset: 0;\n  color: var(--i);\n  transition: 0.4s cubic-bezier(0.4, 0, 0.2, 1.3);\n}\np::before {\n  clip-path: polygon(0 0, 100% 0, 100% 40%, 0 62%);\n}\np::after {\n  clip-path: polygon(0 62%, 100% 40%, 100% 100%, 0 100%);\n}\np:is(:hover, :focus)::before {\n  transform: translate(9px, -7px);\n  color: var(--a);\n}\np:is(:hover, :focus)::after {\n  transform: translate(-9px, 7px);\n}","html":"<p tabindex=\"0\" data-t=\"SLICE\">SLICE</p>"},js:null},
{...{"id":"strike-and-replace","cat":"text","name":"Strike and Replace","ar":"شطب واستبدال","how":"tap","css":"button {\n  font-size: 54px;\n  font-weight: 700;\n  display: flex;\n  gap: 18px;\n  align-items: center;\n  position: relative;\n}\nb {\n  position: relative;\n  transition: 0.35s 0.2s;\n}\nb::after {\n  content: \"\";\n  position: absolute;\n  left: -8%;\n  top: 52%;\n  width: 116%;\n  height: 7px;\n  border-radius: 4px;\n  background: var(--a);\n  rotate: -9deg;\n  transform: scaleX(0);\n  transform-origin: 0 0;\n  transition: transform 0.3s;\n}\ni {\n  color: var(--a);\n  transform: scale(0) rotate(-20deg);\n  transition: 0.4s 0.3s cubic-bezier(0.4, 0, 0.2, 1.7);\n  margin-left: -18px;\n  width: 0;\n}\n.on b {\n  opacity: 0.5;\n  scale: 0.7;\n}\n.on b::after {\n  transform: none;\n}\n.on i {\n  transform: none;\n  margin: 0;\n  width: 66px;\n}","html":"<button><b>39</b><i>24</i></button>"},js:el => {
  const b = q(el, 'button');
  flip(b);
  b.setAttribute('aria-label', 'Show the sale price');
}},
{...{"id":"text-on-a-path","cat":"text","name":"Text on a Path","ar":"نص على مسار","how":"watch","css":"text {\n  fill: var(--i);\n  stroke: none;\n  font-size: 23px;\n  font-weight: 700;\n}\npath {\n  stroke: var(--a);\n  stroke-width: 6;\n}","html":"<svg viewBox=\"0 0 280 150\" width=\"280\"><path id=\"tp\"/><text><textPath href=\"#tp\">riding along the wave, over and over again</textPath></text></svg>"},js:el => {
  const p = q(el, 'path'),
    t = q(el, 'textPath');
  loop(el, (dt, n) => {
    let d = 'M-20 85';
    for (let x = -10; x <= 420; x += 10) d += `L${x} ${(85 + Math.sin(x / 38 + n * 2) * 24).toFixed(1)}`;
    p.setAttribute('d', d);
    t.setAttribute('startOffset', 20 - ((n * 26) % 120));
  });
}},
{...{"id":"typewriter","cat":"text","name":"Typewriter","ar":"آلة كاتبة","how":"watch","css":"p {\n  font-size: 25px;\n  font-weight: 700;\n  display: flex;\n  align-items: center;\n  height: 40px;\n}\ni {\n  width: 5px;\n  height: 30px;\n  background: var(--a);\n  margin-left: 4px;\n  animation: b 0.9s steps(1) infinite;\n}\n@keyframes b {\n  50% {\n    opacity: 0;\n  }\n}","html":"<p><span></span><i></i></p>"},js:el => {
  const W = ['Ship it on Friday', 'Make it playful', 'Keep it simple'],
    s = q(el, 'span');
  let w = 0,
    n = 0,
    d = 1,
    a = 0;
  loop(el, dt => {
    a += dt;
    if (a < (d > 0 ? (n ? 0.08 : 0.3) : 0.035)) return;
    a = 0;
    n += d;
    s.textContent = W[w].slice(0, n);
    if (n === W[w].length) {
      d = -1;
      a = -1.4;
    }
    if (n <= 0 && d < 0) {
      d = 1;
      w = (w + 1) % 3;
    }
  });
}},
{...{"id":"vowel-bounce","cat":"text","name":"Vowel Bounce","ar":"حروف العلة","how":"tap","css":"button {\n  display: flex;\n  font-size: 54px;\n  font-weight: 700;\n}\ni {\n  animation: b 0.7s calc(var(--n) * 55ms) both;\n}\ni:nth-child(odd) {\n  color: var(--a);\n}\n@keyframes b {\n  0% {\n    transform: scale(0);\n  }\n  45% {\n    transform: scale(1.35, 0.7);\n  }\n  65% {\n    transform: scale(0.85, 1.2) translateY(-8px);\n  }\n  100% {\n    transform: none;\n  }\n}","html":"<button><i style=\"--n:0\">B</i><i style=\"--n:1\">u</i><i style=\"--n:2\">b</i><i style=\"--n:3\">b</i><i style=\"--n:4\">l</i><i style=\"--n:5\">y</i></button>"},js:el => {
  const b = q(el, 'button');
  b.onclick = () => {
    const h = b.innerHTML;
    b.innerHTML = h;
  };
}},
{...{"id":"weight-ripple","cat":"text","name":"Weight Ripple","ar":"تموج السماكة","how":"hover","css":"p {\n  display: flex;\n  font-size: 48px;\n  padding: 30px 10px;\n  font-weight: 200;\n}\ni {\n  font-weight: var(--w, 200);\n  color: color-mix(in srgb, var(--a) var(--k, 0%), var(--i));\n  transition: 0.12s;\n}","html":"<p><i style=\"--n:0\">V</i><i style=\"--n:1\">a</i><i style=\"--n:2\">r</i><i style=\"--n:3\">i</i><i style=\"--n:4\">a</i><i style=\"--n:5\">b</i><i style=\"--n:6\">l</i><i style=\"--n:7\">e</i></p>"},js:el => {
  const p = q(el, 'p'),
    l = qa(el, 'i'),
    f = x =>
      l.forEach(i => {
        const d = i.offsetLeft - p.offsetLeft + i.offsetWidth / 2 - x,
          g = Math.exp((-d * d) / 1600);
        i.style.setProperty('--w', 200 + 500 * g);
        i.style.setProperty('--k', g * 100 + '%');
      });
  hover(
    p,
    e => f(e.x),
    () => f(-200),
  );
  f(60);
}},
{...{"id":"word-rotator","cat":"text","name":"Word Rotator","ar":"كلمات متبدلة","how":"watch","css":"p {\n  font-size: 25px;\n  font-weight: 700;\n  display: flex;\n  gap: 9px;\n}\nspan {\n  height: 34px;\n  overflow: hidden;\n  color: var(--a);\n}\ni {\n  height: 34px;\n  animation: r 6s infinite cubic-bezier(0.6, 0, 0.2, 1);\n}\n@keyframes r {\n  0%,\n  25% {\n    transform: none;\n  }\n  33%,\n  58% {\n    transform: translateY(-100%);\n  }\n  66%,\n  91% {\n    transform: translateY(-200%);\n  }\n  100% {\n    transform: translateY(-300%);\n  }\n}","html":"<p>Built for <span><i>people</i><i>fingers</i><i>fun</i><i>people</i></span></p>"},js:null}
];
