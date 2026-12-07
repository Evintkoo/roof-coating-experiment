import { expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { parse } from "yaml"
import {
  parseMaterialRanges,
  parseMaterials,
  parseWeather,
} from "../../src/core/config"
import { ConfigError } from "../../src/core/errors"
import { listFiles, repoRoot } from "../helpers"

const load = (name: string) =>
  parse(readFileSync(join(repoRoot, "configs", name), "utf8")) as Record<
    string,
    Record<string, unknown>
  >
const ranges = () => load("material_ranges.yaml")
const weather = () => load("weather_scenarios.yaml")

function keyOf(fn: () => unknown): string | undefined {
  try {
    fn()
  } catch (e) {
    expect(e).toBeInstanceOf(ConfigError)
    return (e as ConfigError).key
  }
  throw new Error("expected ConfigError")
}

test("defaultFilesLoad", () => {
  expect(() => parseMaterialRanges(ranges())).not.toThrow()
  expect(() => parseWeather(weather())).not.toThrow()
})

test("emptySourceRejected", () => {
  const r = ranges()
  ;(r.cpvc as Record<string, unknown>).source = ""
  expect(keyOf(() => parseMaterialRanges(r))).toBe("cpvc.source")
  const w = weather()
  ;(w.wind_m_s as Record<string, unknown>).source = ""
  expect(keyOf(() => parseWeather(w))).toBe("wind_m_s.source")
  ;(w.wind_m_s as Record<string, unknown>).source = "  \t "
  expect(keyOf(() => parseWeather(w))).toBe("wind_m_s.source")
  ;(r.cpvc as Record<string, unknown>).source = "   "
  expect(keyOf(() => parseMaterialRanges(r))).toBe("cpvc.source")
  // range-shaped entries too (the mutant that dropped min(1) on RangeSchema.source survived)
  const r2 = ranges()
  ;(r2.primer_dft_um as Record<string, unknown>).source = ""
  expect(keyOf(() => parseMaterialRanges(r2))).toBe("primer_dft_um.source")
})

test("unknownKeyInsideNestedObjectRejected", () => {
  const r = ranges()
  ;(r.primer_dft_um as Record<string, unknown>).extra = 1
  expect(keyOf(() => parseMaterialRanges(r))).toBe("primer_dft_um.extra")
  const w = weather()
  const roof = w.roof as Record<string, Record<string, unknown>>
  ;(roof.t_inside_c as Record<string, unknown>).extra = 1
  expect(keyOf(() => parseWeather(w))).toBe("roof.t_inside_c.extra")
})

test("yamlNoIsRejectedNotFalse", () => {
  const r = parse(
    readFileSync(
      join(repoRoot, "configs", "material_ranges.yaml"),
      "utf8",
    ).replace(/(cpvc:[\s\S]*?status: )scenario/, "$1no"),
  )
  expect(r.cpvc.status).toBe("no") // YAML 1.2: a string, never boolean false
  expect(keyOf(() => parseMaterialRanges(r))).toBe("cpvc.status")
})

test("minGeMaxRejected", () => {
  const r = ranges()
  const p = r.primer_dft_um as Record<string, unknown>
  p.min = 12
  expect(keyOf(() => parseMaterialRanges(r))).toBe("primer_dft_um.min")
})

test("unknownKeyRejected", () => {
  const r = ranges()
  r.bogus = {}
  expect(keyOf(() => parseMaterialRanges(r))).toBe("bogus")
})

test("unknownKeyErrorNamesTheKey", () => {
  const r = ranges()
  r.midcoat_pcv = r.midcoat_pvc as Record<string, unknown>
  expect(keyOf(() => parseMaterialRanges(r))).toBe("midcoat_pcv")
})

test("rootLevelErrorUsesRootKey", () => {
  expect(keyOf(() => parseMaterialRanges(5))).toBe("(root)")
  expect(keyOf(() => parseWeather([]))).toBe("(root)")
})

test("flatListRangeGivesNamedKeyError", () => {
  const r = ranges() as Record<string, unknown>
  r.midcoat_pvc = [0.1, 0.35]
  expect(keyOf(() => parseMaterialRanges(r))).toBe("midcoat_pvc")
})

test("nonPositiveRoofConstantRejected", () => {
  for (const k of [
    "c_substrate_j_m2k",
    "rho_c_coating_j_m3k",
    "r_total_m2k_w",
    "t_inside_c",
  ]) {
    for (const bad of [0, -1]) {
      const w = weather()
      const roof = w.roof as Record<string, Record<string, unknown>>
      ;(roof[k] as Record<string, unknown>).value = bad
      expect(keyOf(() => parseWeather(w))).toBe(`roof.${k}.value`)
    }
  }
})

test("nonAscendingLevelsRejected", () => {
  const w = weather()
  ;(w.t_air_c as Record<string, unknown>).values = [32, 28, 36]
  expect(keyOf(() => parseWeather(w))).toBe("t_air_c.values")
})

test("blueprintValuesExact", () => {
  const r = parseMaterialRanges(ranges())
  const mm = (x: { min: number; max: number }) => [x.min, x.max]
  expect(mm(r.primer_gptes_molfrac)).toEqual([0.2, 0.8])
  expect(mm(r.primer_dft_um)).toEqual([2, 12])
  expect(mm(r.midcoat_pvc)).toEqual([0.1, 0.35])
  expect(mm(r.midcoat_tio2_fraction)).toEqual([0.2, 0.8])
  expect(mm(r.midcoat_dft_um)).toEqual([100, 300])
  expect(mm(r.topcoat_mtes_molfrac)).toEqual([0.2, 0.8])
  expect(mm(r.topcoat_dft_um)).toEqual([3, 20])
  expect(mm(r.sol_gel_ph)).toEqual([3.5, 5.0])
  expect(mm(r.sol_gel_water_ratio)).toEqual([1, 5])
  expect(r.cpvc.value).toBe(0.45)
  expect(r.max_total_dft_um.value).toBe(332)
  const w = parseWeather(weather())
  expect(w.irradiance_w_m2.values).toEqual([600, 800, 1000])
  expect(w.t_air_c.values).toEqual([28, 32, 36])
  expect(w.wind_m_s.values).toEqual([1, 3, 6])
  expect([w.h_conv_a.value, w.h_conv_b.value]).toEqual([5.7, 3.8])
  expect(w.roof.c_substrate_j_m2k.value).toBe(1218.9)
  expect(w.roof.rho_c_coating_j_m3k.value).toBe(1.8e6)
  expect(w.roof.r_total_m2k_w.value).toBe(0.3)
  expect(w.roof.t_inside_c.value).toBe(30)
})

function stripComments(s: string): string {
  return s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1")
}

test("noNodeImportsInCore", () => {
  const dir = join(repoRoot, "src", "core")
  const files = listFiles(dir).filter((f) => f.endsWith(".ts"))
  expect(files.length).toBeGreaterThan(0)
  for (const f of files) {
    const code = stripComments(readFileSync(join(dir, f), "utf8"))
    const importLines = code
      .split("\n")
      .filter((l) => /\bimport\b.*["']|from\s+["']|import\(/.test(l))
    for (const l of importLines) {
      expect(l, `${f}: ${l}`).not.toMatch(/["']node:/)
      expect(l, `${f}: ${l}`).not.toMatch(/["']bun(:|["'])/)
    }
    expect(code, f).not.toMatch(/\bprocess\./)
    expect(code, f).not.toMatch(/\bBun\./)
    expect(code, f).not.toMatch(/\bwindow\.|\bglobalThis\b/)
    expect(code, f).not.toMatch(/\bdocument\./)
    expect(code, f).not.toMatch(/\bfetch\(/)
  }
})

const KEYS: Record<string, string[]> = {
  tio2: ["diameter_um"],
  baso4: ["diameter_um", "n"],
  binder: ["n"],
  substrate: ["r_solar", "emissivity", "c_j_m2k"],
  coating: ["emissivity"],
  topcoat: ["mu_per_um"],
  wetting: [
    "theta_silica_deg",
    "theta_mtes_deg",
    "theta_binder_deg",
    "r_max",
    "f_solid_min",
  ],
  barrier: [
    "eps_lo",
    "eps_hi",
    "h_c0_primer_um",
    "h_c0_top_um",
    "crack_exponent",
    "t_ref_rel",
  ],
  sol_gel: ["k_h", "k_c", "t_end_s"],
  cost: ["rc_primer", "rc_mid", "rc_top"],
  unc: [
    "diameter_rel",
    "n_rel",
    "mu_rel",
    "eps_rel",
    "h_c0_rel",
    "substrate_r_abs",
    "theta_deg",
  ],
}
const materials = () =>
  load("materials.yaml") as Record<
    string,
    Record<string, Record<string, unknown>>
  >

test("materialsKeysExact", () => {
  const m = materials()
  const want = [...Object.keys(KEYS), "baseline_corrosion_risk"].sort()
  expect(Object.keys(m).sort()).toEqual(want)
  for (const [g, ks] of Object.entries(KEYS))
    expect(Object.keys(m[g] as object).sort()).toEqual([...ks].sort())
  expect(() => parseMaterials(m)).not.toThrow()
})

test("everyMaterialsFieldIsSourced", () => {
  const m = materials()
  const leaves: Record<string, unknown>[] = [m.baseline_corrosion_risk as never]
  for (const g of Object.keys(KEYS))
    for (const v of Object.values(m[g] as object)) leaves.push(v)
  for (const l of leaves) {
    expect(String(l.source).length).toBeGreaterThan(10)
    expect(["literature", "vendor", "scenario"]).toContain(String(l.status))
  }
  const bad = materials()
  ;(bad.binder?.n as Record<string, unknown>).source = " "
  expect(keyOf(() => parseMaterials(bad))).toBe("binder.n.source")
  const extra = materials()
  ;(extra.binder as Record<string, unknown>).bogus = 1
  expect(keyOf(() => parseMaterials(extra))).toBe("binder.bogus")
})

function withValue(path: string, v: number): string | undefined {
  const m = materials()
  const parts = path.split(".")
  const leaf =
    parts.length === 1
      ? m[path]
      : (m[parts[0] as string] as Record<string, unknown>)[parts[1] as string]
  ;(leaf as Record<string, unknown>).value = v
  try {
    parseMaterials(m)
  } catch (e) {
    expect(e).toBeInstanceOf(ConfigError)
    return (e as ConfigError).key
  }
  return undefined
}

test("negativeDiameterConfigError", () => {
  expect(withValue("tio2.diameter_um", -1)).toBe("tio2.diameter_um.value")
  expect(withValue("tio2.diameter_um", 0)).toBe("tio2.diameter_um.value")
  expect(withValue("baso4.diameter_um", 50.1)).toBe("baso4.diameter_um.value")
  expect(withValue("baso4.diameter_um", 50)).toBeUndefined()
})

test("domainTableD9", () => {
  const cases: [string, number, boolean][] = [
    ["binder.n", 0.99, false],
    ["binder.n", 1, true],
    ["substrate.r_solar", -0.01, false],
    ["substrate.r_solar", 1.01, false],
    ["substrate.r_solar", 1, true],
    ["substrate.r_solar", 0, true],
    ["substrate.emissivity", 0, false],
    ["substrate.emissivity", 1, true],
    ["coating.emissivity", 1.1, false],
    ["topcoat.mu_per_um", -1, false],
    ["topcoat.mu_per_um", 0, true],
    ["wetting.theta_silica_deg", 181, false],
    ["wetting.theta_mtes_deg", -1, false],
    ["wetting.theta_binder_deg", 180, true],
    ["wetting.r_max", 0.9, false],
    ["wetting.f_solid_min", 0, false],
    ["wetting.f_solid_min", 1, true],
    ["barrier.eps_lo", 0, false],
    ["barrier.eps_hi", 1, false],
    ["barrier.h_c0_primer_um", 0, false],
    ["barrier.h_c0_top_um", -1, false],
    ["barrier.crack_exponent", 0, false],
    ["barrier.t_ref_rel", 0, false],
    ["sol_gel.k_h", 0, false],
    ["sol_gel.k_c", -1, false],
    ["sol_gel.t_end_s", 0, false],
    ["cost.rc_primer", -1, false],
    ["cost.rc_mid", 0, true],
    ["baseline_corrosion_risk", 1.5, false],
    ["baseline_corrosion_risk", 0, true],
    ["unc.diameter_rel", -0.1, false],
    ["unc.substrate_r_abs", -1, false],
    ["unc.theta_deg", -1, false],
    ["unc.theta_deg", 0, true],
  ]
  for (const [path, v, ok] of cases)
    expect([path, v, withValue(path, v) === undefined]).toEqual([path, v, ok])
})

test("epsLoMustBeBelowEpsHi", () => {
  const m = materials()
  const b = m.barrier as Record<string, Record<string, unknown>>
  ;(b.eps_lo as Record<string, unknown>).value = 0.5
  ;(b.eps_hi as Record<string, unknown>).value = 0.4
  expect(keyOf(() => parseMaterials(m))).toBe("barrier.eps_lo")
})

// ---- plan 11: acoustic constants ----
import { parseAcoustic } from "../../src/core/config"

const acoustic = () => load("acoustic.yaml")
const sub = (o: Record<string, unknown>, k: string) =>
  o[k] as Record<string, unknown>

test("acousticDefaultFileLoads", () => {
  expect(() => parseAcoustic(acoustic())).not.toThrow()
})

test("acousticSheetIsHalfMillimetre", () => {
  const a = parseAcoustic(acoustic())
  expect(a.sheet.thickness_mm.value).toBe(0.5)
})

test("sheetThicknessConsistent", () => {
  // c_substrate_j_m2k = rho * cp * thickness (materials.yaml source text): 2730 * 893 * 0.0005
  const m = parseMaterials(load("materials.yaml"))
  const a = parseAcoustic(acoustic())
  const thicknessM = m.substrate.c_j_m2k.value / (2730 * 893)
  expect(a.sheet.rho_kg_m3.value).toBe(2730)
  expect(a.sheet.thickness_mm.value / 1000).toBeCloseTo(thicknessM, 6)
})

test("acousticSourceRequired", () => {
  const a = acoustic()
  sub(sub(a, "sheet"), "e_gpa").source = ""
  expect(keyOf(() => parseAcoustic(a))).toBe("sheet.e_gpa.source")
  const b = acoustic()
  delete sub(sub(b, "coating"), "eta").source
  expect(keyOf(() => parseAcoustic(b))).toBe("coating.eta.source")
})

test("acousticLossFactorMustBeBelowOne", () => {
  for (const layer of ["sheet", "coating", "damp"]) {
    for (const bad of [0, 1, 1.5, -0.1]) {
      const a = acoustic()
      sub(sub(a, layer), "eta").value = bad
      expect(keyOf(() => parseAcoustic(a))).toBe(`${layer}.eta.value`)
    }
  }
})

test("acousticThicknessMustBePositive", () => {
  for (const bad of [0, -1]) {
    const a = acoustic()
    sub(sub(a, "sheet"), "thickness_mm").value = bad
    expect(keyOf(() => parseAcoustic(a))).toBe("sheet.thickness_mm.value")
  }
})

test("acousticDampRangeOrdered", () => {
  const a = acoustic()
  const r = sub(sub(a, "damp"), "thickness_um")
  r.min = r.max
  expect(keyOf(() => parseAcoustic(a))).toBe("damp.thickness_um.min")
})
