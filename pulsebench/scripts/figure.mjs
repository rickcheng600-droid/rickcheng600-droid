// Scaled 100 ms example. All sample positions come from the model.
import {writeFileSync, readFileSync} from 'node:fs';
import pb from '../src/timing.js';

const params = {raK: 2.2, rbK: 10, cUf: 10, scanMs: 100, phasePct: 0};
const result = pb.timing(params);
const {rows, detected} = pb.observe(params);
const samples = pb.samples(params);
const x = ms => +(44 + ms / result.loopMs * 952).toFixed(2);
const mid = row => x((row.startMs + row.endMs) / 2);
const mint = '#74f1ca', amber = '#ffba76', white = '#f2fcfc', grey = '#aacbd2';
const parts = [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1040 400" width="1040" height="400" role="img" aria-labelledby="title desc">
<title id="title">Ten pulses sampled every 100 ms</title>
<desc id="desc">White samples miss the entire high interval of Q2. No low sample separates Q5, Q7 or Q9 from the previous pulse. Six rising edges remain.</desc>
<rect width="1040" height="400" rx="22" fill="#0d303d"/>
<g font-family="Arial, Helvetica, sans-serif">`];
function label(left, top, value, size = 17, color = white, align = 'start', weight = 500) {
  parts.push(`<text x="${left}" y="${top}" fill="${color}" font-size="${size}" text-anchor="${align}" font-weight="${weight}">${value}</text>`);
}
label(44, 39, 'PULSEBENCH    /    555  +  CD4017    /    IDEAL TIMING', 15, mint, 'start', 700);
label(44, 80, 'Which edges survive a 100 ms scan?', 31, white, 'start', 700);
label(996, 79, detected + ' / 10 detected', 23, mint, 'end', 700);
let path = 'M44 194';
for (const row of rows) {
  parts.push(`<rect x="${x(row.startMs)}" y="100" width="94.2" height="118" fill="${row.detected ? '#183e4c' : '#573c31'}" opacity=".8"/>`);
  label(mid(row), 125, row.output, 17, row.detected ? grey : amber, 'middle', 700);
  path += `V146H${x(row.startMs + row.highMs)}V194H${x(row.endMs)}`;
}
parts.push(`<path d="${path}" stroke="${mint}" stroke-width="3" stroke-linejoin="round" fill="none"/>`);
for (const sample of samples) {
  const left = x(sample.timeMs);
  parts.push(`<path d="M${left} 135V221" stroke="#beddde" opacity=".34" stroke-dasharray="3 4"/>`);
  parts.push(`<circle cx="${left}" cy="${sample.high ? 146 : 194}" r="5.5" fill="${white}" stroke="#0d303d" stroke-width="1.5"/>`);
  if (!(sample.index % 2)) label(left, 241, sample.timeMs, 16, grey, 'middle');
}
label(995, 241, 'ms', 16, grey, 'end');
parts.push(`<path d="M44 266H76" stroke="${mint}" stroke-width="3"/><circle cx="245" cy="266" r="5" fill="${white}"/><rect x="452" y="257" width="19" height="17" rx="3" fill="#77482f"/>`);
label(88, 272, '555 output', 17);
label(261, 272, 'Input sample', 17);
label(482, 272, 'Missed transition', 17);
label(996, 272, 'First sample at 0 ms', 16, grey, 'end');
parts.push('<path d="M44 294H996" stroke="#375969"/>');
label(44, 331, 'Q2   /   No HIGH sample', 20, amber, 'start', 700);
label(44, 362, 'The pulse fits between 300 and 400 ms.', 17, white);
label(527, 331, 'Q5, Q7, Q9   /   No LOW sample', 20, amber, 'start', 700);
label(527, 362, 'Consecutive HIGH readings look like one pulse.', 17, white);
const svg = [...parts, '</g></svg>', ''].join('\n');
const out = new URL('../examples/sampling.svg', import.meta.url);
if (process.argv.includes('--check')) {
  if (readFileSync(out, 'utf8').replace(/\r\n/g, '\n') !== svg) throw new Error('Run node scripts/figure.mjs');
} else writeFileSync(out, svg);
