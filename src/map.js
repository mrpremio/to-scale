/* PIN ON THE MAP, for famous places and events. The pin stays in the middle and the map slides under it. Pinch, or + and −, to zoom. */
const landPath = new Path2D(WORLD.land),
  edgePath = new Path2D(WORLD.borders),
  WIDE = 1150,
  NEAR = 11000,
  FAR = 620; /* the whole world's width in pixels, to start and at the limits */
const toXY = (lat, lon) => [
    (lon + 180) / 360,
    0.5 - Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) / 2 / Math.PI,
  ],
  wrap = (x) => x - Math.floor(x);
const toLL = (x, y) => [
  +((Math.atan(Math.sinh((0.5 - y) * 2 * Math.PI)) * 180) / Math.PI).toFixed(2),
  +(wrap(x) * 360 - 180).toFixed(2),
];
const NORTH = toXY(80, 0)[1],
  SOUTH = toXY(-77, 0)[1];
function mapView(box) {
  box.innerHTML = '<canvas></canvas>';
  const c = $('canvas', box),
    W = box.clientWidth,
    H = box.clientHeight,
    dpr = Math.min(3, devicePixelRatio || 1),
    g = c.getContext('2d'),
    css = (v) => getComputedStyle(box).getPropertyValue(v).trim(),
    sea = css('--f'),
    land = css('--i');
  c.width = W * dpr;
  c.height = H * dpr;
  const draw = (cx, cy, wide) => {
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = sea;
    g.fillRect(0, 0, W, H);
    const k = wide / 20000,
      half = W / 2 / wide;
    for (let n = Math.floor(cx - half - 0.1); n <= Math.floor(cx + half + 0.1); n++) {
      if (n + 1.1 < cx - half || n - 0.1 > cx + half) continue;
      g.setTransform(k * dpr, 0, 0, k * dpr, (W / 2 + (n - cx) * wide) * dpr, (H / 2 - cy * wide) * dpr);
      g.fillStyle = land;
      g.fill(landPath);
      g.strokeStyle = sea;
      g.lineWidth = (wide > 3000 ? 1.4 : 0.9) / k;
      g.globalAlpha = 0.6;
      g.stroke(edgePath);
      g.globalAlpha = 1;
    }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  return { draw, g, W, H, sea, land, at: (x, y, cx, cy, wide) => [W / 2 + (x - cx) * wide, H / 2 + (y - cy) * wide] };
}
const PIN =
  '<svg class="pin" viewBox="0 0 44 58" aria-hidden="true"><path d="M22 56C22 56 41 34 41 21A19 19 0 1 0 3 21C3 34 22 56 22 56Z" fill="var(--hand)" stroke="var(--handink)" stroke-width="3"/><circle cx="22" cy="21" r="6.5" fill="var(--handink)"/></svg><span class="pinhole"></span>';
function mapControl(r, box, set) {
  const v = mapView(box);
  box.insertAdjacentHTML(
    'beforeend',
    PIN +
      '<div class="zoom"><button aria-label="Zoom in" id="zin">+</button><button aria-label="Zoom out" id="zout">−</button></div>',
  );
  let [x, y] = S.draft ? toXY(...S.draft) : toXY(18, 8),
    wide = WIDE,
    stop = () => {},
    raf = 0;
  const on = new Map();
  const paintMap = () => {
      raf = 0;
      v.draw(x, y, wide);
    },
    draw = () => {
      if (!raf) {
        const id = run;
        raf = requestAnimationFrame(() => {
          if (id === run) paintMap();
        });
      }
      aria(box, -180, 180, toLL(x, y)[1], toLL(x, y).join(', '));
    };
  const put = (a, b, w) => {
      x = a;
      y = clampTo(b, NORTH, SOUTH);
      wide = clampTo(w || wide, FAR, NEAR);
      draw();
    },
    done = () => {
      x = wrap(x);
      set(toLL(x, y));
    };
  const glideTo = (a, b, w, ms) => {
    stop();
    const x0 = x,
      y0 = y,
      w0 = wide;
    stop = ease(0, 1, ms, (k) => put(x0 + (a - x0) * k, y0 + (b - y0) * k, w0 * (w / w0) ** k));
  };
  /* one finger slides, two fingers pinch: the map under the middle of the pinch stays under it */
  box.addEventListener(
    'touchstart',
    (e) => {
      if (e.cancelable) e.preventDefault();
    },
    { passive: false },
  );
  let from = null,
    went = false;
  const grip = () => {
    const p = [...on.values()],
      b = box.getBoundingClientRect(),
      mx = p.reduce((s, q) => s + q.x, 0) / p.length - b.left - v.W / 2,
      my = p.reduce((s, q) => s + q.y, 0) / p.length - b.top - v.H / 2;
    return { mx, my, gap: p.length > 1 ? Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) : 0 };
  };
  const hold = () => {
    if (!on.size) {
      from = null;
      return;
    }
    const g = grip();
    from = { ...g, x: x + g.mx / wide, y: y + g.my / wide, wide };
  };
  box.onpointerdown = (e) => {
    if (e.button || on.size > 1) return;
    e.preventDefault();
    stop();
    if (!on.size) went = false;
    on.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY });
    try {
      box.setPointerCapture(e.pointerId);
    } catch (x) {}
    if (on.size > 1) went = true;
    hold();
  };
  box.onpointermove = (e) => {
    const q = on.get(e.pointerId);
    if (!q) return;
    q.x = e.clientX;
    q.y = e.clientY;
    if (!went) {
      if (Math.hypot(q.x - q.x0, q.y - q.y0) < 4) return;
      went = true;
      hold();
    }
    box.classList.add('on');
    const g = grip(),
      w = from.gap && g.gap ? clampTo((from.wide * g.gap) / from.gap, FAR, NEAR) : from.wide;
    put(from.x - g.mx / w, from.y - g.my / w, w);
    done();
    if (Math.abs(from.x - x - g.mx / w) > 0.5) hold();
  };
  box.onpointerup = box.onpointercancel = (e) => {
    const q = on.get(e.pointerId);
    if (!q) return;
    on.delete(e.pointerId);
    if (!on.size) box.classList.remove('on');
    if (!went && e.type === 'pointerup') {
      const b = box.getBoundingClientRect(),
        a = x + (q.x - b.left - v.W / 2) / wide,
        c = clampTo(y + (q.y - b.top - v.H / 2) / wide, NORTH, SOUTH);
      set(toLL(a, c));
      glideTo(a, c, wide, 280);
    } else hold();
  };
  $$('.zoom button', box).forEach((b, i) => {
    b.onpointerdown = b.ontouchstart = (e) => e.stopPropagation();
    b.onclick = () => glideTo(x, y, clampTo(wide * (i ? 1 / 1.9 : 1.9), FAR, NEAR), 240);
  });
  box.onkeydown = (e) => {
    const d = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
    if (d) {
      e.preventDefault();
      put(x + (d[0] * 6) / wide, y + (d[1] * 6) / wide);
      done();
    } else if (e.key === '+' || e.key === '=') $('#zin').click();
    else if (e.key === '-') $('#zout').click();
  };
  if (!S.draft) {
    const x1 = x;
    x += 0.07;
    paintMap();
    glideTo(x1, y, wide, 900);
  } else paintMap(); /* it slides into place, which shows that it slides */
}
const milesOff = (r, a) => R.miles({ lat: a[0], lon: a[1] }, r.target),
  sayMiles = (m) =>
    m < 30 ? 'Right on it.' : `${commas(m < 200 ? Math.round(m) : Math.round(m / 10) * 10)} miles away.`;
const pinAt = (v, p, fill, line, size) => {
  v.g.beginPath();
  v.g.arc(p[0], p[1], size, 0, 7);
  v.g.fillStyle = fill;
  v.g.fill();
  v.g.lineWidth = 3;
  v.g.strokeStyle = line;
  v.g.stroke();
};
const close = (a, b) => {
  while (b[0] - a[0] > 0.5) b[0]--;
  while (a[0] - b[0] > 0.5) b[0]++;
  return b;
};
const frame = (v, ps) => {
  const xs = ps.map((p) => p[0]),
    ys = ps.map((p) => p[1]),
    lo = Math.min,
    hi = Math.max;
  return {
    cx: (lo(...xs) + hi(...xs)) / 2,
    cy: (lo(...ys) + hi(...ys)) / 2,
    wide: clampTo(
      lo((v.W - 110) / hi(1e-6, hi(...xs) - lo(...xs)), (v.H - 120) / hi(1e-6, hi(...ys) - lo(...ys))),
      330,
      3600,
    ),
  };
};
async function mapTold(r, live) {
  const t = told(r, '<div class="stage map" id="st"></div>'),
    g = S.answers[S.round],
    box = $('#st'),
    v = mapView(box),
    a = toXY(...g),
    b = close(a, toXY(r.target.lat, r.target.lon)),
    f = frame(v, [a, b]),
    up = a[1] < b[1];
  box.insertAdjacentHTML(
    'beforeend',
    `<span class="tag you">You</span><span class="tag true">${esc(r.target.name)}</span>`,
  );
  const [you, real] = $$('.tag', box);
  const put = (z, k) => {
    const cx = a[0] + (f.cx - a[0]) * z,
      cy = a[1] + (f.cy - a[1]) * z,
      wide = WIDE * (f.wide / WIDE) ** z,
      p = v.at(...a, cx, cy, wide),
      q = v.at(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, cx, cy, wide);
    v.draw(cx, cy, wide);
    if (k) {
      v.g.beginPath();
      v.g.moveTo(...p);
      v.g.lineTo(...q);
      v.g.lineWidth = 5;
      v.g.strokeStyle = '#fff';
      v.g.stroke();
      pinAt(v, q, v.land, v.sea, 10);
    }
    pinAt(v, p, '#fff', '#111', 9);
    seatTag(you, p[0], p[1], v.W, v.H, up);
    real.style.opacity = k < 1 ? 0 : 1;
    if (k === 1) seatTag(real, q[0], q[1], v.W, v.H, !up);
  };
  const why = sayMiles(milesOff(r, g));
  if (!live) {
    put(1, 1);
    return finish(t, why, true);
  }
  put(0, 0);
  await wait(300);
  await tween(700, (z) => put(z, 0), inout);
  await tween(700, (k) => put(1, k), inout);
  await wait(200);
  finish(t, why);
}
Object.assign(FORMAT, { map: { control: mapControl, told: mapTold } });
