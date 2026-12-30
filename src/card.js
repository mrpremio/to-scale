/* THE SHARE CARD. The kinds of round and the scores, never a question or an answer.
   Dark on color above, color on dark below, so it still reads in grey. */
const CARD_FIELD = '#5C8DF6';
const CARD_INK = '#07173F';
const KIND_NAMES = {
  order: 'Order',
  slider: 'Slider',
  scale: 'To scale',
  timeline: 'Timeline',
  split: 'Split',
  color: 'Color',
  draw: 'Draw the line',
  map: 'Map',
};

/* how far a strip reaches at a height within it: the same shaped ends as end() in strips.js, as one formula each */
function cardReach(kind, w, h, y) {
  const e = Math.min(w, h * 0.4);
  const k = Math.abs((2 * y) / h - 1);
  if (kind === 'events') return w - e * k;
  if (kind === 'places') return w - e * (1 - k);
  if (kind === 'people') {
    const r = Math.min(w, h / 2);
    return w - r + Math.sqrt(Math.max(0, r * r - (k * r) ** 2));
  }
  return w;
}

/* scores: eight numbers. grow runs 0 to 1 as the strips come in. */
function drawCard(canvas, rounds, scores, W, H, grow = 1) {
  const g = canvas.getContext('2d');
  const u = W / 1080;
  const top = H * 0.36;
  canvas.width = W;
  canvas.height = H;
  g.fillStyle = CARD_FIELD;
  g.fillRect(0, 0, W, top);
  g.fillStyle = CARD_INK;
  g.fillRect(0, top, W, H - top);
  const font = (size, weight, stretch) => (g.font = `${weight} ${stretch} ${size}px Archivo`);

  g.textBaseline = 'alphabetic';
  g.fillStyle = CARD_INK;
  font(64 * u, 800, 'expanded');
  g.fillText('To Scale', 56 * u, 112 * u);
  font(330 * u, 780, 'condensed');
  const sum = String(Math.round(Rules.total(scores) * grow));
  g.fillText(sum, 48 * u, top - 60 * u);
  const wide = g.measureText(sum).width;
  font(64 * u, 700, 'semi-condensed');
  g.fillText(`of ${rounds.length * Rules.ROUND_MAX}`, 72 * u + wide, top - 60 * u);

  const pad = 48 * u;
  const gap = 12 * u;
  const h = (H - top - 2 * pad - (rounds.length - 1) * gap) / rounds.length;
  const names = 330 * u;
  const full = W - 56 * u - names;
  rounds.forEach((r, i) => {
    const y = top + pad + i * (h + gap);
    const mid = y + h / 2 + h * 0.19;
    const strip = (w) => {
      g.beginPath();
      g.moveTo(names, y);
      for (let n = 0; n <= 40; n++) g.lineTo(names + cardReach(r.category, w, h, (h * n) / 40), y + (h * n) / 40);
      g.lineTo(names, y + h);
      g.fill();
    };
    g.fillStyle = CARD_FIELD;
    font(h * 0.52, 660, 'semi-condensed');
    g.fillText(KIND_NAMES[r.format], 56 * u, mid);
    g.globalAlpha = 0.18;
    strip(full);
    g.globalAlpha = 1;
    const w = Math.max(6 * u, (full * scores[i]) / 100) * Math.min(1, Math.max(0, grow * 1.8 - i * 0.11));
    strip(w);
    if (grow < 1) return;
    font(h * 0.6, 760, 'condensed');
    const inside = w > 130 * u;
    g.fillStyle = inside ? CARD_INK : CARD_FIELD;
    g.fillText(scores[i], names + (inside ? 20 * u : w + 16 * u), mid);
  });
}
