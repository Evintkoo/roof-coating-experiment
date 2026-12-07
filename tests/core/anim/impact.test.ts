import { beforeAll, expect, test } from "bun:test"
import fc from "fast-check"
import {
  computeImpact,
  IMPACT_DRAWS,
  IMPACT_OUTPUTS,
  type ImpactOutput,
  impactTable,
  type LocalStencil,
  localValues,
  rankByImpact,
} from "../../../src/core/anim/impact"
import { mergeOrdered } from "../../../src/core/anim/screening"
import {
  liveValueOf,
  type SweepFailure,
  type SweepOutcome,
  type SweepVar,
  sweepContext,
  sweepInputs,
  sweepValues,
  sweepVariables,
} from "../../../src/core/anim/sweep"
import { gradient } from "../../../src/core/opt/gradient"
import type { ModelContext } from "../../../src/core/pipeline/context"
import { type LiveInputs, liveSimulate } from "../../../src/core/pipeline/live"
import type { Outcome } from "../../../src/core/pipeline/stackProps"
import { shuffleInPlace, Xoshiro128 } from "../../../src/core/rng"
import { defaultLiveState, LIVE_SEED } from "../../../src/web/liveState"
import { testCtx } from "../../support/dayData"

/** T_swing_tol, T_share_sum_tol, T_elast_tol of plan 10 (frozen; the last by the spike, docs/spikes/plan-10.md). */
const T_SWING_TOL = 1e-12
const T_SHARE_SUM_TOL = 1e-9
const elastTol = (ref: number): number => Math.max(0.05 * Math.abs(ref), 1e-3)

let ctx: ModelContext
let base: LiveInputs
let vars: SweepVar[]
beforeAll(async () => {
  ctx = await testCtx()
  base = defaultLiveState(ctx.ranges, ctx.weather).inputs
  vars = sweepVariables(ctx.ranges, ctx.weather).filter(
    (v) => v.group === "design",
  )
})

/** SP-031's recipe (the balanced shortlist entry of the fixture run) on top of the live defaults. */
const sp031 = (): LiveInputs => ({
  ...base,
  design: {
    ...base.design,
    primer_gptes_molfrac: 0.7332390060256644,
    primer_dft_um: 11.624381112872992,
    midcoat_pvc: 0.3101429655723429,
    midcoat_tio2_fraction: 0.7566897024428794,
    midcoat_dft_um: 175.38254503105708,
    topcoat_mtes_molfrac: 0.4083193865002395,
    topcoat_dft_um: 9.684523386710396,
  },
})

/** A point with every output equal to f(x): lets the pure table be tested on curves with a known answer. */
const point = (value: number, f: (x: number) => number): SweepOutcome => {
  const y = f(value)
  const o: Outcome = {
    r_solar: y,
    t_max_c: y,
    q_in_mean_w_m2: y,
    corrosion_risk: y,
    wetting_score: y,
    wetting_theta_deg: y,
    delam_proxy: y,
    cost_proxy: y,
    gel_time_rel: y,
    rain_noise_change_db: y,
  }
  const b = { lo: y, hi: y }
  return {
    value,
    nominal: o,
    bands: {
      r_solar: b,
      t_max_c: b,
      corrosion_risk: b,
      wetting_score: b,
      delam_proxy: b,
    },
    c0: o,
    c1: o,
  }
}
const synthVar = (key: string, min: number, max: number): SweepVar => ({
  key,
  group: "design",
  label: key,
  min,
  max,
  unit: "u",
})
const synth = (
  specs: { key: string; min: number; max: number; f: (x: number) => number }[],
  liveAt = 0.5,
) => {
  const v = specs.map((s) => synthVar(s.key, s.min, s.max))
  const lives = specs.map((s) => s.min + liveAt * (s.max - s.min))
  const sweeps = specs.map((s, i) =>
    sweepValues(v[i] as SweepVar, lives[i] as number, 41).map((x) =>
      point(x, s.f),
    ),
  )
  const live = (sweeps[0] as SweepOutcome[]).find(
    (p) => (p as { value: number }).value === lives[0],
  ) as { nominal: Outcome }
  const locals = specs.map((s, i): LocalStencil => {
    const x = localValues(v[i] as SweepVar, lives[i] as number)
    return {
      x,
      y: [
        (point(x[0], s.f) as { nominal: Outcome }).nominal,
        (point(x[1], s.f) as { nominal: Outcome }).nominal,
      ],
    }
  })
  return { v, lives, sweeps, live: live.nominal, locals }
}

test("swingEqualsSweepEndpoints", () => {
  for (const b of [base, sp031()]) {
    const t = computeImpact(ctx, b, vars, 1, LIVE_SEED)
    expect(t.vars.length).toBe(9)
    for (const iv of t.vars) {
      expect(iv.unavailable).toBe(false)
      const v = vars.find((x) => x.key === iv.key) as SweepVar
      const live = liveValueOf(v, b, ctx)
      const xs = sweepValues(v, live, 41)
      // independent route: two direct model runs at the range ends, not the table's own curve
      for (const o of IMPACT_OUTPUTS) {
        const at = (x: number) =>
          liveSimulate(
            sweepInputs(b, v, x),
            sweepContext(ctx, v, x),
            1,
            LIVE_SEED,
          ).nominal[o] as number
        const want = at(xs[40] as number) - at(xs[0] as number)
        expect(Math.abs(iv.cells[o].swing - want)).toBeLessThanOrEqual(
          T_SWING_TOL * Math.max(1, Math.abs(want)),
        )
      }
    }
  }
}, 120_000)

test("sharesSumToOneOrZero", () => {
  fc.assert(
    fc.property(
      fc.array(
        fc.record({
          a: fc.double({ min: -50, max: 50, noNaN: true }),
          b: fc.double({ min: -50, max: 50, noNaN: true }),
        }),
        { minLength: 1, maxLength: 9 },
      ),
      (cs) => {
        const specs = cs.map((c, i) => ({
          key: `v${i}`,
          min: 0,
          max: 10,
          f: (x: number) => c.a * x + c.b,
        }))
        const s = synth(specs)
        const t = impactTable(s.v, s.lives, s.sweeps, s.live, s.locals)
        for (const o of IMPACT_OUTPUTS) {
          const sum = t.vars.reduce((a, v) => a + v.cells[o].share, 0)
          const total = t.vars.reduce(
            (a, v) => a + Math.abs(v.cells[o].swing),
            0,
          )
          if (total === 0) expect(sum).toBe(0)
          else expect(Math.abs(sum - 1)).toBeLessThan(T_SHARE_SUM_TOL)
        }
      },
    ),
    { numRuns: 100 },
  )
})

test("flatOutputHasZeroShareNotNaN", () => {
  const s = synth([
    { key: "flat", min: 1, max: 3, f: () => 7 },
    { key: "slope", min: 0, max: 10, f: (x) => 2 * x },
  ])
  const t = impactTable(s.v, s.lives, s.sweeps, s.live, s.locals)
  const flat = t.vars[0]!
  for (const o of IMPACT_OUTPUTS) {
    const c = flat.cells[o]
    expect(c.share).toBe(0)
    expect(c.swing).toBe(0)
    expect(c.direction).toBe("flat")
    expect(c.monotone).toBe(true)
    expect(c.extremum_at).toBeNull()
    expect(
      Object.values(c).every(
        (x) => x === null || typeof x !== "number" || Number.isFinite(x),
      ),
    ).toBe(true)
  }
  expect(t.vars[1]!.cells.r_solar.share).toBe(1)
  // all curves flat: every share 0 and no division by zero
  const all = synth([
    { key: "a", min: 0, max: 1, f: () => 1 },
    { key: "b", min: 0, max: 1, f: () => 1 },
  ])
  const t2 = impactTable(all.v, all.lives, all.sweeps, all.live, all.locals)
  expect(t2.vars.every((v) => v.cells.r_solar.share === 0)).toBe(true)
})

test("tieBreakStableById", () => {
  const specs = ["zz", "aa", "mm"].map((key) => ({
    key,
    min: 0,
    max: 1,
    f: (x: number) => 3 * x,
  }))
  const s = synth(specs)
  const t = impactTable(s.v, s.lives, s.sweeps, s.live, s.locals)
  expect(rankByImpact(t, "r_solar").map((v) => v.key)).toEqual([
    "aa",
    "mm",
    "zz",
  ])
})

test("monotoneAndExtremumDetected", () => {
  // parabola with its vertex at x = 3 on [0, 10]: interior extremum at 0.3 of the range
  const s = synth([
    { key: "par", min: 0, max: 10, f: (x) => (x - 3) ** 2 },
    { key: "lin", min: 0, max: 10, f: (x) => 4 * x },
  ])
  const t = impactTable(s.v, s.lives, s.sweeps, s.live, s.locals)
  const par = t.vars[0]!.cells.r_solar
  expect(par.monotone).toBe(false)
  expect(par.extremum_at).not.toBeNull()
  expect(Math.abs((par.extremum_at as number) - 0.3)).toBeLessThan(1e-9)
  const lin = t.vars[1]!.cells.r_solar
  expect(lin.monotone).toBe(true)
  expect(lin.extremum_at).toBeNull()
  expect(lin.direction).toBe("up")
  // direction down
  const d = synth([{ key: "d", min: 0, max: 1, f: (x) => -x }])
  expect(
    impactTable(d.v, d.lives, d.sweeps, d.live, d.locals).vars[0]!.cells
      .cost_proxy.direction,
  ).toBe("down")
})

test("elasticityMatchesPlan5Gradient", () => {
  for (const b of [base, sp031()]) {
    const t = computeImpact(ctx, b, vars, 1, LIVE_SEED)
    for (const iv of t.vars) {
      const v = vars.find((x) => x.key === iv.key) as SweepVar
      const live = liveValueOf(v, b, ctx)
      const span = v.max - v.min
      for (const o of IMPACT_OUTPUTS) {
        const f = (u: Float64Array) => {
          const x = v.min + (u[0] as number) * span
          return liveSimulate(
            sweepInputs(b, v, x),
            sweepContext(ctx, v, x),
            1,
            LIVE_SEED,
          ).nominal[o] as number
        }
        const y = f(new Float64Array([(live - v.min) / span]))
        const g = gradient(
          f,
          new Float64Array([(live - v.min) / span]),
          [1e-4],
        )[0] as number
        const ref = Math.abs(y) < 1e-12 ? 0 : ((g / span) * live) / y
        expect(Math.abs(iv.cells[o].elasticity - ref)).toBeLessThanOrEqual(
          elastTol(ref),
        )
      }
    }
  }
}, 180_000)

test("failedPointMakesThatVariableUnavailableOnly", () => {
  const s = synth([
    { key: "ok", min: 0, max: 1, f: (x) => x },
    { key: "bad", min: 0, max: 1, f: (x) => x },
  ])
  const fail: SweepFailure = {
    failed: true,
    value: 0.5,
    reason: "physics_range",
  }
  const sweeps = [
    s.sweeps[0] as SweepOutcome[],
    [...(s.sweeps[1] as SweepOutcome[])],
  ]
  ;(sweeps[1] as SweepOutcome[])[7] = fail
  const t = impactTable(s.v, s.lives, sweeps, s.live, s.locals)
  expect(t.vars[1]!.unavailable).toBe(true)
  expect(t.vars[1]!.y.r_solar).toEqual([])
  expect(t.vars[0]!.unavailable).toBe(false)
  expect(t.vars[0]!.cells.r_solar.share).toBe(1)
})

test("tableIndependentOfArrivalOrder", () => {
  const s = synth([
    { key: "a", min: 0, max: 10, f: (x) => (x - 3) ** 2 },
    { key: "b", min: 0, max: 5, f: (x) => Math.sin(x) },
  ])
  const direct = JSON.stringify(
    impactTable(s.v, s.lives, s.sweeps, s.live, s.locals),
  )
  const rng = new Xoshiro128(7)
  const shuffled = s.sweeps.map((sw) => {
    const parts = sw.map((value, index) => ({ index, value }))
    shuffleInPlace(rng, parts)
    return mergeOrdered(parts, sw.length) as SweepOutcome[]
  })
  expect(
    JSON.stringify(impactTable(s.v, s.lives, shuffled, s.live, s.locals)),
  ).toBe(direct)
})

test("outputsAreTheEight", () => {
  // plan 11 D1 (owner-approved): rain_noise_change_db joins the seven of plan 10, appended last
  const want: ImpactOutput[] = [
    "r_solar",
    "t_max_c",
    "q_in_mean_w_m2",
    "corrosion_risk",
    "delam_proxy",
    "cost_proxy",
    "wetting_theta_deg",
    "rain_noise_change_db",
  ]
  expect([...IMPACT_OUTPUTS]).toEqual(want)
})

// H7 support (plan 10): the table reads nominal outcomes only, so the number of uncertainty draws cannot change it. This is what
// lets the page run the table with `IMPACT_DRAWS` = 1 (32 draws made it 38 times slower for the same numbers).
test("tableDoesNotDependOnTheNumberOfDraws", () => {
  const one = computeImpact(ctx, base, vars, 1, LIVE_SEED)
  const four = computeImpact(ctx, base, vars, 4, LIVE_SEED)
  expect(JSON.stringify(four)).toBe(JSON.stringify(one))
  expect(IMPACT_DRAWS).toBe(1)
})
