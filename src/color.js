/* MATCH THE COLOR. Slide around the colors and the picture changes with you; the reveal puts yours beside the real one.
   The palette holds every hue and lightness at the real color's strength, so the exact answer is always there to find. */
const hslOf = (hex) => {
  const [r, g, b] = R.rgb(hex).map((x) => x / 255),
    a = Math.max(r, g, b),
    z = Math.min(r, g, b),
    l = (a + z) / 2,
    c = a - z;
  return { s: c ? c / (1 - Math.abs(2 * l - 1)) : 0, l };
};
const hsl = (h, s, l) => {
  h = ((h % 360) + 360) % 360;
  const c = s * Math.min(l, 1 - l),
    f = (n) => {
      const k = (n + h / 30) % 12;
      return l - c * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    };
  return (
    '#' +
    [f(0), f(8), f(4)]
      .map((x) =>
        Math.round(clampTo(x, 0, 1) * 255)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
      .toUpperCase()
  );
};
const shadeAt = (r, p, q) => hsl(-60 + 360 * p, hslOf(r.target.hex).s, 0.92 - 0.84 * q);
const whereIs = (r, hex) => {
  let best = [0, 0],
    g = 9;
  for (let i = 0; i <= 120; i++)
    for (let j = 0; j <= 60; j++) {
      const d = R.colorGap(shadeAt(r, i / 120, j / 60), hex);
      if (d < g) {
        g = d;
        best = [i / 120, j / 60];
      }
    }
  return best;
};
/* the picture is a small drawing that comes with the question, with COLOR where the player's color goes */
const ART = (r, c) => r.svg.replace(/COLOR/g, c);
const scene = (inner) =>
  `<svg viewBox="0 0 240 190" preserveAspectRatio="xMidYMid meet" aria-hidden="true">${inner}</svg>`;
/* two colors, one picture: the left of the line in one, the right in the other */
const halves = (r, a, b, x) =>
  scene(
    `<defs><clipPath id="hl"><path d="M-900 -900H${x}V1100H-900Z"/></clipPath><clipPath id="hr"><path d="M${x} -900H1300V1100H${x}Z"/></clipPath></defs><rect x="-900" y="-900" width="${900 + x}" height="2000" fill="${a}" opacity=".16"/><rect x="${x}" y="-900" width="${1300 - x}" height="2000" fill="${b}" opacity=".16"/><g clip-path="url(#hl)">${ART(r, a)}</g><g clip-path="url(#hr)">${ART(r, b)}</g>`,
  );
function colorControl(r, box, set) {
  box.innerHTML = `<div class="mix"><div class="scene"></div><div class="pal"><canvas></canvas>${dot}</div></div>`;
  const pal = $('.pal', box),
    sc = $('.scene', box),
    d = $('.dot', box),
    W = pal.clientWidth,
    H = pal.clientHeight,
    top = pal.offsetTop,
    c = $('canvas', box),
    w = (c.width = 180),
    h = (c.height = 90),
    g = c.getContext('2d'),
    im = g.createImageData(w, h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) im.data.set([...R.rgb(shadeAt(r, x / (w - 1), y / (h - 1))), 255], (y * w + x) * 4);
  g.putImageData(im, 0, 0);
  let [p, q] = S.draft ? whereIs(r, S.draft) : [0.72, 0.42];
  const draw = () => {
      const k = shadeAt(r, p, q);
      sc.innerHTML = scene(ART(r, k));
      d.style.transform = `translate(${p * W}px,${q * H}px)`;
      d.style.background = k;
      aria(box, 0, 100, Math.round(p * 100), `color ${k}`);
    },
    put = (a, b) => {
      p = clampTo(a, 0, 1);
      q = clampTo(b, 0, 1);
      draw();
      set(shadeAt(r, p, q));
    };
  draw();
  track(box, {
    start: (x, y) => {
      if (y >= top && Math.hypot(x - p * W, y - top - q * H) > 44) put(x / W, (y - top) / H);
      return { p, q };
    },
    move: (dx, dy, s) => put(s.p + dx / W, s.q + dy / H),
    tap: (x, y) => {
      if (y >= top - 10) put(x / W, (y - top) / H);
    },
  });
  box.onkeydown = (e) => {
    const k = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (k) {
      e.preventDefault();
      put(p + k[0] * 0.01, q + k[1] * 0.02);
    }
  };
}
async function colorTold(r, live) {
  const t = told(r, '<div class="stage" id="st"></div>'),
    g = S.answers[S.round],
    v = r.target.hex,
    box = $('#st');
  box.innerHTML = `<div class="mix"><div class="scene"></div></div><span class="sw" style="left:0">You</span><span class="sw" style="right:0">${esc(r.target.name)}</span>`;
  const sc = $('.scene', box),
    right = $$('.sw', box)[1];
  const put = (k) => {
      sc.innerHTML = halves(r, g, v, 420 - 300 * k);
      right.style.opacity = k;
    },
    dl = R.lab(g)[0] - R.lab(v)[0],
    gap = R.colorGap(g, v);
  const why =
    gap >= 0.03 && R.hueOff(g, r.target.hex) > 35
      ? 'A different color altogether.'
      : gap < 0.03
        ? 'You can hardly tell them apart.'
        : Math.abs(dl) > gap * 0.7
          ? `Yours was too ${dl > 0 ? 'light' : 'dark'}.`
          : 'Close, but not quite the shade.';
  if (!live) {
    put(1);
    return finish(t, why, true);
  }
  put(0);
  await wait(400);
  await tween(1000, put, inout);
  await wait(200);
  finish(t, why);
}
Object.assign(FORMAT, { color: { control: colorControl, told: colorTold } });
