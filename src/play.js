/* THE ROUNDS: asking, locking in, and revealing the answer. color.js, draw.js and map.js add three more kinds. */
function progress() {
  const cur = S.round,
    last = S.scores;
  return (
    `<header class="prog"><button id="back" aria-label="Home"><svg viewBox="0 0 11 18" aria-hidden="true"><path d="M10 1 2 9l8 8" fill="none" stroke="currentColor" stroke-width="2.5"/></svg></button>` +
    DAY.rounds
      .map(
        (r, i) =>
          `<i class="${i === cur ? 'now' : ''}" data-k="${kindOf(i)}" data-s="${last[i] == null ? '' : last[i]}"><b></b></i>`,
      )
      .join('') +
    '</header>'
  );
}
function drawProgress() {
  $$('.prog i').forEach((e) => {
    const W = e.clientWidth,
      h = e.clientHeight,
      s = e.dataset.s;
    e.style.setProperty('--end', end(e.dataset.k, W, W, h));
    $('b', e).style.clipPath = s === '' ? 'inset(0 100% 0 0)' : end(e.dataset.k, W, (W * s) / 100, h);
  });
  on('#back', () => {
    S.view = 'home';
    save();
    render();
  });
}

/* ---------- a round: the question and one control, nothing else ---------- */
const FORMAT = {
  order: { ask: orderRound, told: orderTold },
  slider: { control: sliderControl, told: sliderTold },
  scale: { control: scaleControl, told: scaleTold },
  timeline: { control: timeControl, told: timeTold },
  split: { control: splitControl, told: splitTold },
};
function play() {
  const r = DAY.rounds[S.round],
    f = FORMAT[r.format];
  if (S.phase === 'told') return f.told(r, false);
  f.ask ? f.ask(r) : askWith(r, f);
}
const ask = (r) => `<div class="head"><h1>${esc(r.question)}</h1></div>`;
function askWith(r, f) {
  paint(
    `${progress()}${ask(r)}<div class="stage ctl ${r.format}" id="st" ${r.format === 'split' ? '' : `tabindex="0" role="slider" aria-label="${esc(r.question)}"`}></div><button class="go" id="go">Lock it in</button>`,
  );
  drawProgress();
  const go = $('#go');
  go.disabled = S.draft == null;
  f.control(r, $('#st'), (v) => {
    S.draft = v;
    save();
    go.disabled = false;
  });
  on('#go', () => {
    if (S.draft == null) return;
    answer(S.draft);
    f.told(r, true);
  });
}
const definition = (r) => esc(r.measure + '.' + (r.asOfText ? ' ' + r.asOfText + '.' : ''));

function orderRound(r) {
  if (S.phase === 'told') return orderTold(r, false);
  if (!S.order) {
    S.order = R.startOrder(r, r.id);
    save();
  }
  paint(`${progress()}${ask(r)}
      <div class="stage" id="st"></div><button class="go" id="go">Lock it in</button>`);
  drawProgress();
  const box = $('#st'),
    g = rows(box, 92),
    k = strips(
      r.items.map((x) => x.name),
      box,
    );
  const lay = (skip) =>
    S.order.forEach((id, i) => {
      if (id !== skip) k.put(id, g.y(i), g.h, k.full);
      k.el[id].setAttribute('aria-label', `${r.items[id].name}, ${nth(i)} of 5`);
    });
  lay();
  /* keep the reading order for assistive tech and Tab in step with what is on screen */
  const domOrder = () => {
    const f = document.activeElement;
    S.order.forEach((id) => box.appendChild(k.el[id]));
    if (f && f.classList.contains('strip')) f.focus({ preventScroll: true });
  };
  domOrder();
  let held = null; /* picked up by tap or keyboard */
  const settle = () =>
    k.el.forEach((e) => {
      e.classList.add('settle', 'moving');
      clearTimeout(e._t);
      e._t = setTimeout(() => e.classList.remove('settle', 'moving'), 220);
    });
  const move = (id, to) => {
    const from = S.order.indexOf(id);
    if (from === to) return;
    S.order.splice(from, 1);
    S.order.splice(to, 0, id);
    save();
    buzz();
  };
  const drop = () => {
    if (held != null) k.el[held].classList.remove('held');
    held = null;
  };
  k.el.forEach((e, id) => {
    e.setAttribute('aria-roledescription', 'sortable strip');
    e.onpointerdown = (ev) => {
      if (ev.button) return;
      ev.preventDefault();
      e.focus({ preventScroll: true });
      const box0 = box.getBoundingClientRect(),
        y0 = ev.clientY,
        start = g.y(S.order.indexOf(id));
      let going = false;
      const text = $('b', e),
        tx = text.offsetWidth,
        x = ev.clientX - box0.left;
      try {
        e.setPointerCapture(ev.pointerId);
      } catch (x) {}
      const mv = (m) => {
        const dy = m.clientY - y0;
        if (!going) {
          if (Math.abs(dy) < 5) return;
          going = true;
          drop();
          e.classList.remove('settle');
          e.classList.add('held');
          if (x < tx + 44) {
            const s = k.W - PAD - tx - g.h * 0.5;
            $$('b', e).forEach((b) => {
              b.style.transform = `translateX(${s}px)`;
            });
            $('.grip', e).style.opacity = 0;
          }
        }
        const y = Math.max(g.y(0) - g.h * 0.35, Math.min(g.y(4) + g.h * 0.35, start + dy));
        k.put(id, y, g.h, k.full);
        const to = Math.max(0, Math.min(4, Math.round((y - g.y(0)) / (g.h + g.gap))));
        if (to !== S.order.indexOf(id)) {
          move(id, to);
          S.order.forEach((o, i) => {
            if (o === id) return;
            const n = k.el[o];
            if (n._y !== g.y(i)) {
              n.classList.add('settle');
              k.put(o, g.y(i), g.h, k.full);
            }
          });
        }
      };
      const up = () => {
        e.onpointermove = e.onpointerup = e.onpointercancel = null;
        $$('b', e).forEach((b) => {
          b.style.transform = '';
        });
        $('.grip', e).style.opacity = '';
        if (going) {
          e.classList.remove('held');
          settle();
          lay();
          domOrder();
          say(`${r.items[id].name}, ${nth(S.order.indexOf(id))}`);
        } else if (held == null) {
          held = id;
          e.classList.add('held');
          say(`${r.items[id].name} picked up. Choose a place.`);
        } else {
          const h = held,
            to = S.order.indexOf(id);
          drop();
          if (h !== id) {
            settle();
            move(h, to);
            lay();
            domOrder();
            say(`${r.items[h].name}, ${nth(to)}`);
          }
        }
      };
      e.onpointermove = mv;
      e.onpointerup = up;
      e.onpointercancel = up;
    };
    e.onclick = (ev) => {
      if (ev.detail === 0) pick(id);
    }; /* screen readers and Enter/Space */
    e.onkeydown = (ev) => {
      const d = { ArrowUp: -1, ArrowDown: 1 }[ev.key];
      if (!d) return;
      ev.preventDefault();
      const i = S.order.indexOf(id),
        to = i + d;
      if (to < 0 || to > 4) return;
      if (held === id) {
        settle();
        move(id, to);
        lay();
        domOrder();
        say(`${r.items[id].name}, ${nth(to)}`);
      } else k.el[S.order[to]].focus();
    };
  });
  function pick(id) {
    if (held === id) return drop();
    if (held == null) {
      held = id;
      k.el[id].classList.add('held');
      say(`${r.items[id].name} picked up. Arrow keys move it.`);
    } else {
      const h = held;
      drop();
      settle();
      move(h, S.order.indexOf(id));
      lay();
      domOrder();
    }
  }
  on('#go', () => {
    drop();
    const from = { h: g.h, top: box.getBoundingClientRect().top + g.y(0) };
    answer(S.order.slice());
    orderTold(r, from);
  });
}

function answer(a) {
  const r = DAY.rounds[S.round];
  S.answers[S.round] = a;
  S.scores[S.round] = R.scoreRound(r, a);
  S.phase = 'told';
  save();
}
const source = (r) =>
  `<p class="srcs">${definition(r)} <a href="${esc(r.source.url)}" target="_blank" rel="noopener">${esc(r.source.name)}</a></p>`;
const nextLabel = () => (S.round < DAY.rounds.length - 1 ? 'Next round' : 'See my total');
function told(r, stage) {
  paint(`${progress()}<div class="head score"><p class="asked" id="ask">${esc(r.question)}</p><strong id="sc" class="late">0</strong><p id="why" class="late"></p></div>${stage}
      <div class="after late" id="af"><p class="fact">${esc(r.fact)}</p>${source(r)}</div><button class="go late" id="go">${nextLabel()}</button>`);
  /* until the reveal reaches it, the strip for this round in the header stays empty */
  const seg = $$('.prog i')[S.round];
  seg.dataset.s = 0;
  drawProgress();
  on('#go', next);
  app.onpointerdown = (e) => {
    if (!e.target.closest('button,a')) rush = true;
  };
  return { seg, score: S.scores[S.round] };
}
async function finish(t, why, instant) {
  const s = t.score,
    W = t.seg.clientWidth,
    h = t.seg.clientHeight;
  $('#why').textContent = why;
  $('#ask').remove();
  $('#sc').classList.add('on');
  $('#why').classList.add('on');
  await tween(instant ? 0 : 420, (x) => {
    $('#sc').textContent = Math.round(s * x);
    $('b', t.seg).style.clipPath = end(kindOf(S.round), W, (W * s * x) / 100, h);
  });
  $('#af').classList.add('on');
  $('#go').classList.add('on');
  say(`${s} points. ${why}`);
}
function next() {
  S.phase = 'ask';
  S.order = null;
  S.draft = null;
  if (S.round < DAY.rounds.length - 1) {
    S.round++;
    S.view = 'play';
  } else S.view = 'done';
  save();
  render();
}

/* The reveal: every strip was the same length because nobody knew. Each one is cut to its true length from the bottom up,
     your mistakes show as a broken staircase, then the strips slide into the right order. */
async function orderTold(r, from) {
  const t = told(r, '<div class="stage" id="st"></div>'),
    mine = S.answers[S.round],
    truth = R.trueOrder(r);
  const box = $('#st'),
    g = rows(box, 84),
    k = strips(
      r.items.map((x) => x.name),
      box,
      { still: true },
    ),
    max = R.length(r, r.items[truth[0]].value);
  const wOf = (id) => (k.full * R.length(r, r.items[id].value)) / max,
    val = (id, s) =>
      $$('em', k.el[id]).forEach((e) => {
        e.textContent = s;
      });
  k.el.forEach((e, id) => {
    e.style.touchAction = 'auto';
    e.setAttribute(
      'aria-label',
      `${r.items[id].name}: ${show(r, r.items[id].value)}. You said ${nth(mine.indexOf(id))}.`,
    );
  });
  const home = mine.filter((id, i) => id === truth[i]).length,
    astray = R.placesOff(mine, truth);
  const why =
    home === 5
      ? 'All five in the right place.'
      : `${home || 'None'} of 5 in the right place. You lose points for every place a strip is off, ${astray} here.`;
  const placed = (id) => {
    const m = mine.indexOf(id),
      by = Math.abs(m - truth.indexOf(id));
    return `${by} place${by > 1 ? 's' : ''} off`;
  };
  const notes = () =>
    truth.forEach((id, i) => {
      if (mine[i] !== id)
        $$('small', k.el[id]).forEach((e) => {
          e.textContent = placed(id);
        });
    });
  truth.forEach((id, i) => k.measure(id, g.h, wOf(id), show(r, r.items[id].value), mine[i] !== id ? placed(id) : ''));
  if (!from) {
    truth.forEach((id, i) => {
      k.put(id, g.y(i), g.h, wOf(id));
      val(id, show(r, r.items[id].value));
    });
    notes();
    return finish(t, why, true);
  }
  const off = from.top - box.getBoundingClientRect().top,
    y0 = (i) => off + i * (from.h + 5);
  mine.forEach((id, i) => k.put(id, y0(i), from.h, k.full));
  await tween(
    300,
    (x) => mine.forEach((id, i) => k.put(id, y0(i) + (g.y(i) - y0(i)) * x, from.h + (g.h - from.h) * x, k.full)),
    inout,
  );
  for (let i = 4; i >= 0; i--) {
    const id = mine[i],
      v = r.items[id].value,
      w = wOf(id),
      one = decs(r);
    await tween(i ? 430 : 620, (x) => {
      k.put(id, g.y(i), g.h, k.full + (w - k.full) * x);
      if (x > 0.06)
        val(
          id,
          r.unit.since
            ? x < 1
              ? Math.round(r.since - (r.since - v) * x)
              : v
            : show(r, one ? v * x : Math.round(v * x)),
        );
    });
    val(id, show(r, v));
  }
  await wait(260);
  if (t.score < 100) {
    const at = mine.reduce((o, id, i) => ((o[id] = g.y(i)), o), {});
    await tween(560, (x) => truth.forEach((id, i) => k.put(id, at[id] + (g.y(i) - at[id]) * x, g.h, wOf(id))), inout);
    notes();
  }
  finish(t, why);
}

const off = (g, v) => {
  if (g === v) return 'Exactly right.';
  const x = Math.max(g, v) / Math.min(g, v),
    low = g < v;
  if (x >= 2)
    return low
      ? `The real number is ${x >= 10 ? commas(Math.round(x)) : +x.toFixed(1)} times yours.`
      : `You were ${x >= 10 ? commas(Math.round(x)) : +x.toFixed(1)} times too high.`;
  const p = (Math.abs(g - v) / v) * 100;
  return p < 1 ? `Less than 1% ${low ? 'under' : 'over'}.` : `${Math.round(p)}% ${low ? 'under' : 'over'}.`;
};

/* The reveals. The control stays as it was. Your white handle stays where you left it; the truth arrives in the day's ink. */
async function lineTold(o, g, v, was, why, live, r) {
  const t = told(r, '<div class="stage" id="st"></div>'),
    box = $('#st'),
    W = box.clientWidth;
  box.innerHTML = `<div class="set tellset"><p class="mark real"><small>${was}</small><span class="num">${o.text(v)}</span></p><div class="rail"><i></i>${dot}${dot}</div><p class="mark you"><small>You said</small><span class="num">${o.text(g)}</span></p></div>`;
  const [real, mine] = $$('.dot', box),
    above = $('.mark.real', box),
    below = $('.mark.you', box),
    sit = (e, x) => {
      const w = e.offsetWidth;
      e.style.transform = `translateX(${clampTo(x - w / 2, 0, W - w)}px)`;
    },
    at = (p) => {
      real.style.transform = `translateX(${p * W}px)`;
    },
    a = o.pos(g),
    b = o.pos(v);
  real.classList.add('ink');
  mine.style.transform = `translateX(${a * W}px)`;
  sit(below, a * W);
  sit(above, b * W);
  if (!live) {
    at(b);
    return finish(t, why, true);
  }
  above.style.opacity = 0;
  at(a);
  await wait(320);
  await tween(1100, (x) => at(a + (b - a) * x), inout);
  above.style.opacity = 1;
  await wait(200);
  finish(t, why);
}
function sliderTold(r, live) {
  const g = S.answers[S.round];
  return lineTold(slideSpec(r), g, r.value, r.past ? 'It was' : 'It is', S.scores[S.round] === 100 ? 'Spot on.' : off(g, r.value), live, r);
}
function timeTold(r, live) {
  const g = S.answers[S.round],
    d = Math.abs(g - r.year);
  return lineTold(
    timeSpec(),
    g,
    r.year,
    'It was',
    d ? `${d} year${d > 1 ? 's' : ''} too ${g < r.year ? 'early' : 'late'}.` : 'Exactly right.',
    live,
    r,
  );
}
async function scaleTold(r, live) {
  const t = told(r, '<div class="stage" id="st"></div>'),
    g = S.answers[S.round],
    v = r.target.value,
    K = r.known.value,
    box = $('#st'),
    F = box.clientWidth,
    e = scaleHtml(r, box);
  $('.set', box).insertAdjacentHTML(
    'beforeend',
    `<p class="lab said">You said ${esc(scaleText(r, scaleSnap(r, g)))}</p>`,
  );
  const p = Math.round((Math.abs(g - v) / v) * 100),
    why =
      t.score === 100
        ? 'Spot on.'
        : g === v || !p
          ? 'The right length.'
          : R.share(g, v) >= 0.5
            ? `${p}% too ${g < v ? 'short' : 'long'}.`
            : g < v
              ? 'Less than half as long as it should be.'
              : 'More than twice as long as it should be.';
  const U0 = scaleFit(g / K, F),
    U1 = scaleFit(Math.max(g, v) / K, F),
    put = (x) => {
      const U = U0 + (U1 - U0) * x;
      e.width(e.known, U);
      e.width(e.yours, (g / K) * U);
      e.at(e.dot, (g / K) * U);
      e.width(e.real, (v / K) * U * x);
    };
  if (!live) {
    put(1);
    e.value.textContent = scaleText(r, v);
    return finish(t, why, true);
  }
  put(0);
  await wait(320);
  await tween(1200, put, inout);
  e.value.textContent = scaleText(r, v);
  await wait(200);
  finish(t, why);
}
async function splitTold(r, live) {
  const t = told(r, '<div class="stage" id="st"></div>'),
    g = S.answers[S.round],
    v = r.parts.map((p) => p.share),
    box = $('#st'),
    e = splitHtml(r, box, Math.min(48, box.clientHeight / v.length)),
    from = cutsOf(g),
    to = cutsOf(v),
    pc = (x) => (x % 1 && x < 10 ? x.toFixed(1) : Math.round(x)) + '%';
  e.lines.forEach((b, i) => {
    e.line(i, from[i]);
    b.tabIndex = -1;
    b.disabled = true;
  });
  const put = (x) => {
    const c = from.map((f, i) => f + (to[i] - f) * x),
      all = [0, ...c, 100];
    e.bands(c);
    e.labels.forEach((l, i) => {
      $('b', l).textContent = x === 1 ? pc(v[i]) : Math.round(all[i + 1] - all[i]) + '%';
      if (x === 1) $('b', l).insertAdjacentHTML('afterend', `<small>you said ${g[i]}%</small>`);
    });
  };
  const wrong = Math.round(R.misplaced(g, r.parts)),
    why = wrong ? `${wrong}% of the whole in the wrong part.` : 'Shared out just right.';
  if (!live) {
    put(1);
    return finish(t, why, true);
  }
  put(0);
  await wait(320);
  await tween(1200, put, inout);
  await wait(200);
  finish(t, why);
}
