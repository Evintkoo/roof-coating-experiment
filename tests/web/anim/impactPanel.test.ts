// Plan 10 Task 6 (H1, H3, H5, H8, F2): the Impact panel in real Chrome on the real worker pool.
import { afterAll, beforeAll, expect, test } from "bun:test"
import { computeImpact } from "../../../src/core/anim/impact"
import { sweepVariables } from "../../../src/core/anim/sweep"
import { LIVE_SEED, N_LIVE } from "../../../src/web/liveState"
import { type Panel8, startPanel8 } from "../../support/panel8Page"

let h: Panel8
beforeAll(async () => {
  h = await startPanel8()
}, 180000)
afterAll(async () => {
  await h?.close()
}, 60000)

test("tableEqualsTheDirectComputationAndShowsNineRows", async () => {
  const p = await h.open()
  await p.evaluate(() => window.IP.setOpen(true))
  expect(await p.evaluate(() => window.IP.compute())).toBe("done")
  const got = await p.evaluate(() => window.IP.table())
  const vars = sweepVariables(h.ctx.ranges, h.ctx.weather).filter(
    (v) => v.group === "design",
  )
  const direct = computeImpact(h.ctx, h.live, vars, 32, LIVE_SEED)
  expect(got?.vars.length).toBe(9)
  for (const [i, v] of direct.vars.entries()) {
    const g = got?.vars[i]
    expect(g?.key).toBe(v.key)
    expect(
      Math.abs((g?.cells.t_max_c.swing as number) - v.cells.t_max_c.swing),
    ).toBeLessThan(1e-9)
    expect(
      Math.abs((g?.cells.r_solar.swing as number) - v.cells.r_solar.swing),
    ).toBeLessThan(1e-9)
  }
  expect(
    await p.evaluate(
      () =>
        document.querySelectorAll(
          '[data-anim="impact-tornado"] button[data-var]',
        ).length,
    ),
  ).toBe(9)
  expect(
    await p.evaluate(
      () =>
        document.querySelectorAll('[data-anim="impact-fan"] path[data-var]')
          .length,
    ),
  ).toBe(9)
}, 240000)

test("pinningAndRefusingTheSameVariableForAAndB", async () => {
  const p = await h.open()
  await p.evaluate(() => window.IP.setOpen(true))
  await p.evaluate(() => window.IP.compute())
  const first = await p.evaluate(
    () =>
      (
        document.querySelector(
          '[data-anim="impact-tornado"] button[data-var]',
        ) as HTMLElement
      ).dataset.var as string,
  )
  await p.click(`[data-anim="impact-tornado"] button[data-var="${first}"]`)
  expect(await p.evaluate(() => window.IP.state().selection.a)).toBe(first)
  await p.selectOption('[data-anim="impact-b"]', first)
  expect(await p.evaluate(() => window.IP.state().selection.b)).toBeNull()
  expect(await p.textContent('[data-anim="impact-message"]')).toContain(
    "must be different",
  )
}, 240000)

test("playingMovesOnlyTheCursorAndNeverRecomputes", async () => {
  const p = await h.open()
  await p.evaluate(() => window.IP.setOpen(true))
  await p.evaluate(() => window.IP.compute())
  const before = await p.evaluate(
    () => window.LOG.filter((l) => l.includes("impact.compute.start")).length,
  )
  await p.evaluate(() => window.IP.play())
  await p.evaluate(() => window.IP.seek(0.5))
  expect(await p.evaluate(() => window.IP.state().cursor)).toBeCloseTo(0.5, 5)
  await p.evaluate(() => window.IP.pause())
  expect(
    await p.evaluate(
      () => window.LOG.filter((l) => l.includes("impact.compute.start")).length,
    ),
  ).toBe(before)
}, 240000)

test("aChangedLiveInputMarksTheTableStale", async () => {
  const p = await h.open()
  await p.evaluate(() => window.IP.setOpen(true))
  await p.evaluate(() => window.IP.compute())
  await p.evaluate(() => {
    const x = structuredClone(window.LIVE)
    x.ph = x.ph + 0.1
    window.A8.setLive(x)
  })
  expect(await p.evaluate(() => window.IP.state().state)).toBe("stale")
}, 240000)

test("reducedMotionNeverAutoPlaysF7", async () => {
  const p = await h.open({ reduced: true })
  await p.evaluate(() => window.IP.setOpen(true))
  expect(await p.evaluate(() => window.IP.compute())).toBe("done")
  expect(await p.evaluate(() => window.IP.state().playing)).toBe(false)
  expect(await p.evaluate(() => window.IP.state().cursor)).toBe(0)
}, 240000)

test("aKilledWorkerNeverLeavesTheViewComputingF2", async () => {
  const p = await h.open()
  await p.evaluate(() => window.IP.setOpen(true))
  const r = await p.evaluate(async () => {
    const run = window.IP.compute()
    await new Promise((x) => setTimeout(x, 300))
    window.IP.killLane(0)
    return run
  })
  expect(["done", "failed"]).toContain(r)
  const st = await p.evaluate(() => window.IP.state().state)
  expect(["ready", "error"]).toContain(st)
  if (st === "ready") {
    const t = await p.evaluate(() => window.IP.table())
    for (const v of t?.vars ?? [])
      if (!v.unavailable)
        expect(v.value.every((x) => Number.isFinite(x))).toBe(true)
  }
}, 240000)

// H3 (plan 10): the table does not depend on the number of workers: 1, 2 and 4 workers give byte-equal JSON.
test("tableIsByteEqualWithOneTwoAndFourWorkersH3", async () => {
  const json: string[] = []
  for (const n of [1, 2, 4]) {
    const p = await h.open({ impactWorkers: n })
    await p.evaluate(() => window.IP.setOpen(true))
    expect(await p.evaluate(() => window.IP.compute())).toBe("done")
    expect(await p.evaluate(() => window.IP.poolStats()?.created)).toBe(n)
    json.push(await p.evaluate(() => JSON.stringify(window.IP.table())))
    await p.close()
  }
  expect(json[1]).toBe(json[0] as string)
  expect(json[2]).toBe(json[0] as string)
}, 900000)

// H7 / NFR-1 (plan 10): a table update takes at most T_impact_ms, the median of 9 recomputes in Chrome on the real pool. FROZEN once on
// 2026-12-03 from the plan's own target ("about 1 s", `plans/01-digital/10-...md` section "What the operator does"); the first real run
// measured a median of 231 ms (runs 222 to 298 ms) at machine load 70 on 10 cores, so a quiet machine is at least as fast.
const T_IMPACT_MS = 1000
test("tableUpdateMedianStaysUnderTheFrozenTimeH7", async () => {
  const p = await h.open()
  await p.evaluate(() => window.IP.setOpen(true))
  await p.evaluate(() => window.IP.compute()) // the pool starts here, outside the timing
  const ms: number[] = []
  for (let i = 0; i < 9; i++)
    ms.push(
      await p.evaluate(async () => {
        const a = performance.now()
        await window.IP.compute()
        return performance.now() - a
      }),
    )
  ms.sort((a, b) => a - b)
  console.log(
    `impact table update: median ${ms[4]?.toFixed(0)} ms (min ${ms[0]?.toFixed(0)}, max ${ms[8]?.toFixed(0)}), frozen ${T_IMPACT_MS}`,
  )
  expect(ms[4] as number).toBeLessThan(T_IMPACT_MS)
}, 240000)

// F-D1 (plan 11): one variable whose model call fails shows "unavailable"; the other eight rows and curves are complete.
test("aFailedPointShowsUnavailableAndTheOthersStayFD1", async () => {
  const p = await h.open({ impactBroken: "midcoat_dft_um" })
  await p.evaluate(() => window.IP.setOpen(true))
  expect(await p.evaluate(() => window.IP.compute())).toBe("done")
  const states = await p.evaluate(() =>
    [
      ...document.querySelectorAll(
        '[data-anim="impact-tornado"] button[data-var]',
      ),
    ].map(
      (b) =>
        `${(b as HTMLElement).dataset.var}:${(b as HTMLElement).dataset.state}`,
    ),
  )
  expect(states.filter((s) => s.endsWith(":unavailable"))).toEqual([
    "midcoat_dft_um:unavailable",
  ])
  expect(states.filter((s) => s.endsWith(":ready")).length).toBe(8)
  expect(
    await p.evaluate(
      () =>
        document.querySelectorAll('[data-anim="impact-fan"] path[data-var]')
          .length,
    ),
  ).toBe(8)
  const fails = await p.evaluate(() =>
    window.LOG.filter((l) => l.includes("impact.failed")),
  )
  expect(fails.length).toBe(1)
  expect(fails[0]).toContain("midcoat_dft_um")
})

// impact events carry keys and counts only (plan 11 logging section).
test("impactEventsCarryKeysAndCountsOnly", async () => {
  const p = await h.open()
  await p.evaluate(() => window.IP.setOpen(true))
  await p.evaluate(() => window.IP.compute())
  const lines = await p.evaluate(() =>
    window.LOG.filter((l) => l.includes("impact.")),
  )
  expect(lines.length).toBeGreaterThan(1)
  for (const l of lines) {
    const j = JSON.parse(l.slice(l.indexOf("{")))
    for (const [k, v] of Object.entries(j)) {
      expect(["string", "number", "boolean"]).toContain(typeof v)
      expect(k).not.toMatch(/recipe|inputs|design|value|path|file/i)
    }
  }
}, 240000)

// A live result that arrives while the table computes, with the inputs unchanged, must not cancel the run (it did: the tab stayed stale).
test("unchangedLiveInputsDoNotCancelARunningComputeRace", async () => {
  const p = await h.open()
  await p.evaluate(() => window.IP.setOpen(true))
  const r = await p.evaluate(async () => {
    const run = window.IP.compute()
    window.A8.setLive(structuredClone(window.LIVE))
    return run
  })
  expect(r).toBe("done")
  expect(await p.evaluate(() => window.IP.state().state)).toBe("ready")
}, 240000)
