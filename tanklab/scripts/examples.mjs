// Regenerate the profile graphic and the short reference dataset from the same runs.
import {readFileSync, writeFileSync} from 'node:fs';
import tank from '../src/model.js';

const url = file => new URL('../' + file, import.meta.url);
const read = file => readFileSync(url(file), 'utf8').replace(/\r\n/g, '\n');
function output(file, data) {
  if (process.argv.includes('--check')) {
    if (read(file) !== data) throw new Error('Stale ' + file + '. Run node tanklab/scripts/examples.mjs');
  } else writeFileSync(url(file), data);
}

const {active: a, baseline: b} = tank.compare({}, {...tank.defaults, clamp: false});
const csv = ['time_s,target_pct,clamped_level_pct,free_level_pct,clamped_pump_pct,free_pump_pct,clamped_I_pp,free_I_pp'];
for (let i = 0; i < a.rows.length; i += 10) {
  const r = a.rows[i], v = b.rows[i];
  csv.push([r.t, r.sp, r.level, v.level, r.command, v.command, r.integral, v.integral]
    .map(n => Number(n.toFixed(6))).join(','));
}
output('examples/windup.csv', csv.join('\n') + '\n');

// Inline the same tank schematic as the app, frozen at the inspection cursor.
const point = a.rows[280];
const levelY = v => (203 - 1.2 * v).toFixed(2);
const drawing = read('src/vessel.svg')
  .replace('<svg ', '<svg x="4" y="31" width="266" height="264" ')
  .replace('id="water" x="76" y="120"', 'id="water" x="76" y="' + levelY(point.level) + '"')
  .replace('id="surface" cx="143" cy="120"', 'id="surface" cx="143" cy="' + levelY(point.level) + '"')
  .replace('id="spMarker"', 'id="spMarker" transform="translate(0 ' + levelY(point.sp) + ')"')
  .replace('id="stream" d="M110 68V213"', 'id="stream" d="M110 68V' + levelY(point.level) + '"')
  .replace(/(<text id="inflow"[^>]*?)\/>/, '$1>IN  ' + point.inlet.toFixed(2) + ' L/s</text>')
  .replace(/(<text id="drain"[^>]*?)\/>/, '$1>OUT  ' + point.outflow.toFixed(2) + ' L/s</text>');

const mint = '#6ef4ca', orange = '#ffb77b', white = '#eef7f9', subtle = '#adcbd3';
const x = t => +(330 + 8.1 * t).toFixed(2);
const y = pv => +(267 - 3.2 * (pv - 25)).toFixed(2);
const svg = [`<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-labelledby="title desc" width="1120" height="324" viewBox="0 0 1120 324">
<title id="title">TankLab · PID step response with and without anti-windup</title>
<desc id="desc">The target rises from 30% to 65% at 5 seconds. The tank shows the clamped run at 28 seconds. Both runs use identical PID gains.</desc>
<defs><linearGradient id="bg" x2="1" y2=".45"><stop stop-color="#103c48"/><stop offset="1" stop-color="#091f30"/></linearGradient></defs>
<rect width="1120" height="324" rx="20" fill="url(#bg)"/>
<g font-family="Arial,Helvetica,sans-serif">
${drawing}`];
const text = (left, top, value, size, color = white, weight = 500, align = 'start') =>
  svg.push(`<text x="${left}" y="${top}" font-size="${size}" font-weight="${weight}" fill="${color}" text-anchor="${align}">${value}</text>`);
const line = (d, color, width = 1, dash = 'none') =>
  svg.push(`<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linejoin="round" stroke-dasharray="${dash}"/>`);
text(136, 36, 'TK-101    /    28 s', 17, mint, 600, 'middle');
text(136, 302, 'Level  ' + point.level.toFixed(1) + '%', 19, white, 600, 'middle');
line('M278 26V298 M849 26V298', '#31505f');
text(307, 47, 'TankLab', 29, white, 700);
text(442, 46, 'PID step response', 21, subtle);
for (const v of [30, 50, 65, 80]) {
  text(320, y(v)+6, v, 17, subtle, 500, 'end');
  line('M330 ' + y(v) + 'H816', '#2b505f');
}
for (const t of [0, 15, 30, 45, 60]) {
  text(x(t), 297, t + ' s', 17, subtle, 500, 'middle');
  line('M' + x(t) + ' 75V267', '#2b505f');
}
line('M330 ' + y(30) + 'H' + x(5) + 'V' + y(65) + 'H816', '#e9f5f6', 1.8, '6 6');
text(811, y(65)-12, '65%', 16, white, 500, 'end');
line('M' + x(point.t) + ' 75V267', '#82a9b1', 1.6, '4 5');
for (const [run, color, style] of [[b, orange, '9 6'], [a, mint, 'none']]) {
  const shape = run.rows.slice(0,601).filter((_, i) => i % 2 === 0)
    .map((r,i) => (i ? 'L' : 'M') + x(r.t) + ' ' + y(r.level)).join('');
  line(shape, color, 3.7, style);
  svg.push(`<circle cx="${x(point.t)}" cy="${y(run.rows[280].level)}" r="6.5" fill="${color}" stroke="#112d3d" stroke-width="2"/>`);
}
text(877, 45, 'OVERSHOOT', 17, subtle, 700);
for (const [run, color, dash, name, top] of [[a,mint,'none','Clamp on',92],[b,orange,'9 5','Clamp off',212]]) {
  line('M877 ' + (top-6) + 'h35', color, 3.5, dash);
  text(924, top, name, 20, white, 600);
  text(876, top+50, run.metrics.overshootPP.toFixed(2) + ' pp', 37, color, 700);
}
line('M877 169H1081', '#325461');
svg.push('</g></svg>', '');
output('examples/windup.svg', svg.join('\n'));
