# Close the Open Items of Plan 10 Implementation Plan (Plan 11 of `plans/01-digital/`, Bun + TypeScript)

Part 1 is the plan; Part 2 is the test specification (stubs, at the end). Builds on plan 10 (`docs/proofs/plan-10.md`), plan 08 (the closed-page height baseline) and plan 09 (the physics tab).

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Status:** 📋 PLANNED, 2026-12-03.

**Goal:** Turn the residual red and unproven items left after plan 10 into a green, proven full gate on a quiet machine, or into recorded BLOCKED decisions with an owner, with no item left "to look at later".

**Architecture:** No new feature. Five closures, each one a falsifiable hypothesis: (1) find which commit raised the closed page from the frozen 8 950 px to 9 074 px and fix it or put the decision to the owner; (2) run the suites that timed out under load, one at a time, on a quiet machine; (3) run the whole gate once, identify every failure by name; (4) make the page-level behaviour for a failed point match plan 10 F2 (an "unavailable" row), or amend F2 to what the pool really does, with a test that cannot pass by accident; (5) write the tolerances that plan 10 met at a looser value than its text into the plan 10 text, so the document and the proof agree.

**Tech Stack:** Bun 1.3.14, TypeScript 7.0.2 strict, Biome, Playwright with the installed Chrome (`channel: "chrome"`), the repo's own `git bisect run` (git, no new dependency). `uptime` for the load rule.

**Spec:** none; derived from this conversation and `docs/proofs/plan-10.md` section "Gate".

## What the operator does

1. `uptime`: load at most 5 (half the cores). If it is higher, stop; print the load and the top processes; do not kill anything (AGENTS.md). Target for the whole run once the machine is quiet: 45 minutes.
2. Run Task 1 (about 10 minutes of bisect), Task 2 and Task 3 (about 25 minutes of tests), Tasks 4 and 5 (about 10 minutes).
3. Read `docs/proofs/plan-11.md`. Every H and F row is either "holds, run id" or "BLOCKED-n, owner".

## Logging and debugging

This plan adds no runtime behaviour except Task 4. Events (all emitted by the Impact panel through the existing `wlog`, production level `info`, debug adds the per-variable point counts):

| Event | Level | Emitter | Fields | Rate |
|---|---|---|---|---|
| `impact.compute.start` | info | `impactPanel` | variables, points, draws | once per compute |
| `impact.compute.done` | info | `impactPanel` | ms, workers, unavailable (count) | once per compute |
| `impact.failed` | error | `impactPanel` | variable (key) or reason (`no_worker`, `no_live_point`), never content | at most once per variable per compute |

Every failure of Task 4 is diagnosable from these info lines: `unavailable` in `impact.compute.done` is the count of rows the page shows as "unavailable", and `impact.failed` names the variable key. Dev and staging add debug lines with literal step names (`impact.variable.start`, `impact.variable.done`); production has no debug toggle. Redaction: keys and counts only, never file names, raw error text or recipe numbers. Alert rule for the operator: any `impact.failed` in a production page session. Runbook: reload the page; if it repeats, open the Impact tab with `#test` and read `window.__anim.impact()`. A test per event (Task 4). Size cap: the log ring keeps the last 200 lines.

## Scope, stack, gaps this plan closes

Scope: tests, one bisect, one decision write-up, at most one small code change (Task 4) and edits to plan 10 text. Out of scope: any model or config change, merge, push, the `biome check .` warnings in `docs/spikes` and `src/core/pipeline/uncertainty.ts` (they fail on the parent commit too and are not part of this gate; a ticket line is written in `docs/proofs/plan-11.md`).

**Stack and versions** (verified 2026-12-03)

| Item | Version |
|---|---|
| Bun | 1.3.14 |
| TypeScript | 7.0.2 |
| Chrome | the installed stable, headless |

**Gaps closed:**
- G-A: `closedHeightWithinTheFrozenBaselineAndTheOpenPanelsFitH12` fails: closed page 9 074 px against the frozen baseline 8 950 and `T_page_px` 9 000. It failed already at `7f90375` (the parent of plan 10's page work); removing plan 10's glossary entries, outline text and reading-level toggle left it at 9 074.
- G-B: the refine end-to-end test hit its own 900 s limit under load (exit 6); not run clean.
- G-C: the earlier `bun run check` had 11 failures, one identified; ten unidentified.
- G-D: plan 10 F2 says a killed worker leaves an "unavailable" row; the pool re-runs a dead lane inline, so the page finishes with a full table. The text and the behaviour disagree.
- G-E: plan 10 H5 (1e-9) and H8 (1e-12) were met at 0.01 of the output unit and 1e-3 K because the SVG prints two decimals and the lane is sampled; the plan text still says the tight values.

## Alternatives considered and Risks

| Alternative | Why not |
|---|---|
| Raise `T_page_px` and the baseline to 9 074 without finding the cause | hides a regression the owner has not seen; allowed only as the owner's decision after Task 1 names the commit |
| Skip the load rule and run everything now | the earlier runs showed load changes pass and fail (timeouts of 5 s hooks and a 900 s limit); a result under load proves nothing |
| Delete the failing tests | forbidden by AGENTS.md; a test that fails is a finding |

**Risks**

| Risk | Pinned by |
|---|---|
| bisect lands on a merge of several changes | H1 runs the test at each step and records the commit and the delta |
| the quiet machine never comes | the preflight gate stops the run and prints the list; nothing is claimed |
| Task 4 changes behaviour users rely on | the plan 08 panel tests run unchanged (F-D2) |
| a tolerance amendment hides a real regression | each amended tolerance has its measured value in the proof and a test that fails above it (H5) |

**Risks pinned by tests:** every risk above maps to H1 to H5 or F-D1 to F-D3 below.

## Requirements

- **FR-1** The run MUST name the first commit at which the closed page exceeds 8 950 px and the added height in px, and MUST either remove the growth or record the owner's decision with the new frozen numbers.
- **FR-2** The full gate (`biome check` on the files this branch changed, `tsc --noEmit`, `bun test`) MUST run once, in the foreground, at load at most 5, and every failure MUST be listed by test name.
- **FR-3** Browser suites MUST run one file at a time.
- **FR-4** A model point that fails (not a dead worker) MUST show as "unavailable" in the Impact tab and MUST NOT blank the others.
- **FR-5** A dead worker MUST NOT leave the view in the computing state, MUST NOT draw a non-finite value, and the result (done with a re-run lane, or unavailable) MUST be the one plan 10 F2 states after Task 5.
- **NFR-1** No new runtime dependency. **NFR-2** `src/core` stays pure. **NFR-3** No threshold is edited after it is frozen; amendments to plan 10 text only add the measured value and the reason.

## Acceptance: hypotheses and proofs (H1 to H5)

| Id | Hypothesis | Experiment | Deciding observable | Falsified if |
|---|---|---|---|---|
| H1 | One commit raised the closed page above 8 950 px | `git bisect run` over `docs/lab-recipes-workbook` back to the commit that froze 8 950 (`docs/proofs/plan-08.md`), the step script builds the report and prints the closed height at 1280 px | the first commit with height above `T_page_px` 9 000, and the delta | the height is above 8 950 at the frozen commit itself |
| H2 | After the fix (or the owner's amended baseline) the closed height is within the frozen numbers | run `report.compare.browser.test.ts` alone | `closedHeightWithin...H12` passes | the test fails |
| H3 | The refine e2e passes within its 900 s limit on a quiet machine | run `tests/refine.e2e.test.ts` alone | exit 0, elapsed under the limit | exit 6 again at load at most 5 |
| H4 | The whole suite is green at load at most 5 | `bun run check` foreground, once | exit 0 | any failure; each is then named and gets its own row |
| H5 | The looser tolerances are the measured ones and still bind | amended plan 10 text plus a test per tolerance that fails 10 times above the measured value | the test, with an injected error of 10 times the value | the test passes with the injected error |

**Named thresholds (T_*):** `T_page_px` 9 000 and `T_delta_px` 0 (plan 08, unchanged unless the owner amends after H1); `T_refine_s` 900 (existing); `T_load_max` 5; `T_h5_out` 0.01 of the output unit; `T_h8_k` 1e-3 K. None is edited after the first run of this plan.

**Fault-injection matrix** (edit exactly one input, expect a named phase, status and exit code):

| Id | Input edited | Expected |
|---|---|---|
| F-A1 | the step script given a commit that does not build | bisect `skip`, not `bad`; the final report names the skipped commits |
| F-D1 | one variable's range made to throw in the model (a test context with an impossible bound) | that row says "unavailable", the other eight rows and curves unchanged, `impact.failed` once with the key |
| F-D2 | the plan 08 sweep panel tests, unchanged | pass (no behaviour moved) |
| F-D3 | `killLane` during a compute | `impact.compute.done` or `impact.failed`; the view is never left computing; no `NaN` in the table |
| F-E1 | the SVG path rounding changed to 1 decimal | the H5 test fails |
| F-E2 | the H8 comparison given a lane shifted by 10 times `T_h8_k` | the H8 test fails |

**Given/When/Then:** G1 (FR-1, H1) Given the frozen baseline commit, When the bisect runs, Then the first bad commit and its delta are written down. G2 (FR-4, F-D1) Given a variable whose model call throws, When the Impact tab computes, Then its row says "unavailable" and the others are complete. G3 (FR-2, H4) Given load at most 5, When the gate runs, Then it exits 0 or every failure is a named row.

## Execution contract: one shot, nothing left open

**Preflight gate** (print the list and stop if any is missing): (1) `uptime` load at most `T_load_max` and no other Chrome or Cargo job running (list the top five processes by CPU); (2) clean working tree on `docs/lab-recipes-workbook`; (3) `bun install` clean; (4) Chrome installed; (5) the commit that froze 8 950 px identified in `docs/proofs/plan-08.md` (the log names the commits); (6) a free disk of at least 5 GiB. Nothing here needs accounts, keys, hosts or a backup. If a line is missing, print it and stop; nothing is built on a guess.

No stub, TODO, skip, xfail, placeholder, "decide later" or deferred spike. Where a decision belongs to the owner (the page-height baseline), the run ends with the decision written as a numbered question in `docs/proofs/plan-11.md` and the test left red with a BLOCKED line (owner, unblock condition); it is not edited to pass. Thresholds are frozen once from the first real run and not edited. Done means: H1 to H5 hold on evidence (run ids and test names in `docs/proofs/plan-11.md`), `tsc` and the tests are green, or each remaining failure is a BLOCKED row. If it fails partway: stop at the failing task, leave tree and hosts clean (remove any worktree, `git worktree prune`), report the failing proof with its log. Out of scope: merge, push, prod runs, later recurring runs.

## Global Constraints

AGENTS.md hard rules; `src/core` pure; one source file one test file; honest wording ("model output, not a measurement"); CPU rule (check load first, `nice -n 10`, never overlap Cargo, 10 and 20 minute limits); worktrees only under `<repo>/.claude/worktrees/<name>` and removed after; no attribution lines in commits; no push.

## Review Focus

Attack first: that the bisect step script measures the same thing as the failing test (same viewport, same fixture); that Task 4 cannot hide a failed point behind the inline re-run; that no tolerance in Task 5 is looser than the measured value by more than rounding.

## Decisions (all settled)

- D1 The page-height decision is the owner's; the plan finds the cause and states the cost in px, then stops there.
- D2 Task 4 keeps the pool's re-run of a dead lane (plan 08 F6 behaviour) and amends F2 to say so; "unavailable" is for a failed model point.
- D3 Tolerance amendments only add the measured value to plan 10 text; plan 10's frozen thresholds are untouched.

## File Structure

| Source or doc | Test |
|---|---|
| `scripts/dev/closed-height.ts` (new, prints the closed height at 1280 px for a built report; used by the bisect step) | `tests/scripts/dev/closed-height.test.ts` |
| `src/web/anim/impactPanel.ts` (Task 4 only) | `tests/web/anim/impactPanel.test.ts` (existing, extended) |
| `docs/proofs/plan-11.md` (new) | n/a |
| `plans/01-digital/10-variable-impact-and-comparison.md` (text amendments) | `tests/web/impactState.test.ts`, `tests/core/anim/impactSelect.test.ts` (H5 tests) |

The layout guard (`tests/layout.guard.test.ts`) keeps the 1:1 mapping; `scripts/dev` files are added to its list if the guard asks.

## Tasks

### Task 1: find the commit that grew the closed page (H1, H2, G-A)

**Tests:** `tests/scripts/dev/closed-height.test.ts`. **Creates:** `scripts/dev/closed-height.ts`. **Modifies:** none. **Interfaces:** `closedHeightPx(htmlPath: string, width: number): Promise<number>`.

- [ ] Step 1: write the test: build the fixture report, call `closedHeightPx(path, 1280)`, expect a finite number above 1000 and the summary row 44 px; run it, expect FAIL (module missing).
- [ ] Step 2: implement `closedHeightPx` with Playwright (the same method as `tests/suites/compareBrowser.ts` closed-height check); run, expect PASS.
- [ ] Step 3: commit `test(dev): closed page height probe`.
- [ ] Step 4: create the worktree `.claude/worktrees/bisect`, link `node_modules`, run `git bisect start <bad> <good>` and `git bisect run` with a step that builds the report and exits 1 when the height is above 9 000, 125 when the build fails. Record the first bad commit and the delta; remove the worktree and prune.
- [ ] Step 5: if the cause is removable in this repo (extra row, unwrapped control), fix it test-first (the existing H12 test is the red test) and commit `fix(report): closed page back to the frozen height`; if the growth is deliberate content, write question Q1 for the owner (new baseline numbers) in `docs/proofs/plan-11.md` and add BLOCKED-22 with owner Evint.
- [ ] Step 6: run `report.compare.browser.test.ts` alone, expect PASS (or the BLOCKED row).

**Acceptance:** H1, H2, F-A1.

### Task 2: suites that timed out under load (H3, G-B)

**Tests:** existing `tests/refine.e2e.test.ts`. **Creates/Modifies:** none.

- [ ] Step 1: preflight load check; if above `T_load_max`, stop and print.
- [ ] Step 2: run `nice -n 10 bun test --timeout 1500000 tests/refine.e2e.test.ts` alone, record elapsed and exit.
- [ ] Step 3: if exit is 6 at load at most 5, write BLOCKED-23 (owner Evint: the limit or the budget table size) and do not edit the limit.

**Acceptance:** H3.

### Task 3: the whole gate once (H4, G-C)

**Tests:** all. **Creates/Modifies:** none.

- [ ] Step 1: `uptime` at most `T_load_max`; stop otherwise.
- [ ] Step 2: foreground `bun run check` once with `nice -n 10`; save the full output to the session scratchpad and name the path in the proof.
- [ ] Step 3: list every failing test by file and name in `docs/proofs/plan-11.md`; each gets either a fix commit (test-first) or a BLOCKED row. The ten unidentified failures of the earlier gate are named here.
- [ ] Step 4: Chrome files that fail in the full run are re-run one at a time (FR-3); only a failure that repeats alone counts.

**Acceptance:** H4.

### Task 4: a failed model point shows as "unavailable" on the page (FR-4, FR-5, G-D)

**Tests:** extend `tests/web/anim/impactPanel.test.ts`: `aFailedPointShowsUnavailableAndTheOthersStayF-D1`, `aKilledWorkerNeverLeavesTheViewComputingF-D3`, `impactEventsCarryKeysAndCountsOnly` (every `impact.*` log line parses and has no field named like a recipe value). **Modifies:** `src/web/anim/impactPanel.ts` (log `impact.compute.done` with `unavailable` already; add the per-variable `impact.failed` with the key when a variable's points fail). **Interfaces:** unchanged.

- [ ] Step 1: add the three tests; the F-D1 test mounts the panel on a context whose first variable range makes `liveSimulate` throw; run, expect FAIL where behaviour differs.
- [ ] Step 2: implement the smallest change; run the plan 08 panel tests unchanged (F-D2) and the impact tests, expect PASS.
- [ ] Step 3: commit `fix(anim): impact tab says unavailable for a failed model point`.

**Acceptance:** F-D1, F-D2, F-D3.

### Task 5: write the measured tolerances into plan 10 (H5, G-E)

**Tests:** `tests/web/impactState.test.ts` (`fanPathInvertsToTheVariablesOwnSweepH5` gains `injectedErrorFailsTheCheckF-E1`), `tests/core/anim/impactSelect.test.ts` (`gapAgreesWith...H8` gains `injectedLaneShiftFailsTheCheckF-E2`). **Modifies:** `plans/01-digital/10-variable-impact-and-comparison.md` rows H5, H8 and F2 (add "measured at 0.01 of the output unit", "measured at 1e-3 K (sampled lane)", and the pool re-run wording of D2).

- [ ] Step 1: add the two injected-error tests (a path rounded to 1 decimal; a lane shifted by 10 times `T_h8_k`); run, expect FAIL until the checks use the frozen tolerances.
- [ ] Step 2: tighten or confirm the checks so the injected errors are caught; run, expect PASS.
- [ ] Step 3: edit the plan 10 text; commit `docs: plan 10 tolerances as measured`.

**Acceptance:** H5, F-E1, F-E2.

### Task 6: proof log and status

- [ ] Step 1: write `docs/proofs/plan-11.md` with every H and F row, run ids or test names, the bisect result and the gate output path.
- [ ] Step 2: set this plan's status to ✅ DONE (with the files that landed) or 🚧 with the BLOCKED rows; update `plans/README.md`.
- [ ] Step 3: commit `docs: plan 11 proof log`.

**Acceptance:** all rows.

## Rollout and rollback

No flag: tests and one panel change. Rollback is `git revert` of the Task 4 commit; observable trigger: any `impact.failed` in a session that the Task 4 test did not predict. No hand-offs outside the repo; the page-height decision (Q1) is the owner's.

## Part 2: test specification

**`tests/scripts/dev/closed-height.test.ts`:** `closedHeightIsFiniteAndTheSummaryRowIs44` (helper `buildFixtureReport(): Promise<string>`; asserts `closedHeightPx(path, 1280) > 1000`, row 44).

**`tests/web/anim/impactPanel.test.ts` (additions):** `aFailedPointShowsUnavailableAndTheOthersStayF-D1` (helper `startPanel8WithBrokenRange(key)`; asserts one tornado row with `data-state="unavailable"`, eight `ready`, eight curves, one `impact.failed` line with that key), `aKilledWorkerNeverLeavesTheViewComputingF-D3`, `impactEventsCarryKeysAndCountsOnly`.

**`tests/web/impactState.test.ts` (addition):** `injectedErrorFailsTheCheckF-E1`. **`tests/core/anim/impactSelect.test.ts` (addition):** `injectedLaneShiftFailsTheCheckF-E2`.
