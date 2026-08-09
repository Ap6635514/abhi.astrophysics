const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');

// Extract function from index.html
const html = fs.readFileSync('./index.html', 'utf-8');
const funcMatch = html.match(/function animateCounter\([^)]*\)\s*\{[\s\S]*?requestAnimationFrame\(step\);\r?\n\s*\}/);
const animateCounter = new Function('return ' + funcMatch[0])();

test('animateCounter', async (t) => {
  // Setup mocks
  class MockElement {
    constructor() {
      this.textContent = '';
    }
  }

  let time = 0;
  const originalPerformance = global.performance;
  global.performance = { now: () => time };

  let rafCallbacks = [];
  const originalRaf = global.requestAnimationFrame;
  global.requestAnimationFrame = (cb) => {
    rafCallbacks.push(cb);
  };

  t.afterEach(() => {
    time = 0;
    rafCallbacks = [];
  });

  t.after(() => {
    global.performance = originalPerformance;
    global.requestAnimationFrame = originalRaf;
  });

  await t.test('integer target', () => {
    const el = new MockElement();
    animateCounter(el, 100, '+', 1000);

    assert.strictEqual(rafCallbacks.length, 1);

    // 50%
    time = 500;
    rafCallbacks.shift()(time);

    // eased = 1 - Math.pow(1 - 0.5, 3) = 0.875
    // current = Math.floor(100 * 0.875) = 87
    assert.strictEqual(el.textContent, '87+');
    assert.strictEqual(rafCallbacks.length, 1);

    // 100%
    time = 1000;
    rafCallbacks.shift()(time);

    assert.strictEqual(el.textContent, '100+');
    assert.strictEqual(rafCallbacks.length, 0);
  });

  await t.test('decimal target', () => {
    const el = new MockElement();
    animateCounter(el, 99.9, '%', 1000);

    // 50%
    time = 500;
    rafCallbacks.shift()(time);

    // current = (99.9 * 0.875).toFixed(1) = 87.4
    assert.strictEqual(el.textContent, '87.4%');

    // 100%
    time = 1000;
    rafCallbacks.shift()(time);

    assert.strictEqual(el.textContent, '99.9%');
  });

  await t.test('progress exceeds 1', () => {
    const el = new MockElement();
    animateCounter(el, 50, '', 1000);

    // 150%
    time = 1500;
    rafCallbacks.shift()(time);

    // Should cap at target
    assert.strictEqual(el.textContent, '50');
    assert.strictEqual(rafCallbacks.length, 0); // No more frames queued
  });
});
