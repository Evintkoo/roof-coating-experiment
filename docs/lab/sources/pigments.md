# Pigment datasheet research (2026-12-08)

"read" = I read the page/PDF text myself. "snippet" = only a search-result summary. Some read PDFs were extracted with pdftotext.

## TiO2 (Lomon BILLIONS R-996, sold in Indonesia)
| Quantity | Value | Unit | Source | Status |
|---|---|---|---|---|
| TiO2 content | 95 (XRF) | % | https://www.chemategroup.com/wp-content/uploads/2025/11/BILLIONS-R-996-TiO2-TDS.pdf | read |
| Specific gravity | 4.1 (ISO 787-10) | g/cm3 | same | read |
| Tamped bulk density | 1.2 | g/cm3 | same | read |
| Oil absorption | 18 (ISO 787-5) | g/100 g | same | read |
| Surface treatment | alumina + zirconia, organic treatment present; sulfate process; ISO 591 R2; PW6; pH 7.0 | - | same | read |
| Mean particle size | NOT in the TDS | - | - | - |
| Density, alt. | 4.26 (relative density, Dutch SDS) | g/cm3 | https://nextsds.com/sds/nl/281331501297633/titanium-dioxide-lomon-r-996 | snippet |
| Packaging | 25 kg bags (TDS) | - | same Chemate TDS | read |
| Indonesia price | Rp 70.000/kg, min order 1 kg, stock 212, ships from Balaraja Tangerang, listed 10 Aug 2023 (stale) | IDR/kg | https://en.indotrading.com/jual-titanium-dioxide-rutile (search listing for "Lomon 996"; page itself returned 403) | snippet |
| Small bags | 1 kg minimum order on Indotrading means 1 to 5 kg samples are plausible. Seller not confirmed. | - | same | snippet |
| Export price | US$1,700-1,900/t (made-in-china), US$999-1,699/t (alibaba) | USD/t | https://www.alibaba.com/product-detail/Tio2-Rutile-Lomon-996_50046209564.html | snippet |

The repo's 4.2 g/cm3 is higher than this grade's TDS value of 4.1. Neither is wrong, because the CPM and Kronos values are different grades.

## BaSO4 (blanc fixe)
| Quantity | Value | Unit | Source | Status |
|---|---|---|---|---|
| Solvay Blanc Fixe HD 80: average particle size | 1 | um (average, not median) | https://www.solvay.com/en/chemical-categories/rare-earth-and-metal-oxides/barium-and-strontium/blanc-fixe | read (table) |
| HD 80 oil index | 14 | g/100 g | same | read |
| Other Solvay grades (avg size / oil index) | JM3B 0.7 / 14; Brilliant 0.8 / 13; N 1.7 / 13; G 4 / 12 | um; g/100 g | same | read |
| Density, refractive index, BaSO4 % | not given on the Solvay page ("further specifications on request") | - | same | read |
| Density, generic | 4.36 (blanc fixe, CAMEO); 4.49 (Brenntag, barium sulphate) | g/cm3 | https://cameo.mfa.org/wiki/Blanc_fixe ; https://www.brenntag.com/en-be/products/barium-sulphate.html | snippet |
| Refractive index | 1.636 (alpha, Wikipedia); 1.62-1.64 synthetic (CAMEO) | - | https://en.wikipedia.org/wiki/Barium_sulfate ; https://cameo.mfa.org/wiki/Barium_sulfate | snippet |
| Indonesia price | Rp 10.000/kg for "BaSO4 200 mesh" (stock 0, not precipitated or 1 um grade) | IDR/kg | https://en.indotrading.com/cocreateinternationalindonesiascimplifychemtech/barium-sulphate-pure-200-mesh-p1749816.aspx | snippet |
| Indonesia price | Rp 123/kg for "Barium Sulphate Filler", min 1 kg; very likely a placeholder price, do not use | IDR/kg | https://en.indotrading.com/jual-barium-sulphate | snippet |
| India precipitated BaSO4 | INR 48-60/kg, 25 kg bags, 1000 kg for the bulk price | INR/kg | https://m.indiamart.com/impcat/barium-salts.html | snippet |

## Optics
| Quantity | Value | Source | Status |
|---|---|---|---|
| Rutile n, visible | about 2.7 | https://coolcolors.lbl.gov/LBNL-Pigment-Database/assets/LBNL-commentary/white.pdf | read |
| Optimum rutile size, visible | about 0.2 um (Mie, 0.22 um, in n=1.5 binder, s about 12 /um at 550 nm) | same | read |
| Binder n in that model | 1.5 | same | read |
| Optimum rutile size, solar NIR | about 0.40 um and larger; at 0.40 um it also scatters significant visible light | patent https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/8828519 | snippet |
| Other visible optimum values | about 0.24 um at 560 nm (patent above); about 250 nm (Malvern); about 280 nm (UL Prospector) | https://ulprospector.ul.com/21218/pc-the-efficient-use-of-tio2-pigment/ | snippet |
| Acrylic resin n | 1.50-1.57 (patent); about 1.55 for coating binders | https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/5380360 | snippet |

## Cool-roof film (item 4)
| Quantity | Value | Source | Status |
|---|---|---|---|
| White acrylic basecoat | TiPure R-960 rutile at 30% PVC, DFT about 30 um on tile, gave SR 0.79 on gray concrete (0.62 on shingle at about 20 um) | Levinson, Akbari, Berdahl et al., LBNL, https://www.osti.gov/servlets/purl/986314 | read |
| Same paper | Raising basecoat and topcoat from 20 to 30 um (50% more material) estimated to raise SR by about 0.02-0.12, so thickness is a limiter at 20-30 um | same | read |
| Benchmark | ASTM C1483 radiation control coating needs SR 0.8 and emittance 0.8 | https://www.paint.org/wp-content/uploads/2021/09/Waterborne-Acrylic-Elastomeric-Roof-Coatings_Sept-2016.pdf | snippet |
| Thick roof coatings | dry film about 15-20 mil (about 380-510 um) | same | snippet |
| Product claims | Sikalastic-515 AC lists initial SR 0.83 on one page and 0.90 on another (the pages conflict) | https://usa.sika.com/en/construction-products/liquid-applied-roofing/sikalastic-roofcoat/acrylics/sikalastic-515-ac.html | snippet |

## Not found
- A paper or LBNL/CRRC source giving TiO2 PVC and DFT for SR above 0.85 on a metal (aluminium) roof. The nearest source gives SR 0.79 with 30% PVC at 30 um. Treat SR above 0.85 as not supported by what I found.
- R-996 mean particle size. The Lomon TDS omits it, and I did not check the specialchem page (login-gated).
- Whether any Indonesian seller really sells 1 to 5 kg bags. The 1 kg minimum order is from a snippet, and the listing page returned 403.
- A grade-specific BaSO4 density from Solvay, Sachtleben, Omya or Gael Vada, and a median size. Solvay gives average size only.
- An Indonesian listing for 1 um precipitated BaSO4, and Gael Vada Indonesia or Omya datasheets (not searched).
- A citable acrylic or PMMA n of 1.49. Sources give 1.5 to 1.57.
- Peer-reviewed SR-vs-PVC data (the Springer JCTR 10.1007/s11998-017-9973-y paper is paywalled and I could not read it).
