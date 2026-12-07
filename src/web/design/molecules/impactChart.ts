// Report sheet R42: the effect of each ingredient variable on one output, drawn two ways from one table. The tornado has one button row
// per variable, ordered by the caller; the fan draws one curve per variable on a shared axis (the position in the variable's own range,
// low to high, against the change of the output from its live value) with a cursor. Plain words show at both reading levels, the
// figures only at the technical level. Every number and curve declares its data source.
import { IMPACT_OUTPUTS, type ImpactOutput } from "../../../core/anim/impact"
import { buildError, esc, finite, oneOf, svgTag, tag } from "../html"
import { proxyBadge } from "./proxyBadge"

export const IMPACT_FAN_W = 360
export const IMPACT_FAN_H = 200
const L = 48
const R = 10
const T = 22
const B = 34
const f = (n: number): string => String(Math.round(n * 100) / 100)
const num = (v: number): string => String(Number(v.toPrecision(3)))
const C = "ImpactChart"

export const OUTPUT_UNIT: Record<ImpactOutput, string> = {
  r_solar: "",
  t_max_c: "K",
  q_in_mean_w_m2: "W/m²",
  corrosion_risk: "",
  delam_proxy: "",
  cost_proxy: "units",
  wetting_theta_deg: "°",
  rain_noise_change_db: "dB",
}
export const HONESTY = "Model output, not a measurement"
/** Plan 11 FR-9: what the rain-noise output leaves out, printed under its chart. */
export const RAIN_NOISE_LIMITS =
  "Rain noise: the coating stack plus the underside damping coat when one is set (none by default). Coating stiffness and loss factor change with temperature and frequency and one value is used. An underside layer would change heat to the ceiling, which is not modelled. Change against the bare sheet, not dB(A), no interval."
export const NO_CONTROL_TEXT = "datasheet, not modelled"
export const PINS = ["a", "b"] as const
export type Pin = (typeof PINS)[number]

export type ImpactRow = {
  key: string
  label: string
  unit: string
  /** Output at the top of the variable's range minus output at the bottom, in output units. */
  swing: number
  word: string
  share: number
  elasticity: number
  /** Position of an interior extremum in the variable's own units, or null. */
  extremum: number | null
  pinned: Pin | null
  unavailable: boolean
}
export type ImpactCurve = {
  key: string
  label: string
  unit: string
  min: number
  max: number
  /** Normalised position 0..1 along the range. */
  s: readonly number[]
  /** Output minus its live value. */
  dy: readonly number[]
  pinned: Pin | null
}

const ident = (k: unknown): string => {
  if (typeof k !== "string" || !/^[a-z][a-z0-9_]*$/.test(k))
    return buildError(C, "variable keys must be plain identifiers")
  return k
}
const signed = (v: number): string =>
  `${v > 0 ? "+" : v < 0 ? "−" : ""}${num(Math.abs(v))}`

export function impactTornado(p: {
  rows: readonly ImpactRow[]
  output: string
}): string {
  const output = oneOf(C, IMPACT_OUTPUTS, p.output)
  if (p.rows.length === 0)
    return buildError(C, "a tornado needs at least one row")
  const unit = OUTPUT_UNIT[output]
  let maxAbs = 0
  for (const r of p.rows) {
    ident(r.key)
    if (r.unavailable) continue
    for (const [n, v] of [
      ["swing", r.swing],
      ["share", r.share],
      ["elasticity", r.elasticity],
    ] as const)
      finite(C, n, v)
    maxAbs = Math.max(maxAbs, Math.abs(r.swing))
  }
  const items = p.rows
    .map((r) => {
      const src = `impact:${output}:${r.key}`
      let bar = ""
      let words = ""
      let figs = ""
      if (r.unavailable) {
        words = "unavailable"
        figs = "the model refused a point of this range"
      } else if (r.swing === 0 && r.share === 0) {
        words = "no effect in the model"
        figs = `swing 0${unit ? ` ${unit}` : ""}`
      } else {
        const w = maxAbs > 0 ? (Math.abs(r.swing) / maxAbs) * 50 : 0
        const x = r.swing >= 0 ? 50 : 50 - w
        bar = svgTag(
          {
            class: "tv-impact__bar",
            viewBox: "0 0 100 10",
            preserveAspectRatio: "none",
            "aria-hidden": "true",
          },
          `<line class="tv-impact__zero" x1="50" x2="50" y1="0" y2="10"/><rect class="tv-impact__fill tv-impact__fill--${r.swing >= 0 ? "up" : "down"}" data-source="${src}:swing" x="${f(x)}" y="2" width="${f(w)}" height="6"/>`,
        )
        words = r.word
        figs = `swing ${signed(r.swing)}${unit ? ` ${unit}` : ""} · share ${num(r.share * 100)} % · elasticity ${signed(r.elasticity)}${r.extremum !== null ? ` · extremum near ${num(r.extremum)}${r.unit ? ` ${r.unit}` : ""}` : ""}`
      }
      const pin = r.pinned
        ? ` <span class="tv-impact__pin">${r.pinned.toUpperCase()}</span>`
        : ""
      return tag(
        "li",
        { class: "tv-impact__item" },
        tag(
          "button",
          {
            type: "button",
            class: "tv-impact__row",
            "data-var": r.key,
            "data-source": src,
            "aria-pressed": r.pinned !== null,
            "data-state": r.unavailable ? "unavailable" : "ready",
          },
          `<span class="tv-impact__name">${esc(r.label)}${pin}</span>${bar}<span class="tv-impact__word">${esc(words)}</span><span class="tv-impact__figs">${esc(figs)}</span>`,
        ),
      )
    })
    .join("")
  return tag(
    "ol",
    {
      class: "tv-impact__tornado",
      "aria-label": `Effect of each ingredient on the output. ${HONESTY}.`,
    },
    items,
  )
}

export type ImpactControl = { label: string; dy: number }
export type ImpactFanProps = {
  curves: readonly ImpactCurve[]
  /** Cursor position 0..1 on the shared axis. */
  cursor: number
  control: ImpactControl | null
  unit: string
  title: string
  output: string
  proxy: boolean
}

export function impactFan(p: ImpactFanProps): string {
  const output = oneOf(C, IMPACT_OUTPUTS, p.output)
  const cursor = finite(C, "cursor", p.cursor)
  if (p.curves.length === 0)
    return buildError(C, "a fan needs at least one curve")
  let lo = 0
  let hi = 0
  for (const c of p.curves) {
    ident(c.key)
    if (c.s.length < 2 || c.dy.length !== c.s.length)
      return buildError(C, "each curve needs matching positions and values")
    for (const v of c.s) finite(C, "s", v)
    for (const v of c.dy) {
      if (typeof v !== "number" || Number.isNaN(v))
        return buildError(C, "curve values must not be NaN")
      if (Number.isFinite(v)) {
        lo = Math.min(lo, v)
        hi = Math.max(hi, v)
      }
    }
  }
  const ctlOk = p.control !== null && Number.isFinite(p.control.dy)
  if (p.control && ctlOk) {
    lo = Math.min(lo, p.control.dy)
    hi = Math.max(hi, p.control.dy)
  }
  if (!(hi > lo)) {
    lo -= 0.5
    hi += 0.5
  }
  const pad = (hi - lo) * 0.08
  const yMin = lo - pad
  const yMax = hi + pad
  const gx = (v: number): number => L + v * (IMPACT_FAN_W - L - R)
  const gy = (v: number): number =>
    T + (1 - (v - yMin) / (yMax - yMin)) * (IMPACT_FAN_H - T - B)
  const paths = p.curves
    .map((c, i) => {
      let d = ""
      let pen = false
      c.dy.forEach((y, k) => {
        if (!Number.isFinite(y)) {
          pen = false
          return
        }
        d += `${pen ? "L" : "M"}${f(gx(c.s[k] as number))} ${f(gy(y))}`
        pen = true
      })
      const real = `${num(c.min)} to ${num(c.max)}${c.unit ? ` ${c.unit}` : ""}`
      const pin = c.pinned ? ` tv-impact__curve--${c.pinned}` : ""
      return `<path class="tv-impact__curve tv-impact__curve--d${i % 9}${pin}" data-source="impact:${output}:${c.key}" data-var="${c.key}" d="${d}"><title>${esc(c.label)}, ${esc(real)}</title></path>`
    })
    .join("")
  const zero = `<line class="tv-impact__grid" x1="${L}" x2="${IMPACT_FAN_W - R}" y1="${f(gy(0))}" y2="${f(gy(0))}"/>`
  const ticks = [yMin, 0, yMax]
    .map(
      (v) =>
        `<text class="tv-impact__tick" x="${L - 4}" y="${f(gy(v) + 4)}" text-anchor="end">${num(v)}</text>`,
    )
    .join("")
  const xt = ["low", "range of each variable", "high"]
    .map(
      (t, i) =>
        `<text class="tv-impact__tick" x="${f(gx(i / 2))}" y="${IMPACT_FAN_H - 8}" text-anchor="${["start", "middle", "end"][i]}">${t}</text>`,
    )
    .join("")
  const cx = f(gx(Math.min(1, Math.max(0, cursor))))
  const control =
    p.control && ctlOk
      ? `<line class="tv-impact__control" data-source="impact:${output}:control" x1="${L}" x2="${IMPACT_FAN_W - R}" y1="${f(gy(p.control.dy))}" y2="${f(gy(p.control.dy))}"><title>${esc(p.control.label)}</title></line>`
      : ""
  const svg = svgTag(
    {
      class: "tv-impact",
      viewBox: `0 0 ${IMPACT_FAN_W} ${IMPACT_FAN_H}`,
      role: "img",
      "aria-label": `${p.title}: change from the live value for each ingredient variable across its range, low to high`,
      "data-impact-fan": output,
      "data-ymin": f(yMin),
      "data-ymax": f(yMax),
    },
    `${zero}${ticks}${xt}<text class="tv-impact__title" x="${L}" y="${T - 8}">${esc(p.title)}${p.unit ? ` (change, ${esc(p.unit)})` : " (change)"}</text>${paths}${control}<line class="tv-impact__cursor" data-source="clock:impact" x1="${cx}" x2="${cx}" y1="${T}" y2="${IMPACT_FAN_H - B}"/>`,
  )
  const notes: string[] = [HONESTY]
  if (output === "rain_noise_change_db") notes.push(RAIN_NOISE_LIMITS)
  if (p.control && !ctlOk) notes.push(`${p.control.label}: ${NO_CONTROL_TEXT}`)
  return tag(
    "figure",
    { class: "tv-impact-frame", "data-output": output },
    svg +
      tag(
        "figcaption",
        { class: "tv-impact__legend" },
        `${p.proxy ? proxyBadge({ tone: "proxy" }) : ""}${notes.map((x) => `<span class="tv-impact__note">${esc(x)}</span>`).join("")}`,
      ),
  )
}
