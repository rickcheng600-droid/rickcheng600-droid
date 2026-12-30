# PulseBench

[中文说明](README.zh-CN.md) · [Download the offline calculator](https://github.com/rickcheng600-droid/rickcheng600-droid/raw/refs/heads/main/pulsebench/pulsebench.html) · [Reproduce the experiment](examples/) · [Version notes](releases/0.1.0.md) · [MIT](LICENSE)

A 555 clock advances a CD4017 ten times. How many rising edges does a PLC see if it reads the same signal once per scan?

![Timing diagram for an ideal 100 ms sampler. Only six of ten rising edges are detected.](examples/sampling.svg)

## Try it in a minute

1. Download `pulsebench.html` and open it in a browser with JavaScript enabled. If GitHub shows source code, use **Download raw file**. Everything runs locally.
2. Leave the components at 2.2 kΩ, 10 kΩ and 10 µF. Select **Q2**, then **Q5**. One HIGH occurs entirely between scans. In the other case, two HIGH readings appear consecutive.
3. Try **80 ms** twice, with first offsets of **0%** and **25%**. Inspect the changing count and export the ten-row CSV. The play button steps through the LEDs at two steps per second for inspection.

| Scan interval | First sample | Detected in ten steps | Missed |
|---|---|---|---|
| 10 ms | 0 ms | 10 | 0 |
| 80 ms | 0 ms | 9 | 1 |
| 80 ms | 20 ms | 10 | 0 |
| 100 ms | 0 ms | 6 | 4 |
| 154 ms | 0 ms | 1 | 9 |

A count of ten at one phase can hide a timing problem. In this example the shortest LOW at the selected component limits is **52.68 ms**. The 80 ms scan can work for one loop and still miss an edge at another offset.

## Timing model

The conventional two-resistor 555 astable uses resistance in kΩ, capacitance in µF and time in ms.

- `HIGH = ln(2) × (RA + RB) × C` and `LOW = ln(2) × RB × C`.
- `T = HIGH + LOW`. Each CD4017 output is active for one period. With counting enabled and reset inactive, the sequence repeats after `10T`.
- The default clock is about 6.499 Hz, with 84.564 ms HIGH and 69.315 ms LOW. A complete loop takes 1.539 s.
- A target of 1.600 s gives an ideal RB of 10.442 kΩ. With RA and C fixed, the nearest E12 value is 10 kΩ, giving −3.83% loop error. The search covers 1 kΩ to 1 MΩ and flags out-of-range targets.

Time zero marks steady-state entry into Q0. The previous sampled input starts LOW. At each sample the detector evaluates `current AND NOT previous` and then stores `current`. A sample at a transition sees the new level. The observation window includes zero and excludes `10T`. The first offset is a percentage of a scan interval. Dense plots hide the markers above 128 samples while the calculation still covers all ten periods.

The count uses nominal values. For fractional tolerances `r` and `c`, the bounds scale the nominal period by `(1 − r)(1 − c)` and `(1 + r)(1 + c)`. The margin is the shortest possible LOW minus the scan interval. A positive margin covers both levels at every phase in this ideal periodic model.

**Scope.** This is a simulation. It excludes power-up transients, input filters, independent I/O update cycles, jitter, pulse catch and hardware counters. No physical I/O is accessed. The [Structured Text replay](examples/FB_PulseReplay.st) still needs [independent runtime verification](https://github.com/rickcheng600-droid/rickcheng600-droid/issues/1).

## Run from the command line

From the repository root with Node.js 22 or newer. No package installation is needed.

```sh
node pulsebench/cli.cjs 2.2 10 10 --scan 100 --csv
node pulsebench/cli.cjs 2.2 10 10 --scan 80 --phase 25 --target 1.6
node pulsebench/scripts/check.mjs
```

The positional values are RA, RB and C. The CLI defaults to a 10 ms scan, the page opens at 100 ms, and both use ±5% R and ±20% C. Set `--scan` explicitly for comparisons. The target option adds a recommendation to JSON and leaves the original calculation unchanged.

Reuse [the zero-dependency model](src/timing.js) from Node.js. Explicitly set tolerances when calling the model, which defaults to nominal components.

```js
const pb = require('./pulsebench/src/timing.js')
const input = {raK: 2.2, rbK: 10, cUf: 10, scanMs: 100, phasePct: 0}
console.log(pb.observe(input).detected) // 6
console.table(pb.samples(input))       // 16 input samples
```

`samples` returns `null` above the requested limit (128 by default). `observe` evaluates ten pulse intervals without allocating an array for every scan.

## Contribute

[Report a reproducible bug](https://github.com/rickcheng600-droid/rickcheng600-droid/issues/new?template=pulsebench-bug.yml) · [Share an independent trace](https://github.com/rickcheng600-droid/rickcheng600-droid/issues/new?template=pulsebench-trace.yml) · [Testing and release guide](CONTRIBUTING.md)

References include the [TI NE555 data sheet](https://www.ti.com/lit/ds/symlink/ne555.pdf), [TI CD4017B data sheet](https://www.ti.com/lit/ds/symlink/cd4017b.pdf), [CODESYS R_TRIG](https://content.helpme-codesys.com/en/libs/Standard/3.5.17.0/Trigger/R_TRIG.html) and [ROHM preferred resistance values](https://fscdn.rohm.com/en/products/databook/applinote/passive/resistor/common/resistance_value.pdf).

The [MIT license](LICENSE) covers this `pulsebench/` directory only. The profile and its artwork are outside that scope.
