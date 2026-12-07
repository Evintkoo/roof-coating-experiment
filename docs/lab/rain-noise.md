# Rain-noise test for the lab pack

> **Model output, not a measurement.** The numbers below are a PROXY from a two- or three-layer beam model with scenario constants (`configs/acoustic.yaml`, status scenario, nothing calibrated); there is no interval. They say how much a damping layer could lower the ringing of the sheet in rain, relative to the bare sheet, and what the lab test must show for the model to stand. Plan 11 (`plans/01-digital/11-rain-noise-damping.md`), spike `docs/spikes/plan-11.md`.

## What the model says

The aluminium sheet (0.5 mm) rings when drops hit it; a lossy layer bonded to it raises the loss factor (eta) and the ringing falls. The change in radiated level against the bare sheet is `-10 log10(eta_c / eta_bare)`, negative = quieter. Mass and stiffness changes are not in that number; the second change column adds a mass term (unsourced, for scale only).

The coating row (damping coat 0 um) is the coating stack only: no underside layer, which is also the live report's starting state. The other rows add a free-layer damping coat on the underside (E 30.6 MPa, loss factor 0.66, density 1300 kg/m3, all scenario).

| Recipe | Coating DFT (um) | Damping coat (um) | eta_c | Change (dB, PROXY) | Change with mass term (dB) |
|---|---|---|---|---|---|
| SP-075 | 216.7 | 0 | 1.23e-03 | -0.91 | -1.84 |
| SP-075 | 216.7 | 500 | 4.95e-03 | -6.95 | -9.29 |
| SP-075 | 216.7 | 1000 | 1.86e-02 | -12.69 | -16.09 |
| SP-075 | 216.7 | 2000 | 9.13e-02 | -19.61 | -24.58 |
| SP-075 | 216.7 | 3000 | 2.14e-01 | -23.30 | -29.43 |
| SP-031 | 196.3 | 0 | 1.20e-03 | -0.79 | -1.64 |
| SP-031 | 196.3 | 500 | 4.92e-03 | -6.92 | -9.20 |
| SP-031 | 196.3 | 1000 | 1.85e-02 | -12.68 | -16.04 |
| SP-031 | 196.3 | 2000 | 9.13e-02 | -19.61 | -24.55 |
| SP-031 | 196.3 | 3000 | 2.14e-01 | -23.30 | -29.40 |
| SP-046 | 114.8 | 0 | 1.09e-03 | -0.37 | -0.89 |
| SP-046 | 114.8 | 500 | 4.81e-03 | -6.82 | -8.87 |
| SP-046 | 114.8 | 1000 | 1.84e-02 | -12.66 | -15.84 |
| SP-046 | 114.8 | 2000 | 9.13e-02 | -19.60 | -24.42 |
| SP-046 | 114.8 | 3000 | 2.14e-01 | -23.30 | -29.30 |

Published treatments for comparison (vendor tests, methods differ, not a calibration): about 4.6 to 6.3 dB for a 1 mm self-adhesive membrane at 40 to 60 % coverage in heavy rain, and 10 to 11 dB for a sprayed compound at minimum treatment. The model gives -12.68 dB at 1 mm for SP-031: inside the 3 to 15 dB band fixed in plan 11 (H4) but above both published points, so read it as an upper estimate of the order of magnitude, not a prediction. At 2 and 3 mm it is outside what any published point supports and is shown only so the lab range is not guessed.

## What the model leaves out

- The live report applies the same model: its Underside damping coat slider (0 um to start) sets the coat, and the Range sweep can play it from 0 to 3000 um. The report has no interval and no check against a measurement.
- Coating and damping-coat stiffness and loss factor change with temperature and frequency; one value at 25 to 30 C and 200 Hz to 5 kHz is used.
- An underside layer changes emissivity and so heat to the ceiling; the thermal model does not see it (BLOCKED-24).
- Foil-faced butyl tape is a constrained layer and is not modelled (BLOCKED-22).
- Absolute level: this is a change against the bare sheet, not dB(A); no rain box (BLOCKED-23). There is no interval.
- A real roof also loses energy at fixings and edges, so the bare-sheet loss factor of 0.001 overstates any benefit.

## Arms

| Arm | What | Build | Coupons |
|---|---|---|---|
| D0 | bare sheet | Cleaned AA 3003 sheet, 0.5 mm, no coating | 3 strips + 3 panels |
| D1 | coating stack | Sheet with the full coating stack of one recipe (SP-075, SP-031, SP-046) | 3 strips + 3 panels per recipe; panels only for SP-031 |
| D2 | coating + underside damping coat | D1 (SP-031) plus a damping coat of 1 mm dry on the underside | 3 strips + 3 panels |
| D3 | coating + foil-faced butyl tape | D1 (SP-031) plus foil-faced butyl tape over the whole underside (constrained layer, not modelled) | 3 strips + 3 panels |

Replicates: 3 independent builds per arm (not 3 measurements of one build). About 10 strips and 12 panels in total; block the build order and randomise the test order, as in the main pack.

## Test 1: tap test for the loss factor (Oberst-style strip, ASTM E756 practice)

1. Cut strips 10 mm x 200 mm from the sheet before coating; coat or treat as the arm says.
2. Clamp one end in a rigid vice, free length 150 mm, 25 to 30 C (record the temperature; the damping layer changes with it).
3. Tap the free end lightly; record the decay with a phone microphone or an accelerometer app near the clamp (sample rate 44.1 kHz or more).
4. From the first bending mode read the frequency f (Hz) and the 60 dB decay time T60 (s); eta = 2.2 / (f x T60). If the decay is too short, use the half-power bandwidth, eta = (f2 - f1) / f.
5. The clamp sets a floor: measure D0 first and report every arm against D0, never as an absolute loss factor.

## Test 2: drip test for the level

1. Panels 300 mm x 300 mm on four foam strips, in a quiet room, 25 to 30 C.
2. A burette or perforated tray 2 m above the panel gives drops of about 3 mm at about 10 drops per second, same layout for every arm.
3. Sound level meter or calibrated phone app 0.3 m below the panel, A-weighted Leq over 60 s. The background must be at least 10 dB lower; otherwise repeat the run.
4. Report each arm minus D0 in dB. This is a relative level on a small panel, not a roof rating.

## Acceptance (plan 11 H9, fixed before any lab data)

- In each of the three replicates, the loss factor of D2 is at least 2 times that of D0, and the drip-test level of D2 is at least 3 dB below D0.
- The replicate scatter (standard deviation) of D2 is under half the difference between D2 and D0, for both tests.
- D1 against D0 and D3 against D0 are reported with their scatter and no pass or fail (D1 is the open question of H3; D3 is not modelled).
- The result never edits a model constant: if the model and the lab disagree, the finding is the disagreement.

The workbook `rain-noise-workbook.xlsx` computes the same table with live formulas (sheet Model), takes the tap and drip results (sheets Tap_test and Drip_test) and shows pass, FAIL or no data (sheet Gates).

## Materials to source

- Underside damping coat (a water-based acrylic or bitumen/butyl sound-deadening compound, free layer, 1 mm dry): product to be confirmed; needed from the datasheet are the dynamic modulus and loss factor at 25 to 30 C, density and solids.
- Foil-faced butyl tape for the underside (arm D3): product to be confirmed; needed are the foil thickness, butyl thickness and coverage.
- Foam strips for the drip-test panels (low-stiffness, about 10 mm): product to be confirmed.
- Sound level meter or phone app with a known calibration, and an accelerometer or microphone for the tap test: instrument to be confirmed.

The aluminium strips and panels are the same AA 3003 sheet and cleaning as the main pack (`recipes.md`, Procedure L0 to L2c); thickness 0.5 mm confirmed 2026-12-07.

A search on 2026-12-07 found no tested anti-noise paint for aluminium roofing and no named damping coat on sale in Indonesia; articles point to under-roof insulation (EPS, foil, bubble foil) instead. Nothing here names a product for that reason.

## Rebuild

```sh
python3 -I scripts/lab/build_rain_noise.py --out docs/lab
```

Needs Python 3 with `openpyxl` and `PyYAML`. The workbook was recalculated headless in LibreOffice and compared with the TypeScript model (`tests/lab.rainNoise.test.ts`).
