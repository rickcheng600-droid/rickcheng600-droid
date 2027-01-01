// Build a single, portable page. The original files are payloads, never rewritten.
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
const read = path => readFileSync(new URL(path, import.meta.url));
const assets = {
  coast: '../coast.svg',
  tanklab: '../tanklab/TankLab.html',
  pulsebench: '../pulsebench/pulsebench.html'
};
const payload = Object.fromEntries(Object.entries(assets).map(([id,path]) =>
  [id, read(path).toString('base64')]));
const html = read('index.html').toString()
  .replace('/* STYLES */', () => read('style.css').toString())
  .replace('<!-- TANK -->', () => read('tank.svg').toString())
  .replace('<!-- PULSE -->', () => read('pulse.svg').toString())
  .replace('/* PAYLOAD */', () => 'const files = ' + JSON.stringify(payload) + ';')
  .replace('/* APP */', () => read('app.js').toString());
const out = new URL('./dist/', import.meta.url);
mkdirSync(out,{recursive:true});
writeFileSync(new URL('index.html',out),html);
console.log('pages/dist/index.html · ' + Buffer.byteLength(html) + ' bytes');
