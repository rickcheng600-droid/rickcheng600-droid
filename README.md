![Hi, I'm Rick. Ten LEDs blink in time with a pelican pedaling along the coast.](./coast.svg)

I’m **Rick**. I build offline experiments for **feedback control and PLC timing**. I also design PCBs in Altium and draw animations in SVG.

[**TankLab**](https://github.com/rickcheng600-droid/rickcheng600-droid/tree/main/tanklab) · [**PulseBench**](https://github.com/rickcheng600-droid/rickcheng600-droid/tree/main/pulsebench) · [Releases](https://github.com/rickcheng600-droid/rickcheng600-droid/releases) · [Test runs](https://github.com/rickcheng600-droid/rickcheng600-droid/actions)

<details>
<summary><strong>中文介绍与项目下载</strong></summary>

我是 Rick，喜欢把自动控制和数字电路里的问题做成能动手验证的小实验。下面两个工具都支持中文，下载 HTML 后用浏览器打开即可离线使用。

- **[TankLab · 水箱液位控制](https://github.com/rickcheng600-droid/rickcheng600-droid/blob/main/tanklab/README.zh-CN.md)**　[下载实验台](https://github.com/rickcheng600-droid/rickcheng600-droid/releases/download/tanklab-v0.1.0/TankLab.html)<br>
  试试「积分饱和」。水泵满负荷时，暂停继续推高指令的积分，能减小多少超调？
- **[PulseBench · PLC 采样与流水灯](https://github.com/rickcheng600-droid/rickcheng600-droid/blob/main/pulsebench/README.zh-CN.md)**　[下载计算器](https://github.com/rickcheng600-droid/rickcheng600-droid/releases/download/pulsebench-v0.1.0/pulsebench.html)<br>
  把扫描周期从 100 ms 改为 10 ms，逐个检查哪些上升沿漏掉了。

图表来自软件仿真。我也在用 Altium Designer 20 练习四层板布局、差分布线和 DRC 检查。

</details>

## [TankLab](https://github.com/rickcheng600-droid/rickcheng600-droid/tree/main/tanklab) · PID level control

**Should a controller keep adding up error when the pump is at full speed?** I simulated a 100 L tank twice with the same PID gains. Enabling anti-windup cut overshoot from **13.43 to 2.12 percentage points**.

[![Simulated PID step response with and without anti-windup. The tank shows the clamped run at 28 seconds.](./tanklab/examples/windup.svg)](https://github.com/rickcheng600-droid/rickcheng600-droid/tree/main/tanklab)

[**Download HTML**](https://github.com/rickcheng600-droid/rickcheng600-droid/releases/download/tanklab-v0.1.0/TankLab.html) · [Model](https://github.com/rickcheng600-droid/rickcheng600-droid/blob/main/tanklab/src/model.js) · [CSV](https://github.com/rickcheng600-droid/rickcheng600-droid/blob/main/tanklab/examples/windup.csv) · [CI](https://github.com/rickcheng600-droid/rickcheng600-droid/actions/workflows/tanklab.yml)

## [PulseBench](https://github.com/rickcheng600-droid/rickcheng600-droid/tree/main/pulsebench) · PLC timing

**Ten pulses in, six edges detected.** I modeled a 555 timer and a CD4017 counter. At a 100 ms scan interval with zero offset, the simulated PLC misses one HIGH and three gaps between pulses.

[![White dots mark the sampled clock. Q2 has no HIGH sample and there is no intervening LOW before Q5, Q7 or Q9.](./pulsebench/examples/sampling.svg)](https://github.com/rickcheng600-droid/rickcheng600-droid/tree/main/pulsebench/examples)

[**Download HTML**](https://github.com/rickcheng600-droid/rickcheng600-droid/releases/download/pulsebench-v0.1.0/pulsebench.html) · [ST replay](https://github.com/rickcheng600-droid/rickcheng600-droid/blob/main/pulsebench/examples/FB_PulseReplay.st) · [CSV](https://github.com/rickcheng600-droid/rickcheng600-droid/blob/main/pulsebench/examples/scan-trace.csv) · [CI](https://github.com/rickcheng600-droid/rickcheng600-droid/actions/workflows/pulsebench.yml)

## Independent verification

Can you reproduce the six rising edges in a PLC simulator? [Issue #1](https://github.com/rickcheng600-droid/rickcheng600-droid/issues/1) has the 16 input values and the expected timestamps. A trace with the simulator version and first-scan settings would help check the model. English and Chinese reports are welcome.

<details>
<summary><strong>On my workbench · PCBs and animation</strong></summary>

<img src="./tools.svg" width="552" alt="Altium Designer 20, digital logic, SVG and JavaScript">

**Four-layer Wi-Fi connector board.** I’m practicing differential pair routing in Altium. When a trace won’t fit, I compare the copper gap with the trace width plus clearance on both sides.

**[Coastal Ride](./coast.svg).** I route copper traces on circuit boards and draw coastlines for a pelican on a bike. For the webbed feet, I worked backward from each pedal’s position to find where the leg should bend.

The ten LEDs in the banner follow the crank. Each light stays on for 160 ms. Half a turn takes 800 ms, so the sixth light, `Q5`, comes on halfway through.

```js
function ride(ms) {
  const t = ms % 1600
  return { led: 'Q' + Math.floor(t / 160), degrees: t / 1600 * 360 }
}
```

[![My first four contributions, drawn as a snake crossing the last week of December 2026.](./first-four.svg)](https://github.com/rickcheng600-droid?tab=overview#js-contribution-activity-description)

</details>

[Merged PRs](https://github.com/rickcheng600-droid/rickcheng600-droid/pulls?q=is%3Apr+is%3Amerged) · [Issues](https://github.com/rickcheng600-droid/rickcheng600-droid/issues/new/choose) · [Contributions](https://github.com/rickcheng600-droid?tab=overview#js-contribution-activity-description)
