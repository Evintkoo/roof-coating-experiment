# Lab pack: recipes and workbook for the candidates

| File | What |
|---|---|
| `recipes.md` | the four recipes (SP-075, SP-031, SP-046 and the hydrophobic-topcoat arm SP-031H) as masses per batch, the coupon design and the open items |
| `spandek-lab-workbook.xlsx` | the working workbook: recipe calculator per candidate, 69 randomised coupons with blind codes, batch logs, results, model-versus-measurement and gate sheets, methods, procedure, safety, deviations |
| `roof-application.md` | the provisional final recipe (SP-031H) as quantities per m2 and per 100 m2, the stop-list before going on the roof, the step-by-step application with a 1 m2 pilot patch first, safety, and the SP-031 topcoat fallback |
| `sources/` | the four web-research passes of 2026-12-08 (binder, pigments, sol-gel, substrate and control) with URL and page-read or snippet flag per value |
| `digital-review.md` | review of the digital part: what the model cannot tell the lab, and what is wrong or weak in it |
| `rain-noise.md` | plan 11: the rain-noise model result (change in level against the bare sheet, a PROXY), four test arms (bare sheet, coating, coating + underside damping coat, coating + foil-faced butyl tape), the tap and drip tests, the acceptance numbers and the materials still to be confirmed |
| `rain-noise-workbook.xlsx` | the same model table with live formulas, entry sheets for the tap and drip tests, and the pass / FAIL / no-data gates. Rebuilt by `scripts/lab/build_rain_noise.py`; it never touches the three files above |

Everything is a model output turned into masses, not a measurement. Constants and their sources are in `configs/lab_recipe.yaml`
(status `scenario` means assumed; replace with the datasheet of the product bought).

## Rebuild

```sh
python3 -I scripts/lab/build_lab_pack.py --run reports/plan-08-run --out docs/lab
```

Needs Python 3 with `openpyxl` and `PyYAML`. `reports/` is not committed: the run is the local fixture (seed 20261121). The coupon
randomisation uses a fixed seed (20261203), so a rebuild gives the same workbook.

## How it was verified (2026-12-03)

The workbook was recalculated headless in LibreOffice (`soffice --headless --convert-to xlsx`) and 66 formula results (22 per recipe sheet) were compared with
the independent Python calculation in the build script (`recipe()`): 0 differences above 1e-6 relative, 0 error cells in the whole workbook. The
gate and comparison sheets show "no data" until results are entered. Not covered: opening in Excel (the formulas use `MINIFS`/`MAXIFS`, Excel 2019 or newer), and the chemistry itself, which is only as good as the
scenario constants and has not been run in a lab.

## Decision of 2026-12-08: hydrophobic topcoat arm

SP-031H is SP-031 with a hydrophobic topcoat (MTES 0.80, 3.5 um), C4 coupons only. It has no model run, so its prediction cells are empty. It answers whether a high-MTES sol-gel topcoat reaches 110 deg and still adheres; if not, the topcoat needs texture or a fluorinated or silane-modified layer. Recalculated in LibreOffice: 0 error cells, 48 recipe values equal to the Python mirror.

## Decisions of 2026-12-04

Binder (BASF Acronal 4848), C1 (Propan Heatproof HPR-980), sheet (AA 3003, mill finish), cleaning (ASTM D1730 practice) and adhesion method (ASTM D3359 Method A) are fixed in the Procedure sheet and `recipes.md`. They come from search results, not from datasheets I could open; the list of what only the lab can close is in `recipes.md`, section Open items.

## Rain-noise experiment: where the result stands

- Model result (proxy, not a measurement): a 1 mm underside damping coat on SP-031 lowers the rain-noise level by about 12.7 dB against the bare sheet; the coating stack alone by 0.4 to 0.9 dB (`rain-noise.md`).
- Bench result: none yet. Enter the tap-test loss factors in `Tap_test` and the drip-test levels in `Drip_test` of `rain-noise-workbook.xlsx`; the `Gates` sheet then shows pass, FAIL, repeat run or no data for the plan 11 H9 criteria. A FAIL is a finding about the model, never a reason to edit a constant.
