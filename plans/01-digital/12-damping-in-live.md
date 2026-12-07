# Underside damping coat in the live simulator Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Steps use `- [ ]`. This document records plan 12, which was executed in one pass at the owner's request ("apply this along with the roof coating stuff too").

**Goal:** the underside damping coat of plan 11 is a live input next to the coating recipe, so the rain-noise number in the live report, the Range sweep and the Impact table reflect coating plus coat, not only the lab pack.

**Architecture:** one new optional input group `acoustic: { damp_um }` on `LiveInputs` (absent or 0 = plan 11 behaviour exactly). `stackProps` takes `damp_um` on its candidate and passes it to the existing `beamsFromConfig`/`compositeEta`. The batch pipeline never sets it, so `results.csv`, the tables and the manifest are untouched (plan 11 H5, D8).

**Tech Stack:** TypeScript, Bun 1.3.14, no new dependency. **Spec:** plan 11 (`11-rain-noise-damping.md`) and this conversation.

**Status:** ✅ DONE 2026-12-07 (merged to `main`; see `docs/proofs/plan-12.md`).

## What changed

| Where | Change |
|---|---|
| `src/core/pipeline/stackProps.ts` | candidate may carry `damp_um`; rain-noise uses the underside beam |
| `src/core/pipeline/live.ts` | `LiveInputs.acoustic?`; the `C0` bare-aluminium control never gets the coat; `C1` stays NaN |
| `src/web/liveState.ts` | default 0, clamp to the acoustic range, slider spec (group `acoustic`, 0 to 3000 µm) when the acoustic config is passed |
| `src/web/main.ts`, `src/node/report/watch.ts` | "Underside damping coat" slider group; a "Rain noise change (PROXY)" tile |
| `src/core/anim/sweep.ts` | 14th sweep variable `damp_um` (only when the acoustic config is passed; the 13-variable callers are unchanged) |
| wording | "coating stack only" becomes "coating stack plus the underside damping coat when one is set" in the Impact output words, chart caption, Impact note and `docs/lab/rain-noise.md` |

Not changed, on purpose: the Impact tab still sweeps the nine coating ingredients (the coat is not a coating ingredient); it does use the live coat setting as its base. `results.csv`, the screening/optimisation outputs and the run manifest carry no coat.

## Hypotheses (fixed before the code)

| Id | Claim | Falsified if |
|---|---|---|
| H1 | `damp_um` 0 or absent gives exactly the plan 11 outputs | any Outcome field differs |
| H2 | a 1000 µm coat lowers `rain_noise_change_db` by more than 10 dB and moves no other field | another field changes, or the drop is 10 dB or less |
| H3 | the live value equals the direct beam-model value for the same layers; a sweep point equals the live simulator at that thickness | any difference |
| H4 | coat outside 0 to 3000 µm or NaN is refused with exit code 4; C0 stays 0 dB and C1 NaN | accepted, or a control moves |
| H5 | the page slider moves only the rain-noise tile and the tile is labelled PROXY | another tile moves, or no PROXY |

Tests: `undersideDampCoatEntersRainNoise`, `dampCoatOutsideItsRangeIsRefused` (stackProps); `undersideDampCoatInLiveInputs` (live); `dampCoatIsTheFourteenthVariableAndMovesOnlyRainNoise` (sweep); `dampCoatSliderComesFromTheAcousticRangeAndStartsAtNone`, `dampCoatIsClampedAndDefaultsToNone` (liveState); `dampCoatSliderMovesOnlyTheRainNoiseTile` (browser).

## Rulings

- The plan 11 H6 wording tests asserted "coating stack only". That is no longer true once the coat can be set, so the wording and its four assertions were amended together (listed above). The claims themselves (proxy, no absolute dB, no interval, temperature and frequency, emissivity) are unchanged.
- The Impact tab is not widened to the coat: its job is ranking coating ingredients, and its nine-row tests and page would change for no gain. Cost if wrong: the coat's effect is seen in the Range sweep and the live tile instead.
- Default 0 µm, so opening the page shows the coating-only number as before.

## Limits (unchanged from plan 11)

A proxy from a layered-beam model with scenario constants; no interval; change against the bare sheet, not dB(A); the underside layer's effect on heat to the ceiling is not modelled (BLOCKED-24); foil-faced tape is not modelled (BLOCKED-22). H9 (bench test) is still the owner's.
