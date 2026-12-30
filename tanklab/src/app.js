'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const all = selector => [...document.querySelectorAll(selector)];
  const put = (id, text) => { $(id).textContent = text; };
  const fmt = (value, digits = 1) => (Math.abs(value) < 0.5 * 10 ** -digits ? 0 : value).toFixed(digits);
  const pct = value => fmt(value) + '%';
  const {plant, defaults, bounds} = TankLab;
  const presets = {
    load: {active: {}, reference: null, tick: 980},
    windup: {active: {}, reference: {...defaults, clamp: false}, tick: 280},
    limit: {active: {target: 85, extra: 140}, reference: null, tick: 1550}
  };
  const words = {
    title: ['水箱液位控制', 'Tank level control'],
    export: ['导出 CSV', 'Export CSV'],
    load: ['出水扰动', 'Load step'], windup: ['积分饱和', 'Windup'], limit: ['泵能力不足', 'Pump limit'],
    settings: ['控制参数', 'Controller'], reset: ['恢复默认', 'Reset'],
    kp: ['比例', 'Proportional'], ki: ['积分', 'Integral'], kd: ['微分', 'Derivative'],
    target: ['目标液位', 'Target level'], extra: ['出水系数增幅', 'Drain increase'],
    clamp: ['抗积分饱和', 'Anti-windup'], process: ['工况', 'Process'],
    pin: ['将当前参数设为对照', 'Save tuning as reference'],
    clear: ['恢复 P 对照', 'Restore P reference'],
    live: ['过程回放', 'Process replay'], level: ['实际液位', 'Level'], sp: ['设定值', 'Setpoint'],
    cmd: ['泵指令', 'Pump'], deviation: ['偏差', 'Error'],
    start: ['回到起点', 'Start'], step: ['5 s 调整设定值', '5 s · Setpoint'],
    play: ['播放', 'Play'], pause: ['暂停', 'Pause'], replay: ['重播', 'Replay'],
    compare: ['全程指标对比', 'Run comparison'], period: ['0–180 s', '0–180 s'],
    over: ['超调', 'Overshoot'], recovery: ['恢复时间', 'Recovery'], late: ['末段偏差', 'Late error'],
    units: ['超调及偏差用百分点 (pp)，恢复时间用秒，IAE 用 pp·s。横线表示未恢复或无扰动。',
      'Overshoot and error in pp, recovery in seconds, IAE in pp·s. A dash means no recovery or no load step.'],
    details: ['指标定义与模型假设', 'Metrics and assumptions'],
    scope: ['仅供仿真学习，不连接实际设备。', 'Offline simulation only. No hardware connection.'],
    tune: ['调整参数 ↓', 'Tune the controller ↓'], back: ['返回响应曲线 ↑', 'Back to the plot ↑']
  };
  let zh = /^zh/i.test(navigator.language);
  const say = (cn, en) => zh ? cn : en;
  const tr = key => words[key][zh ? 0 : 1];
  let cfg, ref, pair, tick, frame = null, scene;
  const max = Math.round(plant.endS / plant.dt);
  const fields = {};
  const units = {kp: 'Kp', ki: 'Ki /s', kd: 'Kd s', target: '%', extra: '%'};
  const steps = {kp: 0.1, ki: 0.01, kd: 0.1, target: 1, extra: 1};

  function fill(el) {
    const fraction = (el.valueAsNumber - Number(el.min)) / (el.max - el.min);
    el.style.setProperty('--pos', 100 * fraction + '%');
  }

  for (const [key, [min, upper]] of Object.entries(bounds)) {
    const box = document.createElement('div');
    box.className = 'knob';
    const common = 'min="' + min + '" max="' + upper + '" step="' + steps[key] + '"';
    box.innerHTML = '<div class="keyline"><label for="' + key + '" id="label-' + key +
      '"><span data-i="' + key + '"></span> <small>' + units[key] + '</small></label>' +
      '<input id="' + key + '" type="number" inputmode="decimal" required ' + common + '></div>' +
      '<input id="slider-' + key + '" type="range" aria-labelledby="label-' + key + '" ' + common + '>';
    $(key === 'target' || key === 'extra' ? 'scenario' : 'gains').append(box);
    const num = $(key), range = $('slider-' + key);
    fields[key] = {box, num, range};
    function change(source) {
      stop();
      scene = '';
      if (source.validity.valid) {
        cfg[key] = source.valueAsNumber;
        if (source === num) range.value = num.value;
        else num.value = range.value;
        fill(range);
      }
      simulate();
    }
    num.addEventListener('input', () => change(num));
    range.addEventListener('input', () => change(range));
    num.addEventListener('keydown', event => {
      if (event.key === 'Escape') { num.value = cfg[key]; simulate(); }
    });
  }

  // Geometry and hit testing share scales measured in CSS pixels.
  let coords;
  function chart() {
    const svg = $('plot');
    const w = svg.clientWidth, h = svg.clientHeight;
    if (!w || !h) return;
    const narrow = w < 430;
    const left = narrow ? 33 : 38, right = w - 17, top = 23, bottom = h - 24;
    const x = time => left + time / plant.endS * (right - left);
    const y = level => bottom - level / 100 * (bottom - top);
    coords = {x, y, top, bottom, left, right};
    svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
    const parts = ['<g font-family="Arial,sans-serif" font-size="' + (narrow ? 10 : 11) + '" fill="#bdd4db">'];
    const label = (a,b,txt,anchor = 'middle',fill = '#bdd4db') =>
      parts.push('<text x="' + a + '" y="' + b + '" text-anchor="' + anchor + '" fill="' + fill + '">' + txt + '</text>');
    const path = (d, color, width = 1, dash = '') =>
      parts.push('<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="' + width +
        '" stroke-linejoin="round" stroke-dasharray="' + (dash || 'none') + '"/>');
    for (const v of [0,25,50,75,100]) {
      label(left - 6, y(v) + 4, v + '%', 'end');
      path('M' + left + ' ' + y(v) + 'H' + right, '#284c59');
    }
    for (let t = 0; t <= plant.endS; t += narrow ? 45 : 30) {
      path('M' + x(t) + ' ' + top + 'V' + bottom, '#264553');
      label(x(t), h - 5, t + ' s');
    }
    const a = x(plant.stepS), b = x(plant.loadS);
    label(a, 12, say('设定值', 'Setpoint'), 'start');
    path('M' + a + ' ' + top + 'V' + bottom, '#587985', 1, '3 4');
    if (cfg.extra) {
      label(b, 12, say('出水系数 +', 'Drain +') + cfg.extra + '%', 'middle', '#ffce9b');
      path('M' + b + ' ' + (top - 6) + 'V' + bottom, '#ba8755', 1, '3 4');
    }
    path('M' + left + ' ' + y(plant.initialPct) + 'H' + a + 'V' + y(cfg.target) + 'H' + right, '#ecf7fa', 1.4, '6 4');
    for (const [run, color, stroke, dash] of [[pair.baseline, '#ffb377', 2.1, '6 4'], [pair.active, '#67ebc3', 2.6, '']]) {
      const d = run.rows.map((r, j) => (j ? 'L' : 'M') + x(r.t).toFixed(2) + ' ' + y(r.level).toFixed(2)).join('');
      path(d, color, stroke, dash);
    }
    parts.push('<line id="cursor" y1="' + top + '" y2="' + bottom + '" stroke="#f2ffff" opacity=".7"/>' +
      '<circle id="refDot" r="4" fill="#ffb377" stroke="#0e2936" stroke-width="2"/>' +
      '<circle id="marker" r="5" fill="#67ebc3" stroke="#0e2936" stroke-width="2"/></g>');
    svg.innerHTML = parts.join('');
    cursor();
  }

  function cursor() {
    if (!coords) return;
    const {x, y} = coords;
    const row = pair.active.rows[tick], comparison = pair.baseline.rows[tick];
    const at = x(row.t);
    for (const key of ['x1','x2']) $('cursor').setAttribute(key, at);
    for (const [id, r] of [['marker',row],['refDot',comparison]]) {
      $(id).setAttribute('cx', at);
      $(id).setAttribute('cy', y(r.level));
    }
  }

  function show() {
    const r = pair.active.rows[tick];
    put('pv', pct(r.level));
    put('sp', pct(r.sp));
    put('command', pct(r.command));
    put('err', fmt(r.error) + ' pp');
    put('baselineValue', say('B 液位 ', 'Level B ') + pct(pair.baseline.rows[tick].level));
    const held = r.held ? say(' (暂停)', ' (held)') : '';
    put('terms', 'A · P ' + fmt(r.p) + '   I ' + fmt(r.integral) + held + '   D ' + fmt(r.d) + ' pp');
    put('inflow', 'IN  ' + fmt(r.inlet,2) + ' L/s');
    put('drain', 'OUT  ' + fmt(r.outflow,2) + ' L/s');
    const y = level => 203 - 1.2 * level;
    $('water').setAttribute('y', y(r.level));
    $('surface').setAttribute('cy', y(r.level));
    $('spMarker').setAttribute('transform', 'translate(0 ' + y(r.sp) + ')');
    $('stream').setAttribute('d', 'M110 70V' + y(r.level));
    $('stream').setAttribute('stroke-width', Math.max(0, r.inlet * 1.5));
    $('flowIn').setAttribute('stroke-dashoffset', -r.t * 8);
    $('flowOut').setAttribute('stroke-dashoffset', -r.t * 8);
    $('flowIn').setAttribute('opacity', r.inlet < 0.01 ? 0 : 1);
    $('flowOut').setAttribute('opacity', r.outflow < 0.01 ? 0 : 1);
    $('seek').value = tick;
    $('seek').setAttribute('aria-valuetext', r.t + ' s');
    fill($('seek'));
    put('time', fmt(r.t) + ' s');
    put('playIcon', frame === null ? '▶' : 'Ⅱ');
    put('playLabel', tr(frame !== null ? 'pause' : tick === max ? 'replay' : 'play'));
    cursor();
  }

  function stop() {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    if (pair) show();
  }

  function seek(index) {
    stop();
    tick = Math.max(0, Math.min(max, Math.round(index)));
    show();
  }

  $('play').onclick = () => {
    if (frame !== null) return stop();
    if (tick === max) tick = 0;
    let last = performance.now(), position = tick;
    function advance(now) {
      position += Math.max(0, now - last) * Number($('speed').value) / (1000 * plant.dt);
      last = now;
      tick = Math.min(max, Math.floor(position));
      frame = tick === max ? null : requestAnimationFrame(advance);
      show();
    }
    frame = requestAnimationFrame(advance);
    show();
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  $('seek').oninput = e => seek(e.target.valueAsNumber);
  all('[data-tick]').forEach(e => e.onclick = () => seek(Number(e.dataset.tick)));
  function point(event) {
    const pos = event.clientX - $('plot').getBoundingClientRect().left;
    seek((pos - coords.left) / (coords.right - coords.left) * max);
  }
  $('plot').onpointerdown = e => { $('plot').setPointerCapture(e.pointerId); point(e); };
  $('plot').onpointermove = e => { if ($('plot').hasPointerCapture(e.pointerId)) point(e); };
  new ResizeObserver(() => { if (pair) chart(); }).observe($('plot'));

  function describe() {
    const {active, baseline} = pair;
    for (const [id, name, run] of [['rowA','A',active],['rowB','B',baseline]]) {
      const {overshootPP, recoveryS, lateError, iae} = run.metrics;
      const row = $(id);
      row.replaceChildren();
      [name + ' · ' + run.cfg.mode, fmt(overshootPP, 2), recoveryS === null ? '—' : fmt(recoveryS),
        fmt(lateError, 2), fmt(iae, 0)].forEach((v, i) => {
        const cell = document.createElement(i ? 'td' : 'th');
        if (!i) cell.scope = 'row';
        cell.textContent = v;
        row.append(cell);
      });
    }
    put('activeLabel', 'A · ' + cfg.mode);
    put('refLabel', 'B · ' + baseline.cfg.mode);
    const result = active.metrics;
    const fixed = ref ? ['Kp ' + ref.kp, ref.mode !== 'P' && 'Ki ' + ref.ki,
      ref.mode === 'PID' && 'Kd ' + ref.kd, ref.mode !== 'P' && (ref.clamp ?
        say('抗饱和开', 'clamp on') : say('抗饱和关', 'clamp off'))].filter(Boolean).join(' · ') : '';
    put('refHint', ref ? 'B · ' + ref.mode + ' · ' + fixed :
      say('对照 B 使用相同 Kp 的纯比例控制。两组始终共用工况。',
        'B uses proportional control with the same Kp. Both runs share the same process conditions.'));
    $('clear').hidden = !ref;
    let line;
    if (!active.feasible) {
      const need = fmt(active.requiredLps,2);
      line = say('维持目标液位需要 ' + need + ' L/s，超过泵的 5 L/s 上限。单靠调参无法消除偏差。',
        'The target needs ' + need + ' L/s after the load step. The pump can supply only 5 L/s. Tuning alone cannot close the gap.');
    } else if (scene === 'windup') {
      line = say('两组 PID 参数相同。A 在泵饱和时有条件地暂停积分，B 继续积分。比较第 28 秒的两条曲线。',
        'Both runs use the same PID gains. A pauses integration when it would drive the pump further into saturation. B keeps integrating. Compare the curves at 28 s.');
    } else if (scene === 'load') {
      line = say('第 90 秒出水系数提高 60%。A 在 ' + fmt(result.recoveryS) + ' 秒后回到目标 ±1 个百分点内。B 的末段液位仍低于目标 ' + fmt(baseline.metrics.lateError,2) + ' 个百分点。',
        'At 90 s the drain coefficient rises 60%. A recovers in ' + fmt(result.recoveryS) + ' s. B averages ' + fmt(baseline.metrics.lateError,2) + ' percentage points below target in the final 10 s.');
    } else {
      const limited = fmt(result.limitedS), spill = fmt(result.spillL,2);
      line = say('A 的泵指令累计 ' + limited + ' 秒处在 0% 或 100%。溢流量为 ' + spill + ' L。',
        'A spends ' + limited + ' s at the 0% or 100% pump limit. Simulated spill totals ' + spill + ' L.');
    }
    put('finding', line);
    $('finding').className = !active.feasible ? 'alert' : '';
    put('intro', say('第 5 秒将目标从 30% 调至 ' + cfg.target + '%，' +
      (cfg.extra ? '第 90 秒将出水系数提高 ' + cfg.extra + '%。' : '出水系数保持不变。'),
      'The target rises from 30% to ' + cfg.target + '% at 5 s. ' +
      (cfg.extra ? 'The drain coefficient rises ' + cfg.extra + '% at 90 s.' : 'The drain coefficient stays constant.')));
    put('loadAt', cfg.extra ? say('90 s 出水扰动', '90 s · Load step') : '90 s');
  }

  function simulate() {
    for (const [key, field] of Object.entries(fields)) {
      const off = (key === 'ki' && cfg.mode === 'P') || (key === 'kd' && cfg.mode !== 'PID');
      field.box.classList.toggle('inactive', off);
      field.range.disabled = field.num.disabled = off;
      if (off) field.num.value = cfg[key];
    }
    $('clamp').disabled = cfg.mode === 'P' || !cfg.ki;
    const bad = Object.keys(fields).find(k => !fields[k].num.validity.valid);
    $('invalid').hidden = !bad;
    $('export').disabled = $('pin').disabled = Boolean(bad);
    if (bad) {
      const limits = bounds[bad].join('–');
      put('invalid', say(tr(bad) + ' 取值 ' + limits + '，步长 ' + steps[bad] + '。曲线使用上次有效值。',
        tr(bad) + ' requires ' + limits + ' in steps of ' + steps[bad] + '. Plot uses the last valid value.'));
    }
    all('[data-mode]').forEach(e => e.setAttribute('aria-pressed', String(e.dataset.mode === cfg.mode)));
    all('[data-scene]').forEach(e => e.setAttribute('aria-pressed', String(e.dataset.scene === scene)));
    pair = TankLab.compare(cfg, ref);
    describe();
    chart();
    show();
  }

  function choose(name) {
    stop();
    scene = name;
    const params = presets[scene];
    cfg = TankLab.settings(params.active);
    ref = params.reference;
    tick = params.tick;
    for (const [key, f] of Object.entries(fields)) {
      f.num.value = f.range.value = cfg[key];
      fill(f.range);
    }
    $('clamp').checked = cfg.clamp;
    simulate();
  }
  all('[data-scene]').forEach(e => e.onclick = () => choose(e.dataset.scene));
  all('[data-mode]').forEach(e => e.onclick = () => {
    stop(); scene = ''; cfg.mode = e.dataset.mode; simulate();
  });
  $('clamp').onchange = () => { stop(); scene = ''; cfg.clamp = $('clamp').checked; simulate(); };
  $('pin').onclick = () => { stop(); scene = ''; ref = {...cfg}; simulate(); };
  $('clear').onclick = () => { stop(); scene = ''; ref = null; simulate(); };
  $('reset').onclick = () => { $('speed').value = '10'; choose('load'); };
  $('export').onclick = () => {
    const anchor = document.createElement('a');
    const url = URL.createObjectURL(new Blob([TankLab.csv(pair)], {type: 'text/csv;charset=utf-8'}));
    anchor.href = url;
    anchor.download = 'tanklab-' + cfg.mode + '-vs-' + pair.baseline.cfg.mode + '.csv';
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  };

  function labels() {
    document.documentElement.lang = zh ? 'zh-CN' : 'en';
    document.title = 'TankLab · ' + tr('title');
    $('lang').lang = zh ? 'en' : 'zh-CN';
    put('lang', say('English', '中文'));
    all('[data-i]').forEach(e => { e.textContent = tr(e.dataset.i); });
    const notes = zh ? [
      '选择预设会重置两组参数。拖动时间轴或点按曲线可逐点查看。图中实线为 A，橙色虚线为 B。播放速度只影响回放。',
      '水箱横截面积恒定，总容积 100 L。进水泵最大流量为 5 L/s，响应时间常数 1.8 s。重力出水量为系数乘以液位比例的平方根。初始系数为 3 L/s。',
      '控制器采用并联形式，测量值的变化率经过低通滤波后用于微分项。偏差等于设定值减实际液位。超调是扰动前高于新设定值的最大百分点数。',
      '恢复时间从第 90 秒开始计时，液位进入目标 ±1 个百分点并持续到结束，且至少保持 5 秒。末段偏差取最后 10 秒的平均值，不能保证已经达到稳态。IAE 为全程偏差绝对值的时间积分。'
    ] : [
      'Presets replace both tunings. Drag the time slider or touch the plot to inspect a sample. A is solid and B is dashed orange. Speed affects replay only.',
      'The constant-area tank holds 100 L. Maximum inlet flow is 5 L/s with a 1.8 s pump lag. Gravity drain flow is a coefficient times the square root of the fill fraction. The initial coefficient is 3 L/s.',
      'The parallel controller filters the derivative of the measured level. Error is setpoint minus level. Overshoot is the maximum positive excursion above the new target before the load change.',
      'Recovery starts at 90 s and ends upon entering ±1 percentage point through the end, with at least 5 s in band. Late error averages the final 10 s and may include transients. IAE integrates absolute error over the full run.'
    ];
    $('explain').replaceChildren(...notes.map(s => {
      const p = document.createElement('p'); p.textContent = s; return p;
    }));
  }
  $('lang').onclick = () => { zh = !zh; labels(); simulate(); };
  put('version', 'v' + TankLab.version);
  labels();
  choose('load');
})();
