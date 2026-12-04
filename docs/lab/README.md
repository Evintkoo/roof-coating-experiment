# Lab pack: recipes and workbook for the three candidates

| File | What |
|---|---|
| `recipes.md` | the three recipes (SP-075, SP-031, SP-046) as masses per batch, the coupon design and the open items |
| `spandek-lab-workbook.xlsx` | the working workbook: recipe calculator per candidate, 63 randomised coupons with blind codes, batch logs, results, model-versus-measurement and gate sheets, methods, procedure, safety, deviations |
| `digital-review.md` | review of the digital part: what the model cannot tell the lab, and what is wrong or weak in it |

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

## Decisions of 2026-12-04

Binder (BASF Acronal 4848), C1 (Propan Heatproof HPR-980), sheet (AA 3105 or 3003, mill finish), cleaning (ASTM D1730 practice) and adhesion method (ASTM D3359 Method A) are fixed in the Procedure sheet and `recipes.md`. They come from search results, not from datasheets I could open; the list of what only the lab can close is in `recipes.md`, section Open items.
