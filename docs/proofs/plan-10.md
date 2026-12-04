# Plan 10 proof log (lean)

Machine: shared, 10 cores, load average **50 to 210** during the whole run (limit 5), so no wall-clock figure below is a quiet-machine figure. Chrome headless (Playwright, `channel: "chrome"`), Bun 1.3.14, strict TypeScript. Page measured from the committed fixture run. Nothing pushed or merged.

**Result: DONE for plan 10's hypotheses; residual gate items are tracked in plan 11.** Every hypothesis holds on the evidence below. H7 first failed (10 s, the table ran 32 uncertainty draws it never reads); the fix is one draw per run (`IMPACT_DRAWS`), pinned by a test, 38 times cheaper for the same numbers. The full-suite gate is NOT clean on this machine, for reasons outside plan 10 (last section).

## Hypotheses

| Id | Evidence (test, file) | Result |
|---|---|---|
| H1 swing = sweep endpoints | `swingEqualsSweepEndpoints`, `tests/core/anim/impact.test.ts` | holds |
| H2 elasticity = plan 5 gradient | `elasticityMatchesPlan5Gradient` (default and SP-031), same file; estimator changed to two local runs after the 41-point grid failed (`docs/spikes/plan-10.md`) | holds within `T_elast_tol` |
| H3 independent of workers | `tableIsByteEqualWithOneTwoAndFourWorkersH3` (Chrome: 1, 2 and 4 real workers, `created` equals the size, byte-equal JSON); `tableIndependentOfArrivalOrder` (core) | holds |
| H4 shares sum to 1 | `sharesSumToOneOrZero`, `flatOutputHasZeroShareNotNaN` | holds |
| H5 B on the fan = B's sweep | `fanPathInvertsToTheVariablesOwnSweepH5` (`tests/web/impactState.test.ts`): data equal exactly; the SVG path inverts to the data within 0.01 of the output unit (the axis range is printed to two decimals) | holds at that resolution, not at 1e-9 |
| H6 no overclaim | `noBuiltTextOverclaimsH6` (rows, readout and sentences of all seven outputs) plus the existing page scan over the Impact markup (`tests/honesty.test.ts`) | holds |
| H7 fast enough | `tableUpdateMedianStaysUnderTheFrozenTimeH7`: median of 9 recomputes in Chrome, 6 workers: **232 ms** (222 to 257) at load 70 on 10 cores, frozen `T_impact_ms` = **1000 ms** (the plan's own target). Before the fix: median about 10 200 ms (9 146 to 11 697) at load 80 to 210. The cause: `computeImpact` ran 32 draws per point for numbers that depend on none (`tableDoesNotDependOnTheNumberOfDraws`: byte-equal for 1 and 4 draws; 1.9 s against 73 s single-threaded) | holds; a quiet machine is at least as fast |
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

## Gate (honest state, 2026-12-03)

Machine load stayed at 50 to 210 on 10 cores, so the full `bun test` is not a clean gate. What was run and found:

- Plan 10 files, run singly: pass (impact core, selection, words, level toggle, state, chart, watchImpact, report page, layout guard, Impact panel Chrome file, Impact tab QA file, bundle delta).
- Closed page height (`closedHeightWithin...H12`): failed at 9 074 px against the frozen 8 950. **Correction:** an earlier version of this log said the failure predated this work; the bisect (plan 11 Task 1) shows it was commit `a2181c3`, my lab-pack cards fix (two honesty lines in the Limits list). Plan 10 added no height. Shortened lines gave 9 032 px; the owner chose to raise the baseline (9 032, `T_page_px` 9 100), recorded in `tests/suites/compareBrowser.ts` and `physicsBrowser.ts` and in `docs/proofs/plan-11.md`.
- `tests/suites/refineE2e.ts` budget table: stopped by its own 900 s limit under load (exit 6). Not plan 10 code.
- Not run clean: `report.fixture` and the other suites listed as unidentified in the earlier gate. All of these are carried by plan 11 (`plans/01-digital/11-close-plan-10-open-items.md`).
