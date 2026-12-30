import {readFileSync, writeFileSync} from 'node:fs';
const root = new URL('../', import.meta.url);
const read = name => readFileSync(new URL(name, root), 'utf8').replace(/\r\n/g, '\n');
let page = read('src/page.html');
for (const [token, path] of [
  ['LICENSE', 'LICENSE'], ['VESSEL', 'src/vessel.svg'], ['STYLE', 'src/style.css'],
  ['MODEL', 'src/model.js'], ['APP', 'src/app.js']
]) {
  const html = token === 'LICENSE' || token === 'VESSEL';
  const marker = html ? '<!-- ' + token + ' -->' : '/* ' + token + ' */';
  if (page.split(marker).length !== 2) throw new Error('Missing or repeated ' + marker);
  const content = read(path);
  page = page.replace(marker, () => token === 'LICENSE' ? '<!--\n' + content + '-->' : content);
}
if (process.argv.includes('--check')) {
  if (page !== read('TankLab.html')) throw new Error('Rebuild with node tanklab/scripts/build.mjs');
} else {
  writeFileSync(new URL('TankLab.html', root), page);
}
