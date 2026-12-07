import { beforeAll, expect, test } from "bun:test"
import {
  computeImpact,
  IMPACT_OUTPUTS,
  type ImpactCell,
  type ImpactTable,
  rankByImpact,
} from "../../../src/core/anim/impact"
import {
  bandWord,
  describeAll,
  describeVariable,
  OUTPUT_WORDS,
  SHARE_BANDS,
} from "../../../src/core/anim/impactWords"
import { type SweepVar, sweepVariables } from "../../../src/core/anim/sweep"
import type { ModelContext } from "../../../src/core/pipeline/context"
import type { LiveInputs } from "../../../src/core/pipeline/live"
import { defaultLiveState, LIVE_SEED } from "../../../src/web/liveState"
import { testCtx } from "../../support/dayData"

let table: ImpactTable
beforeAll(async () => {
  const ctx: ModelContext = await testCtx()
  const base: LiveInputs = defaultLiveState(ctx.ranges, ctx.weather).inputs
  const vars: SweepVar[] = sweepVariables(ctx.ranges, ctx.weather).filter(
    (v) => v.group === "design",
  )
  table = computeImpact(ctx, base, vars, 1, LIVE_SEED)
})

const cell = (over: Partial<ImpactCell>): ImpactCell => ({
  swing: 1,
  share: 0.3,
  elasticity: 0.1,
  direction: "up",
  monotone: true,
  extremum_at: null,
  ...over,
})
const FORBIDDEN = /recommend|best|proven|safe|guarantee|optimal/i

test("sizeWordsUseFrozenBands", () => {
  expect(SHARE_BANDS).toEqual({ hardly: 0.05, moves: 0.2 })
  expect(bandWord(0)).toBe("hardly moves")
  expect(bandWord(0.0499)).toBe("hardly moves")
  expect(bandWord(0.05)).toBe("moves")
  expect(bandWord(0.1999)).toBe("moves")
  expect(bandWord(0.2)).toBe("moves most")
  expect(bandWord(1)).toBe("moves most")
})

test("sentenceFromCellOnly", () => {
  const s = describeVariable(cell({}), 1, 9, "Midcoat PVC", "r_solar")
  expect(s).toContain("Midcoat PVC")
  expect(s).toContain(OUTPUT_WORDS.r_solar)
  expect(s).toContain("moves most")
  expect(s).toContain("raising it raises")
  expect(s).toMatch(/Model output, not a measurement/)
  // the only digits are the rank and the count
  expect(s.replace(/\b1 of 9\b/, "").match(/\d/g)).toBeNull()
  expect(s).not.toMatch(FORBIDDEN)
  const down = describeVariable(
    cell({ direction: "down" }),
    2,
    9,
    "X",
    "t_max_c",
  )
  expect(down).toContain("raising it lowers")
  const flat = describeVariable(
    cell({ direction: "flat", swing: 0, share: 0 }),
    9,
    9,
    "X",
    "cost_proxy",
  )
  expect(flat).toContain("no effect in the model")
  const turn = describeVariable(
    cell({ monotone: false, extremum_at: 0.3 }),
    3,
    9,
    "X",
    "delam_proxy",
  )
  expect(turn).toContain("turns around inside its range")
  expect(turn).not.toMatch(FORBIDDEN)
})

test("rankAndDirectionMatchTable", () => {
  for (const o of IMPACT_OUTPUTS) {
    const rows = describeAll(table, o)
    const ranked = rankByImpact(table, o)
    expect(rows.map((r) => r.key)).toEqual(ranked.map((v) => v.key))
    rows.forEach((r, i) => {
      expect(r.rank).toBe(i + 1)
      expect(r.sentence.startsWith(`${i + 1}. `)).toBe(true)
      const c = ranked[i]?.cells[o] as ImpactCell
      if (c.direction === "up")
        expect(r.sentence).toContain("raising it raises")
      if (c.direction === "down")
        expect(r.sentence).toContain("raising it lowers")
      if (c.direction === "flat") expect(r.sentence).toContain("no effect")
      expect(r.sentence).not.toMatch(FORBIDDEN)
    })
  }
})

test("everyOutputHasPlainWords", () => {
  for (const o of IMPACT_OUTPUTS)
    expect(OUTPUT_WORDS[o].length).toBeGreaterThan(3)
  expect(OUTPUT_WORDS.corrosion_risk).toContain("proxy")
  expect(OUTPUT_WORDS.delam_proxy).toContain("proxy")
  expect(OUTPUT_WORDS.cost_proxy).toContain("relative")
  expect(OUTPUT_WORDS.wetting_theta_deg).toContain("proxy")
  expect(OUTPUT_WORDS.rain_noise_change_db).toContain("proxy")
  expect(OUTPUT_WORDS.rain_noise_change_db).toContain(
    "underside damping coat when one is set",
  )
  expect(OUTPUT_WORDS.rain_noise_change_db).not.toMatch(FORBIDDEN)
})
