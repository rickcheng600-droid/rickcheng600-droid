![Hi, I'm Rick. Ten LEDs blink in time with a pelican pedaling along the coast.](./coast.svg)

I’m **Rick**. I route copper traces on circuit boards and draw coastlines for a pelican on a bike.

The pelican keeps time with my LED circuit. As the lights cycle from `Q0` through `Q9` and back to `Q0`, the pedals make **one full turn**.

<img src="./tools.svg" width="552" alt="Altium Designer 20, digital logic, SVG and JavaScript">

## Automation lab · [PulseBench](https://github.com/rickcheng600-droid/rickcheng600-droid/tree/main/pulsebench)

**My counter saw ten pulses. Why did the PLC see six?** I turned the clock from my LED project into a timing experiment. In the simulation, one pulse falls between scans. Three more merge with the preceding pulse because the PLC misses the LOW in between.

[Try the offline tool](https://github.com/rickcheng600-droid/rickcheng600-droid/raw/refs/heads/main/pulsebench/pulsebench.html) · [Read the timing diagram](https://github.com/rickcheng600-droid/rickcheng600-droid/tree/main/pulsebench/examples) · [Help verify the PLC replay](https://github.com/rickcheng600-droid/rickcheng600-droid/issues/1)

## On my workbench

**Four-layer Wi-Fi connector board**  
I’m learning to route differential pairs in Altium. When a trace won’t fit between two pads, I check the math before rerouting. The gap has to fit the trace plus clearance on both sides.

**Ten LEDs and a clock**  
A 555 timer sets the pace. With each pulse, a CD4017 lights the next LED. Turn the knob and the lights go from a stroll to a sprint.

**[Coastal Ride](./coast.svg) · SVG animation**  
How do you keep webbed feet on spinning pedals? I worked backward from each pedal’s position to figure out where the leg should bend. Look closely and you’ll see the flowers sway.

<details>
<summary><strong>Half a turn in, which LED is on?</strong></summary>

**The sixth one, `Q5`.** The sequence starts at `Q0` and advances every 160 milliseconds. Half a turn takes 800 milliseconds, or five steps.

Here’s the timing in JavaScript.

```js
function ride(ms) {
  const t = ms % 1600
  return {
    led: 'Q' + Math.floor(t / 160),
    degrees: t / 1600 * 360
  }
}

ride(800) // { led: 'Q5', degrees: 180 }
```

</details>

<details>
<summary><strong>中文介绍</strong></summary>

我是 **Rick**。最近在画两种线，一种是 **电路板上的走线**，另一种是 **鹈鹕骑车经过的海岸线**。

我把实验台上的流水灯也搬到了海边。左边的灯从 `Q0` 依次亮到 `Q9`，再回到 `Q0`，右边的鹈鹕刚好蹬完一圈。

**[自动化实验 · PulseBench](https://github.com/rickcheng600-droid/rickcheng600-droid/blob/main/pulsebench/README.zh-CN.md)**  
同一个 555 时钟，计数器走了 10 步，为什么 PLC 只记了 6 次？我把流水灯改成了一个采样实验。改变扫描周期和相位，点开每盏灯，就能看到哪次漏掉了高电平，哪次漏掉了中间的低电平。

**Wi-Fi 连接器 · 四层 PCB**  
我用 `Altium Designer 20` 练习布局、差分布线和 DRC 检查。焊盘之间明明有缝，为什么线走不过去？我会先把线宽和两侧的最小间距加起来，跟焊盘间的净距比一比。

**十路流水灯 · 555 × CD4017**  
555 负责打拍子，CD4017 每收到一个时钟脉冲，就让下一盏 LED 亮起来。转动电位器，灯光就能从慢走变成小跑。

**海风骑行记 · SVG 动画**  
让鹈鹕骑得像模像样，最难的是让脚蹼一直踩住踏板。我的做法是先算出踏板的位置，再反推腿该怎么弯。仔细看，车篮里的花也在迎风晃。

**鹈鹕蹬了半圈时，亮的是第几盏灯？**  
第六盏，也就是 `Q5`。从 `Q0` 开始，每隔 160 毫秒换一盏灯。经过 800 毫秒，曲柄正好转过 180°。

</details>

---

[![My first four GitHub contributions. One on December 24, one on December 29 and two on December 30, 2026.](./first-four.svg)](https://github.com/rickcheng600-droid?tab=overview#js-contribution-activity-description)

[Repositories](https://github.com/rickcheng600-droid?tab=repositories) · [Contribution graph](https://github.com/rickcheng600-droid?tab=overview#js-contribution-activity-description) · [View the animation](./coast.svg)
