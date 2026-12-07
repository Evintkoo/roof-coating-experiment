// Report sheet R43: the Impact tab. Choose an output, pin variables A and B, choose a control, play the cursor along the shared
// axis and read what moved. Markup only; src/web/anim/impactPanel.ts computes the table on the worker pool and draws the chart slots.
import { IMPACT_OUTPUTS } from "../../../core/anim/impact"
import { CONTROLS } from "../../../core/anim/impactSelect"
import { OUTPUT_WORDS } from "../../../core/anim/impactWords"
import {
  IMPACT_STATE_WORDS,
  IMPACT_STATES,
  type ImpactState,
} from "../../impactState"
import { unitText } from "../../liveState"
import { badge } from "../atoms/badge"
import { button } from "../atoms/button"
import { scrubber } from "../atoms/scrubber"
import { type Speed, speedSelect } from "../atoms/speedSelect"
import { buildError, esc, oneOf, tag } from "../html"
import { computingIndicator } from "../molecules/computingIndicator"
import { HONESTY_LABEL } from "./watchDay"

export const IMPACT_NOTE =
  "Each ingredient is moved alone across its range, one variable at a time, with every other input at the live simulator's values, so interactions between ingredients are not shown. Initial values only: ageing is not shown. Cost is in relative cost units. Corrosion, delamination, water contact angle, rain noise change (coating stack and underside damping coat) and cost are proxies. Intervals, where shown, are parameter uncertainty only."
export const CONTROL_WORDS: Record<(typeof CONTROLS)[number], string> = {
  none: "No control",
  C0: "C0, bare aluminium",
  C1: "C1, commercial datasheet product",
}

export type WatchImpactProps = {
  variables: readonly { key: string; label: string; unit: string }[]
  state: ImpactState
  speed?: Speed
  id?: string
}

export function watchImpact(p: WatchImpactProps): string {
  const state = oneOf("WatchImpact", IMPACT_STATES, p.state)
  if (p.variables.length === 0)
    return buildError(
      "WatchImpact",
      "the impact view needs at least one variable",
    )
  for (const v of p.variables)
    if (!/^[a-z][a-z0-9_]*$/.test(v.key))
      return buildError(
        "WatchImpact",
        "variable keys must be plain identifiers",
      )
  const opt = (value: string, text: string): string =>
    tag("option", { value }, esc(text))
  const outputs = IMPACT_OUTPUTS.map((o) => opt(o, OUTPUT_WORDS[o])).join("")
  const vars =
    opt("", "None") +
    p.variables
      .map((v) => {
        const u = unitText(v.unit)
        return opt(v.key, `${v.label}${u ? ` (${u})` : ""}`)
      })
      .join("")
  const controls = CONTROLS.map((c) => opt(c, CONTROL_WORDS[c])).join("")
  const sel = (anim: string, label: string, opts: string): string =>
    `<label class="tv-speed"><span class="tv-speed__label">${esc(label)}</span><select class="tv-speed__select" data-anim="${anim}">${opts}</select></label>`
  const play = button({ label: "Play", variant: "primary" }).replace(
    "<button ",
    '<button data-anim="impact-play" ',
  )
  const recompute = button({ label: "Recompute", variant: "ghost" }).replace(
    "<button ",
    '<button data-anim="impact-recompute" ',
  )
  return tag(
    "div",
    {
      class: "tv-watchimpact",
      id: p.id,
      role: "group",
      "aria-label": "Effect of each ingredient on one output",
      "data-watch-impact": true,
      "data-state": state,
    },
    `<div class="tv-watchimpact__label">${badge({ tone: "neutral", label: HONESTY_LABEL })}</div>` +
      `<div class="tv-watchimpact__controls">${sel("impact-output", "Output", outputs)}${sel("impact-a", "Variable A", vars)}${sel("impact-b", "Variable B", vars)}${sel("impact-control", "Control", controls)}</div>` +
      `<div class="tv-watchimpact__controls">${play}${scrubber({ value: 0, label: "Position along each variable's range, low to high" }).replace('data-anim="scrub"', 'data-anim="impact-scrub"')}${speedSelect({ value: p.speed ?? 1 }).replace('data-anim="speed"', 'data-anim="impact-speed"')}${computingIndicator({ state: state === "running" ? "busy" : "idle" }).replace('data-anim="computing"', 'data-anim="impact-computing"')}${recompute}</div>` +
      `<p class="tv-watchimpact__status" role="status" aria-live="polite" data-anim="impact-status">${esc(IMPACT_STATE_WORDS[state])}</p>` +
      `<p class="tv-watchimpact__message" role="alert" data-anim="impact-message" hidden></p>` +
      `<div class="tv-watchimpact__stage"><div class="tv-watchimpact__tornado" data-anim="impact-tornado"></div><div class="tv-watchimpact__fan" data-anim="impact-fan"></div></div>` +
      `<div class="tv-watchimpact__words" data-anim="impact-words"></div>` +
      `<p class="tv-watchimpact__readout" data-anim="impact-readout"></p><p class="tv-watchimpact__gap" data-anim="impact-gap"></p>` +
      `<p class="page-hint">${esc(IMPACT_NOTE)}</p>`,
  )
}
