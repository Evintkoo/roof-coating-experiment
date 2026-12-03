// Plan 10 Task 6: the pure view model of the Impact tab (table + selection -> tornado rows, fan curves, readout).
import { beforeAll, expect, test } from "bun:test"
import { computeImpact, type ImpactTable } from "../../src/core/anim/impact"
import { initialSelection, select } from "../../src/core/anim/impactSelect"
import { sweepVariables } from "../../src/core/anim/sweep"
import {
  IMPACT_EVENTS,
  IMPACT_STATE_WORDS,
  readoutText,
  toCurves,
  toRows,
} from "../../src/web/impactState"
import { defaultLiveState, LIVE_SEED } from "../../src/web/liveState"
import { testCtx } from "../support/dayData"

let table: ImpactTable
beforeAll(async () => {
  const ctx = await testCtx()
  const vars = sweepVariables(ctx.ranges, ctx.weather).filter(
    (v) => v.group === "design",
  )
  table = computeImpact(
    ctx,
    defaultLiveState(ctx.ranges, ctx.weather).inputs,
    vars,
    1,
    LIVE_SEED,
  )
})

test("rowsAreTheNineVariablesInRankOrderWithPins", () => {
  let s = initialSelection()
  s = select(s, { type: "a", key: table.vars[2]?.key as string }, table)
  const rows = toRows(table, s)
  expect(rows.length).toBe(9)
  const swings = rows
    .filter((r) => !r.unavailable)
    .map((r) => Math.abs(r.swing))
  expect(swings).toEqual([...swings].sort((a, b) => b - a))
  expect(rows.filter((r) => r.pinned === "a").length).toBe(1)
})

test("curvesAreDeltasFromTheLiveValueOnTheSharedAxis", () => {
  const cs = toCurves(table, "r_solar", initialSelection())
  expect(cs.length).toBe(9)
  for (const c of cs) {
    expect(c.s[0]).toBe(0)
    expect(c.s[c.s.length - 1]).toBe(1)
    const v = table.vars.find((x) => x.key === c.key)
    const i = (v?.value ?? []).findIndex((x) => x === v?.live)
    expect(c.dy[i]).toBeCloseTo(0, 12)
  }
})

test("readoutNamesRealValuesAndUnitsAtTheCursor", () => {
  const t = readoutText(table, initialSelection(), 0.5)
  expect(t).toContain("Model output, not a measurement")
  expect(t.length).toBeGreaterThan(40)
})

test("wordsAndEventsAreClosedSets", () => {
  expect(Object.keys(IMPACT_STATE_WORDS).sort()).toEqual([
    "error",
    "idle",
    "ready",
    "running",
    "stale",
  ])
  expect([...IMPACT_EVENTS]).toEqual([
    "impact.compute.start",
    "impact.compute.done",
    "impact.select",
    "impact.failed",
  ])
})
