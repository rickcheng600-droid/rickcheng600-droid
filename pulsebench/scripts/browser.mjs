// Exercise the actual bundled page with Chrome. The probes live in a temporary copy.
import {mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';

function probe() {
  const check = (condition, msg) => { if (!condition) throw new Error(msg); };
  const el = id => document.getElementById(id);
  const input = (id, value) => {
    el(id).value = value;
    el(id).dispatchEvent(new Event('input', {bubbles: true}));
  };
  const press = ms => document.querySelector('[data-scan="' + ms + '"]').click();
  try {
    check(el('count').textContent === '6 / 10', 'initial count');
    check(el('points').children.length === 16, 'samples');
    el('leds').children[2].click();
    check(el('detail').textContent.startsWith('Q2'), 'step selection');
    const lang = document.documentElement.lang;
    el('lang').click();
    check(document.documentElement.lang !== lang && el('detail').textContent.startsWith('Q2'), 'language');
    press(80);
    check(el('count').textContent === '9 / 10', '80 ms');
    input('phasePct', 25);
    check(el('count').textContent === '10 / 10', 'offset');
    input('raK', '');
    check(el('export').disabled && el('count').textContent === '—', 'invalid input');
    el('reset').click();
    input('targetSec', 2);
    check(!el('apply').disabled, 'E12 suggestion');
    el('apply').click();
    check(el('rbK').value === '12', 'E12 selection');
    el('reset').click();
    press(10);
    check(el('count').textContent === '10 / 10', '10 ms');
    check(document.documentElement.scrollWidth <= window.innerWidth + 2, 'horizontal overflow');
    document.body.setAttribute('data-smoke', 'ok');
  } catch (error) {
    document.body.setAttribute('data-smoke', 'failed ' + error.message);
  }
}

const dir = mkdtempSync(join(tmpdir(), 'pulsebench-'));
try {
  const html = readFileSync(new URL('../pulsebench.html', import.meta.url), 'utf8');
  const testFile = join(dir, 'test.html');
  writeFileSync(testFile, html.replace('</body>', () => '<script>(' + probe.toString() + ')()</script></body>'));
  for (const size of ['1280,900', '390,844']) {
    const r = spawnSync(process.env.CHROME_BIN || 'google-chrome', ['--headless', '--disable-gpu',
      '--no-first-run', '--user-data-dir=' + join(dir, 'profile'), '--window-size=' + size,
      '--dump-dom', pathToFileURL(testFile).href], {encoding:'utf8', timeout:30000});
    if (r.error) throw r.error;
    const status = r.stdout.match(/<body[^>]*data-smoke="([^"]+)"/)?.[1];
    if (r.status || status !== 'ok') throw new Error(size + ' ' + (status || r.stderr.slice(-500)));
    console.log('Browser checks passed at ' + size);
  }
} finally {
  rmSync(dir, {recursive:true, force:true});
}
