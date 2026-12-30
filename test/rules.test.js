/* node --test test/rules.test.js */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const R = require('../src/rules.js');
const QUESTIONS = new Function(
  fs.readFileSync(path.join(__dirname, '../src/questions.js'), 'utf8') + ';return QUESTIONS',
)();

test('there is one round of each kind', () => {
  assert.equal(QUESTIONS.length, 8);
  assert.equal(new Set(QUESTIONS.map((r) => r.format)).size, 8);
});

for (const r of QUESTIONS) {
  test(`${r.format}: a perfect answer earns 100`, () => {
    assert.equal(R.scoreRound(r, R.ideal(r)), 100);
  });
}

test('ordering starts well wrong, and the same way every time', () => {
  const r = QUESTIONS.find((q) => q.format === 'order');
  const start = R.startOrder(r, r.id);
  assert.deepEqual(start, R.startOrder(r, r.id));
  assert.ok(R.scoreRound(r, start) <= 20);
});

test('a miss as big as the tolerance earns about half', () => {
  const r = QUESTIONS.find((q) => q.format === 'slider');
  const score = R.scoreRound(r, r.value * Math.exp(r.tol));
  assert.ok(score >= 48 && score <= 53, String(score));
});
