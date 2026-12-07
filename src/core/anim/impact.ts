// Plan 10: the impact of each ingredient variable on each output around the live recipe. Pure.
// Input: one sweep per variable (plan 08 `sweepChunkSafe`, every other input held at the live values). Output: the table of FR-2.
// Everything here is a model output read off those sweeps; nothing is measured and no new physics is added.

import type { ModelContext } from "../pipeline/context"
import type { LiveInputs } from "../pipeline/live"
import type { Outcome } from "../pipeline/stackProps"
import {
  isFailure,
  liveValueOf,
  type SweepOutcome,
  type SweepPoint,
  type SweepVar,
  sweepChunkSafe,
  sweepValues,
} from "./sweep"

export const IMPACT_OUTPUTS = [
  "r_solar",
  "t_max_c",
  "q_in_mean_w_m2",
  "corrosion_risk",
  "delam_proxy",
  "cost_proxy",
  "wetting_theta_deg",
  "rain_noise_change_db",
] as const
export type ImpactOutput = (typeof IMPACT_OUTPUTS)[number]

export const IMPACT_POINTS = 41

/** Uncertainty draws per model run of the table. The table reads nominal outcomes only, so one draw gives the same numbers as 32 (pinned by a test) at a thirty-eighth of the cost. */
export const IMPACT_DRAWS = 1

export type Direction = "up" | "down" | "flat"
export type ImpactCell = {
  /** y at the top of the range minus y at the bottom, with every other input at the live value. */
  swing: number
  /** |swing| over the sum of |swing| of the available variables; 0 when that sum is 0. */
  share: number
  /** d ln y / d ln x at the live value (the plan 5 definition); 0 where y is 0. */
  elasticity: number
  direction: Direction
  monotone: boolean
  /** Position of an interior extremum as a fraction of the range (parabola through three points), or null. */
  extremum_at: number | null
}
export type ImpactVar = {
  key: string
  label: string
  unit: string
  min: number
  max: number
  live: number
  /** A point the model refused: no curve and no cell numbers are drawn for this variable (FR-8). */
  unavailable: boolean
  /** Position in the variable's own range, 0 to 1. Empty when unavailable. */
  s: number[]
  value: number[]
  y: Record<ImpactOutput, number[]>
  cells: Record<ImpactOutput, ImpactCell>
}
export type ImpactTable = {
  live: Record<ImpactOutput, number>
  vars: ImpactVar[]
}

const FLAT_TOL = 1e-12

const emptyCell = (): ImpactCell => ({
  swing: 0,
  share: 0,
  elasticity: 0,
  direction: "flat",
  monotone: true,
  extremum_at: null,
})
const perOutput = <T>(f: (o: ImpactOutput) => T): Record<ImpactOutput, T> =>
  Object.fromEntries(IMPACT_OUTPUTS.map((o) => [o, f(o)])) as Record<
    ImpactOutput,
    T
  >

/** Half-width of the local stencil as a fraction of the range (plan 10 spike amendment: the 41-point grid cannot resolve the pigment-grade ripple). */
export const LOCAL_STEP = 1e-3

/** The two model runs of the local stencil: live - h and live + h inside the range (one-sided at a bound). */
export function localValues(v: SweepVar, live: number): [number, number] {
  const h = LOCAL_STEP * (v.max - v.min)
  if (live - h < v.min) return [live, live + h]
  if (live + h > v.max) return [live - h, live]
  return [live - h, live + h]
}

/** The stencil of one variable: its two x values and the two outcomes. */
export type LocalStencil = { x: [number, number]; y: [Outcome, Outcome] }

/** x of the vertex of the parabola through three points. */
function vertex(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): number {
  const d1 = (y1 - y0) / (x1 - x0)
  const d2 = (y2 - y1) / (x2 - x1)
  const a = (d2 - d1) / (x2 - x0)
  if (a === 0) return x1
  const b = d1 - a * (x0 + x1)
  return -b / (2 * a)
}

function cellFor(
  xs: readonly number[],
  ys: readonly number[],
  liveX: number,
  liveY: number,
  min: number,
  max: number,
  slope: number,
): Omit<ImpactCell, "share"> {
  const n = ys.length
  const first = ys[0] as number
  const swing = (ys[n - 1] as number) - first
  const ymin = Math.min(...ys)
  const ymax = Math.max(...ys)
  const scale = Math.max(1, Math.abs(liveY))
  if (ymax - ymin <= FLAT_TOL * scale) return { ...emptyCell(), swing }
  // direction: the sign of the larger excursion from the bottom of the range
  let far = 0
  for (let i = 1; i < n; i++)
    if (
      Math.abs((ys[i] as number) - first) >
      Math.abs((ys[far] as number) - first)
    )
      far = i
  const direction: Direction = (ys[far] as number) - first >= 0 ? "up" : "down"
  let up = true
  let down = true
  for (let i = 1; i < n; i++) {
    const d = (ys[i] as number) - (ys[i - 1] as number)
    if (d < 0) up = false
    if (d > 0) down = false
  }
  const monotone = up || down
  let extremum_at: number | null = null
  if (!monotone) {
    let imax = 0
    let imin = 0
    for (let i = 1; i < n; i++) {
      if ((ys[i] as number) > (ys[imax] as number)) imax = i
      if ((ys[i] as number) < (ys[imin] as number)) imin = i
    }
    const interior = (i: number) => i > 0 && i < n - 1
    const pick =
      interior(imax) && interior(imin)
        ? Math.abs((ys[imax] as number) - first) >=
          Math.abs((ys[imin] as number) - first)
          ? imax
          : imin
        : interior(imax)
          ? imax
          : interior(imin)
            ? imin
            : -1
    if (pick > 0) {
      const xv = vertex(
        xs[pick - 1] as number,
        ys[pick - 1] as number,
        xs[pick] as number,
        ys[pick] as number,
        xs[pick + 1] as number,
        ys[pick + 1] as number,
      )
      extremum_at = Math.min(1, Math.max(0, (xv - min) / (max - min)))
    }
  }
  const elasticity = Math.abs(liveY) < 1e-12 ? 0 : (slope * liveX) / liveY
  return { swing, elasticity, direction, monotone, extremum_at }
}

/**
 * The impact table. `sweeps[i]` is the ordered sweep of `vars[i]` (41 points, the live value on the grid), `lives[i]` the live
 * value of that variable and `liveOutcome` the nominal outcome of the live recipe. A variable with any refused point is
 * `unavailable` (no curve, zero cells) and does not enter the shares of the others.
 */
export function impactTable(
  vars: readonly SweepVar[],
  lives: readonly number[],
  sweeps: readonly (readonly SweepOutcome[])[],
  liveOutcome: Outcome,
  locals: readonly (LocalStencil | null)[],
): ImpactTable {
  const out: ImpactVar[] = vars.map((v, i) => {
    const sw = sweeps[i] as readonly SweepOutcome[]
    const live = lives[i] as number
    const loc = locals[i] ?? null
    const bad = sw.length === 0 || sw.some((p) => isFailure(p)) || loc === null
    const base = {
      key: v.key,
      label: v.label,
      unit: v.unit,
      min: v.min,
      max: v.max,
      live,
    }
    if (bad)
      return {
        ...base,
        unavailable: true,
        s: [],
        value: [],
        y: perOutput(() => []),
        cells: perOutput(emptyCell),
      }
    const pts = sw as readonly SweepPoint[]
    const st = loc as LocalStencil
    const xs = pts.map((p) => p.value)
    const y = perOutput((o) => pts.map((p) => p.nominal[o] as number))
    return {
      ...base,
      unavailable: false,
      s: xs.map((x) => (x - v.min) / (v.max - v.min)),
      value: xs,
      y,
      cells: perOutput((o) => ({
        share: 0,
        ...cellFor(
          xs,
          y[o],
          live,
          liveOutcome[o] as number,
          v.min,
          v.max,
          ((st.y[1][o] as number) - (st.y[0][o] as number)) /
            (st.x[1] - st.x[0]),
        ),
      })),
    }
  })
  for (const o of IMPACT_OUTPUTS) {
    const total = out.reduce((a, v) => a + Math.abs(v.cells[o].swing), 0)
    for (const v of out)
      v.cells[o].share = total === 0 ? 0 : Math.abs(v.cells[o].swing) / total
  }
  return { live: perOutput((o) => liveOutcome[o] as number), vars: out }
}

/** The available variables ordered by |swing| of one output, ties broken by variable key (FR-3). */
export function rankByImpact(
  t: ImpactTable,
  output: ImpactOutput,
): ImpactVar[] {
  return t.vars
    .filter((v) => !v.unavailable)
    .sort(
      (a, b) =>
        Math.abs(b.cells[output].swing) - Math.abs(a.cells[output].swing) ||
        (a.key < b.key ? -1 : a.key > b.key ? 1 : 0),
    )
}

/** Run every sweep in this thread (tests, and the page's fallback when no worker pool exists). */
export function computeImpact(
  ctx: ModelContext,
  base: LiveInputs,
  vars: readonly SweepVar[],
  nDraws: number,
  seed: number,
): ImpactTable {
  const lives = vars.map((v) => liveValueOf(v, base, ctx))
  const grids = vars.map((v, i) =>
    sweepValues(v, lives[i] as number, IMPACT_POINTS),
  )
  const sweeps = vars.map((v, i) => {
    const values = grids[i] as number[]
    const parts = sweepChunkSafe(
      ctx,
      base,
      v,
      values,
      values.map((_, k) => k),
      nDraws,
      seed,
    )
    const row: SweepOutcome[] = new Array(values.length)
    for (const p of parts) row[p.index] = p.value
    return row
  })
  const liveAt = (sweeps[0] as SweepOutcome[]).find(
    (p) => !isFailure(p) && p.value === lives[0],
  ) as SweepPoint | undefined
  if (!liveAt) throw new Error("the live value is not on the first sweep grid")
  const locals = vars.map((v, i): LocalStencil | null => {
    const x = localValues(v, lives[i] as number)
    const r = sweepChunkSafe(ctx, base, v, x, [0, 1], nDraws, seed)
    const a = r[0]?.value
    const b = r[1]?.value
    if (!a || !b || isFailure(a) || isFailure(b)) return null
    return { x, y: [a.nominal, b.nominal] }
  })
  return impactTable(vars, lives, sweeps, liveAt.nominal, locals)
}
