import type { Acoustic } from "../config"
import { requireIn } from "./ranges"

const M = "acoustic"
/** Physical bounds of a layer (1 m, 1 TPa, 100,000 kg/m3): far outside any roof layer, close enough to keep the arithmetic finite. */
const H_MAX_M = 1
const E_MAX_PA = 1e12
const RHO_MAX = 1e5

/** One layer of the beam: thickness (m), Young's modulus (Pa), density (kg/m3), loss factor (1). */
export type Beam = { h_m: number; e_pa: number; rho: number; eta: number }

function checkBeam(name: string, b: Beam): void {
  requireIn(M, `${name}.h_m`, b.h_m, Number.MIN_VALUE, H_MAX_M)
  requireIn(M, `${name}.e_pa`, b.e_pa, Number.MIN_VALUE, E_MAX_PA)
  requireIn(M, `${name}.rho`, b.rho, Number.MIN_VALUE, RHO_MAX)
  requireIn(M, `${name}.eta`, b.eta, Number.MIN_VALUE, 1 - Number.EPSILON)
}

/**
 * Loss factor of the layered beam: sheet with an optional layer on top and an optional layer underneath
 * (docs/spikes/plan-11.md Q1). Euler-Bernoulli bending, complex moduli E(1 + i eta), plane sections, zero net
 * axial force: D = c - b^2/a with a = sum E h, b = sum E h z, c = sum E (h^3/12 + h z^2) per unit width;
 * eta_c = Im D / Re D. Heights z are taken from the sheet mid-plane (D does not depend on the origin).
 */
export function compositeEta(
  sheet: Beam,
  top: Beam | null,
  under: Beam | null,
): number {
  checkBeam("sheet", sheet)
  if (top) checkBeam("top", top)
  if (under) checkBeam("under", under)
  const layers: { b: Beam; z: number }[] = [{ b: sheet, z: 0 }]
  if (top) layers.push({ b: top, z: 0.5 * sheet.h_m + 0.5 * top.h_m })
  if (under) layers.push({ b: under, z: -0.5 * sheet.h_m - 0.5 * under.h_m })
  let aRe = 0
  let aIm = 0
  let bRe = 0
  let bIm = 0
  let cRe = 0
  let cIm = 0
  for (const { b, z } of layers) {
    const re = b.e_pa
    const im = b.e_pa * b.eta
    const h = b.h_m
    aRe += re * h
    aIm += im * h
    bRe += re * h * z
    bIm += im * h * z
    const w = (h * h * h) / 12 + h * z * z
    cRe += re * w
    cIm += im * w
  }
  // b^2 / a with complex arithmetic
  const b2Re = bRe * bRe - bIm * bIm
  const b2Im = 2 * bRe * bIm
  const den = aRe * aRe + aIm * aIm
  const qRe = (b2Re * aRe + b2Im * aIm) / den
  const qIm = (b2Im * aRe - b2Re * aIm) / den
  return (cIm - qIm) / (cRe - qRe)
}

/**
 * PROXY: change in radiated rain-noise level against the bare sheet, dB, negative = quieter.
 * Resonant response of a thin sheet scales as 1/eta; mass and stiffness changes are not in this number.
 */
export function rainNoiseChangeDb(
  etaBare: number,
  etaComposite: number,
): number {
  requireIn(M, "eta_bare", etaBare, Number.MIN_VALUE, 1 - Number.EPSILON)
  requireIn(
    M,
    "eta_composite",
    etaComposite,
    Number.MIN_VALUE,
    1 - Number.EPSILON,
  )
  return 0 - 10 * Math.log10(etaComposite / etaBare) // 0 - x: an unchanged sheet gives +0, never -0
}

/**
 * Sensitivity only, not a headline and not sourced (spike Q2): the same change if the response also scales
 * as 1/mass, so added mass adds to the reduction. Printed beside the headline so the size of the mass term is visible.
 */
export function massAdjustedDb(
  sheet: Beam,
  top: Beam | null,
  under: Beam | null,
): number {
  const eta = compositeEta(sheet, top, under)
  const mass = (b: Beam | null) => (b ? b.rho * b.h_m : 0)
  const m0 = mass(sheet)
  const m = m0 + mass(top) + mass(under)
  return rainNoiseChangeDb(sheet.eta, eta) - 10 * Math.log10(m / m0)
}

/**
 * Beams from the config for a coating stack of `topDftUm` (sum of the present primer, midcoat and topcoat DFT,
 * 0 = none) and an underside damping coat of `dampUm` (0 = none, inside the configured range). D3: the three
 * coating layers are lumped with the midcoat properties.
 */
export function beamsFromConfig(
  ac: Acoustic,
  topDftUm: number,
  dampUm: number,
): { sheet: Beam; top: Beam | null; under: Beam | null } {
  requireIn(M, "top_dft_um", topDftUm, 0, 1e4)
  requireIn(
    M,
    "damp_um",
    dampUm,
    ac.damp.thickness_um.min,
    ac.damp.thickness_um.max,
  )
  const lay = (l: Acoustic["coating"], hM: number): Beam => ({
    h_m: hM,
    e_pa: l.e_gpa.value * 1e9,
    rho: l.rho_kg_m3.value,
    eta: l.eta.value,
  })
  return {
    sheet: lay(ac.sheet, ac.sheet.thickness_mm.value / 1000),
    top: topDftUm > 0 ? lay(ac.coating, topDftUm * 1e-6) : null,
    under: dampUm > 0 ? lay(ac.damp, dampUm * 1e-6) : null,
  }
}
