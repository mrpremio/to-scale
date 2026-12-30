/* DRAW THE LINE. The first years are drawn; your finger carries the line to the end. Any part can be drawn over, or start again.
   Scored on the average gap between the two lines, compared with how far the real one moved. The reveal shades that gap. */
const amount = (r, v) => (r.unit.pre || '') + commas(v, r.dp || 0) + (r.unit.suf || '');
const atYear = (r, y) => r.series[y - r.from],
  withYears = (r, a) => a.map((v, i) => [r.known + 1 + i, v]);
function plot(r, box) {
  const W = box.clientWidth,
    H = Math.min(box.clientHeight, 420),
    y0 = (box.clientHeight - H) / 2,
    T = y0 + 20,
    B = y0 + H - 30,
    w = W - 8,
    X = (y) => ((y - r.from) / (r.to - r.from)) * (w - 5) + 4,
    Y = (v) => B - (v / r.top) * (B - T),
    P = (pts) => pts.map((p, i) => `${i ? 'L' : 'M'}${X(p[0]).toFixed(1)} ${Y(p[1]).toFixed(1)}`).join('');
  const known = r.series.slice(0, r.known - r.from + 1).map((v, i) => [r.from + i, v]),
    step = 10 ** -(r.dp || 0);
  box.innerHTML = `<svg class="plot" aria-hidden="true"><rect class="todo" x="${X(r.known)}" y="${T}" width="${X(r.to) - X(r.known)}" height="${B - T}"/>${[0, 0.5, 1].map((k) => `<path class="g" d="M0 ${Y(r.top * k)}H${W}"/>${k || atYear(r, r.from) > r.top * 0.1 ? `<text x="0" y="${Y(r.top * k) - 6}">${esc(amount({ ...r, dp: (r.top * k) % 1 ? 1 : 0 }, r.top * k))}</text>` : ''}`).join('')}<path class="gap"/><path class="k" d="${P(known)}"/><path class="y"/><path class="r"/><text x="0" y="${B + 22}">${r.from}</text>${X(r.known) > 62 ? `<text x="${X(r.known)}" y="${B + 22}" text-anchor="middle">${r.known}</text>` : ''}<text x="${W}" y="${B + 22}" text-anchor="end" class="last">${r.to}</text></svg>`;
  return {
    W,
    X,
    Y,
    P,
    T,
    B,
    year: (x) => clampTo(Math.round(r.from + ((x - 4) / (w - 5)) * (r.to - r.from)), r.known + 1, r.to),
    val: (y) => tidy(clampTo(Math.round((((B - y) / (B - T)) * r.top) / step) * step, 0, r.top)),
    last: [r.known, atYear(r, r.known)],
    you: $('.y', box),
    real: $('.r', box),
    gap: $('.gap', box),
  };
}
function drawControl(r, box, set) {
  const p = plot(r, box),
    go = $('#go'),
    n = r.to - r.known;
  box.insertAdjacentHTML('beforeend', `${dot}<p class="live"></p><button class="redo" id="redo">Start again</button>`);
  const d = $('.dot', box),
    tag = $('.live', box),
    redo = $('#redo');
  let a = S.draft ? S.draft.slice() : [],
    at = a.length - 1,
    stop = () => {};
  const sit = (x, y, text) => {
    d.style.transform = `translate(${x}px,${y}px)`;
    tag.textContent = text;
    const w = tag.offsetWidth;
    tag.style.transform = `translate(${clampTo(x - w / 2, 0, p.W - w)}px,${y - 62 < p.T + 24 ? y + 26 : y - 62}px)`;
  };
  const draw = () => {
    p.you.setAttribute('d', a.length ? p.P([p.last, ...withYears(r, a)]) : '');
    const q = at < 0 ? p.last : [r.known + 1 + at, a[at]];
    sit(p.X(q[0]), p.Y(q[1]), `${q[0]}: ${amount(r, q[1])}`);
    go.textContent = a.length < n ? `Draw to ${r.to}` : 'Lock it in';
    go.disabled = a.length < n;
    redo.style.visibility = a.length ? 'visible' : 'hidden';
    aria(box, 0, r.top, q[1], `${q[0]}, ${amount(r, q[1])}`);
  };
  const put = (x, y) => {
    stop();
    const i = p.year(x) - r.known - 1,
      v = p.val(y),
      from = Math.min(at, a.length - 1),
      v0 = from < 0 ? p.last[1] : a[from];
    for (let k = Math.min(from, i); k <= Math.max(from, i); k++)
      if (k >= 0) a[k] = k === i || from === i ? v : +(v0 + ((v - v0) * (k - from)) / (i - from)).toFixed(2);
    at = i;
    draw();
    if (a.length === n) set(a.slice());
  };
  track(box, {
    start: (x, y) => {
      at = a.length ? Math.min(p.year(x) - r.known - 1, a.length - 1) : -1;
      return { x, y };
    },
    move: (dx, dy, s) => put(s.x + dx, s.y + dy),
    tap: put,
  });
  box.onkeydown = (e) => {
    const k = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
    if (!k || e.target !== box) return;
    e.preventDefault();
    const q = at < 0 ? p.last : [r.known + 1 + at, a[at]];
    put(p.X(q[0] + k[0]), p.Y(q[1] + (k[1] * r.top) / 50));
  };
  redo.onpointerdown = redo.ontouchstart = (e) => e.stopPropagation();
  redo.onclick = () => {
    stop();
    a = [];
    at = -1;
    S.draft = null;
    save();
    draw();
  };
  draw();
  if (!a.length) {
    const x = p.X(p.last[0]),
      y = p.Y(p.last[1]);
    let off = false;
    stop = () => {
      off = true;
    };
    tween(
      1500,
      (t) => {
        if (!off && !a.length) d.style.transform = `translate(${x + 46 * Math.sin(Math.PI * t)}px,${y}px)`;
      },
      inout,
    );
  } /* the handle leans the way it wants to go */
}
const seatTag = (e, x, y, W, H, up) => {
  const w = e.offsetWidth,
    h = e.offsetHeight;
  e.style.transform = `translate(${clampTo(x - w / 2, 2, W - w - 2)}px,${clampTo(up ? y - h - 15 : y + 15, 2, H - h - 2)}px)`;
};
async function drawTold(r, live) {
  const t = told(r, '<div class="stage draw" id="st"></div>'),
    a = S.answers[S.round],
    box = $('#st'),
    p = plot(r, box),
    mine = withYears(r, a),
    truth = mine.map(([y]) => [y, atYear(r, y)]);
  p.you.setAttribute('d', p.P([p.last, ...mine]));
  $('.todo', box).remove();
  box.insertAdjacentHTML(
    'beforeend',
    `<span class="tag you">You</span><span class="tag true">${r.to}: ${esc(amount(r, atYear(r, r.to)))}</span>`,
  );
  const [you, real] = $$('.tag', box),
    H = box.clientHeight,
    m = Math.floor(a.length * 0.5);
  seatTag(you, p.X(mine[m][0]), p.Y(a[m]), p.W, H, a[m] >= truth[m][1]);
  real.style.opacity = 0;
  const put = (k) => {
    const w = Math.floor(k * truth.length),
      pts = [p.last, ...truth.slice(0, w)];
    p.real.setAttribute('d', w ? p.P(pts) : '');
    p.gap.setAttribute('d', w ? p.P([...pts, ...mine.slice(0, w).reverse()]) + 'Z' : '');
    if (k === 1) {
      real.style.opacity = 1;
      $('.last', box).remove(); /* the tag says the year */
      seatTag(real, p.X(r.to), p.Y(atYear(r, r.to)), p.W, H, atYear(r, r.to) >= a[a.length - 1]);
    }
  };
  const gap = R.drawGap(r, a),
    why =
      t.score > 97
        ? 'Almost exactly right.'
        : `Your line was ${amount({ ...r, dp: gap < 10 && r.dp ? 1 : 0 }, Math.max(gap, r.dp ? 0.1 : 1))} off on average. The shaded gap costs you points.`;
  if (!live) {
    put(1);
    return finish(t, why, true);
  }
  await wait(300);
  await tween(1500, put, inout);
  await wait(200);
  finish(t, why);
}
Object.assign(FORMAT, { draw: { control: drawControl, told: drawTold } });
