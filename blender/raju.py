"""Raju, the driver. Thinks he is a film hero. The quality reference for the other characters.
Run: blender --background --python blender/raju.py     writes models/raju.glb
"""
import math
import pathlib
import sys
import tempfile

sys.dont_write_bytecode = True
HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import numpy as np
import surfkit as K
from surfkit import C, TAU, ball, box2, capsule, carve, cast, disc, ellipsoid, fill, fold, join, key, line, mix, seg_dist, star, step, stitch, tube, unit, vec, wobble

SKIN, SKIN_WARM, SKIN_DARK, LIP, HAIR = '#b9743f', '#c8693f', '#8a4e2a', '#9c4a38', '#1d141b'
PINK, PINK_DARK, PINK_IN, CREAM, GOLD = '#ea2a7c', '#b3125a', '#f27aa9', '#fff3d6', '#ffc02a'
DENIM, DENIM_FADE, DENIM_DARK, THREAD = '#2a4f9e', '#6f97d6', '#1c356f', '#f0a23c'
ORANGE, INK, WHITE, RED, LEATHER = '#ff8418', '#2b1230', '#ffffff', '#d3202e', '#6b3a20'

R = K.Character('raju')
# body = seat and legs, chest leans from the waist, arm = shoulder to elbow, fore = elbow to hand
SHOULDER, UPPER, FORE = np.array([.222, .172, -.03]), .385, .475  # UPPER and FORE are repeated in friends.js
MIRROR = np.array([-1, 1, 1])
R.part('body')
R.part('chest', (0, -.22, .02))
for n, m in (('l', MIRROR), ('r', 1)):
    R.part('arm_' + n, SHOULDER * m, 'chest', group='arm')
    R.part('fore_' + n, (SHOULDER - [0, UPPER, 0]) * m, 'arm_' + n, group='arm')
R.part('head', (0, .34, -.02), 'chest')
for f in K.FACES:
    R.part('face_' + f, (0, .34, -.02), 'head')

# ================= Torso =================
TY = [-.35, -.27, -.17, -.04, .08, .16, .215, .255, .29, .34]
TZ = [.03, .025, .015, .0, -.02, -.03, -.032, -.03, -.028, -.022]
TX = [.15, .195, .19, .178, .205, .225, .222, .185, .122, .078]
TD = [.13, .165, .165, .152, .162, .16, .146, .124, .096, .078]


def torso(a, y, off=0.0, n=2.5):
    """Point on the body. a is the angle from the front, growing towards his right hand side (+x)."""
    rx, rz, cz = key(y, TY, TX) + off, key(y, TY, TD) + off, key(y, TY, TZ)
    s, c = np.sin(a), np.cos(a)
    return vec(np.sign(s) * np.abs(s) ** (2 / n) * rx, y, cz - np.sign(c) * np.abs(c) ** (2 / n) * rz)


def denim(s, h, fade=0.0, dark=0.0):
    c = fill(DENIM, s) * (1 + .1 * wobble(s, h, 3, 60) + .07 * K.grain(np.shape(s)))[..., None]
    c = mix(c, C(DENIM_FADE), np.clip(fade, 0, 1) * (.8 + .2 * K.grain(np.shape(s), 5)))
    return mix(c, C(DENIM_DARK), np.clip(dark, 0, 1))


# Hips of the jeans, with a waistband seam
R.add('body', lambda u, v: torso(TAU * u, key(v, [0, .15, 1], [-.352, -.335, -.19]), key(v, [0, .15, 1], [-.12, .0, .014])),
      lambda u, v, p, s, h: denim(s, h, .25 * line(p[..., 1] + .27, .03)), 12, [0, .15, .55, 1], sharp=.6)

# Vest: ribbed cotton with a scooped neck, skin above it
NECK = lambda x: .165 + 1.9 * x * x


def vest_col(u, v, p, s, h):
    d = p[..., 1] - NECK(p[..., 0])
    skin = mix(fill(SKIN, u), C(SKIN_DARK), .35 * line(p[..., 0], .006) * step(.24, .17, p[..., 1]))
    c = fill('#fff8e6', u) * (1 - .07 * (np.sin(s * TAU / .0125) > .2))[..., None]
    c = mix(c, C('#f0dfba'), line(d + .017, .003) * .8)
    return mix(c, skin, step(-.001, .002, d))


def vest_bump(u, v, p, s, h):
    d = p[..., 1] - NECK(p[..., 0])
    on = step(.002, -.002, d)
    return on * (.004 + .0009 * np.sin(s * TAU / .0125) + .002 * step(-.018, -.012, d)) \
        + fold(p[..., 0], p[..., 1], [(-.09, -.08), (0, -.115), (.09, -.085)], .012, .006) + fold(p[..., 0], p[..., 1], [(-.08, -.15), (.01, -.165), (.08, -.14)], .011, .006)


R.add('chest', lambda u, v: torso((u - .5) * 2.1, -.21 + .5 * v, .004), vest_col, 7, 7, closed=False, bump=vest_bump)

# Belt with a film-hero buckle
R.add('body', lambda u, v: torso(TAU * u, -.232 + .042 * v, key(v, [0, .1, .9, 1], [.008, .022, .022, .008])),
      lambda u, v, p, s, h: mix(fill(LEATHER, u) * (1 + .12 * wobble(s, h * 3, 8, 70))[..., None], C(GOLD), stitch(s, np.abs(v - .5) * .042 - .014, .014) * .8),
      12, [0, .12, .88, 1], sharp=.8)
R.add('body', lambda u, v: vec(0, -.211, -.168) + ball((0, 0, 0), (.052, .036, .02))(u, v),
      lambda u, v, p, s, h: mix(mix(fill('#d99a1c', u), C('#ffe07a'), step(-.025, .03, p[..., 1] + .211)), C('#8a4a10'), star(p[..., 0], p[..., 1] + .211, .02, math.pi / 2 * -1)),
      10, [0, .5, .75, 1], bump=lambda u, v, p, s, h: .005 * star(p[..., 0], p[..., 1] + .211, .02, -math.pi / 2) + .003 * (np.hypot(p[..., 0] / .052, (p[..., 1] + .211) / .036) > .78), gloss=True, sharp=1.4)

# Shirt body: open front, turned hems, side seams, back yoke, pocket, buttons
A0 = lambda y: .5 - .1 * step(-.27, .02, y) + .32 * step(.1, .27, y)
SY = ([0, .035, .06, .3, .55, .75, .9, 1], [-.262, -.295, -.293, -.17, .0, .13, .225, .29])
rs = np.random.default_rng(11)
STARS = [(x * .105 + (.052 if r % 2 else 0) + rs.uniform(-.012, .012), -.265 + r * .078 + rs.uniform(-.01, .01), rs.uniform(0, TAU), .03 if (x + r) % 3 else .021)
         for r in range(8) for x in range(-6, 7)]


def print_cloth(x, y, stars, base=PINK):
    """The star print: big and small gold stars with a dark drop edge, plus cream dots."""
    c = fill(base, x) * (1 + .035 * K.grain(np.shape(x)) + .05 * wobble(x, y, 2, 25))[..., None]
    for sx, sy, t, r in stars:
        if np.abs(x - sx).min() > .05 or np.abs(y - sy).min() > .05:
            continue
        c = mix(c, C(PINK_DARK), star(x - sx - .003, y - sy + .004, r * 1.12, t) * .75)
        c = mix(c, C(GOLD), star(x - sx, y - sy, r, t))
        c = mix(c, C('#ffe488'), star(x - sx, y - sy, r * .5, t))
        c = mix(c, C(CREAM), disc(x - sx - .052, y - sy - .012, .0052))
    return c


def shirt_at(u, v):
    y = key(v, *SY)
    e = np.minimum(u, 1 - u)
    k = np.clip(e / .02, 0, 1)
    g = A0(y) + .1 * (1 - k)
    inner = np.clip((u - .02) / .96, 0, 1)
    a = g + (TAU - 2 * g) * inner
    low = step(.02, -.29, y)
    off = .02 + .017 * low + .013 * np.exp(-((y + .2) / .05) ** 2) * (1 - .6 * np.exp(-((a - math.pi) / .5) ** 2))
    off = off + .008 * low * np.sin(a * 7 + 1.2 * np.sin(a * 2)) + .012 * np.exp(-e * 14) * low
    w = a - math.pi
    off = off + .016 * np.exp(-((y - .11) / .07) ** 2 - ((np.abs(w) - .62) / .32) ** 2) - .012 * np.exp(-(w / .2) ** 2) * step(-.2, -.05, y) * step(.2, .12, y)
    off = off - .014 * np.exp(-((y + .07) / .06) ** 2) * np.exp(-(w / 1.5) ** 4)
    off = off * key(v, [0, .035, 1], [.25, 1, 1])
    return torso(a, y, off * k + .002)


_a = np.linspace(0, TAU, 721)
_q = torso(_a, np.full(721, -.05), .03)
_arc = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(_q, axis=0), axis=1))])
_arc = (_arc / _arc[-1] - .5) * 1.32  # metres of cloth from the middle of the back


def shirt_xy(p, u):
    """Distance round the cloth from the front (+ on the +x side), from the back, and height."""
    y = p[..., 1]
    k = np.clip((u - .02) / .96, 0, 1)
    b = np.interp(A0(y) + (TAU - 2 * A0(y)) * k, _a, _arc)
    b = b - .06 * np.clip(1 - u / .02, 0, 1) + .06 * np.clip(1 - (1 - u) / .02, 0, 1)
    return np.where(b < 0, b + .66, b - .66), -b, y


BUTTONS = (.115, .02, -.075, -.17, -.255)
POCKET = (-.125, .05)  # on his left chest


def shirt_marks(u, p):
    f, b, y = shirt_xy(p, u)
    edge = np.minimum(u, 1 - u) * 1.0
    left = u > .5  # u runs from +x side round the back to -x side
    pk = box2(f - POCKET[0], y - POCKET[1], .04, .045, .012)
    pk = np.where(left, pk, 9)
    return f, b, y, edge, left, pk


def shirt_col(u, v, p, s, h):
    f, b, y, edge, left, pk = shirt_marks(u, p)
    c = print_cloth(b, y, STARS)
    side = np.abs(np.abs(b) - .325)
    c = mix(c, C(PINK_DARK), .75 * line(side, .0022))
    yoke = y - (.165 - .25 * b * b)
    c = mix(c, C(PINK_DARK), .8 * line(yoke, .0022) * (np.abs(b) < .3))
    c = mix(c, C(PINK_DARK), .8 * line(b, .002) * (yoke < 0) * step(.06, .12, y) + 0 * u)
    c = mix(c, C(PINK_DARK), .8 * line(pk, .0025) + .6 * line(y - POCKET[1] - .023, .002) * (pk < 0))
    for d, along in ((y + .272, b), (yoke - .009, b), (edge - .056, y), (pk + .008, np.where(np.abs(np.abs(f - POCKET[0]) - .032) < .006, y, f)), (side - .007, y)):
        c = mix(c, C('#ffd0e2'), .9 * stitch(along, d))
    for i, q in enumerate(BUTTONS):
        x = edge - .034
        r = np.hypot(x, y - q)
        on = np.where(left, 0, 1)
        c = mix(c, C(CREAM), on * step(.0125, .0105, r))
        holes = disc(x - .0035, y - q, .0018, .001) + disc(x + .0035, y - q, .0018, .001)
        c = mix(c, C(INK), on * np.clip(holes, 0, 1) * .9)
        c = mix(c, C(PINK_DARK), np.where(left, 1, 0) * .9 * step(.0035, .002, np.abs(y - q)) * step(.012, .010, np.abs(x)))
    return c


def shirt_bump(u, v, p, s, h):
    f, b, y, edge, left, pk = shirt_marks(u, p)
    B = np.abs(b)
    z = 0
    # Folds: pull lines from the armpits, crumples where he sits, creases down the back
    for q in ([(.27, .13), (.19, .07), (.09, .045)], [(.28, .08), (.21, -.01), (.12, -.05)], [(.3, .01), (.24, -.09), (.16, -.15)],
              [(.31, -.1), (.22, -.16), (.1, -.175)], [(.33, -.17), (.24, -.215), (.13, -.225)]):
        z = z + fold(B, y, q, .014, .0085)
    for q in ([(-.17, -.205), (-.05, -.185), (.09, -.2)], [(-.08, -.235), (.05, -.225), (.17, -.24)], [(.02, .12), (.035, .03), (.02, -.06)], [(-.06, .07), (-.05, -.02), (-.07, -.11)]):
        z = z + fold(b, y, q, .015, .008)
    for q in ([(.12, -.08), (.17, -.13), (.24, -.15)], [(.11, -.19), (.17, -.215), (.25, -.2)], [(.13, .12), (.17, .05), (.2, -.03)]):
        z = z + fold(np.abs(f), y, q, .013, .007)
    z = z + .0007 * wobble(b, y, 6, 45)
    side = np.abs(B - .325)
    yoke = y - (.165 - .25 * b * b)
    z = z - .0035 * line(side, .004) + .0028 * step(-.0015, .0015, yoke) - .002 * line(yoke + .004, .003)
    z = z + .003 * step(.063, .06, edge) + .0025 * step(-.268, -.271, y)
    z = z + .0045 * step(.001, -.0015, pk) + .0025 * step(.021, .024, y - POCKET[1]) * (pk < 0)
    for d, along in ((y + .272, b), (yoke - .009, b), (edge - .056, y), (pk + .008, np.where(np.abs(np.abs(f - POCKET[0]) - .032) < .006, y, f))):
        z = z - .0018 * line(d, .004) + .0016 * stitch(along, d)
    for q in BUTTONS:
        r = np.hypot(edge - .034, y - q)
        z = z + np.where(left, 0, 1) * (.0045 * step(.0128, .0105, r) - .0016 * step(.0085, .0065, r))
    return z


def flutter(u, v, p):
    """Two wave shapes for the hem. The game blends them with the wind."""
    a = np.arctan2(p[..., 0], -(p[..., 2] - .02))
    free = step(-.02, -.28, p[..., 1]) ** 1.3 * (.3 + .7 * step(.7, 2.2, np.abs(a)))
    out = unit(vec(p[..., 0], 0, p[..., 2] - .02))
    lift = lambda w: out * (free * w)[..., None] + vec(0, 1, 0) * (free * w * .45)[..., None]
    return {'wind_a': lift(.055 + .04 * np.sin(a * 4)), 'wind_b': lift(.055 - .04 * np.sin(a * 4 + .7))}


R.add('chest', shirt_at, shirt_col, [0, .02, .08, .15, .22, .29, .36, .43, .5, .57, .64, .71, .78, .85, .92, .98, 1], [0, .035, .13, .24, .36, .48, .62, .76, .88, 1],
      closed=False, bump=shirt_bump, sharp=2.0, sway=flutter)


# Camp collar: inside of the neck, over the crest, falls outside, ends in two points
def collar(u, v):
    w = (u - .5) * 2
    t, sg = np.abs(w), np.sign(w)
    ks = [0, .3, .55, .78, .92, 1]
    inn = key(t, ks, [(0, .285, .062), (.06, .285, .04), (.096, .285, -.03), (.09, .27, -.095), (.066, .235, -.15), (.045, .19, -.176)])
    top = key(t, ks, [(0, .352, .078), (.069, .35, .052), (.108, .342, -.03), (.103, .318, -.112), (.072, .272, -.168), (.045, .212, -.192)])
    out = key(t, ks, [(0, .272, .135), (.105, .27, .098), (.182, .262, -.018), (.19, .228, -.135), (.178, .172, -.198), (.075, .176, -.212)])
    lift = key(v, [0, .3, .42, .7, 1], [0, .0, .008, .012, .006])
    p = np.where((v < .36)[..., None], inn + (top - inn) * step(0, .36, v)[..., None], top + (out - top) * np.clip((v - .36) / .64, 0, 1)[..., None])
    n = unit(vec(p[..., 0], .09, p[..., 2] + .02)) * lift[..., None]
    p = p + n
    return p * vec(sg, 1, 1)


def collar_col(u, v, p, s, h):
    c = print_cloth(s, h, [(x * .1 + .03, .125, x * 1.3, .021) for x in range(-4, 5)])
    t = np.abs(u - .5) * 2
    e = np.minimum((1 - v) * .13, (1 - t) * .33)
    c = mix(c, C('#ffd0e2'), .9 * stitch(np.where((1 - v) * .13 < (1 - t) * .33, s, h), e - .013))
    return mix(mix(c, C(PINK_DARK), .7 * line(e, .004)), C(PINK_IN), step(.3, .22, v))


def collar_bump(u, v, p, s, h):
    e = np.minimum((1 - v) * .13, (1 - np.abs(u - .5) * 2) * .33)
    return -.002 * line(e - .013, .004) + .0015 * stitch(s, e - .013) + .002 * step(.0, .006, e) + .0007 * wobble(s, h, 9, 50)


R.add('chest', collar, collar_col, [0, .06, .14, .23, .32, .41, .5, .59, .68, .77, .86, .94, 1], [0, .28, .42, .7, 1], closed=False, bump=collar_bump, flip=True, sharp=1.6)
R.add('chest', lambda u, v: collar(1 - u, .5 + .5 * v) - unit(vec(collar(1 - u, .5 + .5 * v)[..., 0], .05, collar(1 - u, .5 + .5 * v)[..., 2] + .02)) * .006,
              PINK_DARK, [0, .06, .2, .37, .63, .8, .94, 1], [0, 1], closed=False, flip=True, sharp=.3)

# Neck
R.add('chest', lambda u, v: vec(.076 * np.cos(TAU * u), .25 + .14 * v, -.022 + .076 * np.sin(TAU * u)), SKIN, 9, 1, sharp=.4)

# ================= Jeans legs: flared, stitched, faded, patched knee =================
LEG = [(.085, -.255, .02), (.155, -.238, -.12), (.215, -.238, -.27), (.247, -.285, -.385), (.255, -.42, -.402), (.26, -.56, -.39), (.264, -.69, -.382), (.264, -.708, -.382), (.264, -.69, -.382)]
LAT = [0, .19, .38, .54, .68, .82, .965, .985, 1]
leg_fn = tube(LEG, [.112, .112, .106, .097, .084, .1, .134, .132, .1], at=LAT, side=(1, 0, 0))
# round the leg: s = 0 is u .5; the outer seam sits at u = 0 (+x side)


def leg_uv(u, v):
    x = ((u + .25) % 1 - .5) * .62  # 0 on the top / front of the leg
    return x, v * .72


def leg_front(u):
    return np.sin(TAU * u)


def leg_col(u, v, p, s, h):
    q = unit(leg_fn(u, v) - leg_fn(np.zeros_like(u), v) * .5 - leg_fn(np.full_like(u, .5), v) * .5)
    front = np.where(v < .5, q[..., 1], -q[..., 2])
    y = v * .72
    fade = .95 * step(.1, .95, front) * (line(v - .5, .11) + .55 * line(v - .3, .13) + .35 * line(v - .72, .1)) + .28 * line(v - .97, .012)
    c = denim(s, h, fade)
    seam = np.abs(((u + .5) % 1) - .5) * .62  # outer seam at u = 0
    ins = np.abs(u - .5) * .62
    c = mix(c, C(DENIM_DARK), .9 * line(seam, .003) + .9 * line(ins, .003))
    for d in (seam - .009, seam - .017, ins - .009):
        c = mix(c, C(THREAD), .95 * stitch(y, d, .015))
    c = mix(c, C(THREAD), .95 * stitch(s, (v - .925) * .72, .015))
    c = mix(c, C(DENIM_DARK), .7 * line((v - .915) * .72, .003))
    c = mix(c, C('#cfe0f7'), step(.972, .98, v) * (.6 + .4 * K.grain(np.shape(u), 7)))
    a, b, on = patch(u, v, front)
    e = box2(a, b, .042, .038, .008)
    pc = fill('#f0b93a', u)
    pc = mix(pc, C('#d8462f'), ((np.floor(a / .014) + np.floor(b / .014)) % 2) * .85)
    c = mix(c, pc, on * step(.001, -.001, e))
    c = mix(c, C(CREAM), on * .95 * stitch(np.where(np.abs(a) / .042 > np.abs(b) / .038, b, a), e + .006, .013, .55, .003))
    return c


def patch(u, v, front):
    q = leg_fn(u, v) - PATCH
    return q @ PSIDE, q @ PUP, (q @ PFACE > -.05)


def leg_bump(u, v, p, s, h):
    x = ((u + .5) % 1 - .5) * .62  # 0 at the outer seam
    y = v * .72
    z = .0012 * wobble(x, y, 12, 40)
    for q in ([(-.2, .05), (-.08, .08), (.05, .06)], [(-.16, .11), (-.05, .15), (.07, .14)], [(-.24, .2), (-.12, .23), (.0, .215)],
              [(.02, .33), (.12, .36), (.24, .35)], [(.0, .38), (.11, .405), (.25, .395)], [(-.02, .43), (.1, .455), (.22, .45)],
              [(-.24, .5), (-.12, .53), (-.02, .57)], [(.05, .52), (.13, .57), (.2, .64)], [(-.26, .33), (-.17, .36), (-.06, .37)]):
        z = z + fold(x, y, q, .015, .0095)
    seam, ins = np.abs(x), np.abs(u - .5) * .62
    z = z + .003 * step(.021, .018, seam) - .0035 * line(seam, .003) - .003 * line(ins, .004)
    z = z + .003 * step(.913, .918, v) - .0018 * line((v - .925) * .72, .004)
    q = unit(leg_fn(u, v) - leg_fn(np.zeros_like(u), v) * .5 - leg_fn(np.full_like(u, .5), v) * .5)
    a, b, on = patch(u, v, np.where(v < .5, q[..., 1], -q[..., 2]))
    e = box2(a, b, .042, .038, .008)
    return z + on * (.0045 * step(.001, -.0015, e) - .002 * line(e + .006, .004))


# The patch sits just below the bend of the knee, where the cloth is flat
_u = np.linspace(0, 1, 201)[:-1]
_p = leg_fn(_u, np.full(200, .565))
PFACE = unit(np.array([.12, .28, -.95]))
PATCH = _p[np.argmax((_p - _p.mean(0)) @ PFACE)]
PSIDE = unit(np.cross([0, 1, 0], PFACE))
PUP = np.cross(PFACE, PSIDE)
R.add('body', leg_fn, leg_col, 12, [0, .12, .26, .36, .43, .5, .57, .68, .82, .965, .985, 1], bump=leg_bump, twin='body', sharp=1.1)

# ================= Sneakers =================
def shoe(u, v):
    z = -.30 - .305 * v
    c, s = np.cos(TAU * u), np.sin(TAU * u)
    c, s = np.sign(c) * np.abs(c) ** .72, np.sign(s) * np.abs(s) ** .72
    w = key(v, [0, .06, .25, .5, .75, .92, 1], [0, .05, .064, .066, .078, .06, 0])
    top = key(v, [0, .06, .25, .5, .75, .92, 1], [-.745, -.67, -.645, -.665, -.705, -.73, -.765])
    bot = key(v, [0, .06, 1], [-.75, -.79, -.79]) + .012 * step(.8, 1, v)
    mid, half = (top + bot) / 2, (top - bot) / 2
    return vec(.272 + w * c + .012 * v, mid + half * s, z)


def shoe_col(u, v, p, s, h):
    y, x = p[..., 1], p[..., 0] - .272 - .012 * v
    c = fill('#fffdf5', u)
    c = mix(c, C('#e9e1d2'), step(.7, .72, v) * step(-.75, -.745, y) * .9)
    c = mix(c, C('#e2307c'), step(.004, .0, np.abs((v - .42) * .3 - (y + .72) * .5) - .008) * step(.03, .035, np.abs(x)))
    c = mix(c, C('#c9bfae'), .8 * line((v - .71) * .3, .002) * (y > -.752))
    lace = (np.abs(x) < .034) & (v > .3) & (v < .68) & (y > -.72)
    c = mix(c, C('#f2e8d6'), lace * 1.0)
    c = mix(c, C('#ff8418'), lace * step(.25, .5, np.sin(v * .3 * TAU / .024)))
    sole = step(-.752, -.754, y)
    c = mix(c, C(ORANGE), sole)
    c = mix(c, C('#b34d05'), sole * (.7 * line(y + .757, .002) + .5 * (np.sin(v * .3 * TAU / .016) > .3) * step(-.771, -.773, y)))
    return c


def shoe_bump(u, v, p, s, h):
    y, x = p[..., 1], p[..., 0] - .272 - .012 * v
    lace = (np.abs(x) < .034) & (v > .3) & (v < .68) & (y > -.72)
    return .005 * step(-.752, -.754, y) + lace * .005 * np.maximum(0, np.sin(v * .3 * TAU / .024)) + .003 * step(.7, .72, v) * (y > -.752)


R.add('body', shoe, shoe_col, 10, [0, .06, .22, .42, .62, .8, .93, 1], bump=shoe_bump, twin='body', sharp=1.15)

# ================= Arms: straight down here, friends.js bends them so the hands hold the handlebar =================
P = SHOULDER
ARM_STARS = [(x * .105 + (.05 if r % 2 else 0), .02 + r * .075, x * 1.7 + r, .029 if (x + r) % 3 else .02) for r in range(5) for x in range(-4, 5)]
SLV = [(-.014, .078, 0), (-.012, .074, 0), (-.004, .05, 0), (.0, 0, 0), (.004, -.09, .004), (.006, -.18, .006), (.006, -.232, .006), (.006, -.236, .006), (.006, -.266, .006), (.006, -.272, .006), (.006, -.235, .006)]
SAT = [0, .02, .1, .26, .5, .74, .855, .862, .955, .97, 1]
sleeve_fn = tube(np.array(SLV) + P, [0, .034, .07, .09, .092, .1, .106, .113, .115, .111, .058], at=SAT)


def sleeve_col(u, v, p, s, h):
    c = mix(fill(PINK, u), print_cloth(s, h, ARM_STARS), step(.12, .16, v))
    c = mix(c, C(PINK_DARK), .8 * line((v - .858) * .4, .0035))
    cuff = step(.858, .86, v) * step(.985, .975, v)
    c = mix(c, C(PINK_IN) * (1 + .03 * K.grain(np.shape(u)))[..., None], cuff)
    c = mix(c, C(PINK_DARK), .9 * stitch(s, (v - .935) * .4) * cuff + .7 * line(np.abs(u - .5) * .65, .002) * (1 - cuff))
    return mix(c, C(PINK_DARK), step(.975, .99, v))


def sleeve_bump(u, v, p, s, h):
    z = .0008 * wobble(s, h, 21, 45)
    for q in ([(-.25, .13), (-.14, .16), (-.03, .14)], [(-.2, .2), (-.09, .235), (.03, .215)], [(-.1, .285), (.02, .31), (.13, .29)], [(.06, .15), (.16, .19), (.26, .175)],
              [(.09, .25), (.19, .27), (.28, .25)], [(-.28, .29), (-.2, .31), (-.12, .3)], [(-.05, .06), (.0, .1), (.01, .17)]):
        z = z + fold(s, h, q, .013, .0085)
    return z - .0025 * line((v - .858) * .4, .005) - .0015 * line((v - .935) * .4, .004) + .0015 * stitch(s, (v - .935) * .4) * (v > .86)


R.add('arm_r', sleeve_fn, sleeve_col, 14, [0, .05, .13, .25, .42, .6, .78, .856, .863, .91, .955, 1], bump=sleeve_bump, twin='arm_l', sharp=1.8)


def skin(c, x, y):
    return c * (1 + .03 * wobble(x, y, 31, 40))[..., None]


E = SHOULDER - [0, UPPER, 0]  # elbow
arm_skin = lambda u, v, p, s, h: skin(mix(fill(SKIN, u), C(SKIN_DARK), .22 * (np.sin(s * 430 + 5 * np.sin(h * 160)) > .93) * step(.3, .5, v) * step(.85, .7, v)), s, h)
R.add('arm_r', tube(E + [(.004, .15, .004), (0, .05, 0), (0, 0, 0), (0, -.04, 0), (0, -.058, 0)], [.06, .062, .06, .042, 0]), SKIN, 10, 4, twin='arm_l', sharp=.4)
R.add('fore_r', tube(E + [(0, .058, 0), (0, .04, 0), (0, 0, 0), (.004, -.1, .002), (.002, -.2, 0), (0, -.29, 0), (0, -.35, 0), (0, -.385, 0)],
                     [0, .042, .061, .067, .06, .047, .042, .03], at=[0, .05, .14, .36, .58, .78, .92, 1]), arm_skin, 10, [0, .05, .14, .3, .5, .76, 1], twin='fore_l', sharp=.6)

# Hand: a palm, four curled fingers and a thumb, shaped round the handlebar grip
HC = E + np.array([0, -FORE + .012, -.004])


def palm_sdf(p):
    q = p - HC
    d = join(ellipsoid(q, (.002, .0, -.004), (.056, .05, .031)), capsule(q, (0, .11, .004), (0, .03, .002), .039), .035)
    d = join(d, capsule(q, (-.03, .022, .008), (-.046, .0, .02), .022), .02)  # base of the thumb
    for i in range(4):
        d = join(d, ellipsoid(q, (-.039 + i * .026, -.036, -.014), (.0165, .02, .017)), .008)  # knuckles
    return d


def palm(u, v):
    t = np.pi * v
    return cast(palm_sdf, HC, vec(np.sin(t) * np.cos(TAU * u), np.cos(t), np.sin(t) * np.sin(TAU * u)), .2)


def palm_col(u, v, p, s, h):
    q = p - HC
    c = mix(fill(SKIN, u), C(SKIN_WARM), .45 * step(-.02, -.045, q[..., 1]))
    for i in range(3):
        c = mix(c, C(SKIN_DARK), .6 * line(q[..., 0] + .026 - i * .026, .003) * step(-.03, -.045, q[..., 1]))
    return c


R.add('fore_r', palm, palm_col, 12, [0, .16, .3, .43, .55, .67, .78, .89, 1], twin='fore_l', sharp=1.0)


def finger_col(nail):
    def col(u, v, p, s, h):
        c = mix(fill(SKIN, u), C(SKIN_WARM), .3 + .3 * line(v - .42, .1))
        c = mix(c, C(SKIN_DARK), .5 * line(v - .36, .02) + .5 * line(v - .62, .02))
        return mix(c, C('#f0b79a'), .85 * step(.02, -.02, np.hypot((u - nail) * 1.1, (v - .82) * 1.0) - .1))
    return col


for i in range(4):
    x, l = -.039 + i * .026, (.0, .008, .005, -.008)[i]
    pts = HC + np.array([(x, -.022, -.012), (x, -.052 - l * .5, -.012), (x, -.082 - l, .012), (x, -.078 - l, .05), (x, -.046, .07), (x, -.034, .07)])
    R.add('fore_r', tube(pts, [.012, .0168, .0166, .0158, .0135, 0], at=[0, .2, .44, .7, .93, 1]), finger_col(.75), 6, [0, .2, .4, .6, .85, 1], twin='fore_l', sharp=.8)
pts = HC + np.array([(-.036, .03, .006), (-.056, .012, .03), (-.05, -.008, .06), (-.03, -.02, .08), (-.022, -.024, .084)])
R.add('fore_r', tube(pts, [.016, .0195, .0185, .0155, 0], at=[0, .3, .64, .93, 1]), finger_col(.5), 7, [0, .2, .4, .62, .85, 1], twin='fore_l', sharp=.8)

# Gold watch on his left wrist, red thread on the right
WC = E + np.array([0, -.325, 0])
WL = WC * MIRROR
R.add('fore_l', tube([WL + [0, .017, 0], WL + [0, .014, 0], WL - [0, .014, 0], WL - [0, .017, 0]], [.04, .053, .053, .04], at=[0, .2, .8, 1]),
      lambda u, v, p, s, h: mix(fill('#f0ab1f', u), C('#8a5208'), .8 * (np.sin(s * TAU / .016) > .8) + .5 * line(v - .5, .06)), 12, [0, .2, .8, 1], gloss=True)


def dial(u, v, p, s, h):
    x, y = p[..., 0] - WL[0], p[..., 1] - WL[1]
    c = mix(fill('#f7bd35', u), C('#fffaf0'), disc(x, y, .026))
    return mix(c, C(INK), np.clip(line(seg_dist(x, y, (0, 0), (0, .019))[0], .003) + line(seg_dist(x, y, (0, 0), (.012, -.004))[0], .003), 0, 1) * .95)


R.add('fore_l', lambda u, v: WL + [0, 0, -.054] + ball((0, 0, 0), (.036, .036, .014))(u, v), dial, 12, [0, .5, .72, 1], gloss=True, sharp=1.3)
R.add('fore_r', tube([WC + [0, .012, 0], WC + [0, .008, 0], WC - [0, .008, 0], WC - [0, .012, 0]], [.04, .051, .051, .04], at=[0, .25, .75, 1]),
      lambda u, v, p, s, h: mix(fill(RED, u), C(GOLD), np.sin(s * 260 + v * 9) > .55), 11, [0, .3, .7, 1], bump=lambda u, v, p, s, h: .002 * np.sin(s * 260 + v * 9))

# ================= Head =================
H = np.array([0, .535, -.02])


def head_sdf(p):
    q = (p - H) * [1, 1, 1]
    q = q.copy()
    q[..., 0] = np.abs(q[..., 0])
    d = join(ellipsoid(q, (0, .01, 0), (.212, .228, .195)), ellipsoid(q, (0, -.118, -.05), (.142, .118, .13)), .07)
    d = join(d, ellipsoid(q, (0, .09, -.168), (.13, .022, .035)), .035)
    d = join(d, ellipsoid(q, (.112, -.07, -.135), (.058, .046, .046)), .04)
    d = join(d, ellipsoid(q, (0, -.198, -.142), (.05, .036, .036)), .03)
    d = carve(d, ellipsoid(q, (.08, .036, -.215), (.062, .056, .036)), .025)
    d = join(d, capsule(q, (0, .06, -.185), (0, -.02, -.215), .02), .025)
    d = join(d, ellipsoid(q, (0, -.034, -.226), (.044, .038, .042)), .012)
    d = join(d, ellipsoid(q, (.036, -.044, -.2), (.024, .02, .026)), .01)
    return d


def head_dir(u, v, wide=2.35, lo=-1.35, hi=.95):
    w = (u - .5) * 2
    a, e = wide * (.55 * w + .45 * w ** 3), lo + (hi - lo) * v
    return vec(np.cos(e) * np.sin(a), np.sin(e), -np.cos(e) * np.cos(a))


def head_at(u, v):
    return cast(head_sdf, H, head_dir(u, v), .4)


def on_head(x, y, lift=0.0):
    """Point on the front of the face, x and y from the head centre."""
    x, y = np.broadcast_arrays(np.asarray(x, float), np.asarray(y, float))
    o = H + vec(x, y, -.05)
    return cast(head_sdf, o, np.broadcast_to([0., 0, -1], o.shape), .4) + vec(0, 0, -np.asarray(lift, float))


def head_col(u, v, p, s, h):
    q = p - H
    x, y = np.abs(q[..., 0]), q[..., 1]
    front = step(-.02, -.1, q[..., 2])
    c = mix(fill(SKIN, u), C(SKIN_DARK), .3 * step(.0, .22, -y - .02 + 0 * x) * 0)
    c = mix(c, C('#7d5a44'), front * .34 * step(-.075, -.13, y) + .3 * step(.11, .17, x) * step(-.03, -.1, y) * step(-.1, -.05, q[..., 2] - .02))  # shaved shadow
    c = mix(c, C('#d9603f'), .42 * np.exp(-((x - .115) / .042) ** 2 - ((y + .062) / .032) ** 2))
    c = mix(c, C('#d2683e'), .5 * front * np.exp(-(x / .045) ** 2 - ((y + .036) / .036) ** 2) * step(-.2, -.23, q[..., 2]))
    c = mix(c, C(SKIN_DARK), .85 * front * np.exp(-((x - .017) / .009) ** 2 - ((y + .068) / .005) ** 2))
    c = mix(c, C(SKIN_DARK), .45 * front * line(np.hypot((x - .08) / 1.1, y - .036) - .064, .012))
    c = mix(c, C(HAIR), step(.006, -.006, .184 - x) * step(-.085, -.075, y) * step(.02, -.01, q[..., 2]) * step(-.15, -.14, q[..., 2]))  # sideburns
    return c * (1 + .025 * wobble(q[..., 0], y, 41, 30))[..., None]


R.add('head', head_at, head_col, 16, 12, closed=False, sharp=1.0)

# Helmet: painted shell, rubber edge, stripes, star and his name on the back
HM, HR = H + [0, .03, .014], np.array([.268, .278, .254])


def helmet_edge(a):
    f = np.abs((a + math.pi) % TAU - math.pi)
    return np.radians(33 - 72 * step(.72, 1.42, f))


def shell(a, e, off=0.0):
    r = HR + np.asarray(off)[..., None]
    return HM + vec(np.cos(e) * np.sin(a), np.sin(e), -np.cos(e) * np.cos(a)) * r


HV = ([0, .03, .06, .11, .13, 1], [-.066, .004, .012, .010, 0, 0])


def helmet(u, v):
    a = TAU * u
    lo = helmet_edge(a)
    k = np.clip((v - .02) / .98, 0, 1)
    return shell(a, lo + (math.pi / 2 - lo) * k, key(v, *HV))


HORN = None


def helmet_col(u, v, p, s, h):
    global HORN
    q = p - HM
    x, y = q[..., 0], q[..., 1]
    c = mix(fill('#f26a0c', u), C('#ff9a2e'), step(-.1, .24, y))
    top = (q[..., 2] < .13) | (y > .2)
    for a, b, k in ((.052, .012, CREAM), (.052, .009, WHITE)):
        c = mix(c, C(k), step(b + .013, b + .011, np.abs(np.abs(x) - a + .012)) * top)
    c = mix(c, C('#c8102e'), step(.0115, .0095, np.abs(x)) * top)
    back = q[..., 2] > .05
    sx = x
    c = mix(c, C(INK), back * star(sx, y - .098, .083, -math.pi / 2 * -3))
    c = mix(c, C(GOLD), back * star(sx, y - .098, .07, -math.pi / 2 * -3))
    c = mix(c, C('#ffe27a'), back * star(sx, y - .098, .036, -math.pi / 2 * -3))
    plate = box2(sx, y + .045, .112, .043, .016)
    c = mix(c, C(INK), back * step(.001, -.001, plate))
    c = mix(c, C(CREAM), back * step(.001, -.001, plate + .006))
    c = mix(c, C('#c8102e'), back * K.lettering('RAJU', sx, y + .045, .056))
    c = mix(c, C('#ffe9c8'), .5 * np.exp(-((x + .1) / .05) ** 2 - ((y - .17) / .03) ** 2) * (q[..., 2] < 0))
    return mix(c, C('#241a26'), step(.124, .12, v))


R.add('head', helmet, helmet_col, 26, [0, .035, .1, .13, .26, .4, .54, .68, .82, .92, 1], gloss=True, sharp=1.0,
      bump=lambda u, v, p, s, h: .0015 * step(.124, .13, v) * ((np.abs(np.abs(p[..., 0]) - .04) < .023)))


def peak(u, v):
    a = -.82 + 1.64 * v
    w = np.cos(v * math.pi - math.pi / 2) ** .55
    root = shell(a, np.radians(35), .008)
    c, s = np.cos(TAU * u), np.sin(TAU * u)
    return root + vec(np.sin(a), -.18, -np.cos(a)) * ((.045 + .058 * c) * w)[..., None] + vec(0, 1, 0) * (.011 * s * w + .004)[..., None]


R.add('head', peak, lambda u, v, p, s, h: mix(fill('#2e2233', u), C('#5a4763'), .7 * line(np.cos(TAU * u) - .85, .1)), [0, .25, .5, .75, 1], [0, .06, .16, .27, .38, .5, .62, .73, .84, .94, 1], gloss=True, sharp=.7)
for sg, tw in ((1, 'head'),):  # chin strap with a buckle
    pts = np.array([(.216, -.045, -.035), (.196, -.125, -.075), (.128, -.215, -.112), (.05, -.252, -.118), (0, -.256, -.12)]) + H
    R.add('head', tube(pts, [.017] * 5, flat=.42, side=(0, .3, 1)), lambda u, v, p, s, h: mix(fill('#2a2028', u), C(GOLD), step(.02, .016, np.abs(v - .42)) + .5 * stitch(h, np.abs(u - .25) - .02, .02)), 4, 5, twin='head', sharp=.7)
R.add('head', lambda u, v: H + [.222, -.02, -.03] + ball((0, 0, 0), (.022, .022, .012), yaw=-1.35)(u, v), GOLD, 7, [0, .5, .75, 1], gloss=True, twin='head', sharp=.5)


# ================= Faces =================
def iris(look, size, spiral=False, vein=0.0):
    def col(u, v, p, s, h):
        t = np.pi * (1 - v)
        x, y = np.sin(t) * np.cos(TAU * u) - look[0], np.sin(t) * np.sin(TAU * u) - look[1]
        r = np.hypot(x, y)
        c = mix(fill('#fffdf6', u), C('#d9c3b4'), .55 * step(.72, 1.0, np.hypot(x + look[0], y + look[1])))
        if spiral:
            a = np.arctan2(y, x)
            return mix(c, C(INK), step(.25, .45, np.sin(a - r * 21)) * step(.83, .76, r))
        c = mix(c, C('#3a1c10'), step(size + .02, size - .02, r))
        c = mix(c, C('#8a4a20'), step(size - .07, size - .11, r))
        c = mix(c, C('#c67a35'), .7 * step(size - .08, size - .2, r) * step(.1, -.35 * size, y))
        c = mix(c, C('#120a0c'), step(size * .56 + .02, size * .56 - .02, r))
        c = mix(c, C(WHITE), step(.03, -.01, np.hypot(x - size * .38, y - size * .42) - size * .27) + .7 * step(.03, -.01, np.hypot(x + size * .36, y + size * .4) - size * .12))
        return c
    return col


def eye(face, sg, r, look=(0, 0), size=.5, lid=None, tilt=0.0, low=None, spiral=False):
    c = on_head(sg * max(.079, r * 1.04), .036, -.02 + max(0, r - .064) * .9).reshape(3)  # bigger eyes sit further forward
    deep = .046 * max(1, r / .064)
    yaw = -sg * .26
    e = ball(c, (r * .95, r, deep), yaw)
    # u runs anticlockwise seen from +z, so flip x for the left/right look
    R.add('face_' + face, e, iris((look[0], look[1]), size, spiral), 15, [.44, .6, .78, 1], gloss=True, sharp=1.5)

    def lid_fn(amount, up):
        def fn(u, v):
            a = -.12 + (math.pi + .24) * (1 - u)  # over the top from one corner to the other
            open_ = math.asin(max(-1, min(1, 1 - amount)))  # amount: how far down the eye it reaches, 1 is halfway
            f = open_ + (math.pi * .56 - open_) * (1 - v)  # v = 1 is the lid edge
            x, y, z = np.cos(a) * 1.0, np.sin(a), 0
            th = f
            px, py, pz = np.cos(a), np.sin(a) * np.sin(th), -np.sin(a) * np.cos(th)
            k = 1.09 + .035 * step(.6, 1, v)
            px, py, pz = px * r * .95 * k, py * r * k, pz * deep * k - .001
            t = tilt * sg
            px, py = px * math.cos(t) - py * math.sin(t), px * math.sin(t) + py * math.cos(t)
            if not up:
                py = -py
            return c + vec(px * math.cos(yaw) + pz * math.sin(yaw), py, -px * math.sin(yaw) + pz * math.cos(yaw))
        return fn
    lash = lambda u, v, p, s, h: mix(mix(fill('#a5623a', u), C(SKIN_DARK), .5 * line(v - .45, .08)), C(HAIR), step(.84, .9, v))
    if lid is not None:
        R.add('face_' + face, lid_fn(lid, True), lash, 9, [0, .5, .85, 1], closed=False, about=c, sharp=1.0)
    if low is not None:
        R.add('face_' + face, lid_fn(low, False), '#a5623a', 9, [0, .55, 1], closed=False, about=c, sharp=.6)


hairs = lambda u, v, p, s, h: mix(fill(HAIR, u), C('#5a3f45'), .75 * step(.55, 1, np.sin(TAU * u * 7 + 3 * np.sin(v * 9))) * step(0, .2, np.sin(np.pi * v)))
hair_bump = lambda u, v, p, s, h: .0022 * np.sin(TAU * u * 7 + 3 * np.sin(v * 9))


def strip(face, pts, radii, color=hairs, bump=hair_bump, cols=6, rows=6, lift=.014, flat=.8, sharp=1.0, twin=None):
    p = np.array([on_head(x, y, lift).reshape(3) for x, y in pts])
    R.add('face_' + face, tube(p, radii, flat=flat, side=(0, 1, .2)), color, cols, rows, bump=bump, sharp=sharp, twin=twin)


def brows(face, l, r, th=.021):
    for sg, (i, m, o) in ((-1, l), (1, r)):
        strip(face, [(sg * .022, i), (sg * .06, (i + m) / 2 + .002), (sg * .1, m), (sg * .155, o)], [.004, th, th * .95, .002], rows=6, cols=6, lift=.02 if m < .14 else .03)


def moustache(face, pts, radii):
    strip(face, pts, radii, twin='face_' + face, rows=9, cols=6, lift=.016, flat=.85)


lip = lambda u, v, p, s, h: mix(fill(LIP, u), C('#c06a55'), .5 * step(0, 1, np.sin(TAU * u)))



def open_mouth(face, x0, x1, mid, tall, color, cols=12):
    """A flat open mouth lying on the face. mid(u) is its centre line, tall(u) its opening."""
    def fn(u, v):
        x = x0 + (x1 - x0) * u
        return on_head(x, mid(u) + (v - .5) * tall(u), .007 + .007 * np.sin(np.pi * v) * np.sin(np.pi * u))
    R.add('face_' + face, fn, color, cols, 4, closed=False, about=H, sharp=1.5)


def teeth_col(rows, gap=.021, wave=0.0):
    def col(u, v, p, s, h):
        e = np.minimum(v, 1 - v) * step(0, .16, u) * step(1, .84, u)
        c = mix(fill('#fffaf0', u), C('#d8c6b4'), .4 * step(.75, 1, v))
        c = mix(c, C('#a58e80'), .75 * line(((p[..., 0] / gap + .5) % 1 - .5) * gap, .0014))
        if rows == 2:
            c = mix(c, C('#4a1018'), line(v - .5 - wave * np.sin(u * TAU * 4), .055))
        return mix(c, C('#3d0f16'), step(.15, .1, e))
    return col


# Calm: half-closed lids, one eyebrow up, a crooked grin with teeth
eye('calm', -1, .062, (.1, -.04), .54, lid=.74, tilt=.12, low=.3)
eye('calm', 1, .064, (.1, -.04), .54, lid=.42, tilt=.1, low=.3)
brows('calm', (.09, .108, .086), (.112, .158, .136))
moustache('calm', [(.002, -.082), (.03, -.086), (.07, -.097), (.11, -.088), (.14, -.056), (.145, -.022), (.126, -.01)], [.012, .025, .025, .018, .011, .006, .0])
open_mouth('calm', -.05, .096, lambda u: -.158 + .052 * u ** 1.6, lambda u: .003 + .05 * np.sin(np.pi * u ** .75) ** .8, teeth_col(1))

# Worried: huge eyes, brows pinched up, drooping moustache, gritted teeth, sweat flying
for sg in (-1, 1):
    eye('worried', sg, .078, (.0, .06), .34)
brows('worried', (.163, .14, .092), (.163, .14, .092), .025)
moustache('worried', [(.002, -.076), (.03, -.08), (.07, -.1), (.104, -.13), (.122, -.168), (.122, -.194)], [.012, .023, .023, .017, .01, .0])
open_mouth('worried', -.078, .078, lambda u: -.163 + .012 * np.cos(u * TAU * 2), lambda u: .006 + .058 * np.sin(np.pi * u) ** .45, teeth_col(2, .023, .1), 13)
sweat = lambda u, v, p, s, h: mix(fill('#4dbdf5', u), C('#e8fbff'), step(.2, .8, np.sin(TAU * u - .8) * .5 + .5 * v))
for x, y, k in ((-.166, -.03, 1.35), (.168, .01, 1.1)):
    d = on_head(x, y, .014).reshape(3)
    R.add('face_worried', tube([d + [0, .034 * k, .006], d + [0, .012 * k, 0], d + [0, -.008 * k, 0], d + [0, -.022 * k, 0]], [0, .008 * k, .015 * k, 0]), sweat, 9, 6, gloss=True, sharp=.8)

# Screaming: eyes popping, mouth as wide as it goes, moustache flying
for sg in (-1, 1):
    eye('scream', sg, .09, (0, 0), .22)
brows('scream', (.142, .163, .136), (.142, .163, .136), .024)
moustache('scream', [(.002, -.066), (.032, -.064), (.074, -.058), (.116, -.03), (.15, .012), (.154, .05)], [.012, .022, .022, .016, .009, .0])
MC, MR = on_head(0, -.158).reshape(3) + [0, 0, .008], np.array([.098, .1, .05])


def big_mouth(u, v):
    """Lips round the outside, then the surface folds back inside the mouth."""
    r = key(v, [0, .16, .3, .42, .7, 1], [1.08, 1.06, 1.0, .93, .6, 0])
    z = key(v, [0, .16, .3, .42, .7, 1], [.03, -.028, -.04, -.012, .012, .016])
    x, y = np.cos(TAU * u), np.sin(TAU * u)
    y = np.where(y > 0, y * .78, y * 1.08)
    lean = .16 * (y * MR[1] * r)
    return MC + vec(x * MR[0] * r * (1 - .1 * y), y * MR[1] * r, z - lean)


R.add('face_scream', big_mouth, lambda u, v, p, s, h: mix(mix(fill(LIP, u), C('#6e0f1c'), step(.36, .43, v)), C('#26040a'), step(.5, .8, v)), 18, [0, .16, .3, .42, .7, 1], sharp=.8, flip=True)
teeth = lambda u, v, p, s, h: mix(fill('#fffaf0', u), C('#b9a798'), .8 * line(((p[..., 0] / .026 + .5) % 1 - .5) * .026, .0016))
R.add('face_scream', lambda u, v: MC + vec((u - .5) * .152, .066 - .04 * v - .034 * (2 * (u - .5)) ** 2, -.03 + .024 * (2 * (u - .5)) ** 2 - .008 * np.sin(np.pi * v)), teeth, 9, 2, closed=False, flip=False, gloss=True)
tong = lambda u, v, p, s, h: mix(fill('#ea5f6c', u), C('#a92f42'), .7 * line(p[..., 0], .004))
R.add('face_scream', lambda u, v: MC + [0, -.06, -.013] + ball((0, 0, 0), (.06, .036, .024))(u, v), tong, 13, [0, .5, .75, 1], sharp=.7)

# Dazed: spiral eyes, one lid drooping, tongue out
for sg in (-1, 1):
    eye('dazed', sg, .08, (0, 0), .5, lid=.12 if sg > 0 else .55, tilt=-.15, spiral=True)
brows('dazed', (.126, .15, .142), (.16, .14, .096))
moustache('dazed', [(.002, -.08), (.03, -.082), (.07, -.09), (.108, -.114), (.134, -.148), (.152, -.15)], [.012, .024, .023, .016, .01, .0])
open_mouth('dazed', -.062, .076, lambda u: -.15 + .01 * np.sin(u * TAU * 1.5), lambda u: .004 + .036 * np.sin(np.pi * u) ** .6, lambda u, v, p, s, h: mix(fill('#3d0f16', u), C(LIP), step(.2, .08, np.minimum(v, 1 - v) * step(0, .16, u) * step(1, .84, u))))
t0 = on_head(.034, -.15, .006).reshape(3)
R.add('face_dazed', tube([t0 + [0, .004, .008], t0 + [.002, -.004, -.014], t0 + [.006, -.04, -.026], t0 + [.01, -.078, -.02], t0 + [.01, -.086, -.012]], [.02, .025, .031, .025, 0], flat=.4),
      lambda u, v, p, s, h: mix(fill('#ea5f6c', u), C('#a92f42'), .7 * line(p[..., 0] - t0[0] - .008 * v - .001, .003)), 11, 6, sharp=.8)


# ================= Gamcha =================
def gamcha(s, h, width):
    """Woven red and cream check with solid borders."""
    a, b = (s / .026) % 1, (h / .026) % 1
    c = fill(RED, s)
    c = mix(c, C('#f6b9a4'), .75 * (a < .4))
    c = mix(c, C('#f6b9a4'), .75 * (b < .4))
    c = mix(c, C(CREAM), .95 * (a < .4) * (b < .4))
    e = width / 2 - np.abs(s)
    c = mix(c, C('#a3101f'), step(.017, .015, e))
    c = mix(c, C(CREAM), step(.0035, .0015, np.abs(e - .021)))
    return c * (1 + .05 * K.grain(np.shape(s), 3))[..., None]


def wrap(u, v):
    a = TAU * v
    c = vec(.112 * np.sin(a), .318 - .024 * np.cos(a), -.03 - .112 * np.cos(a))
    out = unit(vec(np.sin(a), 0, -np.cos(a)))
    r = .036 + .005 * np.sin(a * 3 + 1)
    return c + out * (r * np.cos(TAU * u))[..., None] + vec(0, 1, 0) * (r * 1.05 * np.sin(TAU * u))[..., None]


R.add('chest', wrap, lambda u, v, p, s, h: gamcha(s, h, 9), 7, 15, bump=lambda u, v, p, s, h: .0055 * np.sin(TAU * u * 3 + 5 * np.sin(TAU * v * 2)) + .002 * np.sin(TAU * u * 7 + 9 * v))
KN = np.array([-.115, .31, .07])
MID = KN + [-.145, .03, .165]
R.part('scarf_1', KN, 'chest')
R.part('scarf_2', MID, 'scarf_1')
R.add('scarf_1', lambda u, v: KN + ball((0, 0, 0), (.05, .046, .042), yaw=.6)(u, v), lambda u, v, p, s, h: gamcha(s, h + .01, 9), 8, 5, bump=lambda u, v, p, s, h: .005 * np.sin(TAU * u * 4 + v * 5), sharp=.8)


def cloth(path, wide, waves, ph):
    """Thin two-sided cloth: u goes round it, v along it."""
    path = np.asarray(path, float)
    at = np.linspace(0, 1, len(path))
    across = unit(np.array([.25, 1, .22]))

    def fn(u, v):
        x = np.where(u < .5, u * 4 - 1, 3 - u * 4)
        side = np.where(u < .5, 1.0, -1.0) * step(0, .06, .5 - np.abs(x) / 2)
        p, d = key(v, at, path), unit(key(np.clip(v + .02, 0, 1), at, path) - key(np.clip(v - .02, 0, 1), at, path))
        n = unit(np.cross(d, np.broadcast_to(across, d.shape)))
        w = key(v, at, wide)
        crease = .017 * np.sin(x * 2.6 + v * waves + ph) * step(0, .5, w / .08)
        return p + across * (x * w)[..., None] + n * (crease + side * .0035)[..., None]
    return fn


def tail_col(hem):
    def col(u, v, p, s, h):
        x = np.where(u < .5, u * 4 - 1, 3 - u * 4)
        c = gamcha(x * .09, h, .18)
        return mix(c, C('#a3101f'), step(.9, .91, v) * step(.97, .96, v)) if hem else c
    return col


LU = [0, .125, .25, .375, .5, .625, .75, .875, 1]
soft = lambda u, v, p, s, h: .003 * np.sin((np.where(u < .5, u, 1 - u)) * 34 + h * 25) + .0006 * wobble(s, h, 8, 60)
R.add('scarf_1', cloth([KN + [.0, 0, 0], KN + [-.035, .022, .035], KN + [-.09, .034, .1], MID + [-.014, -.004, .02]], [.022, .045, .075, .088], 2, 0), tail_col(False), LU, 4, bump=soft)
T = [MID, MID + [-.055, -.018, .08], MID + [-.115, .004, .155], MID + [-.17, .05, .215], MID + [-.235, .062, .29]]
R.add('scarf_2', cloth(T, [.088, .092, .095, .097, .1], 5, 2), tail_col(True), LU, 6, bump=soft)
ax = unit(np.array([.25, 1, .22]))
for k in range(6):
    q = T[-1] + ax * .094 * (k / 5 * 2 - 1)
    R.add('scarf_2', tube([q + [.012, 0, -.012], q + [-.012, .002, .016], q + [-.034, .008 * math.sin(k * 2), .044]], [.009, .011, 0]),
          lambda u, v, p, s, h: mix(fill(CREAM, u), C(RED), step(.3, .28, v)), 4, 2, sharp=.4)

if __name__ == '__main__':
    K.clear()
    R.build(pathlib.Path(tempfile.gettempdir()) / 'ek-scooter-paint')
    R.export(HERE.parent / 'models' / 'raju.glb')
