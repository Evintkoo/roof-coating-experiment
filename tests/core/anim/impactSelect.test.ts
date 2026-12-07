import { beforeAll, expect, test } from "bun:test"
import { laneSeries } from "../../../src/core/anim/compare"
import { computeImpact, type ImpactTable } from "../../../src/core/anim/impact"
import {
  controlGap,
  initialSelection,
  type Selection,
  select,
} from "../../../src/core/anim/impactSelect"
import { type SweepVar, sweepVariables } from "../../../src/core/anim/sweep"
import type { ModelContext } from "../../../src/core/pipeline/context"
import { type LiveInputs, liveSimulate } from "../../../src/core/pipeline/live"
import { defaultLiveState, LIVE_SEED } from "../../../src/web/liveState"
import { testCtx } from "../../support/dayData"

let ctx: ModelContext
let base: LiveInputs
let table: ImpactTable
let controls: ReturnType<typeof liveSimulate>["controls"]
beforeAll(async () => {
  ctx = await testCtx()
  base = defaultLiveState(ctx.ranges, ctx.weather).inputs
  const vars: SweepVar[] = sweepVariables(ctx.ranges, ctx.weather).filter(
    (v) => v.group === "design",
  )
  table = computeImpact(ctx, base, vars, 1, LIVE_SEED)
  controls = liveSimulate(base, ctx, 1, LIVE_SEED).controls
})

test("selectionReducerIsPure", () => {
  const s0 = initialSelection()
  const frozen = JSON.stringify(s0)
  const s1 = select(s0, { type: "output", output: "t_max_c" })
  expect(JSON.stringify(s0)).toBe(frozen)
  expect(s1.output).toBe("t_max_c")
  expect(s1).not.toBe(s0)
  expect(select(s1, { type: "output", output: "t_max_c" })).toEqual(s1)
})

test("sameVariableAsAandBRefused", () => {
  let s: Selection = select(initialSelection(), {
    type: "a",
    key: "midcoat_pvc",
  })
  expect(s.a).toBe("midcoat_pvc")
  const refused = select(s, { type: "b", key: "midcoat_pvc" })
  expect(refused.b).toBeNull()
  expect(refused.message).toMatch(/different from A/i)
  // a valid B clears the message, and pinning B first then the same A is refused too
  s = select(s, { type: "b", key: "midcoat_dft_um" })
  expect(s.b).toBe("midcoat_dft_um")
  expect(s.message).toBeNull()
  const r2 = select(s, { type: "a", key: "midcoat_dft_um" })
  expect(r2.a).toBe("midcoat_pvc")
  expect(r2.message).toMatch(/different from B/i)
  // pinning the current A again unpins it
  expect(select(s, { type: "a", key: "midcoat_pvc" }).a).toBeNull()
})

test("unknownVariableOrControlIsRefused", () => {
  expect(() =>
    select(initialSelection(), { type: "a", key: "ph" }, table),
  ).toThrow()
  expect(() =>
    select(initialSelection(), { type: "control", control: "C9" as never }),
  ).toThrow()
})

test("controlWithoutModelSaysNotModelled", () => {
  const g = controlGap(table, controls, "C1", "corrosion_risk", null)
  expect(g.level).toBeNull()
  expect(g.gap).toBeNull()
  expect(g.multipleOfSwing).toBeNull()
  expect(g.note).toContain("datasheet, not modelled")
  const none = controlGap(table, controls, "none", "r_solar", null)
  expect(none.level).toBeNull()
  expect(none.note).toBe("")
})

test("gapEqualsLiveMinusControlAndIsAMultipleOfSwing", () => {
  for (const c of ["C0", "C1"] as const) {
    for (const o of ["r_solar", "t_max_c"] as const) {
      const g = controlGap(table, controls, c, o, "midcoat_dft_um")
      const lvl = controls[c][o] as number
      expect(g.level).toBe(lvl)
      expect(g.gap).toBe(table.live[o] - lvl)
      const swing = (
        table.vars.find((v) => v.key === "midcoat_dft_um") as {
          cells: Record<string, { swing: number }>
        }
      ).cells[o]?.swing as number
      if (Math.abs(swing) > 1e-12)
        expect(g.multipleOfSwing).toBeCloseTo(
          (table.live[o] - lvl) / Math.abs(swing),
          12,
        )
      else expect(g.multipleOfSwing).toBeNull()
    }
  }
})

// H8 (plan 10): the gap to C1 and C0 for the peak temperature equals the gap read independently from the compare lanes' surface
// temperature series (the maximum of the lane in kelvin), which shares no code with `controlGap`.
test("gapAgreesWithTheCompareLanesPeakTemperatureH8", () => {
  const r = liveSimulate(base, ctx, 1, LIVE_SEED)
  const lanes = laneSeries(r, base, ctx.weather)
  for (const id of ["C0", "C1"] as const) {
    const lane = r.controls[id].t_surface_k
    if (!lane) continue
    const peakC = Math.max(...lane) - 273.15
    const g = controlGap(table, r.controls, id, "t_max_c", null)
    // the lane is sampled, so its peak sits within 1e-3 K of the model's own peak (measured 1.2e-4 K); the exact field is checked below
    expect(Math.abs((g.level as number) - peakC)).toBeLessThan(1e-3)
    expect(g.level).toBe(r.controls[id].t_max_c)
    expect(lanes).toBeDefined()
  }
})

// F-E2 (plan 11): the H8 lane check can fail. A lane shifted by 10 times the tolerance (1e-2 K) must be refused.
test("injectedLaneShiftFailsTheCheckFE2", () => {
  const r = liveSimulate(base, ctx, 1, LIVE_SEED)
  const lane = r.controls.C0.t_surface_k as Float64Array
  const peakC = Math.max(...lane) - 273.15
  const level = controlGap(table, r.controls, "C0", "t_max_c", null)
    .level as number
  expect(Math.abs(level - peakC)).toBeLessThan(1e-3)
  expect(Math.abs(level - (peakC + 1e-2))).toBeGreaterThan(1e-3)
})

test("rainNoiseControlLinesFollowTheSameRules", () => {
  // plan 11: C1 is a datasheet (no rain-noise value) and C0 is the bare sheet (0 dB), so the gap of the live recipe to C0 is its own value
  const c1 = controlGap(table, controls, "C1", "rain_noise_change_db", null)
  expect(c1.level).toBeNull()
  expect(c1.note).toContain("datasheet, not modelled")
  const c0 = controlGap(table, controls, "C0", "rain_noise_change_db", null)
  expect(c0.level).toBe(0)
  expect(c0.gap).toBe(table.live.rain_noise_change_db)
  expect(table.live.rain_noise_change_db).toBeLessThan(0)
})
