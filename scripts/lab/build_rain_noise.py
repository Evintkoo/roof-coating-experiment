#!/usr/bin/env python3
"""Build the rain-noise part of the lab pack (plan 11): docs/lab/rain-noise.md and docs/lab/rain-noise-workbook.xlsx.

    python3 -I scripts/lab/build_rain_noise.py --out docs/lab

Reads configs/acoustic.yaml and the three recipes' layer thicknesses from docs/lab/recipes.md (the committed pack).
Writes nothing else and never touches recipes.md, spandek-lab-workbook.xlsx or digital-review.md.
The workbook has live formulas (real arithmetic, the same closed form as src/core/models/acoustic.ts, spike Q1); the
markdown numbers come from the same calculation in Python. Everything printed is a model output, not a measurement.
Logs one JSON line to stderr (event acoustic.lab.built); no paths.
"""
from __future__ import annotations

import argparse
import json
import math
import re
import sys
import zipfile
from datetime import datetime
from pathlib import Path

import yaml
from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill

ROOT = Path(__file__).resolve().parents[2]
ORDER = ["SP-075", "SP-031", "SP-046"]
DAMP_UM = [0, 500, 1000, 2000, 3000]
CARRIER = "SP-031"  # arms D2 and D3 are built on the balanced recipe to keep bench time to about two days
T_TAP_RATIO = 2  # H9, fixed in plan 11 before any lab data
T_DRIP_DB = 3  # H9
ARMS = [
    ("D0", "bare sheet", "Cleaned AA 3003 sheet, 0.5 mm, no coating", "3 strips + 3 panels"),
    ("D1", "coating stack", "Sheet with the full coating stack of one recipe (SP-075, SP-031, SP-046)", "3 strips + 3 panels per recipe; panels only for SP-031"),
    ("D2", "coating + underside damping coat", f"D1 ({CARRIER}) plus a damping coat of 1 mm dry on the underside", "3 strips + 3 panels"),
    ("D3", "coating + foil-faced butyl tape", f"D1 ({CARRIER}) plus foil-faced butyl tape over the whole underside (constrained layer, not modelled)", "3 strips + 3 panels"),
]

BOLD = Font(bold=True)
BLUE = Font(color="0000CC")
HEADF = Font(bold=True, color="FFFFFF")
HEAD = PatternFill("solid", fgColor="1F3A5F")
INPUT = PatternFill("solid", fgColor="FFF9DB")
WRAP = Alignment(wrap_text=True, vertical="top")


def load_acoustic() -> dict:
    return yaml.safe_load((ROOT / "configs/acoustic.yaml").read_text())


def load_dft() -> dict[str, float]:
    """Total coating DFT (um) per recipe: primer + midcoat + topcoat rows of the recipes.md table."""
    text = (ROOT / "docs/lab/recipes.md").read_text()
    rows = {}
    for key, label in (("p", "Primer DFT (um)"), ("m", "Midcoat DFT (um)"), ("t", "Topcoat DFT (um)")):
        m = re.search(r"^\| " + re.escape(label) + r" \| ([\d.]+) \| ([\d.]+) \| ([\d.]+) \|", text, re.M)
        if not m:
            raise SystemExit("recipes.md table row not found")
        rows[key] = [float(m.group(i)) for i in (1, 2, 3)]
    # column order of the table is SP-075, SP-031, SP-046
    return {cid: round(rows["p"][i] + rows["m"][i] + rows["t"][i], 6) for i, cid in enumerate(ORDER)}


def beams(ac: dict, top_um: float, damp_um: float):
    def lay(l, h_m):
        return {"h": h_m, "e": l["e_gpa"]["value"] * 1e9, "rho": l["rho_kg_m3"]["value"], "eta": l["eta"]["value"]}

    sheet = lay(ac["sheet"], ac["sheet"]["thickness_mm"]["value"] / 1000)
    top = lay(ac["coating"], top_um * 1e-6) if top_um > 0 else None
    under = lay(ac["damp"], damp_um * 1e-6) if damp_um > 0 else None
    return sheet, top, under


def composite_eta(sheet, top, under) -> float:
    """Spike Q1: D = c - b^2/a with complex moduli, heights from the sheet mid-plane; eta = Im D / Re D."""
    layers = [(sheet, 0.0)]
    if top:
        layers.append((top, 0.5 * sheet["h"] + 0.5 * top["h"]))
    if under:
        layers.append((under, -0.5 * sheet["h"] - 0.5 * under["h"]))
    a = b = c = 0j
    for l, z in layers:
        e = l["e"] * (1 + 1j * l["eta"])
        a += e * l["h"]
        b += e * l["h"] * z
        c += e * (l["h"] ** 3 / 12 + l["h"] * z * z)
    d = c - b * b / a
    return d.imag / d.real


def change_db(eta_bare: float, eta_c: float) -> float:
    return 0 - 10 * math.log10(eta_c / eta_bare)


def mass_adjusted_db(sheet, top, under) -> float:
    m0 = sheet["rho"] * sheet["h"]
    m = m0 + (top["rho"] * top["h"] if top else 0) + (under["rho"] * under["h"] if under else 0)
    return change_db(sheet["eta"], composite_eta(sheet, top, under)) - 10 * math.log10(m / m0)


def table_rows(ac: dict, dft: dict[str, float]):
    out = []
    for cid in ORDER:
        for um in DAMP_UM:
            s, t, u = beams(ac, dft[cid], um)
            eta = composite_eta(s, t, u)
            out.append((cid, um, dft[cid], eta, change_db(s["eta"], eta), mass_adjusted_db(s, t, u)))
    return out


# ----------------------------------------------------------------------------- markdown
def markdown(ac: dict, dft: dict[str, float]) -> str:
    rows = table_rows(ac, dft)
    sheet_mm = ac["sheet"]["thickness_mm"]["value"]
    one_mm = next(r[4] for r in rows if r[0] == CARRIER and r[1] == 1000)
    t = []
    t.append("# Rain-noise test for the lab pack\n")
    t.append(
        "> **Model output, not a measurement.** The numbers below are a PROXY from a two- or three-layer beam model with scenario constants "
        "(`configs/acoustic.yaml`, status scenario, nothing calibrated); there is no interval. They say how much a damping layer could lower the "
        "ringing of the sheet in rain, relative to the bare sheet, and what the lab test must show for the model to stand. Plan 11 "
        "(`plans/01-digital/11-rain-noise-damping.md`), spike `docs/spikes/plan-11.md`.\n"
    )
    t.append("## What the model says\n")
    t.append(
        f"The aluminium sheet ({sheet_mm:g} mm) rings when drops hit it; a lossy layer bonded to it raises the loss factor (eta) and the ringing falls. "
        "The change in radiated level against the bare sheet is `-10 log10(eta_c / eta_bare)`, negative = quieter. Mass and stiffness changes are not "
        "in that number; the second change column adds a mass term (unsourced, for scale only).\n"
    )
    t.append(
        "The coating row (damping coat 0 um) is the coating stack only: no underside layer, which is also the live report's starting state. The other rows add a free-layer damping coat on the underside "
        f"(E {ac['damp']['e_gpa']['value'] * 1000:.1f} MPa, loss factor {ac['damp']['eta']['value']}, density {ac['damp']['rho_kg_m3']['value']:.0f} kg/m3, all scenario).\n"
    )
    t.append("| Recipe | Coating DFT (um) | Damping coat (um) | eta_c | Change (dB, PROXY) | Change with mass term (dB) |")
    t.append("|---|---|---|---|---|---|")
    for cid, um, d, eta, db, dbm in rows:
        t.append(f"| {cid} | {d:.1f} | {um} | {eta:.2e} | {db:.2f} | {dbm:.2f} |")
    t.append(
        "\nPublished treatments for comparison (vendor tests, methods differ, not a calibration): about 4.6 to 6.3 dB for a 1 mm self-adhesive membrane "
        "at 40 to 60 % coverage in heavy rain, and 10 to 11 dB for a sprayed compound at minimum treatment. The model gives "
        f"{one_mm:.2f} dB at 1 mm for {CARRIER}: inside the 3 to 15 dB band fixed in plan 11 (H4) but above both published points, so read it as an upper estimate "
        "of the order of magnitude, not a prediction. At 2 and 3 mm it is outside what any published point supports and is shown only so the lab range is not guessed.\n"
    )
    t.append("## What the model leaves out\n")
    t.append("- The live report applies the same model: its Underside damping coat slider (0 um to start) sets the coat, and the Range sweep can play it from 0 to 3000 um. The report has no interval and no check against a measurement.")
    t.append("- Coating and damping-coat stiffness and loss factor change with temperature and frequency; one value at 25 to 30 C and 200 Hz to 5 kHz is used.")
    t.append("- An underside layer changes emissivity and so heat to the ceiling; the thermal model does not see it (BLOCKED-24).")
    t.append("- Foil-faced butyl tape is a constrained layer and is not modelled (BLOCKED-22).")
    t.append("- Absolute level: this is a change against the bare sheet, not dB(A); no rain box (BLOCKED-23). There is no interval.")
    t.append("- A real roof also loses energy at fixings and edges, so the bare-sheet loss factor of 0.001 overstates any benefit.\n")
    t.append("## Arms\n")
    t.append("| Arm | What | Build | Coupons |")
    t.append("|---|---|---|---|")
    for a, name, build, n in ARMS:
        t.append(f"| {a} | {name} | {build} | {n} |")
    t.append(
        "\nReplicates: 3 independent builds per arm (not 3 measurements of one build). About 10 strips and 12 panels in total; block the build order and "
        "randomise the test order, as in the main pack.\n"
    )
    t.append("## Test 1: tap test for the loss factor (Oberst-style strip, ASTM E756 practice)\n")
    t.append("1. Cut strips 10 mm x 200 mm from the sheet before coating; coat or treat as the arm says.")
    t.append("2. Clamp one end in a rigid vice, free length 150 mm, 25 to 30 C (record the temperature; the damping layer changes with it).")
    t.append("3. Tap the free end lightly; record the decay with a phone microphone or an accelerometer app near the clamp (sample rate 44.1 kHz or more).")
    t.append("4. From the first bending mode read the frequency f (Hz) and the 60 dB decay time T60 (s); eta = 2.2 / (f x T60). If the decay is too short, use the half-power bandwidth, eta = (f2 - f1) / f.")
    t.append("5. The clamp sets a floor: measure D0 first and report every arm against D0, never as an absolute loss factor.\n")
    t.append("## Test 2: drip test for the level\n")
    t.append("1. Panels 300 mm x 300 mm on four foam strips, in a quiet room, 25 to 30 C.")
    t.append("2. A burette or perforated tray 2 m above the panel gives drops of about 3 mm at about 10 drops per second, same layout for every arm.")
    t.append("3. Sound level meter or calibrated phone app 0.3 m below the panel, A-weighted Leq over 60 s. The background must be at least 10 dB lower; otherwise repeat the run.")
    t.append("4. Report each arm minus D0 in dB. This is a relative level on a small panel, not a roof rating.\n")
    t.append("## Acceptance (plan 11 H9, fixed before any lab data)\n")
    t.append(f"- In each of the three replicates, the loss factor of D2 is at least {T_TAP_RATIO} times that of D0, and the drip-test level of D2 is at least {T_DRIP_DB} dB below D0.")
    t.append("- The replicate scatter (standard deviation) of D2 is under half the difference between D2 and D0, for both tests.")
    t.append("- D1 against D0 and D3 against D0 are reported with their scatter and no pass or fail (D1 is the open question of H3; D3 is not modelled).")
    t.append("- The result never edits a model constant: if the model and the lab disagree, the finding is the disagreement.\n")
    t.append("The workbook `rain-noise-workbook.xlsx` computes the same table with live formulas (sheet Model), takes the tap and drip results (sheets Tap_test and Drip_test) and shows pass, FAIL or no data (sheet Gates).\n")
    t.append("## Materials to source\n")
    t.append("- Underside damping coat (a water-based acrylic or bitumen/butyl sound-deadening compound, free layer, 1 mm dry): product to be confirmed; needed from the datasheet are the dynamic modulus and loss factor at 25 to 30 C, density and solids.")
    t.append("- Foil-faced butyl tape for the underside (arm D3): product to be confirmed; needed are the foil thickness, butyl thickness and coverage.")
    t.append("- Foam strips for the drip-test panels (low-stiffness, about 10 mm): product to be confirmed.")
    t.append("- Sound level meter or phone app with a known calibration, and an accelerometer or microphone for the tap test: instrument to be confirmed.")
    t.append("\nThe aluminium strips and panels are the same AA 3003 sheet and cleaning as the main pack (`recipes.md`, Procedure L0 to L2c); thickness 0.5 mm confirmed 2026-12-07.\n")
    t.append("A search on 2026-12-07 found no tested anti-noise paint for aluminium roofing and no named damping coat on sale in Indonesia; articles point to under-roof insulation (EPS, foil, bubble foil) instead. Nothing here names a product for that reason.\n")
    t.append("## Rebuild\n")
    t.append("```sh\npython3 -I scripts/lab/build_rain_noise.py --out docs/lab\n```\n")
    t.append("Needs Python 3 with `openpyxl` and `PyYAML`. The workbook was recalculated headless in LibreOffice and compared with the TypeScript model (`tests/lab.rainNoise.test.ts`).")
    return "\n".join(t) + "\n"


# ----------------------------------------------------------------------------- workbook
def hdr(ws, row, labels):
    for i, lab in enumerate(labels, 1):
        c = ws.cell(row=row, column=i, value=lab)
        c.font = HEADF
        c.fill = HEAD
        c.alignment = WRAP


def workbook(ac: dict, dft: dict[str, float]) -> Workbook:
    wb = Workbook()
    wb.properties.created = wb.properties.modified = datetime(2026, 12, 7)  # fixed: the same inputs give the same bytes
    wi = wb.active
    wi.title = "Inputs"
    hdr(wi, 1, ["Constant", "Value", "Unit", "Status", "Source"])
    items = [
        ("Sheet thickness", ac["sheet"]["thickness_mm"]),
        ("Sheet E", ac["sheet"]["e_gpa"]),
        ("Sheet density", ac["sheet"]["rho_kg_m3"]),
        ("Sheet loss factor", ac["sheet"]["eta"]),
        ("Coating E", ac["coating"]["e_gpa"]),
        ("Coating density", ac["coating"]["rho_kg_m3"]),
        ("Coating loss factor", ac["coating"]["eta"]),
        ("Damping coat E", ac["damp"]["e_gpa"]),
        ("Damping coat density", ac["damp"]["rho_kg_m3"]),
        ("Damping coat loss factor", ac["damp"]["eta"]),
    ]
    for r, (name, v) in enumerate(items, 2):
        wi.cell(row=r, column=1, value=name)
        c = wi.cell(row=r, column=2, value=v["value"])
        c.font = BLUE
        c.fill = INPUT
        wi.cell(row=r, column=3, value=v["unit"])
        wi.cell(row=r, column=4, value=v["status"])
        s = wi.cell(row=r, column=5, value=v["source"])
        s.alignment = WRAP
    wi.cell(row=13, column=1, value="Model output, not a measurement. Constants are scenario values; change a blue cell and the Model sheet recomputes.").font = BOLD
    for col, w in zip("ABCDE", (28, 12, 10, 10, 90)):
        wi.column_dimensions[col].width = w
    # cell addresses on Inputs
    I = {"hS": "Inputs!$B$2", "ES": "Inputs!$B$3", "rS": "Inputs!$B$4", "nS": "Inputs!$B$5",
         "ET": "Inputs!$B$6", "rT": "Inputs!$B$7", "nT": "Inputs!$B$8",
         "EU": "Inputs!$B$9", "rU": "Inputs!$B$10", "nU": "Inputs!$B$11"}

    wm = wb.create_sheet("Model")
    heads = ["recipe", "damp_um", "top_dft_um", "hS_m", "hT_m", "hU_m", "zT_m", "zU_m", "a_re", "a_im", "b_re", "b_im",
             "c_re", "c_im", "q_re", "q_im", "eta_c", "change_db", "mass_adj_db"]
    hdr(wm, 1, heads)
    r = 2
    for cid in ORDER:
        for um in DAMP_UM:
            wm.cell(row=r, column=1, value=cid)
            wm.cell(row=r, column=2, value=um).font = BLUE
            wm.cell(row=r, column=3, value=dft[cid]).font = BLUE
            f = {}
            f["D"] = f"={I['hS']}/1000"
            f["E"] = f"=C{r}/1000000"
            f["F"] = f"=B{r}/1000000"
            f["G"] = f"=(D{r}+E{r})/2"
            f["H"] = f"=-(D{r}+F{r})/2"
            es, et, eu = f"({I['ES']}*1E9)", f"({I['ET']}*1E9)", f"({I['EU']}*1E9)"
            ns, nt, nu = I["nS"], I["nT"], I["nU"]
            f["I"] = f"={es}*D{r}+{et}*E{r}+{eu}*F{r}"
            f["J"] = f"={es}*{ns}*D{r}+{et}*{nt}*E{r}+{eu}*{nu}*F{r}"
            f["K"] = f"={et}*E{r}*G{r}+{eu}*F{r}*H{r}"
            f["L"] = f"={et}*{nt}*E{r}*G{r}+{eu}*{nu}*F{r}*H{r}"
            w = lambda h, z: f"({h}^3/12+{h}*{z}^2)"
            f["M"] = f"={es}*D{r}^3/12+{et}*{w(f'E{r}', f'G{r}')}+{eu}*{w(f'F{r}', f'H{r}')}"
            f["N"] = f"={es}*{ns}*D{r}^3/12+{et}*{nt}*{w(f'E{r}', f'G{r}')}+{eu}*{nu}*{w(f'F{r}', f'H{r}')}"
            den = f"(I{r}^2+J{r}^2)"
            b2re = f"(K{r}^2-L{r}^2)"
            b2im = f"(2*K{r}*L{r})"
            f["O"] = f"=({b2re}*I{r}+{b2im}*J{r})/{den}"
            f["P"] = f"=({b2im}*I{r}-{b2re}*J{r})/{den}"
            f["Q"] = f"=(N{r}-P{r})/(M{r}-O{r})"
            f["R"] = f"=0-10*LOG10(Q{r}/{ns})"
            f["S"] = f"=R{r}-10*LOG10(({I['rS']}*D{r}+{I['rT']}*E{r}+{I['rU']}*F{r})/({I['rS']}*D{r}))"
            for col, formula in f.items():
                wm[f"{col}{r}"] = formula
            r += 1
    for i in range(1, len(heads) + 1):
        wm.column_dimensions[wm.cell(row=1, column=i).column_letter].width = 13
    wi.cell(row=14, column=1, value="Model sheet: closed form of docs/spikes/plan-11.md Q1 in real arithmetic, eta_c = Im(D)/Re(D), D = c - b^2/a. change_db: negative = quieter; coating stack plus an underside free layer; PROXY, no interval.")

    arms = wb.create_sheet("Arms")
    hdr(arms, 1, ["Arm", "Name", "Build", "Coupons"])
    for i, a in enumerate(ARMS, 2):
        for j, v in enumerate(a, 1):
            arms.cell(row=i, column=j, value=v).alignment = WRAP
    for col, w in zip("ABCD", (6, 32, 80, 40)):
        arms.column_dimensions[col].width = w

    def entry_sheet(name, heads, formula_cols):
        ws = wb.create_sheet(name)
        hdr(ws, 1, heads)
        r = 2
        for a, *_ in ARMS:
            for rep in (1, 2, 3):
                ws.cell(row=r, column=1, value=a)
                ws.cell(row=r, column=2, value=rep)
                for col in range(3, 3 + formula_cols["n_inputs"]):
                    c = ws.cell(row=r, column=col)
                    c.fill = INPUT
                    c.font = BLUE
                ws[f"{formula_cols['col']}{r}"] = formula_cols["f"].format(r=r)
                r += 1
        for i in range(1, len(heads) + 1):
            ws.column_dimensions[ws.cell(row=1, column=i).column_letter].width = 16
        return ws

    entry_sheet("Tap_test", ["arm", "replicate", "f_hz", "t60_s", "eta_meas (2.2/(f*T60))", "temp_c"],
                {"n_inputs": 2, "col": "E", "f": '=IF(AND(ISNUMBER(C{r}),ISNUMBER(D{r})),2.2/(C{r}*D{r}),"")'})
    wt = wb["Tap_test"]
    for r in range(2, 14):
        wt.cell(row=r, column=6).fill = INPUT
        wt.cell(row=r, column=6).font = BLUE
    entry_sheet("Drip_test", ["arm", "replicate", "leq_dba", "background_dba", "valid (background >= 10 dB lower)"],
                {"n_inputs": 2, "col": "E", "f": '=IF(AND(ISNUMBER(C{r}),ISNUMBER(D{r})),IF(C{r}-D{r}>=10,"ok","too close to background"),"")'})

    g = wb.create_sheet("Gates")
    hdr(g, 1, ["Check (plan 11 H9)", "Replicate 1", "Replicate 2", "Replicate 3", "Scatter rule"])
    # row indices: D0 2-4, D1 5-7, D2 8-10, D3 11-13
    def per_rep(kind, k):
        d0, d2 = 1 + k, 7 + k
        if kind == "tap":
            return f'=IFERROR(IF(Tap_test!E{d2}/Tap_test!E{d0}>={T_TAP_RATIO},"pass","FAIL"),"no data")'
        return (
            f'=IF(AND(ISNUMBER(Drip_test!C{d0}),ISNUMBER(Drip_test!C{d2})),'
            f'IF(AND(Drip_test!E{d0}="ok",Drip_test!E{d2}="ok"),'
            f'IF(Drip_test!C{d0}-Drip_test!C{d2}>={T_DRIP_DB},"pass","FAIL"),"repeat run"),"no data")'
        )
    g["A2"] = f"Tap test: eta of D2 at least {T_TAP_RATIO} times D0"
    g["A3"] = f"Drip test: D2 at least {T_DRIP_DB} dB below D0"
    for k in (1, 2, 3):
        col = "BCD"[k - 1]
        g[f"{col}2"] = per_rep("tap", k)
        g[f"{col}3"] = per_rep("drip", k)
    g["E2"] = '=IFERROR(IF(STDEV(Tap_test!E8:E10)<0.5*(AVERAGE(Tap_test!E8:E10)-AVERAGE(Tap_test!E2:E4)),"pass","FAIL"),"no data")'
    g["E3"] = (
        '=IF(COUNT(Drip_test!C2:C4,Drip_test!C8:C10)<6,"no data",'
        'IF(COUNTIF(Drip_test!E2:E4,"ok")+COUNTIF(Drip_test!E8:E10,"ok")<6,"repeat run",'
        'IFERROR(IF(STDEV(Drip_test!C8:C10)<0.5*(AVERAGE(Drip_test!C2:C4)-AVERAGE(Drip_test!C8:C10)),"pass","FAIL"),"no data")))'
    )
    g["A5"] = "D1 against D0, eta ratio (mean), reported with no pass or fail"
    g["B5"] = '=IFERROR(AVERAGE(Tap_test!E5:E7)/AVERAGE(Tap_test!E2:E4),"no data")'
    g["A6"] = "D3 against D0, eta ratio (mean), reported with no pass or fail (not modelled, BLOCKED-22)"
    g["B6"] = '=IFERROR(AVERAGE(Tap_test!E11:E13)/AVERAGE(Tap_test!E2:E4),"no data")'
    g["A8"] = "Shows no data until results are entered. The result never edits a model constant. Model output, not a measurement."
    g.column_dimensions["A"].width = 70
    for col in "BCDE":
        g.column_dimensions[col].width = 14
    return wb


def save_deterministic(wb: Workbook, path: Path) -> None:
    """openpyxl stamps every zip entry with the current time; rewrite the archive with a fixed one so equal inputs give equal bytes."""
    tmp = path.with_suffix(".tmp")
    wb.save(tmp)
    with zipfile.ZipFile(tmp) as src, zipfile.ZipFile(path, "w", zipfile.ZIP_DEFLATED) as dst:
        for info in src.infolist():
            zi = zipfile.ZipInfo(info.filename, date_time=(2026, 12, 7, 0, 0, 0))
            zi.compress_type = zipfile.ZIP_DEFLATED
            zi.external_attr = info.external_attr
            data = src.read(info.filename)
            if info.filename == "docProps/core.xml":  # openpyxl overwrites `modified` with the save time
                data = re.sub(
                    rb"(<dcterms:(created|modified)[^>]*>)[^<]*(</dcterms:\2>)",
                    rb"\g<1>2026-12-07T00:00:00Z\g<3>",
                    data,
                )
            dst.writestr(zi, data)
    tmp.unlink()


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default="docs/lab")
    args = ap.parse_args()
    out = Path(args.out)
    if not out.is_absolute():
        out = ROOT / out
    out.mkdir(parents=True, exist_ok=True)
    ac = load_acoustic()
    dft = load_dft()
    (out / "rain-noise.md").write_text(markdown(ac, dft))
    save_deterministic(workbook(ac, dft), out / "rain-noise-workbook.xlsx")
    print(json.dumps({"level": "info", "event": "acoustic.lab.built", "n_arms": len(ARMS)}), file=sys.stderr)


if __name__ == "__main__":
    main()
