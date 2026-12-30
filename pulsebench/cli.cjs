#!/usr/bin/env node
'use strict';

const pb = require('./src/timing.js');
const args = process.argv.slice(2);
const usage = `Usage: node cli.cjs RA_kohm RB_kohm C_uF [options]
  --scan MS       fixed sample interval, default 10
  --phase PCT     first sample offset as a percentage of scan, default 0
  --r-tol PCT     resistor tolerance, default 5
  --c-tol PCT     capacitor tolerance, default 20
  --target SEC    find the closest E12 RB for a full loop (JSON only)
  --csv           print a 10-row edge trace instead of JSON`;
if (args.length === 1 && ['-h', '--help'].includes(args[0])) {
  console.log(usage);
  process.exit(0);
}
function decimal(value) {
  if (!/^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(value)) throw new Error(usage);
  return Number(value);
}
try {
  const keys = new Map([['--scan', 'scanMs'], ['--phase', 'phasePct'],
    ['--r-tol', 'rTolPct'], ['--c-tol', 'cTolPct'], ['--target', 'targetSec']]);
  const [raK, rbK, cUf] = [args[0], args[1], args[2]].map(decimal);
  const input = {raK, rbK, cUf, scanMs: 10, phasePct: 0, rTolPct: 5, cTolPct: 20};
  const used = new Set();
  for (let i = 3; i < args.length; i++) {
    const name = args[i];
    if (used.has(name)) throw new Error(usage);
    used.add(name);
    if (name === '--csv') continue;
    if (!keys.has(name)) throw new Error(usage);
    input[keys.get(name)] = decimal(args[++i]);
  }
  if (used.has('--csv')) {
    if (used.has('--target')) throw new Error(usage);
    process.stdout.write(pb.csv(input));
  } else {
    const result = {version: pb.version, input, ...pb.timing(input), scan: pb.observe(input)};
    if (used.has('--target')) result.match = pb.match(input);
    console.log(JSON.stringify(result, null, 2));
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 2;
}
