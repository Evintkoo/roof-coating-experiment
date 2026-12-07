// Report sheet R42 ImpactChart (plan 10 Task 5): tornado of nine rows and the fan of nine curves with a cursor.
import { expect, test } from "bun:test"
import { OVERCLAIM_PATTERN } from "../../../../src/core/report/outline"
import { MOLECULE_CSS } from "../../../../src/web/design/css"
import {
  IMPACT_FAN_W,
  type ImpactCurve,
  type ImpactRow,
  impactFan,
  impactTornado,
  OUTPUT_UNIT,
  RAIN_NOISE_LIMITS,
} from "../../../../src/web/design/molecules/impactChart"
import {
  elementsOf,
  expectBuildError,
  expectSheet,
  expectTokenOnly,
  XSS,
} from "../../../support/designComponents"

const s = Array.from({ length: 41 }, (_, i) => i / 40)
const row = (i: number, o: Partial<ImpactRow> = {}): ImpactRow => ({
  key: `v${i}`,
  label: `Variable ${i}`,
  unit: "µm",
  swing: (i - 4) * 0.5,
  word: i > 6 ? "moves most" : "hardly moves",
  share: 0.1,
  elasticity: 0.3,
  extremum: null,
  pinned: null,
  unavailable: false,
  ...o,
})
const rows = Array.from({ length: 9 }, (_, i) => row(i))
const curve = (i: number, o: Partial<ImpactCurve> = {}): ImpactCurve => ({
  key: `v${i}`,
  label: `Variable ${i}`,
  unit: "µm",
  min: 1,
  max: 9,
  s,
  dy: s.map((x) => (x - 0.5) * (i + 1)),
  pinned: null,
  ...o,
})
const curves = Array.from({ length: 9 }, (_, i) => curve(i))
const fanProps = (o: Record<string, unknown> = {}) => ({
  curves,
  cursor: 0.5,
  control: null,
  unit: "K",
  title: "Peak surface temperature",
  output: "t_max_c" as const,
  proxy: false,
  ...o,
})

test("sheetEntriesExistBeforeTheCode", () => {
  expectSheet("R42 ImpactChart", ["idle", "ready", "unavailable"])
})

test("tornadoHasNineButtonRowsWithTargetsAndSources", async () => {
  const html = impactTornado({ rows, output: "t_max_c" })
  const els = await elementsOf(html)
  const btns = els.filter((e) => e.tag === "button")
  expect(btns.length).toBe(9)
  expect(btns.every((b) => b.attrs["aria-pressed"] === "false")).toBe(true)
  expect(btns.every((b) => b.attrs.type === "button")).toBe(true)
  expect(html).toContain("impact:t_max_c:v3")
  expect(html).toContain("Model output, not a measurement")
})

test("pinnedRowIsPressedAndUnavailableRowSaysSo", () => {
  const html = impactTornado({
    rows: [
      row(0, { pinned: "a" }),
      row(1, { unavailable: true }),
      row(2, { swing: 0, share: 0 }),
    ],
    output: "r_solar",
  })
  expect(html).toContain('aria-pressed="true"')
  expect(html).toContain("unavailable")
  expect(html).toContain("no effect in the model")
})

test("technicalFiguresCarryUnitsAndWordsStayInBothLevels", () => {
  const html = impactTornado({
    rows: [row(0, { extremum: 5.5 })],
    output: "t_max_c",
  })
  expect(html).toContain("hardly moves")
  expect(html).toContain("share")
  expect(html).toContain("elasticity")
  expect(html).toContain("5.5")
})

test("fanDrawsOnePathPerCurveWithSourceTitleAndDashes", async () => {
  const html = impactFan(fanProps())
  const els = await elementsOf(html)
  const paths = els.filter((e) =>
    e.attrs["data-source"]?.startsWith("impact:t_max_c:"),
  )
  expect(paths.length).toBe(9)
  const svg = els.find((e) => e.tag === "svg")
  expect(svg?.attrs.role).toBe("img")
  expect(svg?.attrs["aria-label"]).toContain("Peak surface temperature")
  expect(html).toContain("clock:impact")
  expect(
    new Set(paths.map((p) => p.attrs["stroke-dasharray"] ?? p.attrs.class))
      .size,
  ).toBeGreaterThan(1)
  expect(IMPACT_FAN_W).toBeGreaterThan(0)
})

test("controlLineOnlyWhenItHasAValue", () => {
  expect(impactFan(fanProps({ control: { label: "C1", dy: 1.5 } }))).toContain(
    "impact:t_max_c:control",
  )
  const none = impactFan(fanProps({ control: { label: "C1", dy: Number.NaN } }))
  expect(none).toContain("datasheet, not modelled")
  expect(none).not.toContain("impact:t_max_c:control")
})

test("proxyOutputWearsTheProxyBadge", () => {
  expect(impactFan(fanProps({ proxy: true }))).toContain("PROXY")
  expect(impactFan(fanProps({ proxy: false }))).not.toContain("PROXY")
})

test("badPropsAreBuildErrors", () => {
  expectBuildError(() => impactFan(fanProps({ output: "nope" })), "ImpactChart")
  expectBuildError(
    () => impactFan(fanProps({ cursor: Number.NaN })),
    "ImpactChart",
  )
  expectBuildError(
    () => impactFan(fanProps({ curves: [curve(0, { dy: [1, 2] })] })),
    "ImpactChart",
  )
  expectBuildError(() => impactFan(fanProps({ curves: [] })), "ImpactChart")
  expectBuildError(
    () =>
      impactTornado({
        rows: [row(0, { swing: Number.NaN })],
        output: "t_max_c",
      }),
    "ImpactChart",
  )
  expectBuildError(
    () => impactTornado({ rows: [], output: "t_max_c" }),
    "ImpactChart",
  )
})

test("labelsAreEscaped", async () => {
  const html = impactTornado({
    rows: [row(0, { label: XSS })],
    output: "t_max_c",
  })
  const els = await elementsOf(html)
  expect(els.some((e) => e.tag === "img")).toBe(false)
  expect(html).not.toContain("<img")
})

test("cssUsesTokensOnly", () => {
  expectTokenOnly(MOLECULE_CSS.impactChart)
})

test("rainNoiseCaptionStatesTheLimits", () => {
  // plan 11 FR-9, H6 (amended by plan 12): coating stack plus the damping coat when set, temperature and frequency, emissivity, no absolute dB, no interval
  expect(OUTPUT_UNIT.rain_noise_change_db).toBe("dB")
  const html = impactFan(
    fanProps({
      output: "rain_noise_change_db",
      unit: "dB",
      title: "Rain noise change",
      proxy: true,
    }),
  )
  expect(html).toContain(RAIN_NOISE_LIMITS)
  for (const w of [
    "underside damping coat when one is set",
    "temperature and frequency",
    "heat to the ceiling",
    "not dB(A)",
    "no interval",
  ])
    expect(RAIN_NOISE_LIMITS).toContain(w)
  expect(RAIN_NOISE_LIMITS).not.toMatch(OVERCLAIM_PATTERN)
  // the other outputs do not carry it
  expect(impactFan(fanProps())).not.toContain(RAIN_NOISE_LIMITS)
})
