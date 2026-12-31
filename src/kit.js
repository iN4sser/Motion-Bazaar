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
