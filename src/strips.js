/* STRIPS: drawing, label seating, motion and small helpers shared by every screen. */
const R = window.Rules,
  $ = (s, e) => (e || document).querySelector(s),
  $$ = (s, e) => [...(e || document).querySelectorAll(s)];
const app = $('#app'),
  live = $('#live');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
let S,
  DAY,
  run = 0; /* S: progress through the game. DAY: the eight rounds */

/* ---------- numbers ---------- */
const commas = (v, d) => {
  const [a, b] = Number(v)
    .toFixed(d || 0)
    .split('.');
  return a.replace(/\B(?=(\d{3})+$)/g, ',') + (b ? '.' + b : '');
};
const decs = (r) => ((r.items ? r.items.map((i) => i.value) : [r.value]).some((v) => v % 1) ? 1 : 0);
const show = (r, v) =>
  r.unit.since
    ? String(v)
    : (r.unit.pre || '') +
      commas(
        v,
        r.format === 'scale' && v < 100 && v % 1
          ? r.known.value < 10 && Math.abs(v * 10 - Math.round(v * 10)) > 1e-6
            ? 2
            : 1
          : decs(r),
      ) +
      (r.unit.suf || '');
const unitFor = (r, v) => (r.unit.many ? ' ' + (v === 1 && r.unit.one ? r.unit.one : r.unit.many) : '');
const nth = (i) => ['1st', '2nd', '3rd', '4th', '5th'][i];

/* ---------- the graphic system: a strip runs from an edge to its value, and its end says which category it is ---------- */
function end(kind, W, w, h, mirror) {
  w = Math.max(0, w);
  const e = Math.min(w, h * 0.4),
    f = Math.max(2, Math.min(7, h * 0.12)),
    x = (n) => (mirror ? W - n : n) + 'px';
  if (kind === 'people') {
    const r = Math.min(w, h / 2);
    return mirror
      ? `inset(0 0 0 ${W - w}px round ${r}px 0 0 ${r}px)`
      : `inset(0 ${W - w}px 0 0 round 0 ${r}px ${r}px 0)`;
  }
  const p = {
    places: [
      [w, 0],
      [w - e, h / 2],
      [w, h],
    ],
    events: [
      [w - e, 0],
      [w, h / 2],
      [w - e, h],
    ],
    things: [
      [w, 0],
      [w, h],
    ],
    final:
      w > 16
        ? [
            [w, 0],
            [w, h],
            [w - f, h],
            [w - f, 0],
            [w - 2 * f, 0],
            [w - 2 * f, h],
          ]
        : [
            [w, 0],
            [w, h],
          ],
  }[kind];
  return 'polygon(' + [[0, 0], ...p, [0, h]].map((q) => x(q[0]) + ' ' + q[1] + 'px').join(',') + ')';
}
const kindOf = (i) => DAY.rounds[i].category;
/* LABELS. A name or number is either fully on its strip or fully off it, never across the end.
     taper = how much of the strip's end is shaped and so can't hold text. */
const PAD = 14; /* words inside a strip start here; everything else hangs on the 20 px margins */
const taper = (kind, h) => ({ people: h * 0.28, places: h * 0.4 + 7, events: h * 0.3, things: 13, final: 24 })[kind];
const seat = (kind, w, h, text, pad) =>
  pad + text <= w - taper(kind, h) ? { on: 1, x: pad } : { on: 0, x: Math.max(pad, w + 9) };
/* a row has a name on the left and a value that prefers the right-hand column */
function seatRow(kind, W, w, h, name, value, mixed) {
  const t = taper(kind, h),
    n = seat(kind, w, h, name, PAD),
    col = W - Math.max(PAD, mixed ? taper('places', h) : t) - value,
    end = n.x + name;
  let v;
  if (w + 8 <= col) v = { on: 0, x: col, m: 'col' };
  else if (col + value <= w - t + 0.5) v = { on: 1, x: col, m: 'full' };
  else if (n.on && w - t - value >= end + 10) v = { on: 1, x: w - t - value, m: 'tip' };
  else v = { on: 0, x: w + 9, m: 'past' };
  const ok = v.on ? n.on : end + 8 <= v.x && v.x + value <= W;
  return { n, v, ok: ok && end <= W };
}
/* when a label changes sides it slides there instead of jumping */
function glide(el, key, x, mode, apply) {
  const o = el[key] || (el[key] = { mode, x, d: 0, t: 0 }),
    now = performance.now();
  if (o.mode !== mode) {
    o.d = calm || rush ? 0 : o.x - x;
    o.t = now;
    o.mode = mode;
  }
  o.goal = x;
  const step = () => {
    const k = Math.min(1, (performance.now() - o.t) / 170);
    o.x = o.goal + o.d * (1 - out(k));
    apply(o.x);
    return k;
  };
  if (step() < 1 && o.d && !o.live) {
    o.live = 1;
    const id = run;
    (function f() {
      if (id !== run) return;
      if (step() < 1) requestAnimationFrame(f);
      else o.live = 0;
    })();
  }
}

/* ---------- motion: one clock, skippable by a tap ---------- */
let rush = false;
const out = (t) => 1 - Math.pow(1 - t, 3),
  inout = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
function tween(ms, fn, ease) {
  const id = run;
  ease = ease || out;
  return new Promise((done) => {
    if (calm || rush || !ms) {
      fn(1);
      return done();
    }
    const t0 = performance.now();
    (function step(now) {
      if (id !== run) return; /* the screen changed: stop */
      const t = rush ? 1 : Math.min(1, Math.max(0, (now - t0) / ms));
      fn(ease(t));
      t < 1 ? requestAnimationFrame(step) : done();
    })(t0);
  });
}
const wait = (ms) => tween(ms, () => {});

/* ---------- shell ---------- */
function paint(html) {
  run++;
  rush = false;
  app.onpointerdown = null;
  window.onkeydown = null;
  app.innerHTML = html;
  $('#tc').content = getComputedStyle(document.documentElement).getPropertyValue('--f').trim();
}
const say = (t) => {
  live.textContent = '';
  setTimeout(() => {
    live.textContent = t;
  }, 60);
};
const on = (sel, fn) => {
  const e = $(sel);
  if (e) e.onclick = fn;
};

function strips(items, box, o) {
  const { still, mixed } = o || {},
    tag = still ? 'div' : 'button'; /* results aren't buttons */
  box.innerHTML = items
    .map((n, id) => {
      const inner = `<b>${esc(n)}<small></small></b><em></em>`;
      return `<${tag} class="strip"${still ? ' role="img"' : ''} data-id="${id}"><span class="lay">${inner}</span><span class="lay ink">${inner}</span>${still ? '' : '<span class="grip"></span>'}</${tag}>`;
    })
    .join('');
  const el = $$('.strip', box),
    W = box.clientWidth,
    full = W;
  const put = (id, y, h, w, kind) => {
    const e = el[id];
    kind = kind || kindOf(S.round);
    e._y = y;
    e.style.setProperty('--y', y + 'px');
    e.style.setProperty('--h', h + 'px');
    e.style.setProperty('--vr', PAD + taper(kind, h) + 'px');
    e.style.setProperty('--w', w - 2 * Math.max(2, Math.min(7, h * 0.12)) + 'px');
    $('.ink', e).style.clipPath = w > 0 ? end(kind, W, w, h) : 'inset(0 100% 0 0)';
    if (!e._m) return;
    const p = seatRow(kind, W, w, h, e._m.name, e._m.value, mixed);
    glide(e, '_n', p.n.x, p.n.on, (x) =>
      $$('b', e).forEach((b) => {
        b.style.transform = `translateX(${x - PAD}px)`;
      }),
    );
    glide(e, '_v', p.v.x, p.v.m, (x) =>
      $$('em', e).forEach((m) => {
        m.style.transform = `translate(${x}px,-50%)`;
      }),
    );
  };
  /* Measure the finished labels, and set the name narrower if that is what it takes to clear the end. */
  const measure = (id, h, w, value, note, kind) => {
    const e = el[id],
      b = $('.ink b', e),
      sm = $('.ink small', e),
      m = $('.ink em', e);
    kind = kind || kindOf(S.round);
    e.classList.add('told');
    e.style.setProperty('--h', h + 'px');
    m.textContent = value;
    sm.textContent = note || '';
    const v = Math.ceil(m.offsetWidth);
    let n;
    for (const [st, sz] of [
      [92, 1],
      [84, 1],
      [76, 1],
      [70, 0.95],
      [64, 0.9],
      [62, 0.84],
    ]) {
      $$('b', e).forEach((x) => {
        x.style.fontStretch = st + '%';
        x.style.fontSize = sz === 1 ? '' : `calc(clamp(18px,var(--h)*.33,23px)*${sz})`;
      });
      n = Math.ceil(b.offsetWidth);
      if (seatRow(kind, W, w, h, n, v, mixed).ok) break;
    }
    sm.textContent = '';
    m.textContent = '';
    $$('em', e).forEach((x) => {
      x.style.width = v + 'px';
    });
    e._m = { name: n, value: v };
  };
  return { el, W, full, put, measure };
}
const rows = (box, max) => {
  const gap = 5,
    h = Math.min(max, (box.clientHeight - gap * 4) / 5);
  const y0 = Math.max(0, (box.clientHeight - 5 * h - 4 * gap) / 2);
  return { h, gap, y: (i) => y0 + i * (h + gap) };
};
