# Rain-Noise Damping Implementation Plan (Plan 11 of `plans/01-digital/`, Bun + TypeScript)

Part 1 is the plan; Part 2 is the test specification (stubs, at the end). Builds on plan 02 (physical models), plan 03 (`stackProps`, `Outcome`), plan 10 (Impact tab, outputs) and the lab pack (`docs/lab/`, `scripts/lab/build_lab_pack.py`).

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Status:** 📋 PLANNED, 2026-12-07. Nothing implemented. Waiting for the preflight answers below.

**Goal:** Say, with a labelled model proxy and a lab test that can disagree with it, how much a damping treatment lowers the sound of rain on the aluminium sheet, and what the coating stack alone already does.

**Architecture:** Rain on a thin sheet sets it ringing; the sheet radiates that ringing as noise. Adding a lossy (viscoelastic) layer raises the sheet's loss factor `eta`, so it rings less. The model computes the composite loss factor of sheet + coating layers (+ an optional underside damping layer) from a two-layer-beam relation and reports the change in radiated level relative to the bare sheet as `rain_noise_change_db` (negative = quieter), a PROXY. A pure module `src/core/models/acoustic.ts` does the maths; `stackProps` exposes the column; the Impact tab gets it as an eighth output; the lab pack gets a rain-noise protocol with four arms. No new tab, no new optimiser variable (D1, D2).

**Tech Stack:** as plan 10 (Bun >= 1.3.14, TypeScript strict, Biome, playwright with installed Chrome). Python only as the independent test oracle (`oracle/`). No new dependency. Versions re-verified in Task 1.

**Spec:** none; derived from this conversation ("some sound dampening or whatever so that it will have less noise when the rain comes").

## What the operator does
1. `bun run spandek ...` as today. The report's Impact tab has a new output **Rain noise change (PROXY, dB)**; the lab pack has `docs/lab/rain-noise.md` and a new workbook sheet (target: read both in 10 minutes).
2. In the lab (about two days, 3 replicates): make the four arms (D0 bare, D1 coating stack, D2 coating + underside damping coat, D3 coating + foil-faced butyl tape), tap-test each beam for `eta` (ASTM E756 style), then run the drip test and compare relative dB. Enter results in the workbook; the sheet says whether the model's ranking held.
3. Nothing in the report says "recommended", "best" or "proven" for a model output.

## Logging and debugging
Report is offline; only the build and the lab-pack script log. Production = info only.

| Event | Level | Emitter | Fields | Rate |
|---|---|---|---|---|
| `acoustic.config.loaded` | info | `src/node/...` config loader | n_constants | 1 per run |
| `acoustic.column.built` | info | table/report build | n_candidates | 1 per run |
| `acoustic.lab.built` | info | `scripts/lab/build_lab_pack.py` | n_arms | 1 per build |
| `acoustic.failed` | error | model callers | code (`config`, `range`) | on failure |

Redaction: ids and numbers only; never file contents or paths. Every failure is diagnosable at info: the code is the existing exit code (config 2, model range 4). A test per event (Part 2). Dev/staging: the same events at debug with the step name (`acoustic.eta.stack`, `acoustic.eta.damp`).

## Scope
In: composite loss factor of the aluminium sheet with the three coating layers and one optional underside **free-layer** damping coat; the proxy `rain_noise_change_db`; the Impact-tab output; a thickness sweep of the damping coat (table in `docs/lab/rain-noise.md`); lab arms D0-D3 with an Oberst-beam test and a drip test; sourcing of the damping materials.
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
| New column changes existing outputs or CSV bytes | `existingColumnsUnchanged` (H5) |
| Wording overclaims | `honestyScanAcoustic` (H6) |
| Underside black layer raises ceiling heat (emissivity) and is invisible to the model | listed in the report text and BLOCKED-24; `limitsStatedInView` (H6) |
| Mass added to the sheet ignored | `massSensitivityStated` (H4b) |

## Requirements (RFC 2119)
- **FR-1** `eta_c` MUST be the loss factor of a two-layer beam (sheet + one lumped free layer) for the topside coating, and of a three-layer beam when the underside damping layer is present, computed from layer thickness, Young's modulus and loss factor read from `configs/acoustic.yaml`.
- **FR-2** The topside free layer MUST be the sum of the present primer, midcoat and topcoat DFT, with the midcoat modulus and loss factor from `configs/acoustic.yaml` and the primer and topcoat folded in with the midcoat values (D3).
- **FR-3** `rain_noise_change_db = -10 * log10(eta_c / eta_bare)`, negative = quieter. Mass and stiffness change of the sheet are not in the formula and MUST be stated as such (D4); a sensitivity (mass-adjusted value) is reported beside it.
- **FR-4** Every constant (sheet thickness, `E`, `rho`, `eta` of sheet and layers, damping-layer range) MUST live in `configs/acoustic.yaml` with value, unit, status (`literature | vendor | scenario`) and source; nothing from a search snippet is `literature`.
- **FR-5** The column MUST be labelled "PROXY, parameter uncertainty only, model output not a measurement"; the words "recommended", "best", "proven" MUST NOT appear in its view.
- **FR-6** Outside range (thickness < 0, `eta` outside (0, 1), damping coat outside its configured range) MUST fail with the plan 01 error classes (config 2, model range 4) and name the key.
- **FR-7** All existing columns MUST stay byte-identical (H5); the new column is appended.
- **FR-8** The lab protocol MUST give the formula, the same numbers as the model, the tap-test and drip-test steps, the acceptance rule in measured terms (D6), and the sourcing notes; unsourced products stay "to be confirmed".
- **FR-9** The report and lab text MUST state: bare roof, underside layer and foil tape change the underside emissivity, which the thermal model does not see (BLOCKED-24).

## Acceptance: hypotheses and proofs
Thresholds (`T_*`) are named here and measured/frozen once, never edited afterwards (AGENTS rule 3). `T_eta_rel` and `T_range_db` are fixed now; `T_coat_db` is frozen from the first real run in Task 3.

| Name | Value | Status |
|---|---|---|
| `T_eta_rel` | 1e-6 relative | fixed now (numerical, same maths twice) |
| `T_plaus_lo_db`, `T_plaus_hi_db` | 3 and 15 dB | fixed now from the published range below |
| `T_coat_db` | measured, Task 3 | frozen at first run |
| `T_impact_ms` | plan 10 value (1000 ms) with eight outputs | unchanged; must still hold |

- **H1** The closed-form `eta_c` equals the oracle's direct complex flexural rigidity (`Im(EI*) / Re(EI*)` of the stacked beam) within `T_eta_rel` on 200 random valid stacks, two-layer and three-layer. Falsified: any stack beyond `T_eta_rel`. The oracle shares no code with the TS (Python, definition of `eta`, not the closed form).
- **H2** `eta_bare <= eta_c <= max(eta_layers)` and `eta_c` is non-decreasing in damping thickness over its range. Falsified: any violation.
- **H3** With no underside layer, the topside coating at the plan 08 shortlisted recipes changes `rain_noise_change_db` by less than `T_coat_db`. Expectation, not a claim: a 100-200 um acrylic film on a 0.5 mm sheet carries little of the bending strain, so the stack alone is not a noise fix. Falsified if it exceeds `T_coat_db`; then the report says so, and the plan's framing changes. Measured once and frozen.
- **H4** For the underside free layer at 0.5-3 mm with a bitumen/butyl-type `eta` from the config, the model change lies between `-T_plaus_hi_db` and `-T_plaus_lo_db`. Plausibility only, not calibration: published treatments gave about 4.6-6.3 dB (1 mm self-adhesive membrane, heavy rain, 40-60 % coverage) and 10-11 dB (sprayed compound, minimum treatment) per the vendor tests found 2026-12-07 ([Raincheck table](https://www.soundreduction.co.uk/products/acoustic-membranes/raincheck/), [Pyrotek case study](https://www.pyroteknc.com/case-studies/attenuation-of-rainfall-noise-on-metal-roofing)); vendor test methods differ. Falsified: outside the band. A miss is reported as a finding (the model overstates or understates), never fixed by changing a constant to fit.
- **H4b** The mass-adjusted sensitivity differs from the headline by less than 1 dB for 3 mm of damping coat at the configured density. Falsified otherwise; then FR-3 moves the mass term into the formula by a plan amendment.
- **H5** Every existing column of the run and table outputs is byte-identical before and after (characterization test written first).
- **H6** The honesty scan finds no forbidden word in the new view and the limits (emissivity, foil tape, no absolute dB) are present.
- **H7** The Impact table's eighth output satisfies the plan 10 properties (`swingEqualsSweepEndpoints`, `tableIndependentOfWorkerCount`, flat output has zero share) and `T_impact_ms` still holds.
- **H8** The lab workbook formula for `eta_c` equals the TS function within `T_eta_rel` for the three recipes at 0, 1, 3 mm of damping coat.
- **H9 (lab, run by the owner)** The measured ranking of the four arms by `eta` (D0 < D1 <= D2, D3) and by drip-test level agrees with the model's ranking for D0-D2. Falsified: D2 not above D0 by the tap test in all three replicates. Reported either way; it never edits a model constant.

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
  1. Sheet thickness: 0.5 mm is the repo assumption (`configs/materials.yaml`); confirm it or give 0.4 / 0.6 / 0.7 mm. The noise result scales strongly with it.
  2. Is an underside damping coat allowed in the product at all, or only a top-side coating? (If top-side only, Tasks 4-5 shrink to D0/D1 plus the stack result, and the report says the stack alone does little.)
  3. The Indonesian product for each damping class (damping/anti-drumming coat; foil-faced butyl tape) or permission to leave them "to be confirmed" in the protocol. No product is named in the plan without a datasheet.
  4. A drip rig: a burette or sprayer, a panel on foam, and a sound meter or phone with a calibrated app. A rain box is not needed (BLOCKED-23).
  5. Approval for the Impact tab to gain one output (no new tab, no toggle).
- No stub, TODO, skip, xfail or "decide later". A spike (Task 1) ends in a written answer and a working, tested function, or the run stops and reports.
- By-design limits (BLOCKED-22 foil tape in the model, BLOCKED-23 absolute dB and rain box, BLOCKED-24 underside emissivity) are written with reason and owner in `docs/BLOCKED.md`.
- Done means: H1-H8 hold on evidence recorded in a short `docs/proofs/plan-11.md` (run ids), `bun run check` green in the foreground, CI green on the PR. H9 is the lab's and is reported when the owner returns data.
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
5. The bare-sheet `eta` (about 0.001 for plain metal) is a scenario constant; the whole dB scale hangs on it.

## Decisions (all settled)
- **D1** No new tab; the output joins the Impact tab (owner asked to keep scope small, 2026-12-04).
- **D2** The damping coat thickness is a swept parameter and a lab arm, not an optimiser variable.
- **D3** The three coating layers are lumped into one free layer with the midcoat properties (the midcoat is 90 % or more of the thickness).
- **D4** The proxy is `eta`-limited (resonant response of a thin sheet under impact forcing); mass and stiffness are reported as a sensitivity, not folded in.
- **D5** Free-layer damping only in the model; constrained-layer tape is a datasheet lab arm.
- **D6** Lab acceptance is relative: arm vs D0 by tap-test `eta` (ASTM E756 style beam, 3 replicates) and drip-test level; no absolute dB(A).

## File Structure
| Source | Test |
|---|---|
| `configs/acoustic.yaml` (new) | covered by `tests/core/config.test.ts` additions |
| `src/core/models/acoustic.ts` (new) | `tests/core/models/acoustic.test.ts` |
| `src/core/config.ts` (modify: load + validate acoustic) | `tests/core/config.test.ts` |
| `src/core/pipeline/stackProps.ts` (modify: column) | `tests/core/pipeline/stackProps.test.ts` |
| `src/core/anim/impact.ts` (modify: eighth output) | `tests/core/anim/impact.test.ts` |
| `oracle/acoustic_oracle.py` (new) | `tests/oracle/acoustic.oracle.test.ts` (registered in the layout guard) |
| `scripts/lab/build_lab_pack.py` (modify) | `tests/lab/rainNoise.pack.test.ts` |
| `docs/lab/rain-noise.md`, `docs/spikes/plan-11.md`, `docs/proofs/plan-11.md` (generated or written) | text guards in `tests/report/honesty.test.ts` |

## Tasks

### Task 1: Spike, sources and `configs/acoustic.yaml`
**Tests:** `tests/core/config.test.ts` (schema accepts the file; a constant without `source` is refused, F4).
**Creates/Modifies:** `docs/spikes/plan-11.md`, `configs/acoustic.yaml`, `src/core/config.ts`.
**Interfaces:** `Acoustic = { sheet: Layer, coating: Layer, damp: Layer & { thickness_um: Range }, eta_bare: Const }`, `Layer = { thickness_mm?, e_gpa: Const, rho: Const, eta: Const }`; `Const = { value, unit, status, source }`.
- [ ] Write the failing schema tests (valid file loads; missing `source`, `eta` >= 1 and thickness 0 each refused with the right exit code).
- [ ] Run, expect FAIL.
- [ ] Answer in the spike, with citations: **Q1** the free-layer composite loss factor for a base beam plus one layer (Ross-Kerwin-Ungar or Oberst form, from Nashif/Jones/Henderson or ASTM E756, not from memory); **Q2** why rain noise is `eta`-limited and where that stops being true (Hopkins, *Sound Insulation*); **Q3** values with status and source for aluminium 3003 (`E`, `rho`, `eta_bare`), an acrylic midcoat, and a bitumen/butyl damping class; **Q4** the Indonesian availability of damping coat and foil-faced butyl tape (datasheets; none found by the 2026-12-07 search, so expect "to be confirmed"). Values seen only in snippets are `scenario`.
- [ ] Implement the file and loader; run, expect PASS.
- [ ] Commit: `docs(plan-11): spike answers and acoustic constants` then `feat(config): load acoustic constants`.
**Acceptance:** F1, F3, F4; FR-4.

### Task 2: Composite loss factor and the proxy
**Tests:** `tests/core/models/acoustic.test.ts`, `tests/oracle/acoustic.oracle.test.ts`.
**Creates:** `src/core/models/acoustic.ts`, `oracle/acoustic_oracle.py`.
**Interfaces:**
```ts
export type Beam = { h_m: number; e_pa: number; rho: number; eta: number }
export function compositeEta(sheet: Beam, top: Beam | null, under: Beam | null): number
export function rainNoiseChangeDb(etaBare: number, etaComposite: number): number // -10*log10(c/b)
export function massAdjustedDb(sheet: Beam, top: Beam | null, under: Beam | null): number
```
- [ ] Write the failing tests: `bareSheetZero`; `etaBoundedByLayerEta` and monotone in thickness (H2); `etaMatchesOracle` over 200 seeded random stacks, two- and three-layer (H1); F2 and F6 as named tests; one test that feeds the oracle a wrong `E_sheet` and expects the comparison to fail (F5).
- [ ] Run, expect FAIL.
- [ ] Implement the closed form from the Q1 answer and the Python oracle that builds the complex flexural rigidity of the stacked beam from the definition of `eta` (it must not import the TS formula).
- [ ] Run, expect PASS.
- [ ] Commit: `feat(model): composite loss factor and rain-noise proxy`.
**Acceptance:** H1, H2, F2, F5, F6.

### Task 3: Column, characterization, `T_coat_db`
**Tests:** `tests/core/pipeline/stackProps.test.ts`.
**Modifies:** `src/core/pipeline/stackProps.ts` (`Outcome.rain_noise_change_db`), `src/core/columns.ts`, `src/core/schema.ts`.
**Interfaces:** `Outcome` gains `rain_noise_change_db: number`; the topside lumped layer is the present layers' DFT sum with midcoat properties (D3); the damping thickness argument is `dampUm = 0` by default.
- [ ] Write `existingColumnsUnchanged` first (hash of the current columns for the shortlisted run); run it, expect PASS on the current code, so it is a real characterization.
- [ ] Write `coatingAloneChange` and the Given/When/Then rows; run, expect FAIL (column missing).
- [ ] Implement the column appended at the end; run, expect PASS.
- [ ] Take the first real run of the three recipes, write the measured value as `T_coat_db` into this plan and `docs/proofs/plan-11.md` once, never edit.
- [ ] Commit: `feat(pipeline): rain-noise change column` and `docs(plan-11): freeze T_coat_db`.
**Acceptance:** H3, H5, FR-7.

### Task 4: Impact output and view wording
**Tests:** `tests/core/anim/impact.test.ts`, `tests/report/honesty.test.ts`.
**Modifies:** `src/core/anim/impact.ts` (`IMPACT_OUTPUTS` gains `rain_noise_change_db`), `src/core/anim/impactWords.ts`, the Impact view, `docs/BLOCKED.md` (22, 23, 24).
- [ ] Write the failing tests: plan 10 properties for the new output (H7), `honestyScanAcoustic` and `limitsStatedInView` (H6); run, expect FAIL.
- [ ] Implement: the output label "Rain noise change (PROXY, dB; negative = quieter)", the three BLOCKED entries, the limits sentence (FR-9); run, expect PASS; run `T_impact_ms` check alone.
- [ ] Commit: `feat(report): rain-noise output in the Impact tab` and `docs: BLOCKED-22 to 24`.
**Acceptance:** H6, H7, FR-5, FR-9.

### Task 5: Damping sweep, plausibility, lab protocol
**Tests:** `tests/lab/rainNoise.pack.test.ts`.
**Modifies:** `scripts/lab/build_lab_pack.py`, `docs/lab/README.md`; **Creates:** `docs/lab/rain-noise.md`, a workbook sheet with live formulas.
**Interfaces:** the script reads `configs/acoustic.yaml` and writes arms D0-D3 per recipe plus a thickness table at 0, 0.5, 1, 2, 3 mm.
- [ ] Write the failing tests: workbook formula equals the TS function (H8), the plausibility band (H4), the mass sensitivity (H4b), and a guard that every product line says "to be confirmed" unless a datasheet is cited.
- [ ] Run, expect FAIL.
- [ ] Implement the generator; the protocol covers coupon form (Oberst strips 10 x 200 mm for `eta`, 30 x 30 cm panel on foam for the drip test), the drip height and flow, the three replicates, the analysis (`eta` from decay or half-power bandwidth) and the acceptance rule D6.
- [ ] Run, expect PASS; rebuild the pack; check the pack diff is only the new files.
- [ ] Commit: `docs(lab): rain-noise protocol and damping sweep`.
**Acceptance:** H4, H4b, H8, FR-8.

### Task 6: Proof log and gate
- [ ] Run `bun run check` once in the foreground; open the Impact tab in the real Chrome and read the new output.
- [ ] Write `docs/proofs/plan-11.md` (H1-H8 with run ids and F1-F6 results, one page).
- [ ] Commit: `docs(proofs): plan 11`; push only with the owner's go-ahead, then `gh pr checks` until green.
**Acceptance:** all H1-H8, F1-F6.

## Rollout and rollback
No flag needed: the column is appended and optional in views. Rollback trigger: `existingColumnsUnchanged` fails or `bun run check` red; revert the two feature commits. Hand-offs outside the repo: the owner buys the damping coat and tape (exact product classes in the protocol) and runs H9.

---

# Part 2: Test specification (stubs)

**`tests/core/models/acoustic.test.ts`**: helpers `beam(h_mm, e_gpa, rho, eta): Beam`, `randomStack(seed): { sheet, top, under }`.
- `bareSheetZero`: `rainNoiseChangeDb(x, x) === 0`.
- `etaBoundedByLayerEta`: `etaBare <= compositeEta(...) <= max(layer etas)` for 200 seeds.
- `etaMonotoneInDampThickness`: step 0..3 mm, never decreasing.
- `massSensitivityStated`: `|massAdjustedDb - rainNoiseChangeDb| < 1` at 3 mm (H4b).
- `plausibleAgainstPublished`: change in `[-15, -3]` dB at 0.5-3 mm (H4).
- Fault tests: `damp thickness refused` (exit 4), `eta above one refused` (exit 2), `zero sheet refused` (exit 2), `etaBare equal layer eta gives zero not NaN`.

**`tests/oracle/acoustic.oracle.test.ts`**: `etaMatchesOracle` (H1, `T_eta_rel` 1e-6, two and three layers); `oracleDisagreesWhenInputWrong` (F5).

**`tests/core/pipeline/stackProps.test.ts`**: `existingColumnsUnchanged` (hash), `coatingAloneChange` (H3, `T_coat_db`), `columnAppendedLast`.

**`tests/core/anim/impact.test.ts`**: `swingEqualsSweepEndpoints`, `tableIndependentOfWorkerCount`, `flatOutputHasZeroShareNotNaN` for `rain_noise_change_db`; `updateWithinLatency` (`T_impact_ms`).

**`tests/report/honesty.test.ts`**: `honestyScanAcoustic` (no "recommended", "best", "proven"), `limitsStatedInView` (emissivity, foil tape, no absolute dB, proxy label).

**`tests/lab/rainNoise.pack.test.ts`**: `workbookMatchesCore` (H8), `productsToBeConfirmed`, `packDiffOnlyNewFiles`.

**`tests/core/config.test.ts`** (additions): schema accepts `acoustic.yaml`; refuses missing `source` (F4), `eta >= 1` (F3), thickness 0 (F1).

**Log events**: one test per event in the table (`acoustic.config.loaded`, `.column.built`, `.lab.built`, `.failed`) asserting name, level and fields, and that no path or raw error text appears.
