// TankLab · a deterministic simulation, with no device, network or timer access.
'use strict';

const TankLab = (() => {
  const version = '0.1.0';
  const plant = Object.freeze({
    capacityL: 100, maxInLps: 5, drainLps: 3, pumpLagS: 1.8, filterS: 0.6,
    initialPct: 30, stepS: 5, loadS: 90, endS: 180, dt: 0.1, bandPP: 1
  });
  const defaults = Object.freeze({
    mode: 'PID', kp: 4, ki: 0.35, kd: 3, clamp: true, target: 65, extra: 60
  });
  const bounds = Object.freeze({
    kp: [0, 12], ki: [0, 2], kd: [0, 15], target: [40, 90], extra: [0, 140]
  });
  const clip = (value, max) => Math.max(0, Math.min(max, value));

  function settings(partial = {}) {
    const cfg = {...defaults, ...partial};
    for (const key of Object.keys(cfg)) {
      if (!Object.hasOwn(defaults, key)) throw new TypeError('Unknown setting ' + key);
    }
    if (!['P', 'PI', 'PID'].includes(cfg.mode)) throw new TypeError('Use P, PI or PID');
    if (typeof cfg.clamp !== 'boolean') throw new TypeError('clamp must be boolean');
    for (const [key, [min, max]] of Object.entries(bounds)) {
      if (!Number.isFinite(cfg[key]) || cfg[key] < min || cfg[key] > max) {
        throw new RangeError(key + ' must be between ' + min + ' and ' + max);
      }
    }
    return cfg;
  }

  function drain(level, extra = 0) {
    return plant.drainLps * (1 + extra / 100) * Math.sqrt(level / 100);
  }

  // All telemetry is sampled BEFORE advancing the plant by one interval.
  // The finer step option is for numerical convergence checks.
  function run(options = {}, dt = plant.dt) {
    const cfg = settings(options);
    if (![0.1, 0.05, 0.025].includes(dt)) throw new RangeError('Unsupported time step');
    const {mode, target, extra, kp, ki, kd, clamp} = cfg;
    const {capacityL, maxInLps, initialPct, pumpLagS, filterS, stepS, loadS, endS} = plant;
    const ticks = Math.round(1 / dt);
    let level = initialPct, previous = level, inlet = drain(initialPct);
    const bias = inlet / maxInLps * 100;
    let integral = 0, slope = 0;
    const rows = [];
    for (let i = 0; i <= endS * ticks; i++) {
      const t = i / ticks;
      const sp = t < stepS ? initialPct : target;
      const error = sp - level;
      // Differentiate the measured level, avoiding a derivative kick on setpoint changes.
      slope += dt / (filterS + dt) * ((level - previous) / dt - slope);
      const p = kp * error;
      const d = mode === 'PID' && kd > 0 ? -kd * slope : 0;
      const raw = bias + p + integral + d;
      const command = clip(raw, 100);
      // A dry tank cannot discharge more than its inventory plus incoming water.
      const demand = drain(level, t >= loadS ? extra : 0);
      const outflow = Math.min(demand, inlet + capacityL * level / (100 * dt));
      const blocked = (raw >= 100 && error > 0) || (raw <= 0 && error < 0);
      const held = mode !== 'P' && ki > 0 && clamp && blocked;
      const nextL = capacityL * level / 100 + (inlet - outflow) * dt;
      const spillL = i === endS * ticks ? 0 : Math.max(0, nextL - capacityL);
      rows.push({t, sp, level, error, command, inlet, outflow, p, integral, d, held, spillL});
      if (i === endS * ticks) break;
      if (mode !== 'P' && !held) integral += ki * error * dt;
      previous = level;
      level = 100 * clip(nextL, capacityL) / capacityL;
      inlet += dt / pumpLagS * (maxInLps * command / 100 - inlet);
    }
    const requiredLps = drain(target, extra);
    return {cfg, dt, bias, requiredLps, feasible: requiredLps <= maxInLps,
      rows, metrics: measure(rows, dt, cfg)};
  }

  function measure(rows, dt, cfg) {
    const {stepS, loadS, endS, bandPP} = plant;
    let overshootPP = 0, lastOutside = -1, lateError = 0, iae = 0, spillL = 0;
    let limitedS = 0;
    for (const r of rows) {
      if (r.t >= stepS && r.t < loadS) overshootPP = Math.max(overshootPP, r.level - cfg.target);
      if (r.t >= loadS && Math.abs(r.error) > bandPP) lastOutside = r.t;
      if (r.t >= endS - 10 && r.t < endS) lateError += r.error * dt / 10;
      spillL += r.spillL;
      if (r.t < endS) {
        iae += Math.abs(r.error) * dt;
        if (r.command === 100 || r.command === 0) limitedS += dt;
      }
    }
    const entry = lastOutside < 0 ? loadS : lastOutside + dt;
    const recoveryS = cfg.extra === 0 || entry > endS - 5 ? null :
      Math.round((entry - loadS) / dt) * dt;
    return {overshootPP, recoveryS, lateError, iae, limitedS, spillL};
  }

  function compare(options = {}, reference) {
    const active = run(options);
    const {kp, target, extra} = active.cfg;
    // Always hold the physical scenario fixed when comparing two controllers.
    const baseline = run({...(reference || {mode: 'P', kp}), target, extra});
    return {active, baseline};
  }

  function csv(pair) {
    const fields = ['time_s','target_pct','level_pct','error_pp','pump_pct','inlet_L_s',
      'outlet_L_s','P_pp','I_pp','D_pp','integrator_held','spill_L','reference_level_pct',
      'reference_pump_pct','mode','kp','ki','kd','clamp','target_after_step_pct','extra_drain_pct',
      'reference_mode','reference_kp','reference_ki','reference_kd','reference_clamp'];
    const {active, baseline} = pair;
    const tuning = c => [c.mode, c.kp, c.ki, c.kd, +c.clamp];
    const cfg = [...tuning(active.cfg), active.cfg.target, active.cfg.extra, ...tuning(baseline.cfg)];
    const rows = active.rows.map((r, i) => {
      const ref = baseline.rows[i];
      const values = [r.t, r.sp, r.level, r.error, r.command, r.inlet, r.outflow, r.p,
        r.integral, r.d, +r.held, r.spillL, ref.level, ref.command];
      return [...values.map(n => +n.toFixed(6)), ...cfg].join(',');
    });
    return [fields.join(','), ...rows, ''].join('\r\n');
  }

  return Object.freeze({version, plant, defaults, bounds, settings, drain, run, compare, csv});
})();
if (typeof module !== 'undefined' && module.exports) module.exports = TankLab;
