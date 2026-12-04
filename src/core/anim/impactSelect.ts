// Plan 10 FR-5, FR-6: what the reader has selected in the Impact view, and the gap of the live recipe to a control. Pure.

import { SpandekError } from "../errors"
import type { LiveResult } from "../pipeline/live"
import { IMPACT_OUTPUTS, type ImpactOutput, type ImpactTable } from "./impact"

export const CONTROLS = ["none", "C0", "C1"] as const
export type ControlChoice = (typeof CONTROLS)[number]

export type Selection = {
  output: ImpactOutput
  /** Variable keys (plan 08 sweep keys), or null. A and B are never the same variable. */
  a: string | null
  b: string | null
  control: ControlChoice
  /** A visible explanation of the last refused action, or null. */
  message: string | null
}

export type SelectAction =
  | { type: "output"; output: ImpactOutput }
  | { type: "a"; key: string }
  | { type: "b"; key: string }
  | { type: "clear" }
  | { type: "control"; control: ControlChoice }

export class SelectionError extends SpandekError {
  constructor(message: string) {
    super(4, "impact_select", undefined, message)
  }
}

export const initialSelection = (): Selection => ({
  output: "r_solar",
  a: null,
  b: null,
  control: "none",
  message: null,
})

/**
 * The next selection. A refused action (the same variable as A and B) returns the old state with a message; an unknown output,
 * control or (when `table` is given) variable throws, because the page never offers one. Never mutates its argument.
 */
export function select(
  s: Selection,
  action: SelectAction,
  table?: ImpactTable,
): Selection {
  const known = (key: string): void => {
    if (table && !table.vars.some((v) => v.key === key))
      throw new SelectionError(
        `${key} is not an ingredient variable of the table`,
      )
  }
  switch (action.type) {
    case "output":
      if (!IMPACT_OUTPUTS.includes(action.output))
        throw new SelectionError(`unknown output ${String(action.output)}`)
      return { ...s, output: action.output, message: null }
    case "control":
      if (!CONTROLS.includes(action.control))
        throw new SelectionError(`unknown control ${String(action.control)}`)
      return { ...s, control: action.control, message: null }
    case "clear":
      return { ...s, a: null, b: null, message: null }
    case "a":
      known(action.key)
      if (action.key === s.a) return { ...s, a: null, message: null }
      if (action.key === s.b)
        return { ...s, message: "Variable A must be different from B." }
      return { ...s, a: action.key, message: null }
    case "b":
      known(action.key)
      if (action.key === s.b) return { ...s, b: null, message: null }
      if (action.key === s.a)
        return { ...s, message: "Variable B must be different from A." }
      return { ...s, b: action.key, message: null }
  }
}

export type ControlGap = {
  /** The control's value of the output, or null when the control has none. */
  level: number | null
  /** live minus control, in the unit of the output, or null. */
  gap: number | null
  /** gap over |swing| of variable A (how many full ranges of A the gap equals), or null when A is unset or has no swing. */
  multipleOfSwing: number | null
  note: string
}

/** The gap of the live recipe to a control for one output (FR-5), honest about outputs the control does not model (FR-6, BLOCKED-17). */
export function controlGap(
  table: ImpactTable,
  controls: LiveResult["controls"],
  control: ControlChoice,
  output: ImpactOutput,
  a: string | null,
): ControlGap {
  if (control === "none")
    return { level: null, gap: null, multipleOfSwing: null, note: "" }
  const level = controls[control][output] as number
  if (!Number.isFinite(level))
    return {
      level: null,
      gap: null,
      multipleOfSwing: null,
      note:
        control === "C1"
          ? "datasheet, not modelled"
          : "not modelled for this control",
    }
  const gap = table.live[output] - level
  const av = a === null ? undefined : table.vars.find((v) => v.key === a)
  const swing = av && !av.unavailable ? av.cells[output].swing : 0
  return {
    level,
    gap,
    multipleOfSwing: Math.abs(swing) > 1e-12 ? gap / Math.abs(swing) : null,
    note:
      control === "C1"
        ? "datasheet product (a US product), initial values, no ageing"
        : "bare aluminium, modelled",
  }
}
