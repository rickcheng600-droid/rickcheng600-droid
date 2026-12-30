# PulseBench · 555 流水灯与 PLC 采样实验

[English](README.md) · [下载离线计算器](https://github.com/rickcheng600-droid/rickcheng600-droid/raw/refs/heads/main/pulsebench/pulsebench.html) · [逐次采样记录](examples/scan-trace.csv) · [版本说明](releases/0.1.0.md)

同一个 555 时钟驱动十路流水灯，同时让 PLC 每个扫描周期读一次输入。计数器走了十步，PLC 为什么只记了六次？

![白点代表采样瞬间。Q2 没采到高电平，Q5、Q7、Q9 没采到前一个低电平。](examples/sampling.svg)

## 一分钟复现

1. 下载 `pulsebench.html`，用浏览器打开。若看到源代码，点 **Download raw file** 保存原文件。页面可离线运行，右上角可切换中文。
2. 保持 RA 为 2.2 kΩ、RB 为 10 kΩ、C 为 10 µF，扫描周期选 100 ms，偏移为 0%。点 **Q2** 和 **Q5** 对比两种漏检原因。
3. 选 **80 ms**，把首次采样偏移从 0% 调到 25%。观察计数，再导出 CSV。演示按钮刻意放慢到每秒两步，计算仍按元件参数进行。

| 扫描周期 | 首次采样 | 识别到的上升沿 | 漏检 |
|---|---|---|---|
| 10 ms | 0 ms | 10 | 0 |
| 80 ms | 0 ms | 9 | 1 |
| 80 ms | 20 ms | 10 | 0 |
| 100 ms | 0 ms | 6 | 4 |
| 154 ms | 0 ms | 1 | 9 |

**为什么同样是 80 ms，结果却不同？** 偏移 25% 相当于晚 20 ms 开始采样。采样点移动后，这一圈恰好看到了每次电平变化。换个起点或连续运行更久，结果可能变化。

## 计算方法与边界

- 采用普通双电阻 555 多谐振荡器。电阻用 kΩ，电容用 µF，结果用 ms。高电平时间为 `ln(2) × (RA + RB) × C`，低电平时间为 `ln(2) × RB × C`。
- 两段时间相加得到时钟周期 T。CD4017 允许计数且复位无效时，每个输出保持一个完整的 T，十步为一圈。默认时钟约 6.499 Hz，单步 153.879 ms，一圈约 1.539 s。
- 固定 RA 和 C，目标设为 1.600 s，反推 RB 约 10.442 kΩ。在 1 kΩ 至 1 MΩ 的 E12 系列中，选 10 kΩ 时整圈时间误差约为 −3.83%。
- 从稳态进入 Q0 时开始计时，前一次输入假定为低。每次只在“本次为高且上次为低”时加一。跳变瞬间取新值，统计区间为 `[0, 10T)`。采样点超过 128 个时仅隐藏图上的白点，计数保持完整。
- 上升沿计数使用标称值。默认电阻容差 ±5%、电容容差 ±20%，整圈范围约 1.169 至 1.939 s。最短低电平约 52.68 ms。它减去扫描周期就是采样裕量。正裕量表示在此理想模型下，各种初始相位都能采到高、低电平。

本工具不连接硬件。它没有模拟上电过程、输入滤波、独立 I/O 刷新、扫描抖动、脉冲捕获和硬件高速计数器。[实验步骤与 ST 示例](examples/)提供了独立复核的方法，[PLC 运行环境验证](https://github.com/rickcheng600-droid/rickcheng600-droid/issues/1)仍待完成。

## 批量复现

在仓库根目录运行以下命令，需要 Node.js 22 或更新版本，无需安装第三方包。

```sh
node pulsebench/cli.cjs 2.2 10 10 --scan 100 --csv
node pulsebench/cli.cjs 2.2 10 10 --scan 80 --phase 25 --target 1.6
node pulsebench/scripts/check.mjs
```

前三项依次为 RA、RB、C。命令行默认扫描周期为 10 ms，页面默认 100 ms。对比时请显式填写 `--scan`。`--target` 仅在 JSON 中追加推荐值，原有 RB 保持不变。

[反馈问题](https://github.com/rickcheng600-droid/rickcheng600-droid/issues/new?template=pulsebench-bug.yml) · [提交对照数据](https://github.com/rickcheng600-droid/rickcheng600-droid/issues/new?template=pulsebench-trace.yml) · [模型源码](src/timing.js) · [参考资料](README.md#contribute)

[MIT 许可证](LICENSE)只覆盖 `pulsebench/` 目录。主页和动画素材不在此授权范围内。
