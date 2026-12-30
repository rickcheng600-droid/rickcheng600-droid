'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {spawnSync} = require('node:child_process');
const {join} = require('node:path');
const run = (...args) => spawnSync(process.execPath, [join(__dirname, '..', 'cli.cjs'), ...args], {encoding: 'utf8'});

test('CLI parses numeric inputs, offset and inverse timing into JSON', () => {
  const r = run('2.2', '10', '1e1', '--scan', '80', '--phase', '25', '--target', '1.6');
  assert.equal(r.status, 0, r.stderr);
  const out = JSON.parse(r.stdout);
  assert.equal(out.scan.detected, 10);
  assert.equal(out.match.rbK, 10);
  assert.equal(out.input.rTolPct, 5);
});

test('CLI emits machine-readable CSV with a header and ten rows', () => {
  const r = run('2.2','10','10','--scan','100','--csv');
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stdout.trim().split('\r\n').length, 11);
  assert.match(r.stdout, /Q2,.*,,no_high_sample,/);
});

test('invalid CLI flags, units, missing data and ambiguous modes fail without data', () => {
  for (const args of [['--scam'],['--scan'],['--scan','0'],['--scan','1ms'],['--phase',''],
    ['--csv','--csv'],['--target','1','--csv']]) {
    const r = run('2.2','10','10',...args);
    assert.equal(r.status, 2);
    assert.equal(r.stdout, '');
    assert.ok(r.stderr);
  }
});
