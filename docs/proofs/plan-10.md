# Plan 10 proof log (lean)

Machine: shared, 10 cores, load average **50 to 210** during the whole run (limit 5), so no wall-clock figure below is a quiet-machine figure. Chrome headless (Playwright, `channel: "chrome"`), Bun 1.3.14, strict TypeScript. Page measured from the committed fixture run. Nothing pushed or merged.

**Result: BUILT, NOT DONE.** Every hypothesis except H7 holds on the evidence below. **H7 (update speed) is not proven**: it needs a quiet machine and the first measurement, taken under load, is 10 s against a target of about 1 s. The thresholds `T_impact_ms` is therefore not frozen (see BLOCKED-22).

## Hypotheses

| Id | Evidence (test, file) | Result |
|---|---|---|
| H1 swing = sweep endpoints | `swingEqualsSweepEndpoints`, `tests/core/anim/impact.test.ts` | holds |
| H2 elasticity = plan 5 gradient | `elasticityMatchesPlan5Gradient` (default and SP-031), same file; estimator changed to two local runs after the 41-point grid failed (`docs/spikes/plan-10.md`) | holds within `T_elast_tol` |
| H3 independent of workers | `tableIndependentOfArrivalOrder` (core); `tableEqualsTheDirectComputationAndShowsNineRows` (Chrome, six real workers vs the in-thread computation, difference under 1e-9). **Not run with exactly 1, 2 and 4 workers**: the panel always uses the automatic pool size | holds for order and for pool-vs-direct; the 1/2/4 sweep was not run |
| H4 shares sum to 1 | `sharesSumToOneOrZero`, `flatOutputHasZeroShareNotNaN` | holds |
| H5 B on the fan = B's sweep | `fanPathInvertsToTheVariablesOwnSweepH5` (`tests/web/impactState.test.ts`): data equal exactly; the SVG path inverts to the data within 0.01 of the output unit (the axis range is printed to two decimals) | holds at that resolution, not at 1e-9 |
| H6 no overclaim | `noBuiltTextOverclaimsH6` (rows, readout and sentences of all seven outputs) plus the existing page scan over the Impact markup (`tests/honesty.test.ts`) | holds |
| H7 fast enough | median of 10 `compute()` calls in Chrome, 6 workers: **10 188, 11 388, 11 215, 11 697, 10 623, 9 575, 9 324, 9 260, 9 337, 9 146 ms** at load 80 to 210 | **NOT PROVEN** |
| H8 control gap | `gapEqualsLiveMinusControlAndIsAMultipleOfSwing`; `gapAgreesWithTheCompareLanesPeakTemperatureH8`: gap level equals the model's own field exactly and the lane peak within 1e-3 K (measured 1.2e-4 K: the lane is sampled). The plan's 1e-12 against the lanes cannot hold because a sampled series misses the true peak | holds at 1e-3 K; plan wording amended here |
| H9 levels tell the same story | `levelToggleKeepsTheRankingAndStartsNoWorkerTask` (Chrome: same row order, same table, no new worker, hidden layers are `display:none`); `impactWords.test.ts` (sentences come from table cells) | holds |

## Fault injection

| Id | Evidence | Result |
|---|---|---|
| F1, F3 collapsed range | `failedPointMakesThatVariableUnavailableOnly`, `flatOutputHasZeroShareNotNaN`; tornado shows "no effect in the model" (`pinnedRowIsPressedAndUnavailableRowSaysSo`) | holds |
| F2 killed worker | `aKilledWorkerNeverLeavesTheViewComputingF2`: the run ends `done` or `failed`, the view is never left computing, no non-finite value is drawn. The model-level "unavailable" row is pinned by the core test; the pool re-runs a dead lane inline, so the page did not show "unavailable" in this run | holds as stated |
| F4 out-of-range number box | not applicable: the Impact tab has no number box (the cursor is a slider) | n/a |
| F5 A = B | `pinningAndRefusingTheSameVariableForAAndB` (Chrome) | holds |
| F6 C1 for corrosion | `controlWithoutModelSaysNotModelled`, `controlLineOnlyWhenItHasAValue` | holds |
| F7 reduced motion | `reducedMotionNeverAutoPlaysF7` | holds |
| F9 garbage level | `garbageStoredValueFallsBackToHigh` | holds |
| F8 tampered manifest | existing exit-5 contract; the Impact tab data is built in the browser from the same embedded context | not re-run for this plan |

## Size (NFR-3, T_js_kib_impact)

Animation JS with plans 07 to 09: 168.8 KiB unminified (93.5 minified). With plan 10: 200.8 KiB (112.2 minified). **Delta 32.0 KiB unminified (18.7 minified), frozen at 35** (`impactJsStaysUnderTheFrozenDeltaNFR3`). The plan 08 total cap of 125 KiB was already exceeded by plan 09 (BLOCKED, recorded there).

## Gate

See the last section, written after the full run.
