# Recipes for the four candidates, and the lab pack

> **Model output, not a measurement.** The first three recipes are the shortlisted candidates of the committed model run, the fourth (SP-031H) is SP-031 with a hydrophobic topcoat; all are converted from model variables (thicknesses, fractions) into masses. The models are uncalibrated (BLOCKED-1), the corrosion, wetting and delamination numbers are proxies, and every interval is parameter uncertainty only. These are starting recipes for coupon tests, not formulations that are known to work.

Source run: `plan-08-run` (seed 20261121, 256 draws, run id 20261121T172730601-6a7a8fba). Workbook: `docs/lab/spandek-lab-workbook.xlsx` (live formulas; this file is generated from the same calculation by `scripts/lab/build_lab_pack.py`). Constants and their sources: `configs/lab_recipe.yaml`.

## The four recipes at a glance

| | SP-075 high-performing | SP-031 balanced | SP-046 low-cost | SP-031H hydrophobic topcoat |
|---|---|---|---|---|
| Primer GPTES : TEOS (mol) | 0.62 : 0.38 | 0.73 : 0.27 | 0.63 : 0.37 | 0.73 : 0.27 |
| Primer DFT (um) | 7.8 | 11.6 | 4.7 | 11.6 |
| Midcoat PVC (pigment / dry film) | 0.338 | 0.310 | 0.163 | 0.310 |
| Midcoat TiO2 : BaSO4 (pigment volume) | 0.78 : 0.22 | 0.76 : 0.24 | 0.68 : 0.32 | 0.76 : 0.24 |
| Midcoat DFT (um) | 205 | 175 | 104 | 175 |
| Topcoat MTES : TEOS (mol) | 0.62 : 0.38 | 0.41 : 0.59 | 0.78 : 0.22 | 0.80 : 0.20 |
| Topcoat DFT (um) | 3.9 | 9.7 | 6.1 | 3.5 |
| Model r_solar, initial | 0.944 [0.942, 0.947] | 0.920 [0.914, 0.926] | 0.914 [0.909, 0.918] | n/a |
| Model contact angle, PROXY (deg) | 73.2 [64.3, 110.8] | 58.6 [38.6, 103.8] | 84.7 [77.5, 117.0] | n/a |
| Model corrosion index, PROXY | 0.701 [0.595, 0.827] | 0.612 [0.490, 0.784] | 0.817 [0.746, 0.868] | n/a |
| Model delamination index, PROXY | 0.382 [0.381, 0.382] | 0.178 [0.173, 0.193] | 0.612 [0.612, 0.612] | n/a |
| Model cost index (relative units, not IDR) | 0.639 | 0.589 | 0.343 | n/a |
| Model decision | go to coupon lab | go to coupon lab | revise (delamination proxy 0.612 over the 0.5 limit) | not modelled: SP-031 with a hydrophobic topcoat (owner decision) |

SP-031H is SP-031 with its topcoat replaced by the most hydrophobic one the model allows (MTES 0.80, 3.5 um, thin so it cracks less). It has no model run: every model row above is n/a, and the delamination proxy for it would rise because the formula penalises MTES (an assumed ranking, see digital-review.md finding 2). It is there to answer one lab question: does a high-MTES sol-gel topcoat reach 110 deg, and does it still adhere? Compare it with SP-031 (C4 against C4). If contact angle stays under 90 deg, the film needs texture or a fluorinated or silane-modified top layer. Only C4 coupons are made for it.

SP-046 is in the pack because the blueprint asks for three candidates (section 7.4) and it is the low-cost arm; the model itself says "revise" for it. Keep it as the arm that tests the low-PVC, high-MTES corner, and expect it to be the one most likely to fail adhesion.

## SP-075 (high_performing)

Batch: one independent batch of each layer per replicate (3 replicates). Coupons coated from one batch: primer 3, midcoat 5, topcoat 4. Batch size is 30% over the need and is never below the minimum batch.

### Primer (GPTES : TEOS sol-gel, target 7.8 um dry)

| Ingredient | Per batch | Note |
|---|---|---|
| GPTES | 3.415 g (3.401 mL) | 0.62 of the silane moles |
| TEOS | 1.557 g (1.669 mL) | 0.38 of the silane moles |
| Deionised water | 3.604 g | r = 3 mol per mol Si-OR |
| Ethanol, absolute | 16.4 g | balance to 25.0 g of sol (10% oxide-equivalent) |
| Dilute acid | to apparent pH 4.25 | dropwise; record the volume |

Per coupon: dry mass 0.1173 g (balance resolution 0.09% of it at 0.1 mg).

### Midcoat (TiO2 / BaSO4 in acrylic, PVC 0.338, target 205 um dry)

| Ingredient | Per batch | Note |
|---|---|---|
| TiO2 rutile | 15.59 g | 0.78 of pigment volume |
| BaSO4 | 4.66 g | 0.22 of pigment volume |
| Acrylic emulsion (as supplied) | 18.65 g | assumes 55% solids, replace with the datasheet |
| Water, dispersion step | 10.90 g | |
| Dispersant, active | 0.202 g | 1 % on pigment; not in the model |
| Batch wet mass | 50.0 g | scale-up 1.06x over the coupon need |

Per coupon: dry mass 4.433 g, wet film about 485 um, so 4 coats at <= 150 um wet. PVC/CPVC 0.75 against a scenario CPVC of 0.45.

### Topcoat (MTES : TEOS sol-gel, target 3.9 um dry)

| Ingredient | Per batch | Note |
|---|---|---|
| MTES | 4.271 g (4.772 mL) | 0.62 of the silane moles |
| TEOS | 3.094 g (3.316 mL) | 0.38 of the silane moles |
| Deionised water | 7.094 g | r = 3 |
| Ethanol, absolute | 10.5 g | balance to 25.0 g of sol |
| Dilute acid | to apparent pH 4.25 | dropwise; record the volume |

Per coupon: dry mass 0.0581 g. **A 0.01 g balance reads this to 17%: use a 0.1 mg balance.**

## SP-031 (balanced)

Batch: one independent batch of each layer per replicate (3 replicates). Coupons coated from one batch: primer 3, midcoat 5, topcoat 4. Batch size is 30% over the need and is never below the minimum batch.

### Primer (GPTES : TEOS sol-gel, target 11.6 um dry)

| Ingredient | Per batch | Note |
|---|---|---|
| GPTES | 3.681 g (3.666 mL) | 0.73 of the silane moles |
| TEOS | 1.002 g (1.074 mL) | 0.27 of the silane moles |
| Deionised water | 3.183 g | r = 3 mol per mol Si-OR |
| Ethanol, absolute | 17.1 g | balance to 25.0 g of sol (10% oxide-equivalent) |
| Dilute acid | to apparent pH 4.25 | dropwise; record the volume |

Per coupon: dry mass 0.1744 g (balance resolution 0.06% of it at 0.1 mg).

### Midcoat (TiO2 / BaSO4 in acrylic, PVC 0.310, target 175 um dry)

| Ingredient | Per batch | Note |
|---|---|---|
| TiO2 rutile | 14.41 g | 0.76 of pigment volume |
| BaSO4 | 4.85 g | 0.24 of pigment volume |
| Acrylic emulsion (as supplied) | 20.17 g | assumes 55% solids, replace with the datasheet |
| Water, dispersion step | 10.37 g | |
| Dispersant, active | 0.193 g | 1 % on pigment; not in the model |
| Batch wet mass | 50.0 g | scale-up 1.28x over the coupon need |

Per coupon: dry mass 3.642 g, wet film about 409 um, so 3 coats at <= 150 um wet. PVC/CPVC 0.69 against a scenario CPVC of 0.45.

### Topcoat (MTES : TEOS sol-gel, target 9.7 um dry)

| Ingredient | Per batch | Note |
|---|---|---|
| MTES | 2.891 g (3.230 mL) | 0.41 of the silane moles |
| TEOS | 4.895 g (5.247 mL) | 0.59 of the silane moles |
| Deionised water | 7.708 g | r = 3 |
| Ethanol, absolute | 9.5 g | balance to 25.0 g of sol |
| Dilute acid | to apparent pH 4.25 | dropwise; record the volume |

Per coupon: dry mass 0.1453 g. **A 0.01 g balance reads this to 7%: use a 0.1 mg balance.**

## SP-046 (low_cost)

Batch: one independent batch of each layer per replicate (3 replicates). Coupons coated from one batch: primer 3, midcoat 5, topcoat 4. Batch size is 30% over the need and is never below the minimum batch.

### Primer (GPTES : TEOS sol-gel, target 4.7 um dry)

| Ingredient | Per batch | Note |
|---|---|---|
| GPTES | 3.445 g (3.432 mL) | 0.63 of the silane moles |
| TEOS | 1.492 g (1.600 mL) | 0.37 of the silane moles |
| Deionised water | 3.555 g | r = 3 mol per mol Si-OR |
| Ethanol, absolute | 16.5 g | balance to 25.0 g of sol (10% oxide-equivalent) |
| Dilute acid | to apparent pH 4.25 | dropwise; record the volume |

Per coupon: dry mass 0.0704 g (balance resolution 0.14% of it at 0.1 mg).

### Midcoat (TiO2 / BaSO4 in acrylic, PVC 0.163, target 104 um dry)

| Ingredient | Per batch | Note |
|---|---|---|
| TiO2 rutile | 8.41 g | 0.68 of pigment volume |
| BaSO4 | 4.24 g | 0.32 of pigment volume |
| Acrylic emulsion (as supplied) | 30.41 g | assumes 55% solids, replace with the datasheet |
| Water, dispersion step | 6.81 g | |
| Dispersant, active | 0.126 g | 1 % on pigment; not in the model |
| Batch wet mass | 50.0 g | scale-up 2.70x over the coupon need |

Per coupon: dry mass 1.675 g, wet film about 221 um, so 2 coats at <= 150 um wet. PVC/CPVC 0.36 against a scenario CPVC of 0.45.

### Topcoat (MTES : TEOS sol-gel, target 6.1 um dry)

| Ingredient | Per batch | Note |
|---|---|---|
| MTES | 5.315 g (5.939 mL) | 0.78 of the silane moles |
| TEOS | 1.730 g (1.855 mL) | 0.22 of the silane moles |
| Deionised water | 6.629 g | r = 3 |
| Ethanol, absolute | 11.3 g | balance to 25.0 g of sol |
| Dilute acid | to apparent pH 4.25 | dropwise; record the volume |

Per coupon: dry mass 0.0911 g. **A 0.01 g balance reads this to 11%: use a 0.1 mg balance.**

## SP-031H (hydrophobic_topcoat)

Batch: one independent batch of each layer per replicate (3 replicates). Coupons coated from one batch: primer 2, midcoat 2, topcoat 2. Batch size is 30% over the need and is never below the minimum batch.

### Primer (GPTES : TEOS sol-gel, target 11.6 um dry)

| Ingredient | Per batch | Note |
|---|---|---|
| GPTES | 3.681 g (3.666 mL) | 0.73 of the silane moles |
| TEOS | 1.002 g (1.074 mL) | 0.27 of the silane moles |
| Deionised water | 3.183 g | r = 3 mol per mol Si-OR |
| Ethanol, absolute | 17.1 g | balance to 25.0 g of sol (10% oxide-equivalent) |
| Dilute acid | to apparent pH 4.25 | dropwise; record the volume |

Per coupon: dry mass 0.1744 g (balance resolution 0.06% of it at 0.1 mg).

### Midcoat (TiO2 / BaSO4 in acrylic, PVC 0.310, target 175 um dry)

| Ingredient | Per batch | Note |
|---|---|---|
| TiO2 rutile | 14.41 g | 0.76 of pigment volume |
| BaSO4 | 4.85 g | 0.24 of pigment volume |
| Acrylic emulsion (as supplied) | 20.17 g | assumes 55% solids, replace with the datasheet |
| Water, dispersion step | 10.37 g | |
| Dispersant, active | 0.193 g | 1 % on pigment; not in the model |
| Batch wet mass | 50.0 g | scale-up 3.21x over the coupon need |

Per coupon: dry mass 3.642 g, wet film about 409 um, so 3 coats at <= 150 um wet. PVC/CPVC 0.69 against a scenario CPVC of 0.45.

### Topcoat (MTES : TEOS sol-gel, target 3.5 um dry)

| Ingredient | Per batch | Note |
|---|---|---|
| MTES | 5.427 g (6.063 mL) | 0.80 of the silane moles |
| TEOS | 1.585 g (1.699 mL) | 0.20 of the silane moles |
| Deionised water | 6.580 g | r = 3 |
| Ethanol, absolute | 11.4 g | balance to 25.0 g of sol |
| Dilute acid | to apparent pH 4.25 | dropwise; record the volume |

Per coupon: dry mass 0.0525 g. **A 0.01 g balance reads this to 19%: use a 0.1 mg balance.**

## What the model review changes for the lab

See `docs/lab/digital-review.md`. In short: the model cannot tell you the contact angle or the primer/topcoat crack limit; the lab is where these are decided, so the workbook measures them first and compares with the model afterwards.

## Coupon design

3 candidates x {C2, C3, C4} + SP-031H x {C4} + C0 bare + C1 commercial, 3 replicates. Each replicate uses its own batch of every layer, so the three replicates are independent in the batch as well as in the coupon. Set A (36 coupons): all non-destructive tests, adhesion last. Set B (27 coupons: C0, C1, C3, C4 of each candidate, C4 only for SP-031H): corrosion. 6 spares, 69 coupons in all. Coupon numbers, replicate and blind codes are randomised with seed 20261203 and fixed in the workbook.

**How to read the results.** Three replicates per condition is a screening design, not a hypothesis test: report each condition's mean, minimum and maximum, do not quote p-values, and treat a difference smaller than the spread of the replicates as no difference. The gates in the `Gates` sheet are fixed before the first coupon is coated. Decision rule after the gates: SP-031H passes all four gates, it becomes the recipe for the 1 m2 pilot patch in `roof-application.md`; if only contact angle fails, SP-031 goes to the pilot patch instead; if adhesion fails on both, stop and report.

## Open items

Decided here (2026-12-04, from search results; see Procedure L0 to L2c in the workbook):

- **Binder**: BASF Acronal 4848 (acrylic dispersion for elastomeric roof coatings): solids about 55 %, Tg -24 C, viscosity 200 cps (BASF Brilliance Roof brochure). Density and polymer density are measured on the lot bought (L0 formula), not assumed.
- **C1**: Propan Heatproof HPR-980, applied per its datasheet (3 coats or more, 300 to 600 um dry, recoat 2 h at 30 C). Its reflectance is the maker's claim.
- **Aluminium sheet**: AA 3003 mill finish (Indonesian listings found for 3003 and 1100 sheet on indotrading.com, e.g. 1100 at 0.7 mm, 1 m x 2 m, IDR 310,000 ex-VAT, and 3003 at 0.6 mm in rolls; no 3105 sheet listing found, so 3105 is dropped); cleaned per ASTM D1730 practice (solvent wipe, inhibited alkaline wash, deionised rinse, water-break test).
- **Adhesion**: ASTM D3359 Method A (X-cut) on every coated coupon.
- **Pot life, pre-hydrolysis time and cure times** of the sols: found on a pilot batch of each sol before the replicates are coated, then frozen (L1, L3).

Cannot be closed from a desk (preflight P0 stops the work until each is done):

1. Ask for a small lot and the datasheet: BASF Indonesia (dispersions and resins page exists, no local listing or price found for Acronal 4848); Propan Raya (HPR-980 brochure and distributor contact on propanraya.com, no marketplace listing found); a 3003 sheet seller (asking for alloy, temper, mill finish, mill certificate). HPR-980 reflectance and density are not in its datasheet.
Where the base materials come from (search results of 2026-12-04, nothing verified by an order):

- **Silanes (GPTES, TEOS, MTES)**: Merck/Sigma-Aldrich lists MTES (818819) in its Indonesia catalogue; use the same catalogue numbers as the constants. Bulk offers found were Indian (TEOS technical grade about INR 220 to 230 per kg in 190 kg drums), too large for coupons.
- **Acrylic emulsion**: no Indonesian bulk seller found. Pure acrylic emulsion is offered in 50 to 220 kg drums from India (INR 90 to 135 per kg) and by Chemzip (46 to 52 % solids), and Dow sells Primal EC-4811 for elastomeric roof coatings. For a lab batch of about 100 g, ask BASF Indonesia or a local paint-raw-material distributor for a sample of any pure-acrylic roof-coating emulsion; the workbook takes its solids and density from the L0 measurement, so the recipe masses follow whichever emulsion arrives.
- **TiO2 rutile, BaSO4**: not searched for in Indonesia; any paint-grade rutile and blanc fixe with a certificate of analysis will do, the workbook takes their densities from Inputs.

Sourcing search of 2026-12-08 (search results only; no price, stock or grade confirmed, ask each for a quote, the datasheet and a certificate of analysis):

- **TEOS and MTES**: Merck Millipore's Indonesian pages list TEOS (800658) and MTES (818819, 250 mL bottle), price on request: https://www.merckmillipore.com/ID/id/product/Triethoxymethylsilane,MDA_CHEM-818819 and https://www.merckmillipore.com/ID/id/product/Tetraethyl-orthosilicate,MDA_CHEM-800658. No Indonesian bulk seller of either was found; Indian MTES offers are 180 kg drums.
- **GPTES**: no seller found at all in this search (Sigma-Aldrich 50059 is the catalogue number the constants use). Ask Merck/Sigma-Aldrich Indonesia; a 3-glycidoxypropyltriethoxysilane of the same CAS from another maker is acceptable if its datasheet gives molar mass and density.
- **TiO2 rutile**: IndoTrading lists several Indonesian sellers (Saranamitra Intikimia: rutile and anatase, 25 kg bags, for paint; Lomon R996 in 25 kg bags): https://en.indotrading.com/jual-titanium-dioxide-rutile. 25 kg is far more than the lab needs, so ask for a small sample bag. Confirm it is rutile and paint grade.
- **BaSO4 (blanc fixe)**: a Gael Vada Indonesia barium sulphate listing exists on IndoTrading but its grade is unclear; Omya Blanc Fixe F is a paint-grade product (manufacturer page, not a local seller). Ask for a precipitated (blanc fixe) grade with a mean size near 1 um.
- **Acrylic emulsion**: no seller of pure acrylic emulsion found in Indonesia (only finished waterproof coatings such as Aquaproof on Tokopedia, which are not a binder). Ask BASF Indonesia or a paint-raw-material distributor for a sample; the workbook takes solids and density from the lot you receive.

Data gathered 2026-12-08 (four web-research passes; full tables with URLs and page-read or snippet flags are in `docs/lab/sources/`):

- **Acronal 4848 (BASF TDS, read in full)**: solids ca. 55 %, emulsion density 1.02 g/cm3, pH 8.5, 200 mPa s. The 1.10 g/cm3 polymer density stays a placeholder (the emulsion density is not the polymer density). Dry-acrylic refractive index 1.48 and CPVC 0.45 have no source.
- **TiO2 (Lomon BILLIONS R-996 TDS, read)**: 95 % TiO2, density 4.1 g/cm3 (the pack uses 4.2: replace with the CoA of the lot), oil absorption 18 g/100 g, no particle size. IndoTrading shows about Rp 70.000/kg with a 1 kg minimum (2023 snippet, page not readable). **BaSO4 (Solvay HD 80 page, read)**: mean size 1 um; density 4.36 to 4.49 and n 1.62 to 1.64 are snippets only.
- **Bare aluminium**: no measured value for AA 3003 or 1100 exists in what was found. ORNL measured unpainted galvanized steel at 0.66 reflectance and 0.06 emittance new, 0.32 and 0.09 after 30 days outdoors; the EPA compendium gives 0.30 to 0.50 and 0.05 to 0.30 for unpainted corrugated metal. The model's 0.65 holds only for fresh clean sheet.
- **HPR-980**: brochure (read) gives 85 % total solar reflectance white at 300 um, coverage 0.5 L/m2, 2 coats, touch-dry 60 min, full dry 24 h, packs 1, 4 and 20 L. No Indonesian listing or price found.
- **ASTM D3359-23 (read)**: Method B is for coatings under 125 um, Method A for thicker; every coated coupon here is thicker, so Method A is right.
- **Sol-gel literature (4 sources read, the rest snippets)**: recipes in the literature use GPTMS (the trimethoxy silane), not GPTES, and pH about 2.2 to 2.5, not 4.25; a single dip gave 3.4 um; multilayers dried between coats cracked and lifted; no pot life, no crack limit per coat and no 1.5 g/cm3 film density were found; adhesion on pure Al rose from 3.3 to 5.4 MPa with the film, and a boiling-water pretreatment of the aluminium gave the largest gain (+210 %). **Contact angle**: plain smooth MTES:TEOS films measured 75 to 86 deg; the only value above 100 deg read in full was 103 to 106 deg, from a 3:1 MTES:TEOS sol aged 10 days with a textured surface after 200 C calcination. No smooth film above 110 deg was found, so SP-031H is expected to land under 110 deg unless it is textured or fluorinated. Its pilot sol should therefore try pH 2.5 beside 4.25 and 2 to 3 thin passes (L1 and L3 already say to find pot life on the pilot batch).
- **Services and prices (snippets unless stated)**: BRIN contact-angle test Rp 200.000 per sample, 14 working days, booked at elsa.brin.go.id (page read); aluminium 3003 roll 0.6 mm x 1 m x 50 m Rp 3.050.000 ex VAT, 0.5 mm sheet 1.2 x 2.4 m Rp 336.000 ex VAT (IndoTrading); DKSH Indonesia lists a Biolin Attension Theta goniometer, no price; TEOS about USD 29 per 500 mL (TCI, foreign reference); GPTES (Sigma 50059) about EUR 445 per 50 mL, so check whether a cheaper GPTMS is acceptable before ordering (a different molar mass, 236.3 g/mol, would need new constants). No Indonesian reflectance-testing lab found.

2. A 0.1 mg balance for the gravimetric thickness of the thin layers.
3. Prices: relative cost index only (BLOCKED-4).
4. The model's C1 stays a US datasheet product (BLOCKED-17); the lab C1 is HPR-980.

## Sources of the constants

Silane molar masses and densities: Sigma-Aldrich catalogue entries 50059 (GPTES), 86578 and 131903 (TEOS), 818819 (MTES). Rutile density: CPM Industries R-500/R-602, Kronos 2190 datasheets. BaSO4 density: NOAA CAMEO Chemicals and the CAMEO wiki entry for blanc fixe. Binder: BASF Acronal 4848, solids about 55 %, Tg -24 C, 200 cps (BASF Acronal 4848 TDS, read in full 2026-12-08: solids ca. 55 %, emulsion density 1.02 g/cm3, 200 mPa s; Tg from the Brilliance Roof brochure, search snippet); polymer density 1.10 g/cm3 is a placeholder until the lot is measured. C1: Propan Heatproof HPR-980 datasheet (Scribd copy, rev 02, 2023-11-01). Adhesion cut-off: a secondary study guide, to be confirmed in the current ASTM D3359 text. All read through search results on 2026-12-03 and listed with status in `configs/lab_recipe.yaml`; replace them with the certificates of analysis of the lots used.
