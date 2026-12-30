'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {spawnSync} = require('node:child_process');
const {join} = require('node:path');
const invoke = (...args) => spawnSync(process.execPath,[join(__dirname,'../cli.cjs'),...args],{encoding:'utf8'});

test('CLI reproduces the anti-windup comparison in JSON', () => {
  const r = invoke('--windup');
  assert.equal(r.status,0, r.stderr);
  const {active, baseline} = JSON.parse(r.stdout);
  assert.equal(active.cfg.clamp, true);
  assert.equal(baseline.cfg.clamp, false);
  assert.ok(active.metrics.overshootPP < baseline.metrics.overshootPP);
});

test('CLI supports custom scenarios and CSV', () => {
  const r = invoke('--mode','PI','--extra','10','--target','61','--csv');
  assert.equal(r.status,0, r.stderr);
  assert.equal(r.stdout.trim().split('\n').length,1802);
  assert.match(r.stdout,/PI,4,0.35,3,1,61,10,P,/);
});

test('CLI never emits a data trace on malformed inputs', () => {
  for (const args of [['--kp'],['--limit'],['--ki','100'],['--kd','10s'],['--csv','--csv'],
    ['--no-clamp','--windup'],['--windup','--mode','P']]) {
    const r = invoke(...args);
    assert.equal(r.status,2);
    assert.equal(r.stdout,'');
    assert.match(r.stderr,/Usage/);
  }
});
