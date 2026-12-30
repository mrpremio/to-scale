/* THE GAME AROUND THE ROUNDS: start, results, sharing, and keeping your place. Nothing leaves the browser. */
DAY = { rounds: QUESTIONS };
const SAVED = 'to-scale-demo-1';
const blank = () => ({ view: 'home', round: 0, phase: 'ask', order: null, draft: null, answers: [], scores: [] });
const save = () => {
  try {
    localStorage.setItem(SAVED, JSON.stringify(S));
  } catch (e) {
    /* private tab: the game lasts as long as the page */
  }
};
function load() {
  try {
    const s = JSON.parse(localStorage.getItem(SAVED));
    if (s && Array.isArray(s.answers) && VIEWS[s.view] && s.round < DAY.rounds.length) return s;
  } catch (e) {
    /* nothing saved, or not readable: start fresh */
  }
  return blank();
}

const VIEWS = { home, play, done, recap };
const render = () => VIEWS[S.view]();
const show2 = (view) => {
  S.view = view;
  save();
  render();
};
const again = () => {
  S = { ...blank(), view: 'play' };
  save();
  render();
};
const topBar = (right) => `<header class="top"><span class="logo">To Scale</span><span>${right}</span></header>`;

/* What you do in each kind of round, with a small drawing of it. Shown before the first game. */
const HOW = {
  scale: ['Stretch a bar to the right size', '<path class="f" d="M3 6h12v8H3zM3 18h22v8H3z"/><circle class="k" cx="25" cy="22" r="4.5"/>'],
  color: ['Match the color of a real thing', '<circle class="l" cx="16" cy="16" r="12"/><path class="f" d="M16 4a12 12 0 0 1 0 24z"/>'],
  order: ['Put five things in order', '<path class="f" d="M3 5h26v5H3zM3 13.500h19v5H3zM3 22h12v5H3z"/>'],
  split: ['Divide a whole into its parts', '<path class="f" d="M7 3h18v8H7zM7 13h18v10H7zM7 25h18v4H7z"/>'],
  draw: ['Draw the rest of a chart', '<path class="l" d="M3 26l7-6 6 2"/><path class="l" stroke-dasharray="3 4" d="M16 22l6-12 7-5"/>'],
  slider: ['Guess a number', '<path class="l" d="M3 16h26"/><circle class="k" cx="20" cy="16" r="6"/>'],
  timeline: ['Guess the year', '<path class="l" d="M3 22h26M6 18v8M16 18v8M26 18v8"/><path class="f" d="M20 15l-5-8h10z"/>'],
  map: ['Find the place on a map', '<path class="f" fill-rule="evenodd" d="M16 3a9 9 0 0 1 9 9c0 6-9 17-9 17S7 18 7 12a9 9 0 0 1 9-9zm0 5.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7z"/>'],
};
const howList = () =>
  `<ol class="stage how">${DAY.rounds.map((r) => `<li><svg viewBox="0 0 32 32" aria-hidden="true">${HOW[r.format][1]}</svg>${HOW[r.format][0]}</li>`).join('')}</ol>`;

/* Before a game: what you will do. During and after one: a strip per round, as long as its score. */
function home() {
  const n = S.scores.length;
  const over = n === DAY.rounds.length;
  const begun = n || S.draft != null || S.order;
  const line = over
    ? `You scored ${R.total(S.scores)} out of ${n * R.ROUND_MAX}.`
    : begun
      ? `${n} of ${DAY.rounds.length} rounds done, ${R.total(S.scores)} points so far.`
      : 'I made a daily five-question game for friends. This demo has one of each kind of question, eight in all. The closer your guess, the more points you get, up to 100 each.';
  paint(`${topBar('Demo')}
    <h1 class="state">${over ? 'All eight done' : begun ? 'Keep playing' : 'A demo of my daily guessing game'}</h1><p class="lead">${line}</p>
    ${begun ? `<ul class="stage kinds">${DAY.rounds.map((r) => `<li><span>${KIND_NAMES[r.format]}</span><span class="ink" aria-hidden="true">${KIND_NAMES[r.format]}</span></li>`).join('')}</ul>` : howList()}
    <button class="go" id="go">${over ? 'See your card' : begun ? 'Keep playing' : 'Play'}</button>
    ${begun ? '<button class="alt" id="again">Start over</button>' : ''}`);
  const inks = $$('.kinds .ink');
  const set = (x) =>
    inks.forEach((e, i) => {
      const W = e.clientWidth;
      const part = (S.scores[i] || 0) / 100;
      e.style.clipPath = end(DAY.rounds[i].category, W, W * part * x, e.clientHeight);
    });
  tween(700, set);
  on('#go', () => show2(over ? 'done' : 'play'));
  on('#again', again);
}

function done() {
  const sum = R.total(S.scores);
  paint(`${topBar(`${sum} of ${DAY.rounds.length * R.ROUND_MAX}`)}
    <div class="stage" id="st"><canvas class="card" role="img" aria-label="Your card: ${sum} out of ${DAY.rounds.length * R.ROUND_MAX}."></canvas></div>
    <button class="go" id="share">${canShare() ? 'Share picture' : 'Save picture'}</button>
    <div class="links"><button id="rounds">Round by round</button><button id="again">Play again</button></div>`);
  const box = $('#st');
  const c = $('.card');
  const W = Math.round(Math.min(box.clientWidth, box.clientHeight * 0.8));
  const H = Math.round(W * 1.25);
  const dpr = Math.min(3, devicePixelRatio || 1);
  c.style.cssText = `width:${W}px;height:${H}px;left:${(box.clientWidth - W) / 2}px;top:${(box.clientHeight - H) / 2}px`;
  const put = (x) => drawCard(c, DAY.rounds, S.scores, W * dpr, H * dpr, x);
  if (S.seen) put(1);
  else tween(1100, put);
  S.seen = true;
  save();
  on('#share', givePicture);
  on('#rounds', () => show2('recap'));
  on('#again', again);
}

/* one line per round: what you said and what it was */
function recapLine(r, a) {
  switch (r.format) {
    case 'order': {
      const n = R.placesOff(a, R.trueOrder(r));
      return n ? `${n} places off in all` : 'All in the right place';
    }
    case 'slider':
      return `You said ${words(r, a)}. It ${r.past ? 'was' : 'is'} ${words(r, r.value)}`;
    case 'scale':
      return `You said ${scaleText(r, a)}. It is ${scaleText(r, r.target.value)}`;
    case 'timeline':
      return `You said ${a}. It was ${r.year}`;
    case 'split':
      return `You said ${a.join(', ')}. It is ${R.ideal(r).join(', ')}`;
    case 'color':
      return `<i style="background:${a}"></i> yours, <i style="background:${r.target.hex}"></i> the real one`;
    case 'draw':
      return `Off by ${amount(r, Math.round(R.drawGap(r, a)))} a year on average`;
    case 'map':
      return sayMiles(milesOff(r, a)).replace(/\.$/, '');
  }
}
function recap() {
  paint(`${topBar(`${R.total(S.scores)} of ${DAY.rounds.length * R.ROUND_MAX}`)}
    <ol class="recap">${DAY.rounds.map((r, i) => `<li><span>${esc(r.title)}<small>${recapLine(r, S.answers[i])}</small></span><b>${S.scores[i]}</b></li>`).join('')}</ol>
    <button class="go" id="go">Back to your card</button>`);
  on('#go', () => show2('done'));
}

/* ---------- the card as a picture: the share sheet on a phone, a download on a computer ---------- */
const canShare = () => !!navigator.canShare && window.isSecureContext && navigator.maxTouchPoints > 0;
async function givePicture() {
  const c = document.createElement('canvas');
  drawCard(c, DAY.rounds, S.scores, 1080, 1350);
  const blob = await new Promise((ok) => c.toBlob(ok, 'image/png'));
  const file = new File([blob], 'to-scale.png', { type: 'image/png' });
  if (canShare() && navigator.canShare({ files: [file] })) {
    try {
      return await navigator.share({ files: [file] });
    } catch (e) {
      if (e.name === 'AbortError') return;
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 20000);
}

/* ---------- start ---------- */
let size = [innerWidth, innerHeight];
let resizing;
addEventListener('resize', () => {
  clearTimeout(resizing);
  resizing = setTimeout(() => {
    if (innerWidth === size[0] && Math.abs(innerHeight - size[1]) < 20) return;
    size = [innerWidth, innerHeight];
    render();
  }, 120);
});
matchMedia('(prefers-color-scheme:dark)').addEventListener('change', () => render());
document.addEventListener('gesturestart', (e) => e.preventDefault());
S = load();
document.fonts.load('700 20px Archivo').finally(render);
