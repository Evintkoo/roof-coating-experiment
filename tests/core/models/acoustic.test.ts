import { afterEach, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { parse } from "yaml"
import { parseAcoustic } from "../../../src/core/config"
import { setEventSink } from "../../../src/core/events"
import {
  type Beam,
  beamsFromConfig,
  compositeEta,
  massAdjustedDb,
  rainNoiseChangeDb,
} from "../../../src/core/models/acoustic"
import { repoRoot } from "../../helpers"

/** H1 tolerance: the closed form is exact for a complex modulus (docs/spikes/plan-11.md Q1). Fixed, never edited. */
const T_ETA_REL = 1e-6

type Case = {
  sheet: Beam
  top: Beam | null
  under: Beam | null
  eta_c: number
}
const fixture = (await Bun.file(
  join(repoRoot, "tests/fixtures/oracle/acoustic.json"),
).json()) as { n_lamina: number; cases: Case[] }

const ac = parseAcoustic(
  parse(readFileSync(join(repoRoot, "configs", "acoustic.yaml"), "utf8")),
)

const beam = (hMm: number, eGpa: number, rho: number, eta: number): Beam => ({
  h_m: hMm / 1000,
  e_pa: eGpa * 1e9,
  rho,
  eta,
})

afterEach(() => setEventSink(null))

function exitOf(fn: () => unknown): number {
  try {
    fn()
  } catch (e) {
    return (e as { code: number }).code
  }
  throw new Error("expected a SpandekError")
}

test("bareSheetZero", () => {
  expect(rainNoiseChangeDb(0.001, 0.001)).toBe(0)
  const s = beam(0.5, 70, 2730, 0.001)
  expect(compositeEta(s, null, null)).toBeCloseTo(0.001, 15)
})

test("etaMatchesOracle", () => {
  expect(fixture.cases.length).toBe(200)
  expect(fixture.cases.some((c) => c.top && !c.under)).toBe(true)
  expect(fixture.cases.some((c) => !c.top && c.under)).toBe(true)
  expect(fixture.cases.some((c) => c.top && c.under)).toBe(true)
  expect(fixture.cases.some((c) => !c.top && !c.under)).toBe(true)
  for (const c of fixture.cases) {
    const got = compositeEta(c.sheet, c.top, c.under)
    expect(Math.abs(got - c.eta_c) / c.eta_c).toBeLessThan(T_ETA_REL)
  }
})

test("oracleDisagreesWhenInputWrong", () => {
  // F5: a wrong sheet modulus must be caught by the same comparison (a check that cannot fail proves nothing).
  const c = fixture.cases.find((x) => x.top && !x.under) as Case
  const wrong = { ...c.sheet, e_pa: (c.top as Beam).e_pa }
  const got = compositeEta(wrong, c.top, c.under)
  expect(Math.abs(got - c.eta_c) / c.eta_c).toBeGreaterThan(T_ETA_REL)
})

test("etaBoundedByLayerEta", () => {
  for (const c of fixture.cases) {
    const layers = [c.top, c.under].filter((l): l is Beam => l !== null)
    const got = compositeEta(c.sheet, c.top, c.under)
    expect(got).toBeGreaterThanOrEqual(c.sheet.eta * (1 - 1e-12))
    const hi = Math.max(c.sheet.eta, ...layers.map((l) => l.eta))
    expect(got).toBeLessThanOrEqual(hi * (1 + 1e-12))
  }
})

test("etaMonotoneInDampThickness", () => {
  let prev = 0
  for (let um = 0; um <= 3000; um += 50) {
    const { sheet, top, under } = beamsFromConfig(ac, 200, um)
    const e = compositeEta(sheet, top, under)
    expect(e).toBeGreaterThanOrEqual(prev)
    prev = e
  }
})

test("sameLossFactorEverywhereGivesZeroNotNaN", () => {
  // F6: when every layer has the sheet's own loss factor the composite equals it and the change is 0, not NaN.
  const s = beam(0.5, 70, 2730, 0.05)
  const t = beam(0.2, 0.03, 1500, 0.05)
  const u = beam(1, 0.03, 1300, 0.05)
  const e = compositeEta(s, t, u)
  expect(e).toBeCloseTo(0.05, 12)
  const db = rainNoiseChangeDb(s.eta, e)
  expect(Number.isNaN(db)).toBe(false)
  expect(db).toBeCloseTo(0, 9)
})

test("massReported", () => {
  for (const um of [1000, 3000]) {
    const { sheet, top, under } = beamsFromConfig(ac, 0, um)
    const head = rainNoiseChangeDb(sheet.eta, compositeEta(sheet, top, under))
    const withMass = massAdjustedDb(sheet, top, under)
    expect(Number.isFinite(head)).toBe(true)
    expect(Number.isFinite(withMass)).toBe(true)
    expect(head).toBeLessThan(0)
  }
})

test("damp thickness refused", () => {
  expect(exitOf(() => beamsFromConfig(ac, 200, -1))).toBe(4)
  expect(exitOf(() => beamsFromConfig(ac, 200, 3001))).toBe(4)
  expect(exitOf(() => beamsFromConfig(ac, -5, 0))).toBe(4)
  expect(exitOf(() => beamsFromConfig(ac, 200, Number.NaN))).toBe(4)
})

test("eta above one refused", () => {
  const s = beam(0.5, 70, 2730, 0.001)
  expect(exitOf(() => compositeEta(s, beam(0.2, 0.03, 1500, 1.5), null))).toBe(
    4,
  )
  expect(exitOf(() => rainNoiseChangeDb(0.001, 1.5))).toBe(4)
})

test("zero sheet refused", () => {
  expect(exitOf(() => compositeEta(beam(0, 70, 2730, 0.001), null, null))).toBe(
    4,
  )
  expect(
    exitOf(() => compositeEta(beam(0.5, 0, 2730, 0.001), null, null)),
  ).toBe(4)
})

test("bareSheetThroughConfigIsZero", () => {
  const { sheet, top, under } = beamsFromConfig(ac, 0, 0)
  expect(top).toBeNull()
  expect(under).toBeNull()
  expect(
    rainNoiseChangeDb(sheet.eta, compositeEta(sheet, top, under)),
  ).toBeCloseTo(0, 12)
})

test("failureEventNamesModelAndQuantityOnly", () => {
  // plan 11 logging: a refused input is one error event with numbers and names, no path, no raw error text
  const seen: {
    event: string
    level: string
    fields: Record<string, unknown>
  }[] = []
  setEventSink((event, level, fields) => seen.push({ event, level, fields }))
  expect(exitOf(() => beamsFromConfig(ac, 200, -1))).toBe(4)
  expect(seen.length).toBe(1)
  expect(seen[0]?.event).toBe("model.out_of_range")
  expect(seen[0]?.level).toBe("error")
  expect(seen[0]?.fields).toEqual({
    model: "acoustic",
    quantity: "damp_um",
    value: -1,
    lo: 0,
    hi: 3000,
  })
})

test("absurdModulusRefusedNotNaN", () => {
  // review minor: a modulus of 1e308 used to give NaN silently; physical bounds refuse it
  const s = beam(0.5, 70, 2730, 0.001)
  expect(exitOf(() => compositeEta({ ...s, e_pa: 1e308 }, null, null))).toBe(4)
  expect(exitOf(() => compositeEta({ ...s, h_m: 10 }, null, null))).toBe(4)
  expect(exitOf(() => compositeEta({ ...s, rho: 1e9 }, null, null))).toBe(4)
})
