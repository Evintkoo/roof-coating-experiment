# Plan 12 proof log (underside damping coat in the live simulator)

Date 2026-12-07. Model outputs, not measurements.

| Id | Result | Evidence |
|---|---|---|
| H1 | holds | `undersideDampCoatEntersRainNoise` (`damp_um: 0` equals no field, whole Outcome) and `undersideDampCoatInLiveInputs` |
| H2 | holds | same tests: 1000 µm lowers the value by more than 10 dB; with the rain field zeroed the two Outcomes are equal |
| H3 | holds | the value equals `rainNoiseChangeDb(compositeEta(beamsFromConfig(...)))` computed directly; sweep point 20 equals `liveSimulate` at that thickness; the sweep is strictly decreasing over 0 to 3000 µm |
| H4 | holds | `dampCoatOutsideItsRangeIsRefused` (-1, max+1, NaN give exit 4); live C0 = 0 dB, C1 NaN |
| H5 | holds | `dampCoatSliderMovesOnlyTheRainNoiseTile` in Chrome: tile between -3 and 0 dB at 0 µm (coating alone), more than 10 dB lower at 1000 µm, reflectance and peak temperature unchanged, label contains PROXY |

Plan 11 hypotheses are unchanged except the wording amendment recorded in plan 12; `existingOutputsUnchanged` still holds.
