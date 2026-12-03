# Plan 11 proof log (in progress)

Machine: 10 cores, load 5 to 8 during Tasks 1 to 3 (limit 5 is the plan's rule; the runs below were at 5.0 to 8.0 after the earlier 50 to 210, so "quiet" is approximate and stated as such).

| Id | Evidence | Result |
|---|---|---|
| H1 first commit above 8 950 px | `git bisect run` of the closed-height probe over `4fb1503` (8 950) to `7f90375` (9 074): **`a2181c3`** "fix(cards): a zero-width interval says no spread; limits say what feasible means…" (my own commit): +124 px (two Limits lines and longer card text). Shortening to one-line limits: 9 032 px (+82). | cause found |
| H2 closed height within frozen numbers | owner decision Q1 (2026-12-03, asked in session): raise the baseline to 9 032 and `T_page_px` to 9 100 rather than hide or drop the lines. `report.compare.browser` and `report.physics.browser` pass (13 and 7 tests), run one file at a time | holds against the amended numbers |
| H3 refine e2e within its limit | `tests/refine.e2e.test.ts` alone at load about 7: 5 pass, 0 fail | holds |
| H4 whole suite green | full `bun test` run at load 5 to 8; result below | see Gate |
| H5 tolerances bind | `injectedErrorFailsTheCheckFE1`, `injectedLaneShiftFailsTheCheckFE2` pass; plan 10 text amended | holds |
| F-D1 failed point shows unavailable | `aFailedPointShowsUnavailableAndTheOthersStayFD1`: one row `unavailable`, eight `ready`, eight curves, one `impact.failed` line with the key | holds |
| F-D2 plan 08 panel unchanged | `tests/web/anim/sweepPanel.test.ts` 14 pass | holds |
| F-D3 killed worker | `aKilledWorkerNeverLeavesTheViewComputingF2` pass | holds |

Found while proving: the Impact tab cancelled its own first compute when the first live result arrived with unchanged inputs (state stayed `stale`, QA test flaked). Fixed with `unchangedLiveInputsDoNotCancelARunningComputeRace` (red first) in `impactPanel.ts`.

Not in this plan: the `biome check .` warnings in `docs/spikes` and `src/core/pipeline/uncertainty.ts` fail on the parent commit too (ticket line, no fix here).

## Gate

(written after the full run)
