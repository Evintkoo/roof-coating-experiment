# Variable Impact and Comparison Animation Implementation Plan (Plan 10 of `plans/01-digital/`, Bun + TypeScript)

Part 1 is the plan; Part 2 is the test specification (stubs, at the end). Builds on plan 08 (comparison lanes, one-variable sweep), plan 05 (the nine ingredient variables and their elasticities), plan 07 (clock, pool, merge) and plan 06 (design system).

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Amended by plan 11 (2026-12-07, owner-approved):** the Impact tab has eight outputs, not seven (`rain_noise_change_db`, a PROXY for the coating stack only, appended last); FR-5 "output (7)" reads 8 and the count test `outputsAreTheEight` replaces `outputsAreTheSeven`. Nothing else in this plan changed.

**Status:** ✅ DONE, 2026-12-03 (`docs/proofs/plan-10.md`): the Impact tab (tornado, nine-curve fan, A/B, control gap, plain sentences), the pure core, `T_impact_ms` 1000 and `T_js_kib_impact` 35 frozen. The High level / Technical toggle was dropped by the owner; both layers always show.

**Goal:** For the recipe in the live simulator, measure how much each of the nine ingredient variables moves each output, turn that into a small set of named parameters, animate all nine effects on one shared axis, and let the reader select an output, one variable, a second variable or a control (C0, C1) to compare against, in either a **high-level** or a **technical** reading level chosen by a toggle.

**Architecture:** Reuse, no new physics. The impact of a variable is read from the plan 08 sweep (`sweepChunk` already runs `liveSimulate` once per point with every other input held at the live values). A new pure module `src/core/anim/impact.ts` takes the nine sweeps and returns an `ImpactTable`: per (variable, output) the swing over the full range, its share of the total swing, the local elasticity at the live value, the direction, whether the curve is monotone, and where an interior extremum sits. A new molecule `impactChart` draws the table two ways (a tornado of swings and one shared-axis "fan" of the nine curves with a moving cursor); the cursor subscribes to the plan 07 clock. Selection state (output, variable A, variable B, control) lives in one small pure reducer. A page-level **reading level** toggle (`high` or `technical`, stored like the theme choice, default `high`) switches the wording and the amount of number shown; both levels read the same table cells (D6). The ingredients are the only free variables; weather and pH sweeps of plan 08 are left out of this view (D2).

**Tech Stack:** as plans 7 and 8 (Bun 1.3.14, TypeScript 7.0.2, Web Workers, inline SVG, playwright 1.65.1 with installed Chrome). No new dependency. Versions re-verified in Task 1.

**Spec:** none; derived from this conversation. Owner's words: "the animation is the effect on all, check what are the impact on each, parameterize those, then animate and add selection or comparison to control or other variable", and "the free variable is only the ingredients".

## What the operator does
1. `bun run spandek report --in reports/<run>` as today (no new command; the table is computed in the browser from the live recipe, so it follows the sliders). Open the report, section "Watch", tab **Impact** (about 1 s after a slider moves, target `T_impact_ms`).
2. Pick an output (7 choices). The tornado ranks the nine variables by swing; press play and the fan draws all nine curves growing from the live value.
3. The toggle beside Theme switches **High level** (plain sentences and a ranking, for example "midcoat thickness moves reflectance the most") and **Technical** (swing, share, elasticity, extremum position, units, `data-source`, the band). Click a variable to pin it as A; shift-click (or the second selector) pins B; the strip under the chart shows A minus B at the cursor. Pick C0 or C1 to draw the control level and the gap of the live recipe to it, in units of "full swings of A".
4. Nothing is saved; the page says "Model output, not a measurement" on every chart.

## Logging and debugging
Report page is offline, so events go to the existing browser debug channel and the CLI `report` command logs only the build. Production (CLI) = info only.

| Event | Level | Emitter | Fields | Rate |
|---|---|---|---|---|
| `impact.table.built` | info | `src/node/report/html.ts` (build only: data attributes present) | n_vars, n_outputs | 1 per report |
| `impact.compute.start` / `.done` | debug (dev page) | `src/web/impactState.ts` | n_tasks, ms, n_workers | per slider move |
| `impact.select` | debug | `src/web/impactState.ts` | output, a, b, control | per click |
| `impact.failed` | error (visible alert) | `src/web/impactState.ts` | code (`range`, `worker`) | on failure |

Redaction: ids, numbers only. A failed point never draws a partial curve: the chart says "unavailable" (as plan 08 FR-8). Runbook: `impact.failed` with `worker` = reload the page; with `range` = a slider is outside the configured bounds, a bug. A test per event (Part 2).

## Scope
In: impact table for the nine ingredient variables (`VARS` of plan 05: `p1 p2 m1 m2 m3 t1 t2 d_tio2_um d_baso4_um`) on seven outputs (`r_solar`, `t_max_c`, `q_in_mean_w_m2`, `corrosion_risk`, `delam_proxy`, `cost_proxy`, `wetting_theta_deg`); tornado and fan charts; selection of output, A, B and control; keyboard and screen-reader operation; the data page attributes so every drawn value traces to the table (`data-source`).
Out (stated, with reason): weather, pH and irradiance sweeps (not ingredients, D2); two-variable maps (BLOCKED-16, needs its own plan); controls C2 and C3 (BLOCKED-18); any change to a model, a config constant or a frozen threshold; ageing; a video export (BLOCKED-14).

## Stack and versions
| Item | Choice | Version / status |
|---|---|---|
| Runtime, test runner | Bun | 1.3.14 (re-verified Task 1) |
| Language | TypeScript, strict | 7.0.2 |
| Browser tests | playwright with installed Chrome | 1.65.1 |
| Rendering | inline SVG, existing design system (plan 6) | no new dependency |
| Workers | plan 7 pool, `sweepChunk` task type of plan 8 | unchanged |

**Gaps this plan closes:** plan 8 shows one variable at a time against fixed control lines; it cannot say which ingredient matters most for an output, cannot put two variables on one axis, and gives no number for "how big".

## Alternatives considered
| Alternative | Why not |
|---|---|
| Reuse the Morris/Sobol indices of plan 5 | They are global over the whole design box; the reader moves one recipe and wants the effect around it. Kept as a cross-check (H2) |
| Move all nine variables together on one slider | Confounds them; the effect of one cannot be read |
| One-at-a-time swing only | Hides interior optima; the table also records the extremum position and monotonicity |
| Local derivative only | Misses non-linearity across the range; both are reported |
| New worker protocol | Not needed: nine sweeps of 41 points are the plan 8 task type, 369 tasks |

## Risks (each pinned by a test)
| Risk | Test |
|---|---|
| Swing read from the table disagrees with the sweep the reader can already open | `swingEqualsSweepEndpoints` (H1) |
| Elasticity differs from the plan 5 optimiser's own derivative | `elasticityMatchesPlan5Gradient` (H2) |
| Share ranking changes with worker count or arrival order | `tableIndependentOfWorkerCount` (H3) |
| A flat output (swing 0) divides by zero and draws NaN | `flatOutputHasZeroShareNotNaN` (F3) |
| Chart implies a recommendation or a measured effect | `honestyScanImpactView` (H6) |
| Selection of the same variable as A and B | `sameVariableAsAandBRefused` (F5) |
| The high level says something the technical level contradicts | `levelsAgreeOnRankAndDirection` (H9) |
| Update is slow on a low-core machine | `updateWithinLatency` (H7, frozen at first run) |

## Requirements (RFC 2119)
- **FR-1** The table MUST be computed from `liveSimulate` through `sweepChunk` with every other input held at the live values, `n = 41` points per variable (`SWEEP_POINTS`).
- **FR-2** For every (variable, output) the table MUST hold: `swing = y(max) - y(min)` of the plotted curve, `share = |swing| / sum |swing|` over the nine variables (0 when the sum is 0), `elasticity` at the live value by a central difference of two extra model runs at the live value plus and minus 0.1 percent of the range (one-sided at a bound; the 41-point grid cannot resolve the pigment-grade ripple, `docs/spikes/plan-10.md` amendment), `direction` in `{up, down, flat}`, `monotone` boolean, `extremum_at` (null when monotone).
- **FR-3** The tornado MUST rank by `|swing|` with a stable tie-break on the variable id, and MUST say "parameter uncertainty only" wherever a band is drawn.
- **FR-4** The fan MUST plot every curve as `y(s) - y(live)` against `s` = position in the variable's own configured range (0 to 1), so nine variables share an axis; the real value and unit are in the tooltip text.
- **FR-5** Selection MUST be one of: output (7), variable A (9 or none), variable B (9 or none, not equal to A), control (none, C0, C1). A control draws the level `y(control)` and the gap `y(live) - y(control)`, shown also as a multiple of `|swing(A)|` when A is set.
- **FR-6** Outputs the controls do not model (BLOCKED-17) MUST say "datasheet, not modelled" and draw no line.
- **FR-7** Every drawn number MUST carry `data-source` naming its table cell; no animated value without one.
- **FR-8** A failed or out-of-range point MUST show "unavailable" and no curve for that variable; other variables still draw.
- **FR-9** The reading-level toggle MUST be a two-state control (`role="group"` of two pressed-state buttons) beside the theme toggle; the choice MUST persist (same storage rule as the theme), set `data-level` on the page, and be readable without script (default `high` in the HTML). The **high** level MUST show for each variable one plain sentence built from table fields (rank, direction, size in words from the fixed share bands `T_share_bands`), never a number without its unit and the words "model output"; the **technical** level MUST add swing, share, elasticity, extremum position, band and `data-source`. Neither level may drop the honesty label, the proxy labels or "parameter uncertainty only". Toggling MUST NOT recompute the table or reset the selection.
- **NFR-1** Updating the table after a slider move MUST take at most `T_impact_ms` on the reference machine (frozen at the first run). **NFR-2** The view MUST work from the keyboard (arrow keys move the cursor, Enter pins A, Shift+Enter pins B) and respect `prefers-reduced-motion` (no auto-play; the cursor is a slider). **NFR-3** Bundle growth at most `T_js_kib_impact` (frozen at first run; `T_js_kib` of plan 6 unchanged). **NFR-4** No new runtime dependency. **NFR-5** Print shows the level on screen at print time and states it in the caption.

## Acceptance: hypotheses and proofs
Principle: a check that cannot fail proves nothing; H2 shares no code with the thing under test.

| Id | Hypothesis | Experiment | Deciding observable | Falsified if |
|---|---|---|---|---|
| H1 | The table's swing is the sweep's | For the three shortlisted recipes and 3 random recipes, build the table and run `sweepChunk` by hand for each variable | `swing == y[40] - y[0]` | any difference above `T_swing_tol` = 1e-12 |
| H2 | The local elasticity agrees with plan 5's derivative code | Same six recipes: compare the table's elasticity with plan 5's `gradient()` (`opt/gradient.ts`, step 1e-4 scaled) applied to `liveSimulate`, on `r_solar`, `t_max_c`, `corrosion_risk`, `delam_proxy`, `cost_proxy`, `wetting_theta_deg` | difference in elasticity | above `T_elast_tol` = `max(0.05 * |e_ref|, 1e-3)` (frozen by spike Q1, `docs/spikes/plan-10.md`) |
| H3 | The table does not depend on the workers | Compute with 1, 2 and 4 workers and out of order | byte-equal JSON | any difference |
| H4 | The shares sum to 1 (or to 0 for an all-flat output) | property test over random recipes | `|sum - 1|` | above 1e-9 |
| H5 | Variable B drawn on the fan equals B's own sweep | select A and B, read the SVG path data | path points equal `y_B(s) - y_B(live)` | any point differs above 1e-9 in the data (exact); the SVG path is printed to two decimals, so the path is checked to 0.01 of the output unit (amended, plan 11) |
| H6 | The page claims nothing it must not | `honesty.test.ts` scan of the Impact view text; the words recommended, best, proven are absent; "Model output, not a measurement" on every chart | scan | any hit |
| H7 | Updates are fast enough | median of 9 slider moves in Chrome on the reference machine, quiet | ms | above `T_impact_ms` (frozen at the first run, then never edited) |
| H9 | The two levels tell the same story | for the six recipes, the rank order and direction named in the high-level sentences equal the technical tornado, and no number of one level is missing from the table | string and order check | any variable's rank or direction differs between levels |
| H8 | Control gap is right | for C1: `y(live) - y(C1)` against the plan 8 compare lanes for the same recipe | equal | the gap's level equals the model's own control field exactly (1e-12); against the sampled lane peak it agrees to 1e-3 K (measured 1.2e-4 K, amended, plan 11) |

**Thresholds:** `T_share_bands` (below 0.05 "hardly moves", 0.05 to 0.2 "moves", 0.2 and over "moves most"; named and frozen now, decision D6), `T_swing_tol` 1e-12, `T_elast_tol` `max(0.05 * |e_ref|, 1e-3)` (frozen by Q1), `T_share_sum_tol` 1e-9, `T_impact_ms` and `T_js_kib_impact` (measured once, Task 7, then frozen).

**Fault-injection matrix** (edit exactly one input, expect a named phase, status and exit code):
| Id | Input edited | Expected |
|---|---|---|
| F1 | one variable's range collapsed to a point in the test context | that variable `flat`, share 0, no NaN, others unchanged |
| F2 | a worker killed mid-run (test hook that exits the worker) | the pool re-runs the dead lane (plan 08 F6); the view is never left computing and draws no non-finite value; a model point that fails shows "unavailable" (amended, plan 11) |
| F3 | all outputs of a variable equal (stub-free: set `d_baso4_um` range to a point) | share 0, tornado row says "no effect in the model" |
| F4 | a slider set outside its range through the number box | refused, previous table kept, `aria-invalid` (plan 8 m1 behaviour) |
| F5 | A and B set to the same variable | second selection refused with a visible message |
| F6 | control C1 selected for `corrosion_risk` | "datasheet, not modelled", no line |
| F7 | `prefers-reduced-motion` on | no auto-play; cursor is a slider |
| F9 | stored level value is garbage (`level=expert`) | falls back to `high`, no error, `high` shown pressed |
| F8 | report built from a run with a tampered `run_manifest.json` | exit 5 (existing contract), no Impact tab data |

**Given/When/Then rows:** G1 (FR-1, H1) Given the SP-031 recipe in the live simulator, When the Impact tab opens, Then 9 rows exist for `r_solar` and each swing equals the sweep. G2 (FR-5, H8) Given C1 selected, When the output is `t_max_c`, Then the gap shown equals the compare lane's. G3 (FR-4, H5) Given A=`m1`, B=`m3`, Then both curves start at 0 at their live position. G4 (FR-8, F2) Given a killed worker, Then "unavailable" and no partial curve.

## Execution contract: one shot, nothing left open
**Preflight gate** (print the list and stop if any is missing): (1) `bun install` clean and `bun run check` green on `main` before starting; (2) machine load at most half the cores (`uptime`), no other Chrome suites running; (3) a built report from the fixture run (`tests/fixtures/report-run`); (4) the owner's go-ahead for this plan (it adds a tab, so a design sheet R38 is part of it); (5) Chrome installed. Nothing here needs accounts, keys, hosts or a backup.
No stubs, TODOs, skips or placeholders; the spike (Task 2) ends in written answers Q1 and Q2 that fix `T_elast_tol` and the point count; if the elasticity cannot agree within the spike's finding, stop and report. By-design limits (BLOCKED-16 two-variable maps, BLOCKED-17 C1 datasheet only, BLOCKED-18 no C2/C3) are stated in the page and referenced. Thresholds that need a measurement are frozen once from the first real run. Done means: every hypothesis holds on evidence (run ids in `docs/proofs/plan-10.md`), `bun run check` green, the Chrome suites green when run one at a time on a quiet machine (AGENTS.md rules). If it fails partway: stop at the failing task, leave the tree clean, report the failing proof with its log. Out of scope for the run: merge, push, any model or config change.

## Global Constraints
Global: AGENTS.md hard rules 1 to 7; `src/core` pure; one source file one test file; honest wording (model output, not a measurement; proxies labelled; cost in relative units; "parameter uncertainty only").

## Review Focus
Attack first: the elasticity at a bound; the share when two variables tie; the data-source attribute on every animated value; the reduced-motion path; the worker-failure path; that the high level never states more than the table holds.

## Decisions (all settled)
**D1** interpretation: "effect on all" = the effect of each ingredient variable on each output around the live recipe, one at a time; "parameterize" = the named table fields of FR-2; "selection or comparison" = FR-5. **D2** only the nine ingredient variables (owner: "the free variable is only the ingredients"); plan 8's weather and pH sweeps stay in the Sweep tab. **D3** one tab "Impact" beside Compare, Screening, Sweep; no new section. **D4** the table is computed in the browser from the live recipe (follows the sliders), not stored in the run. **D6** the reading level is page-level, persisted like the theme, default high; only the Impact view has two layers in this plan (other sections keep their one wording; extending them is not promised and would be its own plan); both layers are generated from the same table cells, so they cannot disagree (H9). **D5** nominal curves only in the table; the p5 to p95 band is drawn only for the pinned variable A (the plan 8 draws path, 32 draws).

## File structure (one source file, one test file)
| Source | Test |
|---|---|
| `src/core/anim/impact.ts` | `tests/core/anim/impact.test.ts` |
| `src/core/anim/impactSelect.ts` | `tests/core/anim/impactSelect.test.ts` |
| `src/web/design/molecules/impactChart.ts` | `tests/web/design/molecules/impactChart.test.ts` |
| `src/web/impactState.ts` | `tests/web/impactState.test.ts` |
| `src/core/anim/impactWords.ts` (high-level sentences from table cells) | `tests/core/anim/impactWords.test.ts` |
| `src/web/levelToggle.ts` | `tests/web/levelToggle.test.ts` |
| edit `src/web/main.ts` (tab wiring), `src/core/report/outline.ts`, `src/web/design/terms.ts` | existing tests + `tests/qa/regression/` (new browser file registered in `layout.guard.test.ts`) |
| `docs/design/report-sheets.md` (R38 ImpactChart), `docs/proofs/plan-10.md` | none |

## Tasks (every task test-first: add tests, run and expect FAIL, implement, run and expect PASS, commit)
### Task 1: Preflight and versions
- [ ] Run the preflight list; record versions and `uptime` in `docs/proofs/plan-10.md`. **Acceptance:** gate before anything else.

### Task 2: Spike: elasticity from a 41-point curve against plan 5 (Q1, Q2)
- [ ] Compute central-difference elasticity on the sweep grid and on a finer local grid for the six recipes; compare with `opt/gradient.ts`. Write Q1 (which step reproduces plan 5 within what tolerance, freezes `T_elast_tol`) and Q2 (is 41 points enough to find an interior extremum within 1 percent of the range). **Acceptance:** H2 setup. Commit `docs: plan 10 spike answers Q1 and Q2`.

### Task 3: `impact.ts`
**Tests** `impact.test.ts`: `swingEqualsSweepEndpoints`, `sharesSumToOne`, `flatOutputHasZeroShareNotNaN`, `tieBreakStableById`, `monotoneAndExtremumDetected`, `elasticityMatchesPlan5Gradient`, `tableIndependentOfWorkerCount`.
**Creates:** `src/core/anim/impact.ts`. **Interfaces:**
```ts
export const IMPACT_OUTPUTS = ["r_solar","t_max_c","q_in_mean_w_m2","corrosion_risk","delam_proxy","cost_proxy","wetting_theta_deg"] as const
export type ImpactCell = { swing: number; share: number; elasticity: number; direction: "up"|"down"|"flat"; monotone: boolean; extremum_at: number|null }
export type ImpactTable = { live: Record<Output, number>; cells: Record<VarId, Record<Output, ImpactCell>>; curves: Record<VarId, { s: number[]; value: number[]; y: Record<Output, number[]> }> }
export function impactTable(sweeps: readonly SweepPoint[][], live: LiveResult, vars: readonly SweepVar[]): ImpactTable
```
- [ ] tests, FAIL, implement, PASS. Commit `feat(anim): impact table of the nine ingredient variables`. **Acceptance:** H1, H2, H3, H4, F1, F3.

### Task 4: `impactSelect.ts`
**Tests:** `sameVariableAsAandBRefused`, `controlWithoutModelSaysNotModelled`, `gapAsMultipleOfSwing`, `selectionReducerIsPure`. **Interfaces:** `reduce(state, action): State`, `controlGap(table, control, output): {level:number|null; gap:number|null; note:string}`. Commit `feat(anim): selection of output, variables and control`. **Acceptance:** F5, F6, H8, G2.

### Task 5a: `impactWords.ts` and `levelToggle.ts`
**Tests:** `impactWords.test.ts`: `sentenceFromCellOnly` (no number the table lacks), `rankAndDirectionMatchTable` (H9), `sizeWordsUseFrozenBands`, `noForbiddenWords`; `levelToggle.test.ts`: `defaultHighWithoutScript`, `persistsAndRestores`, `garbageStoredValueFallsBackToHigh` (F9), `toggleDoesNotRecompute` (worker task count before and after), `pressedStateAnnounced`. **Interfaces:** `describeVariable(cell: ImpactCell, rank: number, n: number, label: string, output: ImpactOutput): string` and `describeAll(table, output): { key; rank; sentence }[]` (built, `src/core/anim/impactWords.ts`); `setLevel(l: "high" | "technical"): void`. Commit `feat(report): high-level and technical reading level toggle`. **Acceptance:** FR-9, H9, F9.

### Task 5: `impactChart` molecule and design sheet R38
**Tests:** technical-only rows carry `data-level="technical"` and are hidden (not just dimmed) under `data-level=high`; SVG has a name that says what is drawn; nine series differ by dash and colour; every number has `data-source`; reduced motion has no auto-play; the tornado rows are buttons with 44 px targets (`T_tap_px`, frozen, plan 6). Write R38 first. Commit `feat(design): impact chart molecule (tornado and fan)`. **Acceptance:** H5, H6, F7, G3.

### Task 6: wire the tab
**Tests:** `impactState.test.ts` (events `impact.compute.*`, `impact.select`, `impact.failed`), a Chrome file `tests/qa/regression/impact-tab.test.ts` (opens the fixture report, moves a slider, waits for the table, selects A and B and C1, kills a worker for F2), registered in the layout guard. Edit `main.ts`, `outline.ts` (plain-language line), `terms.ts` (swing, share, elasticity). Commit `feat(report): Impact tab beside Compare, Screening and Sweep`. **Acceptance:** G1, G4, F2, F4, F8.

### Task 7: measure and freeze
- [x] On a quiet machine run H7 and the bundle size once; write `T_impact_ms` and `T_js_kib_impact` into this plan's amendments section and `docs/proofs/plan-10.md`; they are never edited afterwards. Commit `docs: plan 10 thresholds frozen`. **Acceptance:** H7, NFR-1, NFR-3.

### Task 8: proof log and BLOCKED review
- [ ] `bun run check` foreground once, the Chrome files one at a time; write run ids to `docs/proofs/plan-10.md`; update `docs/BLOCKED.md` (BLOCKED-16 text points to this view as the one-at-a-time impact). Commit `docs: plan 10 proof log`. **Acceptance:** all H, all F.

## Rollout and rollback
The Impact tab ships behind no flag: it is additive and read-only. Rollback trigger: `impact.failed` on first load in the QA suite, or `bun run check` red; revert the Task 6 commit (tab wiring) and the page returns to plan 8. No hand-offs outside the repo.

---
# Part 2: test specification (stubs: names, helper signatures, key assertions)

**`tests/core/anim/impact.test.ts`**
- helpers: `recipe(id)` (the three shortlisted recipes from `tests/fixtures/report-run`), `sweepsFor(recipe)` (calls `sweepChunk` for the nine variables, 41 points, no draws).
- `swingEqualsSweepEndpoints`: for each recipe, variable and output, `cell.swing === y[40]-y[0]` within `T_swing_tol`.
- `sharesSumToOne`: `fc.property` over random recipes; per output `|sum(share)-1| < T_share_sum_tol` or all shares 0.
- `flatOutputHasZeroShareNotNaN`: a context where `d_baso4_um` min equals max; no NaN anywhere in the table.
- `elasticityMatchesPlan5Gradient`: against `opt/gradient.ts` on the five outputs, `T_elast_tol` from Q1.
- `tableIndependentOfWorkerCount`: `JSON.stringify` equal for 1, 2 and 4 pool workers, tasks merged out of order.
**`tests/core/anim/impactSelect.test.ts`**: `sameVariableAsAandBRefused` (state unchanged, message set); `controlWithoutModelSaysNotModelled` (C1 and `corrosion_risk`: `level` null, `note` contains "datasheet, not modelled"); `gapAsMultipleOfSwing` equals `(y_live-y_C1)/|swing_A|`.
**`tests/web/design/molecules/impactChart.test.ts`**: `roleImgWithName`, `everyNumberHasDataSource`, `ninePathsDistinctDashAndColour`, `reducedMotionHasNoAutoPlay`, `tornadoRowsAre44pxButtons`.
**`tests/core/anim/impactWords.test.ts`** and **`tests/web/levelToggle.test.ts`**: as Task 5a.
**`tests/web/impactState.test.ts`**: one test per event of the logging table; `failedWorkerShowsUnavailableAndKeepsControls`.
**`tests/qa/regression/impact-tab.test.ts`** (Chrome, run alone): opens the fixture report, moves `m1`, expects 9 tornado rows within `T_impact_ms` x 3 (gross bound) and the strict bound in the proof tier; pins A=`m1`, B=`m3`; toggles the level and asserts the same ranking in both with no new worker task; selects C1; asserts the gap text equals the compare lane's text; kills a worker (F2) and expects the alert.
