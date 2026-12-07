# Plan 11 proof log (rain-noise damping)

Date 2026-12-07, branch `feat/rain-noise`. Everything is a model output, not a measurement. Thresholds were fixed in the plan before any run and none was edited.

| Id | Result | Evidence |
|---|---|---|
| H1 | holds | `etaMatchesOracle`: 200 stacks, worst relative error 5.7e-8 against `T_eta_rel` 1e-6 (oracle = lamina integration, `oracle/generate.py`); mutation (sign flip in the closed form) made it fail, restored from a copy |
| H2 | holds | `etaBoundedByLayerEta` (200 stacks), `etaMonotoneInDampThickness` (0 to 3000 um in 50 um steps) |
| H3 | holds | coating stack alone: SP-075 -0.915 dB, SP-031 -0.791 dB, SP-046 -0.373 dB, all under `T_coat_db` 3 dB (`coatingAloneChange`) |
| H4 | holds | 1 mm underside damping coat on SP-031: -12.68 dB, inside 3 to 15 dB (`plausibleAgainstPublished`); the coat constants were fixed by a geometric-mean rule before any run |
| H4b | printed | headline and mass-adjusted values at 1 and 3 mm in `docs/lab/rain-noise.md`, no pass/fail by design |
| H5 | holds | `existingOutputsUnchanged` (24 evaluations plus C1, existing fields, SHA-256 pinned before the change) and `rainNoiseStaysOffTheCsvPath` (no column list, schema, writer or manifest names the field; mutation fails it) |
| H6 | unit level holds; page level PENDING | `honestyScanAcoustic` string checks, `limitsStatedInView`; the built-page half needs the CLI, which refuses to start at the current machine load |
| H7 | holds for the model and the budgets | plan 10 properties looped over the eighth output on the real model (`swingEqualsSweepEndpoints`, `elasticityMatchesPlan5Gradient`, worker-count independence); `T_js_kib_impact` delta 32.0 KiB < 35; `T_impact_ms` median 346 ms < 1000 in Chrome |
| H8 | holds | LibreOffice recalculation of `rain-noise-workbook.xlsx`: 15 rows within 1e-6 of the TypeScript model, 0 error cells |
| H9 | lab, not run | needs the owner's bench work; the gate sheet is proven able to say pass, FAIL, repeat run and no data (`gatesCanPassAndFail`) |
| F1 F3 F4 | hold | config tests (zero thickness, eta of 1 or more, missing source) |
| F2 F5 F6 | hold | `damp thickness refused` (exit 4), `oracleDisagreesWhenInputWrong`, `sameLossFactorEverywhereGivesZeroNotNaN` |

## Full gate, 2026-12-07 (after the last commit)

- `tsc --noEmit` clean; `biome` 0 errors (17 warnings, all in files this plan did not touch).
- `bun run check` run twice at load 8 to 60 on 10 cores. Run 1: 1474 pass, 10 fail. Run 2: 1481 pass, 19 fail. The two failure sets differ: all of them are timeouts or browser start-up errors (`CVDisplayLink`, 5 s to 300 s hook timeouts), none an assertion about this plan.
- Every file that failed passes when run alone at load 5 to 6: `live.test.ts` (incl. `liveUnder100msForN32`), `days.test.ts`, `screeningPanel`, `sweepPanel`, `dayPlayer`, `physicsPanel`, `curves`, `M3-theme-button`, `report.physics.browser`, `design.components.browser` (11), `design.atoms.browser` (6), `honesty` (8, page-level H6 included), `node/budget` (10).
- So H6 at page level now holds. What was not obtained: one single uninterrupted green `bun run check`; the machine was never quiet for the whole 18 to 22 minutes (another project's `bun` and `rustc` jobs). Re-run it once on a quiet machine before merging.
- Two Biome errors already on `main` (`impactPanel.ts`, `impactState.test.ts`) were fixed in a chore commit.
