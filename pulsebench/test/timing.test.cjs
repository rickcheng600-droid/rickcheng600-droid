'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const pb = require('../src/timing.js');
const base = {raK: 2.2, rbK: 10, cUf: 10, rTolPct: 5, cTolPct: 20, scanMs: 100, phasePct: 0};
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-8, actual + ' ≠ ' + expected);
const fixture = name => readFileSync(join(__dirname, '..', 'examples', name), 'utf8').replace(/\r\n/g, '\n');

test('two-resistor astable in kΩ, µF and ms', () => {
  const r = pb.timing(base);
  close(r.highMs, 84.563956028);
  close(r.lowMs, 69.314718056);
  close(r.stepMs, 153.878674084);
  close(r.hz, 6.498626310);
  close(r.dutyPct, 54.954954955);
  close(r.loopMs, 1538.786740843);
  close(pb.timing({...base, cUf: 20}).hz, r.hz / 2);
});

test('component corners bound loop time without changing nominal count', () => {
  const r = pb.timing(base);
  close(r.minLoopMs, 1169.477923041);
  close(r.maxLoopMs, 1938.871293462);
  const s = pb.observe(base);
  close(s.shortestMs, 52.679185723);
  close(s.marginMs, -47.320814277);
  assert.deepEqual(s.rows, pb.observe({...base, cTolPct: 0, rTolPct: 0}).rows);
});

test('ten consecutive states with a capacitor cycle from 1/3 to 2/3 and back', () => {
  const r = pb.timing(base);
  const seq = pb.sequence(r);
  assert.equal(seq.length, 10);
  seq.forEach((row, i) => {
    assert.equal(row.output, 'Q' + i);
    close(row.startMs, i ? seq[i - 1].endMs : 0);
    close(row.endMs - row.startMs, r.stepMs);
  });
  close(seq[9].endMs, r.loopMs);
  close(pb.wave(r, 0).vRatio, 1 / 3);
  close(pb.wave(r, r.dutyPct / 100).vRatio, 2 / 3);
  close(pb.wave(r, 1).vRatio, 1 / 3);
  assert.equal(pb.wave(r, r.dutyPct / 100).high, false);
});

test('target is a full loop and E12 choice minimizes absolute period error', () => {
  const match = targetSec => pb.match({...base, targetSec});
  const m = match(1.6);
  close(m.idealK, 10.441560327);
  assert.equal(m.rbK, 10);
  close(m.errorPct, -3.825828697);
  assert.equal(match(.01).inRange, false);
  assert.equal(match(200).inRange, false);
  for (const rbK of [1, 3.3, 12, 470, 1000]) {
    const exact = match(pb.timing({...base, rbK}).loopMs / 1000);
    assert.equal(exact.inRange, true);
    assert.equal(exact.rbK, rbK);
  }
  const tie = pb.timing({...base, rbK: 11}).loopMs / 1000;
  assert.equal(match(tie).rbK, 10);
});

test('slow scans can miss a HIGH entirely or merge two sampled HIGHs', () => {
  const trace = pb.observe(base);
  assert.equal(trace.detected, 6);
  assert.equal(trace.missed, 4);
  const outputs = cause => trace.rows.filter(r => r.cause === cause).map(r => r.output);
  assert.deepEqual(outputs('no_high_sample'), ['Q2']);
  assert.deepEqual(outputs('no_low_between'), ['Q5', 'Q7', 'Q9']);
  assert.equal(trace.rows[2].firstHighMs, null);
  assert.equal(trace.rows[5].firstHighMs, 800);
});

test('preset and initial offset results, including a window without a sample', () => {
  for (const [scanMs, phasePct, expected] of [[10,0,10],[80,0,9],[80,25,10],[154,0,1],[154,99,0],[3000,90,0]]) {
    assert.equal(pb.observe({...base, scanMs, phasePct}).detected, expected);
  }
});

test('transition samples see the new level and the right endpoint is excluded', () => {
  const r = pb.timing(base);
  const locked = {...base, scanMs: r.stepMs};
  assert.equal(pb.samples(locked).length, 10);
  assert.ok(pb.samples(locked).every(s => s.high));
  assert.equal(pb.observe(locked).detected, 1);
  const falling = {...locked, phasePct: r.dutyPct};
  assert.ok(pb.samples(falling).every(s => !s.high));
  assert.equal(pb.observe(falling).detected, 0);
  assert.equal(pb.samples({...base, scanMs: r.highMs})[1].high, false);
});

test('bounded sample generation and exact count at extreme ratios', () => {
  const fast = {...base, raK: 1000, rbK: 1000, cUf: 1000, scanMs: .01};
  assert.equal(pb.samples(fast, 10000), null);
  assert.equal(pb.observe(fast).detected, 10);
  assert.equal(pb.samples(base, 15), null);
  assert.equal(pb.samples(base, 16).length, 16);
});

test('rejects invalid units, non-numeric values and invalid limits', () => {
  for (const [key, value] of Object.entries({raK: 0, rbK: '10', cUf: NaN, scanMs: 0,
    phasePct: 100, rTolPct: -1, cTolPct: Infinity})) {
    assert.throws(() => pb.observe({...base, [key]: value}), RangeError);
  }
  assert.throws(() => pb.match({...base, targetSec: 0}), RangeError);
  assert.throws(() => pb.samples(base, 1.1), RangeError);
  assert.throws(() => pb.wave(pb.timing(base), 1.01), RangeError);
});

test('both CSV examples reproduce the same run', () => {
  assert.equal(pb.csv(base).replace(/\r\n/g, '\n'), fixture('led-cycle.csv'));
  let count = 0;
  const rows = pb.samples(base).map(({index, timeMs, output, high, rising}) =>
    [index, timeMs, output, +high, +rising, count += Number(rising)].join(','));
  assert.deepEqual(rows, fixture('scan-trace.csv').trim().split('\n').slice(1));
  assert.equal(count, pb.observe(base).detected);
});

// Intentionally slow, independent reference. Do not reuse grid or observe here.
test('interval method agrees with a scan-by-scan edge detector in 600 cases', () => {
  let seed = 42;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2**32;
  for (let n = 0; n < 600; n++) {
    const raK = 1 + random() * 45, rbK = 1 + random() * 80, cUf = 1 + random() * 8;
    const scanMs = 1 + random() ** 2 * 1100, phasePct = random() * 99;
    const step = Math.log(2) * (raK + 2 * rbK) * cUf;
    const high = Math.log(2) * (raK + rbK) * cUf;
    const expected = Array(10).fill('no_high_sample');
    let previous = false;
    for (let time = phasePct / 100 * scanMs; time < step * 10; time += scanMs) {
      const k = Math.floor(time / step);
      const value = time % step < high;
      if (value && expected[k] === 'no_high_sample') {
        expected[k] = previous ? 'no_low_between' : 'detected';
      }
      previous = value;
    }
    const params = {raK, rbK, cUf, scanMs, phasePct};
    assert.deepEqual(pb.observe(params).rows.map(r => r.cause), expected, JSON.stringify(params));
  }
});

test('the Structured Text replay vector matches the per-scan fixture', () => {
  // Checks the data literal only. Runtime behavior needs a separate PLC test.
  const vector = fixture('FB_PulseReplay.st').match(/OF BOOL := \[([^\]]+)\]/)[1];
  const values = vector.split(',').map(v => v.trim());
  const expected = fixture('scan-trace.csv').trim().split('\n').slice(1)
    .map(row => row.split(',')[3] === '1' ? 'TRUE' : 'FALSE');
  assert.deepEqual(values, expected);
});
