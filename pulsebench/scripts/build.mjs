import {readFileSync, writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

const root = new URL('../', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8').replace(/\r\n/g, '\n');
let page = read('src/page.html');
if (!page.includes('<!-- INSERT_LICENSE -->')) throw new Error('Missing license marker');
page = page.replace('<!-- INSERT_LICENSE -->', () => '<!--\n' + read('LICENSE') + '-->');
for (const [key, path] of [['CSS','src/style.css'], ['MODEL','src/timing.js'], ['UI','src/app.js']]) {
  const marker = '/* INSERT_' + key + ' */';
  if (page.split(marker).length !== 2) throw new Error('Expected one ' + marker);
  page = page.replace(marker, () => read(path));
}
const out = 'pulsebench.html';
if (process.argv.includes('--check')) {
  if (page !== read(out)) throw new Error('Stale HTML. Run node scripts/build.mjs');
} else {
  writeFileSync(new URL(out, root), page);
}
console.log('Ready:', fileURLToPath(new URL(out, root)));
