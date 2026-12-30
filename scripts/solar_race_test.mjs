// Run after solar_offline.mjs. Use Playwright Core from the test environment.
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { HERE_WE_GO_MCQ_BANK } from '../src/data/hereWeGoMcqBank.js';
const { chromium } = await import(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
});
const answers = new Map(
  HERE_WE_GO_MCQ_BANK.filter((q) => q.question).map((q) => [
    q.question.replace(/[_\s]/g, ''),
    q.options[q.answer],
  ]),
);
const expected = [
  '太陽',
  '水星',
  '金星',
  '地球',
  '火星',
  '木星',
  '土星',
  '天王星',
  '海王星',
  '冥王星 · 矮行星',
];

async function run(width, height) {
  const p = await browser.newPage({ viewport: { width, height }, hasTouch: true });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 230));
  });
  p.on('request', (r) => {
    if (/^https?:/.test(r.url())) errors.push(r.url());
  });
  // Only the test clock advances. No skip, answer or debug flags in the racer.
  await p.addInitScript(() => {
    let tick = 1000,
      id = 0;
    const queue = new Map();
    performance.now = () => tick;
    window.requestAnimationFrame = (f) => {
      queue.set(++id, f);
      return id;
    };
    window.cancelAnimationFrame = (n) => queue.delete(n);
    window.tick = (ms) => {
      tick += ms;
      const tasks = [...queue.values()];
      queue.clear();
      for (const f of tasks) f(tick);
    };
    const timer = setTimeout.bind(window);
    window.setTimeout = (f, ms, ...args) => timer(f, ms === 1550 ? 20 : ms, ...args);
    window.DeviceOrientationEvent = class {
      static async requestPermission() {
        return 'denied';
      }
    };
  });
  const frame = async (ms) => {
    await p.evaluate((ms) => window.tick(ms), ms);
    await p.waitForTimeout(55);
  };
  const click = async (selector) => p.locator(selector).evaluate((el) => el.click());
  await p.goto(pathToFileURL('../Solar-System-Run.html').href);
  await p.waitForSelector('.ready .action', { state: 'attached' });
  await frame(0);
  await click('.mini');
  await p.waitForTimeout(50);
  assert.equal(await p.locator('.station strong').innerText(), 'Sun');
  await click('.mini');
  await click('.tilt');
  await p.waitForTimeout(90);
  assert.match(await p.locator('.tilt').innerText(), /方向鍵/);
  await click('.action');
  await frame(0);
  let lane = 1,
    score = 0;
  async function steer(to, keyboard = false) {
    while (lane !== to) {
      if (keyboard) await p.keyboard.press(to > lane ? 'ArrowRight' : 'ArrowLeft');
      else
        await p
          .locator(to > lane ? '.rightKey' : '.leftKey')
          .evaluate((el) => el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })));
      lane += Math.sign(to - lane);
    }
  }
  for (let i = 0; i < 10; i++) {
    if (i) {
      const blocked = Number(await p.locator('.dial').getAttribute('data-state'));
      await steer(i === 2 ? blocked : (blocked + 1) % 3);
      await frame(3480);
      assert.equal(await p.locator('.dial').getAttribute('data-state'), i === 2 ? 'hit' : '');
      await frame(1500);
    } else await frame(3000);
    await frame(1);
    assert.equal(await p.locator('.station strong').innerText(), expected[i]);
    const q = (await p.locator('.sentence').textContent()).replace(/\s/g, '');
    const options = await p.locator('.sign span').allTextContents();
    assert.equal(options.length, 3);
    const answer = options.indexOf(answers.get(q));
    assert.ok(answer >= 0, q);
    await steer(i === 3 ? (answer + 1) % 3 : answer, i % 2 === 0);
    const unclipped = await p.evaluate(() => {
      const rect = (el) => el.getBoundingClientRect();
      const header = rect(document.querySelector('header'));
      const card = document.querySelector('aside'),
        b = rect(card);
      const stats = document.querySelector('.stats');
      return (
        stats.scrollHeight <= stats.clientHeight + 2 &&
        card.scrollHeight <= card.clientHeight + 1 &&
        [...document.querySelectorAll('.sign')].every((el) => {
          const r = rect(el);
          return (
            r.x >= 0 &&
            r.right <= innerWidth &&
            r.y > header.bottom &&
            (r.top >= b.bottom || r.left >= b.right || r.right <= b.left || r.bottom <= b.top)
          );
        })
      );
    });
    assert.ok(unclipped, 'layout ' + width + ' ' + i + ' ' + q);
    await frame(4800);
    assert.equal(await p.locator('.stats strong').last().innerText(), score + ' / 10');
    await frame(i ? 219 : 209);
    if (i !== 3) score++;
    assert.equal(await p.locator('.stats strong').last().innerText(), score + ' / 10');
  }
  await frame(4100);
  assert.equal(await p.locator('.result h1').innerText(), '9 / 10');
  assert.equal(await p.locator('.review').count(), 10);
  await click('.action');
  await frame(0);
  assert.equal(await p.locator('.station strong').innerText(), '太陽');
  assert.equal(await p.locator('.stats strong').first().innerText(), '1:42');
  await p.setViewportSize({ width: height, height: width });
  await p.waitForSelector('.paused', { state: 'attached' });
  assert.ok(await p.locator('.action').isDisabled());
  await click('.orient button:nth-child(' + (width > height ? '1' : '2') + ')');
  await click('.action');
  await frame(50);
  assert.equal(await p.locator('.running').count(), 1);
  assert.deepEqual(errors, []);
  await p.close();
  console.log(
    'PASS',
    width,
    height,
    'offline, ten stops, 9/10, collision, replay, orientation and controls',
  );
}
try {
  await run(390, 844);
  await run(844, 390);
} finally {
  await browser.close();
}
