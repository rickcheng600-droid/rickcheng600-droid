// PulseBench • shared by the offline page and the Node API.
// kΩ × µF = ms. All public time values are milliseconds unless named otherwise.
'use strict';

const PulseBench = (() => {
  const version = '0.1.0';
  const e12 = [10, 12, 15, 18, 22, 27, 33, 39, 47, 56, 68, 82];
  const stock = [1, 10, 100].flatMap(d => e12.map(v => v * d / 10)).concat(1000);

  function range(key, number, low, high) {
    if (!Number.isFinite(number) || number < low || number > high) {
      throw new RangeError(key + ' must be a finite number in [' + low + ', ' + high + ']');
    }
    return number;
  }

  // Conventional two-resistor astable. No bypass diode or capacitor leakage.
  function timing({raK, rbK, cUf, rTolPct = 0, cTolPct = 0}) {
    range('raK', raK, 1, 1000);
    range('rbK', rbK, 1, 1000);
    range('cUf', cUf, 0.001, 1000);
    range('rTolPct', rTolPct, 0, 50);
    range('cTolPct', cTolPct, 0, 50);
    const highMs = Math.LN2 * (raK + rbK) * cUf;
    const lowMs = Math.LN2 * rbK * cUf;
    const stepMs = highMs + lowMs;
    const loopMs = 10 * stepMs;
    // Monotonic in both resistors and C. These are component-only corner cases.
    const minLoopMs = loopMs * (1 - rTolPct / 100) * (1 - cTolPct / 100);
    const maxLoopMs = loopMs * (1 + rTolPct / 100) * (1 + cTolPct / 100);
    return {highMs, lowMs, stepMs, loopMs, hz: 1000 / stepMs,
      dutyPct: highMs * 100 / stepMs, minLoopMs, maxLoopMs};
  }

  // Hold RA and C fixed. Minimize absolute error in the full ten-step loop.
  function match({raK, cUf, targetSec}) {
    range('targetSec', targetSec, 0.001, 100000);
    const targetMs = 1000 * targetSec;
    const first = timing({raK, rbK: stock[0], cUf}).loopMs;
    const last = timing({raK, rbK: stock.at(-1), cUf}).loopMs;
    const idealK = (targetMs / (10 * Math.LN2 * cUf) - raK) / 2;
    let best;
    for (const rbK of stock) {
      const {loopMs} = timing({raK, rbK, cUf});
      const error = Math.abs(loopMs - targetMs);
      // Disregard roundoff on ties. Stock is in ascending order.
      if (!best || error < best.error - Number.EPSILON * 16 * targetMs) {
        best = {rbK, loopMs, error};
      }
    }
    const epsilon = 16 * Number.EPSILON * targetMs;
    return {idealK, inRange: targetMs >= first - epsilon && targetMs <= last + epsilon,
      rbK: best.rbK, loopMs: best.loopMs, errorPct: (best.loopMs / targetMs - 1) * 100,
      minSec: first / 1000, maxSec: last / 1000};
  }

  // Phase 0 is the start of a HIGH interval in steady state.
  function wave(result, phase) {
    range('phase', phase, 0, 1);
    const boundary = result.dutyPct / 100;
    const high = phase < boundary;
    const fraction = high ? phase / boundary : (phase - boundary) / (1 - boundary);
    const vRatio = high ? 1 - (2 / 3) * 2 ** (-fraction) : (2 / 3) * 2 ** (-fraction);
    return {high, vRatio};
  }

  // t = 0 is defined by entry into Q0, not the instant of power-up.
  function sequence(result) {
    return Array.from({length: 10}, (_, i) => ({
      output: 'Q' + i, startMs: i * result.stepMs,
      endMs: (i + 1) * result.stepMs, highMs: result.highMs, lowMs: result.lowMs
    }));
  }

  // Sample at offset + k*scanMs, k >= 0. A falling edge belongs to LOW.
  // Snapping a near-integer quotient avoids floating point drift on exact edges.
  function aligned(q) {
    const whole = Math.round(q);
    return Math.abs(q - whole) <= 8 * Number.EPSILON * Math.max(1, Math.abs(q)) ? whole : q;
  }

  function grid(params) {
    const {scanMs = 10, phasePct = 0} = params;
    range('scanMs', scanMs, 0.01, 10000);
    range('phasePct', phasePct, 0, 99);
    const result = timing(params);
    const offset = scanMs * phasePct / 100;
    const firstScan = t => Math.max(0, Math.ceil(aligned((t - offset) / scanMs)));
    const timeAt = i => offset + i * scanMs;
    function at(index) {
      const timeMs = timeAt(index);
      const cycle = Math.floor(aligned(timeMs / result.stepMs));
      const high = index < firstScan(cycle * result.stepMs + result.highMs);
      return {index, timeMs, output: 'Q' + cycle, high};
    }
    return {result, scanMs, phasePct, firstScan, timeAt, at};
  }

  // For plots and short teaching traces only. Never allocate a huge sample array.
  function samples(params, limit = 128) {
    if (!Number.isInteger(limit)) throw new RangeError('limit must be an integer');
    range('limit', limit, 1, 10000);
    const {result, firstScan, at} = grid(params);
    const count = firstScan(result.loopMs);
    if (count > limit) return null;
    let previous = false;
    return Array.from({length: count}, (_, i) => {
      const sample = at(i);
      const rising = sample.high && !previous;
      previous = sample.high;
      return {...sample, rising};
    });
  }

  function observe(params) {
    const {rTolPct = 0, cTolPct = 0} = params;
    const {result, scanMs, phasePct, firstScan, timeAt, at} = grid(params);
    const rows = sequence(result).map(row => {
      const i = firstScan(row.startMs);
      const sampled = i < firstScan(row.startMs + row.highMs);
      // Only the first sample in a HIGH interval could be a rising edge.
      // Look back one scan, even when it was several clock periods ago.
      const previousHigh = sampled && i > 0 && at(i - 1).high;
      const detected = sampled && !previousHigh;
      const cause = !sampled ? 'no_high_sample' : previousHigh ? 'no_low_between' : 'detected';
      return {...row, detected, cause, firstHighMs: sampled ? timeAt(i) : null};
    });
    // In this topology LOW is always the shorter phase. Strict margin only.
    const shortestMs = result.lowMs * (1 - rTolPct / 100) * (1 - cTolPct / 100);
    const detected = rows.filter(row => row.detected).length;
    return {scanMs, phasePct, rows, detected, missed: 10 - detected,
      shortestMs, marginMs: shortestMs - scanMs};
  }

  function csv(params) {
    const trace = observe(params);
    const header = 'output,start_ms,end_ms,clock_high_ms,clock_low_ms,scan_ms,phase_pct,' +
      'first_high_sample_ms,status,ra_kohm,rb_kohm,c_uf,r_tol_pct,c_tol_pct';
    const rows = trace.rows.map(row => [row.output,
      ...[row.startMs, row.endMs, row.highMs, row.lowMs].map(n => n.toFixed(9)),
      trace.scanMs, trace.phasePct, row.firstHighMs === null ? '' : row.firstHighMs.toFixed(9),
      row.cause, params.raK, params.rbK, params.cUf, params.rTolPct ?? 0, params.cTolPct ?? 0
    ].join(','));
    return [header, ...rows, ''].join('\r\n');
  }

  return Object.freeze({version, timing, match, wave, sequence, samples, observe, csv});
})();

if (typeof module !== 'undefined' && module.exports) module.exports = PulseBench;
