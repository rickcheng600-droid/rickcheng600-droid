// The only development dependency drives an installed Chromium or Chrome.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright-core';
import model from '../src/model.js';

const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN || '/usr/bin/google-chrome',
  headless: true
});
try {
  const context = await browser.newContext({
    offline: true, locale: 'zh-CN', viewport: {width:1280, height:960}, acceptDownloads:true
  });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', req => { if (/^https?:/.test(req.url())) errors.push('External request'); });
  await page.goto(new URL('../TankLab.html',import.meta.url).href);
  assert.equal(await page.textContent('#pv'), '59.9%');
  assert.equal(await page.textContent('#rowA td:nth-child(3)'), '24.5');
  await page.click('#play');
  await page.waitForFunction(() => Number(document.querySelector('#seek').value) > 1010);
  await page.click('#play');
  await page.click('[data-tick="0"]');
  assert.equal(await page.textContent('#time'), '0.0 s');
  await page.click('[data-scene="windup"]');
  assert.match(await page.textContent('#rowB'), /13.43/);
  assert.match(await page.textContent('#rowA'), /2.12/);
  const [download] = await Promise.all([page.waitForEvent('download'),page.click('#export')]);
  const raw = await readFile(await download.path(),'utf8');
  const expected = model.csv(model.compare({}, {...model.defaults, clamp:false}));
  assert.ok(raw === expected, 'Downloaded CSV differs from the independent Node run');
  console.log('All 1,801 CSV rows match the Node model');
  for (const width of [1380,1080,901,840,680,600,390,320]) {
    await page.setViewportSize({width, height:900});
    for (const lang of ['en','zh-CN']) {
      if (await page.getAttribute('html','lang') !== lang) await page.click('#lang');
      assert.equal(await page.getAttribute('html','lang'), lang);
      await page.click('[data-scene="limit"]');
      assert.match(await page.textContent('#finding'), /6.64/);
      await page.click('#reset');
      await page.fill('#kp','-1');
      assert.equal(await page.isDisabled('#export'), true);
      await page.fill('#kp','3.1');
      assert.equal(await page.isDisabled('#export'), false);
      await page.click('[data-mode="PI"]');
      assert.equal(await page.isDisabled('#kd'), true);
      await page.click('#pin');
      await page.click('[data-mode="P"]');
      assert.equal(await page.isDisabled('#ki'), true);
      assert.match(await page.textContent('#refHint'), /Kp 3.1/);
      await page.click('#clear');
      assert.equal(await page.textContent('#refLabel'), 'B · P');
      const overflows = await page.evaluate(() =>
        [...document.querySelectorAll('body,button,.values,.keyline,.tabs,.matrix')]
          .filter(e => e.scrollWidth > e.clientWidth + 2)
          .map(e => e.id || e.className || e.tagName));
      assert.deepEqual(overflows, [], 'Overflow at ' + lang + ' ' + width + 'px in ' + overflows);
    }
    console.log(width + 'px · EN / 中文 passed');
  }
  await page.click('#reset');
  await page.click('#plot',{position:{x:120,y:60}});
  assert.notEqual(await page.inputValue('#seek'), '980');
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
