// Plan 10 FR-9: the high-level reading level of the impact table, as sentences built from table cells only. Pure.
// Nothing here can say more than the table holds: the only numbers are the rank and the count, and every sentence ends with the
// honesty label. The technical level shows the same cells as numbers (src/web), so the two cannot disagree (H9).

import {
  type ImpactCell,
  type ImpactOutput,
  type ImpactTable,
  rankByImpact,
} from "./impact"

/** T_share_bands (plan 10, decision D6, frozen): below `hardly` "hardly moves", below `moves` "moves", else "moves most". */
export const SHARE_BANDS = { hardly: 0.05, moves: 0.2 } as const

/** The output in plain words; proxies and the cost unit are named where the number would otherwise read as a measurement. */
export const OUTPUT_WORDS: Record<ImpactOutput, string> = {
  r_solar: "solar reflectance",
  t_max_c: "peak surface temperature",
  q_in_mean_w_m2: "mean heat flow into the building",
  corrosion_risk: "corrosion index (proxy)",
  delam_proxy: "delamination index (proxy)",
  cost_proxy: "relative cost index (not IDR)",
  wetting_theta_deg: "water contact angle (proxy)",
  rain_noise_change_db:
    "rain noise change against the bare sheet, coating stack plus the underside damping coat when one is set (proxy, negative = quieter)",
}

export const bandWord = (share: number): string =>
  share < SHARE_BANDS.hardly
    ? "hardly moves"
    : share < SHARE_BANDS.moves
      ? "moves"
      : "moves most"

/** One plain sentence for one variable and one output. `rank` is 1-based among `n` available variables. */
export function describeVariable(
  cell: ImpactCell,
  rank: number,
  n: number,
  label: string,
  output: ImpactOutput,
): string {
  const out = OUTPUT_WORDS[output]
  const label0 = label
  const end = " Model output, not a measurement."
  if (cell.direction === "flat")
    return `${label0} has no effect in the model on ${out} (rank ${rank} of ${n}).${end}`
  const verb = cell.direction === "up" ? "raises" : "lowers"
  const turn = cell.monotone ? "" : " but turns around inside its range"
  return `${label0} ${bandWord(cell.share)} the ${out} (rank ${rank} of ${n}): raising it ${verb} the ${out}${turn}.${end}`
}

export type WordRow = { key: string; rank: number; sentence: string }

/** The sentences of every available variable for one output, in the tornado's order, each numbered. */
export function describeAll(t: ImpactTable, output: ImpactOutput): WordRow[] {
  const ranked = rankByImpact(t, output)
  return ranked.map((v, i) => ({
    key: v.key,
    rank: i + 1,
    sentence: `${i + 1}. ${describeVariable(v.cells[output], i + 1, ranked.length, v.label, output)}`,
  }))
}
