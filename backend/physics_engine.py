# backend/physics_engine.py
import math

# ==========================================
# 1. ค่าคงที่สำหรับการปรับเทียบมาตรฐาน (Calibration)
# ==========================================
CALIBRATION = {
    # Pt: theta_SH = 0.014 จาก Miao PRL 111, 066602 (2013)
    "PT": {"Z": 78, "theta": 0.014, "lambda": 1.4, "rho0": 10.6},
    # จุด calibrate แรงดัน: Pt(3 nm)/YIG ให้ ≈ 9.9 µV ที่ deltaT = 10 K, L = 4.2 mm (Miao 2013)
    "REF_VISHE": {"value": 9.9, "t": 3.0, "deltaT": 10.0, "L": 4.2},
    # จุด calibrate ANE: Py(5 nm) ให้ ≈ 0.9 µV ที่ 10 K, L = 4.2 mm (Miao 2013)
    "REF_ANE": {"value": 0.9, "deltaT": 10.0, "moment": 1.0, "L": 4.2},
    "RHO_L": 60.0,            # rho * l ≈ ค่าคงที่ (µΩ·cm·nm)
    "SPECULARITY": 0.0,       # p ในทฤษฎี Fuchs–Sondheimer
    "FM_LAMBDA_FACTOR": 0.1,  # ferromagnet มี lambda_sf สั้นลง
    "NON_TRANSITION_SH": 0.2  # ตัวคูณ theta_SH ของธาตุที่ไม่ใช่ transition metal
}

FERROMAGNET_MOMENTS = {26: 2.22, 27: 1.72, 28: 0.62}
NO_FILM = {"nonmetal", "noble-gas", "halogen", "metalloid"}
RADIOACTIVE = {43, 61, 84, 88, 89, 90, 91, 92, 93, 94, 95, 96}


# ==========================================
# 2. ฟังก์ชันพื้นฐานและโมเดลทำนายพารามิเตอร์
# ==========================================
def film_resistivity(rho0: float, t: float) -> float:
    """คำนวณความต้านทานฟิล์มบาง rho(t) ตามทฤษฎี Fuchs–Sondheimer"""
    ell = CALIBRATION["RHO_L"] / rho0
    return rho0 * (1.0 + 0.375 * (1.0 - CALIBRATION["SPECULARITY"]) * (ell / t))


def raw_vishe(theta: float, lambda_s: float, rho_film: float, t: float) -> float:
    """คำนวณพจน์ theta_SH * lambda * (rho/t) * tanh(t / 2*lambda)"""
    if not lambda_s or lambda_s <= 0 or not t or t <= 0:
        return 0.0
    return theta * lambda_s * (rho_film / t) * math.tanh(t / (2.0 * lambda_s))


def c_vishe() -> float:
    """คำนวณค่าคงที่ C ต่อหน่วยความยาว L และต่อหน่วยอุณหภูมิ deltaT"""
    pt = CALIBRATION["PT"]
    r = CALIBRATION["REF_VISHE"]
    ref = raw_vishe(pt["theta"], pt["lambda"], film_resistivity(pt["rho0"], r["t"]), r["t"])
    return r["value"] / (r["L"] * r["deltaT"] * ref)


def k_ane() -> float:
    """คำนวณค่าคงที่สเกลของแรงดัน V_ANE ที่ความยาวอ้างอิง L = 4.2 mm"""
    r = CALIBRATION["REF_ANE"]
    return r["value"] / (r["deltaT"] * r["moment"])


def predict_vishe(theta: float, lambda_s: float, rho_film: float, t: float, delta_t: float, length_l: float = 4.2) -> float:
    """คำนวณแรงดัน V_ISHE = C * L * deltaT * raw_vishe"""
    return c_vishe() * length_l * delta_t * raw_vishe(theta, lambda_s, rho_film, t)


def predict_magnetic_moment(d_electrons: int) -> float:
    if d_electrons is None or d_electrons <= 0 or d_electrons >= 10:
        return 0.0
    n = d_electrons if d_electrons <= 5 else 10 - d_electrons
    return round(math.sqrt(n * (n + 2)), 2)


def get_ferromagnet_moment(z: int) -> float:
    return FERROMAGNET_MOMENTS.get(z, 0.0)


def predict_spin_hall_angle(z: int, d_electrons: int, category: str) -> float:
    pt = CALIBRATION["PT"]
    c = pt["theta"] / (pt["Z"] ** 4)
    sign = -1.0 if d_electrons <= 5 else 1.0
    factor = 1.0 if category == "transition" else CALIBRATION["NON_TRANSITION_SH"]
    return round(sign * factor * c * (z ** 4), 5)


def predict_spin_diffusion_length(z: int, rho0: float, is_magnetic: bool) -> float:
    pt = CALIBRATION["PT"]
    c = pt["lambda"] * pt["rho0"] * (pt["Z"] ** 2)
    lam = c / (rho0 * (z ** 2))
    if is_magnetic:
        lam *= CALIBRATION["FM_LAMBDA_FACTOR"]
    return round(lam, 2)


def ane_coefficient(moment: float) -> float:
    return round(k_ane() * moment, 4)


# ==========================================
# 3. ฟังก์ชันจำลองโปรไฟล์สปินและแรงดันไฟฟ้า
# ==========================================
def is_usable(el: dict) -> bool:
    return el["status"] == "ok" and el["spinDiffusionLength"] > 0


def calculate_js_profile(z: float, thickness: float, lambda_s: float, js0: float = 1.0) -> float:
    """สมการที่ 1: สัดส่วนกระแสสปินตามความลึก Js(z)/Js(0)"""
    if not lambda_s or not thickness:
        return 0.0
    return js0 * math.sinh((thickness - z) / lambda_s) / math.sinh(thickness / lambda_s)


def calculate_vishe(el: dict, t: float, delta_t: float, length_l: float = 4.2) -> float:
    """สมการที่ 2: แรงดัน V_ISHE (µV) ที่ความหนาฟิล์ม t และความยาวชิ้นงาน L"""
    if not is_usable(el):
        return 0.0
    rho_film = film_resistivity(el["resistivity"], t)
    return predict_vishe(el["spinHallAngle"], el["spinDiffusionLength"], rho_film, t, delta_t, length_l)


def calculate_vishe_over_rho(el: dict, t: float, delta_t: float, length_l: float = 4.2) -> float:
    """สมการที่ 3: อัตราส่วน V_ISHE / rho(t)"""
    if not is_usable(el):
        return 0.0
    return calculate_vishe(el, t, delta_t, length_l) / film_resistivity(el["resistivity"], t)


def calculate_vane(el: dict, delta_t: float, length_l: float = 4.2) -> float:
    """คำนวณแรงดัน V_ANE (µV) แปรผันตามสัดส่วนความยาวชิ้นงาน L"""
    if el["status"] != "ok":
        return 0.0
    l_ref = CALIBRATION["REF_ANE"]["L"]
    return el["aneCoefficient"] * delta_t * (length_l / l_ref)


def calculate_vsse(el: dict, t: float, delta_t: float, length_l: float = 4.2) -> float:
    """คำนวณแรงดันรวม V_SSE = V_ISHE + V_ANE (µV)"""
    return calculate_vishe(el, t, delta_t, length_l) + calculate_vane(el, delta_t, length_l)


def calculate_sse_coefficient(el: dict, t: float, length_l: float = 4.2) -> float:
    """คำนวณสัมประสิทธิ์ S_SSE = V_SSE / deltaT (µV/K) ที่ deltaT = 1 K"""
    return calculate_vsse(el, t, 1.0, length_l)


# ==========================================
# 4. ฐานข้อมูลตารางธาตุทั้ง 118 ธาตุ และข้อมูลอ้างอิง
# ==========================================
RAW_DATA_ARRAY = [
    [1, 'H', 'Hydrogen', 1, 1, 'nonmetal', 0, 999999], [2, 'He', 'Helium', 18, 1, 'noble-gas', 0, 999999],
    [3, 'Li', 'Lithium', 1, 2, 'alkali', 0, 9.28], [4, 'Be', 'Beryllium', 2, 2, 'alkaline-earth', 0, 3.56],
    [5, 'B', 'Boron', 13, 2, 'metalloid', 0, 999999], [6, 'C', 'Carbon', 14, 2, 'nonmetal', 0, 999999], [7, 'N', 'Nitrogen', 15, 2, 'nonmetal', 0, 999999], [8, 'O', 'Oxygen', 16, 2, 'nonmetal', 0, 999999], [9, 'F', 'Fluorine', 17, 2, 'halogen', 0, 999999], [10, 'Ne', 'Neon', 18, 2, 'noble-gas', 0, 999999],
    [11, 'Na', 'Sodium', 1, 3, 'alkali', 0, 4.77], [12, 'Mg', 'Magnesium', 2, 3, 'alkaline-earth', 0, 4.39],
    [13, 'Al', 'Aluminum', 13, 3, 'post-transition', 0, 2.65], [14, 'Si', 'Silicon', 14, 3, 'metalloid', 0, 999999], [15, 'P', 'Phosphorus', 15, 3, 'nonmetal', 0, 999999], [16, 'S', 'Sulfur', 16, 3, 'nonmetal', 0, 999999], [17, 'Cl', 'Chlorine', 17, 3, 'halogen', 0, 999999], [18, 'Ar', 'Argon', 18, 3, 'noble-gas', 0, 999999],
    [19, 'K', 'Potassium', 1, 4, 'alkali', 0, 7.59], [20, 'Ca', 'Calcium', 2, 4, 'alkaline-earth', 0, 3.36],
    [21, 'Sc', 'Scandium', 3, 4, 'transition', 1, 56.2], [22, 'Ti', 'Titanium', 4, 4, 'transition', 2, 42.0], [23, 'V', 'Vanadium', 5, 4, 'transition', 3, 19.7], [24, 'Cr', 'Chromium', 6, 4, 'transition', 5, 12.5], [25, 'Mn', 'Manganese', 7, 4, 'transition', 5, 144], [26, 'Fe', 'Iron', 8, 4, 'transition', 6, 9.71], [27, 'Co', 'Cobalt', 9, 4, 'transition', 7, 6.24], [28, 'Ni', 'Nickel', 10, 4, 'transition', 8, 6.99], [29, 'Cu', 'Copper', 11, 4, 'transition', 10, 1.68], [30, 'Zn', 'Zinc', 12, 4, 'transition', 10, 5.90],
    [31, 'Ga', 'Gallium', 13, 4, 'post-transition', 10, 14.0], [32, 'Ge', 'Germanium', 14, 4, 'metalloid', 10, 999999], [33, 'As', 'Arsenic', 15, 4, 'metalloid', 10, 33.3], [34, 'Se', 'Selenium', 16, 4, 'nonmetal', 10, 999999], [35, 'Br', 'Bromine', 17, 4, 'halogen', 10, 999999], [36, 'Kr', 'Krypton', 18, 4, 'noble-gas', 10, 999999],
    [37, 'Rb', 'Rubidium', 1, 5, 'alkali', 0, 12.8], [38, 'Sr', 'Strontium', 2, 5, 'alkaline-earth', 0, 13.2],
    [39, 'Y', 'Yttrium', 3, 5, 'transition', 1, 59.6], [40, 'Zr', 'Zirconium', 4, 5, 'transition', 2, 42.1], [41, 'Nb', 'Niobium', 5, 5, 'transition', 4, 15.2], [42, 'Mo', 'Molybdenum', 6, 5, 'transition', 5, 5.34], [43, 'Tc', 'Technetium', 7, 5, 'transition', 5, 20.0], [44, 'Ru', 'Ruthenium', 8, 5, 'transition', 7, 7.10], [45, 'Rh', 'Rhodium', 9, 5, 'transition', 8, 4.33], [46, 'Pd', 'Palladium', 10, 5, 'transition', 10, 10.54], [47, 'Ag', 'Silver', 11, 5, 'transition', 10, 1.59], [48, 'Cd', 'Cadmium', 12, 5, 'transition', 10, 7.27],
    [49, 'In', 'Indium', 13, 5, 'post-transition', 10, 8.37], [50, 'Sn', 'Tin', 14, 5, 'post-transition', 10, 11.5], [51, 'Sb', 'Antimony', 15, 5, 'metalloid', 10, 41.7], [52, 'Te', 'Tellurium', 16, 5, 'metalloid', 10, 999999], [53, 'I', 'Iodine', 17, 5, 'halogen', 10, 999999], [54, 'Xe', 'Xenon', 18, 5, 'noble-gas', 10, 999999],
    [55, 'Cs', 'Cesium', 1, 6, 'alkali', 0, 20.5], [56, 'Ba', 'Barium', 2, 6, 'alkaline-earth', 0, 33.2],
    [57, 'La', 'Lanthanum', 3, 8, 'lanthanide', 1, 61.5], [58, 'Ce', 'Cerium', 4, 8, 'lanthanide', 1, 74.4], [59, 'Pr', 'Praseodymium', 5, 8, 'lanthanide', 0, 70.0], [60, 'Nd', 'Neodymium', 6, 8, 'lanthanide', 0, 64.3], [61, 'Pm', 'Promethium', 7, 8, 'lanthanide', 0, 75.0], [62, 'Sm', 'Samarium', 8, 8, 'lanthanide', 0, 94.0], [63, 'Eu', 'Europium', 9, 8, 'lanthanide', 0, 90.0], [64, 'Gd', 'Gadolinium', 10, 8, 'lanthanide', 1, 131.0], [65, 'Tb', 'Terbium', 11, 8, 'lanthanide', 0, 115.0], [66, 'Dy', 'Dysprosium', 12, 8, 'lanthanide', 0, 92.6], [67, 'Ho', 'Holmium', 13, 8, 'lanthanide', 0, 81.4], [68, 'Er', 'Erbium', 14, 8, 'lanthanide', 0, 86.0], [69, 'Tm', 'Thulium', 15, 8, 'lanthanide', 0, 67.6], [70, 'Yb', 'Ytterbium', 16, 8, 'lanthanide', 0, 25.0], [71, 'Lu', 'Lutetium', 17, 8, 'lanthanide', 1, 58.2],
    [72, 'Hf', 'Hafnium', 4, 6, 'transition', 2, 33.1], [73, 'Ta', 'Tantalum', 5, 6, 'transition', 3, 13.1], [74, 'W', 'Tungsten', 6, 6, 'transition', 4, 5.28], [75, 'Re', 'Rhenium', 7, 6, 'transition', 5, 19.3], [76, 'Os', 'Osmium', 8, 6, 'transition', 6, 8.12], [77, 'Ir', 'Iridium', 9, 6, 'transition', 7, 4.71], [78, 'Pt', 'Platinum', 10, 6, 'transition', 9, 10.6], [79, 'Au', 'Gold', 11, 6, 'transition', 10, 2.21], [80, 'Hg', 'Mercury', 12, 6, 'transition', 10, 95.8],
    [81, 'Tl', 'Thallium', 13, 6, 'post-transition', 10, 18.0], [82, 'Pb', 'Lead', 14, 6, 'post-transition', 10, 20.8], [83, 'Bi', 'Bismuth', 15, 6, 'post-transition', 10, 129.0], [84, 'Po', 'Polonium', 16, 6, 'post-transition', 10, 40.0], [85, 'At', 'Astatine', 17, 6, 'halogen', 10, 999999], [86, 'Rn', 'Radon', 18, 6, 'noble-gas', 10, 999999],
    [87, 'Fr', 'Francium', 1, 7, 'alkali', 0, 999999], [88, 'Ra', 'Radium', 2, 7, 'alkaline-earth', 0, 100.0],
    [89, 'Ac', 'Actinium', 3, 9, 'actinide', 1, 999999], [90, 'Th', 'Thorium', 4, 9, 'actinide', 2, 14.7], [91, 'Pa', 'Protactinium', 5, 9, 'actinide', 1, 17.7], [92, 'U', 'Uranium', 6, 9, 'actinide', 1, 28.0], [93, 'Np', 'Neptunium', 7, 9, 'actinide', 1, 122.0], [94, 'Pu', 'Plutonium', 8, 9, 'actinide', 0, 146.0], [95, 'Am', 'Americium', 9, 9, 'actinide', 0, 68.0], [96, 'Cm', 'Curium', 10, 9, 'actinide', 1, 125.0], [97, 'Bk', 'Berkelium', 11, 9, 'actinide', 0, 999999], [98, 'Cf', 'Californium', 12, 9, 'actinide', 0, 999999], [99, 'Es', 'Einsteinium', 13, 9, 'actinide', 0, 999999], [100, 'Fm', 'Fermium', 14, 9, 'actinide', 0, 999999], [101, 'Md', 'Mendelevium', 15, 9, 'actinide', 0, 999999], [102, 'No', 'Nobelium', 16, 9, 'actinide', 0, 999999], [103, 'Lr', 'Lawrencium', 17, 9, 'actinide', 1, 999999],
    [104, 'Rf', 'Rutherfordium', 4, 7, 'transition', 2, 999999], [105, 'Db', 'Dubnium', 5, 7, 'transition', 3, 999999], [106, 'Sg', 'Seaborgium', 6, 7, 'transition', 4, 999999], [107, 'Bh', 'Bohrium', 7, 7, 'transition', 5, 999999], [108, 'Hs', 'Hassium', 8, 7, 'transition', 6, 999999], [109, 'Mt', 'Meitnerium', 9, 7, 'transition', 7, 999999], [110, 'Ds', 'Darmstadtium', 10, 7, 'transition', 8, 999999], [111, 'Rg', 'Roentgenium', 11, 7, 'transition', 9, 999999], [112, 'Cn', 'Copernicium', 12, 7, 'transition', 10, 999999], [113, 'Nh', 'Nihonium', 13, 7, 'post-transition', 10, 999999], [114, 'Fl', 'Flerovium', 14, 7, 'post-transition', 10, 999999], [115, 'Mc', 'Moscovium', 15, 7, 'post-transition', 10, 999999], [116, 'Lv', 'Livermorium', 16, 7, 'post-transition', 10, 999999], [117, 'Ts', 'Tennessine', 17, 7, 'halogen', 10, 999999], [118, 'Og', 'Oganesson', 18, 7, 'noble-gas', 10, 999999]
]


def get_status(el_id: int, category: str, rho: float) -> str:
    if el_id == 80:
        return "liquid"
    if rho != 999999:
        return "ok"
    return "insulator" if category in NO_FILM else "nodata"


def build_elements_data() -> list[dict]:
    elements = []
    for el_id, symbol, name, group, period, category, d_electrons, rho in RAW_DATA_ARRAY:
        status = get_status(el_id, category, rho)
        ok = (status == "ok")
        mag_moment = get_ferromagnet_moment(el_id) if ok else 0.0
        is_mag = mag_moment > 0
        elements.append({
            "id": el_id,
            "symbol": symbol,
            "name": name,
            "group": group,
            "period": period,
            "category": category,
            "dElectrons": d_electrons,
            "status": status,
            "radioactive": el_id in RADIOACTIVE,
            "resistivity": rho if ok else None,
            "atomicMoment": predict_magnetic_moment(d_electrons),
            "magneticMoment": mag_moment,
            "isMagnetic": is_mag,
            "aneCoefficient": ane_coefficient(mag_moment),
            "spinHallAngle": predict_spin_hall_angle(el_id, d_electrons, category) if ok else 0.0,
            "spinDiffusionLength": predict_spin_diffusion_length(el_id, rho, is_mag) if ok else 0.0
        })
    return elements


ELEMENTS_DATA = build_elements_data()
ELEMENTS_BY_SYMBOL = {e["symbol"]: e for e in ELEMENTS_DATA}

REFERENCE_DATA = [
    {
        "label": "Pt(3 nm)/YIG (จุด calibrate, L = 4.2 mm)",
        "symbol": "Pt",
        "t": 3.0,
        "deltaT": 10.0,
        "L": 4.2,
        "measured": {"vIshe": 9.9, "vAne": 0.0},
        "source": "Miao et al., PRL 111, 066602 (2013), Fig. 2b"
    },
    {
        "label": "Py(5 nm)/YIG (L = 4.2 mm)",
        "t": 5.0,
        "deltaT": 10.0,
        "L": 4.2,
        "theta": 0.005,
        "lambda": 2.5,
        "rhoFilm": 55.0,
        "moment": 1.0,
        "measured": {"vIshe": 3.3, "vAne": 0.9},
        "source": "Miao et al., PRL 111, 066602 (2013), Fig. 3c, Eq.(3)"
    }
]


def simulate_element(symbol: str, delta_t: float, thickness: float, length_l: float = 4.2) -> dict:
    """คำนวณชุดข้อมูลกราฟทั้ง 3 รูป และค่าสรุปสำหรับส่งให้หน้าเว็บ"""
    el = ELEMENTS_BY_SYMBOL.get(symbol)
    if not el or el["status"] != "ok":
        return {"status": el["status"] if el else "nodata"}

    t_range = list(range(1, 41))
    vishe_list = [calculate_vishe(el, t, delta_t, length_l) for t in t_range]
    vane_list = [calculate_vane(el, delta_t, length_l) for _ in t_range]
    vsse_list = [calculate_vsse(el, t, delta_t, length_l) for t in t_range]
    over_rho_list = [calculate_vishe_over_rho(el, t, delta_t, length_l) for t in t_range]

    z_range = [(i / 49.0) * thickness for i in range(50)]
    js_list = [calculate_js_profile(z, thickness, el["spinDiffusionLength"]) for z in z_range]

    cur = {
        "ishe": calculate_vishe(el, thickness, delta_t, length_l),
        "ane": calculate_vane(el, delta_t, length_l),
        "total": calculate_vsse(el, thickness, delta_t, length_l),
        "s": calculate_sse_coefficient(el, thickness, length_l)
    }

    return {
        "status": "ok",
        "tRange": t_range,
        "vishe": vishe_list,
        "vane": vane_list,
        "vsse": vsse_list,
        "overRho": over_rho_list,
        "z": z_range,
        "js": js_list,
        "cur": cur
    }


def evaluate_comparisons() -> list[dict]:
    """คำนวณตารางเปรียบเทียบผลทำนายกับผลการทดลองจริง"""
    results = []
    for ref in REFERENCE_DATA:
        length_l = ref.get("L", 4.2)
        if "symbol" in ref:
            el = ELEMENTS_BY_SYMBOL[ref["symbol"]]
            pred_ishe = calculate_vishe(el, ref["t"], ref["deltaT"], length_l)
            pred_ane = calculate_vane(el, ref["deltaT"], length_l)
        else:
            pred_ishe = predict_vishe(ref["theta"], ref["lambda"], ref["rhoFilm"], ref["t"], ref["deltaT"], length_l)
            pred_ane = ane_coefficient(ref["moment"]) * ref["deltaT"] * (length_l / CALIBRATION["REF_ANE"]["L"])

        results.append({
            **ref,
            "predicted": {"ishe": pred_ishe, "ane": pred_ane}
        })
    return results