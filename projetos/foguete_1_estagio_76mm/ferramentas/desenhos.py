#!/usr/bin/env python3
"""Desenhos tecnicos do Duck Rocket 76 (foguete em corte, base de lancamento e grafico do voo).
Uso:  python3 desenhos.py <pasta_do_projeto>
Le ferramentas/saida_gerador.txt (CG/CP/simulacoes) e ferramentas/voo_knsu_sem_vento.csv."""
import sys, re, math, os
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import Polygon, Rectangle, Circle, FancyBboxPatch
from matplotlib.lines import Line2D

D = sys.argv[1] if len(sys.argv) > 1 else "."
OUT = os.path.join(D, "imagens")
txt = open(os.path.join(D, "ferramentas", "saida_gerador.txt")).read()
m = re.search(r"KNSU H200: L=(\d+) mm\s+massa=(\d+) g \(vazio (\d+) g\)\s+CG=(\d+) mm\s+CP=(\d+) mm\s+estab=([\d.]+) cal \(queima ([\d.]+)", txt)
L, M0, M1, CG, CP, ST0, ST1 = int(m[1]), int(m[2]), int(m[3]), int(m[4]), int(m[5]), float(m[6]), float(m[7])
sims = re.findall(r"SIM \[(.+?)\]: apogeu=(\d+) m\s+vmax=([\d.]+) m/s \(Mach ([\d.]+)\)\s+amax=(\d+) m/s2\s+saida trilho=([\d.]+) m/s.*?v_descida=([\d.]+)", txt)
CGb = CP - ST1 * 76
def br(v, nd=2): return f"{v:.{nd}f}".replace(".", ",")

plt.rcParams.update({"font.family": "DejaVu Sans", "font.size": 10})
INK = "#1d2430"; DIM = "#2a5db0"; RED = "#d21f1a"; WHITE = "#f4f5f7"; DARK = "#2b2e35"; HATCH = "#9aa3b2"

# ---------------------------------------------------------------- geometria
R = 38.0; W = 2.0; NOSE = 280.0

def vk(x):
    x = np.clip(x, 0, NOSE)
    th = np.arccos(1 - 2 * x / NOSE)
    return R / math.sqrt(math.pi) * np.sqrt(np.maximum(0, th - np.sin(2 * th) / 2))

def dim_h(ax, x0, x1, y, text, col=DIM, fs=9, ext=None, above=True):
    ax.annotate("", (x0, y), (x1, y), arrowprops=dict(arrowstyle="<|-|>", color=col, lw=0.9, shrinkA=0, shrinkB=0, mutation_scale=9))
    ax.text((x0 + x1) / 2, y + (3 if above else -3), text, ha="center", va="bottom" if above else "top", color=col, fontsize=fs,
            bbox=dict(fc="white", ec="none", pad=0.6))
    if ext is not None:
        for x, ye in ((x0, ext[0]), (x1, ext[1])):
            ax.plot([x, x], [ye, y + (2 if y > ye else -2)], color=col, lw=0.5)

def dim_v(ax, x, y0, y1, text, col=DIM, fs=9, left=False):
    ax.annotate("", (x, y0), (x, y1), arrowprops=dict(arrowstyle="<|-|>", color=col, lw=0.9, shrinkA=0, shrinkB=0, mutation_scale=9))
    ax.text(x + (-3 if left else 3), (y0 + y1) / 2, text, ha="right" if left else "left", va="center", color=col, fontsize=fs, rotation=90,
            bbox=dict(fc="white", ec="none", pad=0.6))

def label(ax, xy, xyt, text, fs=8.5):
    ax.annotate(text, xy, xyt, fontsize=fs, color=INK, ha="center", va="center",
                arrowprops=dict(arrowstyle="-", color="#6b7280", lw=0.6, shrinkA=2, shrinkB=0),
                bbox=dict(boxstyle="round,pad=0.25", fc="white", ec="#c3c8d0", lw=0.6), zorder=30)

def title_block(fig, rect, title, sub, sheet):
    ax = fig.add_axes(rect); ax.set_xlim(0, 100); ax.set_ylim(0, 20); ax.axis("off")
    ax.add_patch(Rectangle((0, 0), 100, 20, fc="white", ec=INK, lw=1.2))
    for x in (48, 74, 88): ax.plot([x, x], [0, 20], color=INK, lw=0.6)
    ax.plot([48, 100], [10, 10], color=INK, lw=0.6)
    ax.text(2, 14, title, fontsize=13, weight="bold", color=INK, va="center")
    ax.text(2, 6, sub, fontsize=8.5, color="#4b5563", va="center")
    cells = [(48, 10, "ESCALA", "sem escala (mm)"), (74, 10, "UNIDADE", "mm"), (88, 10, "FOLHA", sheet),
             (48, 0, "MATERIAL", "PLA / PETG impresso"), (74, 0, "REVISÃO", "v1.0"), (88, 0, "PROJETO", "Duck Rocket")]
    for x, y, k, v in cells:
        ax.text(x + 1.2, y + 7.6, k, fontsize=6.5, color="#6b7280", va="center")
        ax.text(x + 1.2, y + 3.4, v, fontsize=8.5, color=INK, va="center", weight="bold")

# ================================================================ FOLHA 1: foguete em corte
fig = plt.figure(figsize=(22, 10.2), dpi=150)
fig.patch.set_facecolor("white")
ax = fig.add_axes([0.02, 0.33, 0.96, 0.64])
ax.set_aspect("equal"); ax.axis("off")
ax.set_xlim(-40, 1275); ax.set_ylim(-170, 200)
ax.text(-30, 190, "DUCK ROCKET 76 — FOGUETE DE 1 ESTÁGIO, Ø76 × 1200 mm — CORTE LONGITUDINAL", fontsize=15, weight="bold", color=INK)
ax.text(-30, 174, "Metade de cima em corte (paredes, peças internas e carga útil); metade de baixo, vista externa. Nariz à esquerda; medidas a partir da ponta da coifa.",
        fontsize=9.5, color="#4b5563")

# --- vista externa (metade de baixo)
xs = np.linspace(0, NOSE, 200)
outer_low = [(x, -vk(x)) for x in xs] + [(L, -R), (L, 0), (0, 0)]
ax.add_patch(Polygon(outer_low, closed=True, fc=WHITE, ec=INK, lw=1.0, zorder=2))
ax.add_patch(Polygon([(x, -vk(x)) for x in xs] + [(NOSE, 0), (0, 0)], closed=True, fc=RED, ec=INK, lw=1.0, zorder=3))
ax.add_patch(Rectangle((580, -R), 20, R, fc=DARK, ec=INK, lw=0.8, zorder=3))
ax.add_patch(Rectangle((1050, -R), 150, R, fc=DARK, ec=INK, lw=0.8, zorder=3))
for x in (430, 750, 900, 1050):  # juntas visiveis
    ax.plot([x, x], [-R, 0], color="#8a93a3", lw=0.6, zorder=4)
# aleta de baixo (no plano do papel)
fin = [(1192, -R), (1052, -R), (1127, -R - 70), (1182, -R - 70)]
ax.add_patch(Polygon(fin, closed=True, fc=DARK, ec=INK, lw=1.0, zorder=3))
# guias de trilho (vistas de lado)
for x0 in (628, 1150):
    ax.add_patch(Rectangle((x0, -R - 10), 22, 10, fc="#3b3f47", ec=INK, lw=0.6, zorder=3))

# --- corte (metade de cima)
def shell(x0, x1, r_out, r_in, fc=HATCH, z=4, hatch="////"):
    ax.add_patch(Rectangle((x0, r_in), x1 - x0, r_out - r_in, fc=fc, ec=INK, lw=0.5, zorder=z, hatch=hatch))

# coifa em corte
inner = [(x, max(0.0, vk(x) - 2.2)) for x in np.linspace(18, NOSE, 160)]
ax.add_patch(Polygon([(x, vk(x)) for x in xs] + inner[::-1] + [(18, 0), (0, 0)], closed=True, fc="#f0a39f", ec=INK, lw=0.8, zorder=4, hatch="////"))
shell(NOSE - 50, NOSE, 35.8, 33.8, fc="#f0a39f")                  # ombro
ax.add_patch(Rectangle((NOSE - 50, 0), 6, 33.8, fc="#f0a39f", ec=INK, lw=0.5, zorder=4, hatch="////"))   # F03 tampa
ax.add_patch(Rectangle((NOSE - 52, 0), 22, 4, fc="#9aa0a8", ec=INK, lw=0.5, zorder=5))                   # olhal
ax.plot([165, 165], [vk(165) - 2.5, vk(165) + 0.5], color=INK, lw=0.9, zorder=6)                         # junta F01/F02
# tubos
shell(280, 1200, R, R - W)
for x in (430, 750, 900, 1050):
    ax.plot([x, x], [R - W, R], color=INK, lw=0.9, zorder=6)
for x in (430, 750, 900, 1050):     # espigas de encaixe (25 mm)
    shell(x - 25, x, 35.8, 33.8, fc="#c9ced8", z=5, hatch="")
# banda + baia
shell(580, 600, R, 35.8, fc="#555a63", hatch="")
shell(510, 670, 35.8, 33.8, fc="#555a63", hatch="")
ax.add_patch(Rectangle((510, 0), 8, 33.8, fc="#555a63", ec=INK, lw=0.5, zorder=5))
ax.add_patch(Rectangle((662, 0), 8, 33.8, fc="#555a63", ec=INK, lw=0.5, zorder=5))
ax.add_patch(Rectangle((520, 2), 140, 3, fc="#1f8a3b", ec=INK, lw=0.5, zorder=5))                # treno
ax.add_patch(Rectangle((520, 23), 140, 3, fc="#c0c4cc", ec=INK, lw=0.4, zorder=5))               # barra M4
ax.add_patch(Rectangle((532, 5), 56, 10, fc="#2b6cb0", ec=INK, lw=0.5, zorder=6))                 # placa
ax.add_patch(Rectangle((596, 5), 52, 14, fc="#e9b949", ec=INK, lw=0.5, zorder=6))                 # bateria
ax.add_patch(Rectangle((497, 0), 13, 7, fc="#8b5cf6", ec=INK, lw=0.5, zorder=6))                  # copo de carga
ax.add_patch(Rectangle((504, 0), 12, 4, fc="#9aa0a8", ec=INK, lw=0.4, zorder=6))                  # olhal baia
# paraquedas, cordao, nomex
ax.add_patch(FancyBboxPatch((350, 3), 120, 28, boxstyle="round,pad=2,rounding_size=8", fc="#ff8a1f", ec=INK, lw=0.6, zorder=5))
ax.add_patch(FancyBboxPatch((474, 3), 18, 28, boxstyle="round,pad=1,rounding_size=4", fc="#f2d16b", ec=INK, lw=0.5, zorder=5))
tt = np.linspace(0, 1, 200)
ax.plot(300 + 46 * tt, 12 + 6 * np.sin(tt * 18), color="#b45309", lw=1.1, zorder=6)
# secao do motor
shell(934, 1200, 21.4, 19.4, fc="#c9ced8")
for x0, w in ((1192, 8), (1055, 6), (934, 6)):
    ax.add_patch(Rectangle((x0, 21.4), w, R - W - 21.4, fc="#c9ced8", ec=INK, lw=0.5, zorder=5, hatch="xx"))
ax.add_patch(Rectangle((950, 0), 250, 19, fc="#7c818b", ec=INK, lw=0.7, zorder=5))                # motor
for i in range(4):
    ax.add_patch(Rectangle((965 + i * 50, 6), 48, 12, fc="#e5d3a1", ec="#6b5d3a", lw=0.4, zorder=6))   # graos
ax.add_patch(Polygon([(1172, 0), (1172, 8), (1186, 4), (1200, 12), (1200, 0)], closed=True, fc="#3f434b", ec=INK, lw=0.4, zorder=6))
ax.add_patch(Rectangle((938, 0), 12, 19.2, fc="#d6a243", ec=INK, lw=0.5, zorder=6))               # F14
ax.add_patch(Rectangle((1200, 15), 4, 21, fc=DARK, ec=INK, lw=0.5, zorder=6))                     # F12 retentor
# aleta de cima em corte (lingueta ate o porta-motor)
ax.add_patch(Polygon([(1192, R), (1052, R), (1127, R + 70), (1182, R + 70)], closed=True, fc=DARK, ec=INK, lw=0.9, zorder=4))
ax.add_patch(Rectangle((1082, 21.6), 104, R - 21.6, fc="#4b505a", ec=INK, lw=0.6, zorder=6, hatch="\\\\\\\\"))
ax.plot([0, L + 10], [0, 0], color="#6b7280", lw=0.7, ls=(0, (12, 3, 2, 3)), zorder=8)   # linha de centro

# CG / CP
def cg(ax, x, y, r=7, col=INK):
    ax.add_patch(Circle((x, y), r, fc="white", ec=col, lw=1.2, zorder=9))
    ax.add_patch(Polygon([(x, y), (x + r, y), (x + r * math.cos(math.pi / 2), y + r * math.sin(math.pi / 2))], closed=False, fc=col, ec=col, zorder=10))
    ax.add_patch(Polygon([(x, y), (x - r, y), (x, y - r)], fc=col, ec=col, zorder=10))
def cp(ax, x, y, r=7, col=RED):
    ax.add_patch(Circle((x, y), r, fc="white", ec=col, lw=1.4, zorder=9))
    ax.add_patch(Circle((x, y), r * 0.35, fc=col, ec=col, zorder=10))
cg(ax, CG, 0); cp(ax, CP, 0)
ax.plot([CG, CG], [-R - 2, -122], color=INK, lw=0.6, ls="--"); ax.plot([CP, CP], [-R - 2, -122], color=RED, lw=0.6, ls="--")
ax.text(CG, -128, f"CG {CG} mm\n(decolagem)", ha="center", va="top", fontsize=9, weight="bold", color=INK)
ax.text(CP, -128, f"CP {CP} mm\n(Barrowman, M 0,3)", ha="center", va="top", fontsize=9, weight="bold", color=RED)
dim_h(ax, CG, CP, -112, f"margem {br(ST0)} cal  →  {br(ST1)} cal após a queima", col="#065f46", above=False)

# cotas
dim_h(ax, 0, L, 150, f"{L} mm (comprimento total)", fs=10, ext=(0, R))
dim_h(ax, 0, NOSE, 128, "280 — coifa Von Kármán (3,7 cal)", ext=(0, R))
dim_h(ax, 280, 580, 128, "300 — baia do paraquedas", ext=(R, R))
dim_h(ax, 580, 600, 128, "20", ext=(R, R))
dim_h(ax, 600, 1200, 128, "600 — seção do motor (4 segmentos)", ext=(R, R + 70))
dim_v(ax, 1218, -R, R, "Ø76", fs=9)
dim_v(ax, 1196, R, R + 70, "70", fs=8.5)
dim_h(ax, 1052, 1192, -R - 84, "raiz 140", above=False, ext=(-R, -R))
dim_h(ax, 1127, 1182, -R - 62, "ponta 55", above=False, ext=(-R - 70, -R - 70))

# legendas das pecas
lab = [((90, 15), (90, 95), "F01 ponta da coifa\n(maciça nos 18 mm)"),
       ((220, 25), (215, 95), "F02 base da coifa\n+ ombro 50 mm"),
       ((277, 20), (300, 70), "F03 tampa + olhal M6"),
       ((330, 15), (360, 95), "cordão de choque\nkevlar/nylon 4 m"),
       ((410, 28), (430, 70), "paraquedas Ø110 cm"),
       ((483, 28), (500, 95), "protetor\nde nomex"),
       ((503, 5), (540, 70), "copo da carga\nde ejeção"),
       ((560, 12), (600, 95), "computador de voo\n(F08 trenó)"),
       ((622, 15), (655, 70), "bateria 2S"),
       ((590, 37), (700, 95), "F06 baia eletrônica\n(4 furos de pressão)"),
       ((800, 37), (800, 70), "F13 + F05 tubos\n(espiga de 25 mm)"),
       ((944, 10), (905, 95), "F14 espaçador +\nanel batente"),
       ((1000, 12), (985, 70), "motor 38 × 250 mm\nKNSU H200 (4 grãos)"),
       ((1058, 30), (985, 108), "anéis centralizadores\n(impressos na F09/F10)"),
       ((1150, -80), (1150, -157), "F11 aleta 2,5 mm com lingueta até o porta-motor"),
       ((1203, 20), (1240, -112), "F12\nretentor"),
       ((639, -R - 8), (640, -80), "guia de trilho\n(F13)"),
       ((1161, -R - 8), (1000, -95), "guia de trilho (F10)"),
       ((1190, 37), (1250, 92), "F10\nfin can")]
for xy, xyt, t in lab:
    label(ax, xy, xyt, t)

# --- painel inferior: ficha tecnica + simulacoes
ax2 = fig.add_axes([0.02, 0.10, 0.55, 0.22]); ax2.axis("off"); ax2.set_xlim(0, 100); ax2.set_ylim(0, 30)
ax2.text(0, 28.5, "FICHA TÉCNICA (OpenRocket 23.09, massas pelas peças impressas)", fontsize=11, weight="bold", color=INK)
rows = [("Comprimento / diâmetro", f"{L} mm / 76 mm (L/D 15,8)"),
        ("Massa na decolagem", f"{br(M0/1000)} kg com motor KNSU (vazio {br(M1/1000)} kg)"),
        ("Estabilidade", f"{br(ST0)} cal na decolagem, {br(ST1)} cal após a queima"),
        ("Coifa", "Von Kármán (Haack C=0), 280 mm, 2 peças"),
        ("Aletas", "4× trapezoidais 140/55/70 mm, enflechamento 75, 2,5 mm"),
        ("Motor", "38 mm, até 250 mm (KNSU H200 ou comercial H)"),
        ("Recuperação", "paraquedas Ø110 cm no apogeu (computador de voo)"),
        ("Descida", f"≈ {br(float(sims[0][6]),1)} m/s")]
for i, (k, v) in enumerate(rows):
    y = 24.5 - i * 3.1
    ax2.text(0, y, k, fontsize=9, color="#4b5563"); ax2.text(24, y, v, fontsize=9, color=INK, weight="bold")
ax2.text(62, 24.5, "SIMULAÇÕES (trilho 1,5 m, 5°)", fontsize=9.5, weight="bold", color=INK)
for i, s in enumerate(sims):
    y = 21.4 - i * 3.1
    ax2.text(62, y, s[0].replace(" (trilho 1,5 m)", ""), fontsize=8.2, color="#4b5563")
    ax2.text(100, y, f"{s[1]} m · {float(s[2]):.0f} m/s · trilho {br(float(s[5]),1)} m/s", fontsize=8.2, color=INK, weight="bold", ha="right")

# legenda de simbolos
ax3 = fig.add_axes([0.60, 0.12, 0.38, 0.20]); ax3.axis("off"); ax3.set_xlim(0, 100); ax3.set_ylim(0, 30); ax3.set_aspect("equal")
ax3.text(0, 28.5, "LEGENDA", fontsize=11, weight="bold", color=INK)
cg(ax3, 4, 23, r=2.2); ax3.text(9, 23, "centro de gravidade (CG)", va="center", fontsize=9)
cp(ax3, 4, 17.5, r=2.2); ax3.text(9, 17.5, "centro de pressão (CP)", va="center", fontsize=9)
for i, (c, h, t) in enumerate([(HATCH, "////", "parede impressa em corte"), ("#c9ced8", "xx", "anel centralizador"),
                               ("#ff8a1f", "", "paraquedas"), ("#7c818b", "", "motor"), ("#1f8a3b", "", "trenó dos eletrônicos")]):
    y = 12 - i * 2.9 if i < 3 else 12 - (i - 3) * 2.9
    x = 0 if i < 3 else 50
    ax3.add_patch(Rectangle((x + 1, y - 1), 6, 2, fc=c, ec=INK, lw=0.5, hatch=h)); ax3.text(x + 9, y, t, va="center", fontsize=9)
ax3.text(50, 23, "Regra: CP sempre atrás do CG,\n1 a 2,5 calibres (cal = Ø76 mm).", fontsize=9, va="center", color="#065f46")

title_block(fig, [0.55, 0.012, 0.43, 0.085], "DUCK ROCKET 76", "1 estágio · Ø76 × 1200 mm · 4 aletas · baia eletrônica", "1 / 3")
fig.savefig(os.path.join(OUT, "desenho_foguete.png"), facecolor="white")
plt.close(fig)

# ================================================================ FOLHA 2: base de lancamento
fig = plt.figure(figsize=(18, 14), dpi=150); fig.patch.set_facecolor("white")
ax = fig.add_axes([0.03, 0.10, 0.52, 0.85]); ax.set_aspect("equal"); ax.axis("off")
HUB = 581; PIV = HUB + 120; RB = PIV + 16; RT = RB + 1500; RK = RB + 170
ax.set_xlim(-720, 720); ax.set_ylim(-140, RT + 160)
ax.text(-700, RT + 120, "BASE DE LANÇAMENTO — VISTA DE FRENTE (com o foguete)", fontsize=14, weight="bold", color=INK)
ax.plot([-700, 700], [0, 0], color="#8b6b47", lw=2)
for x in np.arange(-700, 700, 40): ax.plot([x, x - 20], [0, -20], color="#b59a77", lw=0.6)
# pernas (vista de frente: uma para cada lado e uma para tras)
for ang in (90, 210, 330):
    a = math.radians(ang); r0 = 60; r1 = 539
    x0, x1 = r0 * math.cos(a), r1 * math.cos(a)
    ax.plot([x0, x1], [HUB, 10], color="#9ca3af", lw=6, solid_capstyle="round", zorder=2 if ang == 90 else 3)
    ax.add_patch(Rectangle((x1 - 35, 0), 70, 5, fc=DARK, ec=INK, lw=0.6, zorder=4))
# cubo + orelhas + suporte
ax.add_patch(Polygon([(-70, HUB), (70, HUB), (36, HUB + 62), (-36, HUB + 62)], fc=DARK, ec=INK, lw=0.8, zorder=4))
ax.add_patch(FancyBboxPatch((-34, HUB + 62), 68, 92, boxstyle="round,pad=0,rounding_size=30", fc=DARK, ec=INK, lw=0.8, zorder=4))
ax.add_patch(Rectangle((-17, PIV - 28), 34, 100, fc=RED, ec=INK, lw=0.8, zorder=5))
ax.add_patch(Circle((0, PIV), 5, fc="#d1d5db", ec=INK, zorder=6))
# trilho
ax.add_patch(Rectangle((-10, RB), 20, 1500, fc="#cfd4da", ec=INK, lw=0.8, zorder=3))
ax.plot([0, 0], [RB, RT], color="#9aa1ab", lw=0.6, zorder=3)
ax.add_patch(Rectangle((-13, RT - 10), 26, 16, fc=DARK, ec=INK, lw=0.6, zorder=4))
# defletor
ax.add_patch(Polygon([(-124, RB + 70), (-20, RB + 130), (-18, RB + 126), (-122, RB + 66)], fc="#4b5563", ec=INK, lw=0.8, zorder=4))
ax.add_patch(Rectangle((-60, RB + 90), 50, 25, fc="#9ca3af", ec=INK, lw=0.5, zorder=3))
# foguete (de lado, encostado no trilho)
X = -54
def rk(y): return RK + (1200 - y)          # y = distancia a partir da ponta
ys = np.linspace(0, NOSE, 100)
ax.add_patch(Polygon([(X - vk(y), rk(y)) for y in ys] + [(X + vk(y), rk(y)) for y in ys[::-1]], fc=RED, ec=INK, lw=0.8, zorder=5))
ax.add_patch(Rectangle((X - R, RK), 2 * R, 1200 - NOSE, fc=WHITE, ec=INK, lw=0.8, zorder=5))
ax.add_patch(Rectangle((X - R, rk(600)), 2 * R, 20, fc=DARK, ec=INK, lw=0.6, zorder=6))
ax.add_patch(Rectangle((X - R, RK), 2 * R, 150, fc=DARK, ec=INK, lw=0.6, zorder=6))
for s in (-1, 1):
    ax.add_patch(Polygon([(X + s * R * 0.7, RK + 8), (X + s * R * 0.7, RK + 148), (X + s * (R * 0.7 + 50), RK + 73), (X + s * (R * 0.7 + 50), RK + 18)], fc="#3b3f47", ec=INK, lw=0.6, zorder=6))
for z in (28, 550):
    ax.add_patch(Rectangle((X + R, RK + z), 6, 22, fc="#3b3f47", ec=INK, lw=0.5, zorder=6))
ax.plot([X, X], [RK - 5, RK + 1210], color="#6b7280", lw=0.5, ls=(0, (12, 3, 2, 3)), zorder=7)
# cotas
dim_v(ax, 90, RB, RT, "trilho 20×20 V-slot — 1500", fs=10)
dim_v(ax, 150, 0, RT, f"altura total {RT:.0f}", fs=10)
dim_v(ax, -190, 0, RK, f"traseira do foguete a {RK:.0f} do chão", fs=9, left=True)
dim_v(ax, -150, RK, RK + 1200, "foguete 1200", fs=9, left=True)
dim_v(ax, 60, 0, PIV, f"pino {PIV:.0f}", fs=9)
dim_h(ax, -467, 467, -80, "pés no círculo Ø1078 (de frente: 934 entre os pés)", above=False)
label(ax, (0, PIV), (260, PIV + 40), "B02 suporte do trilho\n(pino M8 + trava M6, 0–20°)")
label(ax, (0, HUB + 30), (260, HUB - 60), "B01 cubo do tripé (PETG)")
label(ax, (300, 250), (380, 420), "3 pernas alumínio Ø25,4 × 800")
label(ax, (467, 3), (560, 120), "B03 pé + estaca Ø8")
label(ax, (-70, RB + 100), (-330, RB + 40), "defletor de chama:\nchapa de aço 3 mm\n120×140, a 30°")
label(ax, (0, RT - 2), (250, RT - 60), "B04 tampa do trilho")
label(ax, (X + R + 3, RK + 39), (-330, RK + 280), "guias de trilho\n(integradas no foguete)")
label(ax, (5, RK + 20), (250, RK - 20), "batente: parafuso M5 +\nporca-martelo no canal")

# --- vista de cima
ax2 = fig.add_axes([0.58, 0.50, 0.40, 0.42]); ax2.set_aspect("equal"); ax2.axis("off"); ax2.set_xlim(-640, 640); ax2.set_ylim(-640, 680)
ax2.text(-620, 640, "VISTA DE CIMA", fontsize=13, weight="bold", color=INK)
ax2.add_patch(Circle((0, 0), 539, fc="none", ec="#9ca3af", lw=0.8, ls="--"))
for ang in (90, 210, 330):
    a = math.radians(ang)
    ax2.plot([60 * math.cos(a), 539 * math.cos(a)], [60 * math.sin(a), 539 * math.sin(a)], color="#9ca3af", lw=6, solid_capstyle="round")
    ax2.add_patch(Circle((539 * math.cos(a), 539 * math.sin(a)), 35, fc=DARK, ec=INK))
ax2.add_patch(Circle((0, 0), 70, fc=DARK, ec=INK))
ax2.add_patch(Rectangle((-10, -10), 20, 20, fc="#cfd4da", ec=INK, zorder=5))
ax2.add_patch(Circle((-54, 0), 38, fc=WHITE, ec=INK, zorder=6))
for a in (45, 135, 225, 315):
    r = math.radians(a)
    ax2.plot([-54 + 38 * math.cos(r), -54 + 108 * math.cos(r)], [38 * math.sin(r), 108 * math.sin(r)], color=DARK, lw=3, zorder=6)
ax2.add_patch(Polygon([(-124, -70), (-20, -70), (-20, 70), (-124, 70)], fc="#4b5563", ec=INK, alpha=0.35, zorder=4))
dim_h(ax2, -539, 539, -600, "Ø1078 (círculo dos pés)", above=False)
ax2.annotate("", (-330, 160), (-120, 160), arrowprops=dict(arrowstyle="-|>", color="#b45309", lw=1.5))
ax2.text(-225, 175, "chama desviada", color="#b45309", fontsize=9, ha="center")
ax2.text(0, -410, "aletas a 45° do trilho: passam\nao lado do perfil sem encostar", fontsize=9, ha="center", color="#4b5563")

# --- texto: materiais
ax3 = fig.add_axes([0.58, 0.10, 0.40, 0.37]); ax3.axis("off"); ax3.set_xlim(0, 100); ax3.set_ylim(0, 40)
ax3.text(0, 38, "LISTA DE MATERIAIS DA BASE", fontsize=12, weight="bold", color=INK)
bom = [("B01 cubo do tripé", "1", "impresso PETG, 40% preench., 5 paredes"),
       ("B02 suporte do trilho", "1", "impresso PETG, 40% preench., 5 paredes"),
       ("B03 pé com furo p/ estaca", "3", "impresso PETG"),
       ("B04 tampa do trilho", "1", "impresso PETG"),
       ("Perfil V-slot 20×20", "1", "alumínio, 1500 mm"),
       ("Tubo de alumínio Ø25,4 × 1,5", "3", "800 mm cada (pernas)"),
       ("Parafuso M8 × 60 + porca autotravante", "1", "pino de articulação"),
       ("Parafuso M6 × 60 + porca borboleta", "1", "trava do ângulo"),
       ("Parafuso M5 × 10 + porca-martelo", "3", "2 prendem o trilho, 1 = batente"),
       ("Parafuso M5 × 40 + porca", "3", "travam as pernas no cubo"),
       ("Chapa de aço 3 mm 120×140", "1", "defletor (+ 2 barras chatas M5)"),
       ("Estacas de aço Ø8 × 250", "3", "ancoram os pés no chão")]
for i, (a, q, n) in enumerate(bom):
    y = 34.5 - i * 2.75
    ax3.text(0, y, a, fontsize=9, color=INK); ax3.text(46, y, q, fontsize=9, color=INK, weight="bold"); ax3.text(50, y, n, fontsize=8.5, color="#4b5563")
title_block(fig, [0.58, 0.015, 0.40, 0.07], "BASE DE LANÇAMENTO", "Tripé · trilho 20×20 · inclinação 0–20°", "2 / 3")
fig.savefig(os.path.join(OUT, "desenho_base.png"), facecolor="white")
plt.close(fig)

# ================================================================ FOLHA 3: voo simulado
d = np.genfromtxt(os.path.join(D, "ferramentas", "voo_knsu_sem_vento.csv"), delimiter=",", names=True)
fig, axs = plt.subplots(1, 2, figsize=(16, 6.5), dpi=150, gridspec_kw=dict(width_ratios=[1.6, 1]))
fig.patch.set_facecolor("white")
a = axs[0]
a.plot(d["t"], d["alt"], color="#1d4ed8", lw=2, label="altitude (m)")
a.set_xlabel("tempo (s)"); a.set_ylabel("altitude (m)", color="#1d4ed8"); a.grid(alpha=0.3)
b = a.twinx(); b.plot(d["t"], d["vel"], color="#d97706", lw=1.6, label="velocidade (m/s)"); b.set_ylabel("velocidade (m/s)", color="#d97706")
ia = int(np.nanargmax(d["alt"]))
a.annotate(f"apogeu {d['alt'][ia]:.0f} m em {br(d['t'][ia],1)} s\nparaquedas abre 1 s depois", (d["t"][ia], d["alt"][ia]), (d["t"][ia] + 22, d["alt"][ia] * 0.96),
           arrowprops=dict(arrowstyle="->", color=INK), fontsize=9)
a.set_title("Voo simulado no OpenRocket — KNSU H200, sem vento", loc="left", fontsize=12, weight="bold", color=INK)
c = axs[1]
k = d["t"] <= 1.6
c.plot(d["t"][k], d["thrust"][k], color=RED, lw=2)
c.fill_between(d["t"][k], 0, d["thrust"][k], color=RED, alpha=0.12)
c.set_xlabel("tempo (s)"); c.set_ylabel("empuxo (N)"); c.grid(alpha=0.3)
c.set_title("Curva de empuxo estimada (250 N·s, 1,23 s)", loc="left", fontsize=12, weight="bold", color=INK)
fig.tight_layout()
fig.savefig(os.path.join(OUT, "voo_simulado.png"), facecolor="white")
print("ok:", CG, CP, ST0, ST1, len(sims))
