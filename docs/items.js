// Built by build.mjs from src/. Do not edit.
// Little Touches kit: the few helpers the items share. A copied item carries only the ones it uses.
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

const KIT = {"q":"const q = (el, s) => el.querySelector(s);","qa":"const qa = (el, s) => [...el.querySelectorAll(s)];","clamp":"const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));","rnd":"const rnd = (a, b) => a + Math.random() * (b - a);","calm":"const calm = () => globalThis.fidgetStill ?? matchMedia('(prefers-reduced-motion: reduce)').matches;","tint":"const tint = (el, name) =>\n  getComputedStyle(el)\n    .getPropertyValue('--' + name)\n    .trim();","flip":"const flip = (btn, fn) =>\n  btn.addEventListener('click', () => {\n    const on = btn.classList.toggle('on');\n    btn.setAttribute(btn.getAttribute('role') === 'switch' ? 'aria-checked' : 'aria-pressed', on);\n    fn?.(on);\n  });","pick":"const pick = (btns, fn, start = 0) => {\n  const go = n => {\n    btns.forEach((b, i) => {\n      b.classList.toggle('on', i === n);\n      b.setAttribute('aria-pressed', i === n);\n    });\n    fn?.(n, btns[n]);\n  };\n  btns.forEach((b, i) => b.addEventListener('click', () => go(i)));\n  go(start);\n};","loop":"const loop = (el, fn, live) => {\n  if (calm() && !live) {\n    for (let i = 0; i < 90; i++) fn(1 / 60, i / 60);\n    return;\n  }\n  let id = 0,\n    last = 0,\n    t = 0;\n  const tick = now => {\n    const dt = Math.min(0.04, (now - (last || now)) / 1000) * (el.rate ?? 1);\n    last = now;\n    t += dt;\n    fn(dt, t);\n    id = el.isConnected ? requestAnimationFrame(tick) : 0;\n  };\n  new IntersectionObserver(es => {\n    const on = es.at(-1).isIntersecting;\n    if (on && !id) {\n      last = 0;\n      id = requestAnimationFrame(tick);\n    }\n    if (!on) {\n      cancelAnimationFrame(id);\n      id = 0;\n    }\n  }).observe(el);\n};","spring":"const spring = (fn, { k = 220, d = 14, from = 0 } = {}) => {\n  let v = from,\n    s = 0,\n    goal = from,\n    id = 0,\n    last = 0;\n  const tick = now => {\n    const dt = Math.min(0.032, (now - (last || now - 16)) / 1000);\n    last = now;\n    for (let i = 0; i < 4; i++) {\n      s += (((goal - v) * k - s * d) * dt) / 4;\n      v += (s * dt) / 4;\n    }\n    if (Math.abs(goal - v) < 0.001 && Math.abs(s) < 0.01) {\n      v = goal;\n      s = 0;\n      id = last = 0;\n      fn(v, 0);\n      return;\n    }\n    fn(v, s);\n    id = requestAnimationFrame(tick);\n  };\n  fn(v, 0);\n  return {\n    to(g, kick = 0) {\n      goal = g;\n      s += kick;\n      if (calm()) return this.set(g);\n      if (!id) id = requestAnimationFrame(tick);\n    },\n    set(g) {\n      cancelAnimationFrame(id);\n      id = last = 0;\n      v = goal = g;\n      s = 0;\n      fn(v, 0);\n    },\n    get v() {\n      return v;\n    },\n  };\n};","at":"const at = (node, e) => {\n  const r = node.getBoundingClientRect(),\n    z = r.width / (node.offsetWidth || node.clientWidth || r.width) || 1;\n  return {\n    x: (e.clientX - r.left) / z,\n    y: (e.clientY - r.top) / z,\n    fx: clamp((e.clientX - r.left) / r.width),\n    fy: clamp((e.clientY - r.top) / r.height),\n    z,\n  };\n};","drag":"const drag = (node, move, end, start) => {\n  let a = null,\n    l;\n  node.style.touchAction = 'none';\n  node.addEventListener('pointerdown', e => {\n    a = l = at(node, e);\n    a.cx = l.cx = e.clientX;\n    a.cy = l.cy = e.clientY;\n    node.setPointerCapture(e.pointerId);\n    start?.(a, e);\n  });\n  node.addEventListener('pointermove', e => {\n    if (!a) return;\n    const p = at(node, e);\n    p.cx = e.clientX;\n    p.cy = e.clientY;\n    p.dx = (p.cx - a.cx) / p.z;\n    p.dy = (p.cy - a.cy) / p.z;\n    p.mx = (p.cx - l.cx) / p.z;\n    p.my = (p.cy - l.cy) / p.z;\n    l = p;\n    move(p, e);\n  });\n  for (const n of ['pointerup', 'pointercancel'])\n    node.addEventListener(n, e => {\n      if (a) {\n        a = null;\n        end?.(l, e);\n      }\n    });\n};","hover":"const hover = (node, fn, out) => {\n  node.addEventListener('pointermove', e => fn(at(node, e), e));\n  node.addEventListener('pointerleave', () => out?.());\n};","slide":"const slide = (node, fn, v = 0.4, { axis = 'x', label = 'Value', get } = {}) => {\n  const set = n => {\n    v = clamp(n);\n    node.setAttribute('aria-valuenow', Math.round(v * 100));\n    fn(v);\n  };\n  const read = p => set(get ? get(p, v) : axis === 'x' ? p.fx : 1 - p.fy);\n  Object.entries({\n    role: 'slider',\n    tabindex: 0,\n    'aria-label': label,\n    'aria-valuemin': 0,\n    'aria-valuemax': 100,\n    'aria-orientation': axis === 'x' ? 'horizontal' : 'vertical',\n  }).forEach(a => node.setAttribute(...a));\n  drag(node, read, null, read);\n  node.addEventListener('keydown', e => {\n    const s = { ArrowRight: 0.05, ArrowUp: 0.05, ArrowLeft: -0.05, ArrowDown: -0.05, Home: -1, End: 1 }[\n      e.key\n    ];\n    if (s) {\n      e.preventDefault();\n      set(v + s);\n    }\n  });\n  set(v);\n};","pen":"const pen = c => {\n  const x = c.getContext('2d'),\n    z = Math.max(2, devicePixelRatio);\n  x.w = c.clientWidth || 320;\n  x.h = c.clientHeight || 220;\n  c.width = x.w * z;\n  c.height = x.h * z;\n  x.scale(z, z);\n  x.lineCap = x.lineJoin = 'round';\n  return x;\n};","burst":"const burst = (\n  el,\n  x,\n  y,\n  { n = 14, colors = ['var(--a)', 'var(--b)', 'var(--i)'], far = 60, size = 7, round = '50%' } = {},\n) => {\n  if (calm()) return;\n  for (let i = 0; i < n; i++) {\n    const p = document.createElement('i'),\n      a = (i / n) * 6.283 + rnd(-0.2, 0.2),\n      r = far * rnd(0.5, 1);\n    p.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:${size}px;height:${size}px;margin:${-size / 2}px;border-radius:${round};background:${colors[i % colors.length]};pointer-events:none;z-index:9`;\n    el.append(p);\n    p.animate(\n      [\n        { transform: 'none' },\n        {\n          transform: `translate(${Math.cos(a) * r}px,${Math.sin(a) * r}px) rotate(${rnd(-300, 300)}deg) scale(0)`,\n        },\n      ],\n      { duration: rnd(500, 900), easing: 'cubic-bezier(.1,.8,.3,1)' },\n    ).onfinish = () => p.remove();\n  }\n};"};
const BASE = ".fidget {\n  position: relative;\n  width: 100%;\n  height: 100%;\n  display: grid;\n  grid-template-columns: minmax(0, 1fr);\n  place-items: center;\n  overflow: hidden;\n  color: var(--i);\n  font:\n    500 15px/1.3 \"Readex Pro Variable\",\n    \"Readex Pro\",\n    system-ui,\n    sans-serif;\n  user-select: none;\n  -webkit-user-select: none;\n}\n:where(.fidget) *,\n:where(.fidget) ::before,\n:where(.fidget) ::after {\n  box-sizing: border-box;\n}\n:where(.fidget) :where(button) {\n  font: inherit;\n  color: inherit;\n  background: none;\n  border: 0;\n  padding: 0;\n  cursor: pointer;\n  -webkit-tap-highlight-color: transparent;\n}\n:where(.fidget) :where(input) {\n  font: inherit;\n  color: inherit;\n  background: none;\n  border: 0;\n  outline: 0;\n  min-width: 0;\n}\n:where(.fidget) :where(svg) {\n  fill: none;\n  stroke: currentColor;\n  stroke-width: 2.2;\n  stroke-linecap: round;\n  stroke-linejoin: round;\n  display: block;\n  overflow: visible;\n}\n:where(.fidget) :where(p) {\n  margin: 0;\n}\n:where(.fidget) :where(i, b) {\n  font-style: normal;\n  display: block;\n}\n:where(.fidget) :where(canvas, .fill) {\n  position: absolute;\n  inset: 0;\n  width: 100%;\n  height: 100%;\n}\n:where(.fidget) :focus-visible {\n  outline: 3px solid var(--i);\n  outline-offset: 3px;\n}\n:where(.fidget) [role=\"slider\"] {\n  cursor: grab;\n}\n:where(.fidget) .btn {\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  gap: 9px;\n  height: 48px;\n  padding: 0 24px;\n  border-radius: 14px;\n  background: var(--i);\n  color: var(--p);\n  font-weight: 600;\n  white-space: nowrap;\n}\n:where(.fidget) .paper {\n  background: var(--p);\n  border-radius: 16px;\n  box-shadow: 0 2px 0 var(--l);\n}\n";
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
{...{"id":"dot-pulse-field","cat":"backgrounds","name":"Dot Pulse Field","ar":"حقل النقاط","how":"watch","css":".g {\n  display: grid;\n  grid-template-columns: repeat(10, 22px);\n  gap: 5px;\n}\ni {\n  height: 22px;\n  display: grid;\n  place-items: center;\n}\ni::after {\n  content: \"\";\n  width: 18px;\n  height: 18px;\n  border-radius: 50%;\n  background: var(--a);\n  animation: p 2.4s infinite ease-in-out;\n  animation-delay: var(--d);\n}\n@keyframes p {\n  0%,\n  100% {\n    transform: scale(0.2);\n  }\n  50% {\n    transform: none;\n  }\n}","html":"<div class=\"g\"><i style=\"--n:0\"></i><i style=\"--n:1\"></i><i style=\"--n:2\"></i><i style=\"--n:3\"></i><i style=\"--n:4\"></i><i style=\"--n:5\"></i><i style=\"--n:6\"></i><i style=\"--n:7\"></i><i style=\"--n:8\"></i><i style=\"--n:9\"></i><i style=\"--n:10\"></i><i style=\"--n:11\"></i><i style=\"--n:12\"></i><i style=\"--n:13\"></i><i style=\"--n:14\"></i><i style=\"--n:15\"></i><i style=\"--n:16\"></i><i style=\"--n:17\"></i><i style=\"--n:18\"></i><i style=\"--n:19\"></i><i style=\"--n:20\"></i><i style=\"--n:21\"></i><i style=\"--n:22\"></i><i style=\"--n:23\"></i><i style=\"--n:24\"></i><i style=\"--n:25\"></i><i style=\"--n:26\"></i><i style=\"--n:27\"></i><i style=\"--n:28\"></i><i style=\"--n:29\"></i><i style=\"--n:30\"></i><i style=\"--n:31\"></i><i style=\"--n:32\"></i><i style=\"--n:33\"></i><i style=\"--n:34\"></i><i style=\"--n:35\"></i><i style=\"--n:36\"></i><i style=\"--n:37\"></i><i style=\"--n:38\"></i><i style=\"--n:39\"></i><i style=\"--n:40\"></i><i style=\"--n:41\"></i><i style=\"--n:42\"></i><i style=\"--n:43\"></i><i style=\"--n:44\"></i><i style=\"--n:45\"></i><i style=\"--n:46\"></i><i style=\"--n:47\"></i><i style=\"--n:48\"></i><i style=\"--n:49\"></i><i style=\"--n:50\"></i><i style=\"--n:51\"></i><i style=\"--n:52\"></i><i style=\"--n:53\"></i><i style=\"--n:54\"></i><i style=\"--n:55\"></i><i style=\"--n:56\"></i><i style=\"--n:57\"></i><i style=\"--n:58\"></i><i style=\"--n:59\"></i><i style=\"--n:60\"></i><i style=\"--n:61\"></i><i style=\"--n:62\"></i><i style=\"--n:63\"></i><i style=\"--n:64\"></i><i style=\"--n:65\"></i><i style=\"--n:66\"></i><i style=\"--n:67\"></i><i style=\"--n:68\"></i><i style=\"--n:69\"></i></div>"},js:el => {
  qa(el, 'i').forEach((x, i) =>
    x.style.setProperty('--d', Math.hypot((i % 10) - 4.5, ((i / 10) | 0) - 3) * 0.22 - 3 + 's'),
  );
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
  x.fillStyle = '#12122a';
  x.fillRect(0, 0, x.w, x.h);
  loop(el, dt => {
    x.globalAlpha = 0.2;
    x.fillStyle = '#12122a';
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
{...{"id":"metaball-lava","cat":"backgrounds","name":"Metaball Lava","ar":"كرات سائلة","how":"hover","css":"canvas {\n  filter: url(#ml);\n}","html":"<canvas></canvas><svg width=\"0\" height=\"0\" style=\"position:absolute\"><filter id=\"ml\" color-interpolation-filters=\"sRGB\"><feGaussianBlur stdDeviation=\"10\"/><feColorMatrix values=\"1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 24 -10\"/></filter></svg>"},js:el => {
  const x = pen(q(el, 'canvas')),
    a = tint(el, 'a'),
    D = Array.from({ length: 7 }, (_, i) => ({ r: 20 + i * 4, s: rnd(0.4, 1), o: rnd(0, 6) }));
  let m = null;
  hover(
    el,
    p => (m = p),
    () => (m = null),
  );
  loop(el, (dt, t) => {
    x.clearRect(0, 0, x.w, x.h);
    x.fillStyle = a;
    D.forEach((d, i) => {
      const p =
        !i && m
          ? m
          : {
              x: x.w / 2 + Math.sin(t * d.s + d.o) * x.w * 0.32,
              y: x.h / 2 + Math.cos(t * d.s * 1.3 + d.o) * x.h * 0.3,
            };
      x.beginPath();
      x.arc(p.x, p.y, d.r, 0, 7);
      x.fill();
    });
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
    x.fillStyle = '#17171f';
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
      x.fillStyle = k ? a : '#17171f';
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
    x.fillStyle = '#0b1026';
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
{...{"id":"copy-confirm","cat":"buttons","name":"Copy Confirm","ar":"تأكيد النسخ","how":"tap","css":".btn {\n  background: var(--p);\n  color: var(--i);\n  width: 156px;\n  height: 52px;\n}\ni {\n  position: relative;\n  width: 22px;\n  height: 22px;\n}\nsvg {\n  position: absolute;\n  inset: 0;\n  transition: 0.3s cubic-bezier(0.4, 0, 0.2, 1.5);\n}\nsvg + svg,\n.ok svg {\n  transform: scale(0) rotate(-60deg);\n}\n.ok svg + svg {\n  transform: none;\n  color: var(--a);\n}","html":"<button class=\"btn\"><i><svg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" aria-hidden=\"true\"><path d=\"M9 9h11v11H9ZM5 15H4V4h11v1\"/></svg><svg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" aria-hidden=\"true\"><path d=\"m5 12.5 4.5 4.500L19 7.5\"/></svg></i><b>Copy link</b></button>"},js:el => {
  const b = q(el, '.btn');
  let t;
  b.onclick = () => {
    b.classList.add('ok');
    q(b, 'b').textContent = 'Copied';
    clearTimeout(t);
    t = setTimeout(() => {
      b.classList.remove('ok');
      q(b, 'b').textContent = 'Copy link';
    }, 1500);
  };
}},
{...{"id":"corner-brackets","cat":"buttons","name":"Corner Brackets","ar":"أقواس الزوايا","how":"hover","css":"button {\n  position: relative;\n  padding: 16px 26px;\n  font-weight: 700;\n  font-size: 18px;\n}\ni {\n  position: absolute;\n  width: 15px;\n  height: 15px;\n  border: solid var(--a);\n  border-width: 4px 0 0 4px;\n  left: 0;\n  top: 0;\n  transition: 0.3s cubic-bezier(0.4, 0, 0.2, 1.8);\n}\ni:nth-child(2) {\n  left: auto;\n  right: 0;\n  rotate: 90deg;\n}\ni:nth-child(3) {\n  left: auto;\n  top: auto;\n  right: 0;\n  bottom: 0;\n  rotate: 180deg;\n}\ni:nth-child(4) {\n  top: auto;\n  bottom: 0;\n  rotate: 270deg;\n}\nbutton:is(:hover, :focus-visible) i {\n  translate: -8px -8px;\n  width: 22px;\n  height: 22px;\n}\nbutton:is(:hover, :focus-visible) i:nth-child(2) {\n  translate: 8px -8px;\n}\nbutton:is(:hover, :focus-visible) i:nth-child(3) {\n  translate: 8px 8px;\n}\nbutton:is(:hover, :focus-visible) i:nth-child(4) {\n  translate: -8px 8px;\n}\nbutton:active {\n  scale: 0.94;\n}","html":"<button><i></i><i></i><i></i><i></i>Take photo</button>"},js:null},
{...{"id":"deep-key","cat":"buttons","name":"Deep Key","ar":"زر عميق","how":"tap","css":"button {\n  border-radius: 16px;\n  background: color-mix(in srgb, var(--a) 65%, #000);\n  padding: 0;\n}\nb {\n  display: block;\n  padding: 15px 34px;\n  border-radius: 16px;\n  background: var(--a);\n  color: var(--p);\n  font-weight: 700;\n  transform: translateY(-10px);\n  transition: transform 0.12s;\n}\nbutton:hover b {\n  transform: translateY(-12px);\n}\nbutton:active b {\n  transform: translateY(-1px);\n}","html":"<button><b>Enter</b></button>"},js:null},
{...{"id":"expanding-search","cat":"buttons","name":"Expanding Search","ar":"بحث متوسع","how":"tap","css":"form {\n  display: flex;\n  height: 56px;\n  width: 56px;\n  border-radius: 28px;\n  background: var(--p);\n  overflow: hidden;\n  transition: width 0.45s cubic-bezier(0.5, 0, 0.2, 1.2);\n}\nbutton {\n  width: 56px;\n  height: 56px;\n  display: grid;\n  place-items: center;\n  flex: none;\n}\ninput {\n  width: 160px;\n  font-size: 16px;\n}\n.on {\n  width: 220px;\n}","html":"<form><button type=\"submit\" aria-label=\"Search\"><svg viewBox=\"0 0 24 24\" width=\"24\" height=\"24\" aria-hidden=\"true\"><path d=\"M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm5-2 4 4\"/></svg></button><input id=\"es\" aria-label=\"Search text\" placeholder=\"Search toys\"></form>"},js:el => {
  const f = q(el, 'form');
  f.onsubmit = e => {
    e.preventDefault();
    const i = q(f, 'input');
    if (!f.classList.contains('on')) {
      f.classList.add('on');
      i.focus();
    } else if (!i.value) f.classList.remove('on');
  };
}},
{...{"id":"follow-light","cat":"buttons","name":"Follow Light","ar":"ضوء يتبعك","how":"hover","css":".btn {\n  position: relative;\n  overflow: hidden;\n  height: 58px;\n  padding: 0 32px;\n  isolation: isolate;\n}\n.btn::before {\n  content: \"\";\n  position: absolute;\n  z-index: -1;\n  left: var(--x, 50%);\n  top: var(--y, 50%);\n  width: 150px;\n  height: 150px;\n  margin: -75px;\n  border-radius: 50%;\n  background: radial-gradient(var(--a), transparent 65%);\n  opacity: 0;\n  transition: opacity 0.3s;\n}\n.btn:hover::before {\n  opacity: 1;\n}","html":"<button class=\"btn\">Move over me</button>"},js:el => {
  const b = q(el, '.btn');
  hover(b, p => {
    b.style.setProperty('--x', p.x + 'px');
    b.style.setProperty('--y', p.y + 'px');
  });
}},
{...{"id":"glitch-button","cat":"buttons","name":"Glitch Button","ar":"زر مشوش","how":"hover","css":".btn {\n  position: relative;\n  height: 60px;\n  font-size: 22px;\n  border-radius: 4px;\n  overflow: hidden;\n}\n.btn::before,\n.btn::after {\n  content: attr(data-t);\n  position: absolute;\n  inset: 0;\n  display: grid;\n  place-items: center;\n  opacity: 0;\n}\n.btn::before {\n  color: var(--a);\n}\n.btn::after {\n  color: var(--b);\n}\n.btn:is(:hover, :focus-visible)::before {\n  opacity: 1;\n  animation: g 0.5s steps(3) infinite;\n}\n.btn:is(:hover, :focus-visible)::after {\n  opacity: 1;\n  animation: g 0.4s steps(4) infinite reverse;\n}\n@keyframes g {\n  0% {\n    clip-path: inset(10% 0 70%);\n    transform: translate(-6px);\n  }\n  33% {\n    clip-path: inset(50% 0 20%);\n    transform: translate(5px);\n  }\n  66% {\n    clip-path: inset(75% 0 5%);\n    transform: translate(-4px);\n  }\n  100% {\n    clip-path: inset(30% 0 50%);\n    transform: translate(6px);\n  }\n}","html":"<button class=\"btn\" data-t=\"System\">System</button>"},js:null},
{...{"id":"heart-counter","cat":"buttons","name":"Heart Counter","ar":"عداد القلوب","how":"tap","css":".btn {\n  background: var(--p);\n  color: var(--i);\n  height: 56px;\n  font-size: 19px;\n}\nspan {\n  height: 24px;\n  overflow: hidden;\n}\ni {\n  line-height: 24px;\n  transition: transform 0.35s cubic-bezier(0.5, 0, 0.2, 1);\n}\n.on i {\n  transform: translateY(-24px);\n}\n.on svg {\n  color: var(--a);\n  fill: var(--a);\n  animation: b 0.45s;\n}\n@keyframes b {\n  40% {\n    transform: scale(0.6);\n  }\n  70% {\n    transform: scale(1.3);\n  }\n}","html":"<button class=\"btn\" aria-pressed=\"false\"><svg viewBox=\"0 0 24 24\" width=\"26\" height=\"26\" aria-hidden=\"true\"><path d=\"M12 20S4 15 4 9.200A4.2 4.2 0 0 1 12 7a4.2 4.2 0 0 1 8 2.200C20 15 12 20 12 20Z\"/></svg><span><i>128</i><i>129</i></span></button>"},js:el => {
  flip(q(el, '.btn'), on => {
    if (on) {
      const p = q(el, 'svg').getBoundingClientRect(),
        c = at(el, { clientX: p.x + p.width / 2, clientY: p.y + p.height / 2 });
      burst(el, c.x, c.y, { n: 10, far: 44 });
    }
  });
}},
{...{"id":"hold-to-fill","cat":"buttons","name":"Hold to Fill","ar":"اضغط مطولاً","how":"hold","css":".btn {\n  position: relative;\n  overflow: hidden;\n  background: var(--p);\n  color: var(--i);\n  height: 56px;\n}\ni {\n  position: absolute;\n  inset: 0;\n  background: var(--a);\n  transform: scaleX(var(--v, 0));\n  transform-origin: 0 0;\n}\nb {\n  position: relative;\n}\n.done {\n  color: var(--p);\n}","html":"<button class=\"btn\"><i></i><b>Hold to delete</b></button>"},js:el => {
  const b = q(el, '.btn'),
    t = q(el, 'b');
  let v = 0,
    on = 0,
    id;
  const set = () => q(el, 'i').style.setProperty('--v', v);
  const run = () => {
    v = clamp(v + (on ? 0.018 : -0.05));
    set();
    if (v === 1) {
      b.classList.add('done');
      t.textContent = 'Deleted';
      return;
    }
    if (on || v > 0) id = requestAnimationFrame(run);
  };
  const go = n => {
    if (n && v === 1) {
      v = 0;
      b.classList.remove('done');
      t.textContent = 'Hold to delete';
    }
    on = n;
    cancelAnimationFrame(id);
    if (v < 1) run();
  };
  b.onpointerdown = () => go(1);
  b.onpointerup = b.onpointerleave = () => go(0);
  b.onkeydown = e => {
    if (e.key === ' ' && !e.repeat) go(1);
  };
  b.onkeyup = () => go(0);
}},
{...{"id":"letter-roll","cat":"buttons","name":"Letter Roll","ar":"تدحرج الحروف","how":"hover","css":".btn {\n  gap: 0;\n  height: 56px;\n  font-size: 19px;\n  overflow: hidden;\n}\ni {\n  position: relative;\n  transition: transform 0.4s cubic-bezier(0.5, 0, 0.2, 1) calc(var(--n) * 25ms);\n}\ni::after {\n  content: attr(data-c);\n  position: absolute;\n  left: 0;\n  top: 56px;\n  color: var(--a);\n}\n.btn:is(:hover, :focus-visible) i {\n  transform: translateY(-56px);\n}","html":"<button class=\"btn\" aria-label=\"Discover\"><i style=\"--n:0\" data-c=\"D\">D</i><i style=\"--n:1\" data-c=\"i\">i</i><i style=\"--n:2\" data-c=\"s\">s</i><i style=\"--n:3\" data-c=\"c\">c</i><i style=\"--n:4\" data-c=\"o\">o</i><i style=\"--n:5\" data-c=\"v\">v</i><i style=\"--n:6\" data-c=\"e\">e</i><i style=\"--n:7\" data-c=\"r\">r</i></button>"},js:null},
{...{"id":"loading-dots-button","cat":"buttons","name":"Loading Dots Button","ar":"زر التحميل","how":"tap","css":".btn {\n  width: 174px;\n  height: 54px;\n  transition:\n    width 0.4s cubic-bezier(0.5, 0, 0.2, 1.2),\n    background 0.3s;\n  position: relative;\n  overflow: hidden;\n}\ni,\nsvg {\n  position: absolute;\n  opacity: 0;\n}\ni {\n  width: 9px;\n  height: 9px;\n  border-radius: 50%;\n  background: var(--p);\n  left: 18px;\n}\ni:nth-of-type(2) {\n  left: 33px;\n}\ni:nth-of-type(3) {\n  left: 48px;\n}\n.wait {\n  width: 76px;\n}\n.wait b,\n.ok b {\n  opacity: 0;\n}\n.wait i {\n  opacity: 1;\n  animation: j 0.6s infinite alternate ease-in-out;\n}\ni:nth-of-type(2) {\n  animation-delay: 0.15s !important;\n}\ni:nth-of-type(3) {\n  animation-delay: 0.3s !important;\n}\n.ok {\n  width: 54px;\n  background: var(--a);\n  padding: 0;\n  border-radius: 27px;\n}\n.ok svg {\n  opacity: 1;\n  left: 16px;\n}\n@keyframes j {\n  from {\n    transform: translateY(5px);\n  }\n  to {\n    transform: translateY(-7px);\n  }\n}","html":"<button class=\"btn\"><b>Save changes</b><i></i><i></i><i></i><svg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" aria-hidden=\"true\"><path d=\"m5 12.5 4.5 4.500L19 7.5\"/></svg></button>"},js:el => {
  const b = q(el, '.btn');
  b.onclick = () => {
    if (b.classList.length > 1) return;
    b.classList.add('wait');
    setTimeout(() => b.classList.replace('wait', 'ok'), 1500);
    setTimeout(() => b.classList.remove('ok'), 2900);
  };
}},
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
{...{"id":"neon-sign","cat":"buttons","name":"Neon Sign","ar":"لافتة نيون","how":"tap","css":"button {\n  font-size: 42px;\n  font-weight: 300;\n  padding: 10px 26px;\n  border-radius: 20px;\n  border: 4px solid currentColor;\n  color: var(--l);\n  transition: 0.1s;\n}\n.fidget {\n  background: #191428;\n  --l: #4a4166;\n}\n.on {\n  color: var(--a);\n  text-shadow:\n    0 0 18px var(--a),\n    0 0 3px #fff8;\n  box-shadow:\n    0 0 22px var(--a),\n    inset 0 0 22px color-mix(in srgb, var(--a) 60%, transparent);\n  animation: f 0.7s steps(1);\n}\n@keyframes f {\n  0%,\n  20%,\n  45% {\n    opacity: 0.2;\n  }\n  10%,\n  30%,\n  60% {\n    opacity: 1;\n  }\n}","html":"<button aria-pressed=\"false\" class=\"\">Open</button>"},js:el => {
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
{...{"id":"ripple-ink","cat":"buttons","name":"Ripple Ink","ar":"تموج الحبر","how":"tap","css":".btn {\n  position: relative;\n  overflow: hidden;\n  width: 210px;\n  height: 76px;\n  background: var(--p);\n  color: var(--i);\n}\ns {\n  position: absolute;\n  width: 20px;\n  height: 20px;\n  margin: -10px;\n  border-radius: 50%;\n  background: var(--a);\n  opacity: 0.5;\n  animation: w 0.8s ease-out forwards;\n  pointer-events: none;\n}\n@keyframes w {\n  to {\n    transform: scale(24);\n    opacity: 0;\n  }\n}","html":"<button class=\"btn\">Tap anywhere</button>"},js:el => {
  const b = q(el, '.btn');
  b.onpointerdown = e => {
    const p = at(b, e),
      s = document.createElement('s');
    s.style.left = p.x + 'px';
    s.style.top = p.y + 'px';
    b.append(s);
    s.onanimationend = () => s.remove();
  };
}},
{...{"id":"send-off","cat":"buttons","name":"Send Off","ar":"إرسال","how":"tap","css":".btn {\n  background: var(--a);\n  width: 140px;\n  height: 54px;\n  overflow: hidden;\n}\nb {\n  transition: 0.3s;\n}\n.go i {\n  animation: f 1.3s cubic-bezier(0.5, 0, 0.6, 1);\n}\n.go b {\n  animation: t 1.3s;\n}\n@keyframes f {\n  0% {\n    transform: none;\n  }\n  20% {\n    transform: translate(-8px, 4px) rotate(-10deg);\n  }\n  48% {\n    transform: translate(110px, -46px);\n  }\n  49% {\n    transform: translate(-90px, 40px);\n  }\n  80%,\n  100% {\n    transform: none;\n  }\n}\n@keyframes t {\n  25% {\n    opacity: 1;\n    transform: none;\n  }\n  45%,\n  70% {\n    opacity: 0;\n    transform: translateX(16px);\n  }\n}","html":"<button class=\"btn\"><i><svg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" aria-hidden=\"true\"><path d=\"m3 11 18-8-7 18-3-7Zm8 3 4-5\"/></svg></i><b>Send</b></button>"},js:el => {
  const b = q(el, '.btn');
  b.onclick = () => {
    b.classList.remove('go');
    b.offsetWidth;
    b.classList.add('go');
  };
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
{...{"id":"coverflow","cat":"cards","name":"Coverflow","ar":"عرض الأغلفة","how":"tap","css":"div {\n  pointer-events: none;\n  perspective: 500px;\n  position: relative;\n  width: 250px;\n  height: 130px;\n  transform-style: preserve-3d;\n}\nbutton {\n  pointer-events: auto;\n  position: absolute;\n  left: 70px;\n  top: 10px;\n  width: 110px;\n  height: 110px;\n  border-radius: 14px;\n  transition: 0.5s cubic-bezier(0.4, 0, 0.2, 1.1);\n  transform: translateX(calc(var(--d) * 46px + var(--s) * 24px)) translateZ(calc(var(--m) * -70px))\n    rotateY(calc(var(--s) * -52deg));\n  background:\n    radial-gradient(\n      circle at 50% 50%,\n      var(--p) 0 12px,\n      transparent 13px 30px,\n      var(--p) 31px 34px,\n      transparent 35px\n    ),\n    var(--a);\n}\nbutton:nth-child(even) {\n  background: linear-gradient(135deg, var(--p) 0 33%, transparent 0 66%, var(--p) 0), var(--i);\n}\nbutton:nth-child(3) {\n  background: radial-gradient(circle at 0 100%, var(--i) 0 60px, transparent 61px), var(--b);\n}","html":"<div><button aria-label=\"Cover\"></button><button aria-label=\"Cover\"></button><button aria-label=\"Cover\"></button><button aria-label=\"Cover\"></button><button aria-label=\"Cover\"></button></div>"},js:el => {
  const b = qa(el, 'button'),
    go = k =>
      b.forEach((x, i) => {
        const d = i - k;
        x.style.setProperty('--d', d);
        x.style.setProperty('--s', Math.sign(d));
        x.style.setProperty('--m', Math.abs(d));
        x.style.zIndex = 9 - Math.abs(d);
      });
  b.forEach((x, i) => (x.onclick = () => go(i)));
  go(2);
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
{...{"id":"pin-board","cat":"cards","name":"Pin Board","ar":"لوحة الملاحظات","how":"drag","css":"div {\n  position: absolute;\n  width: 104px;\n  height: 78px;\n  padding: 20px 12px;\n  background: var(--c);\n  font-weight: 600;\n  translate: var(--x) var(--y);\n  rotate: var(--r);\n  cursor: grab;\n  box-shadow: 0 4px 0 var(--l);\n  transition: scale 0.2s;\n}\ndiv::before {\n  content: \"\";\n  position: absolute;\n  left: 46px;\n  top: -6px;\n  width: 14px;\n  height: 14px;\n  border-radius: 50%;\n  background: var(--i);\n}\n.up {\n  scale: 1.12;\n  box-shadow: 0 14px 20px #0003;\n}","html":"<div style=\"--c:var(--a);--x:-62px;--y:-20px;--r:-7deg\">Call mum</div><div style=\"--c:var(--b);--x:58px;--y:-34px;--r:5deg\">Buy ink</div><div style=\"--c:var(--p);--x:14px;--y:48px;--r:-3deg\">Water plants</div>"},js:el => {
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
{...{"id":"price-toggle","cat":"cards","name":"Price Toggle","ar":"مبدل السعر","how":"tap","css":".paper {\n  width: 190px;\n  padding: 18px;\n  border-radius: 22px;\n  position: relative;\n}\np {\n  display: flex;\n  align-items: baseline;\n  gap: 8px;\n  margin: 8px 0 0;\n}\np i {\n  font-size: 46px;\n  font-weight: 700;\n  line-height: 1.1;\n  font-variant-numeric: tabular-nums;\n}\nb {\n  font-size: 18px;\n}\nbutton {\n  width: 54px;\n  height: 30px;\n  border-radius: 15px;\n  background: var(--l);\n  position: absolute;\n  right: 16px;\n  top: 16px;\n  transition: 0.3s;\n}\ns {\n  display: block;\n  width: 22px;\n  height: 22px;\n  border-radius: 50%;\n  background: var(--p);\n  margin: 4px;\n  transition: 0.3s;\n}\n.on {\n  background: var(--a);\n}\n.on s {\n  transform: translateX(24px);\n}","html":"<div class=\"paper\"><b>Plus</b><p><i></i><span>per month</span></p><button role=\"switch\" aria-checked=\"false\" aria-label=\"Yearly\"><s></s></button></div>"},js:el => {
  const S = spring(v => (q(el, 'i').textContent = Math.round(v)), { d: 20, from: 24 });
  flip(q(el, 'button'), on => {
    S.to(on ? 16 : 24);
    q(el, 'span').textContent = on ? 'billed yearly' : 'per month';
  });
}},
{...{"id":"quote-carousel","cat":"cards","name":"Quote Carousel","ar":"اقتباسات دوارة","how":"tap","css":".fidget {\n  align-content: center;\n  gap: 12px;\n}\nsection {\n  width: 230px;\n  height: 110px;\n  background: var(--p);\n  border-radius: 20px 20px 20px 4px;\n  padding: 18px;\n  display: grid;\n  align-items: center;\n  font-size: 18px;\n  font-weight: 600;\n  overflow: hidden;\n}\np span {\n  display: inline-block;\n  animation: u 0.45s calc(var(--n) * 50ms) both cubic-bezier(0.3, 0, 0.2, 1);\n}\n@keyframes u {\n  from {\n    transform: translateY(26px);\n    opacity: 0;\n  }\n}\ndiv {\n  display: flex;\n}\nbutton {\n  width: 32px;\n  height: 32px;\n  display: grid;\n  place-items: center;\n}\nbutton::after {\n  content: \"\";\n  width: 11px;\n  height: 11px;\n  border-radius: 50%;\n  background: var(--i);\n}\n.on::after {\n  background: var(--a);\n  scale: 1.5;\n}","html":"<section><p></p></section><div><button aria-label=\"Quote\"></button><button aria-label=\"Quote\"></button><button aria-label=\"Quote\"></button></div>"},js:el => {
  const Q = [
    'Small things done often add up.',
    'Make it work, then make it fun.',
    'Play is a serious design tool.',
  ];
  pick(qa(el, 'button'), n => {
    q(el, 'p').innerHTML = Q[n]
      .split(' ')
      .map((w, i) => `<span style="--n:${i}">${w}</span>`)
      .join(' ');
  });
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
{...{"id":"snap-gallery","cat":"cards","name":"Snap Gallery","ar":"معرض التمرير","how":"scroll","css":"div {\n  display: flex;\n  gap: 12px;\n  width: 100%;\n  overflow-x: auto;\n  scroll-snap-type: x mandatory;\n  padding: 20px calc(50% - 65px);\n  scrollbar-width: none;\n  perspective: 600px;\n}\nsection {\n  flex: none;\n  width: 130px;\n  height: 150px;\n  scroll-snap-align: center;\n  border-radius: 22px;\n  background: color-mix(in oklch, var(--a), var(--b) calc(var(--n) * 20%));\n  display: grid;\n  place-items: center;\n  font-size: 50px;\n  font-weight: 700;\n  color: var(--i);\n}","html":"<div tabindex=\"0\" aria-label=\"Gallery\"><section style=\"--n:0\">1</section><section style=\"--n:1\">2</section><section style=\"--n:2\">3</section><section style=\"--n:3\">4</section><section style=\"--n:4\">5</section><section style=\"--n:5\">6</section></div>"},js:el => {
  const d = q(el, 'div'),
    s = qa(el, 'section'),
    f = () =>
      s.forEach(x => {
        const o = clamp((x.offsetLeft - d.scrollLeft - d.clientWidth / 2 + 65) / 140, -1, 1);
        x.style.transform = `rotateY(${-o * 34}deg) scale(${1 - Math.abs(o) * 0.14})`;
      });
  d.onscroll = f;
  d.scrollLeft = 142;
  f();
}},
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
{...{"id":"live-ticker","cat":"charts","name":"Live Ticker","ar":"مؤشر مباشر","how":"watch","css":"b {\n  position: absolute;\n  left: 18px;\n  top: 12px;\n  font-size: 26px;\n  font-variant-numeric: tabular-nums;\n}","html":"<canvas></canvas><b></b>"},js:el => {
  const x = pen(q(el, 'canvas')),
    a = tint(el, 'a'),
    V = Array.from({ length: 48 }, (_, i) => 50 + Math.sin(i / 5) * 12);
  let k = 0;
  loop(el, dt => {
    k += dt * 7;
    if (k >= 1) {
      k = 0;
      V.shift();
      V.push(clamp(V.at(-1) + rnd(-9, 9), 15, 90));
      q(el, 'b').textContent = (V.at(-1) * 3.2).toFixed(2);
    }
    x.clearRect(0, 0, x.w, x.h);
    const g = (x.w - 30) / 46,
      Y = v => x.h - 22 - (v * (x.h - 85)) / 100;
    x.beginPath();
    V.forEach((v, i) => x.lineTo((i - k) * g, Y(v)));
    const e = [(47 - k) * g, Y(V[47])];
    x.strokeStyle = a;
    x.lineWidth = 4.5;
    x.stroke();
    x.lineTo(e[0], x.h);
    x.lineTo(0, x.h);
    x.globalAlpha = 0.18;
    x.fillStyle = a;
    x.fill();
    x.globalAlpha = 1;
    x.beginPath();
    x.arc(e[0], e[1], 7, 0, 7);
    x.fill();
    x.globalAlpha = 0.3 * (1 - k);
    x.beginPath();
    x.arc(e[0], e[1], 7 + k * 15, 0, 7);
    x.fill();
    x.globalAlpha = 1;
  });
}},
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
{...{"id":"sankey-flow","cat":"charts","name":"Sankey Flow","ar":"مخطط التدفق","how":"hover","css":"path {\n  stroke: var(--a);\n  opacity: 0.4;\n  stroke-linecap: butt;\n  transition: 0.2s;\n}\npath:nth-child(even) {\n  stroke: var(--b);\n}\npath:hover {\n  opacity: 1;\n}\nrect {\n  fill: var(--i);\n  stroke: none;\n  pointer-events: none;\n}","html":"<svg viewBox=\"0 0 250 160\" width=\"250\"><path d=\"M22 30C125 30 125 22 228 22\" stroke-width=\"26\"/><path d=\"M22 30C125 30 125 66 228 66\" stroke-width=\"12\"/><path d=\"M22 78C125 78 125 66 228 66\" stroke-width=\"26\"/><path d=\"M22 78C125 78 125 124 228 124\" stroke-width=\"20\"/><path d=\"M22 124C125 124 125 124 228 124\" stroke-width=\"22\"/><rect x=\"8\" y=\"10\" width=\"14\" height=\"42\" rx=\"4\"/><rect x=\"8\" y=\"60\" width=\"14\" height=\"42\" rx=\"4\"/><rect x=\"8\" y=\"112\" width=\"14\" height=\"28\" rx=\"4\"/><rect x=\"228\" y=\"6\" width=\"14\" height=\"34\" rx=\"4\"/><rect x=\"228\" y=\"50\" width=\"14\" height=\"42\" rx=\"4\"/><rect x=\"228\" y=\"108\" width=\"14\" height=\"42\" rx=\"4\"/></svg>"},js:null},
{...{"id":"scatter-lasso","cat":"charts","name":"Scatter Lasso","ar":"تحديد النقاط","how":"drag","css":"canvas {\n  cursor: crosshair;\n}\nb {\n  position: absolute;\n  top: 12px;\n  pointer-events: none;\n}","html":"<canvas></canvas><b>Circle some dots</b>"},js:el => {
  const c = q(el, 'canvas'),
    x = pen(c),
    a = tint(el, 'a'),
    ink = tint(el, 'i'),
    D = Array.from({ length: 42 }, () => {
      const t = rnd(0, 1);
      return { x: 30 + t * (x.w - 60), y: x.h - 30 - t * (x.h - 90) + rnd(-26, 26) };
    });
  let L = [];
  const inside = d => {
    let r = false;
    for (let i = 0, j = L.length - 1; i < L.length; j = i++)
      if (
        L[i].y > d.y !== L[j].y > d.y &&
        d.x < ((L[j].x - L[i].x) * (d.y - L[i].y)) / (L[j].y - L[i].y) + L[i].x
      )
        r = !r;
    return r;
  };
  const draw = () => {
    x.clearRect(0, 0, x.w, x.h);
    let n = 0;
    for (const d of D) {
      const k = L.length > 2 && inside(d);
      n += k;
      x.fillStyle = k ? a : ink;
      x.beginPath();
      x.arc(d.x, d.y, k ? 8 : 5, 0, 7);
      x.fill();
    }
    if (L.length) {
      x.strokeStyle = a;
      x.lineWidth = 3;
      x.setLineDash([7, 7]);
      x.beginPath();
      L.forEach(p => x.lineTo(p.x, p.y));
      x.closePath();
      x.stroke();
      x.setLineDash([]);
      q(el, 'b').textContent = `${n} selected`;
    }
  };
  drag(
    c,
    p => {
      L.push(p);
      draw();
    },
    null,
    p => {
      L = [p];
    },
  );
  draw();
}},
{...{"id":"scrub-line-chart","cat":"charts","name":"Scrub Line Chart","ar":"مخطط خطي","how":"hover","css":"svg {\n  cursor: crosshair;\n}\n.f {\n  fill: var(--a);\n  stroke: none;\n  opacity: 0.22;\n}\n.l {\n  stroke: var(--a);\n  stroke-width: 5;\n}\n.c {\n  stroke: var(--i);\n  stroke-width: 2;\n  stroke-dasharray: 4 5;\n}\ncircle {\n  fill: var(--p);\n  stroke: var(--a);\n  stroke-width: 5;\n}\nb {\n  position: absolute;\n  top: 14px;\n  font-size: 21px;\n}","html":"<svg viewBox=\"0 0 250 150\" width=\"250\"><path class=\"f\"/><path class=\"l\"/><path class=\"c\"/><circle r=\"8\"/></svg><b></b>"},js:el => {
  const V = [30, 44, 38, 62, 55, 74, 68, 92, 80, 104],
    s = q(el, 'svg'),
    X = i => 10 + i * 25.5,
    Y = v => 145 - v,
    d = V.map((v, i) =>
      i ? `C${X(i - 0.5)} ${Y(V[i - 1])} ${X(i - 0.5)} ${Y(v)} ${X(i)} ${Y(v)}` : `M${X(0)} ${Y(v)}`,
    ).join('');
  q(el, '.l').setAttribute('d', d);
  q(el, '.f').setAttribute('d', d + `V148H10Z`);
  const go = i => {
    const c = q(el, 'circle');
    c.setAttribute('cx', X(i));
    c.setAttribute('cy', Y(V[i]));
    q(el, '.c').setAttribute('d', `M${X(i)} ${Y(V[i])}V148`);
    q(el, 'b').textContent = `Day ${i + 1}: ${V[i]}`;
  };
  hover(s, p => go(clamp(Math.round((p.x - 10) / 25.5), 0, 9)));
  go(7);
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
{...{"id":"badge-pop","cat":"feedback","name":"Badge Pop","ar":"شارة العدد","how":"tap","css":"button {\n  position: relative;\n  width: 104px;\n  height: 104px;\n  border-radius: 28px;\n  background: var(--p);\n  display: grid;\n  place-items: center;\n}\nb {\n  position: absolute;\n  right: -12px;\n  top: -12px;\n  min-width: 42px;\n  height: 42px;\n  padding: 0 10px;\n  border-radius: 21px;\n  background: var(--a);\n  color: var(--p);\n  display: grid;\n  place-items: center;\n  font-size: 19px;\n  border: 5px solid var(--g);\n}\n.go b {\n  animation: p 0.4s cubic-bezier(0.4, 0, 0.2, 1.6);\n}\n.go svg {\n  animation: s 0.4s;\n}\n@keyframes p {\n  0% {\n    transform: scale(0.3);\n  }\n  60% {\n    transform: scale(1.35);\n  }\n}\n@keyframes s {\n  30% {\n    rotate: -9deg;\n  }\n  70% {\n    rotate: 7deg;\n  }\n}","html":"<button aria-label=\"Add notification\"><svg viewBox=\"0 0 24 24\" width=\"54\" height=\"54\" aria-hidden=\"true\"><path d=\"M3 6h18v13H3Zm0 1 9 7 9-7\"/></svg><b>3</b></button>"},js:el => {
  const b = q(el, 'button'),
    t = q(el, 'b');
  let n = 3;
  b.onclick = () => {
    n = n > 11 ? 1 : n + 1;
    t.textContent = n > 9 ? '9+' : n;
    b.classList.remove('go');
    b.offsetWidth;
    b.classList.add('go');
  };
}},
{...{"id":"bell-ringer","cat":"feedback","name":"Bell Ringer","ar":"جرس التنبيه","how":"tap","css":"svg {\n  stroke-width: 5;\n}\n.b {\n  transform-origin: 40px 10px;\n}\n.b path {\n  fill: var(--a);\n  stroke: var(--i);\n}\n.c {\n  fill: var(--i);\n  stroke: none;\n  transform-origin: 40px 10px;\n}\n.w {\n  opacity: 0;\n  stroke: var(--a);\n}\n.go .b {\n  animation: r 0.9s;\n}\n.go .c {\n  animation: r 0.9s 0.06s;\n}\n.go .w {\n  animation: w 0.3s 3;\n}\n@keyframes r {\n  15% {\n    transform: rotate(22deg);\n  }\n  30% {\n    transform: rotate(-19deg);\n  }\n  48% {\n    transform: rotate(13deg);\n  }\n  66% {\n    transform: rotate(-8deg);\n  }\n  84% {\n    transform: rotate(4deg);\n  }\n}\n@keyframes w {\n  50% {\n    opacity: 1;\n  }\n}","html":"<button aria-label=\"Ring\"><svg viewBox=\"0 0 80 80\" width=\"120\"><g class=\"b\"><path d=\"M20 54V36a20 20 0 0 1 40 0v18l6 8H14Z\"/><path d=\"M40 12V8\"/></g><circle class=\"c\" cx=\"40\" cy=\"67\" r=\"6\"/><path class=\"w\" d=\"M8 30q-4 10 0 20M72 30q4 10 0 20\"/></svg></button>"},js:el => {
  const b = q(el, 'button');
  b.onclick = () => {
    b.classList.remove('go');
    b.offsetWidth;
    b.classList.add('go');
  };
}},
{...{"id":"confirm-dialog-spring","cat":"feedback","name":"Confirm Dialog Spring","ar":"نافذة التأكيد","how":"tap","css":".btn {\n  background: var(--a);\n}\ndiv {\n  position: absolute;\n  inset: 0;\n  background: #0006;\n  display: grid;\n  place-items: center;\n  animation: f 0.2s;\n}\n[hidden] {\n  display: none;\n}\nsection {\n  background: var(--p);\n  border-radius: 22px;\n  padding: 20px;\n  width: 220px;\n  animation: s 0.45s cubic-bezier(0.3, 0, 0.2, 1.5);\n}\nsection > b {\n  font-size: 19px;\n}\np {\n  margin: 4px 0 16px;\n}\nspan {\n  display: flex;\n  gap: 8px;\n}\nspan button {\n  flex: 1;\n  height: 44px;\n  border-radius: 12px;\n  background: var(--l);\n  font-weight: 700;\n}\nspan button + button {\n  background: var(--a);\n  color: var(--p);\n}\n@keyframes f {\n  from {\n    opacity: 0;\n  }\n}\n@keyframes s {\n  from {\n    transform: scale(0.6) translateY(50px);\n    opacity: 0;\n  }\n}","html":"<button class=\"btn\">Delete account</button><div hidden><section role=\"dialog\" aria-label=\"Confirm\"><b>Are you sure?</b><p>This cannot be undone.</p><span><button>Keep</button><button>Delete</button></span></section></div>"},js:el => {
  const d = q(el, 'div'),
    o = q(el, '.btn'),
    c = () => {
      d.hidden = true;
      o.focus();
    };
  o.onclick = () => {
    d.hidden = false;
    q(d, 'button').focus({ preventScroll: true });
  };
  qa(d, 'button').forEach(b => (b.onclick = c));
  d.onkeydown = e => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      c();
    }
  };
}},
{...{"id":"copy-trail-toast","cat":"feedback","name":"Copy Trail Toast","ar":"نسخ إلى المؤشر","how":"tap","css":"div {\n  display: grid;\n  gap: 8px;\n}\nbutton {\n  padding: 11px 26px;\n  border-radius: 12px;\n  background: var(--p);\n  font-weight: 700;\n  font-family: ui-monospace, Menlo, monospace;\n}\nbutton:active {\n  scale: 0.95;\n}\ns {\n  position: absolute;\n  text-decoration: none;\n  background: var(--a);\n  color: var(--p);\n  padding: 7px 13px;\n  border-radius: 10px;\n  font-weight: 700;\n  pointer-events: none;\n  white-space: nowrap;\n}","html":"<div><button>Alpha</button><button>Beta</button><button>Gamma</button></div>"},js:el => {
  qa(el, 'button').forEach(
    b =>
      (b.onclick = () => {
        navigator.clipboard?.writeText(b.textContent).catch(() => 0);
        const r = b.getBoundingClientRect(),
          p = at(el, { clientX: r.right, clientY: r.top + r.height / 2 }),
          s = document.createElement('s');
        s.textContent = 'Copied';
        s.style.left = p.x - 20 + 'px';
        s.style.top = p.y - 18 + 'px';
        el.append(s);
        s.animate(
          [
            { transform: 'scale(.3)', opacity: 0 },
            { transform: 'none', opacity: 1, offset: 0.2 },
            { transform: 'none', opacity: 1, offset: 0.7 },
            { transform: 'translateY(-26px)', opacity: 0 },
          ],
          1200,
        ).onfinish = () => s.remove();
      }),
  );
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
{...{"id":"offline-banner","cat":"feedback","name":"Offline Banner","ar":"شريط الاتصال","how":"tap","css":"button {\n  display: flex;\n  gap: 16px;\n  align-items: center;\n  height: 66px;\n  padding: 0 24px;\n  border-radius: 33px;\n  background: var(--p);\n  font-size: 17px;\n  font-weight: 700;\n  transition: 0.4s;\n}\nbutton > i {\n  width: 34px;\n  height: 34px;\n  position: relative;\n  transform: rotate(45deg);\n}\ni i {\n  position: absolute;\n  right: 0;\n  bottom: 0;\n  width: calc(10px + var(--n) * 12px);\n  height: calc(10px + var(--n) * 12px);\n  border: solid var(--a);\n  border-width: 5px 0 0 5px;\n  border-radius: 100% 0 0;\n  transition: 0.3s calc(var(--n) * 0.1s);\n}\ni i:first-child {\n  background: var(--a);\n}\n.on {\n  background: var(--i);\n  color: var(--p);\n}\n.on i i {\n  opacity: 0.25;\n  border-color: var(--p);\n}\n.on > i {\n  animation: w 1s infinite;\n}\n@keyframes w {\n  50% {\n    opacity: 0.35;\n  }\n}","html":"<button><i><i style=\"--n:0\"></i><i style=\"--n:1\"></i><i style=\"--n:2\"></i></i><b>Connected</b></button>"},js:el => {
  const b = q(el, 'button'),
    t = q(el, 'b');
  let id;
  flip(b, on => {
    clearTimeout(id);
    t.textContent = on ? 'No connection' : 'Connecting';
    if (!on) id = setTimeout(() => (t.textContent = 'Connected'), 900);
  });
}},
{...{"id":"order-tracker","cat":"feedback","name":"Order Tracker","ar":"تتبع الطلب","how":"watch","css":".fidget {\n  align-content: center;\n  gap: 10px;\n}\ndiv {\n  width: 230px;\n  height: 60px;\n  position: relative;\n  border-bottom: 7px solid var(--l);\n}\ni {\n  position: absolute;\n  left: 0;\n  bottom: -7px;\n  height: 7px;\n  background: var(--a);\n  animation: w 5s infinite cubic-bezier(0.5, 0, 0.4, 1);\n}\nb {\n  position: absolute;\n  left: 0;\n  bottom: -2px;\n  animation: d 5s infinite cubic-bezier(0.5, 0, 0.4, 1);\n}\nsvg {\n  stroke: none;\n  fill: var(--a);\n  animation: b 0.25s infinite alternate;\n}\ncircle {\n  fill: var(--i);\n  stroke: var(--g);\n  stroke-width: 3;\n}\np {\n  width: 230px;\n  display: flex;\n  justify-content: space-between;\n  font-weight: 700;\n}\n@keyframes w {\n  0% {\n    width: 0;\n  }\n  80%,\n  100% {\n    width: 100%;\n  }\n}\n@keyframes d {\n  0% {\n    transform: none;\n  }\n  80%,\n  100% {\n    transform: translateX(172px);\n  }\n}\n@keyframes b {\n  to {\n    transform: translateY(-1.5px);\n  }\n}","html":"<div><i></i><b><svg viewBox=\"0 0 60 40\" width=\"58\"><path d=\"M2 6h34v24H2ZM36 14h12l9 9v7H36Z\"/><circle cx=\"15\" cy=\"32\" r=\"6\"/><circle cx=\"46\" cy=\"32\" r=\"6\"/></svg></b></div><p><span>Shop</span><span>Home</span></p>"},js:null},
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
{...{"id":"snackbar-undo","cat":"feedback","name":"Snackbar Undo","ar":"شريط التراجع","how":"tap","css":"ul {\n  list-style: none;\n  margin: -30px 0 0;\n  padding: 0;\n  width: 200px;\n}\nli {\n  height: 40px;\n  margin-bottom: 5px;\n  background: var(--p);\n  border-radius: 12px;\n  padding: 9px 14px;\n  font-weight: 600;\n  cursor: pointer;\n  transition: 0.3s;\n  overflow: hidden;\n}\nli::after {\n  content: \"×\";\n  float: right;\n}\n.x {\n  transform: translateX(60%);\n  opacity: 0;\n  height: 0;\n  margin: 0;\n  padding-block: 0;\n}\np {\n  position: absolute;\n  bottom: 14px;\n  width: 210px;\n  background: var(--i);\n  color: var(--p);\n  border-radius: 14px;\n  padding: 12px 16px;\n  display: flex;\n  justify-content: space-between;\n  transform: translateY(80px);\n  transition: 0.35s cubic-bezier(0.4, 0, 0.2, 1.3);\n}\np button {\n  color: var(--b);\n  font-weight: 700;\n}\n.up {\n  transform: none;\n}","html":"<ul><li>Milk</li><li>Bread</li><li>Honey</li></ul><p><span></span><button>Undo</button></p>"},js:el => {
  const p = q(el, 'p');
  let last, id;
  qa(el, 'li').forEach(l => {
    l.tabIndex = 0;
    l.setAttribute('role', 'button');
    l.setAttribute('aria-label', 'Remove ' + l.textContent);
    l.onclick = () => {
      l.classList.add('x');
      last = l;
      q(el, 'span').textContent = l.textContent + ' removed';
      p.classList.add('up');
      clearTimeout(id);
      id = setTimeout(() => p.classList.remove('up'), 4000);
    };
    l.onkeydown = e => e.key === 'Enter' && l.click();
  });
  q(p, 'button').onclick = () => {
    last?.classList.remove('x');
    p.classList.remove('up');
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
{...{"id":"toast-stack","cat":"feedback","name":"Toast Stack","ar":"إشعارات متراكمة","how":"tap","css":".fidget {\n  align-content: end;\n  padding-bottom: 18px;\n}\ndiv {\n  position: absolute;\n  left: 0;\n  right: 0;\n  top: 16px;\n  display: grid;\n  justify-items: center;\n}\np {\n  grid-area: 1/1;\n  background: var(--p);\n  border-radius: 14px;\n  padding: 12px 18px;\n  font-weight: 600;\n  box-shadow: 0 3px 0 var(--l);\n  transform: translateY(calc(var(--k) * 11px)) scale(calc(1 - var(--k) * 0.07));\n  z-index: calc(9 - var(--k));\n  transition: 0.35s cubic-bezier(0.4, 0, 0.2, 1.3);\n  animation: i 0.4s cubic-bezier(0.4, 0, 0.2, 1.3);\n  width: 210px;\n  height: 46px;\n}\n@keyframes i {\n  from {\n    opacity: 0;\n    transform: translateY(-50px);\n  }\n}\n.x {\n  opacity: 0;\n  transform: translateX(120px);\n}","html":"<div></div><button class=\"btn\">Notify me</button>"},js:el => {
  const d = q(el, 'div'),
    M = ['Changes saved', 'New comment', 'Backup finished', 'Invite sent'];
  let n = 0;
  const lay = () =>
    [...d.children].filter(x => !x.classList.contains('x')).forEach((x, i) => x.style.setProperty('--k', i));
  const go = () => {
    const p = document.createElement('p');
    p.textContent = M[n++ % 4];
    p.setAttribute('role', 'status');
    d.prepend(p);
    lay();
    if (d.children.length > 4) d.lastChild.remove();
    setTimeout(() => {
      p.classList.add('x');
      lay();
      setTimeout(() => p.remove(), 350);
    }, 3600);
  };
  q(el, '.btn').onclick = go;
  go();
  go();
}},
{...{"id":"upload-progress","cat":"feedback","name":"Upload Progress","ar":"تقدم الرفع","how":"tap","css":"button {\n  display: flex;\n  align-items: center;\n  gap: 13px;\n  background: var(--p);\n  padding: 16px;\n  border-radius: 18px;\n  width: 246px;\n  text-align: left;\n}\nspan {\n  width: 46px;\n  height: 46px;\n  border-radius: 13px;\n  background: var(--a);\n  color: var(--p);\n  display: grid;\n  place-items: center;\n  transition: 0.3s;\n}\np {\n  flex: 1;\n}\ns {\n  display: block;\n  height: 9px;\n  border-radius: 5px;\n  background: var(--l);\n  margin-top: 7px;\n  overflow: hidden;\n}\ni {\n  height: 100%;\n  border-radius: 5px;\n  background: var(--a);\n  width: var(--v, 0%);\n}\nem {\n  font-style: normal;\n  font-weight: 700;\n  width: 42px;\n  font-variant-numeric: tabular-nums;\n}\n.ok span {\n  border-radius: 50%;\n  rotate: 360deg;\n  transition: 0.6s;\n}","html":"<button><span><svg viewBox=\"0 0 24 24\" width=\"26\" height=\"26\" aria-hidden=\"true\"><path d=\"M6 3h8l5 5v13H6ZM14 3v5h5\"/></svg></span><p><b>holiday.zip</b><s><i></i></s></p><em>0%</em></button>"},js:el => {
  const b = q(el, 'button');
  let v = 0,
    w = 0;
  b.onclick = () => {
    v = 0;
    w = 0;
    b.classList.remove('ok');
  };
  loop(el, dt => {
    if (v >= 100) return;
    w -= dt;
    if (w < 0) w = rnd(0.1, 0.5);
    v = Math.min(100, v + (w > 0.25 ? 60 : 12) * dt);
    q(el, 'i').style.setProperty('--v', v + '%');
    q(el, 'em').textContent = Math.round(v) + '%';
    b.classList.toggle('ok', v >= 100);
  });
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
{...{"id":"download-tray","cat":"icons","name":"Download Tray","ar":"صينية التنزيل","how":"tap","css":"svg {\n  stroke-width: 4;\n}\nsvg * {\n  transition: 0.35s cubic-bezier(0.4, 0, 0.2, 1.2);\n}\nbutton {\n  border-radius: 28px;\n  padding: 10px;\n}\n.k {\n  stroke: var(--a);\n  stroke-dasharray: 1 2;\n  stroke-dashoffset: 1.1;\n  opacity: 0;\n}\n.on .a {\n  transform: translateY(16px);\n  opacity: 0;\n}\n.on .k {\n  stroke-dashoffset: 0;\n  opacity: 1;\n  transition-delay: 0.25s;\n}\n.on .t {\n  stroke: var(--a);\n}","html":"<button aria-pressed=\"false\" aria-label=\"Download Tray\"><svg viewBox=\"0 0 48 48\" width=\"124\"><g class=\"a\"><path d=\"M24 6v22M15 20l9 9 9-9\"/></g><path class=\"t\" d=\"M8 34v7h32v-7\"/><path class=\"k\" d=\"m16 23 6 6 11-12\" pathLength=\"1\"/></svg></button>"},js:el => {
  flip(q(el, 'button'));
}},
{...{"id":"expand-arrows","cat":"icons","name":"Expand Arrows","ar":"تكبير الشاشة","how":"tap","css":"svg {\n  stroke-width: 4;\n}\nsvg * {\n  transition: 0.35s cubic-bezier(0.4, 0, 0.2, 1.2);\n}\nbutton {\n  border-radius: 28px;\n  padding: 10px;\n}\npath {\n  stroke-width: 5;\n}\n.a {\n  transform-origin: 34px 14px;\n}\n.b {\n  transform-origin: 14px 34px;\n}\n.on .a,\n.on .b {\n  transform: rotate(180deg);\n  stroke: var(--a);\n}","html":"<button aria-pressed=\"false\" aria-label=\"Expand Arrows\"><svg viewBox=\"0 0 48 48\" width=\"124\"><g class=\"a\"><path d=\"M28 20 40 8M30 8h10v10\"/></g><g class=\"b\"><path d=\"M20 28 8 40M8 30v10h10\"/></g></svg></button>"},js:el => {
  flip(q(el, 'button'));
}},
{...{"id":"eye-slash","cat":"icons","name":"Eye Slash","ar":"إخفاء العين","how":"tap","css":"svg {\n  stroke-width: 4;\n}\nsvg * {\n  transition: 0.35s cubic-bezier(0.4, 0, 0.2, 1.2);\n}\nbutton {\n  border-radius: 28px;\n  padding: 10px;\n}\ncircle {\n  fill: var(--a);\n  stroke: none;\n}\n.s,\n.g {\n  stroke-dasharray: 1 2;\n  stroke-dashoffset: 1.1;\n}\n.s {\n  stroke: var(--a);\n}\n.g {\n  stroke: var(--g);\n  stroke-width: 12;\n}\n.on .s,\n.on .g {\n  stroke-dashoffset: 0;\n}","html":"<button aria-pressed=\"false\" aria-label=\"Eye Slash\"><svg viewBox=\"0 0 48 48\" width=\"124\"><path d=\"M4 24s7-13 20-13 20 13 20 13-7 13-20 13S4 24 4 24Z\"/><circle cx=\"24\" cy=\"24\" r=\"6\"/><path class=\"g\" d=\"M9 6 39 42\" pathLength=\"1\"/><path class=\"s\" d=\"M9 6 39 42\" pathLength=\"1\"/></svg></button>"},js:el => {
  flip(q(el, 'button'));
}},
{...{"id":"filter-sliders","cat":"icons","name":"Filter Sliders","ar":"أدوات التصفية","how":"tap","css":"svg {\n  stroke-width: 4;\n}\nsvg * {\n  transition: 0.35s cubic-bezier(0.4, 0, 0.2, 1.2);\n}\nbutton {\n  border-radius: 28px;\n  padding: 10px;\n}\ncircle {\n  fill: var(--a);\n  stroke: var(--g);\n  stroke-width: 3;\n}\n.on .x {\n  transform: translateX(16px);\n}\n.on .y {\n  transform: translateX(-14px);\n}\n.on .z {\n  transform: translateX(12px);\n}","html":"<button aria-pressed=\"false\" aria-label=\"Filter sliders\"><svg viewBox=\"0 0 48 48\" width=\"124\"><path class=\"a\" d=\"M8 12H40\"/><path class=\"b\" d=\"M8 24H40\"/><path class=\"c\" d=\"M8 36H40\"/><circle class=\"x\" cx=\"16\" cy=\"12\" r=\"5\"/><circle class=\"y\" cx=\"32\" cy=\"24\" r=\"5\"/><circle class=\"z\" cx=\"20\" cy=\"36\" r=\"5\"/></svg></button>"},js:el => {
  flip(q(el, 'button'));
}},
{...{"id":"grid-to-list","cat":"icons","name":"Grid to List","ar":"شبكة إلى قائمة","how":"tap","css":"svg {\n  stroke-width: 4;\n}\nsvg * {\n  transition: 0.35s cubic-bezier(0.4, 0, 0.2, 1.2);\n}\nbutton {\n  border-radius: 28px;\n  padding: 10px;\n}\nrect {\n  stroke: none;\n  fill: var(--i);\n}\n.a,\n.d {\n  fill: var(--a);\n}\n.on rect {\n  height: 6px;\n  rx: 3px;\n}\n.on .a {\n  width: 32px;\n}\n.on .b {\n  x: 8px;\n  y: 17.5px;\n  width: 32px;\n}\n.on .c {\n  y: 26px;\n  width: 32px;\n}\n.on .d {\n  x: 8px;\n  y: 35px;\n  width: 32px;\n}\n.on .a {\n  y: 8px;\n}","html":"<button aria-pressed=\"false\" aria-label=\"Grid to List\"><svg viewBox=\"0 0 48 48\" width=\"124\"><rect class=\"a\" x=\"8\" y=\"8\" width=\"14\" height=\"14\" rx=\"4\"/><rect class=\"b\" x=\"26\" y=\"8\" width=\"14\" height=\"14\" rx=\"4\"/><rect class=\"c\" x=\"8\" y=\"26\" width=\"14\" height=\"14\" rx=\"4\"/><rect class=\"d\" x=\"26\" y=\"26\" width=\"14\" height=\"14\" rx=\"4\"/></svg></button>"},js:el => {
  flip(q(el, 'button'));
}},
{...{"id":"heart-fill","cat":"icons","name":"Heart Fill","ar":"ملء القلب","how":"tap","css":"svg {\n  stroke-width: 4;\n}\nsvg * {\n  transition: 0.35s cubic-bezier(0.4, 0, 0.2, 1.2);\n}\nbutton {\n  border-radius: 28px;\n  padding: 10px;\n}\n.f {\n  fill: var(--a);\n  stroke: none;\n  transition: transform 0.7s cubic-bezier(0.4, 0, 0.2, 1);\n}\n.on .f {\n  transform: translateY(-38px);\n}\n.on > svg {\n  animation: b 0.5s 0.45s;\n}\n@keyframes b {\n  40% {\n    transform: scale(1.18);\n  }\n}","html":"<button aria-pressed=\"false\" aria-label=\"Heart Fill\"><svg viewBox=\"0 0 48 48\" width=\"124\"><clipPath id=\"hc\"><path d=\"M24 41S7 31 7 18.500A9 9 0 0 1 24 14a9 9 0 0 1 17 4.500C41 31 24 41 24 41Z\"/></clipPath><g clip-path=\"url(#hc)\"><rect class=\"f\" x=\"4\" y=\"44\" width=\"40\" height=\"36\"/></g><path d=\"M24 41S7 31 7 18.500A9 9 0 0 1 24 14a9 9 0 0 1 17 4.500C41 31 24 41 24 41Z\"/></svg></button>"},js:el => {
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
{...{"id":"menu-to-arrow","cat":"icons","name":"Menu to Arrow","ar":"قائمة إلى سهم","how":"tap","css":"svg {\n  stroke-width: 4;\n}\nsvg * {\n  transition: 0.35s cubic-bezier(0.4, 0, 0.2, 1.2);\n}\nbutton {\n  border-radius: 28px;\n  padding: 10px;\n}\npath {\n  stroke-width: 5;\n}\n.on .a {\n  d: path(\"M8 24 20 12\");\n}\n.on .c {\n  d: path(\"M8 24 20 36\");\n}\n.on path {\n  stroke: var(--a);\n}","html":"<button aria-pressed=\"false\" aria-label=\"Menu to Arrow\"><svg viewBox=\"0 0 48 48\" width=\"124\"><path class=\"a\" d=\"M8 14H40\"/><path d=\"M8 24H40\"/><path class=\"c\" d=\"M8 34H40\"/></svg></button>"},js:el => {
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
{...{"id":"autogrow-note","cat":"inputs","name":"Autogrow Note","ar":"ملاحظة متمددة","how":"type","css":".paper {\n  width: 230px;\n  padding: 14px;\n  display: flex;\n  gap: 10px;\n  align-items: end;\n}\ntextarea {\n  flex: 1;\n  resize: none;\n  border: 0;\n  outline: 0;\n  background: none;\n  color: inherit;\n  font: inherit;\n  font-size: 16px;\n  overflow: hidden;\n  min-width: 0;\n}\ni {\n  width: 26px;\n  height: 26px;\n  flex: none;\n  border-radius: 50%;\n  background: conic-gradient(var(--a) calc(var(--v) * 360deg), var(--l) 0);\n}","html":"<div class=\"paper\"><textarea aria-label=\"Note\" rows=\"1\" maxlength=\"90\">Write more and I grow</textarea><i></i></div>"},js:el => {
  const t = q(el, 'textarea'),
    f = () => {
      t.style.height = 0;
      t.style.height = t.scrollHeight + 'px';
      q(el, 'i').style.setProperty('--v', t.value.length / 90);
    };
  t.oninput = f;
  f();
}},
{...{"id":"card-number","cat":"inputs","name":"Card Number","ar":"رقم البطاقة","how":"type","css":".fidget {\n  align-content: center;\n  gap: 12px;\n}\n.c {\n  width: 206px;\n  height: 112px;\n  border-radius: 16px;\n  background: var(--a);\n  color: var(--p);\n  padding: 16px;\n  display: grid;\n  align-content: space-between;\n}\ni {\n  width: 34px;\n  height: 25px;\n  border-radius: 6px;\n  background: var(--b);\n}\np {\n  font-size: 17px;\n  font-weight: 600;\n  letter-spacing: 0.03em;\n  font-variant-numeric: tabular-nums;\n  white-space: nowrap;\n}\ninput {\n  width: 206px;\n  height: 42px;\n  border-radius: 12px;\n  background: var(--p);\n  padding: 0 14px;\n}","html":"<div class=\"c\"><i></i><p>•••• •••• •••• ••••</p></div><input inputmode=\"numeric\" aria-label=\"Sample card number\" maxlength=\"19\" placeholder=\"Type any digits\">"},js:el => {
  q(el, 'input').oninput = e => {
    const v = e.target.value.replace(/\D/g, '').slice(0, 16);
    e.target.value = v.replace(/(.{4})(?=.)/g, '$1 ');
    q(el, 'p').textContent = v.padEnd(16, '•').replace(/(.{4})(?=.)/g, '$1 ');
  };
}},
{...{"id":"chip-filter","cat":"inputs","name":"Chip Filter","ar":"رقائق التصفية","how":"tap","css":"div {\n  display: flex;\n  flex-wrap: wrap;\n  gap: 8px;\n  width: 246px;\n  justify-content: center;\n}\nbutton {\n  height: 44px;\n  padding: 0 15px;\n  border-radius: 22px;\n  background: var(--p);\n  display: flex;\n  align-items: center;\n  font-weight: 600;\n  transition: 0.25s;\n}\ni {\n  width: 0;\n  overflow: hidden;\n  transition: 0.25s cubic-bezier(0.4, 0, 0.2, 1.4);\n}\n.on {\n  background: var(--a);\n  color: var(--p);\n}\n.on i {\n  width: 22px;\n}","html":"<div><button aria-pressed=\"false\"><i><svg viewBox=\"0 0 24 24\" width=\"16\" height=\"16\" aria-hidden=\"true\"><path d=\"m5 12.5 4.5 4.500L19 7.5\"/></svg></i>Coffee</button><button aria-pressed=\"false\"><i><svg viewBox=\"0 0 24 24\" width=\"16\" height=\"16\" aria-hidden=\"true\"><path d=\"m5 12.5 4.5 4.500L19 7.5\"/></svg></i>Tea</button><button aria-pressed=\"false\"><i><svg viewBox=\"0 0 24 24\" width=\"16\" height=\"16\" aria-hidden=\"true\"><path d=\"m5 12.5 4.5 4.500L19 7.5\"/></svg></i>Juice</button><button aria-pressed=\"false\"><i><svg viewBox=\"0 0 24 24\" width=\"16\" height=\"16\" aria-hidden=\"true\"><path d=\"m5 12.5 4.5 4.500L19 7.5\"/></svg></i>Water</button><button aria-pressed=\"false\"><i><svg viewBox=\"0 0 24 24\" width=\"16\" height=\"16\" aria-hidden=\"true\"><path d=\"m5 12.5 4.5 4.500L19 7.5\"/></svg></i>Milk</button></div>"},js:el => {
  qa(el, 'button').forEach(b => flip(b));
  qa(el, 'button')[0].click();
}},
{...{"id":"code-boxes","cat":"inputs","name":"Code Boxes","ar":"مربعات الرمز","how":"type","css":"div {\n  display: flex;\n  gap: 10px;\n}\ninput {\n  width: 50px;\n  height: 62px;\n  text-align: center;\n  font-size: 28px;\n  font-weight: 700;\n  border-radius: 14px;\n  background: var(--p);\n  border: 4px solid transparent;\n  transition: 0.2s;\n}\ninput:focus {\n  border-color: var(--a);\n  transform: translateY(-5px);\n}\n.ok input {\n  background: var(--a);\n  color: var(--p);\n  animation: j 0.5s calc(var(--n) * 70ms);\n}\n@keyframes j {\n  40% {\n    transform: translateY(-16px);\n  }\n}","html":"<div><input inputmode=\"numeric\" maxlength=\"1\" aria-label=\"Digit\"><input inputmode=\"numeric\" maxlength=\"1\" aria-label=\"Digit\"><input inputmode=\"numeric\" maxlength=\"1\" aria-label=\"Digit\"><input inputmode=\"numeric\" maxlength=\"1\" aria-label=\"Digit\"></div>"},js:el => {
  const f = qa(el, 'input'),
    d = q(el, 'div');
  f.forEach((x, i) => {
    x.style.setProperty('--n', i);
    x.oninput = () => {
      x.value = x.value.replace(/\D/g, '');
      if (x.value) f[i + 1]?.focus();
      d.classList.toggle(
        'ok',
        f.every(y => y.value),
      );
    };
    x.onkeydown = e => {
      if (e.key === 'Backspace' && !x.value) f[i - 1]?.focus();
    };
    x.onpaste = e => {
      e.preventDefault();
      [...e.clipboardData.getData('text').replace(/\D/g, '')].slice(0, 4).forEach((c, k) => (f[k].value = c));
      d.classList.toggle(
        'ok',
        f.every(y => y.value),
      );
    };
  });
}},
{...{"id":"color-swatches","cat":"inputs","name":"Color Swatches","ar":"عينات الألوان","how":"tap","css":".fidget {\n  background: color-mix(in srgb, var(--k, var(--g)) 35%, var(--p));\n  transition: background 0.4s;\n}\ndiv {\n  display: flex;\n  gap: 12px;\n}\nbutton {\n  width: 38px;\n  height: 38px;\n  border-radius: 50%;\n  background: var(--c);\n  transition: 0.3s cubic-bezier(0.4, 0, 0.2, 1.6);\n  box-shadow: 0 0 0 0 var(--c);\n}\n.on {\n  border-radius: 12px;\n  rotate: 45deg;\n  scale: 1.1;\n}","html":"<div><button aria-label=\"#ef4444\" style=\"--c:#ef4444\"></button><button aria-label=\"#f59e0b\" style=\"--c:#f59e0b\"></button><button aria-label=\"#22c55e\" style=\"--c:#22c55e\"></button><button aria-label=\"#0ea5e9\" style=\"--c:#0ea5e9\"></button><button aria-label=\"#8b5cf6\" style=\"--c:#8b5cf6\"></button></div>"},js:el => {
  pick(qa(el, 'button'), (n, b) => el.style.setProperty('--k', b.style.getPropertyValue('--c')), 3);
}},
{...{"id":"date-strip","cat":"inputs","name":"Date Strip","ar":"شريط التواريخ","how":"tap","css":"div {\n  display: flex;\n  gap: 7px;\n}\nbutton {\n  width: 46px;\n  height: 74px;\n  border-radius: 16px;\n  background: var(--p);\n  transition: 0.3s cubic-bezier(0.4, 0, 0.2, 1.5);\n}\ni {\n  font-size: 13px;\n  opacity: 0.7;\n}\nb {\n  font-size: 20px;\n}\n.on {\n  background: var(--a);\n  color: var(--p);\n  height: 92px;\n}\ndiv {\n  align-items: center;\n}","html":"<div><button><i>Sun</i><b>12</b></button><button><i>Mon</i><b>13</b></button><button><i>Tue</i><b>14</b></button><button><i>Wed</i><b>15</b></button><button><i>Thu</i><b>16</b></button></div>"},js:el => {
  pick(qa(el, 'button'), null, 2);
}},
{...{"id":"drop-zone","cat":"inputs","name":"Drop Zone","ar":"منطقة الإفلات","how":"drag","css":"label {\n  width: 230px;\n  height: 140px;\n  border-radius: 20px;\n  border: 4px dashed var(--i);\n  display: grid;\n  place-content: center;\n  justify-items: center;\n  gap: 10px;\n  transition: 0.25s;\n  cursor: pointer;\n  text-align: center;\n  padding: 0 12px;\n}\ninput {\n  position: absolute;\n  opacity: 0;\n  width: 1px;\n}\ni {\n  transition: 0.3s cubic-bezier(0.4, 0, 0.2, 1.6);\n}\nlabel:hover i,\n.ov i {\n  transform: translateY(-8px);\n}\n.ov {\n  background: var(--a);\n  color: var(--p);\n  scale: 1.04;\n  border-color: var(--p);\n}\nb {\n  overflow-wrap: anywhere;\n}","html":"<label><input type=\"file\" aria-label=\"Choose a file\"><i><svg viewBox=\"0 0 24 24\" width=\"34\" height=\"34\" aria-hidden=\"true\"><path d=\"M12 19V5m-6 6 6-6 6 6\"/></svg></i><b>Drop a file here</b></label>"},js:el => {
  const l = q(el, 'label'),
    t = q(el, 'b'),
    show = f => {
      if (f) t.textContent = f.name.slice(0, 40);
    };
  l.ondragover = e => {
    e.preventDefault();
    l.classList.add('ov');
  };
  l.ondragleave = () => l.classList.remove('ov');
  l.ondrop = e => {
    e.preventDefault();
    l.classList.remove('ov');
    show(e.dataTransfer.files[0]);
  };
  q(el, 'input').onchange = e => show(e.target.files[0]);
}},
{...{"id":"emoji-rating","cat":"inputs","name":"Emoji Rating","ar":"تقييم الوجوه","how":"tap","css":"div {\n  display: flex;\n  gap: 7px;\n}\nsvg {\n  stroke-width: 8;\n}\ncircle {\n  fill: var(--p);\n  stroke: none;\n  transition: 0.2s;\n}\nbutton {\n  transition: 0.3s cubic-bezier(0.4, 0, 0.2, 1.7);\n}\n.on {\n  transform: scale(1.3) translateY(-5px);\n  margin: 0 5px;\n}\n.on circle {\n  fill: var(--a);\n}\n.on path {\n  stroke: var(--p);\n}","html":"<div><button aria-label=\"1 of 5\"><svg viewBox=\"0 0 100 100\" width=\"42\"><circle cx=\"50\" cy=\"50\" r=\"44\"/><path d=\"M35 34v9M65 34v9M30 68Q50 48 70 68\"/></svg></button><button aria-label=\"2 of 5\"><svg viewBox=\"0 0 100 100\" width=\"42\"><circle cx=\"50\" cy=\"50\" r=\"44\"/><path d=\"M35 34v9M65 34v9M32 64Q50 56 68 64\"/></svg></button><button aria-label=\"3 of 5\"><svg viewBox=\"0 0 100 100\" width=\"42\"><circle cx=\"50\" cy=\"50\" r=\"44\"/><path d=\"M35 34v9M65 34v9M32 62H68\"/></svg></button><button aria-label=\"4 of 5\"><svg viewBox=\"0 0 100 100\" width=\"42\"><circle cx=\"50\" cy=\"50\" r=\"44\"/><path d=\"M35 34v9M65 34v9M32 58Q50 70 68 58\"/></svg></button><button aria-label=\"5 of 5\"><svg viewBox=\"0 0 100 100\" width=\"42\"><circle cx=\"50\" cy=\"50\" r=\"44\"/><path d=\"M35 34v9M65 34v9M30 55Q50 80 70 55\"/></svg></button></div>"},js:el => {
  pick(qa(el, 'button'), null, 3);
}},
{...{"id":"floating-label","cat":"inputs","name":"Floating Label","ar":"عنوان عائم","how":"type","css":"label {\n  position: relative;\n  width: 220px;\n  height: 58px;\n  background: var(--p);\n  border-radius: 14px;\n  overflow: hidden;\n  display: block;\n}\ninput {\n  position: absolute;\n  inset: 0;\n  padding: 20px 16px 4px;\n  font-size: 17px;\n  width: 100%;\n}\nb {\n  position: absolute;\n  left: 16px;\n  top: 18px;\n  font-weight: 500;\n  opacity: 0.65;\n  transition: 0.2s;\n  transform-origin: 0 0;\n  pointer-events: none;\n}\ni {\n  position: absolute;\n  left: 0;\n  bottom: 0;\n  height: 5px;\n  width: 100%;\n  background: var(--a);\n  transform: scaleX(0);\n  transition: 0.3s;\n}\ninput:is(:focus, :not(:placeholder-shown)) + b {\n  transform: translateY(-11px) scale(0.78);\n  opacity: 1;\n}\ninput:focus ~ i {\n  transform: none;\n}","html":"<label><input id=\"fl\" placeholder=\" \"><b>Full name</b><i></i></label>"},js:null},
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
{...{"id":"search-suggest","cat":"inputs","name":"Search Suggest","ar":"اقتراحات البحث","how":"type","css":".fidget {\n  align-items: start;\n  padding-top: 16px;\n}\n.paper {\n  width: 226px;\n  overflow: hidden;\n}\nlabel {\n  display: flex;\n  gap: 10px;\n  align-items: center;\n  padding: 0 14px;\n  height: 48px;\n}\ninput {\n  flex: 1;\n  font-size: 16px;\n}\nul {\n  list-style: none;\n  margin: 0;\n  padding: 0;\n  transition: height 0.3s;\n  overflow: hidden;\n}\nli {\n  height: 36px;\n  padding: 7px 14px 0 46px;\n  cursor: pointer;\n}\nli:hover {\n  background: var(--l);\n}\nmark {\n  background: none;\n  color: var(--a);\n  font-weight: 700;\n}","html":"<div class=\"paper\"><label><svg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" aria-hidden=\"true\"><path d=\"M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm5-2 4 4\"/></svg><input aria-label=\"Search fruit\" value=\"a\"></label><ul></ul></div>"},js:el => {
  const W = ['Apple', 'Apricot', 'Banana', 'Cherry', 'Date', 'Grape', 'Mango', 'Orange', 'Papaya', 'Peach'],
    i = q(el, 'input'),
    u = q(el, 'ul');
  const f = () => {
    const v = i.value.trim().toLowerCase(),
      m = v ? W.filter(w => w.toLowerCase().includes(v)).slice(0, 3) : [];
    u.style.height = m.length * 36 + 'px';
    u.replaceChildren(
      ...m.map(w => {
        const l = document.createElement('li'),
          k = document.createElement('mark'),
          p = w.toLowerCase().indexOf(v);
        k.textContent = w.slice(p, p + v.length);
        l.append(w.slice(0, p), k, w.slice(p + v.length));
        l.onclick = () => {
          i.value = w;
          f();
        };
        return l;
      }),
    );
  };
  i.oninput = f;
  f();
}},
{...{"id":"shake-on-error","cat":"inputs","name":"Shake on Error","ar":"اهتزاز الخطأ","how":"tap","css":".fidget {\n  align-content: center;\n  gap: 10px;\n}\nform {\n  display: flex;\n  background: var(--p);\n  border-radius: 16px;\n  padding: 5px;\n  border: 4px solid transparent;\n}\ninput {\n  width: 158px;\n  padding: 0 12px;\n  font-size: 16px;\n}\n.btn {\n  padding: 0 14px;\n  background: var(--a);\n}\n.no {\n  border-color: #e5484d;\n  animation: s 0.4s;\n}\np {\n  min-height: 20px;\n  font-weight: 600;\n}\n@keyframes s {\n  20%,\n  60% {\n    transform: translateX(-9px);\n  }\n  40%,\n  80% {\n    transform: translateX(9px);\n  }\n}","html":"<form novalidate><input aria-label=\"Email\" placeholder=\"Email\"><button class=\"btn\"><svg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" aria-hidden=\"true\"><path d=\"M4 12h16m-6-6 6 6-6 6\"/></svg></button></form><p aria-live=\"polite\"> </p>"},js:el => {
  const f = q(el, 'form');
  f.onsubmit = e => {
    e.preventDefault();
    const ok = /^\S+@\S+\.\S+$/.test(q(f, 'input').value);
    f.classList.remove('no');
    f.offsetWidth;
    f.classList.toggle('no', !ok);
    q(el, 'p').textContent = ok ? 'Looks good' : 'That is not an email yet';
  };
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
{...{"id":"size-picker","cat":"inputs","name":"Size Picker","ar":"اختيار المقاس","how":"tap","css":".fidget {\n  align-content: center;\n  gap: 14px;\n}\ndiv {\n  display: flex;\n  gap: 8px;\n}\nbutton {\n  width: 46px;\n  height: 46px;\n  border-radius: 13px;\n  background: var(--p);\n  font-weight: 700;\n}\n.on {\n  background: var(--i);\n  color: var(--p);\n}\nsvg {\n  stroke: none;\n  transition: 0.4s cubic-bezier(0.4, 0, 0.2, 1.6);\n  transform: scale(var(--s));\n  height: 92px;\n}\npath {\n  fill: var(--a);\n}","html":"<div><button>S</button><button>M</button><button>L</button><button>XL</button></div><svg viewBox=\"0 0 100 90\" width=\"100\"><path d=\"M34 8 12 20l8 20 9-4v44h42V36l9 4 8-20L66 8c-6 9-26 9-32 0Z\"/></svg>"},js:el => {
  pick(qa(el, 'button'), n => q(el, 'svg').style.setProperty('--s', 0.66 + n * 0.13), 1);
}},
{...{"id":"slot-date","cat":"inputs","name":"Slot Date","ar":"تاريخ دوار","how":"tap","css":".fidget {\n  align-content: center;\n  gap: 16px;\n}\ndiv {\n  display: flex;\n  gap: 8px;\n}\nspan {\n  height: 62px;\n  width: 70px;\n  overflow: hidden;\n  border-radius: 14px;\n  background: var(--p);\n}\ni {\n  white-space: pre;\n  line-height: 62px;\n  font-size: 23px;\n  font-weight: 700;\n  text-align: center;\n  transition: transform 1.2s cubic-bezier(0.2, 0.8, 0.2, 1.03);\n}","html":"<div><span><i></i></span><span><i></i></span><span><i></i></span></div><button class=\"btn\">Pick for me</button>"},js:el => {
  const L = [
      Array.from({ length: 28 }, (_, i) => i + 1),
      ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
      [2027, 2028, 2029, 2030],
    ],
    r = qa(el, 'i');
  r.forEach((x, k) => (x.textContent = L[k].join('\n')));
  const go = () =>
    r.forEach((x, k) => {
      x.style.transitionDelay = k * 0.12 + 's';
      x.style.transform = `translateY(${-62 * Math.floor(rnd(0, L[k].length))}px)`;
    });
  q(el, '.btn').onclick = go;
  r[0].style.transform = 'translateY(-744px)';
}},
{...{"id":"star-pop","cat":"inputs","name":"Star Pop","ar":"نجوم قافزة","how":"tap","css":"div {\n  display: flex;\n  gap: 3px;\n}\nbutton {\n  color: var(--i);\n}\nsvg {\n  transition: 0.25s;\n}\n.u svg {\n  fill: var(--a);\n  color: var(--a);\n  animation: s 0.45s calc(var(--n) * 60ms) both cubic-bezier(0.4, 0, 0.2, 1.5);\n}\n@keyframes s {\n  from {\n    transform: scale(0) rotate(-140deg);\n  }\n}","html":"<div><button><svg viewBox=\"0 0 24 24\" width=\"40\" height=\"40\" aria-hidden=\"true\"><path d=\"m12 3 2.7 5.8 6.3.8-4.6 4.4 1.2 6.300L12 17.2 6.4 20.3 7.6 14 3 9.600l6.3-.8Z\"/></svg></button><button><svg viewBox=\"0 0 24 24\" width=\"40\" height=\"40\" aria-hidden=\"true\"><path d=\"m12 3 2.7 5.8 6.3.8-4.6 4.4 1.2 6.300L12 17.2 6.4 20.3 7.6 14 3 9.600l6.3-.8Z\"/></svg></button><button><svg viewBox=\"0 0 24 24\" width=\"40\" height=\"40\" aria-hidden=\"true\"><path d=\"m12 3 2.7 5.8 6.3.8-4.6 4.4 1.2 6.300L12 17.2 6.4 20.3 7.6 14 3 9.600l6.3-.8Z\"/></svg></button><button><svg viewBox=\"0 0 24 24\" width=\"40\" height=\"40\" aria-hidden=\"true\"><path d=\"m12 3 2.7 5.8 6.3.8-4.6 4.4 1.2 6.300L12 17.2 6.4 20.3 7.6 14 3 9.600l6.3-.8Z\"/></svg></button><button><svg viewBox=\"0 0 24 24\" width=\"40\" height=\"40\" aria-hidden=\"true\"><path d=\"m12 3 2.7 5.8 6.3.8-4.6 4.4 1.2 6.300L12 17.2 6.4 20.3 7.6 14 3 9.600l6.3-.8Z\"/></svg></button></div>"},js:el => {
  const b = qa(el, 'button'),
    go = n =>
      b.forEach((x, i) => {
        x.style.setProperty('--n', i);
        x.classList.remove('u');
        x.offsetWidth;
        x.classList.toggle('u', i <= n);
      });
  b.forEach((x, i) => {
    x.setAttribute('aria-label', `${i + 1} stars`);
    x.onclick = () => go(i);
  });
  go(2);
}},
{...{"id":"stepper-reel","cat":"inputs","name":"Stepper Reel","ar":"عداد دوار","how":"tap","css":"div {\n  display: flex;\n  align-items: center;\n  background: var(--p);\n  border-radius: 18px;\n  padding: 6px;\n}\nbutton {\n  width: 50px;\n  height: 50px;\n  border-radius: 13px;\n  background: var(--a);\n  color: var(--p);\n  font-size: 26px;\n}\nbutton:active {\n  scale: 0.9;\n}\nspan {\n  width: 66px;\n  height: 50px;\n  overflow: hidden;\n  position: relative;\n}\ni {\n  position: absolute;\n  inset: 0;\n  display: grid;\n  place-items: center;\n  font-size: 26px;\n  font-weight: 700;\n}","html":"<div><button aria-label=\"Less\">−</button><span><i>2</i></span><button aria-label=\"More\">+</button></div>"},js:el => {
  let v = 2;
  const s = q(el, 'span');
  qa(el, 'button').forEach(
    (b, k) =>
      (b.onclick = () => {
        const d = k ? 1 : -1;
        if (v + d < 0 || v + d > 99) return;
        v += d;
        const o = s.lastElementChild,
          n = document.createElement('i'),
          t = { duration: calm() ? 1 : 260, easing: 'cubic-bezier(.4,0,.2,1.3)' };
        n.textContent = v;
        s.replaceChildren(o, n);
        o.animate([{ transform: 'none' }, { transform: `translateY(${-d * 50}px)` }], t).onfinish = () =>
          o.remove();
        n.animate([{ transform: `translateY(${d * 50}px)` }, { transform: 'none' }], t);
      }),
  );
}},
{...{"id":"strength-bar","cat":"inputs","name":"Strength Bar","ar":"قوة كلمة المرور","how":"type","css":"div {\n  width: 220px;\n}\ninput {\n  width: 100%;\n  height: 50px;\n  border-radius: 14px;\n  background: var(--p);\n  padding: 0 16px;\n  font-size: 16px;\n}\nspan {\n  display: flex;\n  gap: 6px;\n  margin: 12px 0 8px;\n}\ni {\n  flex: 1;\n  height: 9px;\n  border-radius: 5px;\n  background: var(--l);\n  transition: 0.3s;\n}\ni.u {\n  background: var(--c);\n}\np {\n  font-weight: 600;\n}","html":"<div><input aria-label=\"New password\" placeholder=\"Try a password\"><span><i style=\"--n:0\"></i><i style=\"--n:1\"></i><i style=\"--n:2\"></i><i style=\"--n:3\"></i></span><p>Too short</p></div>"},js:el => {
  q(el, 'input').oninput = e => {
    const v = e.target.value,
      n = v.length < 6 ? +!!v : 1 + /[A-Z]/.test(v) + /\d/.test(v) + (/\W/.test(v) || v.length > 13);
    el.style.setProperty('--c', ['', '#e5484d', '#f59e0b', '#84b816', '#16a34a'][n]);
    qa(el, 'i').forEach((x, i) => x.classList.toggle('u', i < n));
    q(el, 'p').textContent = ['Too short', 'Weak', 'Fair', 'Good', 'Strong'][n];
  };
}},
{...{"id":"tag-input","cat":"inputs","name":"Tag Input","ar":"إدخال الوسوم","how":"type","css":"div {\n  width: 246px;\n  min-height: 60px;\n  background: var(--p);\n  border-radius: 16px;\n  padding: 9px;\n  display: flex;\n  flex-wrap: wrap;\n  gap: 7px;\n}\nbutton {\n  height: 38px;\n  padding: 0 13px;\n  border-radius: 10px;\n  background: var(--a);\n  color: var(--p);\n  font-weight: 600;\n  animation: p 0.3s cubic-bezier(0.4, 0, 0.2, 1.6);\n}\nbutton::after {\n  content: \"×\";\n  margin-left: 7px;\n}\ninput {\n  height: 38px;\n  flex: 1;\n  min-width: 120px;\n  padding: 0 6px;\n}\n@keyframes p {\n  from {\n    transform: scale(0);\n  }\n}","html":"<div><button>design</button><button>motion</button><input aria-label=\"Add tag\" placeholder=\"Add, then Enter\"></div>"},js:el => {
  const d = q(el, 'div'),
    i = q(el, 'input');
  d.onclick = e => {
    if (e.target.tagName === 'BUTTON') e.target.remove();
    i.focus();
  };
  i.onkeydown = e => {
    if (e.key === 'Enter' && i.value.trim()) {
      const b = document.createElement('button');
      b.textContent = i.value.trim();
      i.before(b);
      i.value = '';
    }
    if (e.key === 'Backspace' && !i.value) i.previousElementSibling?.remove();
  };
}},
{...{"id":"transfer-pairs","cat":"inputs","name":"Transfer Pairs","ar":"نقل العناصر","how":"tap","css":"div {\n  display: flex;\n  gap: 12px;\n}\nspan {\n  width: 116px;\n  height: 158px;\n  border-radius: 16px;\n  background: var(--p);\n  padding: 8px;\n  display: grid;\n  gap: 6px;\n  align-content: start;\n}\nbutton {\n  height: 42px;\n  border-radius: 10px;\n  background: var(--b);\n  color: var(--i);\n  font-weight: 600;\n  width: 100px;\n}\nspan + span {\n  background: var(--a);\n}","html":"<div><span></span><span></span></div>"},js:el => {
  const s = qa(el, 'span');
  ['Mint', 'Basil', 'Thyme'].forEach((t, i) => {
    const b = document.createElement('button');
    b.textContent = t;
    s[+(i > 1)].append(b);
    b.onclick = () => {
      const o = b.getBoundingClientRect(),
        z = at(b, { clientX: 0, clientY: 0 }).z;
      s[+(b.parentNode === s[0])].append(b);
      const n = b.getBoundingClientRect();
      if (!calm())
        b.animate(
          [{ transform: `translate(${(o.x - n.x) / z}px,${(o.y - n.y) / z}px)` }, { transform: 'none' }],
          { duration: 380, easing: 'cubic-bezier(.4,0,.2,1.2)' },
        );
    };
  });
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
{...{"id":"abacus","cat":"loaders","name":"Abacus","ar":"معداد","how":"watch","css":".load {\n  border: solid var(--i);\n  border-width: 0 7px;\n  border-radius: 6px;\n  padding: 6px 0;\n  display: grid;\n  gap: 9px;\n  width: 170px;\n}\nb {\n  display: flex;\n  height: 24px;\n  background: linear-gradient(var(--l) 0 0) 50%/100% 4px no-repeat;\n}\ni {\n  width: 21px;\n  height: 24px;\n  border-radius: 8px;\n  background: var(--a);\n  animation: a 2.6s calc(0.45s - var(--n) * 0.12s) infinite both cubic-bezier(0.6, 0, 0.2, 1);\n}\nb:nth-child(2) i {\n  background: var(--b);\n  animation-duration: 3.2s;\n}\n@keyframes a {\n  0%,\n  15% {\n    transform: none;\n  }\n  45%,\n  60% {\n    transform: translateX(72px);\n  }\n  90%,\n  100% {\n    transform: none;\n  }\n}","html":"<div class=\"load\" role=\"status\" aria-label=\"Loading\"><b style=\"--n:0\"><i style=\"--n:0\"></i><i style=\"--n:1\"></i><i style=\"--n:2\"></i><i style=\"--n:3\"></i></b><b style=\"--n:1\"><i style=\"--n:0\"></i><i style=\"--n:1\"></i><i style=\"--n:2\"></i><i style=\"--n:3\"></i></b><b style=\"--n:2\"><i style=\"--n:0\"></i><i style=\"--n:1\"></i><i style=\"--n:2\"></i><i style=\"--n:3\"></i></b></div>"},js:null},
{...{"id":"arc-trio","cat":"loaders","name":"Arc Trio","ar":"أقواس ثلاثة","how":"watch","css":".load {\n  width: 110px;\n  height: 110px;\n  position: relative;\n}\ni {\n  position: absolute;\n  inset: calc(var(--n) * 17px);\n  border-radius: 50%;\n  border: 9px solid transparent;\n  border-top-color: var(--a);\n  border-right-color: var(--a);\n  animation: r calc(1.1s + var(--n) * 0.4s) linear infinite;\n}\ni:nth-child(2) {\n  border-top-color: var(--i);\n  border-right-color: var(--i);\n  animation-direction: reverse;\n}\ni:nth-child(3) {\n  border-top-color: var(--b);\n}\n@keyframes r {\n  to {\n    transform: rotate(360deg);\n  }\n}","html":"<div class=\"load\" role=\"status\" aria-label=\"Loading\"><i style=\"--n:0\"></i><i style=\"--n:1\"></i><i style=\"--n:2\"></i></div>"},js:null},
{...{"id":"balloon-breath","cat":"loaders","name":"Balloon Breath","ar":"تنفس","how":"watch","css":".load {\n  width: 120px;\n  height: 120px;\n  display: grid;\n  place-items: center;\n}\ni,\nb {\n  grid-area: 1/1;\n}\ni {\n  width: 110px;\n  height: 110px;\n  border-radius: 50%;\n  background: var(--a);\n  opacity: 0.35;\n  animation: b 4s infinite alternate ease-in-out;\n}\ni + i {\n  animation-delay: 0.35s;\n  opacity: 1;\n  scale: 0.75;\n}\nb {\n  color: var(--p);\n  z-index: 1;\n}\n@keyframes b {\n  from {\n    transform: scale(0.72);\n  }\n  to {\n    transform: scale(1.2);\n  }\n}","html":"<div class=\"load\" role=\"status\" aria-label=\"Loading\"><i></i><i></i><b>Breathe</b></div>"},js:null},
{...{"id":"bookworm","cat":"loaders","name":"Bookworm","ar":"دودة الكتب","how":"watch","css":".load {\n  display: flex;\n  margin-top: 14px;\n}\ni {\n  width: 30px;\n  height: 30px;\n  margin-left: -5px;\n  border-radius: 50%;\n  background: var(--a);\n  animation: w 0.9s calc(var(--n) * -0.13s) infinite alternate ease-in-out;\n}\ni:nth-child(even) {\n  background: color-mix(in srgb, var(--a) 75%, #000);\n}\ni:last-child {\n  background: radial-gradient(circle at 70% 38%, var(--i) 0 3px, transparent 4px), var(--a);\n  width: 36px;\n  height: 36px;\n  margin-top: -4px;\n}\n@keyframes w {\n  from {\n    transform: translateY(-13px);\n  }\n  to {\n    transform: translateY(11px);\n  }\n}","html":"<div class=\"load\" role=\"status\" aria-label=\"Loading\"><i style=\"--n:0\"></i><i style=\"--n:1\"></i><i style=\"--n:2\"></i><i style=\"--n:3\"></i><i style=\"--n:4\"></i></div>"},js:null},
{...{"id":"bouncing-trio","cat":"loaders","name":"Bouncing Trio","ar":"ثلاثي نطاط","how":"watch","css":".load {\n  display: flex;\n  gap: 12px;\n}\ni {\n  width: 24px;\n  height: 24px;\n  border-radius: 50%;\n  background: var(--a);\n  animation: b 0.55s calc(var(--n) * 0.13s) infinite alternate cubic-bezier(0.3, 0, 0.6, 1);\n}\n@keyframes b {\n  from {\n    transform: translateY(20px) scale(1.2, 0.8);\n  }\n  to {\n    transform: translateY(-24px);\n  }\n}","html":"<div class=\"load\" role=\"status\" aria-label=\"Loading\"><i style=\"--n:0\"></i><i style=\"--n:1\"></i><i style=\"--n:2\"></i></div>"},js:null},
{...{"id":"brick-shuffle","cat":"loaders","name":"Brick Shuffle","ar":"خلط الطوب","how":"watch","css":".load {\n  width: 76px;\n  height: 76px;\n  position: relative;\n}\ni {\n  position: absolute;\n  width: 34px;\n  height: 34px;\n  border-radius: 8px;\n  background: var(--a);\n  animation: m 2.4s calc(var(--n) * -0.8s) infinite cubic-bezier(0.6, 0, 0.2, 1);\n}\ni + i {\n  background: var(--i);\n}\ni + i + i {\n  background: var(--b);\n}\n@keyframes m {\n  0%,\n  8% {\n    transform: none;\n  }\n  25%,\n  33% {\n    transform: translate(42px);\n  }\n  50%,\n  58% {\n    transform: translate(42px, 42px);\n  }\n  75%,\n  83% {\n    transform: translateY(42px);\n  }\n}","html":"<div class=\"load\" role=\"status\" aria-label=\"Loading\"><i style=\"--n:0\"></i><i style=\"--n:1\"></i><i style=\"--n:2\"></i></div>"},js:null},
{...{"id":"coffee-fill","cat":"loaders","name":"Coffee Fill","ar":"فنجان يمتلئ","how":"watch","css":"svg {\n  stroke-width: 5;\n}\n.f {\n  fill: var(--a);\n  stroke: none;\n  animation: f 2.4s infinite cubic-bezier(0.4, 0, 0.2, 1);\n}\n.s {\n  stroke: var(--a);\n  animation: u 1.2s infinite;\n}\n@keyframes f {\n  0% {\n    transform: translateY(44px);\n  }\n  70%,\n  100% {\n    transform: translateY(6px);\n  }\n}\n@keyframes u {\n  0% {\n    opacity: 0;\n    transform: translateY(5px);\n  }\n  50% {\n    opacity: 1;\n  }\n  100% {\n    opacity: 0;\n    transform: translateY(-6px);\n  }\n}","html":"<div class=\"load\" role=\"status\" aria-label=\"Loading\"><svg viewBox=\"0 0 90 80\" width=\"116\"><clipPath id=\"cp\"><path d=\"M12 28h52v24a18 18 0 0 1-18 18H30a18 18 0 0 1-18-18Z\"/></clipPath><rect clip-path=\"url(#cp)\" class=\"f\" x=\"10\" y=\"28\" width=\"56\" height=\"44\"/><path d=\"M12 28h52v24a18 18 0 0 1-18 18H30a18 18 0 0 1-18-18ZM64 34h7a9 9 0 0 1 0 18h-7\"/><path class=\"s\" d=\"M28 18q-5-5 0-10M40 18q-5-5 0-10M52 18q-5-5 0-10\"/></svg></div>"},js:null},
{...{"id":"coin-spin","cat":"loaders","name":"Coin Spin","ar":"دوران العملة","how":"watch","css":".load {\n  perspective: 300px;\n}\ni {\n  width: 80px;\n  height: 80px;\n  border-radius: 50%;\n  background: var(--b);\n  border: 8px solid var(--a);\n  color: var(--i);\n  display: grid;\n  place-items: center;\n  animation: c 1.6s infinite cubic-bezier(0.4, 0, 0.6, 1);\n}\nb {\n  width: 60px;\n  height: 9px;\n  border-radius: 50%;\n  background: var(--l);\n  margin: 14px auto 0;\n  animation: s 0.8s infinite alternate ease-in;\n}\n@keyframes c {\n  to {\n    transform: rotateY(360deg);\n  }\n}\n@keyframes s {\n  to {\n    transform: scaleX(0.2);\n  }\n}","html":"<div class=\"load\" role=\"status\" aria-label=\"Loading\"><i><svg viewBox=\"0 0 24 24\" width=\"34\" height=\"34\" aria-hidden=\"true\"><path d=\"m12 3 2.7 5.8 6.3.8-4.6 4.4 1.2 6.300L12 17.2 6.4 20.3 7.6 14 3 9.600l6.3-.8Z\"/></svg></i><b></b></div>"},js:null},
{...{"id":"conveyor","cat":"loaders","name":"Conveyor","ar":"سير ناقل","how":"watch","css":".load {\n  width: 190px;\n  overflow: hidden;\n}\nspan {\n  display: flex;\n  gap: 14px;\n  animation: c 1s linear infinite;\n  margin-left: -44px;\n}\ni {\n  width: 36px;\n  height: 36px;\n  flex: none;\n  border-radius: 8px;\n  background: var(--a);\n}\ni:nth-child(1n) {\n  box-shadow: inset 0 9px 0 color-mix(in srgb, var(--a) 70%, #000);\n}\nb {\n  height: 16px;\n  border-radius: 8px;\n  margin-top: 3px;\n  background:\n    radial-gradient(circle, var(--p) 3px, transparent 4px) 0/25px 16px,\n    var(--i);\n  animation: g 1s linear infinite;\n}\n@keyframes c {\n  to {\n    transform: translateX(50px);\n  }\n}\n@keyframes g {\n  to {\n    background-position:\n      50px 0,\n      0;\n  }\n}","html":"<div class=\"load\" role=\"status\" aria-label=\"Loading\"><span><i style=\"--n:0\"></i><i style=\"--n:1\"></i><i style=\"--n:2\"></i><i style=\"--n:3\"></i><i style=\"--n:4\"></i></span><b></b></div>"},js:null},
{...{"id":"cube-grid-flip","cat":"loaders","name":"Cube Grid Flip","ar":"شبكة مقلوبة","how":"watch","css":".load {\n  display: grid;\n  grid-template-columns: repeat(3, 28px);\n  gap: 4px;\n  perspective: 200px;\n}\ni {\n  height: 28px;\n  border-radius: 6px;\n  background: var(--a);\n  animation: f 1.8s calc(var(--n) * 0.09s) infinite;\n}\n@keyframes f {\n  0%,\n  40% {\n    transform: none;\n  }\n  70% {\n    transform: rotateY(180deg);\n    background: var(--i);\n  }\n  100% {\n    transform: rotateY(360deg);\n  }\n}","html":"<div class=\"load\" role=\"status\" aria-label=\"Loading\"><i style=\"--n:0\"></i><i style=\"--n:1\"></i><i style=\"--n:2\"></i><i style=\"--n:3\"></i><i style=\"--n:4\"></i><i style=\"--n:5\"></i><i style=\"--n:6\"></i><i style=\"--n:7\"></i><i style=\"--n:8\"></i></div>"},js:null},
{...{"id":"dash-clock","cat":"loaders","name":"Dash Clock","ar":"ساعة الشرطات","how":"watch","css":".load {\n  width: 92px;\n  height: 92px;\n  position: relative;\n}\ni {\n  position: absolute;\n  left: 41px;\n  top: 0;\n  width: 10px;\n  height: 27px;\n  border-radius: 5px;\n  background: var(--a);\n  transform-origin: 50% 46px;\n  transform: rotate(calc(var(--n) * 30deg));\n  animation: f 1.2s calc(var(--n) * 0.1s - 1.2s) infinite;\n}\n@keyframes f {\n  from {\n    opacity: 1;\n  }\n  to {\n    opacity: 0.12;\n  }\n}","html":"<div class=\"load\" role=\"status\" aria-label=\"Loading\"><i style=\"--n:0\"></i><i style=\"--n:1\"></i><i style=\"--n:2\"></i><i style=\"--n:3\"></i><i style=\"--n:4\"></i><i style=\"--n:5\"></i><i style=\"--n:6\"></i><i style=\"--n:7\"></i><i style=\"--n:8\"></i><i style=\"--n:9\"></i><i style=\"--n:10\"></i><i style=\"--n:11\"></i></div>"},js:null},
{...{"id":"domino-fall","cat":"loaders","name":"Domino Fall","ar":"سقوط الدومينو","how":"watch","css":".load {\n  display: flex;\n  gap: 11px;\n}\ni {\n  width: 11px;\n  height: 62px;\n  border-radius: 4px;\n  background: var(--a);\n  transform-origin: 100% 100%;\n  animation: f 2.4s calc(var(--n) * 0.1s) infinite cubic-bezier(0.5, 0, 0.8, 0.6);\n}\n@keyframes f {\n  0%,\n  5% {\n    transform: none;\n  }\n  25%,\n  60% {\n    transform: rotate(68deg);\n  }\n  80%,\n  100% {\n    transform: none;\n  }\n}","html":"<div class=\"load\" role=\"status\" aria-label=\"Loading\"><i style=\"--n:0\"></i><i style=\"--n:1\"></i><i style=\"--n:2\"></i><i style=\"--n:3\"></i><i style=\"--n:4\"></i><i style=\"--n:5\"></i><i style=\"--n:6\"></i></div>"},js:null},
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
{...{"id":"equalizer","cat":"loaders","name":"Equalizer","ar":"معادل صوتي","how":"watch","css":".load {\n  display: flex;\n  gap: 7px;\n  height: 80px;\n  align-items: center;\n}\ni {\n  width: 11px;\n  height: 100%;\n  border-radius: 6px;\n  background: var(--a);\n  animation: e 0.8s calc(var(--n) * -0.23s) infinite alternate ease-in-out;\n}\n@keyframes e {\n  from {\n    transform: scaleY(0.15);\n  }\n}","html":"<div class=\"load\" role=\"status\" aria-label=\"Loading\"><i style=\"--n:0\"></i><i style=\"--n:1\"></i><i style=\"--n:2\"></i><i style=\"--n:3\"></i><i style=\"--n:4\"></i><i style=\"--n:5\"></i><i style=\"--n:6\"></i></div>"},js:null},
{...{"id":"fish-tank","cat":"loaders","name":"Fish Tank","ar":"حوض السمك","how":"watch","css":".load {\n  width: 200px;\n  height: 110px;\n  border-radius: 20px;\n  border: 5px solid var(--i);\n  border-top: 0;\n  background: color-mix(in srgb, var(--a) 25%, transparent);\n  position: relative;\n  overflow: hidden;\n}\nsvg {\n  position: absolute;\n  top: 34px;\n  left: 62px;\n  stroke: none;\n  fill: var(--a);\n  animation: s 4s infinite ease-in-out;\n}\ncircle {\n  fill: var(--i);\n}\ni {\n  position: absolute;\n  bottom: -12px;\n  left: calc(40px + var(--n) * 48px);\n  width: 11px;\n  height: 11px;\n  border-radius: 50%;\n  border: 3px solid var(--p);\n  animation: b 2.2s calc(var(--n) * 0.7s) infinite;\n}\n@keyframes s {\n  0%,\n  100% {\n    transform: translateX(-66px) scaleX(-1);\n  }\n  45% {\n    transform: translateX(66px) scaleX(-1);\n  }\n  50% {\n    transform: translateX(66px);\n  }\n  95% {\n    transform: translateX(-66px);\n  }\n}\n@keyframes b {\n  to {\n    transform: translateY(-120px);\n  }\n}","html":"<div class=\"load\" role=\"status\" aria-label=\"Loading\"><svg viewBox=\"0 0 60 36\" width=\"66\"><path d=\"M4 18c8-15 28-17 38-2l13-10v24L42 20C32 35 12 33 4 18Z\"/><circle cx=\"17\" cy=\"15\" r=\"3\"/></svg><i style=\"--n:0\"></i><i style=\"--n:1\"></i><i style=\"--n:2\"></i></div>"},js:null},
{...{"id":"gear-mesh","cat":"loaders","name":"Gear Mesh","ar":"تروس متشابكة","how":"watch","css":".load {\n  display: flex;\n  align-items: start;\n}\nsvg {\n  stroke: none;\n  fill: var(--a);\n  animation: r 4s linear infinite;\n}\n.b {\n  fill: var(--i);\n  margin: 52px 0 0 -23px;\n  animation-direction: reverse;\n  rotate: 22deg;\n}\n.load {\n  margin-top: -46px;\n}\n.h {\n  fill: var(--g);\n}\n@keyframes r {\n  to {\n    transform: rotate(360deg);\n  }\n}","html":"<div class=\"load\" role=\"status\" aria-label=\"Loading\"><svg class=\"a\" viewBox=\"-50 -50 100 100\" width=\"84\"><g><rect x=\"-9\" y=\"-48\" width=\"18\" height=\"24\" rx=\"4\" transform=\"rotate(0)\"/><rect x=\"-9\" y=\"-48\" width=\"18\" height=\"24\" rx=\"4\" transform=\"rotate(45)\"/><rect x=\"-9\" y=\"-48\" width=\"18\" height=\"24\" rx=\"4\" transform=\"rotate(90)\"/><rect x=\"-9\" y=\"-48\" width=\"18\" height=\"24\" rx=\"4\" transform=\"rotate(135)\"/><rect x=\"-9\" y=\"-48\" width=\"18\" height=\"24\" rx=\"4\" transform=\"rotate(180)\"/><rect x=\"-9\" y=\"-48\" width=\"18\" height=\"24\" rx=\"4\" transform=\"rotate(225)\"/><rect x=\"-9\" y=\"-48\" width=\"18\" height=\"24\" rx=\"4\" transform=\"rotate(270)\"/><rect x=\"-9\" y=\"-48\" width=\"18\" height=\"24\" rx=\"4\" transform=\"rotate(315)\"/><circle r=\"34\"/></g><circle class=\"h\" r=\"12\"/></svg><svg class=\"b\" viewBox=\"-50 -50 100 100\" width=\"84\"><g><rect x=\"-9\" y=\"-48\" width=\"18\" height=\"24\" rx=\"4\" transform=\"rotate(0)\"/><rect x=\"-9\" y=\"-48\" width=\"18\" height=\"24\" rx=\"4\" transform=\"rotate(45)\"/><rect x=\"-9\" y=\"-48\" width=\"18\" height=\"24\" rx=\"4\" transform=\"rotate(90)\"/><rect x=\"-9\" y=\"-48\" width=\"18\" height=\"24\" rx=\"4\" transform=\"rotate(135)\"/><rect x=\"-9\" y=\"-48\" width=\"18\" height=\"24\" rx=\"4\" transform=\"rotate(180)\"/><rect x=\"-9\" y=\"-48\" width=\"18\" height=\"24\" rx=\"4\" transform=\"rotate(225)\"/><rect x=\"-9\" y=\"-48\" width=\"18\" height=\"24\" rx=\"4\" transform=\"rotate(270)\"/><rect x=\"-9\" y=\"-48\" width=\"18\" height=\"24\" rx=\"4\" transform=\"rotate(315)\"/><circle r=\"34\"/></g><circle class=\"h\" r=\"12\"/></svg></div>"},js:null},
{...{"id":"heartbeat-line","cat":"loaders","name":"Heartbeat Line","ar":"نبض القلب","how":"watch","css":"path {\n  stroke: var(--l);\n  stroke-width: 7;\n}\n.v {\n  stroke: var(--a);\n  stroke-dasharray: 24 100;\n  stroke-dashoffset: 24;\n  animation: h 1.7s infinite cubic-bezier(0.4, 0.2, 0.6, 0.8);\n}\n@keyframes h {\n  to {\n    stroke-dashoffset: -100;\n  }\n}","html":"<div class=\"load\" role=\"status\" aria-label=\"Loading\"><svg viewBox=\"0 0 180 70\" width=\"210\"><path d=\"M4 36h46l9-14 13 32 14-48 13 44 8-14h69\"/><path class=\"v\" pathLength=\"100\" d=\"M4 36h46l9-14 13 32 14-48 13 44 8-14h69\"/></svg></div>"},js:null},
{...{"id":"hourglass","cat":"loaders","name":"Hourglass","ar":"ساعة رملية","how":"watch","css":"svg {\n  animation: t 3s infinite cubic-bezier(0.6, 0, 0.2, 1);\n}\n.s {\n  fill: var(--a);\n  stroke: none;\n  transform-origin: 30px 38px;\n  animation: d 3s infinite linear;\n}\n.u {\n  transform-origin: 30px 70px;\n  animation-name: f;\n}\n@keyframes t {\n  0%,\n  80% {\n    transform: none;\n  }\n  100% {\n    transform: rotate(180deg);\n  }\n}\n@keyframes d {\n  0% {\n    transform: none;\n  }\n  78%,\n  100% {\n    transform: scale(0);\n  }\n}\n@keyframes f {\n  0% {\n    transform: scale(1, 0);\n  }\n  78%,\n  100% {\n    transform: none;\n  }\n}","html":"<div class=\"load\" role=\"status\" aria-label=\"Loading\"><svg viewBox=\"0 0 60 80\" width=\"84\"><path class=\"s\" d=\"M14 10h32L30 38Z\"/><path class=\"s u\" d=\"M14 70h32L30 42Z\"/><path d=\"M8 6h44M8 74h44M13 6c0 20 17 26 17 34S13 54 13 74M47 6c0 20-17 26-17 34s17 14 17 34\" stroke-width=\"5\"/></svg></div>"},js:null},
{...{"id":"infinity-trail","cat":"loaders","name":"Infinity Trail","ar":"مسار اللانهاية","how":"watch","css":"path {\n  stroke: var(--l);\n  stroke-width: 9;\n}\n.v {\n  stroke: var(--a);\n  stroke-dasharray: 28 72;\n  animation: i 1.8s linear infinite;\n}\n@keyframes i {\n  to {\n    stroke-dashoffset: -100;\n  }\n}","html":"<div class=\"load\" role=\"status\" aria-label=\"Loading\"><svg viewBox=\"0 0 120 60\" width=\"170\"><path d=\"M60 30C75 8 108 8 108 30S75 52 60 30 12 8 12 30s33 22 48 0Z\"/><path class=\"v\" pathLength=\"100\" d=\"M60 30C75 8 108 8 108 30S75 52 60 30 12 8 12 30s33 22 48 0Z\"/></svg></div>"},js:null},
{...{"id":"jelly-drop","cat":"loaders","name":"Jelly Drop","ar":"هلام","how":"watch","css":".load {\n  width: 70px;\n  height: 110px;\n  position: relative;\n}\ni {\n  position: absolute;\n  left: 10px;\n  width: 50px;\n  height: 50px;\n  border-radius: 16px;\n  background: var(--a);\n  animation: j 0.8s infinite;\n}\nb {\n  position: absolute;\n  bottom: 0;\n  left: 5px;\n  width: 60px;\n  height: 9px;\n  border-radius: 50%;\n  background: var(--l);\n  animation: s 0.8s infinite;\n}\n@keyframes j {\n  0%,\n  100% {\n    transform: translateY(54px) scale(1.25, 0.72);\n    animation-timing-function: cubic-bezier(0.2, 0.7, 0.4, 1);\n  }\n  50% {\n    transform: rotate(90deg);\n    animation-timing-function: cubic-bezier(0.6, 0, 0.8, 0.3);\n  }\n}\n@keyframes s {\n  50% {\n    transform: scale(0.5);\n  }\n}","html":"<div class=\"load\" role=\"status\" aria-label=\"Loading\"><i></i><b></b></div>"},js:null},
{...{"id":"knight-rider","cat":"loaders","name":"Knight Rider","ar":"ضوء متنقل","how":"watch","css":".load {\n  display: flex;\n  gap: 7px;\n}\ni {\n  width: 20px;\n  height: 20px;\n  border-radius: 5px;\n  background: var(--a);\n  opacity: 0.15;\n  animation: k 1.4s infinite alternate;\n  animation-delay: calc(var(--n) * 0.1s);\n}\n@keyframes k {\n  0%,\n  12% {\n    opacity: 0.15;\n  }\n  20% {\n    opacity: 1;\n  }\n  45%,\n  100% {\n    opacity: 0.15;\n  }\n}","html":"<div class=\"load\" role=\"status\" aria-label=\"Loading\"><i style=\"--n:0\"></i><i style=\"--n:1\"></i><i style=\"--n:2\"></i><i style=\"--n:3\"></i><i style=\"--n:4\"></i><i style=\"--n:5\"></i><i style=\"--n:6\"></i><i style=\"--n:7\"></i></div>"},js:null},
{...{"id":"ladder-climb","cat":"loaders","name":"Ladder Climb","ar":"صعود السلم","how":"watch","css":".load {\n  width: 150px;\n  height: 96px;\n  position: relative;\n}\ni {\n  position: absolute;\n  left: calc(var(--n) * 30px);\n  bottom: 0;\n  width: 28px;\n  height: calc(14px + var(--n) * 13px);\n  background: var(--i);\n  border-radius: 5px 5px 0 0;\n}\nb {\n  position: absolute;\n  left: 4px;\n  bottom: 14px;\n  width: 20px;\n  height: 20px;\n  border-radius: 50%;\n  background: var(--a);\n  animation: c 2s infinite linear;\n}\n@keyframes c {\n  0% {\n    transform: none;\n  }\n  10% {\n    transform: translate(15px, -36px);\n  }\n  20% {\n    transform: translate(30px, -13px);\n  }\n  30% {\n    transform: translate(45px, -49px);\n  }\n  40% {\n    transform: translate(60px, -26px);\n  }\n  50% {\n    transform: translate(75px, -62px);\n  }\n  60% {\n    transform: translate(90px, -39px);\n  }\n  70% {\n    transform: translate(105px, -75px);\n  }\n  80% {\n    transform: translate(120px, -52px);\n  }\n  90% {\n    transform: translate(120px, -90px);\n    opacity: 1;\n  }\n  100% {\n    transform: translate(120px, -120px);\n    opacity: 0;\n  }\n}","html":"<div class=\"load\" role=\"status\" aria-label=\"Loading\"><i style=\"--n:0\"></i><i style=\"--n:1\"></i><i style=\"--n:2\"></i><i style=\"--n:3\"></i><i style=\"--n:4\"></i><b></b></div>"},js:null},
{...{"id":"lava-lamp","cat":"loaders","name":"Lava Lamp","ar":"مصباح الحمم","how":"watch","css":".load {\n  width: 74px;\n  height: 150px;\n  border-radius: 37px;\n  background: var(--i);\n  overflow: hidden;\n  position: relative;\n  filter: contrast(1);\n}\ni {\n  position: absolute;\n  left: 18px;\n  bottom: -20px;\n  width: 38px;\n  height: 38px;\n  border-radius: 50%;\n  background: var(--a);\n  animation: l 4s infinite alternate ease-in-out;\n}\ni:nth-child(2) {\n  left: 8px;\n  width: 28px;\n  height: 28px;\n  animation-delay: -1.4s;\n  animation-duration: 3s;\n  background: var(--b);\n}\ni:nth-child(3) {\n  left: 36px;\n  width: 30px;\n  height: 30px;\n  animation-delay: -2.6s;\n  animation-duration: 5s;\n}\n@keyframes l {\n  0% {\n    transform: scale(1.4, 0.8);\n  }\n  50% {\n    transform: translateY(-80px) scale(0.85, 1.25);\n  }\n  100% {\n    transform: translateY(-138px) scale(1.2, 0.9);\n  }\n}","html":"<div class=\"load\" role=\"status\" aria-label=\"Loading\"><i></i><i></i><i></i></div>"},js:null},
{...{"id":"moon-phases","cat":"loaders","name":"Moon Phases","ar":"أطوار القمر","how":"watch","css":".load {\n  width: 86px;\n  height: 86px;\n  border-radius: 50%;\n  background: var(--i);\n  overflow: hidden;\n  position: relative;\n}\ni {\n  position: absolute;\n  inset: 0;\n  border-radius: 50%;\n  background: var(--b);\n  animation: m 2.6s infinite ease-in-out;\n}\n@keyframes m {\n  0% {\n    transform: translateX(-102%);\n  }\n  50% {\n    transform: none;\n  }\n  100% {\n    transform: translateX(102%);\n  }\n}","html":"<div class=\"load\" role=\"status\" aria-label=\"Loading\"><i></i></div>"},js:null},
{...{"id":"morph-shape","cat":"loaders","name":"Morph Shape","ar":"شكل متحول","how":"watch","css":"i {\n  width: 84px;\n  height: 84px;\n  background: var(--a);\n  animation: m 3.6s infinite cubic-bezier(0.6, 0, 0.2, 1);\n}\n@keyframes m {\n  0%,\n  100% {\n    border-radius: 50%;\n    transform: none;\n  }\n  25% {\n    border-radius: 14px;\n    transform: rotate(90deg);\n  }\n  50% {\n    border-radius: 50% 0;\n    transform: rotate(180deg);\n    background: var(--b);\n  }\n  75% {\n    border-radius: 50% 50% 14px 14px;\n    transform: rotate(270deg);\n  }\n}","html":"<div class=\"load\" role=\"status\" aria-label=\"Loading\"><i></i></div>"},js:null},
{...{"id":"orbit-pair","cat":"loaders","name":"Orbit Pair","ar":"مدار مزدوج","how":"watch","css":".load {\n  width: 90px;\n  height: 90px;\n  position: relative;\n  animation: r 1.6s linear infinite;\n}\ni {\n  position: absolute;\n  width: 36px;\n  height: 36px;\n  border-radius: 50%;\n  background: var(--a);\n  left: 27px;\n  top: 0;\n  animation: s 1.6s infinite ease-in-out;\n}\ni + i {\n  top: 54px;\n  background: var(--i);\n  animation-delay: -0.8s;\n}\n@keyframes r {\n  to {\n    transform: rotate(360deg);\n  }\n}\n@keyframes s {\n  50% {\n    transform: scale(0.3);\n  }\n}","html":"<div class=\"load\" role=\"status\" aria-label=\"Loading\"><i></i><i></i></div>"},js:null},
{...{"id":"page-turner","cat":"loaders","name":"Page Turner","ar":"تقليب الصفحات","how":"watch","css":".load {\n  width: 130px;\n  height: 84px;\n  position: relative;\n  perspective: 500px;\n}\nb,\ni {\n  position: absolute;\n  top: 0;\n  left: 50%;\n  width: 63px;\n  height: 84px;\n  border-radius: 3px 9px 9px 3px;\n  background: var(--p);\n  border: 4px solid var(--i);\n  transform-origin: 0 50%;\n}\nb {\n  left: 0;\n  width: 130px;\n  border-radius: 9px;\n  background: linear-gradient(90deg, transparent 48%, var(--i) 48% 52%, transparent 52%), var(--p);\n}\ni {\n  background: var(--a);\n  animation: t 1.8s calc(var(--n) * 0.6s) infinite both;\n}\n@keyframes t {\n  0% {\n    transform: none;\n    opacity: 0;\n  }\n  10%,\n  90% {\n    opacity: 1;\n  }\n  100% {\n    transform: rotateY(-180deg);\n    opacity: 0;\n  }\n}","html":"<div class=\"load\" role=\"status\" aria-label=\"Loading\"><b></b><i style=\"--n:0\"></i><i style=\"--n:1\"></i><i style=\"--n:2\"></i></div>"},js:null},
{...{"id":"paper-plane-loop","cat":"loaders","name":"Paper Plane Loop","ar":"طائرة تحلق","how":"watch","css":".load {\n  position: relative;\n}\n.t {\n  stroke: var(--l);\n  stroke-width: 4;\n  stroke-dasharray: 3 4;\n}\ni {\n  position: absolute;\n  left: 0;\n  top: 0;\n  color: var(--a);\n  offset-path: path(\"M12 78C62 78 75 25 102 25s28 50 0 50-18-50 85-47\");\n  offset-rotate: auto 20deg;\n  animation: g 2.4s infinite cubic-bezier(0.5, 0, 0.5, 1);\n}\n@keyframes g {\n  from {\n    offset-distance: 0%;\n    opacity: 0;\n  }\n  15%,\n  85% {\n    opacity: 1;\n  }\n  to {\n    offset-distance: 100%;\n    opacity: 0;\n  }\n}","html":"<div class=\"load\" role=\"status\" aria-label=\"Loading\"><svg viewBox=\"0 0 160 90\" width=\"200\"><path id=\"pl\" class=\"t\" d=\"M10 62C50 62 60 20 82 20s22 40 0 40-14-40 68-38\" pathLength=\"100\"/></svg><i><svg viewBox=\"0 0 24 24\" width=\"34\" height=\"34\" aria-hidden=\"true\"><path d=\"m3 11 18-8-7 18-3-7Zm8 3 4-5\"/></svg></i></div>"},js:null},
{...{"id":"pendulum-row","cat":"loaders","name":"Pendulum Row","ar":"بندول","how":"watch","css":".load {\n  display: flex;\n  margin-top: -30px;\n}\ni {\n  width: 26px;\n  height: 110px;\n  position: relative;\n  transform-origin: 50% 0;\n}\ni::before {\n  content: \"\";\n  position: absolute;\n  left: 11px;\n  width: 4px;\n  height: 86px;\n  background: var(--l);\n}\ni::after {\n  content: \"\";\n  position: absolute;\n  bottom: 0;\n  width: 26px;\n  height: 26px;\n  border-radius: 50%;\n  background: var(--a);\n}\ni:first-child {\n  animation: l 1.1s infinite;\n}\ni:last-child {\n  animation: r 1.1s infinite;\n}\n@keyframes l {\n  0%,\n  50%,\n  100% {\n    transform: none;\n    animation-timing-function: cubic-bezier(0.2, 0.6, 0.4, 1);\n  }\n  25% {\n    transform: rotate(36deg);\n    animation-timing-function: cubic-bezier(0.6, 0, 0.8, 0.4);\n  }\n}\n@keyframes r {\n  0%,\n  50%,\n  100% {\n    transform: none;\n    animation-timing-function: cubic-bezier(0.2, 0.6, 0.4, 1);\n  }\n  75% {\n    transform: rotate(-36deg);\n    animation-timing-function: cubic-bezier(0.6, 0, 0.8, 0.4);\n  }\n}","html":"<div class=\"load\" role=\"status\" aria-label=\"Loading\"><i style=\"--n:0\"></i><i style=\"--n:1\"></i><i style=\"--n:2\"></i><i style=\"--n:3\"></i><i style=\"--n:4\"></i></div>"},js:null},
{...{"id":"percent-ring","cat":"loaders","name":"Percent Ring","ar":"حلقة النسبة","how":"watch","css":".load {\n  display: grid;\n  place-items: center;\n}\n.load > * {\n  grid-area: 1/1;\n}\ncircle {\n  stroke: var(--l);\n  stroke-width: 12;\n}\n.v {\n  stroke: var(--a);\n  stroke-dasharray: 0 100;\n  transform: rotate(-90deg);\n  transform-origin: 50% 50%;\n}\nb {\n  font-size: 27px;\n}","html":"<div class=\"load\" role=\"status\" aria-label=\"Loading\"><svg viewBox=\"0 0 100 100\" width=\"120\"><circle cx=\"50\" cy=\"50\" r=\"42\"/><circle class=\"v\" cx=\"50\" cy=\"50\" r=\"42\" pathLength=\"100\"/></svg><b>0</b></div>"},js:el => {
  let v = 0;
  loop(el, dt => {
    v += dt * rnd(4, 40);
    if (v > 112) v = 0;
    const n = Math.min(100, Math.round(v));
    q(el, '.v').style.strokeDasharray = `${n} 100`;
    q(el, 'b').textContent = n;
  });
}},
{...{"id":"petal-spin","cat":"loaders","name":"Petal Spin","ar":"بتلات تدور","how":"watch","css":".load {\n  width: 96px;\n  height: 96px;\n  position: relative;\n  animation: r 6s linear infinite;\n}\ni {\n  position: absolute;\n  left: 38px;\n  top: 0;\n  width: 20px;\n  height: 44px;\n  border-radius: 50%;\n  background: var(--a);\n  transform-origin: 50% 48px;\n  rotate: calc(var(--n) * 45deg);\n  animation: o 1.2s calc(var(--n) * 0.15s - 1.2s) infinite;\n}\n@keyframes o {\n  0% {\n    opacity: 1;\n    scale: 1;\n  }\n  100% {\n    opacity: 0.15;\n    scale: 0.7;\n  }\n}\n@keyframes r {\n  to {\n    transform: rotate(360deg);\n  }\n}","html":"<div class=\"load\" role=\"status\" aria-label=\"Loading\"><i style=\"--n:0\"></i><i style=\"--n:1\"></i><i style=\"--n:2\"></i><i style=\"--n:3\"></i><i style=\"--n:4\"></i><i style=\"--n:5\"></i><i style=\"--n:6\"></i><i style=\"--n:7\"></i></div>"},js:null},
{...{"id":"progress-blocks","cat":"loaders","name":"Progress Blocks","ar":"كتل التقدم","how":"watch","css":".load {\n  display: flex;\n  gap: 4px;\n  border: 5px solid var(--i);\n  padding: 5px;\n  border-radius: 12px;\n}\ni {\n  width: 16px;\n  height: 32px;\n  border-radius: 4px;\n  background: var(--a);\n  animation: p 2.4s calc(var(--n) * 0.2s) infinite steps(1) both;\n}\n@keyframes p {\n  0% {\n    opacity: 1;\n  }\n  66% {\n    opacity: 0;\n  }\n  100% {\n    opacity: 0;\n  }\n}\n.load i {\n  opacity: 0;\n}","html":"<div class=\"load\" role=\"status\" aria-label=\"Loading\"><i style=\"--n:0\"></i><i style=\"--n:1\"></i><i style=\"--n:2\"></i><i style=\"--n:3\"></i><i style=\"--n:4\"></i><i style=\"--n:5\"></i><i style=\"--n:6\"></i><i style=\"--n:7\"></i></div>"},js:null},
{...{"id":"pulse-rings","cat":"loaders","name":"Pulse Rings","ar":"حلقات نابضة","how":"watch","css":".load {\n  width: 30px;\n  height: 30px;\n  position: relative;\n}\ni {\n  position: absolute;\n  inset: 0;\n  border-radius: 50%;\n  background: var(--a);\n  animation: p 2.1s calc(var(--n) * 0.7s) infinite ease-out both;\n}\nb {\n  position: absolute;\n  inset: 0;\n  border-radius: 50%;\n  background: var(--i);\n}\n@keyframes p {\n  from {\n    transform: scale(1);\n    opacity: 0.7;\n  }\n  to {\n    transform: scale(5);\n    opacity: 0;\n  }\n}","html":"<div class=\"load\" role=\"status\" aria-label=\"Loading\"><i style=\"--n:0\"></i><i style=\"--n:1\"></i><i style=\"--n:2\"></i><b></b></div>"},js:null},
{...{"id":"radar-sweep","cat":"loaders","name":"Radar Sweep","ar":"مسح الرادار","how":"watch","css":".load {\n  width: 120px;\n  height: 120px;\n  border-radius: 50%;\n  background: repeating-radial-gradient(circle, transparent 0 17px, var(--l) 18px 20px);\n  border: 5px solid var(--i);\n  position: relative;\n}\ni {\n  position: absolute;\n  inset: 0;\n  border-radius: 50%;\n  background: conic-gradient(transparent 60%, var(--a));\n  animation: r 2s linear infinite;\n}\nb {\n  position: absolute;\n  left: 72px;\n  top: 28px;\n  width: 10px;\n  height: 10px;\n  border-radius: 50%;\n  background: var(--i);\n  animation: b 2s -1.75s infinite;\n}\nb + b {\n  left: 28px;\n  top: 70px;\n  animation-delay: -0.7s;\n}\n@keyframes r {\n  to {\n    transform: rotate(360deg);\n  }\n}\n@keyframes b {\n  0% {\n    opacity: 1;\n    scale: 1.6;\n  }\n  80%,\n  100% {\n    opacity: 0;\n  }\n}","html":"<div class=\"load\" role=\"status\" aria-label=\"Loading\"><i></i><b></b><b></b></div>"},js:null},
{...{"id":"rain-cloud","cat":"loaders","name":"Rain Cloud","ar":"سحابة ممطرة","how":"watch","css":".load {\n  position: relative;\n}\nsvg {\n  stroke: none;\n  fill: var(--i);\n  position: relative;\n  z-index: 1;\n}\ni {\n  position: absolute;\n  left: calc(24px + var(--n) * 22px);\n  top: 50px;\n  width: 6px;\n  height: 19px;\n  border-radius: 3px;\n  background: var(--a);\n  animation: r 0.8s calc(var(--n) * -0.27s) infinite linear;\n}\n.load {\n  margin-top: -34px;\n}\n@keyframes r {\n  to {\n    transform: translateY(58px);\n    opacity: 0;\n  }\n}","html":"<div class=\"load\" role=\"status\" aria-label=\"Loading\"><svg viewBox=\"0 0 90 50\" width=\"120\"><path d=\"M24 46a17 17 0 1 1 3-34 23 23 0 0 1 43 7 14 14 0 0 1-1 27Z\"/></svg><i style=\"--n:0\"></i><i style=\"--n:1\"></i><i style=\"--n:2\"></i><i style=\"--n:3\"></i></div>"},js:null},
{...{"id":"rocket-launch","cat":"loaders","name":"Rocket Launch","ar":"إطلاق الصاروخ","how":"watch","css":".load {\n  width: 150px;\n  height: 140px;\n  display: grid;\n  place-items: center;\n  position: relative;\n  overflow: hidden;\n}\nsvg {\n  stroke: none;\n  animation: s 0.12s infinite alternate;\n}\n.r {\n  fill: var(--p);\n}\n.w {\n  fill: var(--a);\n}\ncircle {\n  fill: var(--a);\n}\n.f {\n  fill: var(--b);\n  transform-origin: 25px 62px;\n  animation: f 0.16s infinite alternate;\n}\ni {\n  position: absolute;\n  left: calc(8px + var(--n) * 42px);\n  width: 5px;\n  height: 30px;\n  border-radius: 3px;\n  background: var(--l);\n  top: -40px;\n  animation: l 0.7s calc(var(--n) * -0.31s) linear infinite;\n}\n@keyframes s {\n  to {\n    transform: translateX(1.5px);\n  }\n}\n@keyframes f {\n  to {\n    transform: scaleY(0.6);\n  }\n}\n@keyframes l {\n  to {\n    transform: translateY(200px);\n  }\n}","html":"<div class=\"load\" role=\"status\" aria-label=\"Loading\"><svg viewBox=\"0 0 50 90\" width=\"64\"><path class=\"f\" d=\"M17 62q8 28 8 26t8-26Z\"/><path class=\"w\" d=\"M12 40 3 58l12-2M38 40l9 18-12-2\"/><path class=\"r\" d=\"M25 4c14 12 15 36 9 58H16C10 40 11 16 25 4Z\"/><circle cx=\"25\" cy=\"30\" r=\"6\"/></svg><i style=\"--n:0\"></i><i style=\"--n:1\"></i><i style=\"--n:2\"></i><i style=\"--n:3\"></i></div>"},js:null},
{...{"id":"signal-bars","cat":"loaders","name":"Signal Bars","ar":"أشرطة الإشارة","how":"watch","css":".load {\n  display: flex;\n  gap: 8px;\n  align-items: end;\n}\ni {\n  width: 18px;\n  height: calc(22px + var(--n) * 15px);\n  border-radius: 6px;\n  background: var(--a);\n  animation: s 1.5s calc(var(--n) * 0.15s) infinite both;\n}\n@keyframes s {\n  0%,\n  100% {\n    opacity: 0.18;\n  }\n  35%,\n  65% {\n    opacity: 1;\n  }\n}","html":"<div class=\"load\" role=\"status\" aria-label=\"Loading\"><i style=\"--n:0\"></i><i style=\"--n:1\"></i><i style=\"--n:2\"></i><i style=\"--n:3\"></i><i style=\"--n:4\"></i></div>"},js:null},
{...{"id":"skeleton-shimmer","cat":"loaders","name":"Skeleton Shimmer","ar":"هيكل متلألئ","how":"watch","css":".load {\n  width: 210px;\n  background: var(--p);\n  border-radius: 18px;\n  padding: 16px;\n  display: grid;\n  grid-template-columns: 52px 1fr;\n  gap: 9px 14px;\n}\nb {\n  width: 52px;\n  height: 52px;\n  border-radius: 14px;\n  grid-row: span 2;\n}\ni {\n  height: 20px;\n  border-radius: 7px;\n}\ni:last-child {\n  grid-column: 1/-1;\n  width: 80%;\n}\nb,\ni {\n  background: linear-gradient(\n      100deg,\n      var(--l) 40%,\n      color-mix(in srgb, var(--a) 45%, var(--p)) 50%,\n      var(--l) 60%\n    )\n    0/400px 100%;\n  animation: s 1.4s linear infinite;\n}\n@keyframes s {\n  from {\n    background-position: 300px 0;\n  }\n  to {\n    background-position: -100px 0;\n  }\n}","html":"<div class=\"load\" role=\"status\" aria-label=\"Loading\"><b></b><i></i><i></i><i></i></div>"},js:null},
{...{"id":"snake-border","cat":"loaders","name":"Snake Border","ar":"أفعى الإطار","how":"watch","css":"rect {\n  stroke: var(--l);\n  stroke-width: 10;\n}\n.v {\n  stroke: var(--a);\n  stroke-dasharray: 30 70;\n  animation: s 1.3s linear infinite;\n}\n@keyframes s {\n  to {\n    stroke-dashoffset: -100;\n  }\n}","html":"<div class=\"load\" role=\"status\" aria-label=\"Loading\"><svg viewBox=\"0 0 80 80\" width=\"96\"><rect x=\"8\" y=\"8\" width=\"64\" height=\"64\" rx=\"18\"/><rect class=\"v\" x=\"8\" y=\"8\" width=\"64\" height=\"64\" rx=\"18\" pathLength=\"100\"/></svg></div>"},js:null},
{...{"id":"spring-coil","cat":"loaders","name":"Spring Coil","ar":"نابض","how":"watch","css":"svg {\n  stroke-width: 6;\n}\npath {\n  transform-origin: 50% 92px;\n  animation: c 0.9s infinite alternate cubic-bezier(0.5, 0, 0.3, 1);\n}\nrect {\n  fill: var(--a);\n  stroke: none;\n  animation: t 0.9s infinite alternate cubic-bezier(0.5, 0, 0.3, 1);\n}\n@keyframes c {\n  from {\n    transform: scaleY(0.42);\n  }\n}\n@keyframes t {\n  from {\n    transform: translateY(39px);\n  }\n}","html":"<div class=\"load\" role=\"status\" aria-label=\"Loading\"><svg viewBox=\"0 0 60 100\" width=\"70\"><path d=\"M12 92h36M14 84 46 74 14 64 46 54 14 44 46 34 14 24\"/><rect x=\"8\" y=\"8\" width=\"44\" height=\"16\" rx=\"6\"/></svg></div>"},js:null},
{...{"id":"square-bloom","cat":"loaders","name":"Square Bloom","ar":"تفتح المربعات","how":"watch","css":".load {\n  width: 80px;\n  height: 80px;\n  position: relative;\n  animation: r 3s infinite cubic-bezier(0.6, 0, 0.2, 1);\n}\ni {\n  position: absolute;\n  inset: 20px;\n  border-radius: 9px;\n  background: var(--a);\n  --a1: calc(var(--n) * 90deg + 45deg);\n  animation: o 1.5s infinite alternate cubic-bezier(0.6, 0, 0.2, 1);\n  opacity: 0.85;\n}\ni:nth-child(even) {\n  background: var(--b);\n}\n@keyframes o {\n  to {\n    transform: rotate(var(--a1)) translate(34px) rotate(calc(-1 * var(--a1)));\n  }\n}\n@keyframes r {\n  to {\n    transform: rotate(180deg);\n  }\n}","html":"<div class=\"load\" role=\"status\" aria-label=\"Loading\"><i style=\"--n:0\"></i><i style=\"--n:1\"></i><i style=\"--n:2\"></i><i style=\"--n:3\"></i></div>"},js:null},
{...{"id":"tetris-drop","cat":"loaders","name":"Tetris Drop","ar":"مكعبات متساقطة","how":"watch","css":".load {\n  width: 96px;\n  height: 96px;\n  position: relative;\n  border: 5px solid var(--i);\n  border-top: 0;\n  border-radius: 0 0 12px 12px;\n}\ni {\n  position: absolute;\n  width: 43px;\n  height: 43px;\n  border-radius: 7px;\n  background: var(--a);\n  left: calc(mod(var(--n), 2) * 43px);\n  bottom: calc(round(down, var(--n) / 2, 1) * 43px);\n  animation: t 2.8s calc(var(--n) * 0.35s) infinite both cubic-bezier(0.5, 0, 0.6, 1.2);\n}\ni:nth-child(2),\ni:nth-child(3) {\n  background: var(--b);\n}\n@keyframes t {\n  0% {\n    transform: translateY(-130px);\n    opacity: 0;\n  }\n  14%,\n  65% {\n    transform: none;\n    opacity: 1;\n  }\n  80%,\n  100% {\n    transform: none;\n    opacity: 0;\n  }\n}","html":"<div class=\"load\" role=\"status\" aria-label=\"Loading\"><i style=\"--n:0\"></i><i style=\"--n:1\"></i><i style=\"--n:2\"></i><i style=\"--n:3\"></i></div>"},js:null},
{...{"id":"tile-wave","cat":"loaders","name":"Tile Wave","ar":"موجة البلاط","how":"watch","css":".load {\n  display: grid;\n  grid-template-columns: repeat(4, 20px);\n  gap: 5px;\n}\ni {\n  height: 20px;\n  border-radius: 5px;\n  background: var(--a);\n  animation: w 1.2s calc(mod(var(--n), 4) * 0.1s + round(down, var(--n) / 4, 1) * 0.1s) infinite;\n}\n@keyframes w {\n  0%,\n  60%,\n  100% {\n    transform: none;\n  }\n  30% {\n    transform: scale(0.2);\n  }\n}","html":"<div class=\"load\" role=\"status\" aria-label=\"Loading\"><i style=\"--n:0\"></i><i style=\"--n:1\"></i><i style=\"--n:2\"></i><i style=\"--n:3\"></i><i style=\"--n:4\"></i><i style=\"--n:5\"></i><i style=\"--n:6\"></i><i style=\"--n:7\"></i><i style=\"--n:8\"></i><i style=\"--n:9\"></i><i style=\"--n:10\"></i><i style=\"--n:11\"></i><i style=\"--n:12\"></i><i style=\"--n:13\"></i><i style=\"--n:14\"></i><i style=\"--n:15\"></i></div>"},js:null},
{...{"id":"triangle-chase","cat":"loaders","name":"Triangle Chase","ar":"مثلث مطارد","how":"watch","css":".load {\n  position: relative;\n  width: 100px;\n}\nsvg {\n  stroke: var(--l);\n  stroke-width: 6;\n}\ni {\n  position: absolute;\n  z-index: 1;\n  left: 0;\n  top: 0;\n  width: 24px;\n  height: 24px;\n  border-radius: 50%;\n  background: var(--a);\n  offset-path: path(\"M50 11 89 78H11Z\");\n  animation: c 2.1s calc(var(--n) * -0.7s) infinite cubic-bezier(0.6, 0, 0.4, 1);\n}\ni:nth-child(2) {\n  background: var(--i);\n}\ni:nth-child(3) {\n  background: var(--b);\n}\n@keyframes c {\n  to {\n    offset-distance: 100%;\n  }\n}","html":"<div class=\"load\" role=\"status\" aria-label=\"Loading\"><i style=\"--n:0\"></i><i style=\"--n:1\"></i><i style=\"--n:2\"></i><svg viewBox=\"0 0 90 80\" width=\"100\"><path d=\"M45 10 80 70H10Z\"/></svg></div>"},js:null},
{...{"id":"two-ball-swap","cat":"loaders","name":"Two Ball Swap","ar":"تبادل الكرتين","how":"watch","css":".load {\n  display: flex;\n  gap: 12px;\n}\ni {\n  width: 38px;\n  height: 38px;\n  border-radius: 50%;\n  background: var(--a);\n  animation: s 1.2s infinite cubic-bezier(0.6, 0, 0.4, 1);\n}\ni + i {\n  background: var(--i);\n  animation-name: t;\n}\n@keyframes s {\n  0% {\n    transform: none;\n    z-index: 1;\n  }\n  25% {\n    transform: translate(25px, -22px) scale(1.15);\n  }\n  50% {\n    transform: translate(50px);\n  }\n  75% {\n    transform: translate(25px, 22px) scale(0.85);\n  }\n}\n@keyframes t {\n  0% {\n    transform: none;\n  }\n  25% {\n    transform: translate(-25px, 22px) scale(0.85);\n  }\n  50% {\n    transform: translate(-50px);\n  }\n  75% {\n    transform: translate(-25px, -22px) scale(1.15);\n  }\n}","html":"<div class=\"load\" role=\"status\" aria-label=\"Loading\"><i></i><i></i></div>"},js:null},
{...{"id":"typing-bubble","cat":"loaders","name":"Typing Bubble","ar":"فقاعة الكتابة","how":"watch","css":".load {\n  display: flex;\n  gap: 9px;\n  background: var(--p);\n  padding: 24px 26px;\n  border-radius: 30px 30px 30px 6px;\n}\ni {\n  width: 14px;\n  height: 14px;\n  border-radius: 50%;\n  background: var(--a);\n  animation: t 1.2s calc(var(--n) * 0.16s) infinite;\n}\n@keyframes t {\n  0%,\n  60%,\n  100% {\n    transform: none;\n    opacity: 0.35;\n  }\n  30% {\n    transform: translateY(-9px);\n    opacity: 1;\n  }\n}","html":"<div class=\"load\" role=\"status\" aria-label=\"Loading\"><i style=\"--n:0\"></i><i style=\"--n:1\"></i><i style=\"--n:2\"></i></div>"},js:null},
{...{"id":"water-drops","cat":"loaders","name":"Water Drops","ar":"قطرات متلاحقة","how":"watch","css":".load {\n  width: 60px;\n  height: 100px;\n  position: relative;\n}\ni {\n  position: absolute;\n  left: 18px;\n  top: 0;\n  width: 24px;\n  height: 24px;\n  border-radius: 0 50% 50% 50%;\n  rotate: 45deg;\n  background: var(--a);\n  animation: d 1.5s calc(var(--n) * 0.5s) infinite cubic-bezier(0.6, 0, 0.9, 0.5) both;\n}\n.load::after {\n  content: \"\";\n  position: absolute;\n  left: -10px;\n  bottom: 0;\n  width: 80px;\n  height: 10px;\n  border-radius: 50%;\n  background: var(--l);\n  animation: p 0.5s infinite;\n}\n@keyframes d {\n  0% {\n    translate: 0 -10px;\n    scale: 0;\n  }\n  25% {\n    translate: 0 0;\n    scale: 1;\n  }\n  75% {\n    translate: 0 74px;\n    opacity: 1;\n  }\n  76%,\n  100% {\n    opacity: 0;\n    translate: 0 74px;\n  }\n}\n@keyframes p {\n  50% {\n    transform: scaleX(1.25);\n  }\n}","html":"<div class=\"load\" role=\"status\" aria-label=\"Loading\"><i style=\"--n:0\"></i><i style=\"--n:1\"></i><i style=\"--n:2\"></i></div>"},js:null},
{...{"id":"windmill","cat":"loaders","name":"Windmill","ar":"طاحونة هواء","how":"watch","css":".load {\n  width: 100px;\n  height: 100px;\n  position: relative;\n  animation: w 2s infinite cubic-bezier(0.6, 0, 0.3, 1);\n}\ni {\n  position: absolute;\n  left: 50px;\n  top: 50px;\n  width: 46px;\n  height: 46px;\n  border-radius: 0 100% 0 0;\n  transform-origin: 0 0;\n  rotate: calc(var(--n) * 90deg);\n  background: var(--a);\n}\ni:nth-child(even) {\n  background: var(--i);\n}\n@keyframes w {\n  to {\n    transform: rotate(360deg);\n  }\n}","html":"<div class=\"load\" role=\"status\" aria-label=\"Loading\"><i style=\"--n:0\"></i><i style=\"--n:1\"></i><i style=\"--n:2\"></i><i style=\"--n:3\"></i></div>"},js:null},
{...{"id":"accordion-fold","cat":"navigation","name":"Accordion Fold","ar":"طي الأكورديون","how":"tap","css":"div {\n  width: 230px;\n  background: var(--p);\n  border-radius: 18px;\n  padding: 4px 16px;\n}\nbutton {\n  display: flex;\n  justify-content: space-between;\n  align-items: center;\n  width: 100%;\n  height: 42px;\n  font-weight: 700;\n}\ni {\n  width: 14px;\n  height: 14px;\n  background:\n    linear-gradient(var(--a) 0 0) 50%/100% 4px no-repeat,\n    linear-gradient(var(--a) 0 0) 50%/4px 100% no-repeat;\n  transition: 0.3s;\n}\n.on i {\n  rotate: 90deg;\n  background-size:\n    0 4px,\n    4px 100%;\n}\nsection {\n  display: grid;\n  grid-template-rows: 0fr;\n  transition: 0.35s cubic-bezier(0.5, 0, 0.2, 1);\n}\np {\n  overflow: hidden;\n  font-size: 14px;\n  line-height: 1.4;\n}\n.on + section {\n  grid-template-rows: 1fr;\n  padding-bottom: 9px;\n}","html":"<div><button>Delivery<i></i></button><section><p>Two days, free over 100.</p></section><button>Returns<i></i></button><section><p>Thirty days, no questions.</p></section><button>Warranty<i></i></button><section><p>Two full years.</p></section></div>"},js:el => {
  pick(qa(el, 'button'));
}},
{...{"id":"bottom-sheet","cat":"navigation","name":"Bottom Sheet","ar":"ورقة سفلية","how":"drag","css":".w {\n  width: 180px;\n  height: 196px;\n  border-radius: 24px;\n  border: 6px solid var(--i);\n  overflow: hidden;\n  position: relative;\n  background:\n    repeating-linear-gradient(35deg, var(--l) 0 4px, transparent 0 34px),\n    repeating-linear-gradient(120deg, var(--l) 0 4px, transparent 0 46px), var(--b);\n}\np {\n  padding: 12px;\n  font-weight: 700;\n}\nsection {\n  position: absolute;\n  left: 0;\n  right: 0;\n  top: 0;\n  height: 200px;\n  background: var(--p);\n  border-radius: 18px 18px 0 0;\n  padding: 10px 14px;\n  display: grid;\n  gap: 10px;\n  align-content: start;\n  transform: translateY(var(--y));\n  cursor: grab;\n}\ni {\n  width: 44px;\n  height: 6px;\n  border-radius: 3px;\n  background: var(--l);\n  margin: auto;\n}\nspan {\n  height: 26px;\n  border-radius: 8px;\n  background: var(--l);\n}","html":"<div class=\"w\"><p>Map</p><section><i></i><b>Nearby places</b><span></span><span></span></section></div>"},js:el => {
  const s = q(el, 'section'),
    Y = spring(v => s.style.setProperty('--y', v + 'px'), { from: 128, d: 22 });
  let y0;
  s.tabIndex = 0;
  s.setAttribute('role', 'button');
  s.setAttribute('aria-label', 'Sheet');
  s.onkeydown = e => e.key === 'Enter' && Y.to(Y.v > 90 ? 44 : 128);
  drag(
    s,
    p => Y.set(clamp(y0 + p.dy, 34, 150)),
    p => Y.to(Math.abs(p.dy || 0) < 4 ? (y0 > 90 ? 44 : 128) : Y.v > 86 + (p.dy < 0 ? 24 : -24) ? 128 : 44),
    () => (y0 = Y.v),
  );
}},
{...{"id":"breadcrumb-trail","cat":"navigation","name":"Breadcrumb Trail","ar":"مسار التنقل","how":"tap","css":"nav {\n  display: flex;\n  font-weight: 600;\n}\nbutton {\n  height: 46px;\n  padding: 0 13px 0 24px;\n  background: var(--p);\n  clip-path: polygon(0 0, calc(100% - 13px) 0, 100% 50%, calc(100% - 13px) 100%, 0 100%, 13px 50%);\n  margin-left: -7px;\n  animation: i 0.35s cubic-bezier(0.4, 0, 0.2, 1.3);\n}\nbutton:first-child {\n  padding-left: 15px;\n  border-radius: 12px 0 0 12px;\n  clip-path: polygon(0 0, calc(100% - 13px) 0, 100% 50%, calc(100% - 13px) 100%, 0 100%);\n}\nbutton:last-child {\n  background: var(--a);\n  color: var(--p);\n  padding-right: 22px;\n}\n@keyframes i {\n  from {\n    transform: translateX(-22px);\n    opacity: 0;\n  }\n}","html":"<nav></nav>"},js:el => {
  const T = ['Shop', 'Toys', 'Wood', 'Cars'],
    n = q(el, 'nav');
  let k = 4;
  const draw = () => {
    n.replaceChildren(
      ...T.slice(0, k).map((t, i) => {
        const b = document.createElement('button');
        b.textContent = t;
        b.onclick = () => {
          k = i === k - 1 ? (k % 4) + 1 : i + 1;
          draw();
        };
        return b;
      }),
    );
  };
  draw();
}},
{...{"id":"bubble-tab-bar","cat":"navigation","name":"Bubble Tab Bar","ar":"شريط الفقاعة","how":"tap","css":"nav {\n  display: flex;\n  background: var(--p);\n  border-radius: 22px;\n  position: relative;\n  margin-top: 24px;\n  padding: 0 6px;\n}\nbutton {\n  width: 58px;\n  height: 62px;\n  display: grid;\n  place-items: center;\n  position: relative;\n  transition: 0.35s cubic-bezier(0.4, 0, 0.2, 1.4);\n}\nb {\n  position: absolute;\n  left: 9px;\n  top: -20px;\n  width: 52px;\n  height: 52px;\n  border-radius: 50%;\n  background: var(--a);\n  box-shadow: 0 0 0 8px var(--g);\n  transform: translateX(calc(var(--x) * 58px));\n  transition: 0.4s cubic-bezier(0.4, 0, 0.2, 1.2);\n}\n.on {\n  transform: translateY(-25px);\n  color: var(--p);\n}","html":"<nav><b></b><button aria-label=\"home\"><svg viewBox=\"0 0 24 24\" width=\"25\" height=\"25\" aria-hidden=\"true\"><path d=\"m4 11 8-7 8 7v9h-5v-6H9v6H4Z\"/></svg></button><button aria-label=\"search\"><svg viewBox=\"0 0 24 24\" width=\"25\" height=\"25\" aria-hidden=\"true\"><path d=\"M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm5-2 4 4\"/></svg></button><button aria-label=\"bell\"><svg viewBox=\"0 0 24 24\" width=\"25\" height=\"25\" aria-hidden=\"true\"><path d=\"M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15ZM10 21h4\"/></svg></button><button aria-label=\"user\"><svg viewBox=\"0 0 24 24\" width=\"25\" height=\"25\" aria-hidden=\"true\"><path d=\"M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21a8 8 0 0 1 16 0\"/></svg></button></nav>"},js:el => {
  pick(qa(el, 'button'), n => q(el, 'b').style.setProperty('--x', n));
}},
{...{"id":"burger-morph","cat":"navigation","name":"Burger Morph","ar":"تحول القائمة","how":"tap","css":"button {\n  width: 84px;\n  height: 84px;\n  border-radius: 24px;\n  background: var(--p);\n  display: grid;\n  align-content: center;\n  justify-items: center;\n  gap: 9px;\n}\ni {\n  width: 42px;\n  height: 7px;\n  border-radius: 4px;\n  background: var(--i);\n  transition: 0.35s cubic-bezier(0.5, 0, 0.2, 1.3);\n}\n.on i:first-child {\n  transform: translateY(16px) rotate(45deg);\n  background: var(--a);\n}\n.on i:nth-child(2) {\n  transform: scaleX(0);\n}\n.on i:last-child {\n  transform: translateY(-16px) rotate(-45deg);\n  background: var(--a);\n}","html":"<button aria-pressed=\"false\" aria-label=\"Menu\"><i style=\"--n:0\"></i><i style=\"--n:1\"></i><i style=\"--n:2\"></i></button>"},js:el => {
  flip(q(el, 'button'));
}},
{...{"id":"command-palette","cat":"navigation","name":"Command Palette","ar":"لوحة الأوامر","how":"type","css":".paper {\n  width: 236px;\n  padding: 8px;\n}\ninput {\n  width: 100%;\n  height: 42px;\n  padding: 0 10px;\n  border-bottom: 3px solid var(--l);\n  font-size: 16px;\n}\nul {\n  list-style: none;\n  margin: 6px 0 0;\n  padding: 0;\n  height: 114px;\n  position: relative;\n}\nli {\n  height: 38px;\n  padding: 9px 11px;\n  border-radius: 10px;\n  cursor: pointer;\n}\n.on {\n  background: var(--a);\n  color: var(--p);\n}","html":"<div class=\"paper\"><input aria-label=\"Command\" placeholder=\"Type a command\"><ul></ul></div>"},js:el => {
  const C = ['New file', 'Open recent', 'Toggle theme', 'Zoom in', 'Export as PDF', 'Rename'],
    i = q(el, 'input'),
    u = q(el, 'ul');
  let k = 0,
    m;
  const draw = () => {
    m = C.filter(c => c.toLowerCase().includes(i.value.toLowerCase())).slice(0, 3);
    k = clamp(k, 0, Math.max(0, m.length - 1));
    u.replaceChildren(
      ...m.map((t, n) => {
        const l = document.createElement('li');
        l.textContent = t;
        l.className = n === k ? 'on' : '';
        l.onpointerenter = () => {
          qa(u, 'li').forEach(x => (x.className = ''));
          l.className = 'on';
          k = n;
        };
        l.onclick = () => run(t);
        return l;
      }),
    );
  };
  const run = t => {
    i.value = '';
    i.placeholder = 'Ran: ' + t;
    draw();
  };
  i.oninput = () => {
    k = 0;
    draw();
  };
  i.onkeydown = e => {
    if (e.key === 'ArrowDown') k++;
    else if (e.key === 'ArrowUp') k--;
    else if (e.key === 'Enter' && m[k]) return run(m[k]);
    else return;
    e.preventDefault();
    draw();
  };
  draw();
}},
{...{"id":"context-bloom","cat":"navigation","name":"Context Bloom","ar":"قائمة السياق","how":"tap","css":".fidget {\n  cursor: context-menu;\n}\nmenu {\n  position: absolute;\n  margin: 0;\n  padding: 6px;\n  width: 132px;\n  background: var(--p);\n  border-radius: 14px;\n  box-shadow: 0 8px 24px #0003;\n  transform-origin: var(--o);\n  animation: b 0.28s cubic-bezier(0.3, 0, 0.2, 1.4);\n}\nmenu[hidden] {\n  display: none;\n}\nbutton {\n  display: flex;\n  gap: 10px;\n  align-items: center;\n  width: 100%;\n  height: 38px;\n  padding: 0 10px;\n  border-radius: 9px;\n  font-weight: 600;\n}\nbutton:hover {\n  background: var(--a);\n  color: var(--p);\n}\n@keyframes b {\n  from {\n    transform: scale(0.2);\n    opacity: 0;\n  }\n}","html":"<p>Tap or right-click anywhere</p><menu hidden><button><svg viewBox=\"0 0 24 24\" width=\"18\" height=\"18\" aria-hidden=\"true\"><path d=\"M9 9h11v11H9ZM5 15H4V4h11v1\"/></svg>Copy</button><button><svg viewBox=\"0 0 24 24\" width=\"18\" height=\"18\" aria-hidden=\"true\"><path d=\"m3 11 18-8-7 18-3-7Zm8 3 4-5\"/></svg>Share</button><button><svg viewBox=\"0 0 24 24\" width=\"18\" height=\"18\" aria-hidden=\"true\"><path d=\"M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13\"/></svg>Delete</button></menu>"},js:el => {
  const m = q(el, 'menu'),
    open = e => {
      e.preventDefault();
      if (m.contains(e.target)) return;
      const p = at(el, e),
        w = el.clientWidth,
        h = el.clientHeight,
        r = p.x + 140 > w,
        b = p.y + 130 > h;
      m.hidden = true;
      m.offsetWidth;
      m.hidden = false;
      m.style.left = clamp(r ? p.x - 132 : p.x, 4, w - 136) + 'px';
      m.style.top = clamp(b ? p.y - 126 : p.y, 4, h - 130) + 'px';
      m.style.setProperty('--o', `${r ? 100 : 0}% ${b ? 100 : 0}%`);
    };
  el.onclick = open;
  el.oncontextmenu = open;
  m.onclick = () => (m.hidden = true);
}},
{...{"id":"curved-side-menu","cat":"navigation","name":"Curved Side Menu","ar":"قائمة منحنية","how":"hover","css":".fidget {\n  justify-items: start;\n  align-content: center;\n}\nnav {\n  width: 210px;\n  height: 300px;\n  border-radius: 0 50% 50% 0;\n  background: var(--a);\n  color: var(--p);\n  display: grid;\n  align-content: center;\n  gap: 0;\n  margin-left: -70px;\n  padding-left: 84px;\n}\nbutton {\n  text-align: left;\n  font-size: 20px;\n  height: 37px;\n  font-weight: 700;\n  translate: calc(26px - max(var(--n), -1 * var(--n)) * 13px);\n  transition: 0.25s;\n  opacity: 0.8;\n}\nbutton:hover,\nbutton:focus-visible {\n  opacity: 1;\n  scale: 1.25;\n  transform-origin: 0 50%;\n}","html":"<nav><button style=\"--n:-2\">Inbox</button><button style=\"--n:-1\">Drafts</button><button style=\"--n:0\">Sent</button><button style=\"--n:1\">Spam</button><button style=\"--n:2\">Bin</button></nav>"},js:null},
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
{...{"id":"drawer-push","cat":"navigation","name":"Drawer Push","ar":"درج جانبي","how":"tap","css":".w {\n  width: 230px;\n  height: 156px;\n  border-radius: 18px;\n  overflow: hidden;\n  position: relative;\n  background: var(--i);\n  color: var(--p);\n}\nnav {\n  padding: 22px 16px;\n  display: grid;\n  gap: 14px;\n  width: 96px;\n}\nb {\n  transform: translateX(-24px);\n  opacity: 0;\n  transition: 0.4s;\n}\nmain {\n  position: absolute;\n  inset: 0;\n  background: var(--p);\n  color: var(--i);\n  border-radius: 18px;\n  padding: 14px;\n  display: grid;\n  gap: 11px;\n  align-content: start;\n  transition: transform 0.45s cubic-bezier(0.5, 0, 0.2, 1.1);\n}\nbutton {\n  width: 44px;\n  height: 36px;\n  display: grid;\n  gap: 7px;\n  align-content: center;\n}\ni {\n  height: 5px;\n  border-radius: 3px;\n  background: var(--a);\n  width: 26px;\n}\ni + i {\n  width: 18px;\n}\ns {\n  height: 14px;\n  border-radius: 7px;\n  background: var(--l);\n}\ns:last-child {\n  width: 60%;\n}\n.open main {\n  transform: translateX(100px) scale(0.86);\n}\n.open b {\n  transform: none;\n  opacity: 1;\n}","html":"<div class=\"w\"><nav><b>Home</b><b>Tasks</b><b>Notes</b></nav><main><button aria-pressed=\"false\" aria-label=\"Open drawer\"><i></i><i></i></button><s></s><s></s><s></s></main></div>"},js:el => {
  flip(q(el, 'button'), on => q(el, '.w').classList.toggle('open', on));
}},
{...{"id":"floating-island","cat":"navigation","name":"Floating Island","ar":"الجزيرة العائمة","how":"tap","css":".fidget {\n  align-items: start;\n  padding-top: 24px;\n}\nbutton {\n  background: #0e0e12;\n  color: #fff;\n  border-radius: 28px;\n  width: 120px;\n  height: 44px;\n  padding: 0 14px;\n  display: flex;\n  justify-content: space-between;\n  align-items: center;\n  transition: 0.45s cubic-bezier(0.4, 0, 0.2, 1.25);\n  overflow: hidden;\n}\nb {\n  display: flex;\n  gap: 10px;\n  align-items: center;\n}\ni {\n  white-space: nowrap;\n}\nb i {\n  opacity: 0;\n  width: 0;\n  transition: 0.2s;\n}\nspan {\n  display: flex;\n  gap: 3px;\n  align-items: center;\n  height: 24px;\n}\nspan i {\n  width: 4px;\n  height: 100%;\n  border-radius: 2px;\n  background: var(--a);\n  animation: e 0.7s calc(var(--n) * -0.17s) infinite alternate ease-in-out;\n}\n@keyframes e {\n  from {\n    transform: scaleY(0.2);\n  }\n}\n.on {\n  width: 236px;\n  height: 88px;\n  border-radius: 32px;\n  padding: 0 22px;\n}\n.on b i {\n  opacity: 1;\n  width: 92px;\n  transition-delay: 0.15s;\n}","html":"<button><b><svg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" aria-hidden=\"true\"><path d=\"M9 18V5l11-2v13M9 18a3 3 0 1 1-3-3 3 3 0 0 1 3 3Zm11-2a3 3 0 1 1-3-3 3 3 0 0 1 3 3Z\"/></svg><i>Now playing</i></b><span><i style=\"--n:0\"></i><i style=\"--n:1\"></i><i style=\"--n:2\"></i><i style=\"--n:3\"></i><i style=\"--n:4\"></i></span></button>"},js:el => {
  flip(q(el, 'button'));
}},
{...{"id":"label-tab-bar","cat":"navigation","name":"Label Tab Bar","ar":"شريط بعناوين","how":"tap","css":"nav {\n  display: flex;\n  gap: 4px;\n  background: var(--p);\n  padding: 7px;\n  border-radius: 20px;\n}\nbutton {\n  height: 46px;\n  display: flex;\n  align-items: center;\n  padding: 0 12px;\n  border-radius: 14px;\n  transition: 0.35s;\n}\nb {\n  max-width: 0;\n  overflow: hidden;\n  transition: 0.35s cubic-bezier(0.4, 0, 0.2, 1);\n}\n.on {\n  background: var(--a);\n  color: var(--p);\n}\n.on b {\n  max-width: 70px;\n  padding-left: 9px;\n}","html":"<nav><button aria-label=\"Home\"><svg viewBox=\"0 0 24 24\" width=\"23\" height=\"23\" aria-hidden=\"true\"><path d=\"m4 11 8-7 8 7v9h-5v-6H9v6H4Z\"/></svg><b>Home</b></button><button aria-label=\"Saved\"><svg viewBox=\"0 0 24 24\" width=\"23\" height=\"23\" aria-hidden=\"true\"><path d=\"M12 20S4 15 4 9.200A4.2 4.2 0 0 1 12 7a4.2 4.2 0 0 1 8 2.200C20 15 12 20 12 20Z\"/></svg><b>Saved</b></button><button aria-label=\"Chat\"><svg viewBox=\"0 0 24 24\" width=\"23\" height=\"23\" aria-hidden=\"true\"><path d=\"M4 5h16v11H10l-5 4v-4H4Z\"/></svg><b>Chat</b></button><button aria-label=\"Me\"><svg viewBox=\"0 0 24 24\" width=\"23\" height=\"23\" aria-hidden=\"true\"><path d=\"M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21a8 8 0 0 1 16 0\"/></svg><b>Me</b></button></nav>"},js:el => {
  pick(qa(el, 'button'));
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
{...{"id":"mega-hover-rail","cat":"navigation","name":"Mega Hover Rail","ar":"سكة التنقل","how":"hover","css":"nav {\n  display: flex;\n  position: relative;\n}\nbutton {\n  padding: 13px 16px;\n  font-weight: 700;\n  font-size: 17px;\n  position: relative;\n}\nb {\n  position: absolute;\n  left: 0;\n  top: 0;\n  height: 100%;\n  border-radius: 12px;\n  background: var(--p);\n  opacity: 0;\n  transition: 0.3s cubic-bezier(0.4, 0, 0.2, 1);\n}","html":"<nav><b></b><button>Work</button><button>Studio</button><button>Journal</button></nav>"},js:el => {
  const b = q(el, 'b').style,
    go = e => {
      b.opacity = 1;
      b.width = e.target.offsetWidth + 'px';
      b.transform = `translateX(${e.target.offsetLeft}px)`;
    };
  qa(el, 'button').forEach(x => {
    x.onpointerenter = go;
    x.onfocus = go;
  });
  q(el, 'nav').onpointerleave = () => (b.opacity = 0);
}},
{...{"id":"pager-worm","cat":"navigation","name":"Pager Worm","ar":"دودة الصفحات","how":"tap","css":"div {\n  display: flex;\n  position: relative;\n  background: var(--p);\n  padding: 4px 10px;\n  border-radius: 24px;\n}\nbutton {\n  width: 36px;\n  height: 44px;\n  display: grid;\n  place-items: center;\n}\nbutton::after {\n  content: \"\";\n  width: 13px;\n  height: 13px;\n  border-radius: 50%;\n  background: var(--l);\n}\nb {\n  position: absolute;\n  top: 19px;\n  height: 14px;\n  border-radius: 7px;\n  background: var(--a);\n  left: 21px;\n  width: 14px;\n}","html":"<div><b></b><button aria-label=\"Page\"></button><button aria-label=\"Page\"></button><button aria-label=\"Page\"></button><button aria-label=\"Page\"></button><button aria-label=\"Page\"></button></div>"},js:el => {
  let o = 0;
  pick(qa(el, 'button'), n => {
    const b = q(el, 'b').style,
      l = Math.min(o, n),
      r = Math.max(o, n);
    b.transition = 'left .22s,width .22s';
    b.left = 21 + l * 36 + 'px';
    b.width = 14 + (r - l) * 36 + 'px';
    clearTimeout(el.t);
    el.t = setTimeout(() => {
      b.left = 21 + n * 36 + 'px';
      b.width = '14px';
    }, 210);
    o = n;
  });
}},
{...{"id":"paper-pager","cat":"navigation","name":"Paper Pager","ar":"ترقيم الصفحات","how":"tap","css":"div {\n  display: flex;\n  gap: 6px;\n  align-items: center;\n}\nbutton {\n  min-width: 42px;\n  height: 46px;\n  border-radius: 12px;\n  background: var(--p);\n  font-weight: 700;\n  font-size: 16px;\n}\ndiv > button {\n  font-size: 24px;\n  background: none;\n}\nspan {\n  display: flex;\n  gap: 5px;\n  align-items: center;\n}\n.on {\n  background: var(--a);\n  color: var(--p);\n  animation: p 0.3s cubic-bezier(0.4, 0, 0.2, 1.7);\n}\ns {\n  text-decoration: none;\n  width: 14px;\n  text-align: center;\n}\n@keyframes p {\n  from {\n    scale: 0.5;\n    rotate: -20deg;\n  }\n}","html":"<div><button aria-label=\"Previous\">‹</button><span></span><button aria-label=\"Next\">›</button></div>"},js:el => {
  let v = 2;
  const M = 9,
    s = q(el, 'span'),
    draw = () => {
      const l = v < 3 ? [1, 2, 3, 0] : v > M - 2 ? [0, M - 2, M - 1, M] : [0, v, 0, M];
      s.replaceChildren(
        ...l.map(n => {
          const b = document.createElement(n ? 'button' : 's');
          b.textContent = n || '…';
          if (n === v) b.className = 'on';
          if (n)
            b.onclick = () => {
              v = n;
              draw();
            };
          return b;
        }),
      );
    };
  qa(el, 'div>button').forEach(
    (b, i) =>
      (b.onclick = () => {
        v = clamp(v + (i ? 1 : -1), 1, M);
        draw();
      }),
  );
  draw();
}},
{...{"id":"radial-fan-menu","cat":"navigation","name":"Radial Fan Menu","ar":"قائمة مروحية","how":"tap","css":".fidget {\n  align-items: end;\n  padding-bottom: 26px;\n}\ndiv {\n  position: relative;\n  width: 64px;\n  height: 64px;\n}\nbutton {\n  position: absolute;\n  border-radius: 50%;\n  display: grid;\n  place-items: center;\n}\n.m {\n  inset: 0;\n  background: var(--i);\n  color: var(--p);\n}\n.m svg {\n  transition: 0.35s cubic-bezier(0.4, 0, 0.2, 1.5);\n}\n.s {\n  left: 9px;\n  top: 9px;\n  width: 46px;\n  height: 46px;\n  background: var(--a);\n  color: var(--p);\n  --r: calc(180deg + var(--n) * 45deg);\n  transform: rotate(var(--r)) translateX(0) rotate(calc(-1 * var(--r))) scale(0.3);\n  transition: 0.4s cubic-bezier(0.4, 0, 0.2, 1.4) calc(var(--n) * 35ms);\n}\n.on ~ .s,\n.open .s {\n  transform: rotate(var(--r)) translateX(96px) rotate(calc(-1 * var(--r)));\n}\n.open .m svg {\n  transform: rotate(135deg);\n}","html":"<div><button class=\"s\" aria-label=\"image\" style=\"--n:0\"><svg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" aria-hidden=\"true\"><path d=\"M4 5h16v14H4Zm0 11 5-5 4 4 2-2 5 5\"/></svg></button><button class=\"s\" aria-label=\"mic\" style=\"--n:1\"><svg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" aria-hidden=\"true\"><path d=\"M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3ZM6 11.500a6 6 0 0 0 12 0M12 18v3\"/></svg></button><button class=\"s\" aria-label=\"file\" style=\"--n:2\"><svg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" aria-hidden=\"true\"><path d=\"M6 3h8l5 5v13H6ZM14 3v5h5\"/></svg></button><button class=\"s\" aria-label=\"pin\" style=\"--n:3\"><svg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" aria-hidden=\"true\"><path d=\"M12 21s7-6 7-11a7 7 0 0 0-14 0c0 5 7 11 7 11Zm0-8.500a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z\"/></svg></button><button class=\"s\" aria-label=\"music\" style=\"--n:4\"><svg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" aria-hidden=\"true\"><path d=\"M9 18V5l11-2v13M9 18a3 3 0 1 1-3-3 3 3 0 0 1 3 3Zm11-2a3 3 0 1 1-3-3 3 3 0 0 1 3 3Z\"/></svg></button><button class=\"m\" aria-pressed=\"false\" aria-label=\"Menu\"><svg viewBox=\"0 0 24 24\" width=\"30\" height=\"30\" aria-hidden=\"true\"><path d=\"M12 5v14M5 12h14\"/></svg></button></div>"},js:el => {
  flip(q(el, '.m'), on => q(el, 'div').classList.toggle('open', on));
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
{...{"id":"scroll-spy-dots","cat":"navigation","name":"Scroll Spy Dots","ar":"نقاط التمرير","how":"scroll","css":".s {\n  width: 180px;\n  height: 160px;\n  border-radius: 18px;\n  overflow-y: auto;\n  scroll-snap-type: y mandatory;\n  scrollbar-width: none;\n  scroll-behavior: smooth;\n  margin-right: 36px;\n}\nsection {\n  height: 160px;\n  scroll-snap-align: start;\n  display: grid;\n  place-items: center;\n  font-size: 30px;\n  font-weight: 700;\n  background: var(--a);\n  color: var(--p);\n}\nsection:nth-child(even) {\n  background: var(--i);\n}\nnav {\n  position: absolute;\n  left: calc(50% + 86px);\n  display: grid;\n  gap: 2px;\n}\nbutton {\n  width: 30px;\n  height: 30px;\n  display: grid;\n  place-items: center;\n}\nbutton::after {\n  content: \"\";\n  width: 9px;\n  height: 9px;\n  border-radius: 5px;\n  background: var(--i);\n  transition: 0.3s;\n}\n.on::after {\n  height: 26px;\n  background: var(--a);\n}","html":"<div class=\"s\" tabindex=\"0\"><section>One</section><section>Two</section><section>Three</section><section>Four</section></div><nav><button aria-label=\"Go\"></button><button aria-label=\"Go\"></button><button aria-label=\"Go\"></button><button aria-label=\"Go\"></button></nav>"},js:el => {
  const s = q(el, '.s'),
    b = qa(el, 'button'),
    f = () => b.forEach((x, i) => x.classList.toggle('on', i === Math.round(s.scrollTop / 160)));
  s.onscroll = f;
  b.forEach((x, i) => (x.onclick = () => (s.scrollTop = i * 160)));
  f();
}},
{...{"id":"speech-tooltip","cat":"navigation","name":"Speech Tooltip","ar":"تلميح كلامي","how":"hover","css":"div {\n  display: flex;\n  gap: 12px;\n  margin-top: 40px;\n}\nbutton {\n  width: 58px;\n  height: 58px;\n  border-radius: 18px;\n  background: var(--p);\n  display: grid;\n  place-items: center;\n  position: relative;\n}\nb {\n  position: absolute;\n  bottom: 72px;\n  background: var(--i);\n  color: var(--p);\n  padding: 9px 14px;\n  border-radius: 12px;\n  transform: translateY(12px) scale(0.4) rotate(-14deg);\n  opacity: 0;\n  transition: 0.3s cubic-bezier(0.4, 0, 0.2, 1.6);\n  transform-origin: 50% 130%;\n  pointer-events: none;\n}\nb::after {\n  content: \"\";\n  position: absolute;\n  left: calc(50% - 7px);\n  bottom: -7px;\n  border: 7px solid transparent;\n  border-top-color: var(--i);\n  border-bottom: 0;\n}\nbutton:is(:hover, :focus-visible) {\n  background: var(--a);\n  color: var(--p);\n}\nbutton:is(:hover, :focus-visible) b {\n  transform: none;\n  opacity: 1;\n}","html":"<div><button aria-label=\"Fast\"><svg viewBox=\"0 0 24 24\" width=\"26\" height=\"26\" aria-hidden=\"true\"><path d=\"M13 3 5 14h6l-1 7 8-11h-6Z\"/></svg><b>Fast</b></button><button aria-label=\"Loved\"><svg viewBox=\"0 0 24 24\" width=\"26\" height=\"26\" aria-hidden=\"true\"><path d=\"M12 20S4 15 4 9.200A4.2 4.2 0 0 1 12 7a4.2 4.2 0 0 1 8 2.200C20 15 12 20 12 20Z\"/></svg><b>Loved</b></button><button aria-label=\"Private\"><svg viewBox=\"0 0 24 24\" width=\"26\" height=\"26\" aria-hidden=\"true\"><path d=\"M5 11h14v9H5ZM8 11V8a4 4 0 0 1 8 0v3\"/></svg><b>Private</b></button></div>"},js:null},
{...{"id":"step-tracker","cat":"navigation","name":"Step Tracker","ar":"متتبع الخطوات","how":"tap","css":".fidget {\n  align-content: center;\n  gap: 26px;\n}\n.r {\n  width: 220px;\n  display: flex;\n  justify-content: space-between;\n  position: relative;\n}\ns {\n  position: absolute;\n  left: 0;\n  right: 0;\n  top: 15px;\n  height: 6px;\n  background:\n    linear-gradient(90deg, var(--a) 0 0) 0 / calc(var(--v) * 33.4%) 100% no-repeat,\n    var(--l);\n  transition: background-size 0.5s;\n}\ni {\n  width: 36px;\n  height: 36px;\n  border-radius: 50%;\n  background: var(--p);\n  border: 6px solid var(--g);\n  box-shadow: inset 0 0 0 5px var(--l);\n  position: relative;\n  transition: 0.3s 0.3s cubic-bezier(0.4, 0, 0.2, 1.7);\n}\n.u {\n  background: var(--a);\n  box-shadow: none;\n}\n.c {\n  scale: 1.3;\n}","html":"<div class=\"r\"><s></s><i></i><i></i><i></i><i></i></div><button class=\"btn\">Next step</button>"},js:el => {
  let v = 1;
  const d = qa(el, 'i'),
    f = () => {
      q(el, 's').style.setProperty('--v', v);
      d.forEach((x, i) => {
        x.classList.toggle('u', i <= v);
        x.classList.toggle('c', i === v);
      });
      q(el, '.btn').textContent = v === 3 ? 'Start again' : 'Next step';
    };
  q(el, '.btn').onclick = () => {
    v = (v + 1) % 4;
    f();
  };
  f();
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
{...{"id":"tab-underline-stretch","cat":"navigation","name":"Tab Underline Stretch","ar":"خط التبويب","how":"tap","css":"nav {\n  display: flex;\n  position: relative;\n  border-bottom: 4px solid var(--l);\n}\nbutton {\n  padding: 12px 15px;\n  font-weight: 700;\n  opacity: 0.6;\n  transition: 0.2s;\n}\n.on {\n  opacity: 1;\n}\nb {\n  position: absolute;\n  bottom: -4px;\n  height: 4px;\n  background: var(--a);\n  border-radius: 2px;\n  left: var(--l1);\n  right: var(--r1);\n  transition:\n    left 0.4s cubic-bezier(0.4, 0, 0.2, 1),\n    right 0.4s cubic-bezier(0.4, 0, 0.2, 1);\n}\n.back b {\n  transition:\n    left 0.22s,\n    right 0.5s;\n}\n.fwd b {\n  transition:\n    left 0.5s,\n    right 0.22s;\n}","html":"<nav><button>New</button><button>Popular</button><button>Sale</button><b></b></nav>"},js:el => {
  let o = 0;
  const v = q(el, 'nav');
  pick(qa(el, 'button'), (n, b) => {
    v.className = n > o ? 'fwd' : 'back';
    o = n;
    const s = q(el, 'b').style;
    s.left = b.offsetLeft + 'px';
    s.right = v.clientWidth - b.offsetLeft - b.offsetWidth + 'px';
  });
}},
{...{"id":"tree-folders","cat":"navigation","name":"Tree Folders","ar":"شجرة المجلدات","how":"tap","css":".fidget {\n  align-items: start;\n  padding-top: 20px;\n}\nul {\n  list-style: none;\n  margin: 0;\n  padding: 0;\n  font-weight: 600;\n  min-height: 0;\n  overflow: hidden;\n}\ndiv ul {\n  padding-left: 12px;\n  margin-left: 9px;\n  border-left: 3px solid var(--l);\n}\nli {\n  padding: 3px 0;\n}\nli:not(:has(button)),\nbutton {\n  display: flex;\n  gap: 9px;\n  align-items: center;\n  min-height: 32px;\n  padding: 0 8px;\n  border-radius: 9px;\n}\nbutton:hover {\n  background: var(--p);\n}\nbutton svg {\n  color: var(--a);\n  transition: 0.3s;\n}\n.on svg {\n  fill: var(--a);\n}\ndiv {\n  display: grid;\n  grid-template-rows: 0fr;\n  transition: 0.35s cubic-bezier(0.5, 0, 0.2, 1);\n}\n.on + div {\n  grid-template-rows: 1fr;\n}","html":"<ul><li><button class=\"on\"><svg viewBox=\"0 0 24 24\" width=\"20\" height=\"20\" aria-hidden=\"true\"><path d=\"M3 6h7l2 2h9v11H3Z\"/></svg>project</button><div><ul><li><button><svg viewBox=\"0 0 24 24\" width=\"20\" height=\"20\" aria-hidden=\"true\"><path d=\"M3 6h7l2 2h9v11H3Z\"/></svg>images</button><div><ul><li><svg viewBox=\"0 0 24 24\" width=\"18\" height=\"18\" aria-hidden=\"true\"><path d=\"M4 5h16v14H4Zm0 11 5-5 4 4 2-2 5 5\"/></svg>cover.png</li></ul></div></li><li><svg viewBox=\"0 0 24 24\" width=\"18\" height=\"18\" aria-hidden=\"true\"><path d=\"M6 3h8l5 5v13H6ZM14 3v5h5\"/></svg>readme.md</li></ul></div></li></ul>"},js:el => {
  qa(el, 'button').forEach(b => {
    b.onclick = () => b.setAttribute('aria-expanded', b.classList.toggle('on'));
  });
}},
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
{...{"id":"guitar-string","cat":"physics","name":"Guitar String","ar":"وتر الجيتار","how":"hover","css":"","html":"<canvas></canvas>"},js:el => {
  const c = q(el, 'canvas'),
    x = pen(c),
    S = [0, 1, 2, 3].map(i => ({ y: (x.h * (i + 1)) / 5, a: 0, t: 0 })),
    C = ['a', 'i', 'b', 'a'].map(n => tint(el, n));
  let ly = null,
    px = 0;
  hover(
    c,
    p => {
      if (ly !== null)
        S.forEach(s => {
          if ((ly - s.y) * (p.y - s.y) <= 0 && ly !== p.y) {
            s.a = 20;
            s.t = 0;
            s.x = p.x;
          }
        });
      ly = p.y;
    },
    () => (ly = null),
  );
  loop(
    el,
    dt => {
      x.clearRect(0, 0, x.w, x.h);
      S.forEach((s, i) => {
        s.t += dt;
        s.a *= 0.965;
        x.beginPath();
        x.moveTo(20, s.y);
        x.quadraticCurveTo(s.x || x.w / 2, s.y + Math.sin(s.t * (34 + i * 9)) * s.a * 2, x.w - 20, s.y);
        x.strokeStyle = C[i];
        x.lineWidth = 7 - i * 1.3;
        x.stroke();
      });
    },
    1,
  );
}},
{...{"id":"jelly-blob","cat":"physics","name":"Jelly Blob","ar":"هلام مرن","how":"drag","css":"canvas {\n  cursor: grab;\n}","html":"<canvas></canvas>"},js:el => {
  const c = q(el, 'canvas'),
    x = pen(c),
    n = 18,
    R = 52,
    cx = x.w / 2,
    cy = x.h / 2,
    P = Array.from({ length: n }, () => ({ r: R, v: 0 }));
  let ox = 0,
    oy = 0,
    vx = 0,
    vy = 0,
    m = null;
  const col = tint(el, 'a'),
    ink = tint(el, 'i');
  drag(
    c,
    p => {
      m = p;
    },
    () => (m = null),
    p => {
      m = p;
      P.forEach((o, i) => {
        const a = (i / n) * 6.283,
          d = Math.cos(a - Math.atan2(p.y - cy, p.x - cx));
        o.v -= d * 190;
      });
    },
  );
  loop(
    el,
    dt => {
      const tx = m ? clamp(m.x - cx, -80, 80) : 0,
        ty = m ? clamp(m.y - cy, -45, 45) : 0;
      vx += ((tx - ox) * 130 - vx * 9) * dt;
      vy += ((ty - oy) * 130 - vy * 9) * dt;
      ox += vx * dt;
      oy += vy * dt;
      P.forEach((o, i) => {
        const a = (i / n) * 6.283,
          l = P[(i + n - 1) % n].r,
          r = P[(i + 1) % n].r,
          s = Math.cos(a) * vx + Math.sin(a) * vy;
        o.v += ((R - o.r) * 120 + (l + r - 2 * o.r) * 260 - o.v * 5 - s * 2.6) * dt;
      });
      P.forEach(o => (o.r += o.v * dt));
      const pt = i => {
        const a = ((i % n) / n) * 6.283,
          r = P[i % n].r;
        return [cx + ox + Math.cos(a) * r, cy + oy + Math.sin(a) * r];
      };
      x.clearRect(0, 0, x.w, x.h);
      x.beginPath();
      for (let i = 0; i <= n; i++) {
        const [a, b] = pt(i),
          [d, e] = pt(i + 1);
        i ? x.quadraticCurveTo(a, b, (a + d) / 2, (b + e) / 2) : x.moveTo((a + d) / 2, (b + e) / 2);
      }
      x.fillStyle = col;
      x.fill();
      x.fillStyle = ink;
      for (const s of [-15, 15]) {
        x.beginPath();
        x.arc(cx + ox + s + vx * 0.02, cy + oy - 6 + vy * 0.02, 5.5, 0, 7);
        x.fill();
      }
    },
    1,
  );
}},
{...{"id":"magnet-filings","cat":"physics","name":"Magnet Filings","ar":"برادة الحديد","how":"hover","css":"","html":"<canvas></canvas>"},js:el => {
  const c = q(el, 'canvas'),
    x = pen(c),
    g = 21,
    a = tint(el, 'a'),
    ink = tint(el, 'i');
  let mx = x.w * 0.5,
    my = x.h * 0.5,
    tx = mx,
    ty = my;
  hover(c, p => {
    tx = p.x;
    ty = p.y;
  });
  loop(
    el,
    () => {
      mx += (tx - mx) * 0.16;
      my += (ty - my) * 0.16;
      x.clearRect(0, 0, x.w, x.h);
      x.lineWidth = 4;
      for (let i = g / 2; i < x.w; i += g)
        for (let j = g / 2; j < x.h; j += g) {
          const dx = mx - i,
            dy = my - j,
            d = Math.hypot(dx, dy),
            l = 2 + 7 * Math.exp(-d / 90),
            t = Math.atan2(dy, dx);
          x.strokeStyle = d < 62 ? a : ink;
          x.globalAlpha = clamp(1.15 - d / 210, 0.2, 1);
          x.beginPath();
          x.moveTo(i - Math.cos(t) * l, j - Math.sin(t) * l);
          x.lineTo(i + Math.cos(t) * l, j + Math.sin(t) * l);
          x.stroke();
        }
      x.globalAlpha = 1;
    },
    1,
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
{...{"id":"repel-grid","cat":"physics","name":"Repel Grid","ar":"شبكة نافرة","how":"hover","css":"","html":"<canvas></canvas>"},js:el => {
  const c = q(el, 'canvas'),
    x = pen(c),
    g = 19,
    D = [],
    a = tint(el, 'a'),
    ink = tint(el, 'i');
  for (let i = g / 2 + (x.w % g) / 2; i < x.w; i += g)
    for (let j = g / 2 + (x.h % g) / 2; j < x.h; j += g) D.push({ hx: i, hy: j, x: i, y: j, vx: 0, vy: 0 });
  let m = null;
  hover(
    c,
    p => (m = p),
    () => (m = null),
  );
  loop(
    el,
    dt => {
      x.clearRect(0, 0, x.w, x.h);
      for (const d of D) {
        let fx = (d.hx - d.x) * 90,
          fy = (d.hy - d.y) * 90;
        if (m) {
          const dx = d.x - m.x,
            dy = d.y - m.y,
            l = Math.hypot(dx, dy) || 1;
          if (l < 58) {
            const f = (58 - l) * 110;
            fx += (dx / l) * f;
            fy += (dy / l) * f;
          }
        }
        d.vx = (d.vx + fx * dt) * 0.86;
        d.vy = (d.vy + fy * dt) * 0.86;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        const o = Math.hypot(d.x - d.hx, d.y - d.hy);
        x.fillStyle = o > 3 ? a : ink;
        x.beginPath();
        x.arc(d.x, d.y, 3 + Math.min(4, o * 0.16), 0, 7);
        x.fill();
      }
    },
    1,
  );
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
{...{"id":"slime-stretch","cat":"physics","name":"Slime Stretch","ar":"مادة لزجة","how":"drag","css":"canvas {\n  cursor: grab;\n}","html":"<canvas></canvas>"},js:el => {
  const c = q(el, 'canvas'),
    x = pen(c),
    cx = x.w / 2 - 45,
    cy = x.h / 2,
    a = tint(el, 'a'),
    R = 40;
  let px = x.w / 2 + 45,
    py = cy,
    on = 0;
  const X = spring(v => (px = v), { from: px, d: 10 }),
    Y = spring(v => (py = v), { from: py, d: 10 });
  drag(
    c,
    p => {
      X.set(p.x);
      Y.set(p.y);
    },
    () => {
      on = 0;
      X.to(x.w / 2 + 45);
      Y.to(cy);
    },
    () => (on = 1),
  );
  loop(
    el,
    () => {
      x.clearRect(0, 0, x.w, x.h);
      x.fillStyle = a;
      const d = Math.hypot(px - cx, py - cy),
        r1 = Math.max(26, R - d * 0.05),
        r2 = 26,
        t = Math.atan2(py - cy, px - cx),
        nx = -Math.sin(t),
        ny = Math.cos(t),
        k = clamp(1 - d / 190);
      x.beginPath();
      x.arc(cx, cy, r1, 0, 7);
      x.fill();
      x.beginPath();
      x.arc(px, py, r2, 0, 7);
      x.fill();
      if (k > 0 && d > 4) {
        const mx = (cx + px) / 2,
          my = (cy + py) / 2,
          w = 24 * k;
        x.beginPath();
        x.moveTo(cx + nx * r1, cy + ny * r1);
        x.quadraticCurveTo(mx + nx * w, my + ny * w, px + nx * r2, py + ny * r2);
        x.lineTo(px - nx * r2, py - ny * r2);
        x.quadraticCurveTo(mx - nx * w, my - ny * w, cx - nx * r1, cy - ny * r1);
        x.fill();
      }
    },
    1,
  );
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
{...{"id":"stacking-blocks","cat":"physics","name":"Stacking Blocks","ar":"تكديس المكعبات","how":"tap","css":"canvas {\n  cursor: pointer;\n}\nb {\n  position: absolute;\n  top: 10px;\n  left: 18px;\n  font-size: 28px;\n  pointer-events: none;\n}","html":"<canvas></canvas><b>0</b>"},js:el => {
  const c = q(el, 'canvas'),
    x = pen(c),
    C = ['a', 'b', 'i'].map(n => tint(el, n));
  let S, cur, n;
  const reset = () => {
      S = [{ x: x.w / 2 - 55, w: 110 }];
      n = 0;
      next();
    },
    next = () => {
      cur = { x: 0, w: S.at(-1).w, d: 130 + n * 9 };
      q(el, 'b').textContent = n;
    };
  reset();
  const drop = () => {
    const p = S.at(-1),
      l = Math.max(p.x, cur.x),
      r = Math.min(p.x + p.w, cur.x + cur.w);
    if (r - l < 6) return reset();
    S.push({ x: l, w: r - l });
    n++;
    next();
  };
  c.onpointerdown = drop;
  c.tabIndex = 0;
  c.setAttribute('role', 'button');
  c.setAttribute('aria-label', 'Drop the block');
  c.onkeydown = e => {
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      drop();
    }
  };
  loop(
    el,
    dt => {
      cur.x += cur.d * dt;
      if (cur.x < 0 || cur.x + cur.w > x.w) {
        cur.d *= -1;
        cur.x = clamp(cur.x, 0, x.w - cur.w);
      }
      x.clearRect(0, 0, x.w, x.h);
      const V = S.slice(-6),
        o = S.length - V.length;
      V.forEach((s, i) => {
        x.fillStyle = C[(i + o) % 3];
        x.fillRect(s.x, x.h - 22 * (i + 1), s.w, 21);
      });
      x.fillStyle = C[S.length % 3];
      x.fillRect(cur.x, x.h - 22 * (V.length + 1) - 12, cur.w, 21);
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
{...{"id":"bubble-slider","cat":"sliders","name":"Bubble Slider","ar":"منزلق الفقاعة","how":"drag","css":".s {\n  width: 220px;\n  height: 40px;\n  position: relative;\n}\n.s::before,\ni {\n  content: \"\";\n  position: absolute;\n  left: 0;\n  top: 17px;\n  height: 7px;\n  border-radius: 4px;\n  background: var(--l);\n  width: 100%;\n}\ni {\n  background: var(--a);\n  width: calc(var(--v) * 100%);\n}\nb {\n  position: absolute;\n  top: 7px;\n  left: calc(var(--v) * 192px);\n  width: 28px;\n  height: 28px;\n  border-radius: 50%;\n  background: var(--a);\n  border: 5px solid var(--p);\n}\np {\n  position: absolute;\n  bottom: 42px;\n  left: calc(var(--v) * 192px - 11px);\n  width: 50px;\n  height: 40px;\n  border-radius: 14px 14px 14px 4px;\n  background: var(--i);\n  color: var(--p);\n  display: grid;\n  place-items: center;\n  font-weight: 700;\n  scale: 0;\n  transform-origin: 50% 120%;\n  transition: scale 0.3s cubic-bezier(0.4, 0, 0.2, 1.6);\n}\n.s:is(:hover, :active, :focus-visible) p {\n  scale: 1;\n}","html":"<div class=\"s\"><i></i><b></b><p>0</p></div>"},js:el => {
  const s = q(el, '.s');
  slide(
    s,
    v => {
      s.style.setProperty('--v', v);
      q(el, 'p').textContent = Math.round(v * 100);
    },
    0.5,
  );
}},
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
{...{"id":"color-wheel","cat":"sliders","name":"Color Wheel","ar":"عجلة الألوان","how":"drag","css":".k {\n  width: 160px;\n  height: 160px;\n  border-radius: 50%;\n  background: conic-gradient(in hsl longer hue, hsl(0 85% 60%), hsl(360 85% 60%));\n  position: relative;\n}\n.k::before,\ni {\n  content: \"\";\n  position: absolute;\n  inset: 26px;\n  border-radius: 50%;\n  background: var(--g);\n}\ni {\n  inset: 42px;\n  background: hsl(calc(var(--v) * 360) 85% 60%);\n}\nb {\n  position: absolute;\n  left: 67px;\n  top: 0;\n  width: 26px;\n  height: 160px;\n  rotate: calc(var(--v) * 360deg);\n}\nb::before {\n  content: \"\";\n  display: block;\n  width: 26px;\n  height: 26px;\n  border-radius: 50%;\n  border: 6px solid #fff;\n  box-shadow: 0 1px 5px #0005;\n}","html":"<div class=\"k\"><b></b><i></i></div>"},js:el => {
  const k = q(el, '.k');
  slide(k, v => k.style.setProperty('--v', v), 0.58, {
    label: 'Hue',
    get: p => (Math.atan2(p.fx - 0.5, 0.5 - p.fy) / 6.283 + 1) % 1,
  });
}},
{...{"id":"fader-bank","cat":"sliders","name":"Fader Bank","ar":"لوحة فيدرات","how":"drag","css":".g {\n  display: flex;\n  gap: 16px;\n  background: var(--i);\n  padding: 18px 20px;\n  border-radius: 18px;\n}\n.s {\n  width: 26px;\n  height: 120px;\n  position: relative;\n}\n.s::before {\n  content: \"\";\n  position: absolute;\n  left: 11px;\n  top: 0;\n  bottom: 0;\n  width: 4px;\n  border-radius: 2px;\n  background: linear-gradient(\n    0deg,\n    var(--a) calc(var(--v) * 100%),\n    color-mix(in srgb, var(--p) 25%, transparent) 0\n  );\n}\nb {\n  position: absolute;\n  left: 0;\n  bottom: calc(var(--v) * 100px);\n  width: 26px;\n  height: 20px;\n  border-radius: 5px;\n  background: linear-gradient(var(--p) 42%, var(--a) 42% 58%, var(--p) 58%);\n}","html":"<div class=\"g\"><div class=\"s\"><b></b></div><div class=\"s\"><b></b></div><div class=\"s\"><b></b></div><div class=\"s\"><b></b></div><div class=\"s\"><b></b></div></div>"},js:el => {
  qa(el, '.s').forEach((s, i) =>
    slide(s, v => s.style.setProperty('--v', v), [0.7, 0.4, 0.85, 0.55, 0.3][i], {
      axis: 'y',
      label: 'Channel ' + (i + 1),
    }),
  );
}},
{...{"id":"jog-wheel","cat":"sliders","name":"Jog Wheel","ar":"عجلة التحكم","how":"drag","css":".k {\n  width: 160px;\n  height: 160px;\n  border-radius: 50%;\n  background: var(--i);\n  rotate: var(--r, 0deg);\n  cursor: grab;\n  grid-area: 1/1;\n}\ni {\n  width: 38px;\n  height: 38px;\n  border-radius: 50%;\n  background: var(--a);\n  margin: 14px auto;\n}\np {\n  grid-area: 1/1;\n  pointer-events: none;\n  color: var(--p);\n  font-size: 28px;\n  font-weight: 700;\n}","html":"<div class=\"k\"><i></i></div><p>0</p>"},js:el => {
  const k = q(el, '.k');
  let r = 0,
    l = 0,
    w = 0,
    held;
  const ang = e => {
    const b = el.getBoundingClientRect();
    return Math.atan2(e.clientY - b.y - b.height / 2, e.clientX - b.x - b.width / 2) * 57.3;
  };
  drag(
    k,
    (p, e) => {
      let d = ang(e) - l;
      if (d > 180) d -= 360;
      if (d < -180) d += 360;
      l = ang(e);
      r += d;
      w = d * 60;
    },
    () => (held = 0),
    (p, e) => {
      l = ang(e);
      held = 1;
      w = 0;
    },
  );
  loop(
    el,
    dt => {
      if (!held) {
        r += w * dt;
        w *= 0.97;
      }
      k.style.setProperty('--r', r + 'deg');
      q(el, 'p').textContent = Math.round(r / 12);
    },
    1,
  );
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
{...{"id":"notch-stepper","cat":"sliders","name":"Notch Stepper","ar":"متدرج النقرات","how":"drag","css":".fidget {\n  align-content: center;\n  gap: 16px;\n}\n.s {\n  width: 226px;\n  height: 48px;\n  display: flex;\n  justify-content: space-between;\n  align-items: center;\n  position: relative;\n  padding: 0 17px;\n}\ni {\n  width: 8px;\n  height: 8px;\n  border-radius: 50%;\n  background: var(--l);\n  transition: 0.25s;\n}\ni.u {\n  background: var(--a);\n  height: 26px;\n  border-radius: 4px;\n}\nb {\n  position: absolute;\n  left: calc(4px + var(--v) * 184px);\n  top: 7px;\n  width: 34px;\n  height: 34px;\n  border-radius: 12px;\n  background: var(--i);\n  transition: left 0.28s cubic-bezier(0.4, 0, 0.2, 1.7);\n  pointer-events: none;\n}\np {\n  font-weight: 700;\n}","html":"<div class=\"s\"><i style=\"--n:0\"></i><i style=\"--n:1\"></i><i style=\"--n:2\"></i><i style=\"--n:3\"></i><i style=\"--n:4\"></i><i style=\"--n:5\"></i><i style=\"--n:6\"></i><b></b></div><p></p>"},js:el => {
  const s = q(el, '.s'),
    d = qa(el, 'i');
  slide(
    s,
    v => {
      const n = Math.round(v * 6);
      s.style.setProperty('--v', n / 6);
      d.forEach((x, i) => x.classList.toggle('u', i < n));
      q(el, 'p').textContent = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL'][n];
    },
    0.5,
    { label: 'Size' },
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
{...{"id":"star-slider","cat":"sliders","name":"Star Slider","ar":"منزلق النجوم","how":"drag","css":".s {\n  position: relative;\n  padding: 12px 0;\n}\nspan {\n  display: flex;\n  gap: 5px;\n  color: var(--l);\n}\nsvg {\n  fill: currentColor;\n  flex: none;\n}\n.f {\n  position: absolute;\n  top: 12px;\n  color: var(--a);\n  clip-path: inset(0 calc(100% - var(--v) * 100%) 0 0);\n}","html":"<div class=\"s\"><span><svg viewBox=\"0 0 24 24\" width=\"38\" height=\"38\" aria-hidden=\"true\"><path d=\"m12 3 2.7 5.8 6.3.8-4.6 4.4 1.2 6.300L12 17.2 6.4 20.3 7.6 14 3 9.600l6.3-.8Z\"/></svg><svg viewBox=\"0 0 24 24\" width=\"38\" height=\"38\" aria-hidden=\"true\"><path d=\"m12 3 2.7 5.8 6.3.8-4.6 4.4 1.2 6.300L12 17.2 6.4 20.3 7.6 14 3 9.600l6.3-.8Z\"/></svg><svg viewBox=\"0 0 24 24\" width=\"38\" height=\"38\" aria-hidden=\"true\"><path d=\"m12 3 2.7 5.8 6.3.8-4.6 4.4 1.2 6.300L12 17.2 6.4 20.3 7.6 14 3 9.600l6.3-.8Z\"/></svg><svg viewBox=\"0 0 24 24\" width=\"38\" height=\"38\" aria-hidden=\"true\"><path d=\"m12 3 2.7 5.8 6.3.8-4.6 4.4 1.2 6.300L12 17.2 6.4 20.3 7.6 14 3 9.600l6.3-.8Z\"/></svg><svg viewBox=\"0 0 24 24\" width=\"38\" height=\"38\" aria-hidden=\"true\"><path d=\"m12 3 2.7 5.8 6.3.8-4.6 4.4 1.2 6.300L12 17.2 6.4 20.3 7.6 14 3 9.600l6.3-.8Z\"/></svg></span><span class=\"f\"><svg viewBox=\"0 0 24 24\" width=\"38\" height=\"38\" aria-hidden=\"true\"><path d=\"m12 3 2.7 5.8 6.3.8-4.6 4.4 1.2 6.300L12 17.2 6.4 20.3 7.6 14 3 9.600l6.3-.8Z\"/></svg><svg viewBox=\"0 0 24 24\" width=\"38\" height=\"38\" aria-hidden=\"true\"><path d=\"m12 3 2.7 5.8 6.3.8-4.6 4.4 1.2 6.300L12 17.2 6.4 20.3 7.6 14 3 9.600l6.3-.8Z\"/></svg><svg viewBox=\"0 0 24 24\" width=\"38\" height=\"38\" aria-hidden=\"true\"><path d=\"m12 3 2.7 5.8 6.3.8-4.6 4.4 1.2 6.300L12 17.2 6.4 20.3 7.6 14 3 9.600l6.3-.8Z\"/></svg><svg viewBox=\"0 0 24 24\" width=\"38\" height=\"38\" aria-hidden=\"true\"><path d=\"m12 3 2.7 5.8 6.3.8-4.6 4.4 1.2 6.300L12 17.2 6.4 20.3 7.6 14 3 9.600l6.3-.8Z\"/></svg><svg viewBox=\"0 0 24 24\" width=\"38\" height=\"38\" aria-hidden=\"true\"><path d=\"m12 3 2.7 5.8 6.3.8-4.6 4.4 1.2 6.300L12 17.2 6.4 20.3 7.6 14 3 9.600l6.3-.8Z\"/></svg></span></div>"},js:el => {
  const s = q(el, '.s');
  slide(s, v => s.style.setProperty('--v', Math.round(v * 10) / 10), 0.7, { label: 'Rating' });
}},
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
{...{"id":"thermostat","cat":"sliders","name":"Thermostat","ar":"منظم الحرارة","how":"drag","css":".k {\n  width: 160px;\n  height: 160px;\n  border-radius: 50%;\n  background: var(--i);\n  color: var(--p);\n  position: relative;\n  display: grid;\n  place-items: center;\n}\n.r {\n  position: absolute;\n  inset: 10px;\n  border-radius: 50%;\n  background: repeating-conic-gradient(from -140deg, #0000 0 1.5deg, #000 1.5deg 3deg, #0000 3deg 5deg);\n  -webkit-mask:\n    repeating-conic-gradient(#000 0 2deg, transparent 2deg 6deg), radial-gradient(transparent 58px, #000 59px);\n  -webkit-mask-composite: source-in;\n  mask:\n    repeating-conic-gradient(#000 0 2deg, transparent 2deg 6deg) intersect,\n    radial-gradient(transparent 58px, #000 59px);\n  background: conic-gradient(\n    from -140deg,\n    var(--a) calc(var(--v) * 280deg),\n    color-mix(in srgb, var(--p) 30%, transparent) 0 280deg,\n    transparent 0\n  );\n}\np {\n  font-size: 42px;\n  font-weight: 300;\n}","html":"<div class=\"k\"><div class=\"r\"></div><p></p></div>"},js:el => {
  const k = q(el, '.k');
  slide(
    k,
    v => {
      k.style.setProperty('--v', v);
      q(el, 'p').textContent = Math.round(16 + v * 14) + '°';
    },
    0.5,
    {
      label: 'Temperature',
      get: p => (clamp(Math.atan2(p.fx - 0.5, 0.5 - p.fy) * 57.3, -140, 140) + 140) / 280,
    },
  );
}},
{...{"id":"tick-dial","cat":"sliders","name":"Tick Dial","ar":"قرص الخطوات","how":"drag","css":".fidget {\n  align-content: center;\n}\n.s {\n  width: 170px;\n  height: 170px;\n  position: relative;\n  border-radius: 50%;\n}\ni {\n  position: absolute;\n  left: 81px;\n  top: 0;\n  width: 8px;\n  height: 170px;\n  rotate: calc(var(--n) * 15deg);\n}\ni::before {\n  content: \"\";\n  display: block;\n  width: 8px;\n  height: 24px;\n  border-radius: 4px;\n  background: var(--l);\n  transition: 0.15s;\n}\ni.u::before {\n  background: var(--a);\n  height: 32px;\n}\np {\n  pointer-events: none;\n  position: absolute;\n  font-size: 34px;\n  font-weight: 700;\n}","html":"<div class=\"s\"><i style=\"--n:0\"></i><i style=\"--n:1\"></i><i style=\"--n:2\"></i><i style=\"--n:3\"></i><i style=\"--n:4\"></i><i style=\"--n:5\"></i><i style=\"--n:6\"></i><i style=\"--n:7\"></i><i style=\"--n:8\"></i><i style=\"--n:9\"></i><i style=\"--n:10\"></i><i style=\"--n:11\"></i><i style=\"--n:12\"></i><i style=\"--n:13\"></i><i style=\"--n:14\"></i><i style=\"--n:15\"></i><i style=\"--n:16\"></i><i style=\"--n:17\"></i><i style=\"--n:18\"></i><i style=\"--n:19\"></i><i style=\"--n:20\"></i><i style=\"--n:21\"></i><i style=\"--n:22\"></i><i style=\"--n:23\"></i></div><p></p>"},js:el => {
  const t = qa(el, 'i');
  slide(
    q(el, '.s'),
    v => {
      const n = Math.round(v * 24);
      t.forEach((x, i) => x.classList.toggle('u', i < n));
      q(el, 'p').textContent = n;
    },
    0.38,
    { get: p => (Math.atan2(p.fx - 0.5, 0.5 - p.fy) / 6.283 + 1) % 1 },
  );
}},
{...{"id":"unlock-track","cat":"sliders","name":"Unlock Track","ar":"مسار الفتح","how":"drag","css":".s {\n  width: 236px;\n  height: 60px;\n  border-radius: 18px;\n  background: var(--i);\n  color: var(--p);\n  position: relative;\n  display: grid;\n  place-items: center;\n  transition: background 0.3s;\n}\np {\n  padding-left: 44px;\n  opacity: calc(1 - var(--x, 0) * 0.012);\n  background:\n    linear-gradient(90deg, #0000 30%, var(--a) 50%, #0000 70%) 0/250% 100%,\n    var(--p);\n  -webkit-background-clip: text;\n  background-clip: text;\n  color: #0000;\n  animation: s 2.5s linear infinite;\n}\n@keyframes s {\n  from {\n    background-position:\n      120% 0,\n      0;\n  }\n  to {\n    background-position:\n      -60% 0,\n      0;\n  }\n}\nb {\n  position: absolute;\n  left: 6px;\n  top: 6px;\n  width: 48px;\n  height: 48px;\n  border-radius: 13px;\n  background: var(--a);\n  display: grid;\n  place-items: center;\n  translate: calc(var(--x, 0) * 1px);\n  cursor: grab;\n}\n.ok {\n  background: var(--a);\n}\n.ok p {\n  animation: none;\n  color: var(--p);\n  background: none;\n  opacity: 1;\n  padding: 0 44px 0 0;\n}\n.ok b {\n  background: var(--p);\n  color: var(--a);\n}","html":"<div class=\"s\"><p>Slide to unlock</p><b><svg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" aria-hidden=\"true\"><path d=\"M4 12h16m-6-6 6 6-6 6\"/></svg></b></div>"},js:el => {
  const s = q(el, '.s'),
    t = q(el, 'p'),
    X = spring(v => s.style.setProperty('--x', v), { d: 24 });
  let a = 0;
  const done = () => {
    X.to(176);
    s.classList.add('ok');
    t.textContent = 'Welcome';
    setTimeout(() => {
      s.classList.remove('ok');
      t.textContent = 'Slide to unlock';
      X.to(0);
    }, 1600);
  };
  s.tabIndex = 0;
  s.setAttribute('role', 'button');
  s.setAttribute('aria-label', 'Unlock');
  s.onkeydown = e => e.key === 'Enter' && done();
  drag(
    s,
    p => {
      a = clamp(p.dx, 0, 176);
      X.set(a);
    },
    () => {
      a > 150 ? done() : X.to(0);
      a = 0;
    },
  );
}},
{...{"id":"volume-knob","cat":"sliders","name":"Volume Knob","ar":"مقبض الصوت","how":"drag","css":".k {\n  position: relative;\n  border-radius: 50%;\n}\n.t {\n  stroke: var(--l);\n}\n.v {\n  stroke: var(--a);\n  stroke-dasharray: var(--v) 2;\n}\nb {\n  position: absolute;\n  inset: 33px;\n  border-radius: 50%;\n  background: var(--i);\n  rotate: calc(var(--v) * 270deg - 135deg);\n}\ni {\n  width: 6px;\n  height: 18px;\n  border-radius: 3px;\n  background: var(--p);\n  margin: 7px auto;\n}","html":"<div class=\"k\"><svg viewBox=\"0 0 120 120\" width=\"150\"><path class=\"t\" d=\"M27 93a46 46 0 1 1 66 0\" stroke-width=\"8\"/><path class=\"v\" pathLength=\"1\" d=\"M27 93a46 46 0 1 1 66 0\" stroke-width=\"8\"/></svg><b><i></i></b></div>"},js:el => {
  const k = q(el, '.k');
  slide(k, v => k.style.setProperty('--v', v), 0.6, {
    label: 'Volume',
    get: p => {
      let a = Math.atan2(p.fx - 0.5, 0.5 - p.fy) * 57.3;
      return (clamp(a, -135, 135) + 135) / 270;
    },
  });
}},
{...{"id":"water-tank","cat":"sliders","name":"Water Tank","ar":"خزان ماء","how":"drag","css":".s {\n  width: 110px;\n  height: 160px;\n  border: 5px solid var(--i);\n  border-radius: 8px 8px 26px 26px;\n  border-top: 0;\n  overflow: hidden;\n  position: relative;\n  display: grid;\n  place-items: center;\n}\ni {\n  position: absolute;\n  left: 0;\n  right: 0;\n  bottom: 0;\n  height: calc(var(--v) * 100%);\n  background: var(--a);\n}\nsvg {\n  position: absolute;\n  left: 0;\n  width: 200%;\n  height: 14px;\n  bottom: calc(var(--v) * 100% - 2px);\n  animation: w 2s linear infinite;\n}\nsvg path {\n  fill: var(--a);\n  stroke: none;\n}\n@keyframes w {\n  to {\n    transform: translateX(-50%);\n  }\n}\np {\n  position: relative;\n  font-weight: 700;\n  font-size: 24px;\n}","html":"<div class=\"s\"><svg viewBox=\"0 0 200 20\" preserveAspectRatio=\"none\"><path d=\"M0 10Q25 0 50 10T100 10T150 10T200 10V21H0Z\"/></svg><i></i><p></p></div>"},js:el => {
  const s = q(el, '.s');
  slide(
    s,
    v => {
      s.style.setProperty('--v', v);
      q(el, 'p').textContent = Math.round(v * 100) + '%';
    },
    0.55,
    { axis: 'y', label: 'Level' },
  );
}},
{...{"id":"wave-slider","cat":"sliders","name":"Wave Slider","ar":"منزلق موجي","how":"drag","css":"path {\n  stroke: var(--l);\n  stroke-width: 7;\n}\n.v {\n  stroke: var(--a);\n}\ncircle {\n  fill: var(--a);\n  stroke: var(--p);\n  stroke-width: 5;\n}","html":"<div class=\"s\"><svg viewBox=\"0 0 240 60\" width=\"240\"><path class=\"t\"/><path class=\"v\"/><circle r=\"13\"/></svg></div>"},js:el => {
  let v = 0.55;
  const [a, b] = qa(el, 'path'),
    c = q(el, 'circle');
  slide(q(el, '.s'), n => (v = n), v);
  loop(
    el,
    (dt, t) => {
      const y = x => 30 + Math.sin(x * 0.09 - t * 4) * 11 * Math.min(1, (v * 220 + 10 - x) / 26),
        X = 10 + v * 220;
      let d = '';
      for (let x = 10; x <= X; x += 4) d += (d ? 'L' : 'M') + x + ' ' + y(x).toFixed(1);
      b.setAttribute('d', d + `L${X} 30`);
      a.setAttribute('d', `M${X} 30H230`);
      c.setAttribute('cx', X);
      c.setAttribute('cy', 30);
    },
    1,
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
{...{"id":"checkbox-splash","cat":"switches","name":"Checkbox Splash","ar":"خانة اختيار","how":"tap","css":"button {\n  width: 64px;\n  height: 64px;\n  border-radius: 18px;\n  border: 5px solid var(--i);\n  display: grid;\n  place-items: center;\n  color: var(--p);\n  transition: 0.25s;\n  box-shadow: inset 0 0 0 0 var(--a);\n}\npath {\n  stroke-dasharray: 1 2;\n  stroke-dashoffset: 1.1;\n  transition: stroke-dashoffset 0.3s 0.15s;\n}\n.on {\n  border-color: var(--a);\n  box-shadow: inset 0 0 0 32px var(--a);\n}\n.on path {\n  stroke-dashoffset: 0;\n}\nbutton:active {\n  transform: scale(0.88);\n}","html":"<button aria-pressed=\"false\" aria-label=\"Done\"><svg viewBox=\"0 0 24 24\" width=\"40\"><path pathLength=\"1\" d=\"m5 12.5 4.5 4.500L19 7.5\" stroke-width=\"3.5\"/></svg></button>"},js:el => {
  flip(q(el, 'button'), on => on && burst(el, el.clientWidth / 2, el.clientHeight / 2, { far: 80 }));
}},
{...{"id":"curtain-switch","cat":"switches","name":"Curtain Switch","ar":"ستارة","how":"tap","css":"button {\n  width: 150px;\n  height: 104px;\n  border-radius: 10px;\n  overflow: hidden;\n  position: relative;\n  background: var(--p);\n  border-top: 8px solid var(--i);\n}\ns {\n  color: var(--a);\n  display: grid;\n  place-items: center;\n  height: 100%;\n}\ni {\n  position: absolute;\n  top: 0;\n  bottom: 0;\n  left: 0;\n  width: 51%;\n  background: repeating-linear-gradient(90deg, var(--b) 0 9px, color-mix(in srgb, var(--b) 80%, #000) 0 15px);\n  transform-origin: 0 0;\n  transition: transform 0.7s cubic-bezier(0.5, 0, 0.2, 1);\n}\ni + i {\n  left: auto;\n  right: 0;\n  transform-origin: 100% 0;\n}\n.on i {\n  transform: scaleX(0.2);\n}","html":"<button role=\"switch\" aria-checked=\"false\" aria-label=\"Curtain\"><s><svg viewBox=\"0 0 24 24\" width=\"40\" height=\"40\" aria-hidden=\"true\"><path d=\"M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.400M17.6 17.6 19 19M19 5l-1.4 1.400M6.4 17.6 5 19\"/></svg></s><i></i><i></i></button>"},js:el => {
  flip(q(el, 'button'));
}},
{...{"id":"day-and-night","cat":"switches","name":"Day and Night","ar":"ليل ونهار","how":"tap","css":"button {\n  width: 116px;\n  height: 54px;\n  border-radius: 27px;\n  background: #7cc7f2;\n  position: relative;\n  overflow: hidden;\n  transition: background 0.5s;\n}\ni {\n  position: absolute;\n  left: 7px;\n  top: 7px;\n  width: 40px;\n  height: 40px;\n  border-radius: 50%;\n  background: #ffd23f;\n  transition: 0.5s cubic-bezier(0.5, 0, 0.2, 1.2);\n  box-shadow: inset 0 0 0 0 #1c2350;\n}\nb {\n  position: absolute;\n  width: 4px;\n  height: 4px;\n  border-radius: 50%;\n  background: #fff;\n  left: 24px;\n  top: 14px;\n  transform: translateY(-40px);\n  transition: 0.5s;\n}\nb:nth-of-type(2) {\n  left: 44px;\n  top: 30px;\n  transition-delay: 0.08s;\n}\nb:nth-of-type(3) {\n  left: 20px;\n  top: 36px;\n  transition-delay: 0.15s;\n}\ns {\n  position: absolute;\n  right: 14px;\n  bottom: 10px;\n  width: 34px;\n  height: 13px;\n  border-radius: 9px;\n  background: #fff;\n  transition: 0.5s;\n  box-shadow: 10px -7px 0 -1px #fff;\n}\n.on {\n  background: #1c2350;\n}\n.on i {\n  left: 69px;\n  background: #f2eee0;\n  box-shadow: inset -11px -4px 0 #bfc0cf;\n}\n.on b {\n  transform: none;\n}\n.on s {\n  transform: translateY(40px);\n}","html":"<button role=\"switch\" aria-checked=\"false\" aria-label=\"Night mode\"><i></i><b></b><b></b><b></b><s></s></button>"},js:el => {
  flip(q(el, 'button'));
}},
{...{"id":"door-latch","cat":"switches","name":"Door Latch","ar":"مزلاج الباب","how":"tap","css":"button {\n  width: 130px;\n  height: 44px;\n  position: relative;\n}\nb {\n  position: absolute;\n  top: 0;\n  width: 26px;\n  height: 44px;\n  border-radius: 8px;\n  background: var(--i);\n  left: 14px;\n}\nb:last-child {\n  left: auto;\n  right: 0;\n}\ni {\n  position: absolute;\n  top: 13px;\n  left: 0;\n  width: 76px;\n  height: 18px;\n  border-radius: 9px;\n  background: var(--a);\n  transition: 0.35s cubic-bezier(0.6, 0, 0.3, 1.3);\n}\ni::after {\n  content: \"\";\n  position: absolute;\n  left: 48px;\n  top: -9px;\n  width: 10px;\n  height: 18px;\n  border-radius: 5px;\n  background: inherit;\n}\n.on i {\n  left: 48px;\n}","html":"<button role=\"switch\" aria-checked=\"false\" aria-label=\"Latch\"><b></b><i></i><b></b></button>"},js:el => {
  flip(q(el, 'button'));
}},
{...{"id":"dynamo-ring","cat":"switches","name":"Dynamo Ring","ar":"حلقة تشغيل","how":"tap","css":"circle {\n  stroke: var(--l);\n}\n.r {\n  stroke: var(--a);\n  stroke-dasharray: 1 2;\n  stroke-dashoffset: 1.1;\n  transition: stroke-dashoffset 0.7s cubic-bezier(0.5, 0, 0.2, 1);\n  transform: rotate(-90deg);\n  transform-origin: 50% 50%;\n}\npath {\n  transition: 0.3s 0.4s;\n}\n.on .r {\n  stroke-dashoffset: 0;\n}\n.on path {\n  stroke: var(--a);\n}\nbutton {\n  border-radius: 50%;\n}","html":"<button role=\"switch\" aria-checked=\"false\" aria-label=\"Power\"><svg viewBox=\"0 0 80 80\" width=\"104\"><circle cx=\"40\" cy=\"40\" r=\"34\" stroke-width=\"7\"/><circle class=\"r\" cx=\"40\" cy=\"40\" r=\"34\" pathLength=\"1\" stroke-width=\"7\"/><path d=\"M40 24v16M29 30a15 15 0 1 0 22 0\" stroke-width=\"5\"/></svg></button>"},js:el => {
  flip(q(el, 'button'));
}},
{...{"id":"eye-blink","cat":"switches","name":"Eye Blink","ar":"رمشة عين","how":"tap","css":"button {\n  width: 120px;\n  height: 74px;\n  display: grid;\n  place-items: center;\n}\ni {\n  width: 110px;\n  height: 66px;\n  border-radius: 50%;\n  background: var(--p);\n  display: grid;\n  place-items: center;\n  overflow: hidden;\n  transition: 0.25s cubic-bezier(0.5, 0, 0.3, 1.5);\n  border: 4px solid var(--i);\n  height: 8px;\n}\nb {\n  width: 34px;\n  height: 34px;\n  border-radius: 50%;\n  background: radial-gradient(circle, var(--i) 32%, var(--a) 34%);\n  flex: none;\n}\n.on i {\n  height: 62px;\n}","html":"<button role=\"switch\" aria-checked=\"false\" aria-label=\"Show\"><i><b></b></i></button>"},js:el => {
  flip(q(el, 'button'));
  q(el, 'button').click();
}},
{...{"id":"flip-tile","cat":"switches","name":"Flip Tile","ar":"بلاطة قلابة","how":"tap","css":"button {\n  width: 84px;\n  height: 84px;\n  perspective: 300px;\n}\ni {\n  width: 100%;\n  height: 100%;\n  transform-style: preserve-3d;\n  transition: transform 0.6s cubic-bezier(0.3, 0, 0.2, 1.3);\n}\nb {\n  position: absolute;\n  inset: 0;\n  border-radius: 22px;\n  display: grid;\n  place-items: center;\n  backface-visibility: hidden;\n  background: var(--i);\n  color: var(--p);\n}\nb + b {\n  background: var(--a);\n  transform: rotateX(180deg);\n}\n.on i {\n  transform: rotateX(180deg);\n}","html":"<button role=\"switch\" aria-checked=\"false\" aria-label=\"Switch\"><i><b><svg viewBox=\"0 0 24 24\" width=\"34\" height=\"34\" aria-hidden=\"true\"><path d=\"M20 14.500A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.500Z\"/></svg></b><b><svg viewBox=\"0 0 24 24\" width=\"34\" height=\"34\" aria-hidden=\"true\"><path d=\"M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.400M17.6 17.6 19 19M19 5l-1.4 1.400M6.4 17.6 5 19\"/></svg></b></i></button>"},js:el => {
  flip(q(el, 'button'));
}},
{...{"id":"gooey-toggle","cat":"switches","name":"Gooey Toggle","ar":"مفتاح لزج","how":"tap","css":"button {\n  width: 140px;\n  height: 60px;\n  filter: url(#goo);\n  position: relative;\n}\ni,\nb {\n  position: absolute;\n  top: 8px;\n  width: 44px;\n  height: 44px;\n  border-radius: 50%;\n  background: var(--i);\n  left: 8px;\n}\ni + i {\n  left: 88px;\n}\nb {\n  width: 34px;\n  height: 34px;\n  top: 13px;\n  left: 13px;\n  background: var(--a);\n  transition: left 0.7s cubic-bezier(0.5, 0, 0.3, 1);\n}\n.on b {\n  left: 93px;\n}","html":"<svg width=\"0\" height=\"0\" style=\"position:absolute\"><filter id=\"goo\" color-interpolation-filters=\"sRGB\"><feGaussianBlur stdDeviation=\"6\"/><feColorMatrix values=\"1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 20 -9\"/></filter></svg><button role=\"switch\" aria-checked=\"false\" aria-label=\"Switch\"><i></i><i></i><b></b></button>"},js:el => {
  flip(q(el, 'button'));
}},
{...{"id":"lightbulb","cat":"switches","name":"Lightbulb","ar":"مصباح","how":"tap","css":".g {\n  transition: 0.25s;\n  fill: var(--p);\n}\nbutton {\n  border-radius: 20px;\n  padding: 8px;\n  transition: 0.3s;\n}\n.on .g {\n  fill: var(--a);\n}\n.on {\n  filter: drop-shadow(0 0 18px var(--a));\n}\nbutton:active {\n  transform: scale(0.94);\n}","html":"<button role=\"switch\" aria-checked=\"false\" aria-label=\"Light\"><svg viewBox=\"0 0 60 80\" width=\"78\"><path class=\"g\" d=\"M30 6a21 21 0 0 0-12 38c3 3 4 6 4 10h16c0-4 1-7 4-10A21 21 0 0 0 30 6Z\"/><path d=\"M23 61h14M25 68h10M24 54l-3-18 9 5 9-5-3 18\"/></svg></button>"},js:el => {
  flip(q(el, 'button'));
}},
{...{"id":"liquid-fill","cat":"switches","name":"Liquid Fill","ar":"امتلاء سائل","how":"tap","css":"button {\n  width: 78px;\n  height: 78px;\n  border-radius: 50%;\n  border: 4px solid var(--i);\n  overflow: hidden;\n  position: relative;\n  font-weight: 700;\n}\ni {\n  position: absolute;\n  left: -60%;\n  width: 220%;\n  height: 220%;\n  top: 108%;\n  border-radius: 42%;\n  background: var(--a);\n  transition: top 1s cubic-bezier(0.3, 0, 0.2, 1);\n  animation: r 4s linear infinite;\n}\nb {\n  position: relative;\n  transition: 0.5s;\n}\n.on i {\n  top: -20%;\n}\n.on b {\n  color: var(--p);\n}\n@keyframes r {\n  to {\n    rotate: 360deg;\n  }\n}","html":"<button role=\"switch\" aria-checked=\"false\" aria-label=\"Switch\"><i></i><b>Off</b></button>"},js:el => {
  flip(q(el, 'button'), on => (q(el, 'b').textContent = on ? 'On' : 'Off'));
}},
{...{"id":"padlock","cat":"switches","name":"Padlock","ar":"قفل","how":"tap","css":"rect {\n  fill: var(--i);\n  stroke: none;\n}\n.k {\n  stroke: var(--p);\n  transition: 0.3s;\n  transform-origin: 30px 47px;\n}\n.h {\n  transition: transform 0.35s cubic-bezier(0.4, 0, 0.3, 1.6);\n  transform: translateY(-9px) rotate(-12deg);\n  transform-origin: 18px 32px;\n}\nrect {\n  transition: 0.3s;\n}\n.on .h {\n  transform: none;\n}\n.on rect {\n  fill: var(--a);\n}\n.on .k {\n  transform: rotate(90deg);\n}","html":"<button role=\"switch\" aria-checked=\"false\" aria-label=\"Lock\"><svg viewBox=\"0 0 60 70\" width=\"80\"><path class=\"h\" d=\"M18 32V20a12 12 0 0 1 24 0v12\" stroke-width=\"6\"/><rect x=\"8\" y=\"30\" width=\"44\" height=\"34\" rx=\"8\"/><path class=\"k\" d=\"M30 43v8\" stroke-width=\"5\"/></svg></button>"},js:el => {
  flip(q(el, 'button'));
}},
{...{"id":"page-flip-switch","cat":"switches","name":"Page Flip Switch","ar":"مفتاح الصفحة","how":"tap","css":"button {\n  width: 132px;\n  height: 70px;\n  position: relative;\n  perspective: 400px;\n  border-radius: 12px;\n  font-weight: 700;\n}\nbutton > b,\ni {\n  position: absolute;\n  top: 0;\n  width: 66px;\n  height: 70px;\n  display: grid;\n  place-items: center;\n  border-radius: 12px 0 0 12px;\n  background: var(--p);\n  left: 0;\n}\nbutton > b:last-child {\n  left: 66px;\n  border-radius: 0 12px 12px 0;\n  background: var(--a);\n  color: var(--p);\n}\ni {\n  left: 66px;\n  transform-origin: 0 50%;\n  transform-style: preserve-3d;\n  transition: transform 0.6s cubic-bezier(0.4, 0, 0.2, 1);\n  background: none;\n}\ni b {\n  position: absolute;\n  inset: 0;\n  display: grid;\n  place-items: center;\n  backface-visibility: hidden;\n  border-radius: 0 12px 12px 0;\n  background: var(--i);\n  color: var(--p);\n}\ni b:last-child {\n  transform: rotateY(180deg);\n  border-radius: 12px 0 0 12px;\n}\n.on i {\n  transform: rotateY(-180deg);\n}","html":"<button role=\"switch\" aria-checked=\"false\" aria-label=\"Switch\"><b>OFF</b><i><b>OFF</b><b>ON</b></i><b>ON</b></button>"},js:el => {
  flip(q(el, 'button'));
}},
{...{"id":"piano-rocker","cat":"switches","name":"Piano Rocker","ar":"مفتاح هزاز","how":"tap","css":"button {\n  width: 74px;\n  height: 116px;\n  border-radius: 14px;\n  background: var(--i);\n  padding: 7px;\n  perspective: 300px;\n}\ni {\n  height: 51px;\n  display: grid;\n  place-items: center;\n  background: var(--p);\n  font-weight: 700;\n  font-size: 20px;\n  transition: 0.18s;\n  border-radius: 9px 9px 0 0;\n  transform-origin: 50% 100%;\n  transform: rotateX(24deg);\n  filter: brightness(0.86);\n}\ni + i {\n  border-radius: 0 0 9px 9px;\n  transform-origin: 50% 0;\n  transform: none;\n  filter: none;\n}\n.on i {\n  transform: none;\n  filter: none;\n  color: var(--a);\n}\n.on i + i {\n  transform: rotateX(-24deg);\n  filter: brightness(0.86);\n  color: inherit;\n}","html":"<button role=\"switch\" aria-checked=\"false\" aria-label=\"Rocker\"><i>I</i><i>O</i></button>"},js:el => {
  flip(q(el, 'button'));
}},
{...{"id":"plug-and-socket","cat":"switches","name":"Plug and Socket","ar":"قابس ومقبس","how":"tap","css":"button {\n  width: 170px;\n  height: 60px;\n  position: relative;\n}\ni {\n  position: absolute;\n  left: 0;\n  top: 14px;\n  width: 62px;\n  height: 32px;\n  border-radius: 8px 14px 14px 8px;\n  background: var(--i);\n  transition: 0.3s cubic-bezier(0.6, 0, 0.3, 1.4);\n}\ni::before {\n  content: \"\";\n  position: absolute;\n  right: -16px;\n  top: 7px;\n  width: 16px;\n  height: 18px;\n  border: solid var(--i);\n  border-width: 5px 0;\n}\ni::after {\n  content: \"\";\n  position: absolute;\n  right: 100%;\n  top: 13px;\n  width: 60px;\n  height: 6px;\n  background: var(--i);\n}\nb {\n  position: absolute;\n  right: 0;\n  top: 6px;\n  width: 70px;\n  height: 48px;\n  border-radius: 14px;\n  background: var(--p);\n  transition: 0.3s;\n}\nb::after {\n  content: \"\";\n  position: absolute;\n  right: 14px;\n  top: 18px;\n  width: 12px;\n  height: 12px;\n  border-radius: 50%;\n  background: var(--l);\n  transition: 0.2s 0.2s;\n}\n.on i {\n  left: 38px;\n}\n.on b::after {\n  background: var(--a);\n  box-shadow: 0 0 0 6px color-mix(in srgb, var(--a) 30%, transparent);\n}","html":"<button role=\"switch\" aria-checked=\"false\" aria-label=\"Power\"><i></i><b></b><s></s></button>"},js:el => {
  flip(q(el, 'button'));
}},
{...{"id":"pull-chain","cat":"switches","name":"Pull Chain","ar":"سلسلة سحب","how":"drag","css":".fidget {\n  transition: background 0.3s;\n  align-content: start;\n}\n.lamp {\n  width: 110px;\n  height: 50px;\n  border-radius: 55px 55px 6px 6px;\n  background: var(--i);\n}\n.fidget.on::before {\n  content: \"\";\n  position: absolute;\n  top: 50px;\n  left: 50%;\n  width: 300px;\n  height: 200px;\n  translate: -50%;\n  background: linear-gradient(var(--a), transparent);\n  clip-path: polygon(32% 0, 68% 0, 100% 100%, 0 100%);\n  opacity: 0.7;\n}\n.c {\n  position: relative;\n  width: 44px;\n  height: 110px;\n  margin-left: 50px;\n  cursor: grab;\n}\ni {\n  width: 0;\n  height: calc(60px + var(--y, 0px));\n  margin: auto;\n  border-left: 4px dotted var(--i);\n}\nb {\n  width: 20px;\n  height: 20px;\n  border-radius: 50%;\n  background: var(--b);\n  margin: auto;\n}","html":"<div class=\"lamp\"></div><div class=\"c\"><i></i><b></b></div>"},js:el => {
  const c = q(el, '.c'),
    s = spring(v => c.style.setProperty('--y', v + 'px'), { d: 9 });
  let d = 0;
  c.tabIndex = 0;
  c.setAttribute('role', 'button');
  c.setAttribute('aria-label', 'Pull the chain');
  const go = () => {
    el.classList.toggle('on');
    s.to(0);
  };
  drag(
    c,
    p => s.set((d = clamp(p.dy, 0, 40))),
    () => {
      d > 14 ? go() : s.to(0);
      d = 0;
    },
  );
  c.onkeydown = e => {
    if (e.key === 'Enter') {
      s.set(30);
      go();
    }
  };
}},
{...{"id":"radio-hop","cat":"switches","name":"Radio Hop","ar":"نقطة قافزة","how":"tap","css":"div {\n  display: flex;\n  gap: 18px;\n  position: relative;\n}\nbutton {\n  width: 34px;\n  height: 34px;\n  border-radius: 50%;\n  border: 4px solid var(--i);\n}\nb {\n  position: absolute;\n  left: 9px;\n  top: 9px;\n  width: 16px;\n  height: 16px;\n  border-radius: 50%;\n  background: var(--a);\n  pointer-events: none;\n}","html":"<div><b></b><button aria-label=\"Option\"></button><button aria-label=\"Option\"></button><button aria-label=\"Option\"></button><button aria-label=\"Option\"></button></div>"},js:el => {
  let o = 0;
  pick(qa(el, 'button'), n => {
    const b = q(el, 'b'),
      x = v => `translateX(${v * 52}px)`;
    b.animate(
      [
        { transform: x(o) },
        {
          transform: x((o + n) / 2) + ` translateY(${-30 * Math.min(1, Math.abs(n - o))}px) scale(1.2)`,
          easing: 'ease-in',
        },
        { transform: x(n) },
      ],
      { duration: calm() ? 1 : 420, easing: 'ease-out', fill: 'forwards' },
    );
    o = n;
  });
}},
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
{...{"id":"segment-glide","cat":"switches","name":"Segment Glide","ar":"مقاطع منزلقة","how":"tap","css":"div {\n  display: flex;\n  background: var(--p);\n  padding: 5px;\n  border-radius: 16px;\n  position: relative;\n}\nbutton {\n  padding: 11px 17px;\n  position: relative;\n  transition: color 0.3s;\n  font-weight: 600;\n}\nb {\n  position: absolute;\n  top: 5px;\n  bottom: 5px;\n  left: 0;\n  border-radius: 12px;\n  background: var(--a);\n  transition: 0.4s cubic-bezier(0.4, 0, 0.2, 1.2);\n}\n.on {\n  color: var(--p);\n}","html":"<div><b></b><button>Day</button><button>Week</button><button>Month</button></div>"},js:el => {
  pick(qa(el, 'button'), (n, b) => {
    const s = q(el, 'b').style;
    s.width = b.offsetWidth + 'px';
    s.transform = `translateX(${b.offsetLeft}px)`;
  });
}},
{...{"id":"stretchy-toggle","cat":"switches","name":"Stretchy Toggle","ar":"مفتاح مطاطي","how":"tap","css":"button {\n  width: 92px;\n  height: 48px;\n  border-radius: 24px;\n  background: var(--l);\n  transition: background 0.3s;\n  position: relative;\n}\n.on {\n  background: var(--a);\n}\ni {\n  position: absolute;\n  left: 6px;\n  right: 50px;\n  top: 6px;\n  bottom: 6px;\n  border-radius: 18px;\n  background: var(--p);\n  transition:\n    left 0.45s cubic-bezier(0.5, 0, 0.2, 1.4),\n    right 0.2s;\n}\n.on i {\n  left: 50px;\n  right: 6px;\n  transition:\n    right 0.45s cubic-bezier(0.5, 0, 0.2, 1.4),\n    left 0.2s;\n}","html":"<button role=\"switch\" aria-checked=\"false\" aria-label=\"Switch\"><i></i></button>"},js:el => {
  flip(q(el, 'button'));
}},
{...{"id":"three-way-lever","cat":"switches","name":"Three Way Lever","ar":"ذراع ثلاثي","how":"tap","css":".fidget {\n  align-content: center;\n  gap: 12px;\n}\ndiv {\n  display: flex;\n  width: 156px;\n  height: 52px;\n  border-radius: 26px;\n  background: var(--p);\n  position: relative;\n  padding: 0 4px;\n}\nbutton {\n  flex: 1;\n  border-radius: 26px;\n  position: relative;\n}\nbutton::after {\n  content: \"\";\n  position: absolute;\n  inset: 22px 20px;\n  border-radius: 4px;\n  background: var(--l);\n}\nb {\n  position: absolute;\n  z-index: 1;\n  pointer-events: none;\n  top: 4px;\n  left: calc(4px + var(--x, 0) * 52px);\n  width: 44px;\n  height: 44px;\n  border-radius: 50%;\n  background: var(--a);\n  transition: left 0.4s cubic-bezier(0.5, 0, 0.2, 1.5);\n}","html":"<div><b></b><button aria-label=\"Low\"></button><button aria-label=\"Medium\"></button><button aria-label=\"High\"></button></div><p>Low</p>"},js:el => {
  pick(qa(el, 'button'), n => {
    q(el, 'div').style.setProperty('--x', n);
    q(el, 'p').textContent = ['Low', 'Medium', 'High'][n];
  });
}},
{...{"id":"traffic-light","cat":"switches","name":"Traffic Light","ar":"إشارة مرور","how":"tap","css":"div {\n  background: #20242c;\n  padding: 12px;\n  border-radius: 24px;\n  display: grid;\n  gap: 9px;\n}\nbutton {\n  width: 40px;\n  height: 40px;\n  border-radius: 50%;\n  background: color-mix(in srgb, var(--c) 22%, #20242c);\n  transition: 0.25s;\n}\n.on {\n  background: var(--c);\n  box-shadow: 0 0 22px var(--c);\n}","html":"<div><button aria-label=\"Red\" style=\"--c:#ef4444\"></button><button aria-label=\"Yellow\" style=\"--c:#facc15\"></button><button aria-label=\"Green\" style=\"--c:#22c55e\"></button></div>"},js:el => {
  pick(qa(el, 'button'), null, 2);
}},
{...{"id":"zipper","cat":"switches","name":"Zipper","ar":"سحّاب","how":"drag","css":"div {\n  width: 200px;\n  height: 90px;\n  position: relative;\n  border-radius: 12px;\n  overflow: hidden;\n  background: var(--a);\n}\ni {\n  position: absolute;\n  left: 0;\n  right: 0;\n  height: 50%;\n  background: var(--i);\n  top: 0;\n  clip-path: polygon(0 0, 100% 0, 100% 100%, var(--x) 100%, 0 10%);\n}\n.r {\n  top: 50%;\n  clip-path: polygon(0 100%, 100% 100%, 100% 0, var(--x) 0, 0 90%);\n}\ni::after {\n  content: \"\";\n  position: absolute;\n  left: 0;\n  right: 0;\n  bottom: 0;\n  height: 6px;\n  background: repeating-linear-gradient(90deg, var(--p) 0 5px, transparent 0 10px);\n}\n.r::after {\n  top: 0;\n  transform: translateX(5px);\n}\nb {\n  position: absolute;\n  left: calc(var(--x) - 12px);\n  top: 33px;\n  width: 34px;\n  height: 24px;\n  border-radius: 7px;\n  background: var(--b);\n  box-shadow: inset 0 0 0 4px var(--p);\n}","html":"<div><i class=\"l\"></i><i class=\"r\"></i><b></b></div>"},js:el => {
  const d = q(el, 'div');
  slide(d, v => d.style.setProperty('--x', 14 + v * 164 + 'px'), 0.3, { label: 'Zipper' });
}},
{...{"id":"blur-focus-reader","cat":"text","name":"Blur Focus Reader","ar":"قراءة مركزة","how":"hover","css":"p {\n  width: 236px;\n  font-size: 22px;\n  font-weight: 700;\n  line-height: 1.55;\n}\nspan {\n  transition: 0.3s;\n  display: inline-block;\n}\np:hover span {\n  opacity: 0.25;\n  filter: blur(2.5px);\n}\np:hover span:hover {\n  opacity: 1;\n  filter: none;\n  color: var(--a);\n  scale: 1.12;\n}\np:hover span:hover + span {\n  opacity: 0.7;\n  filter: blur(0.6px);\n}","html":"<p><span>Follow</span> <span>one</span> <span>word</span> <span>at</span> <span>a</span> <span>time</span> <span>and</span> <span>let</span> <span>everything</span> <span>else</span> <span>fade</span> <span>away</span></p>"},js:null},
{...{"id":"circular-text","cat":"text","name":"Circular Text","ar":"نص دائري","how":"watch","css":"p {\n  width: 150px;\n  height: 150px;\n  position: relative;\n  animation: r 9s linear infinite;\n  font-weight: 700;\n  font-size: 17px;\n  grid-area: 1/1;\n}\ni {\n  position: absolute;\n  left: 65px;\n  top: 0;\n  width: 20px;\n  height: 150px;\n  text-align: center;\n  rotate: calc(var(--n) * 18.95deg);\n}\nb {\n  grid-area: 1/1;\n  color: var(--a);\n}\nsvg {\n  fill: currentColor;\n}\n@keyframes r {\n  to {\n    transform: rotate(360deg);\n  }\n}","html":"<p><i style=\"--n:0\">k</i><i style=\"--n:1\">e</i><i style=\"--n:2\">e</i><i style=\"--n:3\">p</i><i style=\"--n:4\">&nbsp;</i><i style=\"--n:5\">o</i><i style=\"--n:6\">n</i><i style=\"--n:7\">&nbsp;</i><i style=\"--n:8\">f</i><i style=\"--n:9\">i</i><i style=\"--n:10\">d</i><i style=\"--n:11\">g</i><i style=\"--n:12\">e</i><i style=\"--n:13\">t</i><i style=\"--n:14\">i</i><i style=\"--n:15\">n</i><i style=\"--n:16\">g</i><i style=\"--n:17\">&nbsp;</i><i style=\"--n:18\">•</i><i style=\"--n:19\">&nbsp;</i></p><b><svg viewBox=\"0 0 24 24\" width=\"34\" height=\"34\" aria-hidden=\"true\"><path d=\"m12 3 2.7 5.8 6.3.8-4.6 4.4 1.2 6.300L12 17.2 6.4 20.3 7.6 14 3 9.600l6.3-.8Z\"/></svg></b>"},js:null},
{...{"id":"count-up","cat":"text","name":"Count Up","ar":"عداد تصاعدي","how":"tap","css":"b {\n  font-size: 52px;\n  font-weight: 700;\n  font-variant-numeric: tabular-nums;\n  color: var(--a);\n  line-height: 1.1;\n}","html":"<button><b>0</b><i>tap to recount</i></button>"},js:el => {
  const b = q(el, 'b');
  const go = () => {
    const t0 = performance.now(),
      f = n => {
        const k = calm() ? 1 : clamp((n - t0) / 1500),
          e = 1 - (1 - k) ** 4;
        b.textContent = Math.round(48250 * e).toLocaleString('en');
        if (k < 1) requestAnimationFrame(f);
      };
    f(t0);
  };
  q(el, 'button').onclick = go;
  go();
}},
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
{...{"id":"letter-wave","cat":"text","name":"Letter Wave","ar":"موجة الحروف","how":"watch","css":"p {\n  display: flex;\n  font-size: 46px;\n  font-weight: 700;\n  line-height: 1.1;\n}\ni {\n  color: var(--a);\n  animation: w 1.4s calc(var(--n) * 0.1s) infinite ease-in-out;\n}\n@keyframes w {\n  0%,\n  60%,\n  100% {\n    transform: none;\n  }\n  30% {\n    transform: translateY(-22px);\n  }\n}","html":"<p><i style=\"--n:0\">H</i><i style=\"--n:1\">e</i><i style=\"--n:2\">l</i><i style=\"--n:3\">l</i><i style=\"--n:4\">o</i></p>"},js:null},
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
