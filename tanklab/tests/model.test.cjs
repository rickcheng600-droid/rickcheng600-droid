'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {run, settings, compare, csv, plant, defaults} = require('../src/model.js');
const near = (actual, expected, tolerance = 1e-8) =>
  assert.ok(Math.abs(actual - expected) < tolerance, actual + ' vs ' + expected);
const common = run();

test('initial bias balances the outlet until the setpoint step', () => {
  assert.equal(common.rows.length, 1801);
  assert.equal(common.rows.at(-1).t, 180);
  for (const r of common.rows.slice(0, 50)) {
    near(r.level, 30);
    near(r.inlet, 3 * Math.sqrt(0.3));
    near(r.inlet, r.outflow);
    near(r.command, common.bias);
    near(r.error, 0);
  }
});

test('the step does not kick the derivative or instantaneously change inlet flow', () => {
  const [r, next, after] = common.rows.slice(50, 53);
  assert.equal(r.sp, 65);
  assert.equal(r.t, 5);
  near(r.d, 0);
  near(r.p, 140);
  near(r.command, 100);
  near(next.level, r.level);
  near(next.inlet, r.inlet + (5 - r.inlet) / 18);
  near(after.level, next.level + 0.1 * (next.inlet - next.outflow));
  assert.ok(after.d < 0);
});

test('load step changes the outlet coefficient at exactly 90 seconds', () => {
  for (const i of [899,900,901]) {
    const r = common.rows[i];
    near(r.outflow / Math.sqrt(r.level / 100), i < 900 ? 3 : 4.8);
  }
  assert.ok(common.rows[901].level < common.rows[900].level);
});

test('integral hold is directional and releases once the command leaves saturation', () => {
  const free = run({clamp:false});
  const unwind = run({kp:0, ki:2, kd:0, mode:'PI'});
  assert.equal(common.rows[50].held, true);
  near(common.rows[51].integral, 0);
  near(free.rows[51].integral, 1.225);
  assert.ok(common.rows.some(r => !r.held && r.integral > 0));
  assert.ok(unwind.rows.some(r => r.command === 100 && r.error < 0 && !r.held));
  near(common.metrics.overshootPP, 2.1174672, 1e-5);
  near(free.metrics.overshootPP, 13.4260889, 1e-5);
  assert.ok(free.metrics.limitedS > common.metrics.limitedS);
});

test('P and PI ignore inactive gains', () => {
  const equalRuns = (a,b) => a.rows.forEach((r,i) => assert.deepEqual(r,b.rows[i]));
  for (const mode of ['P','PI']) {
    const alt = mode === 'P' ? {ki: 2, kd: 15} : {kd: 15};
    equalRuns(run({mode, ...alt}), run({mode}));
  }
  equalRuns(run({mode:'PI'}), run({kd:0}));
});

test('a P-only controller tends to the independently solved flow balance', () => {
  const {rows, metrics} = run({mode:'P'});
  // At equilibrium 3√0.3 + 0.2 (65 − h) = 4.8√(h/100).
  // Let z = √(h/100). The positive root satisfies 20z² + 4.8z − 13 − 3√0.3 = 0.
  const z = (Math.sqrt(4.8 ** 2 + 80 * (13 + 3 * Math.sqrt(.3))) - 4.8) / 40;
  near(rows.at(-1).level, 100 * z ** 2, 1e-5);
  near(metrics.lateError, 9.641028, 1e-5);
  assert.equal(metrics.recoveryS, null);
});

test('recovery needs the full remaining trace in band and five seconds of evidence', () => {
  near(common.metrics.recoveryS, 24.5);
  assert.ok(Math.abs(common.rows[1144].error) > 1);
  assert.ok(common.rows.slice(1145).every(r => Math.abs(r.error) <= 1));
  assert.equal(run({extra:0}).metrics.recoveryS, null);
  assert.equal(run({extra:1}).metrics.recoveryS, 0);
  // First in-band point after the final excursion is at 177.3 s.
  const late = run({ki:0.07, extra:30});
  assert.ok(late.rows[1772].error > 1 && late.rows.slice(1773).every(r => Math.abs(r.error) <= 1));
  assert.equal(late.metrics.recoveryS, null);
});

test('signed final 10 s mean and full IAE use the left endpoints', () => {
  const late = common.rows.slice(1700,1800);
  near(common.metrics.lateError, late.reduce((s,r) => s + 65 - r.level, 0) / 100);
  near(common.metrics.iae, common.rows.slice(0,-1).reduce((s,r) => s + Math.abs(r.sp-r.level), 0) / 10);
});

test('an infeasible target is flagged and the model respects pump limits', () => {
  const hard = run({target:85, extra:140});
  assert.equal(hard.feasible, false);
  near(hard.requiredLps, 7.2 * Math.sqrt(.85));
  assert.equal(hard.metrics.recoveryS, null);
  near(hard.rows.at(-1).command, 100);
  assert.ok(hard.metrics.lateError > 36);
});

test('volume is conserved including spill, even under extreme tunings', () => {
  const cases = [{kp:0,ki:2,kd:0,clamp:false}, {target:90,extra:140}, {mode:'PI',extra:0}];
  let seed = 2026;
  const random = () => (seed = (1664525 * seed + 1013904223) >>> 0) / 2 ** 32;
  for (let i = 0; i < 75; i++) {
    cases.push({kp:12*random(), ki:2*random(), kd:15*random(), target:40+50*random(),
      extra:140*random(), clamp:i%2 === 0, mode:['P','PI','PID'][i%3]});
  }
  for (const [i, cfg] of cases.entries()) {
    const {rows, dt, metrics} = run(cfg);
    let litres = plant.initialPct / 100 * plant.capacityL;
    for (const row of rows) {
      assert.ok(row.command >= 0 && row.command <= 100 && row.inlet >= 0 && row.inlet <= 5);
      assert.ok(row.level >= 0 && row.level <= 100 && row.outflow >= 0 && row.spillL >= 0);
      near(litres, row.level / 100 * plant.capacityL);
      litres += dt * (row.inlet - row.outflow) - row.spillL;
    }
    if (!i) assert.ok(metrics.spillL > 0);
  }
});

test('published default metrics change little at one quarter of the time step', () => {
  const fine = run({},0.025);
  near(common.metrics.overshootPP, fine.metrics.overshootPP, 0.03);
  near(common.metrics.recoveryS, fine.metrics.recoveryS, 0.1);
  near(common.metrics.iae / fine.metrics.iae, 1, 0.005);
});

test('the saved controller keeps its tuning while both runs share the same plant', () => {
  const pinned = {...defaults, mode:'PI', kp:5};
  const {active, baseline} = compare({target: 90, extra: 123}, pinned);
  assert.equal(baseline.cfg.kp, 5);
  assert.equal(baseline.cfg.mode, 'PI');
  assert.equal(baseline.cfg.target, active.cfg.target);
  assert.equal(baseline.cfg.extra, active.cfg.extra);
  assert.equal(pinned.target, 65);
  assert.equal(compare({kp:8}).baseline.cfg.kp, 8);
});

test('CSV keeps rows aligned and contains both tunings and physical units', () => {
  const data = csv(compare()).trim().split('\r\n').map(s => s.split(','));
  assert.equal(data.length, 1802);
  assert.ok(data.every(row => row.length === data[0].length));
  assert.equal(data[0][5], 'inlet_L_s');
  assert.equal(data[901][0], '90');
  assert.equal(data.at(-1)[0], '180');
  assert.equal(data[1][14], 'PID');
  assert.equal(data[1][21], 'P');
});

test('invalid gains, modes, percentages and unsupported integration steps fail early', () => {
  for (const cfg of [{mode:'pid'}, {kp:'4'}, {ki:-1}, {kd:16}, {target:NaN}, {extra:141},
    {kp:Infinity}, {clamp:1}, {kpP:3}]) assert.throws(() => settings(cfg));
  assert.throws(() => run({},0.001), RangeError);
});
