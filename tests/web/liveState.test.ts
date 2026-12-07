import { beforeAll, expect, test } from "bun:test"
import { join } from "node:path"
import fc from "fast-check"
import type { ModelContext } from "../../src/core/pipeline/context"
import { loadContext } from "../../src/node/context"
import {
  clampInputs,
  DESIGN_KEYS,
  defaultLiveState,
  liveLabel,
  liveValue,
  sliderSpecs,
  unitText,
} from "../../src/web/liveState"
import { repoRoot } from "../helpers"

let ctx: ModelContext
beforeAll(async () => {
  ctx = await loadContext(
    join(repoRoot, "configs"),
    join(repoRoot, "data", "literature"),
  )
})

test("defaultLiveStateInsideRanges", () => {
  const { inputs } = defaultLiveState(ctx.ranges, ctx.weather)
  for (const k of DESIGN_KEYS) {
    expect(inputs.design[k]).toBeGreaterThanOrEqual(ctx.ranges[k].min)
    expect(inputs.design[k]).toBeLessThanOrEqual(ctx.ranges[k].max)
  }
  expect(inputs.ph).toBeGreaterThanOrEqual(ctx.ranges.sol_gel_ph.min)
  expect(inputs.layers).toEqual({ primer: true, midcoat: true, topcoat: true })
  expect(inputs.scenario.irradiance_w_m2).toBe(
    ctx.weather.irradiance_w_m2.values[1],
  )
})

test("clampInputsKeepsInsideRanges", () => {
  const w = ctx.weather
  const wild = fc.oneof(
    fc.double({ min: -1e6, max: 1e6 }),
    fc.constantFrom(
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
    ),
  )
  fc.assert(
    fc.property(fc.array(wild, { minLength: 11, maxLength: 11 }), (v) => {
      const base = defaultLiveState(ctx.ranges, w).inputs
      const design = { ...base.design }
      DESIGN_KEYS.forEach((k, i) => {
        design[k] = v[i] as number
      })
      const out = clampInputs(
        {
          ...base,
          design,
          ph: v[7] as number,
          scenario: {
            irradiance_w_m2: v[8] as number,
            t_air_c: v[9] as number,
            wind_m_s: v[10] as number,
          },
        },
        ctx.ranges,
        w,
      )
      for (const k of DESIGN_KEYS) {
        expect(out.design[k]).toBeGreaterThanOrEqual(ctx.ranges[k].min)
        expect(out.design[k]).toBeLessThanOrEqual(ctx.ranges[k].max)
      }
      expect(out.ph).toBeGreaterThanOrEqual(ctx.ranges.sol_gel_ph.min)
      expect(out.ph).toBeLessThanOrEqual(ctx.ranges.sol_gel_ph.max)
      const s = out.scenario
      expect(s.irradiance_w_m2).toBeGreaterThanOrEqual(
        w.irradiance_w_m2.values[0],
      )
      expect(s.irradiance_w_m2).toBeLessThanOrEqual(w.irradiance_w_m2.values[2])
      expect(s.t_air_c).toBeGreaterThanOrEqual(w.t_air_c.values[0])
      expect(s.t_air_c).toBeLessThanOrEqual(w.t_air_c.values[2])
      expect(s.wind_m_s).toBeGreaterThanOrEqual(w.wind_m_s.values[0])
      expect(s.wind_m_s).toBeLessThanOrEqual(w.wind_m_s.values[2])
    }),
    { numRuns: 200 },
  )
})

test("clampLeavesInRangeValuesAlone", () => {
  const base = defaultLiveState(ctx.ranges, ctx.weather).inputs
  expect(clampInputs(base, ctx.ranges, ctx.weather)).toEqual(base)
})

test("sliderSpecsComeFromRangesNotLiterals", () => {
  const specs = sliderSpecs(ctx.ranges, ctx.weather)
  expect(specs.length).toBe(11)
  const dft = specs.find((s) => s.key === "midcoat_dft_um")
  expect(dft?.min).toBe(ctx.ranges.midcoat_dft_um.min)
  expect(dft?.max).toBe(ctx.ranges.midcoat_dft_um.max)
  const wind = specs.find((s) => s.key === "wind_m_s")
  expect(wind?.max).toBe(ctx.weather.wind_m_s.values[2])
  for (const s of specs) {
    expect(s.step).toBeGreaterThan(0)
    expect(s.value).toBeGreaterThanOrEqual(s.min)
    expect(s.value).toBeLessThanOrEqual(s.max)
  }
})

test("unitTextReadsCleanly", () => {
  expect(unitText("um")).toBe("µm")
  expect(unitText("pH")).toBe("")
  expect(unitText("W/m2 peak irradiance (half-sine 06:00-18:00)")).toBe("W/m²")
  expect(unitText("degC held constant")).toBe("°C")
  expect(unitText("m/s")).toBe("m/s")
  expect(liveLabel({ label: "Sol-gel pH", unit: "pH" })).toBe("Sol-gel pH")
  expect(liveLabel({ label: "Primer DFT", unit: "um" })).toBe("Primer DFT (µm)")
})

test("liveValueDropsFloatNoise", () => {
  expect(liveValue(0.001, 0.22499999999999998)).toBe("0.225")
  expect(liveValue(1, 700)).toBe("700")
  expect(liveValue(0.0005, 0.1 + 0.2)).toBe("0.3")
})

// ---- plan 12: the underside damping coat as a live input ----

test("dampCoatSliderComesFromTheAcousticRangeAndStartsAtNone", () => {
  const specs = sliderSpecs(ctx.ranges, ctx.weather, ctx.acoustic)
  expect(specs.length).toBe(12)
  const damp = specs.find((s) => s.key === "damp_um")
  expect(damp?.group).toBe("acoustic")
  expect(damp?.min).toBe(ctx.acoustic.damp.thickness_um.min)
  expect(damp?.max).toBe(ctx.acoustic.damp.thickness_um.max)
  expect(damp?.value).toBe(0)
  expect(damp?.unit).toBe("um")
  expect(liveLabel(damp as (typeof specs)[number])).toBe(
    "Underside damping coat (µm)",
  )
  // without the acoustic config the other eleven are exactly as before
  expect(sliderSpecs(ctx.ranges, ctx.weather).length).toBe(11)
})

test("dampCoatIsClampedAndDefaultsToNone", () => {
  const base = defaultLiveState(ctx.ranges, ctx.weather).inputs
  expect(base.acoustic).toEqual({ damp_um: 0 })
  const max = ctx.acoustic.damp.thickness_um.max
  for (const [given, want] of [
    [-5, 0],
    [max + 100, max],
    [1000, 1000],
    [Number.NaN, 0],
  ] as const)
    expect(
      clampInputs(
        { ...base, acoustic: { damp_um: given } },
        ctx.ranges,
        ctx.weather,
        ctx.acoustic,
      ).acoustic?.damp_um,
    ).toBe(want)
})
