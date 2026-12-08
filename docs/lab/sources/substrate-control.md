# Substrate, control and test-method research (2026-12-08)

"page read" = I fetched the page/PDF and read the text. "snippet" = search-result summary only, not opened.

## Conclusion table

| Quantity | Value | Unit | Source | Status |
|---|---|---|---|---|
| Unpainted galvanized steel (mirror-like new), solar reflectance, new | 0.66 | - | Kriner/Miller/Desjarlais, ORNL Buildings VIII (2001) https://web.ornl.gov/sci/buildings/conf-archive/2001%20B8%20papers/115_Kriner.pdf | page read |
| same, after 30 days outdoor | 0.32 | - | same | page read |
| same, thermal emittance new -> weathered | 0.06 -> 0.09 | - | same | page read |
| Unpainted 55% Al-Zn steel (Galvalume), R/E designation new | 0.69 / 0.06 | - | same, Table 1 | page read |
| Unpainted Al-Zn steel, 2 yr weathered | R 0.58-0.62 range in Table A-1 for Al-Zn types; R64E08 (acrylic-coated) fell ~10% | - | same, Table 2/A-1 | page read (partial; I did not parse every row) |
| Metal roof, unpainted corrugated, solar reflectance | 0.30-0.50 | - | EPA Reducing Urban Heat Islands draft, Table 2 https://www.epa.gov/sites/default/files/2014-06/documents/coolroofscompendium.pdf | page read |
| same, thermal emittance | 0.05-0.30 | - | same | page read |
| Built-up roof with aluminum coating, R / E | 0.25-0.60 / 0.20-0.50 | - | same | page read |
| Bare/metallic roof surface temp midday summer | 66-77 | deg C | same | page read |
| Aluminum coating: initial ~0.6, ~0.4 after a few years | ~0.6 -> ~0.4 | - | ORNL snippet via search (https://web.ornl.gov/sci/buildings/tools/radiation-control/ now 302 to not-found) | snippet only; it is a paint, not mill finish |
| White- and aluminum-coated surfaces, loss of SR over exposure | ~25 % | relative | ORNL Pub24436 https://info.ornl.gov/sites/publications/files/Pub24436.pdf | page read (statement in text); emittance of metals rises on oxidation (same page, "Unpainted metals will over time oxidize") |
| Propan Heatproof HPR-980 total solar reflectance (300 um DFT) | White ~85 %; Grey ~47 % | % | Propan brochure https://www.propanraya.com/wp-content/uploads/2025/01/Brosur-Heatproof.pdf (B01/HPR980/1120123/OMP) | page read |
| HPR-980 solar reflective index (300 um DFT) | White ~110; Grey ~55 | stated "%" in brochure | same | page read; test method not named in brochure |
| HPR-980 coverage | 0.5 L/m2 at 300 um DFT; theoretical 2 m2/L; recommended 2 coats of 250 ml | - | same | page read |
| HPR-980 drying | touch 60 min; full 24 h; ready to use after 24 h | - | same | page read |
| HPR-980 pack sizes | 1 L, 4 L, 20 L | - | same | page read |
| HPR-980 adhesion on metal | > 1.5 N/mm2 (ASTM D4541); elongation > 250 % (D412); tensile > 1 N/mm2; gloss doff | - | same | page read |
| HPR-980 brochure claim | room temp -5 deg C (UV Shield) | - | same | page read, marketing |
| ASTM D3359-23 Method A | coatings > 125 um (5 mil) total thickness | - | https://store.astm.org/d3359-23.html | page read |
| ASTM D3359-23 Method B | coatings < 125 um (5 mil); not suitable above 125 um unless wider cuts and explicit purchaser/seller agreement | - | same | page read |
| BRIN contact angle (Microscop Contact Angle Analyzer) | Rp 200.000 per sample; 14 working days; via elsa.brin.go.id | IDR | BRIN standar pelayanan https://elsatur.brin.go.id/public/uploads/layanan_file/10144/standar_pelayanan_10144.pdf | page read |
| BRIN contact angle sample limits | solid, flat, smooth, clean, non-porous; ~2 x 2 x 1.5 cm max; test liquid distilled water | - | https://elsa.brin.go.id/layanan/index/Contact Angle Service/10144 (via search) | snippet only |
| Al sheet 3003, 0.6 mm (measured 0.53), 1 m x 50 m roll | Rp 3.050.000 per roll, ex VAT, Bandung listing, mill cert | IDR | https://en.indotrading.com/jual-plataluminium/3 (via search; direct fetch 403) | snippet only |
| Al 1100, 0.5 mm, 1 m x 50 m roll | Rp 4.525.000 ex VAT, page updated Feb 2026 | IDR | Indotrading, harijayamakmur1 https://en.indotrading.com/harijayamakmur1/alumunium-sheet-05mm-x-1-m-x-50-m-p1990555.aspx | snippet only |
| 0.5 mm Al sheet, 1.2 x 2.4 m, alloy not stated | IDR 336.000 ex VAT, Surabaya listing | IDR | https://en.indotrading.com/surabaya/jual-plataluminium/12 (via search) | snippet only; alloy unverified |

## What this means for the repo assumptions
- Bare mill-finish Al SR 0.65 (bounds 0.55-0.75): consistent with fresh bare metal (0.66-0.69 for galvanized/Al-Zn steel, mirror finish) but those are steel, not AA 3003. No measured mill-finish AA 3003 value found. Weathering can halve SR within weeks (0.66 -> 0.32 in 30 days for galvanized), so 0.65 holds for fresh, handled, clean sheet only; the lower bound 0.55 is not protective for outdoor or soiled coupons.
- Emittance 0.09: sits between 0.06 (new, measured) and 0.09 (weathered) from Kriner, and inside EPA unpainted metal range 0.05-0.30. Fine as a scenario; oxidation raises it.
- Control C1: the brochure gives TSR white ~85 % / grey ~47 % at 300 um DFT. That is a manufacturer figure, test standard not named. The Scribd TDS copy (https://www.scribd.com/document/708555647/108-HEATPROOF-980) fetched with no technical table (page read, nothing usable). The brochure coverage (0.5 L/m2 = 300 um, 2 coats of 250 ml) is lower than the Scribd TDS "3+ coats" claim in the repo; reconcile before quoting.
- ASTM D3359: repo claim "Method B up to ~125 um" is correct for the 2023 edition. Correction: Method A is for > 125 um; Method B for < 125 um. Older editions (<=2009) framed A as field, B as lab; 2017-2022 wording per search snippet only. A 300 um control film is above the Method B range, so Method A (X-cut) or an agreed wider-cut Method B applies. Note the ASTM page says AI use of the standard is prohibited; I quoted only the scope sentences.

## Not found (do not invent)
- Any measured SR/emittance of mill-finish AA 3003 or 1100 sheet. LBNL cool roofing materials database link was reported broken; CRRC directory (https://coolroofs.org/directory/roof) not queried (JS app). Alcoa/Novelis/Kaiser data: not found.
- ORNL cool roof calculator values for bare aluminium: not found.
- HPR-980 density, solids, VOC, recoat time, SRI test method: not in brochure or Scribd page.
- Any Tokopedia/Shopee/distributor listing or IDR price for Heatproof HPR-980 (searches returned propane gas results). Archify lists a Propan contact page (https://www.archify.com/id/product/propan/contact), snippet only. Brochure contact: Propan Raya ICC, 08111 381 686 (page read).
- Published TSR for alternative Indonesian coatings: Nippon SolaReflect (SG/MY pages, "up to 5 deg C", no TSR in snippet; TDS https://nipponpaint.com.sg/trade/cool-coatings/wp-content/uploads/TDS-Solareflect_17.02.2021-1.pdf not opened, may hold TSR), Jotun Jotaroof (https://www.jotun.com/id-id/decorative/products/exterior/all-exterior-products/jotaroof, "2X heat reflective", no number, snippet), Aquaproof Heatgard (-20 deg C claim, in-house test, snippet). Dulux, Avian, Mowilex, Sika: nothing found.
- Tokopedia 3003/1100 0.5 mm sheet listings with price; Tokopedia pages did not render product data. 10x10 cm cut pieces: no seller found (ask Indotrading sellers for cut-to-size).
- Indonesian lab for solar reflectance (ASTM C1549/E903) service: none found. ITB, UI, UGM, Sucofindo, Balai Besar: no hit for either reflectance or contact angle (UGM LPPT/FTP results were food/water chemistry).
- Portable reflectometer/emissometer: Devices & Services SSR (0.3-2.5 um, 20 deg incidence, an SSR v6.0 exists at NAL India https://nal.res.in/en/node/210, snippet) and AE1 emissometer: no price, no Indonesian distributor; quote-only, from Dallas vendor. Kriner used the D&S portable emissometer (calibrated with 0.89 and 0.06 standards, accuracy +-0.014) and reflectometer (+-0.003), page read.
- Goniometer: DKSH Indonesia lists Biolin Attension Theta, Jakarta, +62 21 2988 8557 (snippet, https://technology-products.dksh.com/product/biolin-optical-tensiometers/); Ossila goniometer USD 3,000 listed (snippet). No Indonesian price.
