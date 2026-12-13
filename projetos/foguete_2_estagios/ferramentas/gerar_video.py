#!/usr/bin/env python3
"""Video da simulacao OpenRocket - foguete 2 estagios KNSU.
Uso: render.py <dir_dados> <saida.mp4> [--preview t1,t2,...]"""
import sys, subprocess, math
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import Polygon, Rectangle, Ellipse, FancyBboxPatch
from matplotlib.collections import LineCollection

DATA, OUT = sys.argv[1], sys.argv[2]
PREVIEW = None
if len(sys.argv) > 3 and sys.argv[3] == "--preview":
    PREVIEW = [float(v) for v in sys.argv[4].split(",")]

W, H, FPS = 1920, 1080, 30
plt.rcParams.update({"font.family": "DejaVu Sans", "text.color": "#e8eef8",
                     "axes.labelcolor": "#aab6cc", "xtick.color": "#8c98ad", "ytick.color": "#8c98ad"})
BG = "#070b16"; PANEL = "#0e1526"; GRID = "#1f2a40"
C_S = "#4fd1ff"; C_B = "#ff9b3d"; C_EV = "#7d8aa3"; ACC = "#ffd24a"

# ------------------------------------------------------------------ dados
def load(b):
    d = np.genfromtxt(f"{DATA}/branch{b}.csv", delimiter=",", names=True)
    d = {k: np.asarray(d[k], float) for k in d.dtype.names}
    for k in d:  # estado em t=0
        d[k] = np.concatenate([[d[k][0]], d[k]])
    d["t"][0] = 0.0
    for k in d:
        m = np.isnan(d[k])
        if m.any():
            d[k][m] = np.interp(np.flatnonzero(m), np.flatnonzero(~m), d[k][~m])
    # distancia horizontal com sinal (eixo dominante)
    d["h"] = d["x"] if np.ptp(d["x"]) >= np.ptp(d["y"]) else d["y"]
    return d

def load_ev(b):
    ev = []
    for line in open(f"{DATA}/events{b}.csv").read().strip().splitlines()[1:]:
        t, ty = line.split(",")
        ev.append((float(t), ty))
    return ev

S, B = load(0), load(1)
EV_S, EV_B = load_ev(0), load_ev(1)
def evt(evs, ty, n=0):
    return [t for t, k in evs if k == ty][n]

T_LIFT = evt(EV_S, "LIFTOFF"); T_ROD = evt(EV_S, "LAUNCHROD")
T_SEP = evt(EV_S, "STAGE_SEPARATION"); T_BO2 = evt(EV_S, "BURNOUT", 1)
T_APO = evt(EV_S, "APOGEE"); T_DEP = evt(EV_S, "RECOVERY_DEVICE_DEPLOYMENT")
T_LAND = evt(EV_S, "GROUND_HIT"); T_BAPO = evt(EV_B, "APOGEE"); T_BLAND = evt(EV_B, "GROUND_HIT")

def at(d, k, t):
    return float(np.interp(t, d["t"], d[k]))

APOGEE = S["alt"].max(); VMAX = S["v"].max(); AMAX = S["a"].max()
T_VMAX = S["t"][S["v"].argmax()]
BAPOGEE = B["alt"].max(); V_ROD = at(S, "v", T_ROD); V_LAND = abs(at(S, "vz", T_LAND - 0.5))
MACHMAX = S["mach"].max()
print(f"apogeu {APOGEE:.1f} m @ {T_APO:.2f}s | vmax {VMAX:.1f} @ {T_VMAX:.2f}s | amax {AMAX:.1f} | booster {BAPOGEE:.1f} m pouso {T_BLAND:.2f}s | rod {V_ROD:.1f} | pouso {V_LAND:.2f} m/s @ {T_LAND:.2f}")

def br(n, d=1):  # numero no formato brasileiro
    return f"{n:,.{d}f}".replace(",", "X").replace(".", ",").replace("X", ".")

EVENTS = [
    (0.0,    "Ignição do motor do estágio 1 (E28-KNSU)"),
    (T_LIFT, "Decolagem"),
    (T_ROD,  f"Saída da vareta · {br(V_ROD)} m/s"),
    (T_SEP,  "Fim da queima do estágio 1"),
    (T_SEP,  "Separação + ignição do estágio 2 (E21-KNSU)"),
    (T_BO2,  f"Fim da queima do estágio 2 · {br(VMAX)} m/s"),
    (T_BAPO, f"Apogeu do booster · {br(BAPOGEE,0)} m"),
    (T_APO,  f"Apogeu do sustentador · {br(APOGEE,0)} m"),
    (T_DEP,  "Abertura do paraquedas"),
    (T_BLAND,"Booster toca o solo (queda por tombamento)"),
    (T_LAND, f"Pouso do sustentador · {br(V_LAND)} m/s"),
]

def phase(t):
    if t < T_LIFT:  return "IGNIÇÃO", "Motor do estágio 1 acendendo", ACC
    if t < T_ROD:   return "DECOLAGEM", "Guiado pela vareta de 2 m", ACC
    if t < T_SEP:   return "VOO PROPULSADO · ESTÁGIO 1", "Booster E28-KNSU em queima", C_B
    if t < T_SEP + 0.45: return "SEPARAÇÃO DE ESTÁGIOS", "Booster solta · estágio 2 acende", "#ff5d5d"
    if t < T_BO2:   return "VOO PROPULSADO · ESTÁGIO 2", "Sustentador E21-KNSU em queima", C_S
    if t < T_APO - 0.15: return "VOO BALÍSTICO", "Subindo por inércia até o apogeu", "#b9c6dd"
    if t < T_APO + 1.6: return f"APOGEU · {br(APOGEE,0)} m", "Altímetro abre o paraquedas", "#7dff9a"
    if t < T_LAND:  return "DESCIDA COM PARAQUEDAS", f"Paraquedas de 50 cm · cerca de {br(V_LAND)} m/s", "#7dff9a"
    return "POUSO", "Voo concluído com sucesso", "#7dff9a"

# ------------------------------------------------------------------ linha do tempo do video
INTRO, HOLD, OUTRO = 4.5, 1.5, 7.0
SEGS = [(0.0, 3.0, 0.2), (3.0, 11.0, 1.0), (11.0, T_LAND, 5.0)]
SEG_V = []; acc = INTRO
for a, b, r in SEGS:
    SEG_V.append((acc, acc + (b - a) / r, a, r)); acc += (b - a) / r
SIM_END_V = acc; TOTAL = SIM_END_V + HOLD + OUTRO

def sim_time(tv):
    if tv < INTRO: return 0.0, None
    for v0, v1, a, r in SEG_V:
        if tv < v1: return a + (tv - v0) * r, r
    return T_LAND, None

def video_time(ts):
    for v0, v1, a, r in SEG_V:
        if ts <= a + (v1 - v0) * r: return v0 + (ts - a) / r
    return SIM_END_V

def speed_label(r):
    if r is None: return ""
    if r < 1: return f"CÂMERA LENTA {br(r)}×"
    if r == 1: return "TEMPO REAL 1×"
    return f"ACELERADO {br(r,0)}×"

# ------------------------------------------------------------------ geometria do foguete (mm, s=0 na ponta)
def ogive(L=130, R=25, n=24):
    rho = (R*R + L*L) / (2*R)
    xs = np.linspace(0, L, n)
    return xs, np.sqrt(rho*rho - (L - xs)**2) + R - rho
ox, orr = ogive()
NOSE = list(zip(ox, orr)) + list(zip(ox[::-1], -orr[::-1]))
def rect(s0, s1, r): return [(s0, r), (s1, r), (s1, -r), (s0, -r)]
def fin(root0, root1, sweep, tipc, span, R=25, side=1):
    return [(root0, side*R), (root0+sweep, side*(R+span)), (root0+sweep+tipc, side*(R+span)), (root1, side*R)]

SUST = [  # (forma, cor, zorder)
    (rect(395, 485, 1.6), "#b3262b", 5),
    (fin(395, 485, 50, 40, 55, side=1), "#e0403a", 6), (fin(395, 485, 50, 40, 55, side=-1), "#e0403a", 6),
    (rect(130, 300, 25), "#f2f4f7", 7), (rect(300, 310, 25), "#2b2f36", 7), (rect(310, 485, 25), "#e9ecf1", 7),
    (NOSE, "#e0403a", 7.2),
]
BOOST = [
    (rect(525, 625, 1.6), "#111", 5),
    (fin(525, 625, 50, 50, 60, side=1), "#1d2128", 6), (fin(525, 625, 50, 50, 60, side=-1), "#1d2128", 6),
    (rect(485, 625, 25), "#e3e6eb", 7),
]
REF_S, REF_B = 242.0, 555.0     # centros (mm) usados como referencia
ICON_PX = 150.0                  # foguete completo (625 mm) desenhado com 150 px

def place(shape, C, ref, u, k):
    n = np.array([-u[1], u[0]])
    P = np.array(shape)
    return C[None, :] + ((ref - P[:, 0])[:, None] * k) * u[None, :] + (P[:, 1][:, None] * k) * n[None, :]

# ------------------------------------------------------------------ figura
fig = plt.figure(figsize=(W/100, H/100), dpi=100, facecolor=BG)
# cabecalho
fig.text(0.018, 0.955, "FOGUETE 2 ESTÁGIOS KNSU", fontsize=24, weight="bold", color="#ffffff", va="center")
fig.text(0.018, 0.922, "Simulação de voo · OpenRocket 23.09 · PLA impresso na Bambu Lab A1 mini", fontsize=13, color="#8fa0bd", va="center")
fig.text(0.982, 0.955, "Configuração: KNSU E28 + E21 (curvas estimadas)", fontsize=13, color="#c9d4e6", ha="right", va="center")
fig.text(0.982, 0.922, "Sem vento · vareta de 2 m inclinada 5° · paraquedas no apogeu", fontsize=13, color="#8fa0bd", ha="right", va="center")

# ---- vista do mundo
axw = fig.add_axes([0.03, 0.115, 0.46, 0.78])
axw.set_facecolor("#87bff2")
for sp in axw.spines.values(): sp.set_color("#2a3a5a"); sp.set_linewidth(1.5)
axw.tick_params(labelsize=10, length=3)
axw.set_xlabel("Distância horizontal (m)", fontsize=10, labelpad=2)
AXW_PX = (0.46*W, 0.78*H)
sky = axw.imshow(np.zeros((64, 2, 3)), extent=[0, 1, 0, 1], transform=axw.transAxes, aspect="auto",
                 interpolation="bicubic", zorder=0)
ground = Rectangle((-5000, -5000), 10000, 5000, color="#3f6b35", zorder=2)
axw.add_patch(ground)
grass = axw.axhline(0, color="#5c8f43", lw=3, zorder=2.1)
# nuvens (posicoes fixas no mundo)
rng = np.random.default_rng(7)
for cx, cy, sc in [(-60, 140, 1.0), (70, 215, 1.3), (150, 300, 1.1), (10, 380, 1.4), (-120, 260, 0.9), (220, 120, 1.0), (110, 60, 0.6), (-30, 45, 0.5)]:
    for j in range(5):
        axw.add_patch(Ellipse((cx + rng.uniform(-14, 14)*sc, cy + rng.uniform(-3, 3)*sc), rng.uniform(18, 32)*sc,
                              rng.uniform(5, 9)*sc, color="white", alpha=0.28, lw=0, zorder=1))
# rampa de lancamento (2 m, 5 graus)
th0 = at(S, "theta", 0)
rail, = axw.plot([0, 2.0*math.cos(th0)], [0, 2.0*math.sin(th0)], color="#c0c4cc", lw=3, zorder=3)
pad = Rectangle((-0.6, -0.15), 1.4, 0.15, color="#6e737c", zorder=3)
axw.add_patch(pad)
trail_s_smoke, = axw.plot([], [], color="#f4f1ea", lw=6, alpha=0.55, solid_capstyle="round", zorder=3.5)
trail_s, = axw.plot([], [], color="white", lw=1.4, ls=(0, (4, 3)), alpha=0.9, zorder=3.6)
trail_b, = axw.plot([], [], color=C_B, lw=1.4, ls=(0, (4, 3)), alpha=0.9, zorder=3.6)
flame_o = Polygon(np.zeros((3, 2)), closed=True, color="#ff7a1a", alpha=0.9, zorder=4.5, lw=0)
flame_i = Polygon(np.zeros((3, 2)), closed=True, color="#fff1a8", alpha=0.95, zorder=4.6, lw=0)
for p in (flame_o, flame_i): axw.add_patch(p)
sust_p = [Polygon(np.zeros((3, 2)), closed=True, facecolor=c, edgecolor="#1a1a1a", lw=0.6, zorder=z) for _, c, z in SUST]
boost_p = [Polygon(np.zeros((3, 2)), closed=True, facecolor=c, edgecolor="#1a1a1a", lw=0.6, zorder=z) for _, c, z in BOOST]
for p in sust_p + boost_p: axw.add_patch(p)
canopy = Polygon(np.zeros((3, 2)), closed=True, facecolor="#ff6a2b", edgecolor="#a83a10", lw=1, zorder=8)
canopy_st = [Polygon(np.zeros((3, 2)), closed=True, facecolor="#ffffff", lw=0, zorder=8.1) for _ in range(2)]
axw.add_patch(canopy); [axw.add_patch(p) for p in canopy_st]
shroud = LineCollection([], colors="#e6e6e6", linewidths=0.8, zorder=7.9); axw.add_collection(shroud)
lab_s = axw.text(0, 0, "", fontsize=10, color="white", weight="bold", zorder=9,
                 bbox=dict(boxstyle="round,pad=0.25", fc="#0b1222cc", ec=C_S, lw=1))
lab_b = axw.text(0, 0, "", fontsize=10, color="white", weight="bold", zorder=9,
                 bbox=dict(boxstyle="round,pad=0.25", fc="#0b1222cc", ec=C_B, lw=1))
# banner de fase e registro de eventos
ph_box = FancyBboxPatch((0.02, 0.885), 0.96, 0.095, boxstyle="round,pad=0.005,rounding_size=0.012",
                        transform=axw.transAxes, fc="#0a1020d9", ec="#33415e", lw=1.2, zorder=20)
axw.add_patch(ph_box)
ph_title = axw.text(0.04, 0.945, "", transform=axw.transAxes, fontsize=19, weight="bold", zorder=21, va="center")
ph_sub = axw.text(0.04, 0.905, "", transform=axw.transAxes, fontsize=12, color="#c9d4e6", zorder=21, va="center")
ph_speed = axw.text(0.965, 0.945, "", transform=axw.transAxes, fontsize=12, weight="bold", color=ACC, ha="right", zorder=21, va="center")
ph_t = axw.text(0.965, 0.905, "", transform=axw.transAxes, fontsize=12, color="#c9d4e6", ha="right", zorder=21, va="center",
                family="DejaVu Sans Mono")
log_box = FancyBboxPatch((0.02, 0.02), 0.475, 0.255, boxstyle="round,pad=0.005,rounding_size=0.012",
                         transform=axw.transAxes, fc="#0a1020c8", ec="#33415e", lw=1, zorder=20)
axw.add_patch(log_box)
axw.text(0.035, 0.25, "REGISTRO DE EVENTOS", transform=axw.transAxes, fontsize=10, weight="bold", color="#8fa0bd", zorder=21)
log_lines = [axw.text(0.035, 0.215 - i*0.032, "", transform=axw.transAxes, fontsize=9.3, zorder=21, family="DejaVu Sans")
             for i in range(6)]
axw.text(0.985, 0.025, "foguete ampliado para visualização", transform=axw.transAxes, fontsize=8.5,
         color="#f5f7fb", alpha=0.85, ha="right", zorder=21, style="italic")

# ---- cartoes de telemetria
cards = []
labels = ["TEMPO DE VOO", "ALTITUDE", "VELOCIDADE", "ACELERAÇÃO", "MACH"]
for i, lab in enumerate(labels):
    x0 = 0.505 + i * 0.0958
    fig.patches.append(FancyBboxPatch((x0, 0.785), 0.088, 0.105, boxstyle="round,pad=0.002,rounding_size=0.008",
                                      transform=fig.transFigure, fc=PANEL, ec="#26324b", lw=1.2, figure=fig))
    fig.text(x0 + 0.008, 0.868, lab, fontsize=9.5, color="#8fa0bd", weight="bold")
    v = fig.text(x0 + 0.008, 0.825, "", fontsize=19, weight="bold", color="white", family="DejaVu Sans Mono")
    s = fig.text(x0 + 0.008, 0.795, "", fontsize=9.5, color="#8fa0bd")
    cards.append((v, s))

def style_ax(ax, title, ylabel):
    ax.set_facecolor(PANEL)
    for sp in ax.spines.values(): sp.set_color("#26324b")
    ax.grid(color=GRID, lw=0.8); ax.tick_params(labelsize=9.5, length=2)
    ax.set_title(title, loc="left", fontsize=12, weight="bold", color="#dfe7f5", pad=6)
    ax.set_ylabel(ylabel, fontsize=10)

axa = fig.add_axes([0.545, 0.505, 0.435, 0.235]); style_ax(axa, "Altitude", "m")
axv = fig.add_axes([0.545, 0.300, 0.435, 0.155]); style_ax(axv, "Velocidade vertical", "m/s")
axc = fig.add_axes([0.545, 0.115, 0.435, 0.135]); style_ax(axc, "Aceleração total", "g")
axc.set_xlabel("Tempo (s)", fontsize=10)
axa.set_ylim(-10, APOGEE * 1.24); axv.set_ylim(min(S["vz"].min(), B["vz"].min()) - 8, VMAX * 1.15)
axc.set_ylim(0, AMAX / 9.80665 * 1.18)
for ax in (axv, axc): ax.axhline(0, color="#3a4866", lw=1)
lines = {}
for ax, key, scale in [(axa, "alt", 1), (axv, "vz", 1), (axc, "a", 1/9.80665)]:
    lb, = ax.plot([], [], color=C_B, lw=2, label="Estágio 1 · booster")
    ls, = ax.plot([], [], color=C_S, lw=2.4, label="Estágio 2 · sustentador")
    db, = ax.plot([], [], "o", color=C_B, ms=6, mec="white", mew=1)
    ds, = ax.plot([], [], "o", color=C_S, ms=7, mec="white", mew=1)
    lines[key] = (ls, lb, ds, db, scale)
leg = axa.legend(loc="lower right", bbox_to_anchor=(1.0, 1.0), ncol=2, fontsize=10, frameon=False, labelcolor="#dfe7f5")
EV_MARK = [(T_SEP, "Separação"), (T_BO2, "Fim queima 2"), (T_APO, "Apogeu"), (T_LAND, "Pouso")]
ev_lines = []
for ax in (axa, axv, axc):
    row = []
    for te, name in EV_MARK:
        ln = ax.axvline(te, color=C_EV, lw=1, ls="--", alpha=0); row.append(ln)
    ev_lines.append(row)
ev_txt = [axa.text(te, APOGEE * 1.07, name, fontsize=8.5, color="#aab6cc", ha="left", alpha=0, rotation=0)
          for te, name in EV_MARK]
apo_ann = axa.annotate("", xy=(T_APO, APOGEE), xytext=(T_APO + 4, APOGEE * 0.78), fontsize=10, color="#7dff9a",
                       weight="bold", arrowprops=dict(arrowstyle="->", color="#7dff9a"), alpha=0)

# ---- barra de progresso
axt = fig.add_axes([0.018, 0.025, 0.964, 0.045]); axt.set_xlim(0, 1); axt.set_ylim(0, 1); axt.axis("off")
axt.add_patch(Rectangle((0, 0.42), 1, 0.16, color="#1b2540"))
prog = Rectangle((0, 0.42), 0, 0.16, color=C_S); axt.add_patch(prog)
TL = [(0.0, "Ignição"), (T_SEP, "Separação"), (T_BO2, "Fim da queima"), (T_APO, "Apogeu"), (T_BLAND, "Booster no solo"), (T_LAND, "Pouso")]
v0, v1 = INTRO, SIM_END_V
for i, (te, name) in enumerate(TL):
    xp = (video_time(te) - v0) / (v1 - v0)
    axt.plot([xp, xp], [0.3, 0.7], color="white", lw=1.5)
    up = i % 2 == 0
    axt.text(min(max(xp, 0.005), 0.995), 0.92 if up else 0.0, name, fontsize=9, color="#aab6cc",
             ha="left" if xp < 0.01 else ("right" if xp > 0.99 else "center"), va="top" if up else "bottom")

main_artists = None  # (controle de visibilidade nao necessario: overlay cobre tudo)

# ---- overlay (abertura / encerramento / fades)
ov = fig.add_axes([0, 0, 1, 1], zorder=50); ov.set_xlim(0, 1); ov.set_ylim(0, 1); ov.axis("off")
ov_bg = Rectangle((0, 0), 1, 1, color=BG, zorder=0); ov.add_patch(ov_bg)
ov_items = []
def ovt(x, y, s, **kw):
    t = ov.text(x, y, s, **kw); ov_items.append(t); return t

# rocket grande desenhado no overlay (horizontal)
big_parts = []
for shape, c, z in SUST + BOOST:
    P = np.array(shape, float)
    xs = 0.18 + (P[:, 0] / 625.0) * 0.64
    ys = 0.50 + P[:, 1] / 625.0 * 0.64 * (W / H)
    poly = Polygon(np.c_[xs, ys], closed=True, fc=c, ec="#5d667c", lw=1.2, zorder=z)
    ov.add_patch(poly); big_parts.append(poly)
intro_txt = [
    ovt(0.5, 0.86, "FOGUETE DE 2 ESTÁGIOS", fontsize=46, weight="bold", ha="center", color="white"),
    ovt(0.5, 0.80, "Simulação de voo completa · OpenRocket 23.09", fontsize=20, ha="center", color="#8fa0bd"),
    ovt(0.5, 0.29, "625 mm  ·  Ø 50 mm  ·  684 g na decolagem  ·  PLA impresso (Bambu Lab A1 mini)", fontsize=17, ha="center", color="#dfe7f5"),
    ovt(0.5, 0.235, "Estágio 1: KNSU E28 (booster)   |   Estágio 2: KNSU E21 (sustentador)   |   Estabilidade 1,37 cal", fontsize=15, ha="center", color="#aab6cc"),
    ovt(0.5, 0.18, "Condições: sem vento · vareta de 2 m inclinada 5° · paraquedas de 50 cm aberto no apogeu", fontsize=14, ha="center", color="#7d8aa3"),
    ovt(0.43, 0.70, "ESTÁGIO 2 · SUSTENTADOR", fontsize=13, weight="bold", ha="center", color=C_S),
    ovt(0.75, 0.70, "ESTÁGIO 1 · BOOSTER", fontsize=13, weight="bold", ha="center", color=C_B),
]
OUT_ROWS = [
    ("Apogeu do sustentador", f"{br(APOGEE)} m", f"aos {br(T_APO,2)} s"),
    ("Velocidade máxima", f"{br(VMAX)} m/s", f"{br(VMAX*3.6,0)} km/h · Mach {br(MACHMAX,2)}"),
    ("Aceleração máxima", f"{br(AMAX)} m/s²", f"{br(AMAX/9.80665)} g"),
    ("Velocidade na saída da vareta", f"{br(V_ROD)} m/s", "vareta de 2 m (mínimo recomendado: 15 m/s)"),
    ("Separação de estágios", f"T+{br(T_SEP,2)} s", f"fim da queima do estágio 2: T+{br(T_BO2,2)} s"),
    ("Apogeu do booster", f"{br(BAPOGEE)} m", f"toca o solo em T+{br(T_BLAND,1)} s (tombamento)"),
    ("Pouso do sustentador", f"T+{br(T_LAND,1)} s", f"a {br(V_LAND)} m/s com paraquedas de 50 cm"),
    ("Estabilidade na decolagem", "1,37 cal", "sustentador sozinho: 1,14 cal"),
]
outro_txt = [ovt(0.5, 0.88, "RESUMO DO VOO", fontsize=40, weight="bold", ha="center", color="white"),
             ovt(0.5, 0.83, "Resultados da simulação OpenRocket · arquivo Foguete_2_Estagios_KNSU.ork", fontsize=16, ha="center", color="#8fa0bd")]
for i, (a, b, c) in enumerate(OUT_ROWS):
    y = 0.73 - i * 0.075
    outro_txt += [ovt(0.16, y, a, fontsize=19, color="#aab6cc", va="center"),
                  ovt(0.52, y, b, fontsize=24, weight="bold", color="white", va="center", family="DejaVu Sans Mono"),
                  ovt(0.70, y, c, fontsize=14, color="#7d8aa3", va="center")]
outro_txt.append(ovt(0.5, 0.07, "Curvas de empuxo KNSU estimadas: valide os motores em teste estático e refaça a simulação com a curva medida.",
                     fontsize=14, ha="center", color=ACC))
fade = Rectangle((0, 0), 1, 1, color="black", alpha=0, zorder=100); ov.add_patch(fade)

def set_overlay(mode, alpha_content=1.0):
    show = mode is not None
    ov_bg.set_visible(show)
    for p in big_parts: p.set_visible(mode == "intro"); p.set_alpha(alpha_content)
    for t in intro_txt: t.set_visible(mode == "intro"); t.set_alpha(alpha_content)
    for t in outro_txt: t.set_visible(mode == "outro"); t.set_alpha(alpha_content)

# ------------------------------------------------------------------ estado da camera
cam = {"H": 12.0, "init": False}
def sky_color(alt):
    f = np.clip(alt / 420.0, 0, 1)
    lo = np.array([0.60, 0.80, 0.97]); hi = np.array([0.13, 0.30, 0.62])
    return lo * (1 - f) + hi * f

def frame(tv):
    ts, rate = sim_time(tv)
    ts = min(ts, T_LAND)
    # ------------------ overlay
    if tv < INTRO:
        set_overlay("intro")
        a_in = min(1, tv / 0.7); a_out = min(1, max(0, (INTRO - tv) / 0.6))
        fade.set_alpha(1 - min(a_in, a_out))
    elif tv >= SIM_END_V + HOLD:
        set_overlay("outro")
        k = tv - SIM_END_V - HOLD
        fade.set_alpha(max(0, 1 - k / 0.7) if k < 0.7 else max(0, (k - (OUTRO - 0.8)) / 0.8))
    else:
        set_overlay(None)
        k = tv - INTRO
        a = max(0, 1 - k / 0.5)
        k2 = tv - SIM_END_V
        a2 = max(0, (k2 - (HOLD - 0.5)) / 0.5) if k2 > 0 else 0
        fade.set_alpha(max(a, a2))
    # ------------------ estado fisico
    sepd = ts >= T_SEP
    sx, sz = at(S, "h", ts), at(S, "alt", ts)
    bx, bz = (at(B, "h", ts), at(B, "alt", ts)) if sepd else (sx, sz)
    if ts >= T_BLAND: bx, bz = at(B, "h", T_BLAND), 0.0
    th_s = at(S, "theta", ts)
    if ts >= T_DEP:
        w = min(1, (ts - T_DEP) / 1.5); w = w * w * (3 - 2 * w)
        th_s = th_s * (1 - w) + (math.pi / 2) * w
    u_s = np.array([math.cos(th_s), math.sin(th_s)])
    th_b = at(B, "theta", ts) if sepd else th_s
    if ts >= T_BLAND: th_b = 0.04
    u_b = np.array([math.cos(th_b), math.sin(th_b)])
    u_sep = np.array([math.cos(at(S, "theta", T_SEP)), math.sin(at(S, "theta", T_SEP))])
    # ------------------ camera
    target = float(np.clip(10 + 1.55 * max(sz, 0), 10, 470))
    keepb = sepd and ts < T_BAPO + 1.5
    if keepb:
        target = max(target, min(470, (sz - bz) / 0.42 + 10))
    if not cam["init"]:
        cam["H"] = target; cam["init"] = True
    cam["H"] = math.exp(math.log(cam["H"]) * 0.88 + math.log(target) * 0.12)
    Hv = cam["H"]; Wv = Hv * AXW_PX[0] / AXW_PX[1]
    ylow = max(sz - 0.55 * Hv, -0.30 * Hv)
    if keepb:
        ylow = min(ylow, max(bz - 0.22 * Hv, -0.30 * Hv))
    xc = sx if not keepb else 0.5 * (sx + bx)
    axw.set_xlim(xc - 0.64 * Wv, xc + 0.36 * Wv); axw.set_ylim(ylow, ylow + Hv)
    c0, c1 = sky_color(ylow), sky_color(ylow + Hv)
    g = np.linspace(0, 1, 64)[:, None]
    sky.set_data(np.repeat((c1[None, :] * (1 - g) + c0[None, :] * g)[:, None, :], 2, axis=1).clip(0, 1))
    k = ICON_PX * Hv / (625.0 * AXW_PX[1])          # unidades de mundo por mm
    lift = max(0.0, 1 - ts / 0.6)                    # rocket apoiado na rampa no inicio
    C_s = np.array([sx, sz]) + lift * (625 - REF_S) * k * u_s
    if ts >= T_DEP:
        C_s[1] = max(C_s[1], (485 - REF_S) * k * abs(u_s[1]) + 0.02 * k)
    for p, (shape, _, _) in zip(sust_p, SUST):
        p.set_xy(place(shape, C_s, REF_S, u_s, k))
    if sepd:
        C_b = np.array([bx, bz]) + lift * (625 - REF_S) * k * u_s - (REF_B - REF_S) * k * u_sep
        if ts >= T_BLAND: C_b = np.array([bx, 25 * k + 0.0])
        for p, (shape, _, _) in zip(boost_p, BOOST): p.set_xy(place(shape, C_b, REF_B, u_b, k))
    else:
        for p, (shape, _, _) in zip(boost_p, BOOST): p.set_xy(place(shape, C_s, REF_S, u_s, k))
    # chama
    thrust = at(S, "thrust", ts)
    if thrust > 0.5 and ts < T_BO2:
        tail = 625 if ts < T_SEP else 485
        fl = 60 + 3.2 * thrust * (1 + 0.13 * math.sin(ts * 97.0) + 0.07 * math.sin(ts * 233.0))
        o = [(tail, 13), (tail + fl * 0.35, 19), (tail + fl, 0), (tail + fl * 0.35, -19), (tail, -13)]
        i = [(tail, 8), (tail + fl * 0.25, 11), (tail + fl * 0.6, 0), (tail + fl * 0.25, -11), (tail, -8)]
        flame_o.set_xy(place(o, C_s, REF_S, u_s, k)); flame_i.set_xy(place(i, C_s, REF_S, u_s, k))
        flame_o.set_visible(True); flame_i.set_visible(True)
    else:
        flame_o.set_visible(False); flame_i.set_visible(False)
    # paraquedas
    if ts >= T_DEP:
        inf = min(1.0, (ts - T_DEP) / 0.9); inf = 1 - (1 - inf) ** 3
        nose = C_s + REF_S * k * u_s
        top = nose + np.array([0, 470 * k])
        wdt = 330 * k * (0.25 + 0.75 * inf); hgt = 150 * k * (0.4 + 0.6 * inf)
        ang = np.linspace(math.pi, 0, 25)
        dome = np.c_[top[0] + wdt * np.cos(ang), top[1] + hgt * np.sin(ang)]
        canopy.set_xy(dome); canopy.set_visible(True)
        for j, p in enumerate(canopy_st):
            a0, a1 = (math.pi * (0.62 + 0.0), math.pi * 0.75) if j == 0 else (math.pi * 0.25, math.pi * 0.38)
            aa = np.linspace(a0, a1, 8)
            pts = [top.tolist()] + [[top[0] + wdt * math.cos(q), top[1] + hgt * math.sin(q)] for q in aa]
            p.set_xy(np.array(pts)); p.set_visible(True)
        rims = [dome[0], dome[6], dome[12], dome[18], dome[-1]]
        shroud.set_segments([[r, nose] for r in rims]); shroud.set_visible(True)
    else:
        canopy.set_visible(False); shroud.set_visible(False)
        for p in canopy_st: p.set_visible(False)
    # trilhas
    ms = S["t"] <= ts
    xs_, zs_ = np.append(S["h"][ms], sx), np.append(S["alt"][ms], sz)
    pw = S["t"] <= min(ts, T_BO2)
    trail_s_smoke.set_data(np.append(S["h"][pw], sx if ts <= T_BO2 else at(S, "h", T_BO2)),
                           np.append(S["alt"][pw], sz if ts <= T_BO2 else at(S, "alt", T_BO2)))
    trail_s_smoke.set_linewidth(max(2.0, 9 - 0.02 * Hv))
    trail_s.set_data(xs_, zs_)
    if sepd:
        mb = (B["t"] >= T_SEP) & (B["t"] <= ts)
        trail_b.set_data(B["h"][mb], B["alt"][mb])
    else:
        trail_b.set_data([], [])
    # rotulos
    if keepb:
        off = 30 * Hv / AXW_PX[1]
        lab_s.set_text("Estágio 2"); lab_s.set_position((C_s[0] + off * 1.6, C_s[1] + off * 0.3)); lab_s.set_visible(True)
        lab_b.set_text("Booster"); lab_b.set_position((C_b[0] + off * 1.6, C_b[1] - off * 0.8)); lab_b.set_visible(True)
    else:
        lab_s.set_visible(False); lab_b.set_visible(False)
    # fase
    t1, t2, col = phase(ts)
    ph_title.set_text(t1); ph_title.set_color(col); ph_sub.set_text(t2)
    ph_speed.set_text(speed_label(rate) if tv < SIM_END_V else "")
    ph_t.set_text(f"T+ {br(ts,2)} s")
    # registro de eventos
    past = [(te, tx) for te, tx in EVENTS if te <= ts + 1e-9]
    show = past[-6:]
    for j, ln in enumerate(log_lines):
        if j < len(show):
            te, tx = show[j]
            ln.set_text(f"T+{br(te,2):>5} s   {tx}")
            age = ts - te
            ln.set_color("#ffffff" if j == len(show) - 1 else "#aab6cc")
            ln.set_alpha(min(1, 0.35 + age * 3) if j == len(show) - 1 else 0.9)
        else:
            ln.set_text("")
    # cartoes (sustentador = veiculo ativo)
    v = at(S, "v", ts); a = at(S, "a", ts) / 9.80665
    cards[0][0].set_text(f"{br(ts,2)} s"); cards[0][1].set_text("após a ignição")
    cards[1][0].set_text(f"{br(max(sz,0))} m")
    cards[1][1].set_text(("booster: " + (f"{br(max(bz,0))} m" if ts < T_BLAND else "no solo")) if sepd else "foguete completo")
    cards[2][0].set_text(f"{br(v)} m/s"); cards[2][1].set_text(f"{br(v*3.6,0)} km/h")
    cards[3][0].set_text(f"{br(a)} g"); cards[3][1].set_text(f"{br(a*9.80665)} m/s²")
    cards[4][0].set_text(br(at(S,'mach',ts),3)); cards[4][1].set_text("subsônico")
    # graficos
    xmax = float(np.clip(ts * 1.25 + 0.6, 4.0, T_LAND + 2))
    for ax in (axa, axv, axc): ax.set_xlim(0, xmax)
    for key, (ls, lb, ds, db, sc) in lines.items():
        m = S["t"] <= ts
        ls.set_data(np.append(S["t"][m], ts), np.append(S[key][m], at(S, key, ts)) * sc)
        ds.set_data([ts], [at(S, key, ts) * sc])
        if sepd:
            tb = min(ts, T_BLAND)
            mb = (B["t"] >= T_SEP) & (B["t"] <= tb)
            lb.set_data(np.append(B["t"][mb], tb), np.append(B[key][mb], at(B, key, tb)) * sc)
            db.set_data([tb], [at(B, key, tb) * sc]); db.set_visible(ts < T_BLAND + 0.5)
        else:
            lb.set_data([], []); db.set_data([], [])
    for row in ev_lines:
        for ln, (te, _) in zip(row, EV_MARK): ln.set_alpha(0.8 if ts >= te else 0)
    for tx, (te, _) in zip(ev_txt, EV_MARK):
        tx.set_alpha(0)
    if ts >= T_APO:
        apo_ann.set_text(f"Apogeu {br(APOGEE)} m"); apo_ann.set_alpha(1)
        apo_ann.xyann = (T_APO + xmax * 0.045, APOGEE * 1.10)
    else:
        apo_ann.set_alpha(0)
    # progresso
    prog.set_width(float(np.clip((tv - INTRO) / (SIM_END_V - INTRO), 0, 1)))

# ------------------------------------------------------------------ render
if PREVIEW:
    for tv in PREVIEW:
        cam["init"] = False
        # aquece a camera para o estado suavizado
        for w in np.arange(max(0, tv - 3), tv, 1 / FPS): frame(w)
        frame(tv)
        fig.savefig(f"{OUT}_{tv:05.1f}.png", dpi=100, facecolor=BG)
    sys.exit(0)

nfr = int(round(TOTAL * FPS))
print(f"duracao {TOTAL:.1f} s, {nfr} quadros")
ff = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", f"{W}x{H}",
                       "-r", str(FPS), "-i", "-", "-c:v", "libx264", "-preset", "slow", "-crf", "18",
                       "-pix_fmt", "yuv420p", "-movflags", "+faststart", OUT], stdin=subprocess.PIPE)
for i in range(nfr):
    frame(i / FPS)
    fig.canvas.draw()
    buf = np.asarray(fig.canvas.buffer_rgba())
    assert buf.shape[0] == H and buf.shape[1] == W, buf.shape
    ff.stdin.write(buf.tobytes())
    if i % 150 == 0: print(f"  {i}/{nfr}", flush=True)
ff.stdin.close(); ff.wait()
print("ok", OUT)
