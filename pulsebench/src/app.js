'use strict';
(() => {
  const get = id => document.getElementById(id);
  const write = (id, value) => { get(id).textContent = value; };
  const all = sel => Array.from(document.querySelectorAll(sel));
  const text = {
    title: ['Can your scan catch every pulse?', 'PLC 扫描会漏掉脉冲吗？'],
    intro: ['Compare ten clock edges with the transitions a PLC sees when it samples once per scan.',
      '每个扫描周期采样一次。对照 555 发出的 10 个脉冲，看 PLC 能识别出几个上升沿。'],
    reset: ['Reset', '复位'], export: ['Export CSV', '导出 CSV'],
    circuit: ['Timing components', '定时元件'], resTol: ['R tolerance', '电阻容差'],
    capTol: ['C tolerance', '电容容差'], scan: ['PLC sampling', 'PLC 输入采样'],
    period: ['Scan interval', '扫描周期'], phase: ['First offset', '首次采样偏移'],
    phaseHint: ['Offset is a percentage of one scan. Try 80 ms, then change the offset from 0% to 25%.',
      '偏移量是扫描周期的百分比。试试 80 ms，再将首次采样偏移从 0% 调到 25%。'],
    finder: ['Match a loop time', '按整圈时间选电阻'], target: ['Target for ten steps', '10 步目标时间'],
    scope: ['Clock & input samples', '时钟与输入采样'], ideal: ['IDEAL MODEL', '理想模型'],
    frequency: ['Clock', '时钟频率'], duty: ['High duty', '高电平占空比'], step: ['One step', '单步时间'],
    loop: ['Full loop', '整圈时间'], clock: ['555 output', '555 输出'], cap: ['Capacitor voltage', '电容电压'],
    samples: ['PLC samples', '采样点'], dense: ['Dense samples hidden', '密集采样点已隐藏'],
    sequence: ['CD4017 outputs', 'CD4017 输出'], play: ['Play · 2 steps/s', '演示 · 每秒 2 步'],
    pause: ['Pause', '暂停'], trace: ['Rising edges detected', '识别到的上升沿'],
    limits: ['Loop with tolerances', '考虑容差的整圈时间'], min: ['Shortest LOW', '最短低电平'],
    margin: ['Scan margin', '采样裕量'], why: ['How the model works', '模型原理与边界'],
    detected: ['Rising edge detected', '捕获上升沿'], no_low_between: ['No LOW sample between pulses', '两次高电平之间没有采到低电平'],
    no_high_sample: ['No sample during HIGH', '高电平期间没有采样'],
    explain: ['A two-resistor 555 drives the CD4017 clock. Counting is enabled. A separate Boolean input samples that same clock at fixed intervals. We start a steady-state loop at Q0 with the previous input LOW. A sample exactly on a transition reads the new value.',
      '普通双电阻 555 多谐振荡器驱动允许计数的 CD4017，另一路布尔输入定时采样同一个时钟。稳态下从 Q0 计时，假定上一次输入为低电平。采样恰好落在跳变时，读取跳变后的电平。'],
    limitsNote: ['The clock and capacitor traces use separate vertical scales. Each LED stays active for one clock period. Counts use nominal timings. Bounds include only the selected R and C tolerances. The margin equals the shortest LOW minus the scan interval. Real input filtering, jitter, startup and hardware counters are outside this model.',
      '两条曲线的纵轴分别缩放。每盏灯亮一个时钟周期。上升沿计数使用标称值，时间范围仅考虑所选元件容差。采样裕量为最短低电平减去扫描周期。模型未计入输入滤波、扫描抖动、启动过程和硬件高速计数器。'],
    footer: ['Timing study only. No connection to hardware.', '仅用于时序分析，不连接实际设备。'],
    positive: ['A positive margin covers both levels for every phase in this ideal model.',
      '在这个理想模型中，正裕量意味着无论初始相位怎样，每个高、低电平都能被采到。'],
    risk: ['There is no positive timing margin. Try a shorter scan or change the offset to see the effect of phase.',
      '采样裕量不为正。试着缩短扫描周期，或改变首次采样偏移观察相位的影响。'],
    invalid: ['Check the highlighted inputs.', '请检查标记的输入值。'],
    targetError: ['Enter 0.001 to 100000 seconds.', '目标时间范围为 0.001 至 100000 秒。'],
    apply: ['Use E12 value', '使用 E12 电阻值'], band: ['Reachable loop range', '可达整圈时间'],
    closest: ['Nearest E12', '最接近的 E12 值'], idealR: ['Ideal RB', '理想 RB'],
    same: ['Already selected', '已选用该电阻'], goto: ['View signals ↓', '查看波形 ↓']
  };
  let zh = /^zh/i.test(navigator.language);
  const tr = key => text[key][Number(zh)];
  const num = n => Number(n.toPrecision(4)).toString();
  const duration = ms => ms >= 1000 ? num(ms / 1000) + ' s' :
    ms < 1 ? num(ms * 1000) + ' µs' : num(ms) + ' ms';
  const fields = all('input,select');
  const initial = fields.map(e => e.value);
  let state, choice, timer = null, selected = 0;
  const leds = [], marks = [];
  for (let i = 0; i < 10; i++) {
    const button = document.createElement('button');
    button.textContent = 'Q' + i;
    button.addEventListener('click', () => { stop(); select(i); });
    leds.push(button);
    get('leds').append(button);
    const status = document.createElement('span');
    marks.push(status);
    get('hits').append(status);
  }

  function select(i) {
    selected = i;
    leds.forEach((led, k) => led.setAttribute('aria-pressed', String(k === i && !!state)));
    get('focus').setAttribute('x', String(i * 82));
    if (!state) return;
    const row = state.trace.rows[i];
    const t = row.firstHighMs === null ? '' : ' · ' + duration(row.firstHighMs);
    write('detail', row.output + ' · ' + tr(row.cause) + t);
  }

  function stop() {
    if (timer !== null) clearInterval(timer);
    timer = null;
    write('play', tr('play'));
  }

  function plot({result: r, input}) {
    const width = 82, highWidth = r.dutyPct * width / 100;
    let clock = '', cap = '';
    for (let i = 0; i < 10; i++) {
      const x = i * width;
      clock += (i ? 'V16' : 'M0 16') + 'H' + (x + highWidth) + 'V74H' + (x + width);
      // Sample each exponential separately to include both threshold endpoints.
      for (let j = 0; j <= 32; j++) {
        const p = j <= 16 ? j / 16 * r.dutyPct / 100 : (r.dutyPct + (j - 16) / 16 * (100 - r.dutyPct)) / 100;
        const y = 168 - (PulseBench.wave(r, Math.min(1, p)).vRatio - 1 / 3) * 165;
        cap += (j === 0 ? 'M' : 'L') + (x + width * p).toFixed(3) + ' ' + y.toFixed(3);
      }
    }
    get('clock').setAttribute('d', clock);
    get('charge').setAttribute('d', cap);
    const points = get('points');
    points.replaceChildren();
    const samples = PulseBench.samples(input);
    write('sampleLegend', tr(samples === null ? 'dense' : 'samples'));
    if (samples === null) return;
    for (const {timeMs, high} of samples) {
      const phase = timeMs / r.stepMs;
      const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      dot.setAttribute('cx', phase * width);
      dot.setAttribute('cy', high ? 16 : 74);
      dot.setAttribute('r', 4);
      dot.setAttribute('fill', '#fff');
      dot.setAttribute('stroke', '#143752');
      points.append(dot);
    }
  }

  function recommend(input) {
    const target = get('targetSec');
    const valid = target.validity.valid && Number.isFinite(input.targetSec);
    target.setAttribute('aria-invalid', String(!valid));
    choice = valid && state ? PulseBench.match(input) : null;
    const same = choice && choice.rbK === input.rbK;
    get('apply').disabled = !choice || !choice.inRange || same;
    write('apply', same && choice.inRange ? tr('same') : tr('apply'));
    if (!choice) return write('choice', !valid ? tr('targetError') : '—');
    if (!choice.inRange) {
      return write('choice', tr('band') + ' · ' + duration(choice.minSec * 1000) + ' – ' + duration(choice.maxSec * 1000));
    }
    const sign = choice.errorPct > 0 ? '+' : '';
    write('choice', tr('idealR') + ' ' + num(choice.idealK) + ' kΩ · ' + tr('closest') + ' ' +
      choice.rbK + ' kΩ → ' + duration(choice.loopMs) + ' (' + sign + choice.errorPct.toFixed(2) + '%)');
  }

  function render() {
    const input = Object.fromEntries(fields.map(e => [e.id, e.value === '' ? NaN : Number(e.value)]));
    const errors = [];
    for (const field of fields) {
      if (field.id === 'targetSec') continue;
      const valid = field.validity.valid && Number.isFinite(input[field.id]);
      field.setAttribute('aria-invalid', String(!valid));
      if (!valid) errors.push(field.id + ' [' + field.min + ' – ' + field.max + ']');
    }
    state = errors.length ? null : {input, result: PulseBench.timing(input), trace: PulseBench.observe(input)};
    get('inputError').hidden = !!state;
    write('inputError', state ? '' : tr('invalid') + ' ' + errors.join(', '));
    for (const e of all('[data-scan]')) e.setAttribute('aria-pressed', String(+e.dataset.scan === input.scanMs));
    get('play').disabled = get('export').disabled = !state;
    for (const led of leds) led.disabled = !state;
    recommend(input);
    select(selected);
    if (!state) {
      stop();
      for (const id of ['freq','duty','step','loop','detail','count','summary','bounds','short','margin','hint','durations']) write(id, '—');
      for (const mark of marks) { mark.className = ''; mark.textContent = '–'; mark.title = ''; }
      get('clock').removeAttribute('d');
      get('charge').removeAttribute('d');
      get('points').replaceChildren();
      return;
    }
    const {result: r, trace: s} = state;
    write('freq', r.hz >= 1000 ? num(r.hz / 1000) + ' kHz' : num(r.hz) + ' Hz');
    write('step', duration(r.stepMs));
    write('loop', duration(r.loopMs));
    write('duty', num(r.dutyPct) + '%');
    write('durations', 'HIGH ' + duration(r.highMs) + '   ·   LOW ' + duration(r.lowMs) + '   ·   Q0 → Q9');
    write('count', s.detected + ' / 10');
    const absent = s.rows.filter(row => row.cause === 'no_high_sample').length;
    const merged = s.missed - absent;
    write('summary', zh ? '漏检 ' + s.missed + ' 个。未采到高电平 ' + absent + ' 次，未采到中间的低电平 ' + merged + ' 次。' :
      s.missed + ' missed. No HIGH sample for ' + absent + ' of the pulses. No intervening LOW for ' + merged + '.');
    s.rows.forEach((row, i) => {
      marks[i].textContent = row.detected ? '✓' : '×';
      marks[i].title = row.output + ' · ' + tr(row.cause);
      marks[i].className = row.detected ? '' : 'miss';
    });
    write('bounds', duration(r.minLoopMs) + ' – ' + duration(r.maxLoopMs));
    write('short', duration(s.shortestMs));
    write('margin', (s.marginMs > 0 ? '+' : s.marginMs < 0 ? '−' : '') + duration(Math.abs(s.marginMs)));
    write('hint', tr(s.marginMs > 0 ? 'positive' : 'risk'));
    get('margin').className = s.marginMs > 0 ? '' : 'warn';
    plot(state);
  }

  function language() {
    document.documentElement.lang = zh ? 'zh-CN' : 'en';
    get('lang').lang = zh ? 'en' : 'zh-CN';
    write('lang', zh ? 'English' : '中文');
    all('[data-t]').forEach(e => { e.textContent = tr(e.dataset.t); });
    write('play', tr(timer === null ? 'play' : 'pause'));
    render();
  }

  get('play').addEventListener('click', () => {
    if (timer !== null) return stop();
    if (!state) return;
    timer = setInterval(() => select((selected + 1) % 10), 500);
    write('play', tr('pause'));
  });
  get('reset').addEventListener('click', () => {
    stop();
    fields.forEach((e, i) => { e.value = initial[i]; });
    selected = 0;
    render();
  });
  get('lang').addEventListener('click', () => { zh = !zh; language(); });
  get('apply').addEventListener('click', () => {
    if (!choice || !choice.inRange) return;
    get('rbK').value = choice.rbK;
    render();
  });
  get('export').addEventListener('click', () => {
    if (!state) return;
    const url = URL.createObjectURL(new Blob([PulseBench.csv(state.input)], {type:'text/csv;charset=utf-8'}));
    const a = document.createElement('a');
    a.download = 'pulsebench-' + state.input.scanMs + 'ms.csv';
    a.href = url;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  });
  all('[data-scan]').forEach(e => e.addEventListener('click', () => {
    get('scanMs').value = e.dataset.scan;
    render();
  }));
  fields.forEach(e => e.addEventListener('input', render));
  write('version', PulseBench.version);
  language();
})();
