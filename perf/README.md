# Animation performance eval

Proves the app holds 60 frames per second in a real headless Chrome, and fails when a scene does not. The harness renders scenes with fixture props, so it never needs the Convex backend.

## Run

```bash
pnpm perf
pnpm perf --scene signal-trend-chart
pnpm perf --scene orbit-zoom,theme-reveal
pnpm perf --trace --scene theme-reveal
pnpm perf:selftest
```

`node perf/run.ts` builds `perf/harness` with Vite, serves `perf/dist` on a free local port, drives Chrome headless with `playwright-core`, and writes `perf-results/results.json` plus `perf-results/summary.md`.

Each scene runs three times and the run with the median p95 interval is scored, which cuts noise on a small runner. A second pass throttles the CPU 4x through CDP. That pass is report only and never fails the build.

Set `CHROME_PATH` when Chrome is not at `/usr/bin/google-chrome`.

`--trace` adds one more run per scene with a Chrome trace. It saves `perf-results/<scene>.trace.json`, which you can open in the Performance panel of Chrome DevTools. It also prints a table of the events that took the most self time on each thread. Use it when a scene fails, to see if the cost is in script, style, layout, paint, raster or the compositor. The traced run is not scored.

The default run scores the real scenes only. The two control scenes run through `pnpm perf:selftest` (or `pnpm perf --scene <control>`), because a control that must fail can never sit in the scored pass.

## Budgets

Defaults in `perf/budgets.ts`:

| Budget | Default | Meaning |
| --- | --- | --- |
| p95 interval | 20 ms | 95 percent of frames arrive within 20 ms, so the p95 holds 50 fps or better |
| dropped frames | 5 % | at most 5 percent of expected frames are missing |
| longest interval | 50 ms | no single frame takes longer than 50 ms |
| long frame blocking | 100 ms | total main thread blocking from long animation frames stays under 100 ms |

A scene passes only when every metric is at or under its limit. Override any field per scene in `perf/scenes.ts`, for example `budget: { longestIntervalMs: 70 }`.

## Add a scene

1. Add `perf/scenes/my-scene.tsx` exporting a React component that renders full screen and uses fixture props.
2. Map a name to it in `perf/scenes/registry.ts`.
3. Add an entry to `PERF_SCENES` in `perf/scenes.ts` with the same name and a `play(page)` function that drives real input for 2 to 4 seconds.

## Why the controls exist

`control-smooth` animates 40 boxes with CSS transforms and must pass. `control-jank` busy waits 45 ms inside a requestAnimationFrame loop and must fail. `pnpm perf:selftest` runs only those two and exits 0 only when smooth passes and jank fails. If both pass, the recorder or the budgets are broken and the eval would silently approve regressions. If both fail, the machine is too noisy to judge anything.
