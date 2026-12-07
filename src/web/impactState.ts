// Plan 10 Task 6: the view model of the Impact tab. Pure: the table and the selection in, tornado rows, fan curves and the readout
// out. The page (src/web/anim/impactPanel.ts) only draws these; the technical and the high-level text come from the same cells.
import {
  IMPACT_OUTPUTS,
  type ImpactOutput,
  type ImpactTable,
  rankByImpact,
} from "../core/anim/impact"
import type { Selection } from "../core/anim/impactSelect"
import { bandWord, OUTPUT_WORDS } from "../core/anim/impactWords"
import type {
  ImpactCurve,
  ImpactRow,
  Pin,
} from "./design/molecules/impactChart"
import { OUTPUT_UNIT } from "./design/molecules/impactChart"
import { unitText } from "./liveState"

export const IMPACT_STATES = [
  "idle",
  "running",
  "ready",
  "stale",
  "error",
] as const
export type ImpactState = (typeof IMPACT_STATES)[number]
export const IMPACT_STATE_WORDS: Record<ImpactState, string> = {
  idle: "Idle: open this tab to compute the effect of each ingredient.",
  running: "Computing the effect of each ingredient in your browser.",
  ready:
    "Ready. Each ingredient is moved alone with every other input at the live value.",
  stale:
    "The live settings changed. The table below is out of date; press Recompute.",
  error: "The effect could not be computed. Press Recompute to try again.",
}
export const IMPACT_EVENTS = [
  "impact.compute.start",
  "impact.compute.done",
  "impact.select",
  "impact.failed",
] as const

export const IMPACT_OUTPUT_TITLES: Record<ImpactOutput, string> =
  Object.fromEntries(IMPACT_OUTPUTS.map((o) => [o, OUTPUT_WORDS[o]])) as Record<
    ImpactOutput,
    string
  >
export const PROXY_OUTPUTS: ReadonlySet<ImpactOutput> = new Set([
  "corrosion_risk",
  "delam_proxy",
  "cost_proxy",
  "wetting_theta_deg",
  "rain_noise_change_db",
])

const pinOf = (s: Selection, key: string): Pin | null =>
  s.a === key ? "a" : s.b === key ? "b" : null

/** Tornado rows: available variables in rank order, then the refused ones (marked unavailable). */
export function toRows(t: ImpactTable, s: Selection): ImpactRow[] {
  const o = s.output
  const ranked = rankByImpact(t, o).map((v): ImpactRow => {
    const c = v.cells[o]
    return {
      key: v.key,
      label: v.label,
      unit: unitText(v.unit),
      swing: c.swing,
      word: bandWord(c.share),
      share: c.share,
      elasticity: c.elasticity,
      extremum:
        c.extremum_at === null ? null : v.min + c.extremum_at * (v.max - v.min),
      pinned: pinOf(s, v.key),
      unavailable: false,
    }
  })
  const refused = t.vars
    .filter((v) => v.unavailable)
    .map(
      (v): ImpactRow => ({
        key: v.key,
        label: v.label,
        unit: unitText(v.unit),
        swing: 0,
        word: "unavailable",
        share: 0,
        elasticity: 0,
        extremum: null,
        pinned: pinOf(s, v.key),
        unavailable: true,
      }),
    )
  return [...ranked, ...refused]
}

/** Fan curves: output minus its live value against the position in each variable's own range. */
export function toCurves(
  t: ImpactTable,
  o: ImpactOutput,
  s: Selection,
): ImpactCurve[] {
  return t.vars
    .filter((v) => !v.unavailable)
    .map((v) => ({
      key: v.key,
      label: v.label,
      unit: unitText(v.unit),
      min: v.min,
      max: v.max,
      s: v.s,
      dy: v.y[o].map((y) => y - t.live[o]),
      pinned: pinOf(s, v.key),
    }))
}

const num = (v: number): string => String(Number(v.toPrecision(3)))
const signed = (v: number): string =>
  `${v > 0 ? "+" : v < 0 ? "−" : ""}${num(Math.abs(v))}`
const interp = (
  s: readonly number[],
  y: readonly number[],
  x: number,
): number => {
  for (let i = 1; i < s.length; i++)
    if (x <= (s[i] as number)) {
      const a = s[i - 1] as number
      const b = s[i] as number
      const w = b > a ? (x - a) / (b - a) : 0
      return (
        (y[i - 1] as number) + w * ((y[i] as number) - (y[i - 1] as number))
      )
    }
  return y[y.length - 1] as number
}

/** The text at the cursor: for A and B (or the top two) the real value of the variable and the change of the output. */
export function readoutText(
  t: ImpactTable,
  s: Selection,
  cursor: number,
): string {
  const o = s.output
  const ranked = rankByImpact(t, o)
  const keys = [s.a, s.b].filter((k): k is string => k !== null)
  const picks = (keys.length ? keys : ranked.slice(0, 2).map((v) => v.key))
    .map((k) => t.vars.find((v) => v.key === k))
    .filter((v) => v && !v.unavailable)
  const u = OUTPUT_UNIT[o]
  const parts = picks.map((v) => {
    if (!v) return ""
    const x = v.min + cursor * (v.max - v.min)
    const dy = interp(v.s, v.y[o], cursor) - t.live[o]
    const vu = unitText(v.unit)
    return `${v.label} = ${num(x)}${vu ? ` ${vu}` : ""}: ${OUTPUT_WORDS[o]} changes by ${signed(dy)}${u ? ` ${u}` : ""} from the live value ${num(t.live[o])}`
  })
  return `${parts.length ? `${parts.join("; ")}. ` : "No variable to read. "}Model output, not a measurement.`
}
