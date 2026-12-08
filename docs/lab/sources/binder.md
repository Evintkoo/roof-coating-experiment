# Binder datasheet research (Acronal 4848)

Conclusion: the BASF TDS was fetched with curl and a browser User-Agent (WebFetch gets 403). It gives solids, pH, viscosity and emulsion density. It gives no Tg, MFFT or particle size.
Emulsion density is 1.02 g/cm3, so the placeholder 1.10 must not be used for the emulsion.
Dry-polymer density, dry refractive index and CPVC have no real source yet.

| Quantity | Value | Unit | Source | Status |
|---|---|---|---|---|
| Solids | ca. 55 | % (w/w) | https://basf.com/dam/jcr:8101b117-a81b-38a1-b415-d07ae025240e/basf/www/mx/documents/ACRONAL%204848%20TDS.pdf (Sept 2016 Rev 0) | page read (PDF via curl, pdftotext) |
| Emulsion density | ca. 1.02 (8.5 lb/gal) | g/cm3 | same TDS | page read |
| pH | ca. 8.5 | - | same TDS | page read |
| Viscosity | ca. 200 | mPa s, Brookfield RV, spindle 2, 100 rpm, 25 C | same TDS | page read |
| Dispersion type, freezing | anionic; freezes below 0 C | - | same TDS | page read |
| Shelf life | 6 months from delivery | - | same TDS | page read |
| Tg | -24 | C (unit assumed) | BASF "Brilliance Roof brochure" https://download.basf.com/p1/8a8081699731628e0197547d99640053/en/Brilliance_Roof_brochure_-_Several_products | snippet only (also lists 55 solids, 200 cps) |
| MFFT, particle size | not found | | not in the TDS or the search results | not found |
| Guiding formulation PVC | 33 | % | same TDS, page 2 | page read |
| Guiding formulation properties | solids 55.81 vol%, 66.22 wt%; density 10.93 lb/gal; 14d tensile 425, elongation 513 (units not given); water swell 13 (%, unit not given); solar reflectance 0.85; flexibility at -15 F pass | | same TDS | page read |
| Binder in that formulation | 65.25 gal of 100 gal total, i.e. 560.12 lb | | same TDS | page read |
| Dry polymer density, 100% acrylic | 1.14 (specific gravity, dry polymer; wet 1.06) | g/cm3 | Rhoplex HG-98C, Dow PDP https://www.dow.com/en-us/pdp.rhoplex-hg-98c-100-acrylic-emulsion.536540z.html | snippet only, from a search summary. This is a different (hard) acrylic, not 4848 |
| Wet emulsion density, Rhoplex MC-1834P | 1.059 | g/cm3 | https://www.dow.com/en-us/pdp.rhoplex-mc-1834-p-emulsion-polymer.154082z.html | snippet only |
| Refractive index of dry acrylic | not found | | no source found. The 1.48 in the repo is unsourced here; "1.47-1.50" is general knowledge only, not a citation | not found |
| 3M test, white elastomeric acrylic on 3003 H14 aluminium mill-finish panels | PVC 42, 52% NVV, 56.7 vol% acrylic binder, 5.3 vol% TiO2, 35.3 vol% CaCO3 (dry basis); drawdown 15-20 mil (380-508 um) dry; panels dried a minimum of 3 to 7 days before testing | | Rink and Charif Rodriguez, 3M, "Waterborne Acrylic Elastomeric Roof Coatings", CoatingsTech Sept 2016 https://www.paint.org/wp-content/uploads/2021/09/Waterborne-Acrylic-Elastomeric-Roof-Coatings_Sept-2016.pdf | page read (PDF text extracted) |
| PVC used in other work | 44 (nine acrylic dispersions, Spektrochem study) | % | https://www.pcimag.com/articles/113238-comparison-of-low-tg-acrylic-latex-binders-to-increase-durability-of-elastomeric-liquid-roofing-membranes | snippet only |
| CPVC, elastomeric acrylic with TiO2 and extenders | not found | | no source gives a number. The sources I saw only say CPVC depends on the oil absorption of the pigment blend. Formulations in the literature run PVC 33-44, i.e. below CPVC | not found |
| Acronal use limit | not recommended where water stands permanently or slope is under 2 degrees; meets ASTM D6083 and California Title 24; early rain resistance needs the Quick-Trigger 4333 additive | | 4848 TDS, page 1-2 | page read |

## Indonesian availability

- PT BASF Distribution Indonesia, Jakarta, tel +62 21 2988 6000, with quotations non-binding: https://basf.com/dam/jcr:a004be87-e15b-34ad-a9eb-61ec3cce9d2e/basf/www/id/documents/en/2121/BASF%20Indonesia%20General%20Terms%20%20Condition%20of%20Sales.pdf (snippet only).
- BASF Indonesia dispersions page names the Acronal brand, and the Acronal series is halal certified for the Cengkareng plant: https://www.basf.com/id/id/Produk/Dispersi-dan-Resin (snippet only). It does not name 4848.
- Not confirmed: that 4848 is stocked in Indonesia, any local distributor, any minimum order or sample size. A BASF TDS from the 'mx' site and the US-origin 4848 suggest it is a North American grade.
- Dow Primal EC-4811 (100% acrylic, elastomeric roof and wall, adheres to metal, resists ponding and water swelling): https://www.dow.com/en-us/pdp.primal-ec-4811-emulsion-polymer.413996z.html (page read). The page lists no property values and gives no Indonesian seller. Not checked: Synthomer, Nippon, local distributors.

## Cure, recoat and water resistance (generic, not 4848-specific, snippet only)

- APOC 246 (100% acrylic): recoat 4 to 6 h, full cure 24 to 36 h at 70 F and 50% RH; no rain within 24 h. Source: https://cdn.shopify.com/s/files/1/0669/6933/8069/files/246_Technical_Data_Sheet_E23.pdf
- Sikalastic-515 AC: dry 4 to 6 h, primer required: https://usa.sika.com/dam/dms/us01/0/sikalastic_-515_ac.pdf
- United Coatings Roof Mate: water-resistant after 3 h at 70 F and 50% RH: https://cdn.shopify.com/s/files/1/0279/5890/2922/files/United_Coatings_Roof_Mate_Top_Coat_TDS__2016.pdf
- Not found: guidance specific to aluminium substrate or to Indonesian humidity, and any water-immersion cure time for 4848.

## Not checked

ulprospector and specialchem 4848 pages, the 4848 SDS (403 on WebFetch; curl would probably work and may give pH, density and maybe more), the Brilliance Roof brochure itself, chemicalbook, scribd, ecplaza, Dow TDS for Primal EC-4811 and Rhoplex HG-98C, which were seen only in search summaries.
