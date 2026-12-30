#!/usr/bin/env node
'use strict';
const tank = require('./src/model.js');
const usage = `Usage: node tanklab/cli.cjs [options]
  --mode P|PI|PID   default PID
  --kp 4 --ki 0.35 --kd 3
  --target 65       level after 5 s (%)
  --extra 60        increase in drain coefficient at 90 s (%)
  --no-clamp        disable conditional integration
  --windup          compare against the same gains with clamping disabled
  --csv             print every sample instead of JSON`;

function parse(argv) {
  const options = {}, seen = new Set();
  for (let i = 0; i < argv.length; i++) {
    const flag = argv[i];
    if (seen.has(flag)) throw new Error('Duplicate flag ' + flag);
    seen.add(flag);
    if (flag === '--no-clamp') options.clamp = false;
    else if (flag === '--mode') options.mode = argv[++i];
    else if (['--kp', '--ki', '--kd', '--target', '--extra'].includes(flag)) {
      const value = argv[++i];
      if (!/^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(value)) throw new Error('Missing number for ' + flag);
      options[flag.slice(2)] = Number(value);
    } else if (flag !== '--csv' && flag !== '--windup') throw new Error('Unknown flag ' + flag);
  }
  const cfg = tank.settings(options);
  const windup = seen.has('--windup');
  if (windup && (!cfg.clamp || !cfg.ki || cfg.mode === 'P')) {
    throw new Error('--windup requires PI or PID with clamping and Ki > 0');
  }
  return {cfg, windup, asCSV: seen.has('--csv')};
}

try {
  if (process.argv.length === 3 && ['--help', '-h'].includes(process.argv[2])) {
    console.log(usage);
  } else {
    const {cfg, windup, asCSV} = parse(process.argv.slice(2));
    const pair = tank.compare(cfg, windup ? {...cfg, clamp: false} : undefined);
    const summarize = ({cfg, metrics, feasible, requiredLps}) => ({cfg, metrics, feasible, requiredLps});
    if (asCSV) process.stdout.write(tank.csv(pair));
    else console.log(JSON.stringify({version: tank.version, plant: tank.plant,
      active: summarize(pair.active), baseline: summarize(pair.baseline)}, null, 2));
  }
} catch (error) {
  console.error(error.message + '\n' + usage);
  process.exitCode = 2;
}
