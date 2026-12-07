import { beforeAll, expect, test } from "bun:test"
import { join } from "node:path"
import {
  checkConstraints,
  lhsDesign,
  weatherL9,
} from "../../../src/core/design"
import type { ModelContext } from "../../../src/core/pipeline/context"
import { type LiveInputs, liveSimulate } from "../../../src/core/pipeline/live"
import { CONTROL_LAYERS, evaluate } from "../../../src/core/pipeline/stackProps"
import { widenInterval } from "../../../src/core/pipeline/uncertainty"
import type { FlaggedDesignRow } from "../../../src/core/schema"
import { loadContext } from "../../../src/node/context"
import { simulateAll } from "../../../src/node/simulate"
import { repoRoot } from "../../helpers"

const SEED = 20261121
let ctx: ModelContext
let cand: FlaggedDesignRow

const inputsFor = (c: FlaggedDesignRow, sid: string): LiveInputs => {
  const s = weatherL9(ctx.weather).find((w) => w.scenario_id === sid)
  if (!s) throw new Error("no scenario")
  const { candidate_id: _id, feasible: _f, violations: _v, ...design } = c
  return {
    design,
    ph: 0.5 * (ctx.ranges.sol_gel_ph.min + ctx.ranges.sol_gel_ph.max),
    layers: CONTROL_LAYERS.C4,
    scenario: {
      irradiance_w_m2: s.irradiance_w_m2,
      t_air_c: s.t_air_c,
      wind_m_s: s.wind_m_s,
    },
  }
}
const codeOf = (f: () => unknown): number => {
  try {
    f()
  } catch (e) {
    return (e as { code?: number }).code ?? -1
  }
  return 0
}

beforeAll(async () => {
  ctx = await loadContext(
    join(repoRoot, "configs"),
    join(repoRoot, "data", "literature"),
  )
  const rows = checkConstraints(lhsDesign(20, ctx.ranges, 11), ctx.ranges)
  cand = rows.find((r) => r.feasible) as FlaggedDesignRow
})

test("liveEqualsBatchRowAtN256", async () => {
  const sim = await simulateAll(
    [cand],
    weatherL9(ctx.weather),
    ctx,
    256,
    SEED,
    1,
  )
  const row = sim.results.find((r) => r.scenario_id === "W3")
  if (!row) throw new Error("no W3 row")
  const r = liveSimulate(inputsFor(cand, "W3"), ctx, 256, SEED)
  const close = (a: number, b: number) =>
    expect(Math.abs(a - b)).toBeLessThan(1e-9)
  close(r.nominal.r_solar, row.r_solar_pred)
  close(r.nominal.t_max_c, row.t_max_pred)
  close(r.bands.r_solar.lo, row.r_solar_lo)
  close(r.bands.r_solar.hi, row.r_solar_hi)
  close(r.bands.t_max_c.lo, row.t_max_lo)
  close(r.bands.t_max_c.hi, row.t_max_hi)
  close(r.bands.corrosion_risk.lo, row.corrosion_proxy_lo)
  close(r.bands.corrosion_risk.hi, row.corrosion_proxy_hi)
  close(r.bands.wetting_score.lo, row.wetting_proxy_lo)
  close(r.bands.wetting_score.hi, row.wetting_proxy_hi)
  close(r.bands.delam_proxy.lo, row.delam_proxy_lo)
  close(r.bands.delam_proxy.hi, row.delam_proxy_hi)
  // the bands are not degenerate, so the comparison above can fail
  expect(r.bands.t_max_c.hi - r.bands.t_max_c.lo).toBeGreaterThan(1e-6)
}, 60000)

test("bandsContainNominal", () => {
  const r = liveSimulate(inputsFor(cand, "W5"), ctx, 16, SEED)
  const nom = r.nominal
  for (const [v, b] of [
    [nom.r_solar, r.bands.r_solar],
    [nom.t_max_c, r.bands.t_max_c],
    [nom.corrosion_risk, r.bands.corrosion_risk],
    [nom.wetting_score, r.bands.wetting_score],
    [nom.delam_proxy, r.bands.delam_proxy],
  ] as const) {
    expect(b.lo).toBeLessThanOrEqual(v)
    expect(b.hi).toBeGreaterThanOrEqual(v)
  }
  for (let i = 0; i < r.series.t_k.length; i++) {
    expect(r.series.lo[i] as number).toBeLessThanOrEqual(
      r.series.t_k[i] as number,
    )
    expect(r.series.hi[i] as number).toBeGreaterThanOrEqual(
      r.series.t_k[i] as number,
    )
  }
  for (let i = 0; i < r.spectrum.nominal.length; i++) {
    expect(r.spectrum.lo[i] as number).toBeLessThanOrEqual(
      r.spectrum.nominal[i] as number,
    )
    expect(r.spectrum.hi[i] as number).toBeGreaterThanOrEqual(
      r.spectrum.nominal[i] as number,
    )
  }
  expect(r.series.t_k.length).toBe(144)
  expect(r.spectrum.nominal.length).toBe(221)
})

test("allLayersOffEqualsC0", () => {
  const inp = {
    ...inputsFor(cand, "W3"),
    layers: CONTROL_LAYERS.C0,
  }
  const r = liveSimulate(inp, ctx, 8, SEED)
  const s = inp.scenario
  const c0 = evaluate(
    { ...inp.design, ph: inp.ph },
    {
      ...s,
      h_conv_w_m2k:
        ctx.weather.h_conv_a.value + ctx.weather.h_conv_b.value * s.wind_m_s,
      t_sky_k: 0.0552 * (s.t_air_c + 273.15) ** 1.5,
    },
    CONTROL_LAYERS.C0,
    ctx,
  )
  expect(r.nominal.t_max_c).toBeCloseTo(c0.t_max_c, 9)
  expect(r.nominal.r_solar).toBe(c0.r_solar)
  expect(r.controls.C0.t_max_c).toBeCloseTo(r.nominal.t_max_c, 9)
  expect(Number.isNaN(r.nominal.delam_proxy)).toBe(true)
  expect(Number.isNaN(r.bands.delam_proxy.lo)).toBe(true)
  expect(r.nThermalCases).toBe(9)
})

test("outOfDomainInputThrowsCode4", () => {
  const base = inputsFor(cand, "W3")
  expect(
    codeOf(() =>
      liveSimulate(
        { ...base, design: { ...base.design, midcoat_dft_um: 5000 } },
        ctx,
        2,
        SEED,
      ),
    ),
  ).toBe(4)
  expect(
    codeOf(() =>
      liveSimulate(
        { ...base, scenario: { ...base.scenario, irradiance_w_m2: 1e6 } },
        ctx,
        2,
        SEED,
      ),
    ),
  ).toBe(4)
  expect(codeOf(() => liveSimulate(base, ctx, 2, SEED))).toBe(0)
})

test("liveRunsOneThermalCasePerDraw", () => {
  for (const n of [1, 4, 32]) {
    const r = liveSimulate(inputsFor(cand, "W1"), ctx, n, SEED)
    expect(r.nThermalCases).toBe(n + 1)
    expect(r.nDraws).toBe(n)
  }
})

test("workerBundleHasNoZod", async () => {
  const entry = join(repoRoot, "tests", "fixtures", "liveBundleEntry.ts")
  const out = await Bun.build({
    entrypoints: [entry],
    target: "browser",
    format: "iife",
    minify: false,
  })
  expect(out.success).toBe(true)
  const text = await (out.outputs[0] as Blob).text()
  expect(text).not.toContain("ZodError")
  expect(text).not.toContain("node:")
  expect(text).toContain("liveSimulate")
})

// T_live_ms = 100 (plan 00, frozen). The fast tier asserts the BEST of N=7 timed calls after a warm-up. Scheduler contention,
// other test files and GC only ever ADD time to a deterministic, CPU-bound call, so the minimum is the least contaminated
// estimate of what the code can do: a lower bound on achievable latency. If even the best of seven runs exceeds the limit, the
// code is too slow (a real regression fails every sample); a single slow sample under load says nothing about the code. The strict
// distribution check, p95 of 200 moves in real Chrome against the same T_live_ms, stays in tests/report.browser.proof.test.ts.
const T_LIVE_MS = 100
const LIVE_SAMPLES = 7

test("liveUnder100msForN32", () => {
  const inp = inputsFor(cand, "W3")
  liveSimulate(inp, ctx, 32, SEED) // warm up
  const t: number[] = []
  for (let i = 0; i < LIVE_SAMPLES; i++) {
    const t0 = performance.now()
    liveSimulate(inp, ctx, 32, SEED)
    t.push(performance.now() - t0)
  }
  const best = Math.min(...t)
  expect(
    best,
    `best of ${LIVE_SAMPLES} liveSimulate(N=32) calls, samples ms: ${t.map((x) => x.toFixed(1)).join(", ")}`,
  ).toBeLessThan(T_LIVE_MS)
})

test("seedFixedBandsDoNotJitter", () => {
  const inp = inputsFor(cand, "W7")
  const a = liveSimulate(inp, ctx, 8, SEED)
  const b = liveSimulate(inp, ctx, 8, SEED)
  expect(b).toEqual(a)
  const c = liveSimulate(inp, ctx, 8, SEED + 1)
  expect(c.bands.t_max_c).not.toEqual(a.bands.t_max_c)
})

test("seriesDrawsAreTheEnsembleTheBandIsMadeOf", () => {
  const r = liveSimulate(inputsFor(cand, "W5"), ctx, 16, SEED)
  expect(r.series.draws.length).toBe(16)
  for (const d of r.series.draws) expect(d.length).toBe(r.series.t_k.length)
  // the band at every node is the widened p5 to p95 of the draws (same widenInterval as the batch)
  for (const i of [0, 40, 80, 143]) {
    const col = Float64Array.from(r.series.draws, (d) => d[i] as number)
    const w = widenInterval(r.series.t_k[i] as number, col)
    expect(Math.abs(w.lo - (r.series.lo[i] as number))).toBeLessThan(1e-9)
    expect(Math.abs(w.hi - (r.series.hi[i] as number))).toBeLessThan(1e-9)
  }
}, 60000)

test("undersideDampCoatInLiveInputs", () => {
  // plan 12: the live inputs carry the coat; 0 or absent is the plan 11 result, the controls never carry it
  const base = inputsFor(cand, "W3")
  const plain = liveSimulate(base, ctx, 4, SEED)
  const zero = liveSimulate({ ...base, acoustic: { damp_um: 0 } }, ctx, 4, SEED)
  expect(zero.nominal).toEqual(plain.nominal)
  const coated = liveSimulate(
    { ...base, acoustic: { damp_um: 1000 } },
    ctx,
    4,
    SEED,
  )
  expect(coated.nominal.rain_noise_change_db).toBeLessThan(
    plain.nominal.rain_noise_change_db - 10,
  )
  expect(coated.nominal.r_solar).toBe(plain.nominal.r_solar)
  expect(coated.nominal.t_max_c).toBe(plain.nominal.t_max_c)
  expect(coated.controls.C0.rain_noise_change_db).toBe(0)
  expect(coated.controls.C1.rain_noise_change_db).toBeNaN()
})
