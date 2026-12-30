# TankLab · PID level control

[**Download TankLab.html**](https://github.com/rickcheng600-droid/rickcheng600-droid/releases/download/tanklab-v0.1.0/TankLab.html) · [中文实验指南](README.zh-CN.md) · [Test runs](https://github.com/rickcheng600-droid/rickcheng600-droid/actions/workflows/tanklab.yml) · [MIT](LICENSE)

When a pump is already at full speed, what happens if its controller keeps adding up the error? TankLab puts two controllers on identical simulated tanks so you can change one thing at a time.

![PID step response from 30% to 65%. With clamping, overshoot is 2.12 percentage points. Without it, overshoot is 13.43.](examples/windup.svg)

## Reproduce the plot

1. Download the HTML file and open it in a browser. It works offline, including the chart and CSV export. If you are viewing the [source file](TankLab.html) on GitHub, select **Download raw file**.
2. Choose **Windup**. Both runs use the same plant and gains. Only A pauses integration when it would push the pump further into saturation.
3. Inspect **28 s**. The setpoint is 65%. A is at 67.06% and B is at 78.39%. Use the time slider to find the two peaks, which occur at different times.
4. Select **Save tuning as reference** to copy A to B. Change a gain or switch to PI. Adjusting the target or outlet coefficient changes the process for both runs.

The [example CSV](examples/windup.csv) shows one sample per second. **Export CSV** gives the full 0.1 s trace, including the pump command, inlet and outlet rates, reference level, controller terms and integrator hold flag. Each row carries the settings needed to reproduce the run.

## Three experiments

| Preset | Change | What to inspect |
| --- | --- | --- |
| Load step | Raise the drain coefficient by 60% at 90 s. | The default PID recovers in 24.5 s. With the same proportional gain, P alone averages 9.64 percentage points below target over the last 10 s. |
| Windup | Keep the gains fixed and toggle conditional integration. | The maximum level falls from 78.43% to 67.12% in the initial step. |
| Pump limit | Set the target to 85% and increase the drain coefficient by 140%. | The required steady inlet is 6.64 L/s. The pump tops out at 5 L/s. No tuning can sustain that target. |

### Does adding D help here?

These **simulated** comparisons use the same gains for each enabled term, the same limits and the same disturbance. The setpoint rises from 30% to 65% at 5 s. P uses a fixed initial bias. PI and PID use conditional integration.

| Control | Overshoot (pp) | Recovery (s) | Final 10 s mean error (pp) | IAE (pp·s) |
| --- | ---: | ---: | ---: | ---: |
| P | 0.00 | No recovery | 9.6410 | 1,373.18 |
| PI | 1.30 | 23.0 | 0.0000 | 370.16 |
| PID | 2.12 | 24.5 | 0.0006 | 392.19 |

In this experiment **PI recovers 1.5 s earlier than PID** and has lower integrated absolute error. The gains were held fixed, so this comparison says nothing about the best tuning each controller could achieve.

## Reproduce from the terminal

Use Node.js 22.12+ from the repository root. The model, CLI, unit tests and offline build have no runtime dependencies.

```sh
node tanklab/cli.cjs --mode PI
node tanklab/cli.cjs --windup --csv > comparison.csv
node tanklab/cli.cjs --target 85 --extra 140
node tanklab/scripts/check.mjs
```

JSON includes the tuning, plant parameters and full-run metrics. The default reference is P with the same Kp. Use `--windup` for an unclamped reference with matching gains. Use `--help` for the other options.

## Model and limits

[The model](src/model.js) simulates a 100 L tank of constant cross section. The initial level is 30%, with inlet flow equal to gravity drainage. The pump command is bounded from 0% to 100%. The integration interval is 0.1 s and playback speed has no effect on the calculation.

- **Plant.** At level fraction `h`, the outlet demands `c × √h` L/s. The coefficient starts at 3 L/s. The pump follows `5 × command / 100` L/s with a 1.8 s time constant. Each forward Euler step adds inflow minus actual drainage to stored volume. The model limits drainage to available water and records overflow.
- **Controller.** The initial bias is 32.86% of pump range. The unsaturated command is `bias + Kp × error + I − Kd × filteredSlope`. Error is setpoint minus measured level in percentage points (pp). Default gains are Kp = 4, Ki = 0.35 s⁻¹, Kd = 3 s. A first-order filter with a 0.6 s time constant smooths the measured slope. The integral increment is `Ki × error × dt`, unless the output is at a limit and the increment would drive it further out of range.
- **Timing.** Each row describes the state at the beginning of an interval. New targets and loads take effect on their timestamps. The pump flow and tank volume advance using the previous physical state. The 180 s row is the final observation.
- **Metrics.** Overshoot is the largest positive excursion above target from 5 s to just before 90 s, in pp. Recovery counts from 90 s until the trace stays within ±1 pp through the end, with at least five seconds in band. A dash indicates no recovery or no load step. Late error is the signed mean over [170, 180) s. IAE is the sum of absolute error times the step over [0, 180) s.
- **Checks.** [Tests](tests/model.test.cjs) compare the P equilibrium against a separately solved flow balance, check volume conservation and repeat the default PID run at 0.025 s. At that finer step recovery is 24.55 s and overshoot is 2.09 pp.

The coefficients are teaching assumptions. The model excludes sensor noise, transport delay and real actuator characteristics. The software has no hardware interface. These gains have not been validated on physical equipment.

## Development

```sh
cd tanklab
npm run build
npm test
npm ci --ignore-scripts
npm run test:browser
```

The last two commands install the pinned Playwright test driver and exercise an installed Chrome. Set `CHROME_BIN` to its executable if it differs from `/usr/bin/google-chrome`. The [workflow](../.github/workflows/tanklab.yml) checks the standalone file and sample data against source, runs the tests and compares the browser download with the Node model. Versioned releases attach the checked HTML.

[Report a discrepancy](https://github.com/rickcheng600-droid/rickcheng600-droid/issues/new?template=tanklab.yml) with the preset, gains, anti-windup setting, timestamp and observed values. For a change to the equations, include a regression case and rebuild both examples and HTML.

**Background reading** · [Tank volume balance](https://www.mdpi.com/2075-1702/10/10/960) · [PID clamping](https://www.mathworks.com/help/simulink/slref/pidcontroller2dof.html) · [Derivative on measurement](https://controlguru.com/pid-control-and-derivative-on-measurement/)

The [MIT license](LICENSE) in this folder applies to TankLab only.
