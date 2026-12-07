# Plan 11 spike: rain-noise damping (answers Q1 to Q4)

Date 2026-12-07. Nothing here is a measurement. Sources were seen in search results; the pages themselves were mostly not opened.

## Q1. Composite loss factor of a layered beam

Euler-Bernoulli bending with complex moduli `E_i* = E_i (1 + i eta_i)`, plane sections stay plane, zero net axial force over the cross section (harmonic bending of a free beam). Per unit width, layer i has thickness `h_i`, mid-plane height `z_i` above the sheet's lower face:

```
D* = sum_i E_i* h_i^3/12  +  sum_i E_i* h_i z_i^2  -  (sum_i E_i* h_i z_i)^2 / (sum_i E_i* h_i)
eta_c = Im(D*) / Re(D*)
```

The last term is the exact complex neutral axis, so the expression is exact for complex moduli (any number of layers; the two-layer and three-layer cases are the same formula). The textbook Ross-Kerwin-Ungar free-layer form (Nashif, Jones and Henderson, *Vibration Damping*, 1985) is the same result with a real neutral axis, which differs at order `eta^2`; it is not used here, and it was not read in this session (the web search returned no formula), so no number in this plan depends on it.

- Exactness: yes for the formula above; `T_eta_rel` stays 1e-6.
- Independence of the proof: the oracle (`oracle/generate.py`) does not use the closed form. It slices every layer into thin laminae, solves the force-balance for the axial strain numerically and sums the moment, using complex arithmetic (Python, numpy).
- Monotone in layer thickness: not proven. Task 2 records where `eta_c` turns, if it does, inside 0 to 3 mm; the lab range stops there. H2 requires monotone only where it is true.
- Sign and definition of `eta`: ratio of imaginary to real part of the composite rigidity, as in ASTM E756 (Oberst beam), the standard the lab test follows. ASTM E756 and SAE J1637 describe the test (search snippets, not opened).

## Q2. Why rain noise is eta-limited, and where that stops

A thin sheet struck by drops responds mostly in its resonant bending modes; the mean-square velocity of those modes, for a given injected power, scales as `1/(eta * m)`. Radiated sound follows velocity, so the level change against the bare sheet is `-10 log10(eta_c/eta_bare)` when mass and stiffness change little. Where it stops being true:

- the added coat can triple the sheet mass (a 3 mm coat at 1,300 kg/m3 adds about 3.9 kg/m2 to a 1.4 kg/m2 sheet), so the mass term is printed beside the headline (H4b), not folded in: no sourced mass-inclusive formula was found, therefore FR-3 keeps the eta-only headline;
- an installed roof loses energy at fixings and edges, so a bare `eta` of 0.001 overstates any benefit;
- below the first modes and in the non-resonant (mass-controlled) range damping does little;
- coating moduli and loss factors depend on temperature and frequency; one value at 25-30 C is used.

Hopkins, *Sound Insulation* (2007) is the cited text; it was not opened. Vendor tests: [Raincheck table](https://www.soundreduction.co.uk/products/acoustic-membranes/raincheck/) (4.6-6.3 dB heavy rain, 40-60 % coverage, 1 mm membrane), [Pyrotek case study](https://www.pyroteknc.com/case-studies/attenuation-of-rainfall-noise-on-metal-roofing) (10-11 dB sprayed, minimum treatment). Methods differ; the standard rain test is ISO 10140-5 (rain box, BLOCKED-23).

## Q3. Constants (all status scenario; see `configs/acoustic.yaml`)

| Constant | Value | Basis |
|---|---|---|
| Sheet thickness | 0.5 mm | owner-confirmed 2026-12-07 |
| Sheet E, rho | 70 GPa, 2730 kg/m3 | supplier data seen in snippets (makeitfrom, Engineering Toolbox, Austral Wright) |
| Sheet eta | 0.001 | patent snippet for uncoated 1 mm steel; none found for aluminium |
| Coating E, eta, rho | 0.03 GPa, 0.2, 1500 kg/m3 | rubbery filled acrylic above its glass transition; BASF brochure snippet lists Acronal 4848 at -24 in an unlabelled numeric column; no modulus measured |
| Damping coat E, eta | 0.0306 GPa, 0.66 | geometric means of the claim limits (7.8-120 MPa, tan delta 0.4-1.1) of two patent snippets |
| Damping coat rho | 1300 kg/m3 | midpoint of 1000-1600 |

The damping-coat values were fixed by the geometric-mean rule before any model run, so they are not tuned to H4. The coating values are the least certain: if the real midcoat is glassy (hundreds of MPa) rather than rubbery, H3 could change; the tap test (D1 against D0) is what settles it.

## Q4. Indonesian availability

Search 2026-12-07 found no tested anti-noise paint for aluminium or zinc roofing and no named damping coat on sale in Indonesia. Articles recommend under-roof insulation (EPS, foil, bubble foil) or a different material (galvalume, polycarbonate). One Petra Christian University study of roof paint as sound insulation exists (method only in the snippet). Foil-faced butyl tape is sold in Indonesia as a roof sealing tape (a constrained-layer treatment); no datasheet was read. All product lines in the lab protocol therefore say "to be confirmed".
