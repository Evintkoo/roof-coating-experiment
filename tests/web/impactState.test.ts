// Plan 10 Task 6: the pure view model of the Impact tab (table + selection -> tornado rows, fan curves, readout).
import { beforeAll, expect, test } from "bun:test"
import {
  computeImpact,
  IMPACT_OUTPUTS,
  type ImpactTable,
} from "../../src/core/anim/impact"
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

// H6 (plan 10): the words the page builds from the table (rows, readout, sentences) never overclaim.
test("noBuiltTextOverclaimsH6", async () => {
  const { OVERCLAIM_PATTERN } = await import("../../src/core/report/outline")
  const { describeAll } = await import("../../src/core/anim/impactWords")
  let s = initialSelection()
  s = select(s, { type: "a", key: table.vars[0]?.key as string }, table)
  const texts = [
    readoutText(table, s, 0.3),
    ...toRows(table, s).map((r) => `${r.label} ${r.word}`),
    ...IMPACT_OUTPUTS.flatMap((o) =>
      describeAll(table, o).map((w) => w.sentence),
    ),
  ]
  for (const t of texts) expect(t).not.toMatch(OVERCLAIM_PATTERN)
  expect(OVERCLAIM_PATTERN.test("the best ingredient")).toBe(true)
})

// H5 (plan 10): a curve on the fan is the variable's own sweep minus its live value; the SVG path inverts to the data within the
// pixel rounding of the path (two decimals), and the data itself equals y(s) - y(live) exactly.
test("fanPathInvertsToTheVariablesOwnSweepH5", async () => {
  const { impactFan } = await import(
    "../../src/web/design/molecules/impactChart"
  )
  const o = "t_max_c" as const
  const curves = toCurves(table, o, initialSelection())
  const html = impactFan({
    curves,
    cursor: 0,
    control: null,
    unit: "K",
    title: "t",
    output: o,
    proxy: false,
  })
  const ymin = Number(html.match(/data-ymin="([^"]+)"/)?.[1])
  const ymax = Number(html.match(/data-ymax="([^"]+)"/)?.[1])
  const H = 200,
    T = 22,
    B = 34
  for (const c of curves) {
    const d =
      html.match(new RegExp(`data-var="${c.key}" d="([^"]+)"`))?.[1] ?? ""
    const ys = [...d.matchAll(/[ML][\d.-]+ ([\d.-]+)/g)].map((m) =>
      Number(m[1]),
    )
    expect(ys.length).toBe(c.dy.length)
    ys.forEach((py, i) => {
      const back = ymin + (1 - (py - T) / (H - T - B)) * (ymax - ymin)
      expect(Math.abs(back - (c.dy[i] as number))).toBeLessThan(0.01)
    })
    const v = table.vars.find((x) => x.key === c.key)
    c.dy.forEach((y, i) => {
      expect(y).toBe((v?.y[o][i] as number) - table.live[o])
    })
  }
})

// F-E1 (plan 11): the H5 check can fail. The same path checked against data shifted by 10 times the tolerance must be refused.
test("injectedErrorFailsTheCheckFE1", async () => {
  const { impactFan } = await import(
    "../../src/web/design/molecules/impactChart"
  )
  const o = "t_max_c" as const
  const curves = toCurves(table, o, initialSelection())
  const html = impactFan({
    curves,
    cursor: 0,
    control: null,
    unit: "K",
    title: "t",
    output: o,
    proxy: false,
  })
  const ymin = Number(html.match(/data-ymin="([^"]+)"/)?.[1])
  const ymax = Number(html.match(/data-ymax="([^"]+)"/)?.[1])
  const c = curves[0] as (typeof curves)[number]
  const d = html.match(new RegExp(`data-var="${c.key}" d="([^"]+)"`))?.[1] ?? ""
  const ys = [...d.matchAll(/[ML][\d.-]+ ([\d.-]+)/g)].map((m) => Number(m[1]))
  const err = (shift: number): number =>
    Math.max(
      ...ys.map((py, i) => {
        const back = ymin + (1 - (py - 22) / (200 - 22 - 34)) * (ymax - ymin)
        return Math.abs(back - ((c.dy[i] as number) + shift))
      }),
    )
  expect(err(0)).toBeLessThan(0.01)
  expect(err(0.1)).toBeGreaterThan(0.01)
})
