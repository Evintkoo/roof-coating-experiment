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

## Not done (stated, not hidden)

- `bun run check` as a whole did not run green: the machine load was 27 to 90 on 10 cores for the whole session (other jobs, not touched), and the CLI refuses to start above 5. Run on a quiet machine: `bun run check`, then `bun test tests/honesty.test.ts` (page-level H6) and `bun test tests/web/anim/loop.test.ts -t liveUnder100msForN32`.
- Under load the default 5 s test timeout trips `sweepPointEqualsLiveSimulateH5H6`, and `liveUnder100msForN32` read 119 to 170 ms; with `--timeout 120000` the sweep and impact files pass (21/21) and `sweepPanel.test.ts` passes 14/14 alone. The full `tests/core tests/web` run at 120 s timeouts gave 1012 pass and 15 timeouts, all in `sweepPanel.test.ts` or its hook. No threshold was changed.
- Two Biome errors already on `main` (`impactPanel.ts`, `impactState.test.ts`) were fixed in a chore commit.
