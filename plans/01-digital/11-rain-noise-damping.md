# Rain-Noise Damping Implementation Plan (Plan 11 of `plans/01-digital/`, Bun + TypeScript)

Part 1 is the plan; Part 2 is the test specification (stubs, at the end). Builds on plan 02 (physical models), plan 03 (`stackProps`, `Outcome`), plan 10 (Impact tab, outputs) and the lab pack (`docs/lab/`, `scripts/lab/build_lab_pack.py`).

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Status:** ✅ DONE in code, 2026-12-07: merged and pushed to `main` (`aa183d6`), CI green (static and portable tier). Landed: `configs/acoustic.yaml`, `src/core/models/acoustic.ts`, `Outcome.rain_noise_change_db`, the eighth Impact output, oracle fixture `tests/fixtures/oracle/acoustic.json`, lab pack `docs/lab/rain-noise.md` and `rain-noise-workbook.xlsx`, `docs/proofs/plan-11.md`. H1 to H8 hold on evidence. **H9 (lab acceptance) is open until the bench test is run and its numbers entered in the workbook**: the model result above is a proxy and stays labelled as one until then. One uninterrupted local `bun run check` was not obtained (Chrome tests flaky on the reference Mac, each file passes alone).

**Goal:** Say, with a labelled model proxy and a lab test that can disagree with it, how much a damping treatment lowers the sound of rain on the aluminium sheet, and what the coating stack alone already does.

**Architecture:** Rain on a thin sheet sets it ringing; the sheet radiates that ringing as noise. Adding a lossy (viscoelastic) layer raises the sheet's loss factor `eta`, so it rings less. The model computes the composite loss factor of sheet + coating layers (+ an optional underside damping layer) from a two-layer-beam relation and reports the change in radiated level relative to the bare sheet as `rain_noise_change_db` (negative = quieter), a PROXY. A pure module `src/core/models/acoustic.ts` does the maths; `stackProps` exposes the column; the Impact tab gets it as an eighth output, **for the coating stack only** (no underside layer, D7); the effect of the underside damping coat is shown in the lab pack (a thickness table and four test arms), not in the live report. No new tab, no new optimiser variable, no new `results.csv` column (D1, D2, D8).

**Tech Stack:** as plan 10 (Bun >= 1.3.14, TypeScript strict, Biome, playwright with installed Chrome). Python only as the independent test oracle (`oracle/`). No new dependency. Versions re-verified in Task 1.

**Spec:** none; derived from this conversation ("some sound dampening or whatever so that it will have less noise when the rain comes").

## What the operator does
1. `bun run spandek ...` as today. The report's Impact tab has a new output **Rain noise change (PROXY, dB)**; the lab pack has `docs/lab/rain-noise.md` and a new workbook sheet (target: read both in 10 minutes).
2. In the lab (about two days of bench time, 3 replicates; a week with delivery of the products): make the four arms (D0 bare, D1 coating stack, D2 coating + underside damping coat, D3 coating + foil-faced butyl tape), tap-test each beam for `eta` (ASTM E756 style), then run the drip test and compare relative dB. Enter results in the workbook; the sheet says whether the model's ranking held.
3. Nothing in the report says "recommended", "best" or "proven" for a model output.

## Logging and debugging
Report is offline; only the build and the lab-pack script log. Production = info only.

| Event | Level | Emitter | Fields | Rate |
|---|---|---|---|---|
| `acoustic.config.loaded` | info | `src/node/config.ts` (loader) | n_constants | 1 per run |
| `acoustic.column.built` | info | `src/node/report/html.ts` (build; data attributes present) | n_candidates | 1 per run |
| `acoustic.lab.built` | info | `scripts/lab/build_lab_pack.py` | n_arms | 1 per build |
| `acoustic.failed` | error | model callers | code (`config`, `range`) | on failure |

Alert rules: any `acoustic.failed` in a build fails the build (non-zero exit); there is no runtime alert for the offline report. Runbook: `config` = a constant in `configs/acoustic.yaml` is missing, out of range or lacks a source, fix the key named in the message; `range` = an input to the model is out of its domain, a bug in the caller. Log lines are one JSON object, fields as in the table, under 512 bytes each. Redaction: ids and numbers only; never file contents or paths. Every failure is diagnosable at info: the code is the existing exit code (config 2, model range 4). A test per event (Part 2). Dev/staging: the same events at debug with the step name (`acoustic.eta.stack`, `acoustic.eta.damp`).

## Scope
In: composite loss factor of the aluminium sheet with the three coating layers and one optional underside **free-layer** damping coat; the proxy `rain_noise_change_db` on `Outcome` (not in `results.csv`); the Impact-tab output for the coating stack; a thickness sweep of the damping coat (static table in `docs/lab/rain-noise.md`, not in the live report); lab arms D0-D3 with an Oberst-beam test and a drip test; sourcing of the damping materials.
Out (stated, with reason): constrained-layer foil tape in the model (sixth-order sandwich equations, needs its own plan; BLOCKED-22, arm D3 is lab-only); underlay, insulation and air gap (a roof-assembly question, not a coating; the lab drip test can include one foam arm as a datasheet comparator only); sheet profile and stiffness (not a coating variable); absolute dB(A) or the ISO 10140-5 rain-box rating (needs a rain box, BLOCKED-23); any change to an existing model, constant or frozen threshold; wind-driven rain; ageing of the damping layer.

## Stack and versions
| Item | Choice | Version / status |
|---|---|---|
| Runtime, test runner | Bun | >= 1.3.14 (re-verified Task 1) |
| Language | TypeScript strict, Biome | as repo |
| Oracle | Python via `uv`, `oracle/` | complex-stiffness beam, no shared code with the TS closed form |
| Lab maths | `scripts/lab/build_lab_pack.py` | reads `configs/acoustic.yaml` |

**Gaps this plan closes:** the model has thermal, corrosion, wetting, delamination and cost outputs but nothing for rain noise, the usual complaint about bare aluminium roofing in tropical rain; and nothing says whether the coating the experiment already builds changes it.

## Alternatives considered
| Alternative | Why not |
|---|---|
| Add the damping thickness as a tenth optimiser variable | Changes plan 01 DOE, plan 05 gradients and every frozen table; the damping coat is a separate product on the underside. Kept as a swept parameter (D2) |
| Full wave model (plate + radiation efficiency + drop-impact spectrum) | Needs drop spectra and a rain box to validate; proxy relative to the bare sheet answers "does it help and by how many dB, roughly" |
| Constrained-layer (sandwich) maths now | Sixth-order, needs a verified reference; foil tape stays a lab arm (BLOCKED-22) |
| Only recommend an underlay | Not a coating; outside the experiment. One foam comparator in the lab test shows the size of the gap |

## Risks (each pinned by a test)
| Risk | Test |
|---|---|
| Closed form and a direct complex-stiffness beam disagree | `etaMatchesOracle` (H1) |
| Thick or stiff layer gives `eta` above the layer's own loss factor | `etaBoundedByLayerEta` (H2) |
| Coating stack is claimed to fix noise when it moves `eta` very little | `coatingAloneChange` (H3), reported either way |
| Proxy far from published treatment results | `plausibleAgainstPublished` (H4); a miss is a finding, never a retune |
| New field changes existing outputs or CSV bytes | `existingOutputsUnchanged` (H5) |
| Wording overclaims | `honestyScanAcoustic` (H6) |
| Underside black layer raises ceiling heat (emissivity) and is invisible to the model | listed in the report text and BLOCKED-24; `limitsStatedInView` (H6) |
| Mass added to the sheet ignored (a 3 mm coat can triple the sheet mass) | `massSensitivityReported` (H4b, reported, no pass/fail) |
| Coating constants depend on temperature and frequency; one value is used | stated in the view and the protocol; tap test at the roof-rain temperature (`limitsStatedInView`, H6) |
| Bundle or context grows past the frozen budgets | `T_js_kib_impact` and `T_size_mib` still pass (H7) |
| Sheet thickness stated twice (`materials.yaml` heat capacity and `acoustic.yaml`) | `sheetThicknessConsistent` (Task 1) |

## Requirements (RFC 2119)
- **FR-1** `eta_c` MUST be the loss factor of a two-layer beam (sheet + one lumped free layer) for the topside coating, and of a three-layer beam when the underside damping layer is present, computed from layer thickness, Young's modulus and loss factor read from `configs/acoustic.yaml`.
- **FR-2** The topside free layer MUST be the sum of the present primer, midcoat and topcoat DFT, with the midcoat modulus and loss factor from `configs/acoustic.yaml` and the primer and topcoat folded in with the midcoat values (D3). The sheet thickness MUST be 0.5 mm and a test MUST check it equals the thickness behind `c_substrate_j_m2k` in `configs/materials.yaml`.
- **FR-3** `rain_noise_change_db = -10 * log10(eta_c / eta_bare)`, negative = quieter, unless Task 1 answer Q2 gives a sourced formula that includes mass, in which case the plan is amended before Task 2. Mass and stiffness change are not in the headline and MUST be stated as such (D4); the mass-adjusted value is reported beside it.
- **FR-4** Every constant (sheet thickness, `E`, `rho`, `eta` of sheet and layers, damping-layer range) MUST live in `configs/acoustic.yaml` with value, unit, status (`literature | vendor | scenario`) and source; nothing from a search snippet is `literature`.
- **FR-5** The column MUST be labelled "PROXY, scenario constants, no interval, model output not a measurement" (no interval is computed, so "parameter uncertainty" is not claimed); the words "recommended", "best", "proven" MUST NOT appear in its view.
- **FR-6** A bad constant in `configs/acoustic.yaml` (thickness <= 0, `eta` outside (0, 1), missing source) MUST fail as `ConfigError`, exit 2; a bad runtime input to the model (negative thickness, damping coat outside its configured range) MUST fail as `PhysicsRangeError`, exit 4; both name the key.
- **FR-7** `results.csv`, the tables and the manifest MUST stay byte-identical (H5).
- **FR-8** The lab protocol MUST give the formula, the same numbers as the model, the tap-test and drip-test steps, the acceptance rule in measured terms (D6), and the sourcing notes; unsourced products stay "to be confirmed".
- **FR-9** The report and lab text MUST state: an underside layer or foil tape changes the underside emissivity, which the thermal model does not see (BLOCKED-24); coating constants vary with temperature and frequency and one value is used; the Impact output covers the coating stack only.
- **FR-10** No new column in `results.csv`, `RESULT_COLUMNS`, `schema.ts` or the run manifest (D8).

## Acceptance: hypotheses and proofs
Thresholds (`T_*`) are named here and fixed before any result is seen, never edited afterwards (AGENTS rule 3). `T_eta_rel` is set by the Task 1 answer to Q1 (1e-6 if the closed form is exact for a complex modulus; otherwise the documented bound of its small-`eta` approximation, written into this table before Task 2 starts).

| Name | Value | Status |
|---|---|---|
| `T_eta_rel` | 1e-6 relative, or the Q1 bound | fixed at the end of Task 1 |
| `T_plaus_lo_db`, `T_plaus_hi_db` | 3 and 15 dB at 1 mm | fixed now from the published points below |
| `T_coat_db` | 3 dB | fixed now; chosen as the size of the smallest published treatment effect that a listener notices, not from a run |
| `T_tap_ratio` | 2 (tap-test `eta` of D2 over D0) | fixed now |
| `T_drip_db` | 3 dB (D2 quieter than D0 in the drip test) | fixed now |
| `T_impact_ms` | plan 10 value (1000 ms) with eight outputs | unchanged; must still hold |

- **H1** The closed-form `eta_c` equals the oracle's direct complex flexural rigidity (`Im(EI*) / Re(EI*)` of the stacked beam, layers with complex modulus `E(1 + i eta)`) within `T_eta_rel` on 200 random valid stacks, two-layer and three-layer. Falsified: any stack beyond `T_eta_rel`. The oracle shares no code with the TS (Python, definition of `eta`, not the closed form). If the closed form of Q1 is an approximation, the oracle MUST NOT copy it; the gap is reported and becomes `T_eta_rel`.
- **H2** `eta_bare <= eta_c <= max(eta_layers)` for every stack in the config ranges, and `eta_c` is non-decreasing in damping thickness over its range if Q1 shows the source formula is monotone (otherwise the test records where it turns and the lab range stops there). Falsified: any violation.
- **H3** With no underside layer, the topside coating of each of the three shortlisted recipes (SP-075, SP-031, SP-046) changes `rain_noise_change_db` by less than `T_coat_db` (3 dB). This is an open question, not a known result: a 100-300 um polymer film can matter more than expected if its loss factor is high near the rain temperature. Falsified if any recipe reaches `T_coat_db`; then the report says the coating itself damps, the underside coat becomes a second step and the framing of this plan changes. Fixed now, reported either way.
- **H4** For the underside free layer at 1 mm with a bitumen/butyl-type `eta` from the config, the model change lies between `-T_plaus_hi_db` and `-T_plaus_lo_db`; the 0.5, 2 and 3 mm values are reported in the lab table without a band (only single published points exist). Plausibility only, not calibration: published treatments gave about 4.6-6.3 dB (1 mm self-adhesive membrane, heavy rain, 40-60 % coverage) and 10-11 dB (sprayed compound, minimum treatment) per the vendor tests found 2026-12-07 ([Raincheck table](https://www.soundreduction.co.uk/products/acoustic-membranes/raincheck/), [Pyrotek case study](https://www.pyroteknc.com/case-studies/attenuation-of-rainfall-noise-on-metal-roofing)); vendor test methods differ. Falsified: outside the band. A miss is reported as a finding (the model overstates or understates), never fixed by changing a constant to fit.
- **H4b** The mass-adjusted value and the headline are both printed for 1 and 3 mm of damping coat (a 3 mm coat of density about 1,200-1,500 kg/m2 roughly triples the 0.5 mm sheet mass of about 1.4 kg/m2). No pass/fail: it exists so the reader sees how large the mass term is; if Q2 supplies a sourced mass-inclusive formula, FR-3 is amended before Task 2.
- **H5** `results.csv`, the tables and the run manifest of the shortlisted run are byte-identical before and after (characterization test written first); the new field exists only on `Outcome`, the live path and the Impact view (D8).
- **H6** The honesty scan finds no forbidden word in the new view and the limits (emissivity, foil tape, no absolute dB) are present.
- **H7** The Impact table's eighth output satisfies the plan 10 properties (`swingEqualsSweepEndpoints`, `tableIndependentOfWorkerCount`, flat output has zero share), and `T_impact_ms`, `T_js_kib_impact` (35) and `T_size_mib` (8) still hold. Falsified: any of them exceeded; then the output is dropped from the live view and stays in the lab pack.
- **H8** The lab workbook's `eta_c` cell, recalculated by LibreOffice headless (preflight 6), equals the TS function within `T_eta_rel` for the three recipes at 0, 1, 3 mm of damping coat. Falsified: any cell beyond it.
- **H9 (lab, run by the owner)** In each of three replicates, D2's tap-test `eta` is at least `T_tap_ratio` times D0's and D2's drip-test level is at least `T_drip_db` below D0's, with replicate scatter (standard deviation) under half the difference. Falsified: any replicate fails either rule. D1 against D0 is reported with its scatter and no pass/fail. Reported either way; it never edits a model constant.

**Fault-injection matrix** (edit exactly one input, expect the named exit):

| ID | Edit | Expect |
|---|---|---|
| F1 | `acoustic.yaml` sheet thickness = 0 | `ConfigError`, key named, exit 2 |
| F2 | damping-coat thickness = -1 mm | `PhysicsRangeError`, phase `model`, exit 4 |
| F3 | layer `eta` = 1.5 | `ConfigError` exit 2 |
| F4 | a constant without `source` | schema error, exit 2 |
| F5 | oracle input with `E_sheet` swapped to the layer's value | H1 test fails (proves the test can fail) |
| F6 | `eta_bare` set to the layer's `eta` | `rain_noise_change_db` = 0 and H2 equality holds; the report prints "no change" not NaN |

Given/When/Then rows (requirement -> test id):

| Given | When | Then | Req | Test |
|---|---|---|---|---|
| bare sheet, no layers | `rainNoise` | change = 0 dB | FR-3 | `bareSheetZero` |
| shortlisted SP-075 | computed with no damping coat | change within `T_coat_db` of 0 | FR-1, FR-2 | `coatingAloneChange` |
| SP-075 + 1 mm damping coat | computed | change in the H4 band, negative | FR-3 | `plausibleAgainstPublished` |
| damping thickness -1 | computed | exit 4 naming the key | FR-6 | `damp thickness refused` |
| report build | scan view text | no forbidden words, limits present | FR-5, FR-9 | `honestyScanAcoustic` |

## Execution contract: one shot, nothing left open
- **Preflight gate** (print the list and stop if any is missing; nothing is built on a guess):
  1. ~~Sheet thickness~~ answered: 0.5 mm.
  2. Is an underside damping coat allowed in the product at all, or only a top-side coating? (If top-side only, Task 5 shrinks to D0/D1 plus the stack result, and the report says the stack alone does little.)
  3. The Indonesian product for each damping class (damping/anti-drumming coat; foil-faced butyl tape) or permission to leave them "to be confirmed" in the protocol. No product is named in the plan without a datasheet.
  4. A drip rig: a burette or sprayer, a panel on foam, and a sound meter or phone with a calibrated app. A rain box is not needed (BLOCKED-23).
  5. Approval for the Impact tab to gain one output (no new tab, no toggle); it covers the coating stack only.
  6. For H8: LibreOffice (`soffice --headless`) and `uv` with `openpyxl` on the machine; if absent, print and stop.
  7. Sheet thickness 0.5 mm: **confirmed 2026-12-07.**
- No stub, TODO, skip, xfail or "decide later". A spike (Task 1) ends in a written answer and a working, tested function, or the run stops and reports.
- By-design limits (BLOCKED-22 foil tape in the model, BLOCKED-23 absolute dB and rain box, BLOCKED-24 underside emissivity) are written with reason and owner in `docs/BLOCKED.md`.
- Done means: H1-H8 hold on evidence recorded in a short `docs/proofs/plan-11.md` (run ids), `bun run check` green in the foreground, CI green on the PR (`gh pr checks`, fixed until green). H9 is the lab's and is reported when the owner returns data.
- If it fails partway: stop at the failing task, leave the tree clean, report the failing proof with its output.
- Out of scope for the run: merge (needs go-ahead), push, the lab runs themselves.

## Global Constraints
- Test-first; no mocks (real CLI, real Chrome, real oracle); tests mirror sources 1:1 and are registered in `tests/layout.guard.test.ts`.
- `src/core` stays pure; I/O in `src/node`. Constants live in `configs/*.yaml` with source. New third-party material goes in `NOTICE`.
- Honest wording (AGENTS rule 4), no invented physics (rule 5): no mode shapes, no drop spectrum drawn.
- Conventional commits, branch `docs/plan-11-rain-noise` for the plan, `feat/rain-noise` for the code, worktrees only under `.claude/worktrees/`.
- CPU: check `uptime`; `bun run check` once, foreground, at the end of a task.

## Review Focus
1. Does `rain_noise_change_db` use the same sign everywhere (negative = quieter) in the column, the chart and the lab sheet?
2. Is the free-layer formula the one in the source (Task 1 answer Q1), not a remembered form? The H1 oracle is the guard.
3. A black underside coat raises emissivity and ceiling heat; the thermal outputs are silent on it.
4. The proxy leaves out mass, stiffness and radiation efficiency; H4b bounds the mass part only.
5. The bare-sheet `eta` (about 0.001 for plain metal) is a scenario constant; an installed roof also loses energy at fixings and edges, so a bare `eta` this low overstates any benefit.
6. Coating modulus and loss factor change strongly with temperature and frequency; one value at rain temperature is used.
7. The live report shows the coating stack only; the underside coat appears only in the lab table. A reader could mistake the Impact value for the whole treatment.

## Decisions (all settled)
- **D1** No new tab; the output joins the Impact tab (owner asked to keep scope small, 2026-12-04).
- **D2** The damping coat thickness is a swept parameter and a lab arm, not an optimiser variable.
- **D3** The three coating layers are lumped into one free layer with the midcoat properties (the midcoat is at least 76 % of the thickness at the DFT bounds; the sol-gel primer and topcoat are folded in, an approximation stated in the view).
- **D4** The proxy is `eta`-limited (resonant response of a thin sheet under impact forcing); mass and stiffness are reported as a sensitivity, not folded in.
- **D5** Free-layer damping only in the model; constrained-layer tape is a datasheet lab arm.
- **D7** The Impact output is the coating stack only; the damping coat thickness is not a live input (owner asked to keep scope small).
- **D8** The new quantity lives on `Outcome` and the live path only; `RESULT_COLUMNS`, `results.csv`, schema, tables and manifest are untouched.
- **D6** Lab acceptance is relative: arm vs D0 by tap-test `eta` (ASTM E756 style beam, 3 replicates) and drip-test level; no absolute dB(A).

## File Structure
| Source | Test |
|---|---|
| `configs/acoustic.yaml` (new) | `tests/core/config.test.ts` (schema), `tests/node/config.test.ts` (loader) |
| `src/core/models/acoustic.ts` (new) | `tests/core/models/acoustic.test.ts` |
| `src/core/config.ts` (add `parseAcoustic`), `src/node/config.ts` (load), `src/node/context.ts` and `src/core/pipeline/context.ts` (carry the constants) | the two config tests above, `tests/core/pipeline/context.test.ts` |
| `src/core/pipeline/stackProps.ts` (`Outcome.rain_noise_change_db`, `evaluateC1`, `unmodelledColumns`), `src/core/pipeline/live.ts`, `src/core/anim/sweep.ts` (`plain`), `src/node/cli.ts` (the compile errors from `tsc` list every site) | `tests/core/pipeline/stackProps.test.ts`, `live.test.ts`, `sweep.test.ts` |
| `src/core/anim/impact.ts`, `impactWords.ts` (`OUTPUT_WORDS`) | `tests/core/anim/impact.test.ts` |
| `oracle/generate.py` (add the acoustic stacks) and `tests/fixtures/oracle/acoustic.json` with `SHA256SUMS` | `tests/oracle.fixtures.test.ts` (freshness) and `tests/core/models/acoustic.test.ts` (reads the fixture) |
| `scripts/lab/build_lab_pack.py`, `docs/lab/rain-noise.md` | `tests/lab.rainNoise.test.ts`: not a mirror of a `src/` file, so its basename is added to `NON_MIRROR` in `tests/layout.guard.test.ts` (same for the honesty test, which already is there) |
| `docs/spikes/plan-11.md`, `docs/proofs/plan-11.md`, `docs/BLOCKED.md` | honesty scan in the existing `tests/honesty.test.ts`, using `OVERCLAIM_PATTERN` from `src/core/report/outline.ts` |

The oracle is a frozen fixture made by Python (repo convention, `oracle/README.md`); it does not run Python inside the test.

## Tasks

### Task 1: Spike, sources and `configs/acoustic.yaml`
**Tests:** `tests/core/config.test.ts` (schema accepts the file; a constant without `source` is refused, F4), `tests/node/config.test.ts` (loader, event `acoustic.config.loaded`), `sheetThicknessConsistent` (the 0.5 mm in `acoustic.yaml` equals the thickness behind `c_substrate_j_m2k` in `materials.yaml`).
**Creates/Modifies:** `docs/spikes/plan-11.md`, `configs/acoustic.yaml`, `src/core/config.ts` (`parseAcoustic`), `src/node/config.ts`, `src/node/context.ts`, `src/core/pipeline/context.ts`.
**Interfaces:** `Acoustic = { sheet: Layer, coating: Layer, damp: Layer & { thickness_um: Range }, eta_bare: Const }`, `Layer = { thickness_mm?, e_gpa: Const, rho: Const, eta: Const }`; `Const = { value, unit, status, source }`.
- [ ] Write the failing schema tests (valid file loads; missing `source`, `eta` >= 1 and thickness 0 each refused with the right exit code).
- [ ] Run, expect FAIL.
- [ ] Answer in the spike, with citations: **Q1** the free-layer composite loss factor for a base beam plus one layer (Ross-Kerwin-Ungar or Oberst form, from Nashif/Jones/Henderson or ASTM E756, not from memory), whether it is exact for a complex modulus or a small-`eta` approximation, whether it is monotone in layer thickness, and the three-layer extension (the plan's H1 tolerance `T_eta_rel` is written from this answer); **Q2** why rain noise is `eta`-limited, where that stops being true (fixings, edges, radiation) and whether a sourced mass-inclusive formula exists (Hopkins, *Sound Insulation*); **Q3** values with status and source for aluminium 3003 (`E`, `rho`, `eta_bare`), an acrylic midcoat, and a bitumen/butyl damping class; **Q4** the Indonesian availability of damping coat and foil-faced butyl tape (datasheets; none found by the 2026-12-07 search, so expect "to be confirmed"). `eta` and `E` of the coating at the rain temperature (about 25-30 C) and frequency range of rain noise (about 200 Hz to 5 kHz) are asked for explicitly. Values seen only in snippets are `scenario`.
- [ ] Implement the file, `parseAcoustic`, the loader and the context carrier, with `acoustic.config.loaded` at info; run, expect PASS.
- [ ] Commit: `docs(plan-11): spike answers and acoustic constants` then `feat(config): load acoustic constants`.
**Acceptance:** F1, F3, F4; FR-4; fixes `T_eta_rel`.

### Task 2: Composite loss factor and the proxy
**Tests:** `tests/core/models/acoustic.test.ts`, `tests/oracle.fixtures.test.ts`.
**Creates:** `src/core/models/acoustic.ts`, `tests/fixtures/oracle/acoustic.json`; **Modifies:** `oracle/generate.py`.
**Interfaces:**
```ts
export type Beam = { h_m: number; e_pa: number; rho: number; eta: number }
export function compositeEta(sheet: Beam, top: Beam | null, under: Beam | null): number
export function rainNoiseChangeDb(etaBare: number, etaComposite: number): number // -10*log10(c/b)
export function massAdjustedDb(sheet: Beam, top: Beam | null, under: Beam | null): number
```
- [ ] Write the failing tests: `bareSheetZero`; `etaBoundedByLayerEta` and monotone in thickness (H2); `etaMatchesOracle` over 200 seeded random stacks, two- and three-layer (H1); F2 and F6 as named tests; one test that feeds the oracle a wrong `E_sheet` and expects the comparison to fail (F5).
- [ ] Run, expect FAIL.
- [ ] Implement the closed form from the Q1 answer. Extend `oracle/generate.py` with a section that builds the complex flexural rigidity of the stacked beam from the definition of `eta` (no TS formula, no copy of the closed form), regenerate `tests/fixtures/oracle/acoustic.json` and `SHA256SUMS`.
- [ ] Mutation check: commit, copy the file to the scratchpad, flip one sign in `compositeEta`, confirm `etaMatchesOracle` fails, restore from the copy (never `git checkout` after a mutation).
- [ ] Run, expect PASS.
- [ ] Commit: `feat(model): composite loss factor and rain-noise proxy` and `test(oracle): acoustic fixture`.
**Acceptance:** H1, H2, F2, F5, F6.

### Task 3: `Outcome` field and characterization
**Tests:** `tests/core/pipeline/stackProps.test.ts`, `tests/core/pipeline/live.test.ts`, `tests/core/anim/sweep.test.ts`.
**Modifies:** `src/core/pipeline/stackProps.ts` (`Outcome.rain_noise_change_db`, `evaluate`, `evaluateC1`, `unmodelledColumns`), `src/core/pipeline/live.ts`, `src/core/anim/sweep.ts` (`plain`), `src/node/cli.ts`. `RESULT_COLUMNS`, `schema.ts`, `tables.ts` and the manifest are NOT touched (D8); `tsc` lists every compile site.
**Interfaces:** `Outcome` gains `rain_noise_change_db: number`; the topside lumped layer is the present layers' DFT sum with midcoat properties (D3); no underside layer in `evaluate` (D7). C0 (bare) gives 0; C1 gives "datasheet, not modelled" through `unmodelledColumns`.
- [ ] Write `existingOutputsUnchanged` first: SHA-256 of `results.csv`, the tables and the manifest of the shortlisted run; run it, expect PASS on the current code, so it is a real characterization.
- [ ] Write `coatingAloneChange` (H3, `T_coat_db` 3 dB, for SP-075, SP-031, SP-046), `bareSheetZero` through `evaluate`, and the Given/When/Then rows; run, expect FAIL.
- [ ] Implement; run, expect PASS (or H3 falsified: record it in `docs/proofs/plan-11.md` and report, do not change `T_coat_db`).
- [ ] Commit: `feat(pipeline): rain-noise change on Outcome`.
**Acceptance:** H3, H5, FR-10.

### Task 4: Impact output and view wording
**Tests:** `tests/core/anim/impact.test.ts`, `tests/honesty.test.ts` (existing; uses `OVERCLAIM_PATTERN`), the size and latency checks of plan 10.
**Modifies:** `src/core/anim/impact.ts` (`IMPACT_OUTPUTS` gains `rain_noise_change_db`), `src/core/anim/impactWords.ts` (`OUTPUT_WORDS`), the Impact view, `src/node/report/html.ts` (`acoustic.column.built`), `docs/BLOCKED.md` (22, 23, 24).
- [ ] Write the failing tests: plan 10 properties for the new output (H7), `honestyScanAcoustic` and `limitsStatedInView` (H6); run, expect FAIL.
- [ ] Implement: the output label "Rain noise change (PROXY, dB; negative = quieter)", the three BLOCKED entries, the limits sentence (FR-9: coating stack only, temperature and frequency, emissivity, no absolute dB); run, expect PASS; run the `T_impact_ms`, `T_js_kib_impact` and `T_size_mib` checks alone.
- [ ] Commit: `feat(report): rain-noise output in the Impact tab` and `docs: BLOCKED-22 to 24`.
**Acceptance:** H6, H7, FR-5, FR-9; the events `acoustic.column.built` and `acoustic.failed`.

### Task 5: Damping sweep, plausibility, lab protocol
**Tests:** `tests/lab.rainNoise.test.ts` (basename added to `NON_MIRROR` in `tests/layout.guard.test.ts`).
**Modifies:** `scripts/lab/build_lab_pack.py`, `docs/lab/README.md`; **Creates:** `docs/lab/rain-noise.md`, a workbook sheet with live formulas.
**Interfaces:** the script reads `configs/acoustic.yaml` and writes arms D0-D3 per recipe plus a thickness table at 0, 0.5, 1, 2, 3 mm.
- [ ] Write the failing tests: workbook cell, recalculated by `soffice --headless`, equals the TS function (H8); the plausibility band at 1 mm (H4); mass-adjusted and headline values printed at 1 and 3 mm (H4b); a guard that every product line says "to be confirmed" unless a datasheet is cited; event `acoustic.lab.built`.
- [ ] Run, expect FAIL.
- [ ] Implement the generator; the protocol covers coupon form (Oberst strips 10 x 200 mm for `eta`, 30 x 30 cm panel on foam for the drip test), the drip height and flow, the three replicates, the analysis (`eta` from decay or half-power bandwidth), the temperature at which the tap test runs (rain temperature, about 25-30 C), and the H9 acceptance numbers (`T_tap_ratio`, `T_drip_db`, scatter under half the difference).
- [ ] Run, expect PASS; rebuild the pack; check the pack diff is only the new files.
- [ ] Commit: `docs(lab): rain-noise protocol and damping sweep`.
**Acceptance:** H4, H4b, H8, FR-8, FR-9.

### Task 6: Proof log and gate
**Tests:** none new; this task runs the gate. **Creates:** `docs/proofs/plan-11.md`. **Interfaces:** none.
- [ ] Run `bun run check` once in the foreground (`uptime` first); open the Impact tab in the real Chrome (`bun run qa <report.html>`) and read the new output and its limits sentence.
- [ ] Write `docs/proofs/plan-11.md` (H1-H8 with run ids and F1-F6 results, one page; H3 stated whichever way it fell).
- [ ] Commit: `docs(proofs): plan 11`; push only with the owner's go-ahead, then `gh pr checks` until green, fixing causes as they appear.
**Acceptance:** all H1-H8, F1-F6.

## Rollout and rollback
No flag: `results.csv`, schema and manifest are untouched (D8), so the change is additive on `Outcome`, the Impact view and the lab pack. Rollback trigger: `existingOutputsUnchanged` fails, a size or latency threshold is exceeded, or `bun run check` is red; revert the commits of Tasks 3 and 4 (the model, config and lab pack are inert without them). Hand-offs outside the repo: the owner buys the damping coat and tape (exact product classes in the protocol) and runs H9.

## Test inventory
T1 `sheetThicknessConsistent`, schema tests, loader test; T2 `bareSheetZero`, `etaBoundedByLayerEta`, `etaMonotoneInDampThickness` (if Q1 says monotone), `etaMatchesOracle`, `oracleDisagreesWhenInputWrong`, fault tests; T3 `existingOutputsUnchanged`, `coatingAloneChange`; T4 plan 10 properties, `honestyScanAcoustic`, `limitsStatedInView`, size and latency; T5 `workbookMatchesCore`, `plausibleAgainstPublished`, `massReported`, `productsToBeConfirmed`; one test per log event. Mutation check in Task 2; the oracle is the differential test.

---

# Part 2: Test specification (stubs)

**`tests/core/models/acoustic.test.ts`**: helpers `beam(h_mm, e_gpa, rho, eta): Beam`, `randomStack(seed): { sheet, top, under }`, `oracleFixture(): Stack[]` (reads `tests/fixtures/oracle/acoustic.json`).
- `bareSheetZero`: `rainNoiseChangeDb(x, x) === 0`.
- `etaBoundedByLayerEta`: `etaBare <= compositeEta(...) <= max(layer etas)` for 200 seeds (H2).
- `etaMonotoneInDampThickness`: step 0..3 mm, never decreasing, or records the turning point from Q1.
- `etaMatchesOracle`: every fixture stack within `T_eta_rel`, two and three layers (H1); `oracleDisagreesWhenInputWrong` (F5: a fixture entry with the wrong sheet modulus must fail the comparison).
- `massReported`: both values finite at 1 and 3 mm (H4b, no threshold).
- Fault tests: `damp thickness refused` (exit 4), `eta above one refused` (exit 2), `zero sheet refused` (exit 2), `etaBare equal layer eta gives zero not NaN` (F6).

**`tests/oracle.fixtures.test.ts`** (existing): the acoustic fixture is fresh against `SHA256SUMS`.

**`tests/core/pipeline/stackProps.test.ts`**: `existingOutputsUnchanged` (hash of `results.csv`, tables, manifest), `coatingAloneChange` (H3, 3 dB, three recipes), `c1NotModelled`, `c0IsZero`.

**`tests/core/anim/impact.test.ts`**: `swingEqualsSweepEndpoints`, `tableIndependentOfWorkerCount`, `flatOutputHasZeroShareNotNaN` for `rain_noise_change_db`; `updateWithinLatency` (`T_impact_ms`); size checks `T_js_kib_impact`, `T_size_mib`.

**`tests/honesty.test.ts`** (existing): `honestyScanAcoustic` (`OVERCLAIM_PATTERN` over the new view text), `limitsStatedInView` (coating stack only, temperature and frequency, emissivity, foil tape, no absolute dB, proxy label, "no interval").

**`tests/lab.rainNoise.test.ts`**: `workbookMatchesCore` (H8, via `soffice --headless`), `plausibleAgainstPublished` (H4, 1 mm in `[-15, -3]` dB), `productsToBeConfirmed`, `packDiffOnlyNewFiles`.

**`tests/core/config.test.ts`** and **`tests/node/config.test.ts`** (additions): schema accepts `acoustic.yaml`; refuses missing `source` (F4), `eta >= 1` (F3), thickness 0 (F1); `sheetThicknessConsistent`.

**Log events**: one test per event in the table (`acoustic.config.loaded`, `.column.built`, `.lab.built`, `.failed`) asserting name, level and fields, and that no path or raw error text appears.
