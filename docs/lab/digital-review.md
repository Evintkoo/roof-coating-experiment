# Review of the digital part, as input to the lab

Date 2026-12-03. Scope: the models (`src/core/models`), the pipeline and optimiser (`src/core/pipeline`, `src/core/opt`), the committed fixture run
`reports/plan-08-run` and its three candidate cards. Two independent read-only reviews were made, one on the physics, one on the pipeline.
**Confirmed** means I re-read the cited code or config myself. **Reported, not re-checked** means a reviewer's claim I did not verify; treat
those as questions for the owner, not facts. Nothing was run: no test, no model run (the machine was loaded). No code of the models was changed.

## Verdict

The chain is arithmetically coherent: the SP-031 numbers agree across `candidates.csv`, `results.csv`, `pareto.csv` and the card, and the
honesty wording holds in the cards. But three things the lab needs are not delivered by the model, and the shortlist is weaker than its
labels suggest. The lab pack (`recipes.md`, the workbook) therefore measures those quantities first and compares with the model afterwards.

## Findings that change what the lab does

| # | Finding | Status | Consequence for the lab |
|---|---|---|---|
| 1 | The nominal Young angle is `30 + 70 y` (`src/core/models/wetting.ts:19-28`, constants in `configs/materials.yaml`), so over the allowed MTES fraction 0.2 to 0.8 it is 44 to 86 degrees. The water-repellence score is 0 below 90 degrees (`wetting.ts:11`), so it is **0.000 for every candidate**. The upper interval bound comes from a Cassie corner (`f_solid_min` 0.5) that asserts trapped air on a film the config says has no texture. | Confirmed | The blueprint gate (contact angle above 110 degrees) is **not predicted to be met** by any recipe. Contact angle is a first-class measurement in the workbook, not a confirmation step. If a hydrophobic topcoat is wanted, a high-MTES arm (0.8) or a texture is a decision for the owner. |
| 2 | The delamination proxy is `1 - (1 - y^2)(1 - crack_top)` (`src/core/models/delamination.ts:26`). The gap between SP-046 (0.612) and SP-031 (0.178) is mostly `y^2` (MTES fraction 0.78 against 0.41), i.e. an assumed ranking. `h_c0_top` is 50 um, tuned so the index does not saturate (`materials.yaml`, the config says the literature value is a few hundred nm). | Confirmed (formula); the physical reading is the reviewer's | A dense 3 to 20 um sol-gel topcoat is predicted crack-free by construction. Check for cracking at 10x on every topcoat and decide a per-pass thickness in L3. |
| 3 | The primer barrier uses `h_c0_primer` 5 um (config: tuned "so the proxy is informative"; literature anchor is crack-free only to about 1.25 um). The recipes ask for 4.7 to 11.6 um of GPTES:TEOS in one primer; the model itself scores 12 um as mostly cracked. Corrosion uses the primer only; the midcoat and topcoat add no barrier. | Config confirmed; cracking and "implausible" reading reported, not re-checked | Build the primer in 2 to 4 thin passes and weigh after each; record cracking. The corrosion index must not be read as a ranking of the three. |
| 4 | **The low-cost pick fails the go rule.** `eligible` for the low-cost role is front membership plus `r_solar` above C1 (`src/core/pipeline/optimize.ts:171`); the go rule also needs delamination at most 0.5. SP-046 has 0.612 and its card says "revise". | Confirmed | SP-046 is kept in the pack (blueprint wants three) but is the arm expected to fail adhesion; do not read it as a "go". Fix in the pipeline: apply the go thresholds inside the role. |
| 5 | The refined (BFGS) recipes all sit at the box corner (`p1` 0.8, `m1` 0.35, `m2` 0.8, `t1` 0.2, `t2` 3 um; `refine_recipes.csv`), and balanced and low-cost differ only at the 1e-8 level. Cause given by the reviewer: delamination depends on `t1`, `t2` only and wetting is not an objective. | Corner values confirmed in the CSV; cause reported | The refined recipes are not used for the lab: they are one recipe, at the edge, with a 3 um topcoat and 0.2 MTES (the least hydrophobic end). The screened candidates are used instead. |

## Findings for the model owner (do not block the lab)

- **Constraints cannot fire (confirmed from config).** `cpvc` is 0.45 but `m1` stops at 0.35; `max_total_dft_um` 332 is the sum of the range maxima (12 + 300 + 20); the topcoat range (3 to 20) is always below the midcoat range (100 to 300). All 96 candidates are "feasible", so "feasible" only means "inside the blueprint ranges". Pot life, viscosity and substrate compatibility are not modelled (BLOCKED-6).
- **Intervals read as certainty (reported).** Delamination has no uncertainty draw, so the cards print `0.612 [0.612, 0.612]`; cost has none; `r_solar` is the same in all nine weather scenarios. Print "no uncertainty modelled" instead of a zero-width interval.
- **Pareto frequency does not discriminate (reported).** 1.00 for all three; 25 of 96 candidates have 0.5 or more.
- **Optics (reported, hand estimates, not run).** Scattering is linear in volume fraction with independent scattering up to PVC 0.35, so reflectance rises monotonically with PVC and TiO2 share (an incentive to push to the bound). The binder, BaSO4 and silica have k = 0, so near-infrared absorption by the acrylic is not modelled; the topcoat optical penalty is a constant `mu` (0.002 per um, no source) independent of composition. A midcoat of 100 to 300 um may already be optically saturated in the visible, which would make DFT matter mostly for cost and heat capacity. A DFT sensitivity sweep of `r_solar` would settle it.
- **Thermal (reported, unconfirmed).** The McAdams-type `h = 5.7 + 3.8 V` may already include radiation, in which case the explicit emission term double counts; emissivity is a step (0.87 if any layer exists); the clear-sky Swinbank sky temperature is probably too cold for humid Indonesian air; 6 m/s is outside the correlation range. Check the source of the correlation before relying on absolute temperatures; the ranking of candidates is less affected.
- **Honesty wording (reported):** no "recommended", "best" or "proven" in the card files; the overclaim scan covers the report text.

## What I did not check

The Mie implementation against an independent check, the gradient code and the convergence of the BFGS runs, the budget table, the Indonesia
runs for these three candidates, `sensitivity.csv`, `draws.csv`, the HTML report, and the gate (`bun run check`), which was not run on this branch.

## What the pack does about it

- Measures contact angle, sliding angle, cracking and adhesion on every candidate, with model and measurement side by side (`Compare`, `Gates`).
- Uses independent batches per replicate, blind codes, and a 0.1 mg balance requirement so the thin layers can be checked gravimetrically.
- Keeps SP-046 as the expected-to-fail arm and says so, instead of presenting three equal "go" candidates.

## Addendum 2026-12-08: what the web research changes

Four research passes (`docs/lab/sources/`) checked the review's open questions against literature and datasheets. **Page read** means the source was read in full; everything else is a search snippet.

| Review item | What the research found | Effect |
|---|---|---|
| Finding 1: contact angle never reaches 110 deg | Smooth MTES:TEOS films measured 75 to 86 deg in the sources read; the one value above 100 deg read in full is 103 to 106 deg, on a textured 3:1 MTES:TEOS film aged 10 days and calcined at 200 C. No smooth film above 110 deg was found. | The literature agrees with the model that a smooth film will not reach 110 deg. SP-031H (MTES 0.80, 3.5 um) is expected to land below it unless textured or fluorinated; the lab measures it and the roof procedure falls back to SP-031. |
| Finding 3: primer thickness and cracking | One dip of a TEOS/GPTMS sol gave 3.4 um; multilayers dried between coats cracked and lifted off (page read). No crack-free limit per coat was found. | 5 to 12 um of primer remains untested; the lab weighs after each thin pass and stops at cracks. |
| Optics: binder refractive index 1.48, polymer density 1.10, CPVC 0.45 | The Acronal 4848 datasheet (page read) gives emulsion density 1.02 g/cm3 and solids about 55 %; no source for a dry polymer density of this binder, for n = 1.48 or for CPVC was found. Another acrylic is quoted at 1.14 g/cm3 (snippet). | These three stay scenario values; the lot is measured in procedure step L0. |
| Substrate reflectance 0.65 and emittance 0.09 | No measured value for AA 3003 or 1100. ORNL measured unpainted galvanized steel at 0.66 and 0.06 new, 0.32 and 0.09 after 30 days (page read). | 0.65 holds only for fresh clean sheet; the model's lower bound 0.55 does not cover weathered sheet. The lab measures C0 fresh. |
| Sol chemistry (water ratio 3, pH 4.25) | The sol-gel recipes read use GPTMS (not GPTES) at pH about 2.2 to 2.5 and no source uses pH 4.25. | The pilot sol should be tried at pH 2.5 beside 4.25 before the replicates; the model has no pH sensitivity anyway. |
| Control C1 | The Propan HPR-980 brochure (page read) gives about 85 % total solar reflectance for the white at 300 um (test method not named), 2 coats, 0.5 L/m2. | Lab C1 follows the brochure; the model's C1 stays the US datasheet product (BLOCKED-17). |

Still not checked: the Mie implementation, the optimiser's convergence, the thermal correlation's source, and the gate (`bun run check`, which could not be run on a loaded machine). Nothing in the model code or in `configs/materials.yaml` was changed.
