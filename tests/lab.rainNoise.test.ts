// Plan 11 Task 5: the rain-noise part of the lab pack (docs/lab/rain-noise.md and rain-noise-workbook.xlsx).
// Not a mirror of a src/ file (the generator is a Python script), so "lab.rainNoise" is listed in tests/layout.guard.test.ts.
import { beforeAll, expect, test } from "bun:test"
import { mkdtempSync, readdirSync, readFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { parse } from "yaml"
import { parseAcoustic } from "../src/core/config"
import {
  beamsFromConfig,
  compositeEta,
  massAdjustedDb,
  rainNoiseChangeDb,
} from "../src/core/models/acoustic"
import { OVERCLAIM_PATTERN } from "../src/core/report/outline"
import { repoRoot } from "./helpers"

/** H8 tolerance, same fixed value as H1 (plan 11). */
const T_ETA_REL = 1e-6
const script = join(repoRoot, "scripts/lab/build_rain_noise.py")
const ac = parseAcoustic(
  parse(readFileSync(join(repoRoot, "configs", "acoustic.yaml"), "utf8")),
)
// docs/lab/recipes.md: primer, midcoat, topcoat DFT (um)
const DFT: Record<string, number> = {
  "SP-075": 7.8 + 205 + 3.9,
  "SP-031": 11.6 + 175 + 9.7,
  "SP-046": 4.7 + 104 + 6.1,
}

let out: string
let build: { exitCode: number; stderr: string }
beforeAll(() => {
  out = mkdtempSync(join(tmpdir(), "spandek-rain-"))
  const p = Bun.spawnSync(["python3", "-I", script, "--out", out], {
    cwd: repoRoot,
    stdout: "pipe",
    stderr: "pipe",
  })
  build = { exitCode: p.exitCode ?? -1, stderr: p.stderr.toString() }
})

const md = () => readFileSync(join(out, "rain-noise.md"), "utf8")

test("generatorWritesOnlyTheTwoNewFilesAndLogsOneEvent", () => {
  expect(build.exitCode).toBe(0)
  expect(readdirSync(out).sort()).toEqual([
    "rain-noise-workbook.xlsx",
    "rain-noise.md",
  ])
  const events = build.stderr
    .split("\n")
    .filter(Boolean)
    .map((l) => JSON.parse(l))
  const built = events.filter((e) => e.event === "acoustic.lab.built")
  expect(built.length).toBe(1)
  expect(built[0].level).toBe("info")
  expect(built[0].n_arms).toBe(4)
  expect(build.stderr).not.toContain(repoRoot) // no paths in the log
})

test("committedMarkdownIsFresh", () => {
  expect(readFileSync(join(repoRoot, "docs/lab/rain-noise.md"), "utf8")).toBe(
    md(),
  )
})

test("committedWorkbookIsFresh", () => {
  // deterministic bytes (fixed document timestamps), so a stale committed workbook is caught
  expect(
    readFileSync(join(repoRoot, "docs/lab/rain-noise-workbook.xlsx")).equals(
      readFileSync(join(out, "rain-noise-workbook.xlsx")),
    ),
  ).toBe(true)
})

test("wordingDoesNotCallTheModelPlausibleAbovePublishedPoints", () => {
  const text = md()
  expect(text).not.toContain("sits in the plausible band")
  expect(text).toContain("above both published points")
})

test("plausibleAgainstPublished", () => {
  // H4: at 1 mm of damping coat the model change lies in [-15, -3] dB (fixed before any run; published points 4.6-6.3 and 10-11 dB).
  const { sheet, top, under } = beamsFromConfig(
    ac,
    DFT["SP-031"] as number,
    1000,
  )
  const db = rainNoiseChangeDb(sheet.eta, compositeEta(sheet, top, under))
  expect(db).toBeLessThanOrEqual(-3)
  expect(db).toBeGreaterThanOrEqual(-15)
})

test("massReported", () => {
  // H4b: headline and mass-adjusted values printed at 1 and 3 mm, no pass/fail
  const text = md()
  for (const um of [1000, 3000]) {
    const { sheet, top, under } = beamsFromConfig(
      ac,
      DFT["SP-031"] as number,
      um,
    )
    const head = rainNoiseChangeDb(sheet.eta, compositeEta(sheet, top, under))
    const withMass = massAdjustedDb(sheet, top, under)
    expect(text).toContain(head.toFixed(2))
    expect(text).toContain(withMass.toFixed(2))
  }
})

test("productsToBeConfirmed", () => {
  const section =
    md().split("## Materials to source")[1]?.split("\n## ")[0] ?? ""
  const lines = section.split("\n").filter((l) => l.startsWith("- "))
  expect(lines.length).toBeGreaterThanOrEqual(4)
  for (const l of lines) expect(l).toContain("to be confirmed")
})

test("honestyAndLimits", () => {
  const text = md()
  expect(text).not.toMatch(OVERCLAIM_PATTERN)
  for (const w of [
    "Model output, not a measurement",
    "coating stack only",
    "temperature and frequency",
    "heat to the ceiling",
    "not dB(A)",
    "no interval",
    "BLOCKED-22",
    "BLOCKED-23",
    "BLOCKED-24",
  ])
    expect(text).toContain(w)
})

test("acceptanceNumbersAreTheFrozenOnes", () => {
  // H9: fixed in plan 11 before any lab data
  const text = md()
  expect(text).toContain("at least 2 times")
  expect(text).toContain("at least 3 dB")
  expect(text).toContain("half the difference")
})

test("workbookMatchesCore", async () => {
  // H8: the workbook, recalculated by LibreOffice headless, gives the same loss factor as the TypeScript model
  const soffice = Bun.which("soffice")
  if (soffice === null) throw new Error("soffice missing: H8 unproven")
  const rc = mkdtempSync(join(tmpdir(), "spandek-rain-rc-"))
  const prof = mkdtempSync(join(tmpdir(), "spandek-rain-lo-"))
  const conv = Bun.spawnSync(
    [
      soffice,
      `-env:UserInstallation=file://${prof}`,
      "--headless",
      "--convert-to",
      "xlsx",
      "--outdir",
      rc,
      join(out, "rain-noise-workbook.xlsx"),
    ],
    { stdout: "pipe", stderr: "pipe" },
  )
  expect(conv.exitCode).toBe(0)
  const dump = Bun.spawnSync(
    [
      "python3",
      "-I",
      "-c",
      `
import json, sys
from openpyxl import load_workbook
wb = load_workbook(sys.argv[1], data_only=True)
errs = 0
for ws in wb:
    for row in ws.iter_rows():
        for c in row:
            if isinstance(c.value, str) and c.value.startswith("#"):
                errs += 1
ws = wb["Model"]
head = [c.value for c in ws[1]]
rows = [dict(zip(head, [c.value for c in r])) for r in ws.iter_rows(min_row=2)]
print(json.dumps({"errors": errs, "rows": [r for r in rows if r.get("recipe")]}))
`,
      join(rc, "rain-noise-workbook.xlsx"),
    ],
    { stdout: "pipe", stderr: "pipe" },
  )
  expect(dump.exitCode).toBe(0)
  const d = JSON.parse(dump.stdout.toString()) as {
    errors: number
    rows: {
      recipe: string
      damp_um: number
      top_dft_um: number
      eta_c: number
    }[]
  }
  expect(d.errors).toBe(0)
  const damp = new Set(d.rows.map((r) => r.damp_um))
  for (const um of [0, 1000, 3000]) expect(damp.has(um)).toBe(true)
  expect(d.rows.length).toBe(15)
  for (const r of d.rows) {
    const { sheet, top, under } = beamsFromConfig(
      ac,
      DFT[r.recipe] as number,
      r.damp_um,
    )
    const want = compositeEta(sheet, top, under)
    expect(Math.abs(r.eta_c - want) / want).toBeLessThan(T_ETA_REL)
  }
}, 600000)

test("gatesCanPassAndFail", () => {
  // the acceptance sheet must be able to say pass AND FAIL (a check that cannot fail proves nothing), and "no data" when empty
  const soffice = Bun.which("soffice")
  if (soffice === null) throw new Error("soffice missing: gates unproven")
  const dir = mkdtempSync(join(tmpdir(), "spandek-rain-gate-"))
  const prof = mkdtempSync(join(tmpdir(), "spandek-rain-lo-"))
  const fill = (
    name: string,
    tapD2: number,
    dripD2: number,
    noise = 0.01,
    dripNoise = 0,
    background = 40,
  ) => {
    const p = Bun.spawnSync(
      [
        "python3",
        "-I",
        "-c",
        `
import sys
from openpyxl import load_workbook
wb = load_workbook(sys.argv[1])
t, d = wb["Tap_test"], wb["Drip_test"]
if sys.argv[3] != "empty":
    tap_d2, drip_d2 = float(sys.argv[3]), float(sys.argv[4])
    for r in range(2, 14):
        arm = t.cell(row=r, column=1).value
        f = 1000.0
        t60 = {"D0": 2.2 / (0.001 * f), "D1": 2.2 / (0.0012 * f), "D2": 2.2 / (tap_d2 * f), "D3": 2.2 / (0.01 * f)}[arm]
        t.cell(row=r, column=3, value=f)
        t.cell(row=r, column=4, value=t60 * (1 + float(sys.argv[5]) * (r % 3)))
        d.cell(row=r, column=3, value={"D0": 60.0, "D1": 59.5, "D2": drip_d2, "D3": 55.0}[arm] + (float(sys.argv[6]) if arm == "D2" else 0.1) * (r % 3))
        d.cell(row=r, column=4, value=float(sys.argv[7]))
wb.save(sys.argv[2])
`,
        join(out, "rain-noise-workbook.xlsx"),
        join(dir, `${name}.xlsx`),
        tapD2 < 0 ? "empty" : String(tapD2),
        String(dripD2),
        String(noise),
        String(dripNoise),
        String(background),
      ],
      { stderr: "pipe" },
    )
    expect(p.exitCode).toBe(0)
  }
  const gates = (name: string) => {
    const rc = join(dir, `rc-${name}`)
    const c = Bun.spawnSync(
      [
        soffice,
        `-env:UserInstallation=file://${prof}`,
        "--headless",
        "--convert-to",
        "xlsx",
        "--outdir",
        rc,
        join(dir, `${name}.xlsx`),
      ],
      { stdout: "pipe", stderr: "pipe" },
    )
    expect(c.exitCode).toBe(0)
    const r = Bun.spawnSync(
      [
        "python3",
        "-I",
        "-c",
        `
import json, sys
from openpyxl import load_workbook
g = load_workbook(sys.argv[1], data_only=True)["Gates"]
print(json.dumps([[g.cell(row=r, column=c).value for c in (2, 3, 4, 5)] for r in (2, 3)]))
`,
        join(rc, `${name}.xlsx`),
      ],
      { stdout: "pipe", stderr: "pipe" },
    )
    return JSON.parse(r.stdout.toString()) as string[][]
  }
  fill("good", 0.005, 55.0) // D2 eta 5x D0, 5 dB quieter
  fill("bad", 0.0015, 59.0) // D2 eta 1.5x D0, 1 dB quieter
  fill("empty", -1, 0)
  fill("noisydrip", 0.005, 40.0, 0.01, 8, 20) // every replicate 3 dB or more below D0, but the D2 levels scatter more than half the difference
  fill("loudroom", 0.005, 55.0, 0.01, 0, 58) // background only 2 dB below the drip level: the run is not valid
  fill("noisy", 0.005, 55.0, 1.0) // right ratio every replicate, but D2 scatter above half the difference
  expect(gates("good")).toEqual([
    ["pass", "pass", "pass", "pass"],
    ["pass", "pass", "pass", "pass"],
  ])
  // a clear but small difference with tiny scatter: ratio and level rules FAIL, the scatter rule alone still passes
  expect(gates("bad")).toEqual([
    ["FAIL", "FAIL", "FAIL", "pass"],
    ["FAIL", "FAIL", "FAIL", "pass"],
  ])
  expect(gates("noisy")).toEqual([
    ["pass", "pass", "pass", "FAIL"],
    ["pass", "pass", "pass", "pass"],
  ])
  expect(gates("noisydrip")).toEqual([
    ["pass", "pass", "pass", "pass"],
    ["pass", "pass", "pass", "FAIL"],
  ])
  expect(gates("loudroom")).toEqual([
    ["pass", "pass", "pass", "pass"],
    ["repeat run", "repeat run", "repeat run", "repeat run"],
  ])
  expect(gates("empty")).toEqual([
    ["no data", "no data", "no data", "no data"],
    ["no data", "no data", "no data", "no data"],
  ])
}, 600000)
