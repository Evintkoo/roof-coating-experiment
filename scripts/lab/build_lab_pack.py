#!/usr/bin/env python3
"""Build the lab pack (docs/lab/recipes.md and docs/lab/spandek-lab-workbook.xlsx) from one model run.

    python3 scripts/lab/build_lab_pack.py --run reports/plan-08-run --out docs/lab

Reads: <run>/candidates.csv, <run>/candidate_cards/*.md, configs/lab_recipe.yaml.
Writes the workbook with live formulas (masses recompute when a constant on the Inputs sheet changes) and a markdown
file whose numbers come from the same calculation in Python (`recipe()` mirrors the formulas; the build asserts that).
Not part of `bun run check`; the pack is verified by recalculating the workbook in LibreOffice (see docs/lab/README.md).
Everything printed is a model output turned into masses, not a measurement.
"""
from __future__ import annotations

import argparse
import csv
import json
import math
import random
import re
from pathlib import Path

import yaml
from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill, Border, Side
from openpyxl.utils import get_column_letter
from openpyxl.workbook.defined_name import DefinedName
from openpyxl.worksheet.datavalidation import DataValidation

ROOT = Path(__file__).resolve().parents[2]
SEED = 20261203  # fixed so the coupon randomisation is reproducible
ROLES = {"SP-075": "high_performing", "SP-031": "balanced", "SP-046": "low_cost", "SP-031H": "hydrophobic_topcoat"}
ORDER = ["SP-075", "SP-031", "SP-046", "SP-031H"]
COLS = "BCDE"  # column of each candidate on the Candidates sheet, in ORDER
# SP-031H is not a model-run candidate: SP-031 with the topcoat swapped for a hydrophobic one (owner decision 2026-12-08).
# Primer and midcoat are SP-031's; the topcoat is the top of the allowed MTES range (configs/material_ranges.yaml) at a thin film.
HYBRID = {"base": "SP-031", "t1": 0.80, "t2": 3.5}
# C4 only (sets A and B): the arm exists to compare its topcoat with SP-031's, so C2 and C3 add nothing.
HYBRID_CONDS = {"A": ("C4",), "B": ("C4",)}
RESOLUTION_WARN = 0.05  # relative balance resolution above this is flagged in the pack

BLUE = Font(color="0000CC")
BOLD = Font(bold=True)
HEAD = PatternFill("solid", fgColor="1F3A5F")
HEADF = Font(bold=True, color="FFFFFF")
SECT = PatternFill("solid", fgColor="D9E2F3")
INPUT = PatternFill("solid", fgColor="FFF9DB")
WARN = PatternFill("solid", fgColor="FDE2E0")
THIN = Side(style="thin", color="BBBBBB")
BOX = Border(left=THIN, right=THIN, top=THIN, bottom=THIN)
WRAP = Alignment(wrap_text=True, vertical="top")


# ----------------------------------------------------------------------------- inputs
def load_constants() -> dict:
    d = yaml.safe_load((ROOT / "configs/lab_recipe.yaml").read_text())
    flat = {}
    for grp in ("process", "materials"):
        for k, v in d[grp].items():
            flat[k] = v
    return flat


def load_candidates(run: Path) -> dict:
    out = {}
    with open(run / "candidates.csv") as f:
        for r in csv.DictReader(f):
            if r["candidate_id"] in ROLES:
                out[r["candidate_id"]] = {
                    "p1": float(r["primer_gptes_molfrac"]), "p2": float(r["primer_dft_um"]),
                    "m1": float(r["midcoat_pvc"]), "m2": float(r["midcoat_tio2_fraction"]),
                    "m3": float(r["midcoat_dft_um"]), "t1": float(r["topcoat_mtes_molfrac"]),
                    "t2": float(r["topcoat_dft_um"]),
                }
    assert set(out) == set(ROLES) - {"SP-031H"}, "the three shortlisted candidates are not all in candidates.csv"
    for cid in out:
        card = next((run / "candidate_cards").glob(f"*_{cid}.md"))
        out[cid]["pred"] = parse_card(card.read_text())
    out["SP-031H"] = {**out[HYBRID["base"]], "t1": HYBRID["t1"], "t2": HYBRID["t2"], "pred": {}}
    meta = json.loads((run / "run_meta.json").read_text())
    meta = f"seed {meta['seed']}, {meta['n_mc']} draws, run id {meta['run_id']}"
    return out, meta


def parse_card(text: str) -> dict:
    rows = {}
    for m in re.finditer(r"^\| (.+?) \| (-?[\d.]+)(?: \[(-?[\d.]+), (-?[\d.]+)\])?(?:, nominal only.*)? \|$", text, re.M):
        name, v, lo, hi = m.groups()
        rows[name] = (float(v), float(lo) if lo else None, float(hi) if hi else None)
    return rows


# ----------------------------------------------------------------------------- python mirror of the formulas
def recipe(c: dict, k: dict, n_pr: int, n_mid: int, n_top: int) -> dict:
    V = {n: v["value"] for n, v in k.items()}
    A, ex = V["area_cm2"], V["excess"]
    out = {}

    def sol(x, dft, rho_film, m_ox_a, m_ox_b, prec_a, prec_b, rho_a, rho_b, or_a, or_b, solids, n):
        m_dry = rho_film * dft * 1e-4 * A
        m_ox = x * m_ox_a + (1 - x) * m_ox_b
        nsi_c = m_dry / m_ox
        sol_g = max(nsi_c * n * ex * m_ox / solids, V["min_batch_sol_g"])
        nsi = sol_g * solids / m_ox
        ga, gb = nsi * x * prec_a, nsi * (1 - x) * prec_b
        water = V["water_ratio_r"] * nsi * (x * or_a + (1 - x) * or_b) * V["m_h2o"]
        return dict(m_dry=m_dry, m_ox=m_ox, nsi_c=nsi_c, sol_g=sol_g, nsi=nsi, g_a=ga, g_b=gb,
                    ml_a=ga / rho_a, ml_b=gb / rho_b, water=water, etoh=sol_g - ga - gb - water, rho=rho_film)

    out["primer"] = sol(c["p1"], c["p2"], V["film_density_primer"], V["m_oxide_gptes"], V["m_oxide_teos"],
                        V["m_gptes"], V["m_teos"], V["rho_gptes"], V["rho_teos"], 3, 4, V["sol_solids_primer"], n_pr)
    out["top"] = sol(c["t1"], c["t2"], V["film_density_top"], V["m_oxide_mtes"], V["m_oxide_teos"],
                     V["m_mtes"], V["m_teos"], V["rho_mtes"], V["rho_teos"], 3, 4, V["sol_solids_top"], n_top)
    v_dry = c["m3"] * 1e-4 * A
    v_pig = c["m1"] * v_dry
    v_ti, v_ba = c["m2"] * v_pig, (1 - c["m2"]) * v_pig
    m_ti, m_ba = v_ti * V["rho_tio2"], v_ba * V["rho_baso4"]
    m_bind = (1 - c["m1"]) * v_dry * V["rho_binder_solids"]
    m_emul = m_bind / V["binder_emulsion_solids"]
    m_slurry_w = (m_ti + m_ba) * (1 / V["pigment_slurry_solids"] - 1)
    v_water = m_slurry_w + (m_emul - m_bind)
    wet_um = (v_dry + v_water) / A * 1e4
    wet_c = m_ti + m_ba + m_bind + m_slurry_w + (m_emul - m_bind) + (m_ti + m_ba) * V["dispersant_pct"] / 100
    k_scale = max(1.0, V["min_batch_mid_g"] / (wet_c * n_mid * ex))
    f = n_mid * ex * k_scale
    out["mid"] = dict(v_dry=v_dry, m_ti=m_ti, m_ba=m_ba, m_bind=m_bind, m_emul=m_emul, m_slurry_w=m_slurry_w,
                      m_disp=(m_ti + m_ba) * V["dispersant_pct"] / 100, wet_c=wet_c, wet_um=wet_um,
                      coats=math.ceil(wet_um / V["max_wet_per_coat_um"]), k_scale=k_scale,
                      m_dry=m_ti + m_ba + m_bind, rho=(m_ti + m_ba + m_bind) / v_dry,
                      b_ti=m_ti * f, b_ba=m_ba * f, b_emul=m_emul * f, b_water=m_slurry_w * f,
                      b_disp=(m_ti + m_ba) * V["dispersant_pct"] / 100 * f, b_total=wet_c * f,
                      pvc_over_cpvc=c["m1"] / 0.45)
    return out


# ----------------------------------------------------------------------------- workbook helpers
def hdr(ws, row, labels, widths=None):
    for i, t in enumerate(labels, 1):
        c = ws.cell(row=row, column=i, value=t)
        c.fill, c.font, c.alignment, c.border = HEAD, HEADF, WRAP, BOX
    if widths:
        for i, w in enumerate(widths, 1):
            ws.column_dimensions[get_column_letter(i)].width = w


def sect(ws, row, text, ncol=4):
    for i in range(1, ncol + 1):
        ws.cell(row=row, column=i).fill = SECT
    ws.cell(row=row, column=1, value=text).font = BOLD


class RecipeSheet:
    """Rows of (key, label, value-or-formula, unit, note). A '{key}' in a formula becomes the cell of that key."""

    def __init__(self, ws):
        self.ws, self.row, self.cells = ws, 1, {}

    def add(self, key, label, val, unit="", note="", inp=False, fmt=None):
        r = self.row
        self.cells[key] = f"B{r}"
        self.ws.cell(row=r, column=1, value=label).alignment = WRAP
        if isinstance(val, str) and val.startswith("="):
            val = val.format(**self.cells)
        c = self.ws.cell(row=r, column=2, value=val)
        if inp:
            c.font, c.fill = BLUE, INPUT
        if fmt:
            c.number_format = fmt
        self.ws.cell(row=r, column=3, value=unit)
        self.ws.cell(row=r, column=4, value=note).alignment = WRAP
        self.row += 1
        return f"B{r}"

    def section(self, text):
        self.row += 1
        sect(self.ws, self.row, text)
        self.row += 1


def build_recipe_sheet(wb, cid, c, counts):
    ws = wb.create_sheet(f"R_{cid}")
    ws.column_dimensions["A"].width = 52
    ws.column_dimensions["B"].width = 16
    ws.column_dimensions["C"].width = 14
    ws.column_dimensions["D"].width = 90
    ws["A1"] = f"Recipe {cid} ({ROLES[cid]}): masses per coupon and per batch"
    ws["A1"].font = Font(bold=True, size=13)
    ws["A2"] = "Model output turned into masses. Not a measurement; every constant is on the Inputs sheet. Blue cells on a yellow ground are inputs."
    ws["A2"].font = Font(italic=True)
    R = RecipeSheet(ws)
    R.row = 4
    R.section("Design values (from the model run's candidate card)")
    R.add("p1", "Primer: GPTES mole fraction, GPTES/(GPTES+TEOS)", c["p1"], "1", "model variable p1", True, "0.000")
    R.add("p2", "Primer: target dry film thickness", c["p2"], "um", "model variable p2", True, "0.0")
    R.add("m1", "Midcoat: PVC, pigment volume / dry-film volume", c["m1"], "1", "model variable m1; CPVC is not known (scenario 0.45)", True, "0.000")
    R.add("m2", "Midcoat: TiO2 share of pigment volume (rest BaSO4)", c["m2"], "1", "model variable m2", True, "0.000")
    R.add("m3", "Midcoat: target dry film thickness", c["m3"], "um", "model variable m3", True, "0")
    R.add("t1", "Topcoat: MTES mole fraction, MTES/(MTES+TEOS)", c["t1"], "1", "model variable t1", True, "0.000")
    R.add("t2", "Topcoat: target dry film thickness", c["t2"], "um", "model variable t2", True, "0.0")
    R.section("Batch size: coupons coated from one batch (each replicate gets its own independent batch)")
    R.add("n_pr", "Primer: coupons per batch", counts["primer"], "coupons", "set A + set B coupons of this candidate with a primer, one replicate", True)
    R.add("n_mid", "Midcoat: coupons per batch", counts["mid"], "coupons", "coupons with a midcoat, one replicate", True)
    R.add("n_top", "Topcoat: coupons per batch", counts["top"], "coupons", "coupons with a topcoat, one replicate", True)

    def sol_block(tag, name, a, b, x, dft, rho_film, m_ox_a, m_ox_b, m_a, m_b, rho_a, rho_b, or_a, solids, n, prec_a, prec_b):
        R.section(f"{name}: sol-gel, per coupon")
        R.add(f"{tag}_mdry", "Dry film mass needed", f"=" + rho_film + f"*{{{dft}}}*0.0001*A_cm2", "g", "density x DFT x area; Delta-m on the balance should match this (weigh before/after)", fmt="0.0000")
        R.add(f"{tag}_mox", "Mean oxide-equivalent molar mass per Si", f"={{{x}}}*{m_ox_a}+(1-{{{x}}})*{m_ox_b}", "g/mol", f"{a}-SiO1.5 and {b} as SiO2 after full condensation", fmt="0.00")
        R.add(f"{tag}_nsi", "Si needed", f"={{{tag}_mdry}}/{{{tag}_mox}}", "mol", "", fmt="0.00000")
        R.section(f"{name}: sol-gel, per batch")
        R.add(f"{tag}_sol", "Sol mass to make", f"=MAX({{{tag}_nsi}}*{{{n}}}*excess*{{{tag}_mox}}/{solids},min_batch_sol_g)", "g", "coupons x excess, but not below the minimum batch", fmt="0.0")
        R.add(f"{tag}_nsib", "Si in the batch", f"={{{tag}_sol}}*{solids}/{{{tag}_mox}}", "mol", "", fmt="0.00000")
        R.add(f"{tag}_ga", f"{a}", f"={{{tag}_nsib}}*{{{x}}}*{m_a}", "g", "weigh to 0.001 g", fmt="0.000")
        R.add(f"{tag}_gav", f"{a} (volume, if dosed by syringe)", f"={{{tag}_ga}}/{rho_a}", "mL", "", fmt="0.000")
        R.add(f"{tag}_gb", "TEOS", f"={{{tag}_nsib}}*(1-{{{x}}})*{m_b}", "g", "", fmt="0.000")
        R.add(f"{tag}_gbv", "TEOS (volume)", f"={{{tag}_gb}}/{rho_b}", "mL", "", fmt="0.000")
        R.add(f"{tag}_nor", "Si-OR groups to hydrolyse", f"={{{tag}_nsib}}*({{{x}}}*{or_a}+(1-{{{x}}})*4)", "mol", "3 per trialkoxysilane, 4 per TEOS", fmt="0.0000")
        R.add(f"{tag}_w", "Deionised water", f"=water_ratio_r*{{{tag}_nor}}*M_H2O", "g", "r = mol H2O per mol Si-OR (Inputs)", fmt="0.000")
        R.add(f"{tag}_e", "Ethanol (absolute): balance of the sol", f"={{{tag}_sol}}-{{{tag}_ga}}-{{{tag}_gb}}-{{{tag}_w}}", "g", "must be positive; if not, lower the sol solids or the water ratio on Inputs", fmt="0.0")
        R.add(f"{tag}_acid", "Acid for apparent pH (dilute acetic or HCl)", "to pH", "", "NOT pre-calculated: add dropwise to the apparent pH on Inputs, record the volume in the batch log. GPTES epoxide opens in acid over hours: record the age of the sol at each use.")
        R.add(f"{tag}_chk", "Check: ethanol positive", f"=IF({{{tag}_e}}>0,\"OK\",\"NEGATIVE\")", "", "")
        R.add(f"{tag}_res", "Balance resolution as share of the layer's dry mass", f"=balance_resolution_g/{{{tag}_mdry}}", "1", f"flag if above {RESOLUTION_WARN:.0%}", fmt="0.0%")

    sol_block("pr", "PRIMER (WP-A, GPTES:TEOS)", "GPTES", "TEOS", "p1", "p2", "film_density_primer", "M_oxide_GPTES", "M_oxide_TEOS",
              "M_GPTES", "M_TEOS", "rho_GPTES", "rho_TEOS", "3", "sol_solids_primer", "n_pr", None, None)

    R.section("MIDCOAT (WP-B, TiO2/BaSO4 in acrylic), per coupon")
    R.add("v_dry", "Dry film volume", "={m3}*0.0001*A_cm2", "cm3", "DFT x area", fmt="0.000")
    R.add("v_ti", "TiO2 volume", "={m1}*{m2}*{v_dry}", "cm3", "PVC x TiO2 share x dry volume", fmt="0.000")
    R.add("v_ba", "BaSO4 volume", "={m1}*(1-{m2})*{v_dry}", "cm3", "", fmt="0.000")
    R.add("m_ti", "TiO2 (rutile) mass", "={v_ti}*rho_TiO2", "g", "", fmt="0.000")
    R.add("m_ba", "BaSO4 mass", "={v_ba}*rho_BaSO4", "g", "", fmt="0.000")
    R.add("m_bind", "Binder solids mass", "=(1-{m1})*{v_dry}*rho_binder", "g", "", fmt="0.000")
    R.add("m_emul", "Acrylic emulsion as supplied", "={m_bind}/binder_solids", "g", "uses assumed emulsion solids; replace with the datasheet value", fmt="0.000")
    R.add("m_sw", "Water for the pigment dispersion", "=({m_ti}+{m_ba})*(1/slurry_solids-1)", "g", "", fmt="0.000")
    R.add("m_disp", "Dispersant (active)", "=({m_ti}+{m_ba})*dispersant_pct/100", "g", "not in the model", fmt="0.0000")
    R.add("wet_c", "Wet mass per coupon", "={m_ti}+{m_ba}+{m_emul}+{m_sw}+{m_disp}", "g", "defoamer and thickener not counted", fmt="0.000")
    R.add("wet_um", "Wet film thickness to deposit", "=({v_dry}+{m_sw}+({m_emul}-{m_bind}))/A_cm2*10000", "um", "dry volume plus water volume (1 g/mL)", fmt="0")
    R.add("coats", "Coats", "=ROUNDUP({wet_um}/max_wet_per_coat_um,0)", "coats", "wet film / maximum wet film per pass; scenario", fmt="0")
    R.add("m_dry", "Dry film mass (pigment + binder)", "={m_ti}+{m_ba}+{m_bind}", "g", "Delta-m target per coupon", fmt="0.000")
    R.add("rho_dry", "Dry film density", "={m_dry}/{v_dry}", "g/cm3", "used to turn a measured Delta-m into a DFT", fmt="0.000")
    R.add("pvc_cpvc", "PVC / CPVC (scenario CPVC 0.45)", "={m1}/0.45", "1", "CPVC is a scenario, not measured; above ~0.9 expect a porous film", fmt="0.00")
    R.section("MIDCOAT, per batch")
    R.add("k", "Scale-up to the minimum batch", "=MAX(1,min_batch_mid_g/({wet_c}*{n_mid}*excess))", "x", "1 means the coupon need sets the batch", fmt="0.00")
    R.add("b_ti", "TiO2 (rutile)", "={m_ti}*{n_mid}*excess*{k}", "g", "", fmt="0.00")
    R.add("b_ba", "BaSO4", "={m_ba}*{n_mid}*excess*{k}", "g", "", fmt="0.00")
    R.add("b_emul", "Acrylic emulsion (as supplied)", "={m_emul}*{n_mid}*excess*{k}", "g", "", fmt="0.00")
    R.add("b_w", "Deionised water (dispersion step)", "={m_sw}*{n_mid}*excess*{k}", "g", "", fmt="0.00")
    R.add("b_disp", "Dispersant (active)", "={m_disp}*{n_mid}*excess*{k}", "g", "", fmt="0.000")
    R.add("b_tot", "Batch wet mass", "={wet_c}*{n_mid}*excess*{k}", "g", "", fmt="0.0")
    R.add("mid_res", "Balance resolution as share of the layer's dry mass", "=balance_resolution_g/{m_dry}", "1", "", fmt="0.00%")

    sol_block("tp", "TOPCOAT (WP-C, MTES:TEOS)", "MTES", "TEOS", "t1", "t2", "film_density_top", "M_oxide_MTES", "M_oxide_TEOS",
              "M_MTES", "M_TEOS", "rho_MTES", "rho_TEOS", "3", "sol_solids_top", "n_top", None, None)
    ws.freeze_panes = "B4"
    return R.cells


# ----------------------------------------------------------------------------- coupon plan
def plan_coupons(cands) -> list[dict]:
    rng = random.Random(SEED)
    sets = []
    for rep in (1, 2, 3):
        sets.append(("A", "C0", "-", rep))
        sets.append(("A", "C1", "-", rep))
        sets.append(("B", "C0", "-", rep))
        sets.append(("B", "C1", "-", rep))
        for cid in ORDER:
            hyb = cid == "SP-031H"
            for cond in HYBRID_CONDS["A"] if hyb else ("C2", "C3", "C4"):
                sets.append(("A", cond, cid, rep))
            for cond in HYBRID_CONDS["B"] if hyb else ("C3", "C4"):
                sets.append(("B", cond, cid, rep))
    rng.shuffle(sets)
    sets += [("S", "", "", 0)] * 6
    codes = rng.sample(range(100, 1000), len(sets))
    out = []
    for i, (st, cond, cid, rep) in enumerate(sets, 1):
        layers = {"C0": "none", "C1": "commercial reflective coating", "C2": "primer + midcoat",
                  "C3": "midcoat + topcoat", "C4": "primer + midcoat + topcoat", "": "spare"}[cond]
        out.append(dict(id=f"K{i:03d}", set=st, cond=cond, cand=cid, rep=rep, layers=layers, blind=f"B{codes[i-1]}"))
    return out


def per_batch_counts(coupons, cid):
    cnt = dict(primer=0, mid=0, top=0)
    for c in coupons:
        if c["cand"] == cid and c["rep"] == 1:
            if c["cond"] in ("C2", "C4"):
                cnt["primer"] += 1
            if c["cond"] in ("C2", "C3", "C4"):
                cnt["mid"] += 1
            if c["cond"] in ("C3", "C4"):
                cnt["top"] += 1
    return cnt


# ----------------------------------------------------------------------------- main build
def build(run: Path, out: Path):
    k = load_constants()
    cands, meta = load_candidates(run)
    coupons = plan_coupons(cands)
    counts = {cid: per_batch_counts(coupons, cid) for cid in ORDER}
    wb = Workbook()
    ws0 = wb.active
    ws0.title = "README"

    # ---- Inputs
    wi = wb.create_sheet("Inputs")
    hdr(wi, 1, ["Constant", "Name", "Value", "Unit", "Status", "Source / note"], [34, 20, 12, 22, 11, 120])
    names = {"area_cm2": "A_cm2", "excess": "excess", "min_batch_sol_g": "min_batch_sol_g", "min_batch_mid_g": "min_batch_mid_g",
             "sol_solids_primer": "sol_solids_primer", "sol_solids_top": "sol_solids_top", "water_ratio_r": "water_ratio_r",
             "ph_target": "ph_target", "film_density_primer": "film_density_primer", "film_density_top": "film_density_top",
             "pigment_slurry_solids": "slurry_solids", "dispersant_pct": "dispersant_pct", "max_wet_per_coat_um": "max_wet_per_coat_um",
             "balance_resolution_g": "balance_resolution_g", "rho_tio2": "rho_TiO2", "rho_baso4": "rho_BaSO4",
             "rho_binder_solids": "rho_binder", "binder_emulsion_solids": "binder_solids", "m_gptes": "M_GPTES", "rho_gptes": "rho_GPTES",
             "m_teos": "M_TEOS", "rho_teos": "rho_TEOS", "m_mtes": "M_MTES", "rho_mtes": "rho_MTES", "m_h2o": "M_H2O",
             "m_oxide_gptes": "M_oxide_GPTES", "m_oxide_teos": "M_oxide_TEOS", "m_oxide_mtes": "M_oxide_MTES"}
    for r, (key, nm) in enumerate(names.items(), 2):
        v = k[key]
        row = [key, nm, v["value"], v["unit"], v["status"], v["source"]]
        for ci, val in enumerate(row, 1):
            c = wi.cell(row=r, column=ci, value=val)
            c.alignment = WRAP
        wi.cell(row=r, column=3).font, wi.cell(row=r, column=3).fill = BLUE, INPUT
        if v["status"] == "scenario":
            wi.cell(row=r, column=5).fill = WARN
        wb.defined_names[nm] = DefinedName(nm, attr_text=f"Inputs!$C${r}")
    wi.freeze_panes = "A2"

    # ---- Recipe sheets
    cellmaps = {}
    for cid in ORDER:
        cellmaps[cid] = build_recipe_sheet(wb, cid, cands[cid], counts[cid])

    # ---- Candidates (design + predictions + layer densities for the gravimetric DFT)
    wc = wb.create_sheet("Candidates", 1)
    hdr(wc, 1, ["Quantity", "SP-075 high_performing", "SP-031 balanced", "SP-046 low_cost", "SP-031H hydrophobic_topcoat", "Note"], [46, 22, 22, 22, 26, 90])
    design = [("p1", "Primer GPTES mole fraction"), ("p2", "Primer DFT (um)"), ("m1", "Midcoat PVC"), ("m2", "Midcoat TiO2 share of pigment"),
              ("m3", "Midcoat DFT (um)"), ("t1", "Topcoat MTES mole fraction"), ("t2", "Topcoat DFT (um)")]
    r = 2
    sect(wc, r, "Design values (model variables)", 6); r += 1
    for key, lab in design:
        wc.cell(row=r, column=1, value=lab)
        for j, cid in enumerate(ORDER, 2):
            wc.cell(row=r, column=j, value=f"='R_{cid}'!{cellmaps[cid][key]}")
        r += 1
    sect(wc, r, "Model predictions: value [p5, p95 parameter uncertainty only]. PROXY = relative index, not a measurement. SP-031H has no model run (empty cells): SP-031 with the topcoat swapped.", 6); r += 1
    pred_rows = {}
    quantities = [("Solar reflectance r_solar, initial", "r_solar"), ("Peak surface temperature, mean of scenarios (°C)", "t_mean"),
                  ("Peak surface temperature, hottest scenario W9 (°C)", "t_w9"), ("Corrosion index (PROXY)", "corr"),
                  ("Water-repellence index (PROXY)", "rep"), ("Contact angle (PROXY, uncalibrated, deg)", "ca"),
                  ("Delamination index (PROXY)", "delam"), ("Cost index (PROXY)", "cost")]
    for label, key in quantities:
        for suffix, part in ((" value", 0), (" p5", 1), (" p95", 2)):
            wc.cell(row=r, column=1, value=f"{label}{suffix}")
            for j, cid in enumerate(ORDER, 2):
                v = cands[cid]["pred"].get(label)
                wc.cell(row=r, column=j, value=None if v is None else v[part])
            pred_rows[(key, part)] = r
            r += 1
    wc.cell(row=r, column=1, value="Source").font = BOLD
    wc.cell(row=r, column=2, value=f"candidate cards of {run.name} ({meta})"); r += 1
    sect(wc, r, "Dry-film densities used to turn a weighed Delta-m into a DFT (from the recipe sheets)", 6); r += 1
    dens_rows = {}
    for lab, key in (("Primer dry film density (g/cm3)", "pr"), ("Midcoat dry film density (g/cm3)", "mid"), ("Topcoat dry film density (g/cm3)", "tp")):
        wc.cell(row=r, column=1, value=lab)
        for j, cid in enumerate(ORDER, 2):
            f = {"pr": "film_density_primer", "tp": "film_density_top"}.get(key)
            wc.cell(row=r, column=j, value=f"={f}" if f else f"='R_{cid}'!{cellmaps[cid]['rho_dry']}")
        dens_rows[key] = r
        r += 1
    wc.cell(row=r, column=1, value="Target dry mass per coupon, primer / midcoat / topcoat (g)").font = BOLD
    r += 1
    tgt_rows = {}
    for lab, key, cell in (("Primer target Delta-m (g)", "pr", "pr_mdry"), ("Midcoat target Delta-m (g)", "mid", "m_dry"), ("Topcoat target Delta-m (g)", "tp", "tp_mdry")):
        wc.cell(row=r, column=1, value=lab)
        for j, cid in enumerate(ORDER, 2):
            wc.cell(row=r, column=j, value=f"='R_{cid}'!{cellmaps[cid][cell]}")
        tgt_rows[key] = r
        r += 1
    wc.freeze_panes = "B2"

    # ---- Coupons register
    wk = wb.create_sheet("Coupons")
    cols = ["Coupon", "Set", "Condition", "Candidate", "Layers", "Replicate = batch", "Blind code", "m0 bare (g)", "m1 after primer (g)",
            "m2 after midcoat (g)", "m3 after topcoat (g)", "Primer DFT (um)", "Primer vs target %", "Midcoat DFT (um)", "Midcoat vs target %",
            "Topcoat DFT (um)", "Topcoat vs target %", "Coated on (date)", "Notes"]
    hdr(wk, 1, cols, [9, 5, 9, 10, 26, 11, 9, 11, 12, 12, 12, 11, 11, 11, 11, 11, 11, 13, 40])
    for i, c in enumerate(coupons, 2):
        vals = [c["id"], c["set"], c["cond"], c["cand"], c["layers"], c["rep"] or "", c["blind"]]
        for ci, v in enumerate(vals, 1):
            wk.cell(row=i, column=ci, value=v)
        if c["cand"] in ORDER:
            col = COLS[ORDER.index(c["cand"])]
            A = "A_cm2"
            has_p = c["cond"] in ("C2", "C4")
            has_m = c["cond"] in ("C2", "C3", "C4")
            has_t = c["cond"] in ("C3", "C4")
            if has_p:
                wk.cell(row=i, column=12, value=f'=IF(AND(H{i}<>"",I{i}<>""),(I{i}-H{i})/(Candidates!${col}${dens_rows["pr"]}*{A})*10000,"")').number_format = "0.0"
                wk.cell(row=i, column=13, value=f'=IF(L{i}="","",(L{i}/Candidates!${col}$4-1)*100)').number_format = "0"
            base_m = "I" if has_p else "H"
            if has_m:
                wk.cell(row=i, column=14, value=f'=IF(AND({base_m}{i}<>"",J{i}<>""),(J{i}-{base_m}{i})/(Candidates!${col}${dens_rows["mid"]}*{A})*10000,"")').number_format = "0"
                wk.cell(row=i, column=15, value=f'=IF(N{i}="","",(N{i}/Candidates!${col}$7-1)*100)').number_format = "0"
            if has_t:
                wk.cell(row=i, column=16, value=f'=IF(AND(J{i}<>"",K{i}<>""),(K{i}-J{i})/(Candidates!${col}${dens_rows["tp"]}*{A})*10000,"")').number_format = "0.0"
                wk.cell(row=i, column=17, value=f'=IF(P{i}="","",(P{i}/Candidates!${col}$9-1)*100)').number_format = "0"
        for ci in (8, 9, 10, 11, 18, 19):
            wk.cell(row=i, column=ci).fill = INPUT
    wk.freeze_panes = "B2"

    # ---- Blind key
    wb_ = wb.create_sheet("Blind_key")
    wb_["A1"] = "Keep this sheet away from whoever scores visual defects and adhesion. Score by blind code, then merge."
    wb_["A1"].font = BOLD
    hdr(wb_, 2, ["Blind code", "Coupon"], [14, 12])
    for i, c in enumerate(sorted(coupons, key=lambda x: x["blind"]), 3):
        wb_.cell(row=i, column=1, value=c["blind"])
        wb_.cell(row=i, column=2, value=c["id"])

    # ---- Batch logs
    def batch_sheet(name, cols, rows_fn, widths):
        w = wb.create_sheet(name)
        hdr(w, 1, cols, widths)
        for i, row in enumerate(rows_fn(), 2):
            for ci, v in enumerate(row, 1):
                c = w.cell(row=i, column=ci, value=v)
                if ci > 4 and v is None:
                    c.fill = INPUT
        w.freeze_panes = "E2"
        return w

    def sol_rows(tag, a):
        def f():
            for cid in ORDER:
                for rep in (1, 2, 3):
                    cm = cellmaps[cid]
                    yield [f"{cid}-{'P' if tag=='pr' else 'T'}{rep}", cid, rep, a, f"='R_{cid}'!{cm[tag+'_sol']}",
                           f"='R_{cid}'!{cm[tag+'_ga']}", None, f"='R_{cid}'!{cm[tag+'_gb']}", None, f"='R_{cid}'!{cm[tag+'_w']}", None,
                           f"='R_{cid}'!{cm[tag+'_e']}", None, None, None, None, None, None, None, None]
        return f
    sol_cols = lambda a: ["Batch", "Candidate", "Replicate", "Layer", "Sol mass planned (g)", f"{a} planned (g)", f"{a} actual (g)", "TEOS planned (g)",
                          "TEOS actual (g)", "Water planned (g)", "Water actual (g)", "Ethanol planned (g)", "Ethanol actual (g)", "Acid added (mL, which)",
                          "Apparent pH", "Hydrolysis start (time)", "Gel / cloud time (h)", "Temp / RH at coating", "Used on coupons", "Notes"]
    sw = [12, 10, 9, 8, 13, 12, 12, 12, 12, 12, 12, 12, 12, 16, 10, 14, 14, 14, 22, 30]
    batch_sheet("Batch_Primer", sol_cols("GPTES"), sol_rows("pr", "primer"), sw)
    batch_sheet("Batch_Topcoat", sol_cols("MTES"), sol_rows("tp", "topcoat"), sw)

    def mid_rows():
        for cid in ORDER:
            for rep in (1, 2, 3):
                cm = cellmaps[cid]
                yield [f"{cid}-M{rep}", cid, rep, "midcoat", f"='R_{cid}'!{cm['b_tot']}", f"='R_{cid}'!{cm['b_ti']}", None, f"='R_{cid}'!{cm['b_ba']}", None,
                       f"='R_{cid}'!{cm['b_emul']}", None, f"='R_{cid}'!{cm['b_w']}", None, f"='R_{cid}'!{cm['b_disp']}", None, None, None, None, None, None]
    batch_sheet("Batch_Midcoat", ["Batch", "Candidate", "Replicate", "Layer", "Batch wet mass planned (g)", "TiO2 planned (g)", "TiO2 actual (g)",
                                  "BaSO4 planned (g)", "BaSO4 actual (g)", "Emulsion planned (g)", "Emulsion actual (g)", "Water planned (g)", "Water actual (g)",
                                  "Dispersant planned (g)", "Dispersant actual (g)", "Fineness / viscosity", "Temp / RH", "Dispersion time and speed",
                                  "Used on coupons", "Notes"], mid_rows, sw)

    # ---- Results (long format)
    wr = wb.create_sheet("Results")
    hdr(wr, 1, ["Coupon", "Condition", "Candidate", "Replicate", "Test", "Quantity", "Value", "Unit", "Instrument / settings", "Operator", "Date", "Note"],
        [9, 10, 10, 10, 18, 22, 11, 10, 28, 12, 12, 40])
    qty = ["r_solar", "emittance", "t_back_c", "dT_vs_C0_c", "contact_angle_deg", "sliding_angle_deg", "adhesion_class_0to5", "corrosion_rating",
           "r_solar_after_stress", "contact_angle_after_stress_deg", "dft_um"]
    dv = DataValidation(type="list", formula1='"' + ",".join(qty) + '"', allow_blank=True)
    wr.add_data_validation(dv)
    dv.add("F2:F1000")
    wr.freeze_panes = "A2"

    # ---- Compare (prediction vs measurement, per candidate C4)
    wm = wb.create_sheet("Compare")
    hdr(wm, 1, ["Quantity (candidate C4)", "Candidate", "Predicted", "p5", "p95", "Measured mean", "n", "Measured min", "Measured max", "Versus the model interval"],
        [34, 11, 11, 9, 9, 14, 6, 13, 13, 40])
    rr = 2
    for label, key, rq in (("Solar reflectance", "r_solar", "r_solar"), ("Contact angle (deg)", "ca", "contact_angle_deg")):
        for j, cid in enumerate(ORDER):
            col = COLS[j]
            wm.cell(row=rr, column=1, value=label)
            wm.cell(row=rr, column=2, value=cid)
            wm.cell(row=rr, column=3, value=f"=Candidates!{col}{pred_rows[(key,0)]}")
            wm.cell(row=rr, column=4, value=f"=Candidates!{col}{pred_rows[(key,1)]}")
            wm.cell(row=rr, column=5, value=f"=Candidates!{col}{pred_rows[(key,2)]}")
            crit = f'Results!$C$2:$C$1000,B{rr},Results!$B$2:$B$1000,"C4",Results!$F$2:$F$1000,"{rq}"'
            wm.cell(row=rr, column=6, value=f'=IFERROR(AVERAGEIFS(Results!$G$2:$G$1000,{crit}),"")')
            wm.cell(row=rr, column=7, value=f"=COUNTIFS({crit})")
            wm.cell(row=rr, column=8, value=f'=IF(G{rr}=0,"",_xlfn.MINIFS(Results!$G$2:$G$1000,{crit}))')
            wm.cell(row=rr, column=9, value=f'=IF(G{rr}=0,"",_xlfn.MAXIFS(Results!$G$2:$G$1000,{crit}))')
            wm.cell(row=rr, column=10, value=f'=IF(F{rr}="","",IF(AND(F{rr}>=D{rr},F{rr}<=E{rr}),"inside the interval","outside: the model is off here, a calibration finding"))')
            rr += 1
    wm.cell(row=rr + 1, column=1, value="The interval covers parameter uncertainty only. 'Outside' means the uncalibrated model missed, not that the candidate failed.").font = Font(italic=True)

    # ---- Gates
    wg = wb.create_sheet("Gates")
    hdr(wg, 1, ["Gate (blueprint 8.1)", "Rule", "SP-075", "SP-031", "SP-046", "SP-031H", "Note"], [30, 46, 14, 14, 14, 14, 70])
    def agg(fn, cand, q, cond="C4"):
        return f'{fn}(Results!$G$2:$G$1000,Results!$C$2:$C$1000,"{cand}",Results!$B$2:$B$1000,"{cond}",Results!$F$2:$F$1000,"{q}")'
    gates = [
        ("Water: contact angle", "mean contact angle of C4 > 110 deg", lambda c: f'=IFERROR(IF({agg("AVERAGEIFS", c, "contact_angle_deg")}>110,"PASS","FAIL"),"no data")',
         "Contact angle alone is not self-cleaning: also needs sliding angle and a soil-removal test (blueprint 8.1)."),
        ("Adhesion", "lowest C4 cross-cut class >= 4 (4A or 4B or better)", lambda c: f'=IF(COUNTIFS(Results!$C$2:$C$1000,"{c}",Results!$B$2:$B$1000,"C4",Results!$F$2:$F$1000,"adhesion_class_0to5")=0,"no data",IF({agg("_xlfn.MINIFS", c, "adhesion_class_0to5")}>=4,"PASS","FAIL"))',
         "ASTM D3359 Method A (X-cut) is used on every coated coupon (decision 2026-12-04); classes 5A to 0A are entered as 5 to 0."),
        ("Cooling: reflectance", "mean C4 r_solar above mean C1 r_solar",
         lambda c: f'=IFERROR(IF({agg("AVERAGEIFS", c, "r_solar")}>AVERAGEIFS(Results!$G$2:$G$1000,Results!$B$2:$B$1000,"C1",Results!$F$2:$F$1000,"r_solar"),"PASS","FAIL"),"no data")',
         "Also needs a practically significant effect and a controlled thermal-box test (t_back_c)."),
        ("Cooling: back-side temperature", "mean dT_vs_C0_c of C4 lower than that of C1",
         lambda c: f'=IFERROR(IF({agg("AVERAGEIFS", c, "dT_vs_C0_c")}<AVERAGEIFS(Results!$G$2:$G$1000,Results!$B$2:$B$1000,"C1",Results!$F$2:$F$1000,"dT_vs_C0_c"),"PASS","FAIL"),"no data")',
         "dT_vs_C0_c = C minus C0 measured in the same session."),
        ("Corrosion", "judged by hand: not worse than the commercial primer", lambda c: "manual", "Set B only; use the method that suits aluminium, see the Tests sheet."),
    ]
    for i, (g, rule, fn, note) in enumerate(gates, 2):
        wg.cell(row=i, column=1, value=g)
        wg.cell(row=i, column=2, value=rule).alignment = WRAP
        for j, cid in enumerate(ORDER):
            wg.cell(row=i, column=3 + j, value=fn(cid))
        wg.cell(row=i, column=7, value=note).alignment = WRAP
    wg.cell(row=len(gates) + 3, column=1, value="A gate that shows FAIL is a result. Do not change a rule after seeing data; record a decision in Deviations.").font = Font(italic=True)

    # ---- Tests (methods)
    wt = wb.create_sheet("Tests")
    hdr(wt, 1, ["Function", "Measurement", "Method / standard (confirm the current edition)", "Coupons", "When", "Caveat"], [14, 30, 56, 14, 22, 80])
    tests = [
        ("Cooling", "Solar reflectance, thermal emittance", "ASTM C1549 portable reflectometer (or E903 spectrophotometer with sphere); ASTM C1371 emissometer", "all, set A", "before any stress test",
         "Blank C0 first: bare mill-finish Al has no citable value (BLOCKED-8). The model is held at 0.65 and 0.09. Closest measured data (ORNL, unpainted galvanized steel): 0.66 new, 0.32 after 30 days outdoors, so measure C0 fresh and keep every coupon clean and covered."),
        ("Cooling", "Back-side temperature under lamp", "Own protocol: fixed lamp, fixed distance, insulated holder, thermocouple on the back, all coupons of a session in one run order", "all, set A", "after reflectance",
         "Record lamp irradiance (pyranometer) and air temperature; report C minus C0 of the same session, never an absolute."),
        ("Water", "Contact angle (advancing)", "ASTM D7334 style, goniometer, water drop volume recorded", "C0, C1, C3, C4 of set A", "before abrasion",
         "The model's nominal angle never exceeds 90 deg in range; the card interval tops out near 104-117 deg. A pass is not predicted."),
        ("Water", "Sliding angle", "Own protocol: tilt stage, fixed drop volume, record the angle at first movement", "same as contact angle", "same session", "No standard cited; fix the drop volume and write it in the Results note."),
        ("Adhesion", "Cross-cut tape test", "ASTM D3359 Method A, X-cut, on every coated coupon C1 to C4 (blueprint 7.3 names the test). Method B is for films of about 125 um (5 mil) and below, and the stacks are 120-220 um (C1 300 um or more), so one method for all keeps the classes comparable; confirm the cut-off in the current standard text. Pull-off ASTM D4541 is not used", "all set A, last",
         "after all non-destructive tests", "Method fixed (see Procedure L0 to L6). Destroys the tested area: do it last."),
        ("Corrosion", "Immersion / wet-dry, scribe and edge", "e.g. ASTM D870 water immersion, ASTM D1654 scribe rating; EIS or ASTM B117 salt spray outside the lab", "set B",
         "after coating cure", "Seal the cut edges first or the edge dominates; the model's corrosion index is a proxy of the primer only."),
        ("Process", "Dry film thickness", "Gravimetric: (m after - m before) / (dry density x area); cross-check on one coupon per layer with a gauge or microscope", "all", "after each layer",
         "A 0.01 g balance cannot resolve the thin layers: use 0.1 mg (see the resolution rows on the recipe sheets)."),
    ]
    for i, t in enumerate(tests, 2):
        for ci, v in enumerate(t, 1):
            wt.cell(row=i, column=ci, value=v).alignment = WRAP

    # ---- SOP and safety
    wsop = wb.create_sheet("Procedure")
    hdr(wsop, 1, ["Step", "What", "Record in", "Done (initials/date)"], [8, 120, 24, 18])
    steps = [
        ("P0", "PREFLIGHT (stop if any is missing): alloy and finish of the aluminium sheet documented; commercial control C1 product named and datasheet saved; SDS of every chemical read; fume hood and solvent waste route confirmed; 0.1 mg balance, pH meter, reflectometer/emissometer and goniometer access confirmed (external if not in house).", "Deviations"),
        ("L0", "Cut coupons 10 x 10 cm, deburr the edges, number, photograph. Clean every coupon, C0 included, the same way (ASTM D1730 practice for aluminium): wipe with isopropanol, wash in an inhibited non-etching alkaline cleaner, rinse with deionised water, dry; accept the sheet only if water wets it evenly (water-break test). Record the cleaner, time and temperature. No abrasion and no chromate conversion in this pack; if the sheet supplier or the coating maker requires a conversion treatment, record it as a deviation. Binder lot: weigh 10.00 mL of the emulsion for its density and dry 1 g at 110 C to constant mass for its solids; enter both on Inputs, with polymer density = solids / (1/density - (1 - solids)) in g/cm3. Weigh m0. Measure blank reflectance and emittance of C0 coupons (closes BLOCKED-8).", "Coupons, Results"),
        ("L1", "Primer sol, one batch per replicate (3 per candidate): ethanol first, then TEOS and GPTES by mass, then the water; adjust to the apparent pH on Inputs with dilute acid; stir; note the clock. Pre-hydrolysis time and pot life are NOT given by the model: determine on the first batch (cloud/gel time) and freeze it for the rest. Apply by brush in thin passes (start with 2 to 4, the model does not fix this), weigh after each pass to follow the build-up, look for cracks at 10x; cure at room temperature until tack-free, then weigh (m1).", "Batch_Primer, Coupons"),
        ("L2", "Midcoat: dispersant and water first, then TiO2 and BaSO4 under high shear (note fineness), then the emulsion slowly under low shear, then viscosity. Roller/brush the coats the recipe asks with a flash-off between coats. Cure by film condition (tack-free, solvent rub), not by calendar. Weigh (m2).", "Batch_Midcoat, Coupons"),
        ("L3", "Topcoat sol as L1 with MTES in place of GPTES. Brush in thin passes (start with 2 to 3), weigh after each, check for cracking or haze at 10x. Cure, weigh (m3).", "Batch_Topcoat, Coupons"),
        ("L4", "Inspect each coupon under the same light, blind (use the blind code only). Photograph. Reject and record, do not hide, a defective coupon.", "Coupons notes"),
        ("L2c", "C1 (Propan Heatproof HPR-980): apply as the Propan brochure says (B01/HPR980/1120123/OMP, read 2026-12-08): 0.5 L/m2 for 300 um dry, which is 5 mL on a 100 cm2 coupon, in 2 coats of 2.5 mL, touch-dry 60 min, fully dry 24 h. An older Scribd copy of the datasheet (rev 02, 2023-11-01) says at least 3 coats at 0.5 to 1 L/m2 per coat and 300 to 600 um: use the brochure and the label of the can you buy, and write any difference in Deviations. The film is thicker than the candidates, so C1 is not like for like in thickness: state this whenever C1 is compared. The 85 % total solar reflectance of the white is the maker's claim, test method not named.", "Coupons, Results"),
        ("L5", "Test order on every coupon: reflectance/emittance, thermal box, contact and sliding angle, then stress (wet-dry), repeat reflectance and contact angle, adhesion last. Set B goes to corrosion.", "Results"),
        ("END", "Enter every result in Results. Compare shows model against measurement. Do not edit a gate rule after seeing data.", "Results, Compare, Gates"),
    ]
    for i, s in enumerate(steps, 2):
        for ci, v in enumerate(s, 1):
            wsop.cell(row=i, column=ci, value=v).alignment = WRAP

    wsf = wb.create_sheet("Safety")
    hdr(wsf, 1, ["Material", "Hazard class (qualitative; the SDS of your lot decides)", "Control"], [26, 80, 80])
    safety = [("Ethanol", "Flammable liquid and vapour.", "No ignition sources; hood; closed waste container."),
              ("TEOS, MTES", "Flammable liquids; vapour irritates eyes and airways; they release ethanol on hydrolysis.", "Hood, gloves, goggles; transfer by syringe; keep closed."),
              ("GPTES", "Contains an epoxide; eye and skin irritant, may sensitise.", "Hood, nitrile gloves, goggles."),
              ("Acids for pH", "Corrosive in concentrate; use the diluted form.", "Goggles, add dropwise."),
              ("TiO2, BaSO4 powder", "Inhalation of fine dust.", "Weigh in a hood or with a dust mask; wet before stirring."),
              ("Acrylic emulsion, dispersant", "Low hazard; read the SDS.", "Gloves."),
              ("Sol waste", "Contains alcohol and silane.", "Collect as organic solvent waste; never pour down a drain."),
              ("Scale", "Coupons only. No application on an occupied roof before coupon results and a manufacturer's approval (blueprint 8.2).", "")]
    for i, s in enumerate(safety, 2):
        for ci, v in enumerate(s, 1):
            wsf.cell(row=i, column=ci, value=v).alignment = WRAP

    wd = wb.create_sheet("Deviations")
    hdr(wd, 1, ["Date", "Step", "What changed from the recipe or method", "Why", "Effect on the comparison", "By"], [12, 12, 60, 40, 40, 10])

    # ---- README
    lines = [
        "Spandek lab workbook: four candidate recipes (three from the model run, one hydrophobic-topcoat hybrid) for the aluminium coupon experiment",
        "",
        "MODEL OUTPUT, NOT A MEASUREMENT. Recipes are masses derived from an uncalibrated scenario model. Predictions, intervals (parameter uncertainty only) and PROXY indices are labelled as such.",
        f"Built {run.name} ({meta}); seed of the coupon randomisation {SEED}. Generator: scripts/lab/build_lab_pack.py; constants: configs/lab_recipe.yaml.",
        "",
        "Order of use: Inputs (replace every 'scenario' value with the datasheet of what you bought) > R_SP-075 / R_SP-031 / R_SP-046 / R_SP-031H (masses) > Batch_* (weigh and log) > Coupons (weigh each layer; DFT computes) > Results > Compare, Gates.",
        "",
        f"Sheets: Inputs, Candidates, R_* (recipe per candidate), Coupons ({len(coupons)} coupons, randomised, with blind codes), Blind_key, Batch_Primer/Midcoat/Topcoat, Results, Compare, Gates, Tests, Procedure, Safety, Deviations.",
        "Colours: blue text on yellow = a cell you enter or may change; red fill on Inputs = scenario status (assumed, not sourced).",
        "Design: 3 candidates x {C2, C3, C4} + SP-031H x {C4} + C0 + C1; 3 replicates, each replicate from its own independent batch of every layer; set A (performance, adhesion last) and set B (corrosion: C0, C1, C3, C4).",
        "Controls (blueprint 1.4): C0 bare aluminium, C1 commercial reflective coating (working choice Propan Heatproof HPR-980, an Indonesian tintable heat-reflective roof coating; confirm it is on sale, save its datasheet), C2 primer + midcoat, C3 midcoat + topcoat, C4 full system.",
        "Open before the first coupon is coated: see Procedure step P0 and docs/lab/recipes.md section 'Open items'.",
    ]
    for i, t in enumerate(lines, 1):
        ws0.cell(row=i, column=1, value=t).alignment = WRAP
    ws0["A1"].font = Font(bold=True, size=14)
    ws0["A3"].font = Font(bold=True, color="AA0000")
    ws0.column_dimensions["A"].width = 150

    out.mkdir(parents=True, exist_ok=True)
    xl = out / "spandek-lab-workbook.xlsx"
    wb.save(xl)

    # ---- markdown + mirror check
    py = {cid: recipe(cands[cid], k, counts[cid]["primer"], counts[cid]["mid"], counts[cid]["top"]) for cid in ORDER}
    write_markdown(out / "recipes.md", run, meta, cands, k, py, counts, coupons)
    write_roof(out / "roof-application.md", cands, k)
    return xl, py, cellmaps


def fmt(x, n=3):
    return f"{x:.{n}f}"


def write_markdown(path, run, meta, cands, k, py, counts, coupons):
    V = {n: v["value"] for n, v in k.items()}
    L = []
    w = L.append
    w("# Recipes for the four candidates, and the lab pack\n")
    w("> **Model output, not a measurement.** The first three recipes are the shortlisted candidates of the committed model run, the fourth (SP-031H) is SP-031 with a hydrophobic topcoat; all are converted from "
      "model variables (thicknesses, fractions) into masses. The models are uncalibrated (BLOCKED-1), the corrosion, wetting and delamination "
      "numbers are proxies, and every interval is parameter uncertainty only. These are starting recipes for coupon tests, not formulations "
      "that are known to work.\n")
    w(f"Source run: `{run.name}` ({meta}). Workbook: `docs/lab/spandek-lab-workbook.xlsx` (live formulas; this file is generated from the same calculation by `scripts/lab/build_lab_pack.py`). Constants and their sources: `configs/lab_recipe.yaml`.\n")
    w("## The four recipes at a glance\n")
    w("| | SP-075 high-performing | SP-031 balanced | SP-046 low-cost | SP-031H hydrophobic topcoat |\n|---|---|---|---|---|")
    c = cands
    def row(lbl, f):
        w(f"| {lbl} | " + " | ".join(f(cid) for cid in ORDER) + " |")
    row("Primer GPTES : TEOS (mol)", lambda i: f"{c[i]['p1']:.2f} : {1-c[i]['p1']:.2f}")
    row("Primer DFT (um)", lambda i: fmt(c[i]['p2'], 1))
    row("Midcoat PVC (pigment / dry film)", lambda i: fmt(c[i]['m1'], 3))
    row("Midcoat TiO2 : BaSO4 (pigment volume)", lambda i: f"{c[i]['m2']:.2f} : {1-c[i]['m2']:.2f}")
    row("Midcoat DFT (um)", lambda i: fmt(c[i]['m3'], 0))
    row("Topcoat MTES : TEOS (mol)", lambda i: f"{c[i]['t1']:.2f} : {1-c[i]['t1']:.2f}")
    row("Topcoat DFT (um)", lambda i: fmt(c[i]['t2'], 1))
    def p(i, label, nd=3):
        v = c[i]["pred"].get(label)
        if v is None:
            return "n/a"
        return f"{v[0]:.{nd}f}" + (f" [{v[1]:.{nd}f}, {v[2]:.{nd}f}]" if v[1] is not None else "")
    row("Model r_solar, initial", lambda i: p(i, "Solar reflectance r_solar, initial"))
    row("Model contact angle, PROXY (deg)", lambda i: p(i, "Contact angle (PROXY, uncalibrated, deg)", 1))
    row("Model corrosion index, PROXY", lambda i: p(i, "Corrosion index (PROXY)"))
    row("Model delamination index, PROXY", lambda i: p(i, "Delamination index (PROXY)"))
    row("Model cost index (relative units, not IDR)", lambda i: p(i, "Cost index (PROXY)"))
    row("Model decision", lambda i: {"SP-075": "go to coupon lab", "SP-031": "go to coupon lab", "SP-046": "revise (delamination proxy 0.612 over the 0.5 limit)", "SP-031H": "not modelled: SP-031 with a hydrophobic topcoat (owner decision)"}[i])
    w("")
    w("SP-031H is SP-031 with its topcoat replaced by the most hydrophobic one the model allows (MTES 0.80, 3.5 um, thin so it cracks less). It has no model run: "
      "every model row above is n/a, and the delamination proxy for it would rise because the formula penalises MTES (an assumed ranking, see digital-review.md finding 2). "
      "It is there to answer one lab question: does a high-MTES sol-gel topcoat reach 110 deg, and does it still adhere? Compare it with SP-031 (C4 against C4). "
      "If contact angle stays under 90 deg, the film needs texture or a fluorinated or silane-modified top layer. Only C4 coupons are made for it.\n")
    w("SP-046 is in the pack because the blueprint asks for three candidates (section 7.4) and it is the low-cost arm; the model itself says \"revise\" for it. "
      "Keep it as the arm that tests the low-PVC, high-MTES corner, and expect it to be the one most likely to fail adhesion.\n")

    for cid in ORDER:
        r = py[cid]
        cc = c[cid]
        pr, mid, top = r["primer"], r["mid"], r["top"]
        n = counts[cid]
        w(f"## {cid} ({ROLES[cid]})\n")
        w(f"Batch: one independent batch of each layer per replicate (3 replicates). Coupons coated from one batch: primer {n['primer']}, midcoat {n['mid']}, topcoat {n['top']}. "
          f"Batch size is {V['excess']-1:.0%} over the need and is never below the minimum batch.\n")
        w("### Primer (GPTES : TEOS sol-gel, target {:.1f} um dry)\n".format(cc['p2']))
        w("| Ingredient | Per batch | Note |\n|---|---|---|")
        w(f"| GPTES | {fmt(pr['g_a'])} g ({fmt(pr['ml_a'])} mL) | {cc['p1']:.2f} of the silane moles |")
        w(f"| TEOS | {fmt(pr['g_b'])} g ({fmt(pr['ml_b'])} mL) | {1-cc['p1']:.2f} of the silane moles |")
        w(f"| Deionised water | {fmt(pr['water'])} g | r = {V['water_ratio_r']:g} mol per mol Si-OR |")
        w(f"| Ethanol, absolute | {fmt(pr['etoh'], 1)} g | balance to {fmt(pr['sol_g'], 1)} g of sol ({V['sol_solids_primer']:.0%} oxide-equivalent) |")
        w(f"| Dilute acid | to apparent pH {V['ph_target']:g} | dropwise; record the volume |")
        w(f"\nPer coupon: dry mass {fmt(pr['m_dry'], 4)} g (balance resolution {V['balance_resolution_g']/pr['m_dry']:.2%} of it at 0.1 mg).\n")
        w(f"### Midcoat (TiO2 / BaSO4 in acrylic, PVC {cc['m1']:.3f}, target {cc['m3']:.0f} um dry)\n")
        m = mid
        w("| Ingredient | Per batch | Note |\n|---|---|---|")
        w(f"| TiO2 rutile | {fmt(m['b_ti'], 2)} g | {cc['m2']:.2f} of pigment volume |")
        w(f"| BaSO4 | {fmt(m['b_ba'], 2)} g | {1-cc['m2']:.2f} of pigment volume |")
        w(f"| Acrylic emulsion (as supplied) | {fmt(m['b_emul'], 2)} g | assumes {V['binder_emulsion_solids']:.0%} solids, replace with the datasheet |")
        w(f"| Water, dispersion step | {fmt(m['b_water'], 2)} g | |")
        w(f"| Dispersant, active | {fmt(m['b_disp'], 3)} g | {V['dispersant_pct']:g} % on pigment; not in the model |")
        w(f"| Batch wet mass | {fmt(m['b_total'], 1)} g | scale-up {m['k_scale']:.2f}x over the coupon need |")
        w(f"\nPer coupon: dry mass {fmt(m['m_dry'], 3)} g, wet film about {m['wet_um']:.0f} um, so {m['coats']} coats at <= {V['max_wet_per_coat_um']:.0f} um wet. PVC/CPVC {m['pvc_over_cpvc']:.2f} against a scenario CPVC of 0.45.\n")
        w(f"### Topcoat (MTES : TEOS sol-gel, target {cc['t2']:.1f} um dry)\n")
        w("| Ingredient | Per batch | Note |\n|---|---|---|")
        w(f"| MTES | {fmt(top['g_a'])} g ({fmt(top['ml_a'])} mL) | {cc['t1']:.2f} of the silane moles |")
        w(f"| TEOS | {fmt(top['g_b'])} g ({fmt(top['ml_b'])} mL) | {1-cc['t1']:.2f} of the silane moles |")
        w(f"| Deionised water | {fmt(top['water'])} g | r = {V['water_ratio_r']:g} |")
        w(f"| Ethanol, absolute | {fmt(top['etoh'], 1)} g | balance to {fmt(top['sol_g'], 1)} g of sol |")
        w(f"| Dilute acid | to apparent pH {V['ph_target']:g} | dropwise; record the volume |")
        flag = " **A 0.01 g balance reads this to {:.0%}: use a 0.1 mg balance.**".format(0.01 / top['m_dry']) if 0.01 / top['m_dry'] > RESOLUTION_WARN else ""
        w(f"\nPer coupon: dry mass {fmt(top['m_dry'], 4)} g.{flag}\n")
        for tag, lay in (("primer", pr), ("top", top)):
            assert lay["etoh"] > 0, f"{cid} {tag}: ethanol balance negative"

    w("## What the model review changes for the lab\n")
    w("See `docs/lab/digital-review.md`. In short: the model cannot tell you the contact angle or the primer/topcoat crack limit; the lab is where these are decided, so the workbook measures them first and compares with the model afterwards.\n")
    w("## Coupon design\n")
    w("3 candidates x {{C2, C3, C4}} + SP-031H x {{C4}} + C0 bare + C1 commercial, 3 replicates. Each replicate uses its own batch of every layer, so the three replicates are independent in the batch as well as in the coupon. "
      "Set A ({} coupons): all non-destructive tests, adhesion last. Set B ({} coupons: C0, C1, C3, C4 of each candidate, C4 only for SP-031H): corrosion. 6 spares, {} coupons in all. "
      "Coupon numbers, replicate and blind codes are randomised with seed {} and fixed in the workbook.\n".format(
          sum(c["set"] == "A" for c in coupons), sum(c["set"] == "B" for c in coupons), len(coupons), SEED))
    w("**How to read the results.** Three replicates per condition is a screening design, not a hypothesis test: report each condition's mean, minimum and maximum, do not quote p-values, and treat a difference smaller than the spread of the replicates as no difference. "
      "The gates in the `Gates` sheet are fixed before the first coupon is coated. Decision rule after the gates: SP-031H passes all four gates, it becomes the recipe for the 1 m2 pilot patch in `roof-application.md`; if only contact angle fails, SP-031 goes to the pilot patch instead; if adhesion fails on both, stop and report.\n")
    w("## Open items\n")
    w("Decided here (2026-12-04, from search results; see Procedure L0 to L2c in the workbook):\n")
    w("- **Binder**: BASF Acronal 4848 (acrylic dispersion for elastomeric roof coatings): solids about 55 %, Tg -24 C, viscosity 200 cps (BASF Brilliance Roof brochure). Density and polymer density are measured on the lot bought (L0 formula), not assumed.")
    w("- **C1**: Propan Heatproof HPR-980, applied per its datasheet (3 coats or more, 300 to 600 um dry, recoat 2 h at 30 C). Its reflectance is the maker's claim.")
    w("- **Aluminium sheet**: AA 3003 mill finish (Indonesian listings found for 3003 and 1100 sheet on indotrading.com, e.g. 1100 at 0.7 mm, 1 m x 2 m, IDR 310,000 ex-VAT, and 3003 at 0.6 mm in rolls; no 3105 sheet listing found, so 3105 is dropped); cleaned per ASTM D1730 practice (solvent wipe, inhibited alkaline wash, deionised rinse, water-break test).")
    w("- **Adhesion**: ASTM D3359 Method A (X-cut) on every coated coupon.")
    w("- **Pot life, pre-hydrolysis time and cure times** of the sols: found on a pilot batch of each sol before the replicates are coated, then frozen (L1, L3).\n")
    w("Cannot be closed from a desk (preflight P0 stops the work until each is done):\n")
    w("1. Ask for a small lot and the datasheet: BASF Indonesia (dispersions and resins page exists, no local listing or price found for Acronal 4848); Propan Raya (HPR-980 brochure and distributor contact on propanraya.com, no marketplace listing found); a 3003 sheet seller (asking for alloy, temper, mill finish, mill certificate). HPR-980 reflectance and density are not in its datasheet.")
    w("Where the base materials come from (search results of 2026-12-04, nothing verified by an order):\n")
    w("- **Silanes (GPTES, TEOS, MTES)**: Merck/Sigma-Aldrich lists MTES (818819) in its Indonesia catalogue; use the same catalogue numbers as the constants. Bulk offers found were Indian (TEOS technical grade about INR 220 to 230 per kg in 190 kg drums), too large for coupons.")
    w("- **Acrylic emulsion**: no Indonesian bulk seller found. Pure acrylic emulsion is offered in 50 to 220 kg drums from India (INR 90 to 135 per kg) and by Chemzip (46 to 52 % solids), and Dow sells Primal EC-4811 for elastomeric roof coatings. For a lab batch of about 100 g, ask BASF Indonesia or a local paint-raw-material distributor for a sample of any pure-acrylic roof-coating emulsion; the workbook takes its solids and density from the L0 measurement, so the recipe masses follow whichever emulsion arrives.")
    w("- **TiO2 rutile, BaSO4**: not searched for in Indonesia; any paint-grade rutile and blanc fixe with a certificate of analysis will do, the workbook takes their densities from Inputs.\n")
    w("Sourcing search of 2026-12-08 (search results only; no price, stock or grade confirmed, ask each for a quote, the datasheet and a certificate of analysis):\n")
    w("- **TEOS and MTES**: Merck Millipore's Indonesian pages list TEOS (800658) and MTES (818819, 250 mL bottle), price on request: https://www.merckmillipore.com/ID/id/product/Triethoxymethylsilane,MDA_CHEM-818819 and https://www.merckmillipore.com/ID/id/product/Tetraethyl-orthosilicate,MDA_CHEM-800658. No Indonesian bulk seller of either was found; Indian MTES offers are 180 kg drums.")
    w("- **GPTES**: no seller found at all in this search (Sigma-Aldrich 50059 is the catalogue number the constants use). Ask Merck/Sigma-Aldrich Indonesia; a 3-glycidoxypropyltriethoxysilane of the same CAS from another maker is acceptable if its datasheet gives molar mass and density.")
    w("- **TiO2 rutile**: IndoTrading lists several Indonesian sellers (Saranamitra Intikimia: rutile and anatase, 25 kg bags, for paint; Lomon R996 in 25 kg bags): https://en.indotrading.com/jual-titanium-dioxide-rutile. 25 kg is far more than the lab needs, so ask for a small sample bag. Confirm it is rutile and paint grade.")
    w("- **BaSO4 (blanc fixe)**: a Gael Vada Indonesia barium sulphate listing exists on IndoTrading but its grade is unclear; Omya Blanc Fixe F is a paint-grade product (manufacturer page, not a local seller). Ask for a precipitated (blanc fixe) grade with a mean size near 1 um.")
    w("- **Acrylic emulsion**: no seller of pure acrylic emulsion found in Indonesia (only finished waterproof coatings such as Aquaproof on Tokopedia, which are not a binder). Ask BASF Indonesia or a paint-raw-material distributor for a sample; the workbook takes solids and density from the lot you receive.\n")
    w("Data gathered 2026-12-08 (four web-research passes; full tables with URLs and page-read or snippet flags are in `docs/lab/sources/`):\n")
    w("- **Acronal 4848 (BASF TDS, read in full)**: solids ca. 55 %, emulsion density 1.02 g/cm3, pH 8.5, 200 mPa s. The 1.10 g/cm3 polymer density stays a placeholder (the emulsion density is not the polymer density). Dry-acrylic refractive index 1.48 and CPVC 0.45 have no source.")
    w("- **TiO2 (Lomon BILLIONS R-996 TDS, read)**: 95 % TiO2, density 4.1 g/cm3 (the pack uses 4.2: replace with the CoA of the lot), oil absorption 18 g/100 g, no particle size. IndoTrading shows about Rp 70.000/kg with a 1 kg minimum (2023 snippet, page not readable). **BaSO4 (Solvay HD 80 page, read)**: mean size 1 um; density 4.36 to 4.49 and n 1.62 to 1.64 are snippets only.")
    w("- **Bare aluminium**: no measured value for AA 3003 or 1100 exists in what was found. ORNL measured unpainted galvanized steel at 0.66 reflectance and 0.06 emittance new, 0.32 and 0.09 after 30 days outdoors; the EPA compendium gives 0.30 to 0.50 and 0.05 to 0.30 for unpainted corrugated metal. The model's 0.65 holds only for fresh clean sheet.")
    w("- **HPR-980**: brochure (read) gives 85 % total solar reflectance white at 300 um, coverage 0.5 L/m2, 2 coats, touch-dry 60 min, full dry 24 h, packs 1, 4 and 20 L. No Indonesian listing or price found.")
    w("- **ASTM D3359-23 (read)**: Method B is for coatings under 125 um, Method A for thicker; every coated coupon here is thicker, so Method A is right.")
    w("- **Sol-gel literature (4 sources read, the rest snippets)**: recipes in the literature use GPTMS (the trimethoxy silane), not GPTES, and pH about 2.2 to 2.5, not 4.25; a single dip gave 3.4 um; multilayers dried between coats cracked and lifted; no pot life, no crack limit per coat and no 1.5 g/cm3 film density were found; adhesion on pure Al rose from 3.3 to 5.4 MPa with the film, and a boiling-water pretreatment of the aluminium gave the largest gain (+210 %). **Contact angle**: plain smooth MTES:TEOS films measured 75 to 86 deg; the only value above 100 deg read in full was 103 to 106 deg, from a 3:1 MTES:TEOS sol aged 10 days with a textured surface after 200 C calcination. No smooth film above 110 deg was found, so SP-031H is expected to land under 110 deg unless it is textured or fluorinated. Its pilot sol should therefore try pH 2.5 beside 4.25 and 2 to 3 thin passes (L1 and L3 already say to find pot life on the pilot batch).")
    w("- **Services and prices (snippets unless stated)**: BRIN contact-angle test Rp 200.000 per sample, 14 working days, booked at elsa.brin.go.id (page read); aluminium 3003 roll 0.6 mm x 1 m x 50 m Rp 3.050.000 ex VAT, 0.5 mm sheet 1.2 x 2.4 m Rp 336.000 ex VAT (IndoTrading); DKSH Indonesia lists a Biolin Attension Theta goniometer, no price; TEOS about USD 29 per 500 mL (TCI, foreign reference); GPTES (Sigma 50059) about EUR 445 per 50 mL, so check whether a cheaper GPTMS is acceptable before ordering (a different molar mass, 236.3 g/mol, would need new constants). No Indonesian reflectance-testing lab found.\n")
    w("2. A 0.1 mg balance for the gravimetric thickness of the thin layers.")
    w("3. Prices: relative cost index only (BLOCKED-4).")
    w("4. The model's C1 stays a US datasheet product (BLOCKED-17); the lab C1 is HPR-980.\n")
    w("## Sources of the constants\n")
    w("Silane molar masses and densities: Sigma-Aldrich catalogue entries 50059 (GPTES), 86578 and 131903 (TEOS), 818819 (MTES). Rutile density: CPM Industries R-500/R-602, Kronos 2190 datasheets. "
      "BaSO4 density: NOAA CAMEO Chemicals and the CAMEO wiki entry for blanc fixe. Binder: BASF Acronal 4848, solids about 55 %, Tg -24 C, 200 cps (BASF Acronal 4848 TDS, read in full 2026-12-08: solids ca. 55 %, emulsion density 1.02 g/cm3, 200 mPa s; Tg from the Brilliance Roof brochure, search snippet); polymer density 1.10 g/cm3 is a placeholder until the lot is measured. C1: Propan Heatproof HPR-980 datasheet (Scribd copy, rev 02, 2023-11-01). Adhesion cut-off: a secondary study guide, to be confirmed in the current ASTM D3359 text. "
      "All read through search results on 2026-12-03 and listed with status in `configs/lab_recipe.yaml`; replace them with the certificates of analysis of the lots used.\n")
    Path(path).write_text("\n".join(L))


def write_roof(path, cands, k):
    """Roof-scale quantities per m2 and the step-by-step application, for the provisional final recipe SP-031H."""
    kk = {n: dict(v) for n, v in k.items()}
    kk["area_cm2"]["value"] = 10000.0   # 1 m2
    kk["min_batch_sol_g"]["value"] = 0.0
    kk["min_batch_mid_g"]["value"] = 0.0
    kk["excess"]["value"] = 1.20        # roof waste allowance, owner to confirm after the pilot patch
    V = {n: v["value"] for n, v in kk.items()}
    ex = V["excess"]
    out = {}
    for cid in ("SP-031H", "SP-031"):
        out[cid] = recipe(cands[cid], kk, 1, 1, 1)
    c = cands["SP-031H"]
    h = out["SP-031H"]
    pr, mid, top = h["primer"], h["mid"], h["top"]
    f = lambda x, n=2: f"{x:.{n}f}"
    L = []
    w = L.append
    w("# Roof application: provisional final recipe SP-031H and the step-by-step procedure\n")
    w("> **Model output turned into quantities, not a measurement and not a tested roof system.** The recipe has never been run in a lab, the models are "
      "uncalibrated and the sol-gel layers have unknown crack and pot-life limits. This document is the procedure to follow **after** the coupon tests "
      "(`recipes.md`) pass the gates, and it starts with a 1 m2 pilot patch, not the roof. Quantities are per m2 of roof with a "
      f"{(ex - 1):.0%} allowance for losses (an assumption; replace it with the waste measured on the pilot patch).\n")
    w("## Which recipe, and why it is provisional\n")
    w("- **Provisional final recipe: SP-031H** = SP-031 primer + SP-031 midcoat + hydrophobic topcoat (MTES 0.80, 3.5 um). Chosen because the topcoat is the water-repellent layer (owner decision 2026-12-08) and SP-031 has the lowest delamination and corrosion proxies of the three model candidates.")
    w("- **It becomes final only if the coupon gates pass** on SP-031H C4 coupons: mean contact angle above 110 deg, cross-cut adhesion class 4 or better, reflectance above the C1 control, back-side temperature lower than C1 (workbook sheet `Gates`).")
    w("- **If contact angle fails but adhesion and reflectance pass:** keep the SP-031 topcoat (MTES 0.41, 9.7 um, quantities in the last table) and treat water repellence as a separate decision (texture or a fluorinated or silane-modified top layer).")
    w("- **If adhesion fails on SP-031H:** the topcoat is the suspect (the model says delamination rises with MTES). Fall back to SP-031 as it is.\n")
    w("## Layer stack (dry film)\n")
    w("| Layer | Chemistry | Dry film | Source of the number |\n|---|---|---|---|")
    w(f"| Primer | GPTES:TEOS {c['p1']:.2f}:{1-c['p1']:.2f} sol-gel | {c['p2']:.1f} um | model variable p2 (SP-031) |")
    w(f"| Midcoat | TiO2:BaSO4 {c['m2']:.2f}:{1-c['m2']:.2f}, PVC {c['m1']:.3f}, acrylic binder | {c['m3']:.0f} um | model variables m1 to m3 (SP-031) |")
    w(f"| Topcoat | MTES:TEOS {c['t1']:.2f}:{1-c['t1']:.2f} sol-gel | {c['t2']:.1f} um | owner decision, top of the allowed MTES range |\n")
    w("## Quantities per m2 (nominal, before the allowance)\n")
    w("| Material | Per m2, nominal | Per m2 with allowance | Per 100 m2 with allowance |\n|---|---|---|---|")
    def q(label, g):
        w(f"| {label} | {f(g, 1)} g | {f(g*ex, 1)} g | {f(g*ex*100/1000, 2)} kg |")
    n = lambda lay, key: lay[key] / ex   # recipe() already applied the excess; show nominal
    sol_p, sol_t = pr["sol_g"] / ex, top["sol_g"] / ex
    q("Primer sol, total", sol_p)
    q("  GPTES", pr["g_a"] / ex); q("  TEOS (primer)", pr["g_b"] / ex)
    q("  Water (primer sol)", pr["water"] / ex); q("  Ethanol (primer sol)", pr["etoh"] / ex)
    m = mid
    q("Midcoat, wet total", m["b_total"] / ex)
    q("  TiO2 rutile", m["b_ti"] / ex); q("  BaSO4", m["b_ba"] / ex)
    q("  Acrylic emulsion as supplied", m["b_emul"] / ex)
    q("  Water, dispersion step", m["b_water"] / ex); q("  Dispersant, active", m["b_disp"] / ex)
    q("Topcoat sol, total", sol_t)
    q("  MTES", top["g_a"] / ex); q("  TEOS (topcoat)", top["g_b"] / ex)
    q("  Water (topcoat sol)", top["water"] / ex); q("  Ethanol (topcoat sol)", top["etoh"] / ex)
    w("")
    w(f"Midcoat: wet film about {m['wet_um']:.0f} um, so {m['coats']} coats at no more than {V['max_wet_per_coat_um']:.0f} um wet. "
      f"Sols are about {V['sol_solids_primer']:.0%} oxide-equivalent, so the primer needs several thin passes, not one: "
      f"{pr['sol_g']/ex:.0f} g of primer sol per m2 is about {pr['sol_g']/ex/0.85:.0f} mL (density about 0.85 g/mL for an ethanolic sol, an assumption). "
      "Dilute acid for pH is added dropwise to the apparent pH on `Inputs` and is not counted here.\n")
    w("## Before anyone goes on the roof (stop if any is missing)\n")
    for t in ("The coupon gates passed for the recipe you are about to apply, with the workbook `Gates` sheet as evidence, and the pot life, pre-hydrolysis time and recoat times found on the pilot sol are written into `Inputs`.",
              "The sheet is bare mill-finish aluminium. If the roof is already painted, coated or has a conversion coating, stop: this recipe was only designed for bare aluminium.",
              "A named person is responsible for fall protection (harness and anchor points or edge protection, non-slip footwear, a second person on the ground). Never work on a wet, dewy or sun-hot roof. No work in a thunderstorm risk.",
              "The building owner agrees in writing to a 1 m2 pilot patch first, understands the system is a trial and has the manufacturer's position on warranty of the sheet.",
              "Binder, sheet and C1 products are bought, with datasheets and safety data sheets read (open items in `recipes.md`).",
              "A weather window: dry for 24 h before and 24 h after each coat, no rain forecast, sheet temperature below 45 C at application, dew point at least 3 C below sheet temperature. These thresholds are assumptions to be replaced by the pilot sol's and the binder's datasheet limits."):
        w(f"- {t}")
    w("")
    w("## Step by step\n")
    steps = [
        ("A0", "Mark out the pilot patch", "1 m2 on a sheet panel that is not at an edge, ridge or fastener line cluster. Photograph. Record sheet alloy, thickness, date, air and sheet temperature, humidity and dew point."),
        ("A1", "Clean", "Dry-sweep. Wipe with isopropanol, wash with an inhibited non-etching alkaline cleaner (the one used on the coupons, L0), rinse with clean water, let dry. No abrasion, no acid etch. Accept the surface only if a thin water film wets it evenly with no beading (water-break test). Cut-edges and fastener heads get the same clean."),
        ("A2", "Mix the primer sol", "In a ventilated place, away from ignition sources: ethanol first, then TEOS and GPTES by mass, then the water, then dilute acid dropwise to the apparent pH on `Inputs`. Note the clock. Mix only what can be applied inside the pot life measured on the pilot sol."),
        ("A3", "Apply the primer in thin passes", f"Roller or brush, cross-hatched, thin pass each time. Target {c['p2']:.1f} um dry in total. Weigh a witness coupon (a 10 x 10 cm sheet piece laid beside the patch and treated the same) before and after each pass to follow the build-up: stop adding passes when its dry mass gain reaches {pr['m_dry']/100:.4f} g per 100 cm2 (the primer target in the workbook). Look at 10x for cracks; if cracks appear, stop and report, do not coat over them."),
        ("A4", "Cure the primer", "Until tack-free and for the recoat time found on the pilot (not a calendar guess). Protect from rain and dew."),
        ("A5", "Mix and apply the midcoat", f"Disperse TiO2 and BaSO4 in water and dispersant under high shear, add the emulsion slowly under low shear, check fineness and viscosity. Apply {m['coats']} coats by roller or brush, each no more than {V['max_wet_per_coat_um']:.0f} um wet, with a flash-off between coats (recoat time from the binder datasheet). Check the witness coupon mass after the last coat against the {m['m_dry']/100:.2f} g per 100 cm2 target."),
        ("A6", "Cure the midcoat", "Until the film passes a solvent-rub and tack test and the binder datasheet's recoat or topcoat window. Do not seal damp: moisture trapped under the topcoat is the main blistering risk."),
        ("A7", "Mix and apply the topcoat", f"Topcoat sol as A2 with MTES in place of GPTES. Thin passes (start with 2 to 3), weigh the witness coupon after each, target {c['t2']:.1f} um dry ({top['m_dry']/100:.4f} g per 100 cm2 on the witness coupon). At 10x look for crazing or haze after each pass."),
        ("A8", "Cure and protect", "Keep dry for at least the cure time found on the pilot sol, then photograph. Do not walk on the patch until tack-free."),
        ("A9", "Inspect and measure the pilot patch", "After 7 days dry: blind visual inspection, reflectance (portable reflectometer), contact angle and sliding angle on the patch and on the witness coupon, cross-cut adhesion on the witness coupon (the patch is not cut). Compare with the coupon results. Pass criteria are the workbook gates; write the result in `Deviations`."),
        ("A10", "Wait and re-inspect", "One wet season month with daily rain as a minimum, photographing the patch weekly and measuring reflectance and contact angle again at the end. The aged reflectance in the model is a scenario, not a prediction; this step produces the real number."),
        ("A11", "Go or no-go for the full roof", "Go only if every gate holds on the patch after step A10. A no-go is a result: record it, do not edit a gate. A full-roof run is a separate decision for the owner and the building owner, repeating A1 to A8 panel by panel with a fresh witness coupon per day."),
    ]
    w("| Step | What | How |\n|---|---|---|")
    for sid, what, how in steps:
        w(f"| {sid} | {what} | {how} |")
    w("")
    w("## Safety at roof scale (qualitative; the SDS of each lot decides)\n")
    for t in ("Ethanol sols and silanes are flammable and irritant: no hot work, smoking or sparks within the work area, closed containers, spill kit and fire extinguisher on site, natural ventilation is not a substitute for keeping vapour away from air intakes.",
              "GPTES contains an epoxide and may sensitise skin: nitrile gloves, goggles, long sleeves.",
              "TiO2 and BaSO4 powder: weigh and wet at ground level in a hood or with a dust mask, never on the roof.",
              "Sol waste is organic solvent waste, never poured into a drain or roof gutter. Rinse water from cleaning also stays out of the drain.",
              "Aluminium is slippery when wet or coated: coated panels are slipperier than bare; plan access so nobody walks on a fresh coat."):
        w(f"- {t}")
    w("")
    w("## Fallback quantities: SP-031 topcoat (MTES 0.41, 9.7 um) per m2\n")
    t0 = out["SP-031"]["top"]
    w("| Material | Per m2 with allowance |\n|---|---|")
    w(f"| Topcoat sol, total | {f(t0['sol_g'], 1)} g |")
    w(f"| MTES | {f(t0['g_a'], 1)} g |")
    w(f"| TEOS | {f(t0['g_b'], 1)} g |")
    w(f"| Water | {f(t0['water'], 1)} g |")
    w(f"| Ethanol | {f(t0['etoh'], 1)} g |")
    w("\nEverything above uses the constants of `configs/lab_recipe.yaml`; status `scenario` means assumed. Replace them with the datasheets and the pilot measurements before ordering for a roof.\n")
    Path(path).write_text("\n".join(L))


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--run", default="reports/plan-08-run")
    ap.add_argument("--out", default="docs/lab")
    ap.add_argument("--mirror", default=None, help="write the python mirror values here (used to verify the workbook)")
    a = ap.parse_args()
    xl, py, cm = build(ROOT / a.run, ROOT / a.out)
    if a.mirror:
        Path(a.mirror).write_text(json.dumps({cid: {"cells": cm[cid], "py": py[cid]} for cid in ORDER}, default=str, indent=1))
    print("wrote", xl)
