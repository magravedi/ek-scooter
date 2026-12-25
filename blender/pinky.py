"""Pinky, the star. Films everything, holds on to Raju with one hand. Long plait, flying dupatta.
Run: blender --background --python blender/pinky.py     writes models/pinky.glb
"""
import math
import pathlib
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import numpy as np
import friendkit as F
import surfkit as K
from surfkit import C, TAU, ball, box2, capsule, carve, disc, ellipsoid, fill, join, key, line, mix, step, tube, unit, vec, wobble

VIOLET, VIOLET_DARK, VIOLET_LIGHT, GOLD, GOLD_DARK = '#7b35c0', '#4d1a80', '#a766e0', '#ffc531', '#c47a10'
YELLOW, YELLOW_DARK, PINK, PINK_DARK, CREAM, WHITE = '#ffcf33', '#d99010', '#f0337f', '#b3125a', '#fff3d6', '#ffffff'

S = F.Friend('pinky', shoulder=(.186, .15, -.02), upper=.3, fore=.36, waist=(0, -.2, .02), neck=(0, .3, -.02), head=(0, .5, -.02), hk=.9,
             skin='#c98a55', warm='#d9705a', dark='#96592f', lip='#d8285a', hair='#1c1016', lid='#b9764a')
R = S.R
T = F.Torso([(-.37, .165, .14, .03), (-.28, .185, .15, .025), (-.17, .155, .125, .012), (-.08, .143, .114, .004), (.02, .16, .128, -.01), (.09, .172, .128, -.018), (.15, .178, .115, -.022), (.2, .155, .095, -.022), (.235, .1, .074, -.022), (.27, .066, .064, -.022)], n=2.35)


# ================= Kurta: violet cotton, gold block print, zari borders =================
def flower(x, y, r):
    """Small printed flower: petals, heart and two leaves, centred on (0, 0)."""
    a, d = np.arctan2(y, x), np.hypot(x, y)
    return step(.001, -.001, d - r * (.72 + .28 * np.cos(a * 6))), step(.0012, -.0008, d - r * .34), step(.001, -.001, leaves(x, y, r))


def leaves(x, y, r):
    return np.minimum(*(np.hypot((x - s * r * .95) * .75 + s * (y + r * 1.25) * .5, (y + r * 1.25) * 1.25 - s * (x - s * r * .95) * .5) - r * .42 for s in (-1, 1)))


def cotton(x, y, base=VIOLET):
    """The print, repeated in a brick pattern. x and y in metres of cloth."""
    c = fill(base, x) * (1 + .035 * K.grain(np.shape(x)) + .05 * wobble(x, y, 2, 25))[..., None]
    gx, gy = .078, .066
    row = np.floor(y / gy)
    px, py = (x / gx + .5 * (row % 2)) % 1 * gx - gx / 2, (y / gy) % 1 * gy - gy / 2
    a, b, l = flower(px, py - .004, .0155)
    c = mix(c, C(VIOLET_DARK), step(.004, -.002, np.hypot(px - .002, py - .002) - .017) * .5)
    c = mix(mix(mix(c, C('#ff9a3c'), l * .95), C(GOLD), a), C(PINK), b)
    qx, qy = (x / gx + .5 * (row % 2) + .5) % 1 * gx - gx / 2, py
    return mix(c, C(VIOLET_LIGHT), disc(qx, qy, .0042))


def zari(x, y, w):
    """Gold border, y from 0 to w."""
    c = fill(GOLD, x)
    c = mix(c, C(PINK), step(.001, -.001, np.abs((x / .024) % 1 - .5) * .024 + np.abs(y - w / 2) - .0095))
    c = mix(c, C(CREAM), step(.001, -.001, np.abs((x / .024) % 1 - .5) * .024 + np.abs(y - w / 2) - .004))
    return mix(c, C(GOLD_DARK), line(y - .004, .0016) + line(w - y - .004, .0016))


SY = ([0, .3, .6, .82, 1], [-.21, -.06, .1, .2, .262])


def kurta(u, v):
    a, y = TAU * u, key(v, *SY)
    w = a - math.pi
    off = .012 + .01 * np.exp(-((y + .15) / .05) ** 2) + .008 * step(-.12, -.2, y) - .006 * np.exp(-(w / .2) ** 2) * step(-.15, 0, y) * step(.18, .1, y)
    return T(a, y, off * key(v, [0, .05, .9, 1], [1, 1, 1, .5]))


NECK = lambda f: .172 + 5.5 * f * f


def kurta_col(u, v, p, s, h):
    a, y = TAU * u, p[..., 1]
    b, f, back = T.back(a), T.front(a), np.abs(a - math.pi) < math.pi / 2
    c = cotton(b, y)
    side = np.abs(np.abs(b) - T.L[-1] / 4)
    c = mix(c, C(VIOLET_DARK), .7 * line(side, .0022))
    for q in (-.062, .062):  # princess seams on the back
        c = mix(c, C(VIOLET_DARK), back * .7 * line(b - q - .16 * (y - .02) ** 2 * np.sign(q) * 4, .002))
    e = y - NECK(f)
    c = mix(c, zari(f, e + .026, .026), ~back * (e < 0) * (e > -.026) * 1.0)
    pl = box2(f, y - .1, .021, .062, .006)
    c = mix(c, zari(y, f + .021, .042), ~back * (e < -.026) * step(.001, -.001, pl))
    c = mix(c, C(VIOLET_DARK), ~back * (e < -.026) * step(.0016, .0008, np.abs(f)) * (y > .045))
    for q in (.066, .092, .118):
        c = mix(mix(c, C(CREAM), ~back * disc(f, y - q, .0066)), C(PINK_DARK), ~back * disc(f, y - q, .0022))
    skin = ~back * step(-.0008, .0008, e)
    e2 = y - .205 - 2.5 * b * b
    c = mix(c, zari(b, e2 + .02, .02), back * (e2 < 0) * (e2 > -.02) * 1.0)
    skin = np.maximum(skin, back * step(-.0008, .0008, e2))
    return mix(c, C(S.skin), skin)


def kurta_bump(u, v, p, s, h):
    a, y = TAU * u, p[..., 1]
    b = T.back(a)
    B, f = np.abs(b), np.abs(T.front(a))
    z = .0006 * wobble(b, y, 6, 50) - .0025 * line(B - T.L[-1] / 4, .004)
    z = z + F.folds(B, y, [[(.22, .1), (.16, .05), (.09, .035)], [(.23, .05), (.17, -.01), (.09, -.03)], [(.23, -.06), (.16, -.1), (.07, -.11)], [(.22, -.12), (.15, -.145), (.05, -.15)], [(.2, -.17), (.12, -.18), (.02, -.178)]], .011, .0065)
    z = z + F.folds(f, y, [[(.17, .1), (.12, .05), (.07, .03)], [(.19, .02), (.13, -.04), (.05, -.06)], [(.2, -.08), (.12, -.115), (.03, -.12)], [(.2, -.15), (.12, -.165), (.03, -.16)]], .011, .006)
    front = np.abs(a - math.pi) > math.pi / 2
    e = y - np.where(front, NECK(f), .205 + 2.5 * b * b)
    return z + .0035 * step(.001, -.001, e) + .0012 * step(-.026, -.024, e) * (e < 0)


R.add('chest', kurta, kurta_col, 18, [0, .14, .28, .42, .55, .68, .8, .9, 1], bump=kurta_bump, sharp=1.9)

# Path and thickness of the legs
LEG = [(.075, -.29, .03), (.15, -.268, -.12), (.25, -.255, -.29), (.312, -.29, -.385), (.328, -.41, -.405), (.33, -.55, -.392), (.332, -.655, -.385), (.332, -.668, -.385), (.332, -.65, -.385)]
LAT = [0, .19, .4, .54, .68, .84, .965, .985, 1]
LEG_R = [.092, .096, .092, .083, .07, .054, .044, .042, .03]
leg = tube(LEG, LEG_R, at=LAT)


# The lower half lies over her thighs, slit at the sides
HEM = [(0, (0, -.215, -.30)), (.38, (.1, -.17, -.31)), (.72, (.2, -.14, -.30)), (1.05, (.31, -.17, -.265)), (1.35, (.352, -.25, -.19)), (1.62, (.325, -.32, -.09)), (2.0, (.262, -.368, .06)), (2.55, (.16, -.378, .178)), (math.pi, (0, -.38, .205))]


def skirt(u, v):
    a = TAU * u
    f = np.where(a > math.pi, TAU - a, a)
    top = T(f, np.full(np.shape(f), -.185), .021)
    end = key(f, [q[0] for q in HEM], [q[1] for q in HEM])
    k = np.clip(v / .94, 0, 1)
    mid = (top + end) / 2 + vec(.05 * np.sin(f), .05 * np.cos(f / 2) ** 2 - .02, .015 - .05 * np.cos(f))
    p = top * ((1 - k) ** 2)[..., None] + mid * (2 * k * (1 - k))[..., None] + end * (k ** 2)[..., None]
    for _ in range(3):  # keep the cloth outside the thighs
        for i in range(3):
            A, B, ra, rb = np.array(LEG[i]), np.array(LEG[i + 1]), LEG_R[i], LEG_R[i + 1]
            t = np.clip(((p - A) @ (B - A)) / ((B - A) @ (B - A)), 0, 1)
            d = p - A - t[..., None] * (B - A)
            n = np.linalg.norm(d, axis=-1)
            gap = np.clip(ra + (rb - ra) * t + .016 - n, 0, None) * step(0, .12, k)
            p = p + (d / np.maximum(n, 1e-6)[..., None]) * gap[..., None]
        p[..., 0] = np.maximum(p[..., 0], 0) * step(0, .05, np.sin(f))
    p = p - vec(.012 * np.sin(f), .008, 0 * f) * np.clip((v - .94) / .06, 0, 1)[..., None]  # turned hem
    return p * vec(np.where(a > math.pi, -1, 1), 1, 1)


def skirt_col(u, v, p, s, h):
    x = s
    d = (.94 - v) * .36
    c = cotton(x, h)
    c = mix(c, zari(x, d, .036), (d < .036) * 1.0)
    a = np.minimum(u, 1 - u) * TAU
    c = mix(c, C(VIOLET_DARK), .8 * line(a - 1.62, .012) * step(.25, .4, v))
    return mix(c, C(VIOLET_DARK), step(.935, .945, v))


R.add('body', skirt, skirt_col, [0, .05, .1, .145, .185, .225, .28, .36, .43, .5, .57, .64, .72, .775, .815, .855, .9, .95, 1], [0, .16, .34, .54, .75, .94, 1], sharp=1.3, about=None,
      bump=lambda u, v, p, s, h: .0007 * wobble(s, h, 7, 45) + F.folds(np.abs(s), h, [[(.05, .06), (.1, .14), (.13, .25)], [(.14, .03), (.2, .1), (.24, .2)], [(.0, .1), (.02, .18), (.01, .28)], [(.28, .05), (.32, .13), (.33, .24)], [(.38, .04), (.4, .12), (.45, .22)]], .012, .007))

# ================= Churidar, anklets and juttis =================
def leg_col(u, v, p, s, h):
    c = fill(YELLOW, u) * (1 + .04 * wobble(s, h, 3, 40) + .03 * K.grain(np.shape(u)))[..., None]
    c = mix(c, C(YELLOW_DARK), .7 * line(np.abs(u - .5) * .5, .003))
    low = step(.74, .84, v) * step(.975, .965, v)
    c = mix(c, C(YELLOW_DARK), .45 * low * step(.2, .9, np.sin(v * 300 + 2.2 * np.sin(TAU * u + 1) + np.sin(TAU * u * 2))))
    return mix(c, C(PINK), step(.955, .96, v) * step(.985, .98, v))


R.add('body', leg, leg_col, 10, [0, .2, .36, .46, .54, .63, .76, .88, .965, 1], twin='body', sharp=.9,
      bump=lambda u, v, p, s, h: .0007 * wobble(s, h, 9, 50) + .0042 * step(.72, .84, v) * step(.97, .955, v) * np.sin(v * 300 + 2.2 * np.sin(TAU * u + 1) + np.sin(TAU * u * 2))
      + F.folds(s, h, [[(-.18, .24), (-.08, .27), (.02, .26)], [(-.2, .3), (-.1, .33), (.0, .32)], [(.03, .28), (.1, .31), (.18, .3)], [(-.12, .37), (-.03, .4), (.06, .385)], [(.06, .12), (.13, .16), (.2, .14)]], .012, .007))
AN = np.array([.332, -.664, -.385])
R.add('body', tube([AN + [0, y, 0] for y in (.009, .006, -.006, -.009)], [.04, .05, .05, .04], at=[0, .25, .75, 1]), lambda u, v, p, s, h: mix(fill('#aeb7c0', u), C('#f4f8fa'), step(-.2, .7, np.sin(s * 420))), 10, [0, .3, .7, 1], gloss=True, twin='body', sharp=.9,
      bump=lambda u, v, p, s, h: .0025 * np.sin(s * 420))


def jutti(u, v):
    """Embroidered shoe with a curled toe."""
    z = -.335 - .235 * np.clip(v / .9, 0, 1) + .028 * step(.9, 1, v)
    c, q = np.cos(TAU * u), np.sin(TAU * u)
    c, q = np.sign(c) * np.abs(c) ** .8, np.sign(q) * np.abs(q) ** .8
    w = key(v, [0, .05, .25, .5, .72, .86, .93, 1], [0, .036, .044, .05, .043, .022, .012, 0])
    top = key(v, [0, .05, .25, .5, .72, .86, .93, 1], [-.735, -.69, -.672, -.695, -.722, -.728, -.7, -.672])
    bot = key(v, [0, .05, .7, .86, .93, 1], [-.742, -.762, -.762, -.752, -.724, -.678])
    return vec(.334 + w * c + .02 * v, (top + bot) / 2 + (top - bot) / 2 * q, z)


def jutti_col(u, v, p, s, h):
    x, y = p[..., 0] - .334 - .02 * v, p[..., 1]
    c = fill(PINK, u)
    open_ = np.hypot(x / .034, (v - .27) / .2) - 1
    c = mix(c, C(GOLD), step(.32, .28, np.abs(open_ - .12) * 1.6) * (y > -.73))
    c = mix(c, C(S.skin), step(.0, -.03, open_) * (y > -.72))
    r = np.hypot(x / .018, (v - .66) / .075)
    c = mix(c, C(GOLD), step(.12, .06, np.abs(r - .82)) + step(.34, .28, r))
    c = mix(c, C(CREAM), step(-.1, .3, np.sin(v * 90)) * line(np.abs(x) - .037, .0035) * (v > .45))
    c = mix(c, C(GOLD), step(.84, .87, v))
    return mix(c, C('#7a4320'), step(-.75, -.753, y) * (v < .86))


R.add('body', jutti, jutti_col, 8, [0, .06, .22, .4, .58, .74, .86, .93, 1], twin='body', sharp=1.2, bump=lambda u, v, p, s, h: -.004 * step(.0, -.05, np.hypot((p[..., 0] - .334 - .02 * v) / .034, (v - .27) / .2) - 1) * (p[..., 1] > -.72))

# ================= Arms: fitted sleeves, glass bangles, painted nails and the phone =================
P = S.P
SLEEVE = tube(np.array([(-.02, .072, 0), (-.017, .068, 0), (-.006, .046, 0), (.0, .0, 0), (.003, -.09, .002), (.004, -.18, .004), (.004, -.24, .004), (.004, -.246, .004), (.003, -.21, .004)]) + P, [0, .03, .062, .074, .067, .061, .066, .062, .04], at=[0, .025, .12, .29, .57, .82, .965, .98, 1])


def sleeve_col(u, v, p, s, h):
    c = mix(fill(VIOLET, u), cotton(s, h), step(.1, .14, v))
    d = (.97 - v) * .35
    c = mix(c, zari(s, d, .034), (d < .034) * 1.0)
    c = mix(c, C(VIOLET_DARK), .7 * line(np.abs(u - .5) * .42, .002) * (d > .034))
    return mix(c, C(VIOLET_DARK), step(.97, .98, v))


R.add('arm_r', SLEEVE, sleeve_col, 11, [0, .05, .14, .29, .45, .62, .8, .965, 1], twin='arm_l', sharp=1.5,
      bump=lambda u, v, p, s, h: .0006 * wobble(s, h, 21, 50) + F.folds(s, h, [[(-.17, .1), (-.09, .13), (.0, .115)], [(-.14, .18), (-.05, .205), (.04, .19)], [(.04, .12), (.11, .15), (.18, .135)], [(-.03, .25), (.05, .27), (.13, .26)], [(-.04, .05), (.0, .09), (.01, .14)]], .011, .0065))
S.bare_arm(elbow=.047, belly=.047, wrist=.032, k=.84, cols=9, above=.1)
for side in 'lr':
    S.hands(k=.84, fat=.88, nail='#e01f5e', cols=(9, 5, 5), sharp=.75, only=side, flat=side == 'r')
W = S.wrist(.012, .84)
band = ('#d3202e', '#ffd25a', '#2f9e4a', '#ffd25a', '#d3202e')
R.add('fore_r', tube([W + [0, y, 0] for y in (.062, .058, .046, .030, .014, -.002, -.008, -.012)], [.034, .0425, .044, .0425, .044, .0425, .042, .034]), lambda u, v, p, s, h: bangles(u, p[..., 1] - W[1]), 11, [0, .1, .3, .5, .7, .9, 1], gloss=True, twin='fore_l', sharp=1.3,
      bump=lambda u, v, p, s, h: .0035 * np.abs(np.sin((p[..., 1] - W[1] + .01) / .0145 * math.pi)))


def bangles(u, y):
    i = np.clip(np.floor((y + .01) / .0145), 0, 4).astype(int)
    c = np.stack([C(x) for x in band])[i]
    c = mix(c, C(WHITE), .8 * step(.75, .95, np.sin(TAU * u * 3 + i * 1.7)))
    c = mix(c, C(GOLD), .8 * step(.8, .9, np.sin(TAU * u * 14)) * (i % 2 == 0))
    return mix(c, C('#4a0f1c'), .85 * line(((y + .01) / .0145 + .5) % 1 - .5, .12))


HC = S.HC
PH = HC + np.array([.002, -.078, .029])  # the phone lies on her fingers, screen towards her


def phone(u, v):
    a = TAU * u
    x, z = np.sign(np.cos(a)) * np.abs(np.cos(a)) ** .28 * .044, np.sign(np.sin(a)) * np.abs(np.sin(a)) ** .28 * .086
    k = np.interp(v, [0, .3, .36, .64, .7, 1], [0, .95, 1, 1, .95, 0])
    y = np.interp(v, [0, .3, .36, .64, .7, 1], [.0085, .0085, .005, -.005, -.0085, -.0085])
    return PH + vec(x * k, z * k, y)


def phone_col(u, v, p, s, h):
    x, z, scr = p[..., 0] - PH[0], p[..., 1] - PH[1], p[..., 2] > PH[2] + .008
    c = fill(PINK, u)
    # Back: three lenses and a heart
    for lx, lz, r in ((-.024, -.062, .011), (-.024, -.036, .011), (-.002, -.05, .008)):
        c = mix(mix(c, C('#22202b'), disc(x - lx, z - lz, r)), C('#7fb4ff'), disc(x - lx - .002, z - lz - .002, r * .4))
    hx, hz = np.abs(x) / .02, -(z - .012) / .02
    c = mix(c, C(CREAM), step(.06, -.02, (hx ** 2 + (hz - .75 * np.sqrt(np.clip(hx, 0, 2))) ** 2) - 1))
    # Screen: a selfie of all four
    e = np.maximum(np.abs(x) - .037, np.abs(z) - .076)
    d = mix(fill('#7fd4f2', u), C('#f2b56a'), step(.0, .02, z - .01))
    for hx0, hz0, r, col, hat in ((-.018, -.004, .013, '#b9743f', '#ff8418'), (.012, .006, .016, S.skin, S.hair), (-.006, .034, .012, '#b06c3d', '#c9d2d8'), (.022, -.028, .013, '#c07c48', '#2a1a1c')):
        d = mix(d, C(hat), disc(x - hx0, z - hz0 + .004, r * 1.15))
        d = mix(d, C(col), disc(x - hx0, z - hz0 - .003, r * .92))
        d = mix(d, C(WHITE), disc(np.abs(x - hx0) - r * .36, z - hz0 - .001, r * .24))
    d = mix(d, C('#ff2a4a'), disc(x, z - .066, .006))
    c = mix(c, mix(fill('#17141d', u), d, step(.0008, -.0008, e)), scr * 1.0)
    return c


R.add('fore_r', phone, phone_col, [0, .06, .125, .19, .31, .375, .44, .5, .56, .625, .69, .81, .875, .94, 1], [0, .3, .36, .64, .7, 1], gloss=True, sharp=2.4)


# ================= Head =================
def skull(p):
    q = p.copy()
    q[..., 0] = np.abs(q[..., 0])
    d = join(ellipsoid(q, (0, .015, 0), (.202, .216, .192)), ellipsoid(q, (0, -.108, -.055), (.106, .106, .118)), .075)
    d = join(d, ellipsoid(q, (.098, -.062, -.132), (.058, .046, .046)), .045)
    d = join(d, ellipsoid(q, (0, -.194, -.134), (.027, .025, .03)), .035)
    d = carve(d, ellipsoid(q, (.08, .036, -.22), (.062, .054, .032)), .025)
    d = join(d, capsule(q, (0, .05, -.186), (0, -.015, -.202), .011), .025)
    d = join(d, ellipsoid(q, (0, -.034, -.212), (.022, .02, .029)), .014)
    return join(d, ellipsoid(q, (.018, -.039, -.196), (.013, .011, .018)), .009)


def makeup(c, q):
    front = q[..., 2] < -.05
    c = mix(c, C('#e0305a'), front * step(.0135, .0115, np.hypot(q[..., 0], q[..., 1] - .112)))  # bindi
    return mix(c, C(GOLD), front * step(.0052, .004, np.hypot(q[..., 0] - .028, q[..., 1] + .036)))  # nose pin


S.skull(skull, S.skin_col(makeup, nostril=.012, rosy=.5, blush='#e0587a', cheek=(.11, -.056), brow_line=.25), cols=15, rows=12)
S.ear(x=.2, y=-.025, z=.012, r=(.02, .046, .034), turn=.45, sharp=.7)
# Jhumkas
fn, at = F.lathe([(0, .03), (.006, .026), (.007, .008), (.02, -.002), (.026, -.022), (.021, -.026), (0, -.02)], (.216, -.098, -.004))
S.add('head', fn, lambda u, v, q, a, b: mix(mix(fill('#f0ab1f', u), C('#8a5208'), .7 * (np.sin(TAU * u * 8) > .5) * (v > .5)), C(PINK), step(.012, .006, np.abs(v - .9) - .0)), 8, list(at), gloss=True, twin='head', sharp=1.0)

# Hair: centre parting, a film-heroine puff on top, combed back
part = lambda a: np.exp(-(np.sin(a) / .1) ** 2) * (np.cos(a) > 0)
edge = lambda a: np.radians(key(np.abs((a + math.pi) % TAU - math.pi), [0, .3, .75, 1.15, 1.5, 1.9, 2.4, math.pi], [58, 56, 46, 22, 5, -26, -40, -42]))


def hair(p):
    q = p.copy()
    q[..., 0] = np.abs(q[..., 0])
    d = join(ellipsoid(q, (0, .02, .008), (.222, .238, .21)), ellipsoid(q, (0, .17, .075), (.13, .1, .13)), .06)
    d = join(d, ellipsoid(q, (0, -.05, .12), (.13, .13, .1)), .05)
    return carve(d, capsule(q, (0, .285, -.16), (0, .272, -.0), .02), .03)


comb = lambda u, v, q: np.arctan2(q[..., 1] - .02 + .5 * (q[..., 2] - .2), np.abs(q[..., 0]) + .02)


def hair_col(u, v, q, a, b):
    k = comb(u, v, q)
    w = .5 + .5 * np.sin(k * 46 + 2 * np.sin(k * 9))
    c = fill(S.hair, u) * (1 + .4 * (w - .5))[..., None]
    c = mix(c, C('#8a5a56'), (.2 + .6 * w) * (line(q[..., 2] + .07 + .03 * np.sin(k * 7), .035) + .7 * line(q[..., 2] - .1, .04)) * .85)
    return mix(c, C(S.skin), .85 * step(.0055, .0035, np.abs(q[..., 0])) * step(-.02, -.05, q[..., 2]) * step(.15, .17, q[..., 1]))


S.cap(hair, edge, hair_col, cols=24, rows=(0, .06, .18, .33, .5, .67, .84, 1), sharp=1.0, bump=lambda u, v, q, a, b: .0013 * np.sin(comb(u, v, q) * 46 + 2 * np.sin(comb(u, v, q) * 9)))
for sg in (-1, 1):  # a loose lock beside each cheek
    pts = [(sg * .176, .13, -.085), (sg * .2, .05, -.09), (sg * .205, -.03, -.085), (sg * .186, -.095, -.1), (sg * .194, -.13, -.115)]
    S.add('head', tube(pts, [.012, .017, .014, .009, 0], flat=.6), S.hairs(), 4, 5, sharp=.7)

# Pink sunglasses pushed up on her hair
for sg in (-1, 1):
    c0 = np.array([sg * .077, .214, -.136])

    def lens(u, v, c0=c0, sg=sg):
        a = TAU * u
        r = 1 + .12 * np.sin(a) * np.cos(a) * 2 * sg
        k = np.interp(v, [0, .3, .5, .72, 1], [0, .8, 1, .93, .7])
        d = np.interp(v, [0, .3, .5, .72, 1], [-.012, -.012, -.007, .004, .008])
        x, y = np.cos(a) * .062 * k * r, np.sin(a) * .05 * k * r
        n, up = np.array([0, .62, -.78]), np.array([0, .78, .62])
        return c0 + vec(x, 0, 0) + up * y[..., None] - n * d[..., None] + vec(0, 0, .35 * np.abs(x) * (np.sign(x) == sg))
    S.add('head', lens, lambda u, v, q, a, b: mix(mix(mix(fill('#3a1a4a', u), C('#c65ad0'), step(-.6, 1, np.sin(TAU * u + 2.4)) * step(0, .35, v)), C(WHITE), .7 * line(np.sin(TAU * u - 2.2) - 1, .02) * line(v - .2, .05)), C(PINK), step(.3, .34, v)), 10, [0, .3, .5, .72, 1], gloss=True, sharp=1.1, flip=None, about=(c0[0], .15, -.1))
S.add('head', tube([(-.022, .222, -.156), (0, .232, -.16), (.022, .222, -.156)], [.009, .0075, .009]), PINK, 5, 2, gloss=True, sharp=.5)

# Plait: starts under a jasmine gajra, three swinging pieces and a tassel
TOP = S.H + S.hk * np.array([0, -.075, .215])


def gajra(u, v):
    a, t = TAU * u, TAU * v
    r = .02
    d = vec(np.cos(a) * (.05 + r * np.cos(t)), r * np.sin(t), np.sin(a) * (.044 + r * np.cos(t)))
    return TOP + vec(d[..., 0], d[..., 1] * .92 - d[..., 2] * .3 + .004, d[..., 2] * .92 + d[..., 1] * .3 - .004)


R.add('head', gajra, lambda u, v, p, s, h: mix(mix(fill('#fffdf2', u), C('#cdd6a8'), step(-.2, -.8, np.sin(TAU * u * 11) * np.sin(TAU * v * 4 + (np.floor(u * 11) % 2) * 1.5))), C('#ff8a1c'), step(.9, .97, np.sin(TAU * u * 3.0 + 1)) * step(.3, .8, np.sin(TAU * v * 2))), 13, 6, sharp=1.2, flip=False,
      bump=lambda u, v, p, s, h: .005 * np.sin(TAU * u * 11) * np.sin(TAU * v * 4 + (np.floor(u * 11) % 2) * 1.5))
L = .15


def braid(i, r0, r1, tip=False):
    """One piece of the plait, hanging from its own pivot. The strands cross in V shapes."""
    piv = TOP - [0, L * i, 0]
    n = 4

    def fn(u, v):
        y = v * L * (1.0 if tip else 1.06)
        r = r0 + (r1 - r0) * v
        k = np.abs(np.sin((v * n) * math.pi))
        a = TAU * u
        rr = r * (.84 + .2 * k) * (np.clip(v / .04, .35, 1) if i else 1)
        return piv + vec(rr * np.cos(a) * 1.15, -y, rr * np.sin(a) * .9)

    def ph(u, v):
        x = np.cos(TAU * u)
        return ((v * n) + .62 * np.abs(x)) % 1, x

    def col(u, v, p, s, h):
        q, x = ph(u, v)
        w = .5 + .5 * np.sin((q * 5 + x * 2) * TAU)
        c = fill(S.hair, u) * (1 + .6 * (w - .5))[..., None]
        c = mix(c, C('#80524e'), .75 * (.3 + .7 * w) * line(q - .5, .16))
        c = mix(c, C('#0c0609'), .9 * np.clip(line(q, .07) + line(q - 1, .07) + line(x, .07), 0, 1))
        rib = np.abs(((v * n * .5 + .5 * x) % 1) - .5)
        return mix(c, C(PINK), step(.06, .045, rib))

    def bump(u, v, p, s, h):
        q, x = ph(u, v)
        return .008 * np.sin(np.pi * q) ** .6 - .004 * line(x, .1)
    R.part('plait_%d' % (i + 1), piv, 'head' if not i else 'plait_%d' % i)
    R.add('plait_%d' % (i + 1), fn, col, 8, [0, .08, .125, .25, .375, .5, .625, .75, .875, 1], bump=bump, sharp=1.5)


braid(0, .046, .043)
braid(1, .043, .036)
braid(2, .036, .026, True)
END = TOP - [0, L * 3, 0]
R.add('plait_3', tube([END + [0, .012, 0], END + [0, .006, 0], END - [0, .01, 0], END - [0, .016, 0]], [.02, .036, .036, .02], at=[0, .25, .75, 1]), lambda u, v, p, s, h: mix(fill(GOLD, u), C(PINK), np.sin(TAU * u * 6) > .3), 9, [0, .3, .7, 1], gloss=True, sharp=.8)
R.add('plait_3', tube([END - [0, .008, 0], END - [0, .05, 0], END - [0, .105, 0], END - [0, .108, 0]], [.02, .035, .044, 0], at=[0, .4, .97, 1]), lambda u, v, p, s, h: mix(fill(PINK, u), C(PINK_DARK), step(0, .7, np.sin(TAU * u * 16))), 9, [0, .2, .6, .97, 1], sharp=1.1,
      bump=lambda u, v, p, s, h: .004 * np.sin(TAU * u * 16))

# ================= Faces =================
SH = '#8a4a86'
for sg in (-1, 1):
    S.eye('calm', sg, .07, (.05, .02), .6, lid=.5 if sg > 0 else .42, tilt=.16, low=.2, shadow=SH, lashes=3)
S.brows('calm', (.112, .136, .112), (.124, .156, .128), .0125, x=(.03, .066, .108, .152))
RED = '#e01f4e'
S.mouth('calm', -.062, .072, lambda u: -.14 - .022 * np.sin(np.pi * u) + .022 * u, lambda u: .003 + .056 * np.sin(np.pi * u) ** .75, F.mouth_col(1, .02, rim=.26, lipstick=RED), 12)

for sg in (-1, 1):
    S.eye('worried', sg, .082, (.05, .1), .36, tilt=.1, shadow=SH, lashes=3)
S.brows('worried', (.17, .152, .112), (.17, .152, .112), .0135, x=(.03, .066, .108, .152))
S.mouth('worried', -.06, .06, lambda u: -.15 + .011 * np.cos(u * TAU * 2), lambda u: .006 + .056 * np.sin(np.pi * u) ** .5, F.mouth_col(2, .02, .1, rim=.24, lipstick=RED), 13)
S.sweat(((-.158, -.03, 1.25), (.16, .0, 1.05)))

for sg in (-1, 1):
    S.eye('scream', sg, .092, (0, 0), .22, tilt=.1, shadow=SH, lashes=3)
S.brows('scream', (.158, .172, .14), (.158, .172, .14), .0135, x=(.03, .066, .108, .152))
S.shout(-.15, (.088, .098, .048), lips=RED)

for sg in (-1, 1):
    S.eye('dazed', sg, .08, (0, 0), .5, lid=.14 if sg > 0 else .6, tilt=-.12, spiral=True, shadow=SH, lashes=3)
S.brows('dazed', (.134, .152, .138), (.16, .142, .104), .0125, x=(.03, .066, .108, .152))
S.mouth('dazed', -.056, .066, lambda u: -.145 + .01 * np.sin(u * TAU * 1.5), lambda u: .006 + .042 * np.sin(np.pi * u) ** .6, F.mouth_col(1, .02, rim=.26, lipstick=RED))
S.tongue('dazed', .03, -.15, .8)


# ================= Dupatta: yellow, over both shoulders, one end flying =================
def silk(x, y, w):
    """x across from -1 to 1, y along in metres, w the half width."""
    c = fill(YELLOW, x) * (1 + .04 * wobble(x * w, y, 3, 30))[..., None]
    px, py = ((x * w) / .044) % 1 * .044 - .022, (y / .044) % 1 * .044 - .022
    c = mix(mix(c, C(PINK), disc(px, py, .0062)), C(CREAM), disc(px, py, .0026))
    e = (1 - np.abs(x)) * w
    c = mix(c, C(PINK), step(.021, .019, e))
    return mix(c, C(GOLD), .95 * step(.0032, .002, np.abs(e - .0245)) + .9 * step(.0025, .0015, np.abs(e - .01)))


def drape(u, v):
    a = TAU * v
    c = vec(.108 * np.sin(a), .262 - .085 * np.cos(a) * (np.cos(a) > 0) - .02 * np.cos(a) * (np.cos(a) <= 0), -.028 - (.092 + .034 * (np.cos(a) > 0) * np.cos(a)) * np.cos(a))
    out = unit(vec(np.sin(a), 0, -np.cos(a)))
    r = .034 + .006 * np.sin(a * 3 + 1)
    return c + out * (r * np.cos(TAU * u))[..., None] + vec(0, 1, 0) * (r * 1.15 * np.sin(TAU * u))[..., None]


R.add('chest', drape, lambda u, v, p, s, h: silk(np.sin(TAU * u) * 1.0, h, .1), 7, 15, sharp=1.1, bump=lambda u, v, p, s, h: .006 * np.sin(TAU * u * 3 + 4 * np.sin(TAU * v * 2)) + .002 * np.sin(TAU * u * 7 + 9 * v))
KN = np.array([.118, .262, .07])
MID, FAR = KN + [.17, -.03, .12], KN + [.32, -.05, .25]
R.part('scarf_1', KN, 'chest')
R.part('scarf_2', MID, 'scarf_1')
R.part('scarf_3', FAR, 'scarf_2')
AX = (-.3, 1, .2)
soft = lambda u, v, p, s, h: .003 * np.sin((np.where(u < .5, u, 1 - u)) * 34 + h * 25) + .0006 * wobble(s, h, 8, 60)
LU = F.CLOTH_U
col = lambda w, y0: (lambda u, v, p, s, h: silk(F.cloth_x(u), h + y0, w))
R.add('scarf_1', F.cloth([KN + [-.02, 0, -.02], KN + [.04, .002, .02], KN + [.1, -.008, .07], MID + [.01, 0, .01]], [.03, .06, .092, .108], 2, 0, AX), col(.108, 0), LU, 4, bump=soft)
R.add('scarf_2', F.cloth([MID, MID + [.052, -.018, .038], MID + [.1, -.012, .085], FAR + [.01, 0, .01]], [.108, .114, .118, .12], 2, 2, AX), col(.12, .22), LU, 4, bump=soft)
E2 = [FAR, FAR + [.045, -.016, .045], FAR + [.1, .0, .09], FAR + [.145, .034, .135], FAR + [.2, .04, .18]]


def tail(u, v, p, s, h):
    c = silk(F.cloth_x(u), h + .43, .124)
    return mix(mix(c, C(PINK), step(.88, .89, v)), C(GOLD), step(.012, .006, np.abs(v - .885)) + step(.955, .96, v))


R.add('scarf_3', F.cloth(E2, [.12, .122, .124, .125, .126], 4, 4, AX), tail, LU, 5, bump=soft)
ax = unit(np.array(AX, float))
for k in range(6):  # tassels
    q = E2[-1] + ax * .118 * (k / 5 * 2 - 1)
    R.add('scarf_3', tube([q + [-.01, 0, -.01], q + [.012, .002, .014], q + [.03, .008 * math.sin(k * 2), .04]], [.008, .0105, 0]), lambda u, v, p, s, h: mix(fill(PINK, u), C(GOLD), step(.35, .3, v)), 4, 2, sharp=.4)
R.add('chest', tube([(0, .19, -.02), (0, .28, -.022), (0, .36, -.022)], [.064, .058, .058]), S.skin, 9, 2, sharp=.4)

if __name__ == '__main__':
    F.finish(S, __file__)
