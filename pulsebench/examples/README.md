# Lab 01 · Where did four pulses go?

[English guide](../README.md) · [中文说明](../README.zh-CN.md) · [Independent replay task](https://github.com/rickcheng600-droid/rickcheng600-droid/issues/1)

![The sampler misses the HIGH at Q2 and the preceding LOW at Q5, Q7 and Q9.](sampling.svg)

The clock drives two independent observers. One CD4017 advances on each rising edge. A cyclic task reads the clock only at the white dots. Each `Qn` label identifies the active counter output, while the green line shows the **555 clock**. A change of clock level within a step does not switch off that LED.

1. Start with 2.2 kΩ, 10 kΩ, 10 µF and a 100 ms scan. Set the first offset to 0%. At time zero Q0 is active and the last sampled input is FALSE.
2. Compare [one row per clock period](led-cycle.csv) with [one row per scan](scan-trace.csv). Both files describe a nominal simulation. The test suite checks every row.
3. At Q2, HIGH lasts from 307.757 to 392.321 ms. The samples at 300 and 400 ms are both LOW. That pulse vanishes.
4. At Q4 and Q5, 700 and 800 ms are both HIGH. The signal falls at 700.079 ms and rises at 769.393 ms. Neither scan sees the LOW. The same pattern recurs at Q7 and Q9.
5. Switch to 80 ms. A 25% offset delays the first sample by 20 ms. The count changes from nine to ten. The ten detections in this specific window do not guarantee capture over longer runs.

## Replay in an offline PLC simulator

[FB_PulseReplay.st](FB_PulseReplay.st) is an illustrative Structured Text function block. It is uncompiled and unverified in a PLC runtime. Some editors require separate declaration and implementation sections.

- Use an offline project with no I/O mapping. Create one persistent block instance and call it once per task invocation.
- Set `Reset` TRUE for a single call, then FALSE for 16 calls. Record `Index`, `Sample`, `Rising` and `Count` after each call. A 100 ms task maps index `i` to the nominal timestamp `i × 100 ms`.
- Expect `Rising` at indices 0, 2, 5, 7, 10 and 13. At index 15 expect `Done = TRUE` and `Count = 6`.
- Compare against the CSV and report discrepancies in [issue #1](https://github.com/rickcheng600-droid/rickcheng600-droid/issues/1). This replay exercises Boolean edge detection on a fixed vector. It cannot verify the physical oscillator or I/O update schedule.

## 中文实验步骤

绿线是 555 的时钟输出，白点是 PLC 读取输入的时刻。Q0 到 Q9 是 CD4017 当前点亮的灯，每盏灯亮一个完整的时钟周期。

1. 选择 100 ms，首次采样偏移设为 0%。对照[逐步记录](led-cycle.csv)与[逐扫描记录](scan-trace.csv)。
2. Q2 的高电平完全落在 300 ms 和 400 ms 两次采样之间。两次都读到低电平，这个脉冲就消失了。
3. 700 ms 和 800 ms 两次都读到高电平。中间出现过低电平，但 PLC 没读到，所以 Q5 没有形成新的上升沿。Q7、Q9 同理。
4. 改为 80 ms，把偏移从 0% 改到 25%，首次采样就晚了 20 ms。本轮计数从 9 变成 10，但仍需考虑其他相位和更长的观测时间。
5. 如需验证逻辑，在离线仿真工程中使用同一个功能块实例。先让 `Reset` 为真执行一次，再置为假执行 16 次。预期第 0、2、5、7、10、13 行产生上升沿，最后累计 6 次。示例还未在 PLC 运行环境中编译或实测。
