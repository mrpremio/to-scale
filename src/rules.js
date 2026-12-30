/* RULES AND SCORING. No screens, no content, so it runs in the browser and in Node.

   Eight rounds, 100 points each. A point means the same thing in every kind of round: each question carries a tolerance,
   `tol`, which is the miss worth half marks. Twice that miss is worth a quarter, three times an eighth, and so on.
   Tolerances were set so that a guess with nothing behind it earns about 30 on any question. */
(function (root) {
  const ROUND_MAX = 100;
  const FIRST_YEAR = 1000; /* the timeline is the same for every question, so it gives nothing away */
  const AGE_FROM = 2026; /* "how long ago" is counted from here, so a game scores the same whenever it is played */

  const clamp = (s) => Math.max(0, Math.min(ROUND_MAX, Math.round(s)));
  const share = (a, b) => (a > 0 && b > 0 && isFinite(a) && isFinite(b) ? Math.min(a, b) / Math.max(a, b) : 0);
  const total = (scores) => scores.reduce((a, b) => a + (b || 0), 0);

  /* ---------- putting things in order ---------- */

  const length = (round, v) => (round.scale === 'since' ? round.since - v : v);
  /* the correct order of item indexes, longest strip first */
  const trueOrder = (round) =>
    round.items
      .map((_, i) => i)
      .sort((a, b) => length(round, round.items[b].value) - length(round, round.items[a].value));
  /* how many places each strip is from where it belongs, added up: 0 to 12, always even */
  const placesOff = (order, truth) => order.reduce((s, id, i) => s + Math.abs(i - truth.indexOf(id)), 0);
  /* only seven misses are possible, so ordering has a table instead of a curve */
  const ORDER = [100, 86, 64, 44, 27, 13, 0];

  /* A starting arrangement that is always well wrong, and always the same for one question. */
  function startOrder(round, seed) {
    let s = 7;
    for (const c of String(seed)) s = (s * 31 + c.charCodeAt(0)) >>> 0;
    const random = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
    const truth = trueOrder(round);
    for (let k = 0; k < 500; k++) {
      const o = truth.slice();
      for (let i = o.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [o[i], o[j]] = [o[j], o[i]];
      }
      if (placesOff(o, truth) === 10) return o;
    }
    return truth.slice().reverse();
  }

  /* ---------- splitting a whole ---------- */

  /* the true shares in whole percents that add up to 100, which is all the control can make */
  function whole(parts) {
    const f = parts.map((p) => Math.floor(p.share));
    const left = 100 - f.reduce((a, b) => a + b, 0);
    parts
      .map((p, i) => [p.share - f[i], i])
      .sort((x, y) => y[0] - x[0])
      .slice(0, left)
      .forEach((x) => f[x[1]]++);
    return f;
  }
  /* how much of the whole sits in the wrong part, in percent */
  const misplaced = (a, parts) => {
    const t = whole(parts);
    return a.reduce((s, x, i) => s + Math.abs(x - t[i]), 0) / 2;
  };
  /* a split starts even, every time, so the start says nothing about the answer */
  const startSplit = (r) => {
    const n = r.parts.length;
    return Array.from({ length: n }, (_, i) => Math.floor(100 / n) + (i < 100 % n ? 1 : 0));
  };

  /* ---------- color, measured the way eyes compare it (OKLab) ---------- */

  const rad = Math.PI / 180;
  const linear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const lab = (h) => {
    const [r, g, b] = rgb(h).map((x) => linear(x / 255));
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [
      0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
      1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
      0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
    ];
  };
  const colorGap = (a, b) => {
    const [x, y] = [lab(a), lab(b)];
    return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
  };
  const hue = (h) => {
    const [, x, y] = lab(h);
    return Math.atan2(y, x) / rad;
  };
  /* how far round the color wheel two colors are, in degrees */
  const hueOff = (a, b) => Math.abs((((hue(a) - hue(b)) % 360) + 540) % 360 - 180);

  /* ---------- drawing a line, and finding a place ---------- */

  const hidden = (r) => r.series.slice(r.known - r.from + 1);
  /* how far off a drawn line was, on average */
  const drawGap = (r, a) => hidden(r).reduce((s, v, i) => s + Math.abs(v - a[i]), 0) / a.length;
  const miles = (a, b) => {
    const h =
      Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
      Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lon - a.lon) * rad) / 2) ** 2;
    return 7917.5 * Math.asin(Math.min(1, Math.sqrt(h)));
  };

  /* ---------- the score ---------- */

  /* the first sliver of a miss is free, because a thumb can't be perfect */
  const SLIVER = { slider: 0.025, scale: 0.015, timeline: 0.012, split: 1, color: 0.06, draw: 0.02, map: 30 };

  /* how far out an answer is, in units that suit the question */
  function miss(r, a) {
    switch (r.format) {
      case 'slider':
        return -Math.log(share(a, r.value) || 1e-9);
      case 'scale':
        return -Math.log(share(a, r.target.value) || 1e-9);
      /* years, against how long ago it was: ten years out matters for 1980 and hardly at all for 1200 */
      case 'timeline':
        return Math.abs(a - r.year) / Math.min(520, Math.max(110, AGE_FROM - r.year));
      case 'split':
        return misplaced(a, r.parts);
      /* which color first (a sixth of the wheel is a different color), then how light or dark */
      case 'color':
        return Math.hypot(hueOff(a, r.target.hex) / 60, (lab(a)[0] - lab(r.target.hex)[0]) / 0.35);
      /* the average gap, against how far the real line moved */
      case 'draw': {
        const v = [...hidden(r), r.series[r.known - r.from]];
        return drawGap(r, a) / (Math.max(...v) - Math.min(...v));
      }
      case 'map':
        return miles({ lat: a[0], lon: a[1] }, r.target);
    }
    return 1e9;
  }

  function scoreRound(r, a) {
    if (r.format === 'order') return ORDER[placesOff(a, trueOrder(r)) / 2];
    return clamp(100 * 2 ** -(Math.max(0, miss(r, a) - SLIVER[r.format]) / r.tol));
  }

  /* the best answer the control allows */
  function ideal(r) {
    switch (r.format) {
      case 'order':
        return trueOrder(r);
      case 'slider':
        return r.value;
      case 'scale':
        return r.target.value;
      case 'timeline':
        return r.year;
      case 'split':
        return whole(r.parts);
      case 'color':
        return r.target.hex;
      case 'draw':
        return hidden(r);
      case 'map':
        return [r.target.lat, r.target.lon];
    }
  }

  const api = {
    ROUND_MAX, FIRST_YEAR, share, total, length, trueOrder, placesOff, startOrder, misplaced, startSplit,
    rgb, lab, colorGap, hueOff, hidden, drawGap, miles, scoreRound, ideal,
  };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Rules = api;
})(typeof self !== 'undefined' ? self : this);
