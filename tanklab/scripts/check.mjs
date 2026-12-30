import {existsSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import pkg from '../package.json' with {type: 'json'};
import model from '../src/model.js';
const root = new URL('../', import.meta.url);
function run(...args) {
  const result = spawnSync(process.execPath, args, {cwd:root, stdio:'inherit'});
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status || 1);
}
if (pkg.version !== model.version || !/^\d+\.\d+\.\d+$/.test(model.version) || !existsSync(new URL('releases/' + model.version + '.md', root))) {
  throw new Error('Missing release notes for ' + model.version);
}
run('--check', 'src/app.js');
run('scripts/build.mjs','--check');
run('scripts/examples.mjs','--check');
run('--test','tests/model.test.cjs','tests/cli.test.cjs');
if (process.argv.includes('--browser')) run('scripts/browser.mjs');
