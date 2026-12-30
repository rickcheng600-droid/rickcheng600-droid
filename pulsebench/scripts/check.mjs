// Run from any working directory with Node.js 22 or newer. No npm install.
import {readdirSync, existsSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import pb from '../src/timing.js';

const root = new URL('../', import.meta.url);
function run(...args) {
  const r = spawnSync(process.execPath, args, {cwd: root, stdio: 'inherit'});
  if (r.error) throw r.error;
  if (r.status !== 0) process.exit(r.status || 1);
}
if (!/^\d+\.\d+\.\d+$/.test(pb.version) || !existsSync(new URL('releases/' + pb.version + '.md', root))) {
  throw new Error('Supply release notes for ' + pb.version);
}
run('--check', 'src/app.js');
run('scripts/build.mjs', '--check');
run('scripts/figure.mjs', '--check');
const tests = readdirSync(new URL('test/', root)).filter(n => n.endsWith('.test.cjs')).sort();
if (!tests.length) throw new Error('No tests found');
run('--test', ...tests.map(n => 'test/' + n));
if (process.argv.includes('--browser')) run('scripts/browser.mjs');
