/* THE HAND CONTROLS: slider, timeline, to scale and split. Each is one thing to drag, its live value, and nothing else.
   One handle everywhere: a plain white circle, centred on what it moves. Drag from anywhere near it, or tap a spot.
   Nothing here depends on the true answer. */
const DOT = 16,
  dot = '<span class="dot"></span>'; /* half the handle: at either end of a line it stays on screen */
const buzz = () => {
  if (navigator.vibrate) navigator.vibrate(4);
};
const clampTo = (x, a, b) => Math.min(b, Math.max(a, x));

/* the largest 1, 2 or 5 times a power of ten that is no more than x: steps people can say out loud */
const nice = (x) => {
  const p = 10 ** Math.floor(Math.log10(x) + 1e-9),
    m = x / p + 1e-9;
  return (m >= 5 ? 5 : m >= 2 ? 2 : 1) * p;
};
const tidy = (v) => +v.toPrecision(10);
/* 1620000 reads "1.62 million"; anything smaller keeps its digits */
const words = (r, v) => {
  const big = [
    [1e12, 'trillion'],
    [1e9, 'billion'],
    [1e6, 'million'],
  ].find((b) => v >= b[0]);
  return big ? (r.unit.pre || '') + +(v / big[0]).toPrecision(4) + ' ' + big[1] + (r.unit.suf || '') : show(r, v);
};

/* One finger on a box. A second finger is ignored. An interruption leaves the answer where it was. */
function track(box, { start, move, end, tap }) {
  let id = null;
  box.addEventListener(
    'touchstart',
    (e) => {
      if (e.cancelable) e.preventDefault();
    },
    { passive: false },
  ); /* keeps the phone's back swipe off the control */
  box.onpointerdown = (e) => {
    if (e.button || id != null) return;
    e.preventDefault();
    id = e.pointerId;
    const r = box.getBoundingClientRect(),
      x0 = e.clientX,
      y0 = e.clientY,
      s = start(x0 - r.left, y0 - r.top);
    let gone = false;
    try {
      box.setPointerCapture(id);
    } catch (x) {}
    box.onpointermove = (m) => {
      if (m.pointerId !== id) return;
      const dx = m.clientX - x0,
        dy = m.clientY - y0;
      if (!gone) {
        if (Math.hypot(dx, dy) < 3) return;
        gone = true;
        box.classList.add('on');
      }
      move(dx, dy, s, m.timeStamp);
    };
    const over = (u) => {
      if (u.pointerId !== id) return;
      id = null;
      box.onpointermove = box.onpointerup = box.onpointercancel = null;
      box.classList.remove('on');
      if (gone) {
        if (end) end(s);
      } else if (u.type === 'pointerup') tap(x0 - r.left, y0 - r.top, s);
    };
    box.onpointerup = box.onpointercancel = over;
  };
}
const KEYS = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 10, PageDown: -10 };
const keys = (el, nudge) => {
  el.onkeydown = (e) => {
    const d = KEYS[e.key];
    if (d) {
      e.preventDefault();
      nudge(d);
    }
  };
};
/* what a screen reader hears */
const aria = (el, lo, hi, v, text) => {
  el.setAttribute('aria-valuemin', lo);
  el.setAttribute('aria-valuemax', hi);
  el.setAttribute('aria-valuenow', v);
  el.setAttribute('aria-valuetext', text);
};
/* a short move of the view after the finger lifts */
function ease(from, to, ms, fn) {
  const id = run;
  if (calm) return (fn(to), () => {});
  let raf,
    t0 = performance.now();
  (function f(n) {
    if (id !== run) return;
    const t = clampTo((n - t0) / ms, 0, 1);
    fn(from + (to - from) * out(t));
    if (t < 1) raf = requestAnimationFrame(f);
  })(t0);
  return () => cancelAnimationFrame(raf);
}

/* THE LINE, used by the timeline and the slider. A slow finger moves the handle a little, a quick one covers ground;
     a quick sweep also brings the handle back under the finger. spec: ends, start, at(0..1) -> value, pos(value) -> 0..1. */
const lineHtml = (a, b) =>
  `<div class="set"><p class="fig"><span class="num"></span><small></small></p><div class="rail"><i></i>${dot}</div><p class="ends"><span>${a}</span><span>${b}</span></p></div>`;
const setBig = (box, n, unit) => {
  const b = $('.fig .num', box);
  b.textContent = n;
  $('.fig small', box).textContent = unit;
  b.style.fontSize = '';
  const w = b.offsetWidth,
    W = box.clientWidth;
  if (w > W) b.style.fontSize = Math.floor((parseFloat(getComputedStyle(b).fontSize) * W) / w) + 'px';
};
function lineControl(box, set, o) {
  box.innerHTML = lineHtml(o.ends[0], o.ends[1]);
  const W = box.clientWidth,
    d = $('.dot', box);
  let v = S.draft == null ? o.start : S.draft;
  const draw = () => {
    d.style.transform = `translateX(${o.pos(v) * W}px)`;
    setBig(box, o.text(v), o.unit(v));
    aria(box, o.min, o.max, v, (o.text(v) + ' ' + o.unit(v)).trim());
  };
  const put = (x) => {
    const n = clampTo(x, o.min, o.max);
    if (n !== v) {
      if (o.beat(n) !== o.beat(v)) buzz();
      v = n;
    }
    draw();
    set(v);
  };
  draw();
  track(box, {
    start: () => ({ from: o.pos(v), p: o.pos(v), x: 0, t: 0, fast: 0 }),
    move: (dx, dy, s, t) => {
      const step = dx - s.x,
        dt = Math.max(1, t - s.t),
        pace = s.t ? Math.abs(step) / dt : 0.3;
      s.fast = s.t ? s.fast * 0.6 + pace * 0.4 : pace;
      s.x = dx;
      s.t = t;
      const gain = clampTo((s.fast - 0.03) / 0.11, 0.15, 1);
      s.p += (step / W) * gain;
      if (s.fast > 0.2) s.p += (s.from + dx / W - s.p) * 0.3;
      s.p = clampTo(s.p, 0, 1);
      put(o.at(s.p));
    },
    tap: (x) => put(o.at(clampTo(x / W, 0, 1))),
  });
  keys(box, (k) => put(o.step(v, k)));
}
const timeSpec = () => {
  const min = R.FIRST_YEAR,
    max = new Date().getFullYear();
  return {
    min,
    max,
    ends: [min, 'Today'],
    start: Math.round((min + max) / 2),
    pos: (y) => (y - min) / (max - min),
    at: (p) => Math.round(min + p * (max - min)),
    text: String,
    unit: () => '',
    beat: (y) => Math.floor(y / 100),
    step: (y, k) => y + k,
  };
};
/* Steps of ten under the surface. Values are ones people say: 1.5 million, 1.55 million, 420,000. */
const slideSpec = (r) => {
  const [min, max] = r.range,
    D = Math.log10(max / min),
    round = (x) => {
      const g = nice(Math.max(1, x * 0.05));
      return tidy(Math.round(x / g) * g);
    };
  return {
    min,
    max,
    ends: [words(r, min), words(r, max)],
    start: min * 10 ** (D / 2),
    pos: (v) => Math.log10(v / min) / D,
    at: (p) => round(min * 10 ** (D * p)),
    text: (v) => words(r, v),
    unit: (v) => unitFor(r, v).trim(),
    beat: (v) => Math.floor(Math.log10(v) + 1e-9),
    step: (v, k) => {
      for (let i = 0; i < Math.abs(k); i++) {
        const g = nice(Math.max(1, v * (k < 0 ? 0.0499 : 0.05)));
        v = tidy(Math.round(v / g) * g + Math.sign(k) * g);
      }
      return v;
    },
  };
};
const timeControl = (r, box, set) => lineControl(box, set, timeSpec()),
  sliderControl = (r, box, set) => lineControl(box, set, slideSpec(r));

/* TO SCALE. Two bars from one left edge. Drag the end of the second. Held against the edge, the view draws back. */
const scaleText = (r, v) => show(r, v) + unitFor(r, v),
  scaleSnap = (r, v) => {
    const g = r.known.value < 10 ? 0.01 : r.known.value < 100 ? 0.1 : 1;
    return tidy(Math.max(g, Math.round(v / g) * g));
  };
const scaleFit = (q, F) => (q * 0.4 <= 0.96 ? F * 0.4 : (F * 0.7) / q); /* pixels for the known bar */
function scaleHtml(r, box) {
  const h = Math.min(84, (box.clientHeight - 2 * 38 - 34 - 26) / 2);
  box.innerHTML = `<div class="set" style="--h:${h}px"><p class="lab"><b>${esc(r.known.name)}</b> <span>${esc(scaleText(r, r.known.value))}</span></p><div class="bar2"><i class="known"></i></div><p class="lab second"><b>${esc(r.target.name)}</b> <span></span></p><div class="bar2"><i class="yours"></i><i class="real"></i>${dot}</div></div>`;
  return {
    known: $('.known', box),
    yours: $('.yours', box),
    real: $('.real', box),
    dot: $('.dot', box),
    value: $('.second span', box),
    width: (e, w) => {
      e.style.width = w + 'px';
    },
    at: (e, w) => {
      e.style.transform = `translateX(${w}px)`;
    },
  };
}
function scaleControl(r, box, set) {
  const K = r.known.value,
    F = box.clientWidth,
    e = scaleHtml(r, box);
  let v = S.draft || K,
    U = scaleFit(v / K, F),
    raf = 0,
    stop = () => {};
  const draw = () => {
    const w = (v / K) * U;
    e.width(e.known, U);
    e.width(e.yours, w);
    e.at(e.dot, w);
    e.value.textContent = scaleText(r, v);
    aria(box, 0, K * 99, v, scaleText(r, v));
  };
  const put = (x) => {
      v = clampTo(scaleSnap(r, x), scaleSnap(r, 0), K * 99);
      draw();
      set(v);
    },
    still = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };
  const settle = () => {
    const w = (v / K) * U;
    if (w > F * 0.97 || (U < F * 0.39 && w < F * 0.5)) {
      stop();
      stop = ease(U, scaleFit(v / K, F), 260, (u) => {
        U = u;
        draw();
      });
    }
  };
  draw();
  track(box, {
    start: () => {
      stop();
      still();
      return { w: (v / K) * U, over: 0 };
    },
    move: (dx, dy, s) => {
      const w = s.w + dx;
      s.over = Math.max(0, w - F);
      if (!s.over) {
        still();
        return put((Math.max(2, w) / U) * K);
      }
      if (!raf) {
        const id = run;
        let p = performance.now();
        (function pull(t) {
          if (id !== run || !s.over) return;
          const dt = clampTo(t - p, 0, 40);
          p = t;
          if (F / U < 98) U *= Math.exp(-dt / 1100);
          put((F / U) * K);
          raf = requestAnimationFrame(pull);
        })(p);
      }
    },
    end: (s) => {
      s.over = 0;
      still();
      settle();
    },
    tap: (x) => {
      put((clampTo(x, 2, F) / U) * K);
      settle();
    },
  });
  keys(box, (k) => {
    stop();
    put(v + k * Math.max(scaleSnap(r, 0), nice(v * 0.01)));
    settle();
  });
}

/* SPLIT. One whole bar cut by lines. A line moves only between its neighbours, so it changes only the two parts it separates. */
const cutsOf = (a) => a.slice(0, -1).reduce((o, x) => (o.push((o[o.length - 1] || 0) + x), o), []),
  SHADES = { 3: [100, 52, 16], 4: [100, 66, 36, 12] };
const spread = (mids, H, min) => {
  const y = mids.slice();
  for (let i = 0; i < y.length; i++) y[i] = Math.max(y[i], i ? y[i - 1] + min : min / 2);
  for (let i = y.length - 1; i >= 0; i--) y[i] = Math.min(y[i], i === y.length - 1 ? H - min / 2 : y[i + 1] - min);
  return y;
};
function splitHtml(r, box, room) {
  const n = r.parts.length,
    H = Math.min(400, box.clientHeight - 2 * DOT),
    px = H / 100;
  box.innerHTML = `<div class="set" style="height:${H}px"><div class="whole">${r.parts.map((_, i) => `<i style="--k:${SHADES[n][i]}%"></i>`).join('')}</div>${r.parts.map((p) => `<p class="part"><b></b><span>${esc(p.name)}</span></p>`).join('')}<div class="cuts">${r.parts
    .slice(1)
    .map(
      (_, i) =>
        `<button role="slider" aria-orientation="vertical" aria-label="Line between ${esc(r.parts[i].name)} and ${esc(r.parts[i + 1].name)}">${dot}</button>`,
    )
    .join('')}</div></div>`;
  const bands = $$('.whole i', box),
    labels = $$('.part', box),
    lines = $$('.cuts button', box);
  return {
    H,
    px,
    lines,
    labels,
    bands: (cuts) => {
      const c = [0, ...cuts, 100];
      bands.forEach((b, i) => {
        b.style.top = c[i] * px + 'px';
        b.style.height = (c[i + 1] - c[i]) * px + 'px';
      });
      spread(
        bands.map((_, i) => ((c[i] + c[i + 1]) / 2) * px),
        H,
        room,
      ).forEach((m, i) => {
        labels[i].style.transform = `translateY(${m}px) translateY(-50%)`;
      });
    },
    line: (i, c) => {
      lines[i].style.transform = `translateY(${c * px}px)`;
    },
  };
}
function splitControl(r, box, set) {
  const e = splitHtml(r, box, 48),
    y0 = (box.clientHeight - e.H) / 2;
  let cuts = cutsOf(S.draft || R.startSplit(r));
  const shares = () => [0, ...cuts, 100].slice(1).map((c, i) => c - (i ? cuts[i - 1] : 0));
  const draw = () => {
    const s = shares();
    e.bands(cuts);
    s.forEach((x, i) => {
      $('b', e.labels[i]).textContent = x + '%';
    });
    cuts.forEach((c, i) => {
      e.line(i, c);
      aria(e.lines[i], 0, 100, c, `${r.parts[i].name} ${s[i]}%, ${r.parts[i + 1].name} ${s[i + 1]}%`);
    });
  };
  const put = (i, c) => {
    cuts[i] = clampTo(Math.round(c), i ? cuts[i - 1] : 0, i < cuts.length - 1 ? cuts[i + 1] : 100);
    draw();
    set(shares());
  };
  const nearest = (y) =>
    cuts.reduce((b, c, i) => (Math.abs(c * e.px - y) < Math.abs(cuts[b] * e.px - y) - 0.5 ? i : b), 0);
  draw();
  track(box, {
    start: (x, y) => {
      const i = nearest(y - y0);
      return { i, from: cuts[i] };
    },
    /* two lines in one place: take the one that is free to move that way */
    move: (dx, dy, s) => {
      if (!s.go) {
        s.go = 1;
        const same = cuts.map((c, i) => (c === s.from ? i : -1)).filter((i) => i >= 0);
        s.i = dy > 0 ? same[same.length - 1] : same[0];
      }
      put(s.i, s.from + dy / e.px);
    },
    tap: (x, y) => put(nearest(y - y0), (y - y0) / e.px),
  });
  e.lines.forEach((b, i) => {
    b.onkeydown = (k) => {
      const d = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1, PageUp: -10, PageDown: 10 }[k.key];
      if (d) {
        k.preventDefault();
        put(i, cuts[i] + d);
      }
    };
  });
}
