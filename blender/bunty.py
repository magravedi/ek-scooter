"""Bunty, the biggest. Sits at the back, hugs the load and reads like the back of a truck: HORN OK PLEASE.
Run: blender --background --python blender/bunty.py     writes models/bunty.glb
He is the friend closest to the camera, so his back is the most detailed part. `walk` parts are legs for pushing the scooter.
"""
import math
import pathlib
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import numpy as np
import friendkit as F
import surfkit as K
from surfkit import C, TAU, ball, box2, capsule, carve, disc, ellipsoid, fill, join, key, line, mix, step, stitch, tube, unit, vec, wobble

GREEN, GREEN_DARK, GREEN_LIGHT, CREAM, INK = '#2fa150', '#17683a', '#7fd08a', '#fff3d6', '#2b1230'
BROWN, BROWN_DARK, BROWN_LIGHT, TAN = '#7a4a30', '#4d2c1c', '#a06a48', '#e0a45c'
YELLOW, RED, GOLD, VEST = '#ffcf26', '#d8232f', '#ffc02a', '#fff8e6'

S = F.Friend('bunty', shoulder=(.282, .182, .0), upper=.32, fore=.39, waist=(0, -.24, .02), neck=(0, .36, .0), head=(0, .575, -.005), hk=1.06,
             skin='#c07c48', warm='#d0684a', dark='#8d512c', lip='#a84a3c', hair='#20141a', lid='#ad6a3e')
R = S.R
T = F.Torso([(-.43, .2, .175, .03), (-.34, .285, .245, .005), (-.22, .328, .288, -.018), (-.1, .336, .296, -.026), (.02, .322, .268, -.018), (.12, .306, .226, -.006), (.2, .288, .19, .0), (.255, .242, .158, .004), (.3, .165, .126, .004), (.35, .11, .1, .0)], n=2.35, ring=-.05)

# ================= Shirt: green check, tight over the belly, truck art on the back =================
SY = ([0, .03, .05, .3, .55, .78, .92, 1], [-.345, -.368, -.366, -.2, -.02, .16, .268, .312])


def shirt(u, v):
    a, y = TAU * u, key(v, *SY)
    low = step(-.2, -.36, y)
    w = a - math.pi
    off = .012 + .03 * low + .009 * low * np.sin(a * 8 + 1.2 * np.sin(a * 2)) + .014 * np.exp(-((y - .13) / .07) ** 2 - ((np.abs(w) - .7) / .3) ** 2)
    off = off - .012 * np.exp(-(w / .16) ** 2) * step(-.2, -.02, y) * step(.24, .12, y)
    return T(a, y, off * key(v, [0, .03, .95, 1], [.3, 1, 1, .4]))


def check(x, y):
    """Woven check: wide dark bands, thin cream and yellow lines."""
    n = .068
    a, b = (x / n) % 1, (y / n) % 1
    c = fill(GREEN, x) * (1 + .04 * wobble(x, y, 2, 25) + .035 * K.grain(np.shape(x)))[..., None]
    for q in (a, b):
        c = mix(c, C(GREEN_DARK), .5 * (q < .42))
        c = mix(c, C(CREAM), .75 * step(.035, .02, np.abs(q - .71)))
        c = mix(c, C(YELLOW), .5 * step(.03, .015, np.abs(q - .21)))
    return c


def fat(text, x, y, high, by):
    return np.clip(sum(K.lettering(text, x + dx * by, y + dy * by, high) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1), (.7, .7), (-.7, .7), (.7, -.7), (-.7, -.7))), 0, 1)


def lotus(x, y, r):
    """Painted lotus: (outer petals, inner petals)."""
    def petals(n, spread, rr, wide):
        out = 0
        for i in range(n):
            t = (i - (n - 1) / 2) * spread
            px, py = x * math.cos(t) - y * math.sin(t), x * math.sin(t) + y * math.cos(t)
            out = np.maximum(out, step(.04, -.04, np.abs(px) / (rr * wide) - np.sin(np.pi * np.clip(py / rr, 0, 1)) ** .8) * (py > 0) * (py < rr))
        return out
    return petals(5, .55, r, .26), petals(3, .5, r * .72, .24)


def back_art(c, b, y):
    """The painting on his back, b from left to right and y up."""
    # a red panel with a gold rope border
    cy, hw, hh = .062, .235, .172
    e = box2(b, y - cy, hw, hh, .035)
    c = mix(c, C(INK), step(.0065, .0045, e))
    c = mix(c, C(YELLOW), step(.001, -.001, e))
    rope = np.sin((np.arctan2((y - cy) / hh, b / hw) * 26))
    c = mix(c, C('#f07a14'), step(.001, -.001, e) * step(-.017, -.015, e) * step(.0, .3, rope))
    c = mix(c, mix(fill(RED, b), C('#a80f2c'), step(.12, -.1, y)), step(-.0165, -.0185, e))
    c = mix(c, C(CREAM), line(e + .0225, .0016))
    in_ = step(-.022, -.024, e)
    # letters: dark drop shadow, cream edge, yellow face with a lighter top
    for word, yy, high in (('HORN', .149, .07), ('PLEASE', -.031, .062)):
        c = mix(c, C(INK), in_ * fat(word, b - .005, y - yy + .006, high, .0055))
        c = mix(c, C(CREAM), in_ * fat(word, b, y - yy, high, .0032))
        c = mix(c, mix(fill(YELLOW, b), C('#ff8a14'), step(yy + .012, yy - .02, y)), in_ * K.lettering(word, b, y - yy, high))
    r = np.hypot(b, y - .062)
    ray = np.abs((np.arctan2(y - .062, b) / TAU * 16) % 1 - .5) * 2
    c = mix(c, C(YELLOW), in_ * step(.001, -.001, r - .042 - .008 * step(.3, .7, ray)))
    c = mix(c, C('#0f8f86'), in_ * step(.0365, .0350, r))
    c = mix(c, C(INK), in_ * fat('OK', b - .002, y - .06, .034, .003))
    c = mix(c, C('#ffffff'), in_ * K.lettering('OK', b, y - .062, .034))
    for sg in (-1, 1):
        o, i = lotus(b - sg * .125, y - .036, .058)
        c = mix(mix(mix(c, C(INK), in_ * lotus(b - sg * .125, y - .032, .066)[0] * .7), C('#ff8fc0'), in_ * o), C(CREAM), in_ * i)
        c = mix(c, C('#35b35a'), in_ * step(.002, -.002, np.hypot((b - sg * .125) / 2.6, y - .034) - .011))
    return c


BUTTONS = (.105, .025, -.06, -.145, -.23, -.31)
VEE = lambda y: np.clip((y - .13) * .62, 0, 1)
POCKET = (.135, .055)


def gap(f, y):
    """Where the shirt gives up between two buttons, over the belly."""
    return np.minimum.reduce([np.hypot(f / .0115, (y - q) / .026) for q in (-.017, -.102, -.188)]) - 1


def marks(u, p):
    a, y = TAU * u, p[..., 1]
    return a, y, T.back(a), T.front(a), np.abs(a - math.pi) < math.pi / 2


def shirt_col(u, v, p, s, h):
    a, y, b, f, back = marks(u, p)
    side = np.abs(np.abs(b) - T.L[-1] / 4)
    c = check(b, y)
    c = np.where(back[..., None], back_art(c, b, y), c)
    c = mix(c, C(GREEN_DARK), .8 * line(side, .0024) + .8 * line(y - .245 + .3 * b * b, .0022) * back)
    c = mix(c, C(GREEN_LIGHT), .9 * stitch(b, y + .348, .014))
    # front: placket, buttons, pocket, chutney stain, and vest showing in the gaps
    fr = ~back
    c = mix(c, C(GREEN_DARK), fr * (.8 * line(f + .019, .002) + .45 * line(f - .019, .002)))
    c = mix(c, C(GREEN_LIGHT), fr * .8 * (stitch(y, f + .014, .014) + stitch(y, f - .014, .014)))
    g = gap(f, y)
    c = mix(c, C(INK), fr * .75 * step(.35, .0, g))
    c = mix(c, C(VEST), fr * step(.03, -.03, g))
    for q in BUTTONS:
        c = mix(mix(c, C(CREAM), fr * disc(f, y - q, .0105)), C(INK), fr * .9 * np.clip(disc(f - .003, y - q, .0016, .001) + disc(f + .003, y - q, .0016, .001), 0, 1))
    pk = box2(f - POCKET[0], y - POCKET[1], .046, .05, .012)
    c = mix(c, C(GREEN_DARK), fr * (.85 * line(pk, .0025) + .6 * line(y - POCKET[1] - .026, .002) * (pk < 0)))
    c = mix(c, C('#b5522a'), fr * .8 * step(.05, -.3, np.hypot((f + .09) / .026, (y + .06) / .034) - 1 + .3 * wobble(f, y, 5, 110)))
    c = mix(c, C('#b5522a'), fr * .8 * disc(f + .055, y + .1, .007) + fr * .8 * disc(f + .1, y + .115, .0045))
    # open collar: vest and skin
    d = np.abs(f) - VEE(y)
    in_ = fr * step(.001, -.001, d)
    ne = y - .2 - 2.2 * f * f
    c = mix(c, mix(mix(fill(VEST, u), C('#e6d6b4'), .5 * (np.sin(f * TAU / .0125) > .2) + .8 * line(ne + .012, .002)), C(S.skin), step(-.001, .001, ne)), in_)
    return mix(c, C(GREEN_DARK), .8 * fr * line(d, .003) * (y > .13))


def shirt_bump(u, v, p, s, h):
    a, y, b, f, back = marks(u, p)
    B, G = np.abs(b), np.abs(f)
    z = .0007 * wobble(b, y, 6, 45) + .0028 * step(-.342, -.346, y)
    z = z + F.folds(B, y, [[(.4, .12), (.3, .07), (.22, .05)], [(.42, .05), (.32, -.01), (.22, -.04)], [(.44, -.04), (.34, -.09), (.22, -.115)], [(.46, -.12), (.34, -.165), (.2, -.18)], [(.46, -.2), (.33, -.235), (.18, -.24)], [(.44, -.28), (.34, -.3), (.24, -.33)]], .016, .009)
    z = z + F.folds(b, y, [[(-.2, -.15), (-.03, -.135), (.16, -.155)], [(-.13, -.21), (.03, -.2), (.2, -.215)], [(-.2, -.265), (-.05, -.255), (.12, -.27)]], .015, .008)
    # pull lines from every button across the belly
    for q in (.025, -.06, -.145, -.23):
        z = z + F.folds(G, y, [[(.03, q), (.1, q + .012), (.19, q + .03)], [(.03, q - .004), (.09, q - .02), (.16, q - .026)]], .01, .0065)
    side = np.abs(B - T.L[-1] / 4)
    z = z - .003 * line(side, .004) - .0016 * line(y + .348, .004)
    fr = ~back
    z = z + fr * (.0022 * step(.021, .018, G) - .007 * step(.2, -.3, gap(f, y)))
    for q in BUTTONS:
        z = z + fr * .0045 * step(.0115, .009, np.hypot(f, y - q))
    pk = box2(f - POCKET[0], y - POCKET[1], .046, .05, .012)
    z = z + fr * (.004 * step(.001, -.0015, pk) + .0025 * step(.024, .027, y - POCKET[1]) * (pk < 0))
    e = box2(b, y - .062, .235, .172, .035)
    return z + back * .0012 * step(.004, .002, e) - fr * .004 * step(.001, -.001, np.abs(f) - VEE(y)) + .0022 * back * step(-.0015, .0015, y - .245 + .3 * b * b)


R.add('chest', shirt, shirt_col, 22, [0, .03, .1, .2, .3, .41, .52, .63, .74, .85, .94, 1], bump=shirt_bump, sharp=1.75,
      sway=F.flutter(lambda a, p: step(-.12, -.36, p[..., 1]) ** 1.3 * (.25 + .75 * step(.9, 2.2, np.abs(a))), .0, .035))
fold = F.collar((1.12, 1, 1.02), (0, .03, .012))


def collar_col(u, v, p, s, h):
    t = np.abs(u - .5) * 2
    e = np.minimum((1 - v) * .13, (1 - t) * .33)
    return mix(mix(mix(check(s, h), C(GREEN_LIGHT), .9 * stitch(np.where((1 - v) * .13 < (1 - t) * .33, s, h), e - .013)), C(GREEN_DARK), .8 * line(e, .004)), C(GREEN_DARK), step(.3, .22, v))


R.add('chest', fold, collar_col, F.COLLAR_U, F.COLLAR_V, closed=False, flip=True, sharp=1.3, bump=lambda u, v, p, s, h: -.002 * line(np.minimum((1 - v) * .13, (1 - np.abs(u - .5) * 2) * .33) - .013, .004) + .0007 * wobble(s, h, 9, 50))
R.add('chest', lambda u, v: fold(1 - u, .5 + .5 * v) - unit(vec(fold(1 - u, .5 + .5 * v)[..., 0], .05, fold(1 - u, .5 + .5 * v)[..., 2] + .02)) * .006, GREEN_DARK, [0, .06, .2, .37, .63, .8, .94, 1], [0, 1], closed=False, flip=True, sharp=.3)
R.add('chest', tube([(0, .24, .004), (0, .34, .006), (0, .5, .012)], [.122, .122, .13]), lambda u, v, p, s, h: mix(fill(S.skin, u), C(S.dark), .5 * line(p[..., 1] - .345, .004) * (p[..., 2] > .02)), 11, 2, sharp=.5)
# Gold chain with a round locket
R.add('chest', lambda u, v: vec(.108 * np.sin(TAU * u), .318 - .075 * np.clip(np.cos(TAU * u), 0, 1) ** 1.5, .002 - (.104 + .062 * np.clip(np.cos(TAU * u), 0, 1) ** 1.4) * np.cos(TAU * u)) + .0055 * vec(np.sin(TAU * u) * np.cos(TAU * v), np.sin(TAU * v), -np.cos(TAU * u) * np.cos(TAU * v)),
      lambda u, v, p, s, h: mix(fill('#f0ab1f', u), C('#8a5208'), .8 * (np.sin(u * 420) > .2)), 14, 3, gloss=True, sharp=.6, flip=False)
R.add('chest', ball((0, .232, -.172), (.02, .023, .009)), lambda u, v, p, s, h: mix(mix(fill('#f0ab1f', u), C('#ffe48a'), step(.017, .015, np.hypot(p[..., 0], p[..., 1] - .232))), C('#c8401a'), disc(p[..., 0], p[..., 1] - .232, .008)), 9, [0, .5, .75, 1], gloss=True, sharp=1.2)

# ================= Trousers =================
cord = lambda s, h: fill(BROWN, s) * (1 + .09 * np.sin(s * TAU / .0105) + .05 * wobble(s, h, 3, 40) + .03 * K.grain(np.shape(s)))[..., None]
R.add('body', lambda u, v: T(TAU * u, -.432 + .19 * v, key(v, [0, .12, 1], [-.1, .0, .004])), lambda u, v, p, s, h: cord(s, h), 13, [0, .12, .5, 1], sharp=.45)
LEG = [(.12, -.315, .03), (.235, -.3, -.12), (.345, -.29, -.275), (.415, -.335, -.395), (.442, -.46, -.42), (.452, -.62, -.408), (.456, -.765, -.4), (.456, -.785, -.4), (.456, -.76, -.4)]
LAT = [0, .19, .38, .54, .68, .83, .965, .985, 1]
leg = tube(LEG, [.13, .134, .124, .116, .104, .1, .1, .097, .066], at=LAT)


def leg_col(u, v, p, s, h):
    side, ins = np.abs(((u + .5) % 1) - .5) * .66, np.abs(u - .5) * .66
    c = cord(s, h)
    c = mix(c, C(BROWN_LIGHT), .5 * line(v - .52, .07) * step(-.2, .8, np.sin(TAU * u)))
    c = mix(c, C(BROWN_DARK), .85 * line(side, .003) + .85 * line(ins, .003) + .7 * line((v - .9) * .8, .003))
    c = mix(c, C(TAN), .9 * stitch(v * .8, side - .01, .015) + .8 * stitch(s, (v - .91) * .8, .015))
    return mix(c, C(BROWN_DARK), step(.975, .985, v))


def leg_bump(u, v, p, s, h):
    x = ((u + .5) % 1 - .5) * .66
    z = .0008 * np.sin(s * TAU / .0105) - .003 * line(x, .004)
    return z + F.folds(x, v * .8, [[(-.2, .06), (-.08, .09), (.05, .07)], [(-.16, .13), (-.05, .17), (.07, .16)], [(.02, .37), (.12, .4), (.24, .39)], [(.0, .42), (.11, .445), (.25, .435)], [(-.02, .47), (.1, .5), (.22, .49)], [(-.24, .55), (-.12, .58), (-.02, .62)], [(.05, .57), (.13, .62), (.2, .69)], [(-.2, .68), (-.08, .7), (.03, .68)]], .016, .0095)


R.add('body', leg, leg_col, 12, [0, .12, .26, .36, .43, .5, .57, .7, .84, .965, .985, 1], bump=leg_bump, twin='body', sharp=.95)


def sandal(at, detail=1.0):
    """Leather sandal with two straps."""
    hide = lambda u, v, q: mix(mix(fill('#8a5228', u), C('#6b3a1a'), .5 * (np.sin(q[..., 2] * 260) > .6)), C('#2a1a16'), step(-.005, -.007, q[..., 1]))
    S.sole(at, .026, hide, cols=int(12 * detail), wide=1.06, sharp=.7)
    for pts in ([(-.052, -.004, -.085), (-.046, .044, -.085), (-.002, .064, -.082), (.044, .046, -.076), (.056, -.004, -.074)], [(-.043, -.004, -.004), (-.045, .05, -.01), (0, .084, -.024), (.045, .05, -.01), (.047, -.004, -.004)]):
        R.add(at.part, lambda u, v, pts=pts: at(tube(pts, [.018, .019, .019, .019, .018], flat=.36, side=(0, 0, 1))(u, v)), lambda u, v, p, s, h: mix(mix(fill('#7a4520', u), C(TAN), .9 * stitch(h, np.abs(np.abs(((u + .25) % .5) - .25) - .13) * .06, .013)), C(GOLD), step(.05, .03, np.abs(v - .78)) * step(.12, .1, np.abs(((u + .25) % .5) - .25))), 5, 5, twin=at.twin, sharp=.7)


sandal(S.foot((.458, -.897, -.385), yaw=-.18, k=1.08, cols=9))

# Legs for pushing: straight, each turns at the hip
R.part('walk')
R.add('walk', lambda u, v: T(TAU * u, -.45 + .2 * v, key(v, [0, .3, 1], [-.09, -.02, .004])), lambda u, v, p, s, h: cord(s, h), 12, [0, .3, .6, 1], sharp=.35)
for n, m in (('l', F.MIRROR), ('r', 1)):
    R.part('walk_' + n, np.array([.125, -.36, .02]) * m, 'walk')
R.add('walk_r', tube([(.115, -.33, .02), (.135, -.45, .01), (.15, -.6, -.005), (.155, -.75, .005), (.157, -.835, .01), (.157, -.845, .01), (.157, -.82, .01)], [.13, .142, .122, .11, .112, .108, .07], at=[0, .22, .5, .78, .95, .97, 1]),
      lambda u, v, p, s, h: mix(mix(cord(s, h), C(BROWN_DARK), .85 * line(np.abs(((u + .5) % 1) - .5) * .7, .003) + step(.955, .97, v)), C(TAN), .8 * stitch(s, (v - .88) * .55, .015)), 11, [0, .22, .5, .78, .95, .97, 1], twin='walk_l', sharp=.6)
sandal(S.foot((.16, -.913, .02), yaw=-.15, k=1.08, cols=8, part='walk_r', twin='walk_l', sharp=.45), .85)

# ================= Arms =================
P = S.P
SLEEVE = tube(np.array([(-.02, .092, 0), (-.017, .086, 0), (-.006, .06, 0), (.0, .0, 0), (.006, -.09, .002), (.01, -.17, .004), (.01, -.205, .004), (.01, -.213, .004), (.009, -.17, .004)]) + P, [0, .04, .084, .104, .108, .112, .118, .113, .07], at=[0, .025, .12, .3, .58, .82, .965, .98, 1])


def sleeve_col(u, v, p, s, h):
    c = check(s, h)
    c = mix(c, C(GREEN_LIGHT), .9 * stitch(s, (v - .89) * .36))
    return mix(c, C(GREEN_DARK), step(.965, .98, v) + .8 * line(np.abs(u - .5) * .7, .002) + .5 * line((v - .87) * .36, .003))


R.add('arm_r', SLEEVE, sleeve_col, 12, [0, .05, .14, .3, .46, .64, .82, .965, .98, 1], twin='arm_l', sharp=1.4,
      bump=lambda u, v, p, s, h: .0007 * wobble(s, h, 21, 45) + F.folds(s, h, [[(-.27, .11), (-.15, .14), (-.03, .12)], [(-.2, .2), (-.08, .225), (.05, .21)], [(.06, .14), (.17, .175), (.28, .16)], [(-.05, .27), (.08, .29), (.2, .275)], [(-.05, .06), (.0, .1), (.01, .16)]], .014, .0085))
S.bare_arm(elbow=.075, belly=.08, wrist=.052, k=1.08, cols=10, above=.12)
S.hands(k=1.08, fat=1.22, cols=(10, 5, 6), sharp=.8)
W = S.wrist(.01, 1.08)
R.add('fore_l', tube([W * F.MIRROR + [0, y, 0] for y in (.016, .012, -.012, -.016)], [.05, .063, .063, .05], at=[0, .25, .75, 1]), lambda u, v, p, s, h: mix(fill('#c9d2d8', u), C('#6d7883'), .8 * (np.sin(s * 150) > .3) * (np.abs(v - .5) < .3)), 11, [0, .3, .7, 1], gloss=True, sharp=.8)  # steel kada
R.add('fore_r', tube([W + [0, y, 0] for y in (.013, .009, -.009, -.013)], [.05, .06, .06, .05], at=[0, .25, .75, 1]), lambda u, v, p, s, h: mix(fill(RED, u), C(GOLD), np.sin(s * 240 + v * 9) > .55), 11, [0, .3, .7, 1], sharp=.9, bump=lambda u, v, p, s, h: .002 * np.sin(s * 240 + v * 9))


# ================= Head =================
def skull(p):
    q = p.copy()
    q[..., 0] = np.abs(q[..., 0])
    d = join(ellipsoid(q, (0, .015, 0), (.212, .22, .198)), ellipsoid(q, (0, -.115, -.035), (.178, .118, .148)), .08)
    d = join(d, ellipsoid(q, (.128, -.085, -.118), (.074, .062, .06)), .045)
    d = join(d, ellipsoid(q, (0, -.19, -.13), (.05, .03, .036)), .025)
    d = join(d, ellipsoid(q, (0, -.232, -.035), (.15, .046, .125)), .018)
    d = carve(d, ellipsoid(q, (.08, .036, -.22), (.062, .054, .032)), .025)
    d = join(d, ellipsoid(q, (0, -.03, -.218), (.045, .037, .042)), .016)
    return join(d, ellipsoid(q, (.036, -.04, -.2), (.022, .018, .024)), .01)


def stubble(c, q):
    x, y, z = np.abs(q[..., 0]), q[..., 1], q[..., 2]
    c = mix(c, C('#7d5540'), .3 * step(-.115, -.17, y) * step(.05, -.03, z) * (.7 + .3 * wobble(q[..., 0], y, 8, 160)))
    c = mix(c, C('#e8b45c'), .95 * step(.0055, .0035, np.minimum.reduce([np.hypot(q[..., 0] - a, y - b) * k for a, b, k in ((.088, -.142, 1), (.103, -.128, 1.5), (-.094, -.15, 1.3), (.075, -.16, 1.7))])) * (z < -.05))  # crumbs
    return mix(c, C(S.dark), .55 * line(y + .205 - .25 * x * x, .0055) * step(.0, -.06, z))


S.skull(skull, S.skin_col(stubble, rosy=.55, cheek=(.13, -.07), nostril=.018, nose=.036, brow_line=.3), cols=18, rows=12, wide=2.85)
S.ear(x=.212, y=-.025, z=.02, r=(.026, .058, .044), turn=.55)
rs = np.random.default_rng(3)
CURLS = []
for i in range(46):  # springy curls all over, spread evenly
    y = 1 - 1.5 * (i + .5) / 46
    a, r = i * 2.39996, math.sqrt(max(0, 1 - y * y))
    CURLS.append((np.array([r * math.sin(a) * .2, .055 + y * .2, .012 - r * math.cos(a) * .188]), .062 + .014 * rs.uniform()))


def hair(p):
    d = ellipsoid(p, (0, .05, .015), (.222, .222, .212))
    for c, r in CURLS:
        d = join(d, np.linalg.norm(p - c, axis=-1) - r, .014)
    return d


def curl_paint(q):
    """Distance to the nearest curl and the turn round it, for spiral strands."""
    best, turn = np.full(q.shape[:-1], 9.0), np.zeros(q.shape[:-1])
    for i, (c, r) in enumerate(CURLS):
        d = q - c
        n = unit(c - np.array([0, .05, .015]))
        e1 = unit(np.cross(n, [.3, 1, .2]))
        x, y = d @ e1, d @ np.cross(n, e1)
        rr = np.hypot(x, y) / r
        m = rr < best
        best, turn = np.where(m, rr, best), np.where(m, np.arctan2(y, x) + i, turn)
    return best, turn


def hair_col(u, v, q, a, b):
    d, t = curl_paint(q)
    w = .5 + .5 * np.sin(t + d * 13)
    c = fill(S.hair, u) * (1 + .5 * (w - .5))[..., None]
    c = mix(c, C('#7a4a48'), .7 * step(.55, 1, w) * step(1.1, .3, d) * step(-.1, .2, q[..., 1]))
    return mix(c, C('#0d0709'), .7 * step(.8, 1.15, d))


edge = lambda a: np.radians(key(np.abs((a + math.pi) % TAU - math.pi), [0, .5, .9, 1.25, 1.5, 1.85, 2.4, math.pi], [47, 45, 34, 8, -4, -16, -40, -44]) + 3 * np.sin(a * 9))
S.cap(hair, edge, hair_col, cols=28, rows=(0, .06, .17, .3, .43, .56, .69, .82, .93, 1), sharp=1.25, inside=.04,
      bump=lambda u, v, q, a, b: .004 * np.sin(curl_paint(q)[1] + curl_paint(q)[0] * 13) - .005 * step(.8, 1.15, curl_paint(q)[0]))

# ================= Faces =================
for sg in (-1, 1):
    S.eye('calm', sg, .062, (-.06, .04), .58, lid=.5, tilt=-.06, low=.42)
S.brows('calm', (.118, .138, .1), (.118, .138, .1), .021, x=(.036, .066, .108, .152))
S.mouth('calm', -.096, .096, lambda u: -.142 + .05 * (2 * u - 1) ** 2, lambda u: .004 + .052 * np.sin(np.pi * u) ** .8, F.mouth_col(1, .022), 13)

for sg in (-1, 1):
    S.eye('worried', sg, .076, (.0, .1), .36)
S.brows('worried', (.166, .144, .094), (.166, .144, .094), .022, x=(.03, .064, .106, .152))
S.mouth('worried', -.082, .082, lambda u: -.158 + .013 * np.cos(u * TAU * 2.5), lambda u: .006 + .05 * np.sin(np.pi * u) ** .45, F.mouth_col(2, .023, .1), 14)
S.sweat(((-.17, .0, 1.4), (.172, -.03, 1.2), (.1, .16, 1.0)))

for sg in (-1, 1):
    S.eye('scream', sg, .087, (0, 0), .22)
S.brows('scream', (.146, .164, .134), (.146, .164, .134), .022)
S.shout(-.158, (.112, .108, .052))

for sg in (-1, 1):
    S.eye('dazed', sg, .078, (0, 0), .5, lid=.12 if sg < 0 else .56, tilt=-.15, spiral=True)
S.brows('dazed', (.16, .14, .098), (.126, .15, .142), .02)
S.mouth('dazed', -.074, .074, lambda u: -.15 + .011 * np.sin(u * TAU * 1.5), lambda u: .004 + .038 * np.sin(np.pi * u) ** .6, lambda u, v, q, a, b: mix(fill('#3d0f16', u), C(S.lip), step(.2, .08, np.minimum(v, 1 - v) * step(0, .16, u) * step(1, .84, u))))
S.tongue('dazed', .03, -.152, 1.1, .014)

if __name__ == '__main__':
    F.finish(S, __file__)
