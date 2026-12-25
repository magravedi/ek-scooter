"""Chotu, the smallest. Stands in front of Raju and wears a cooking pot, because nobody had a second helmet.
Run: blender --background --python blender/chotu.py     writes models/chotu.glb
"""
import math
import pathlib
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import numpy as np
import friendkit as F
import surfkit as K
from surfkit import C, TAU, ball, box2, capsule, carve, disc, ellipsoid, fill, join, key, line, mix, seg_dist, step, stitch, tube, unit, vec, wobble

YELLOW, YELLOW_DARK, BLUE, BLUE_DARK, CREAM, INK = '#ffc41f', '#d98a08', '#2459c4', '#173a86', '#fff6dc', '#2b1230'
PURPLE, PURPLE_DARK, PURPLE_LIGHT = '#7d2a86', '#531a5c', '#a552ad'

# Stands on the footboard, so the soles are .62 below the middle
S = F.Friend('chotu', shoulder=(.142, .098, -.01), upper=.2, fore=.255, waist=(0, -.2, .0), neck=(0, .2, -.01), head=(0, .347, -.02), hk=.83,
             skin='#b06c3d', warm='#c0613c', dark='#7b4426', lip='#9a4536', hair='#1b1218', lid='#955530')
R = S.R

# ================= Cricket shirt, two sizes too big =================
T = F.Torso([(-.36, .128, .098, .0), (-.24, .125, .1, .0), (-.1, .122, .096, .0), (.02, .13, .094, -.004), (.09, .142, .09, -.006), (.135, .134, .08, -.006), (.17, .09, .062, -.006), (.2, .058, .05, -.006)], n=2.4)
HEM = -.335
SY = ([0, .04, .07, .3, .6, .82, 1], [HEM + .02, HEM, HEM + .002, -.2, -.02, .1, .183])


def jersey(u, v):
    a, y = TAU * u, key(v, *SY)
    low = step(.0, HEM, y)
    off = .02 + .034 * low + .012 * low * np.sin(a * 6 + 1.3 * np.sin(a * 2)) + .012 * np.exp(-((y + .13) / .05) ** 2)
    off = off * key(v, [0, .04, .85, 1], [.35, 1, 1, .35])
    p = T(a, y, off)
    return p + vec(0, .012 * low * np.sin(a * 3 + 1), 0)


def number(x, y, high):
    """10, as on every street cricket shirt."""
    return K.lettering('10', x, y, high)


def jersey_col(u, v, p, s, h):
    a, y = TAU * u, p[..., 1]
    b, f, back = T.back(a), T.front(a), np.abs(a - math.pi) < math.pi / 2
    c = fill(YELLOW, u) * (1 + .03 * K.grain(np.shape(u)) + .05 * wobble(b, y, 2, 30))[..., None]
    c = c * (1 - .05 * (np.sin(b * TAU / .009) * np.sin(y * TAU / .009) > .3))[..., None]  # net cloth
    side = np.abs(np.abs(b) - T.L[-1] / 4)
    c = mix(c, C(BLUE), step(.026, .0245, side))
    c = mix(c, C(CREAM), line(side - .031, .0028))
    c = mix(c, C(BLUE), step(.0, .002, y - (.118 - .2 * f * f)) * ~back)  # blue yoke
    c = mix(c, C(BLUE), step(.0, .002, y - (.128 - .1 * b * b)) * back)
    c = mix(c, C(CREAM), line(y - np.where(back, .124 - .1 * b * b, .114 - .2 * f * f), .0026))
    for x, on, yy, k in ((f, ~back, -.02, .1), (b, back, -.065, .15)):
        m = np.clip(sum(number(x + dx, yy * -1 + y + dy, k) for dx in (-.005, 0, .005) for dy in (-.005, 0, .005)), 0, 1)
        c = mix(c, C(CREAM), on * m)
        c = mix(c, C(BLUE), on * number(x, y - yy, k))
    m = np.clip(sum(K.lettering('CHOTU', b + dx, y - .068 + dy, .042) for dx in (-.0015, .0015) for dy in (-.0015, .0015)), 0, 1)
    c = mix(c, C('#d3202e'), back * m)
    c = mix(c, C(YELLOW_DARK), .85 * stitch(s, y - HEM - .02 - .012 * np.sin(a * 3 + 1), .012))
    # Dusty from fielding, one fresh mango stain
    c = mix(c, C('#b98a4a'), .35 * step(.1, .9, wobble(b, y, 14, 16)) * step(-.12, -.3, y))
    return mix(c, C('#e8701a'), ~back * .75 * step(.05, -.35, np.hypot((f - .06) / .022, (y + .16) / .028) - 1 + .25 * wobble(f, y, 5, 120)))


def jersey_bump(u, v, p, s, h):
    a, y = TAU * u, p[..., 1]
    b = T.back(a)
    B = np.abs(b)
    f = np.abs(T.front(a))
    z = .0008 * wobble(b, y, 6, 50) + .0025 * step(HEM + .026, HEM + .02, y)
    z = z + F.folds(B, y, [[(.17, .07), (.11, .03), (.05, .02)], [(.17, .03), (.12, -.03), (.06, -.06)], [(.2, -.05), (.13, -.1), (.05, -.12)], [(.19, -.12), (.12, -.17), (.04, -.19)], [(.18, -.2), (.13, -.25), (.08, -.31)]], .011, .0065)
    z = z + F.folds(f, y, [[(.12, .06), (.09, .0), (.05, -.03)], [(.14, -.02), (.09, -.08), (.02, -.1)], [(.15, -.11), (.09, -.16), (.0, -.17)], [(.12, -.2), (.08, -.25), (.05, -.31)]], .011, .006)
    return z - .003 * line(np.abs(B - T.L[-1] / 4), .004)


R.add('chest', jersey, jersey_col, 16, [0, .04, .12, .24, .38, .52, .66, .8, .9, 1], bump=jersey_bump, sharp=1.9,
      sway=F.flutter(lambda a, p: step(-.04, HEM, p[..., 1]) ** 1.3 * (.35 + .65 * step(.6, 2.0, np.abs(a))), .0, .04))
rib = lambda u, v, p, s, h: mix(fill(BLUE, u) * (1 - .12 * (np.sin(s * TAU / .009) > 0))[..., None], C(CREAM), line(v - .5, .09))
R.add('chest', lambda u, v: vec((.073 + .012 * np.cos(TAU * v)) * np.sin(TAU * u), .176 + .012 * np.sin(TAU * v) - .02 * np.cos(TAU * u) * (np.cos(TAU * u) > 0), -.01 - (.066 + .012 * np.cos(TAU * v)) * np.cos(TAU * u)), rib, 13, 4, about=None, sharp=.8, flip=False)
R.add('chest', tube([(0, .13, -.008), (0, .19, -.012), (0, .25, -.014)], [.056, .05, .05]), S.skin, 9, 2, sharp=.4)
# Black thread with a small tiger-claw locket against the evil eye
R.add('chest', lambda u, v: vec(.058 * np.sin(TAU * u), .19 - .045 * np.cos(TAU * u) ** 3 * (np.cos(TAU * u) > 0), -.014 - (.056 + .024 * (np.cos(TAU * u) > 0) * np.cos(TAU * u)) * np.cos(TAU * u)) + .004 * vec(np.sin(TAU * u) * np.cos(TAU * v), np.sin(TAU * v), -np.cos(TAU * u) * np.cos(TAU * v)), '#1a1216', 12, 3, sharp=.4, flip=False)
R.add('chest', ball((0, .136, -.103), (.013, .017, .009)), lambda u, v, p, s, h: mix(fill('#f0ab1f', u), C(CREAM), step(.009, .006, np.hypot(p[..., 0], p[..., 1] - .133))), 8, [0, .5, .75, 1], gloss=True, sharp=1.2)

# ================= Shorts, legs and chappals =================
KNEE, ANKLE = np.array([.094, -.452, -.022]), np.array([.1, -.565, .012])
legs = tube([(.06, -.26, .0), (.078, -.32, -.004), (.09, -.395, -.012), (.094, -.443, -.018), (.094, -.448, -.018), (.093, -.425, -.017)], [.074, .083, .083, .087, .083, .058], at=[0, .3, .65, .93, .965, 1])


def shorts_col(u, v, p, s, h):
    side = np.abs(((u + .5) % 1) - .5) * .5
    c = fill(PURPLE, u) * (1 + .05 * wobble(s, h, 3, 40) + .03 * K.grain(np.shape(u)))[..., None]
    c = mix(c, C(CREAM), step(.014, .0125, side))
    c = mix(c, C('#e8257a'), step(.006, .0045, side))
    c = mix(c, C(PURPLE_LIGHT), .9 * stitch(s, (v - .86) * .24, .013) * (side > .016))
    return mix(c, C(PURPLE_DARK), .6 * line(np.abs(u - .5) * .5, .003) + step(.95, .97, v))


R.add('body', legs, shorts_col, 11, [0, .22, .45, .7, .93, .965, 1], twin='body', sharp=1.2,
      bump=lambda u, v, p, s, h: .0007 * wobble(s, h, 9, 60) + F.folds(s, h, [[(-.2, .04), (-.1, .07), (.0, .06)], [(.02, .08), (.1, .12), (.2, .1)], [(-.15, .13), (-.05, .16), (.05, .15)], [(.08, .03), (.15, .06), (.22, .05)]], .011, .006) - .002 * line((v - .9) * .24, .003))
R.add('body', lambda u, v: T(TAU * u, -.34 + .1 * v, key(v, [0, .3, 1], [-.05, .0, .004])), PURPLE, 11, [0, .3, 1], sharp=.4)


def leg_col(u, v, p, s, h):
    c = fill(S.skin, u) * (1 + .03 * wobble(s, h, 31, 40))[..., None]
    front = p[..., 2] < KNEE[2]
    c = mix(c, C(S.dark), front * (.4 * line(np.hypot(p[..., 0] - KNEE[0], (p[..., 1] - KNEE[1] + .012) * .8) - .024, .006)))
    c = mix(c, C('#b98a5a'), .4 * step(.2, .9, wobble(s, h, 7, 60)) * step(-.46, -.56, p[..., 1]))  # street dust
    return c


R.add('body', tube([(.092, -.405, -.012), (.093, -.437, -.018), KNEE, (.095, -.48, -.012), (.098, -.515, .004), ANKLE, (.1, -.598, .014)], [.046, .047, .047, .04, .041, .029, .027]), leg_col, 10, [0, .2, .35, .5, .68, .86, 1], twin='body', sharp=.8)
# Sticking plaster, a cross on one knee
for t in (.7, -.7):
    q = np.array([.094, -.462, -.068])
    d, n = np.array([math.cos(t), math.sin(t), 0]), np.array([-math.sin(t), math.cos(t), 0])
    R.add('body', lambda u, v, d=d, n=n: q + d * ((v - .5) * .062)[..., None] + n * ((u - .5) * .019)[..., None] + vec(0, 0, .012 * (2 * v - 1) ** 2 + .002 * (t > 0) - .002),
          lambda u, v, p, s, h: mix(fill('#f3c59a', u), C('#c98f62'), .8 * (np.sin(u * 40) * np.sin(v * 60) > .55) * (np.abs(v - .5) > .2) + .3 * line(np.abs(v - .5) - .17, .02)), 1, 3, closed=False, flip=None, about=(.094, -.462, 0), sharp=1.0)
at = S.foot((.102, -.598, .014), yaw=-.12, k=.8, cols=9)
S.sole(at, .021, lambda u, v, q: mix(mix(fill('#f7f2e4', u), C('#c9d6ea'), .6 * (np.sin(q[..., 0] * 900) * np.sin(q[..., 2] * 900) > .4) * (v > .7)), C(BLUE), step(-.006, -.008, q[..., 1])), cols=12)
for sg in (-1, 1):
    R.add('body', lambda u, v, sg=sg: at(tube([(-.022, .004, -.142), (-.02 + sg * .004, .034, -.124), (sg * .03, .064, -.075), (sg * .05, .036, -.028), (sg * .051, .0, -.008)], [.007, .009, .0105, .0105, .008], flat=.6, side=(0, 0, 1))(u, v)), lambda u, v, p, s, h: mix(fill(BLUE, u), C('#7fa6f0'), .6 * line(u - .25, .08)), 5, 5, twin='body', sharp=.6)

# ================= Arms =================
P = S.P
SLEEVE = tube(np.array([(-.012, .056, 0), (-.01, .052, 0), (-.002, .034, 0), (.004, .0, 0), (.012, -.06, .002), (.016, -.125, .004), (.016, -.13, .004), (.014, -.1, .004)]) + P, [0, .026, .052, .064, .072, .08, .075, .05], at=[0, .03, .14, .36, .66, .94, .965, 1])


def sleeve_col(u, v, p, s, h):
    c = fill(BLUE, u) * (1 + .05 * wobble(s, h, 3, 40))[..., None]
    c = c * (1 - .06 * (np.sin(s * TAU / .009) * np.sin(h * TAU / .009) > .3))[..., None]
    c = mix(c, C(YELLOW), step(.7, .71, v) * step(.9, .89, v))
    c = mix(c, C(CREAM), line((v - .7) * .2, .0024) + line((v - .895) * .2, .0024))
    return mix(c, C(BLUE_DARK), step(.95, .97, v))


R.add('arm_r', SLEEVE, sleeve_col, 11, [0, .06, .18, .36, .55, .76, .94, .965, 1], twin='arm_l', sharp=1.3,
      bump=lambda u, v, p, s, h: .0007 * wobble(s, h, 21, 60) + F.folds(s, h, [[(-.17, .06), (-.09, .08), (.0, .07)], [(.02, .1), (.09, .12), (.17, .11)], [(-.13, .13), (-.05, .15), (.04, .14)]], .01, .006))
S.bare_arm(elbow=.036, belly=.038, wrist=.028, k=.72, cols=8, above=.12)
S.hands(k=.72, fat=1.05, cols=(9, 5, 5), sharp=.75)
W = S.wrist(.02, .72)
for sg, colors, y0 in ((1, ('#d3202e', '#ffc02a', '#d3202e'), 0), (-1, ('#ff8a1c', '#fff6dc', '#2f9e4a'), .004)):  # thread and a friendship band
    R.add('fore_r' if sg > 0 else 'fore_l', tube([W * [sg, 1, 1] + [0, y, 0] for y in (.012, .008, -.008, -.012)], [.026, .035, .035, .026], at=[0, .25, .75, 1]),
          lambda u, v, p, s, h, k=colors: mix(mix(fill(k[0], u), C(k[1]), np.sin(s * 300 + v * 9) > .2), C(k[2]), np.sin(s * 300 + v * 9 + 2.4) > .5), 9, [0, .3, .7, 1], sharp=.9)


# ================= Head =================
def skull(p):
    q = p.copy()
    q[..., 0] = np.abs(q[..., 0])
    d = join(ellipsoid(q, (0, .012, 0), (.217, .222, .2)), ellipsoid(q, (0, -.105, -.05), (.14, .108, .128)), .08)
    d = join(d, ellipsoid(q, (.108, -.078, -.132), (.064, .052, .05)), .04)
    d = join(d, ellipsoid(q, (0, -.19, -.135), (.042, .03, .034)), .03)
    d = carve(d, ellipsoid(q, (.08, .036, -.225), (.064, .058, .034)), .025)
    d = join(d, ellipsoid(q, (0, -.032, -.222), (.034, .03, .036)), .016)
    return join(d, ellipsoid(q, (.026, -.04, -.2), (.02, .016, .022)), .01)


S.skull(skull, S.skin_col(lambda c, q: mix(mix(c, C(S.dark), .55 * sum(disc(np.abs(q[..., 0]) - x, q[..., 1] - y, .0045, .003) for x, y in ((.085, -.055), (.112, -.045), (.1, -.075), (.13, -.066))) * (q[..., 2] < -.05)),
                                    C('#fffaf0'), .9 * step(.005, .003, np.abs(q[..., 1] + .118 + .1 * (q[..., 0] - .1))) * 0), nostril=.013, rosy=.5), cols=15, rows=11)
S.ear(x=.216, y=-.02, z=.0, r=(.028, .072, .056), turn=.75)
tri = lambda x: np.abs((x % 1) - .5) * 2
fringe = lambda a: np.radians(np.where(np.cos(a) > 0, 49, 49 - 69 * step(.05, -.35, np.cos(a))) - 8 * tri(a / TAU * 12 + .5) * (.45 + .55 * step(-.4, .3, np.cos(a))) - 34 * np.exp(-((np.sin(a) - 1 * np.sign(np.sin(a))) / .14) ** 2) * (np.cos(a) > -.1))
S.cap(lambda p: join(ellipsoid(p, (0, .02, .005), (.238, .236, .222)), ellipsoid(p, (0, -.06, .08), (.17, .12, .13)), .05), fringe, S.strands(), cols=26, rows=(0, .08, .3, .62, 1), top=1.05, sharp=.7,
      bump=lambda u, v, q, a, b: .004 * np.sin(TAU * u * 40 + 3 * np.sin(v * 5)))

# The pot: a steel patila, black from the stove, with two ring handles, tied on with string
TILT = (.13, -.07)
PC = np.array([.004, .178, .014])
POT = [(.2, .028), (.232, .004), (.29, .0), (.292, .009), (.252, .018), (.258, .05), (.262, .095), (.255, .135), (.236, .162), (.2, .172), (0, .176)]
pot_fn, pot_at = F.lathe(POT, PC, TILT)
rows = list(pot_at)


def pot_col(u, v, q, a, b):
    r, y = np.interp(v, pot_at, [x[0] for x in POT]), np.interp(v, pot_at, [x[1] for x in POT])
    k = TAU * u
    shine = .5 + .5 * np.sin(k * 2 + .6) * np.cos(k * 3 - 1)
    c = mix(fill('#8f9aa6', u), C('#e9eff2'), step(.25, .95, shine))
    c = mix(c, C('#5b6570'), .5 * step(.35, .0, shine))
    c = mix(c, C('#f8fbfc'), .8 * line(np.sin(k - .9) - .97, .03) * (y > .02))
    for yy in (.055, .122):
        c = mix(c, C('#5a646e'), .6 * line(y - yy, .003))
    soot = step(.105, .165, y + .02 * wobble(k * .3, y, 4, 9) + .012 * np.sin(k * 7))
    c = mix(c, C('#2a2226'), .9 * soot)
    c = mix(c, C('#6b4a35'), .5 * soot * step(.3, 1, wobble(q[..., 0], q[..., 2], 8, 26)))
    return mix(c, C('#d9e2e6'), .7 * (r > .275))


S.add('head', pot_fn, pot_col, 22, rows, gloss=True, sharp=1.0, bump=lambda u, v, q, a, b: -.006 * np.exp(-((((u - .62) + .5) % 1 - .5) / .035) ** 2 - ((v - .55) / .07) ** 2) - .004 * np.exp(-((((u - .85) + .5) % 1 - .5) / .025) ** 2 - ((v - .66) / .05) ** 2))
for sg in (-1, 1):
    y = .191 + sg * .034
    c0 = np.array([sg * .272, y, .006])

    def ring(u, v, c0=c0, sg=sg):
        k = -math.pi / 2 + math.pi * v * 1.0
        mid = c0 + vec(sg * .05 * np.cos(k), .008 * np.cos(k), .052 * np.sin(k))
        out = unit(vec(sg * np.cos(k), 0 * k, np.sin(k)))
        return mid + out * (.0105 * np.cos(TAU * u))[..., None] + vec(0, 1, 0) * (.0105 * np.sin(TAU * u))[..., None]
    S.add('head', ring, lambda u, v, q, a, b: mix(fill('#8f9aa6', u), C('#f4f8fa'), step(.2, .9, np.sin(TAU * u))), 6, 6, gloss=True, sharp=.5)
string = lambda u, v, q, a, b: mix(mix(fill('#d3202e', u), C('#ffc02a'), np.sin(b * 330 + TAU * u) > .2), C('#8a1020'), .4 * line(np.sin(b * 330 + TAU * u) - .2, .2))
for sg in (-1, 1):
    pts = np.array([(sg * .262, .178 + sg * .034, -.03), (sg * .23, -.0, -.05), (sg * .188, -.12, -.085), (sg * .11, -.196, -.112), (sg * .006, -.226, -.12)])
    S.add('head', tube(pts, [.0085] * 5), string, 5, 6, sharp=.6)
for sg in (-1, 1):  # a bow under the chin
    S.add('head', tube([(0, -.226, -.128), (sg * .03, -.212, -.142), (sg * .046, -.23, -.14), (sg * .024, -.24, -.134), (0, -.228, -.128)], [.006, .007, .0075, .007, .005]), string, 4, 6, sharp=.5)

# ================= Faces =================
gap = (-.013, .0125)
for sg in (-1, 1):
    S.eye('calm', sg, .069, (.06, .1), .56, lid=.24, tilt=.04, low=.12)
S.brows('calm', (.122, .138, .106), (.126, .146, .112), .017)
S.mouth('calm', -.086, .092, lambda u: -.128 - .034 * np.sin(np.pi * u) + .02 * (2 * u - 1) ** 2, lambda u: .004 + .064 * np.sin(np.pi * u) ** .7, F.mouth_col(1, .026, hole=gap), 13)

for sg in (-1, 1):
    S.eye('worried', sg, .083, (-.18, .14), .32)
S.brows('worried', (.164, .144, .096), (.164, .144, .096), .018)
S.mouth('worried', -.062, .062, lambda u: -.146 + .013 * np.sin(u * TAU * 1.5 + .4), lambda u: .005 + .046 * np.sin(np.pi * u) ** .5, F.mouth_col(2, .02, .12, hole=gap), 13)
S.sweat()

for sg in (-1, 1):
    S.eye('scream', sg, .092, (0, .02), .2)
S.brows('scream', (.142, .16, .134), (.142, .16, .134), .018)
S.shout(-.146, (.104, .106, .05), tooth=F.solid_teeth(.026, gap))

for sg in (-1, 1):
    S.eye('dazed', sg, .083, (0, 0), .5, lid=.5 if sg > 0 else .1, tilt=-.12, spiral=True)
S.brows('dazed', (.154, .136, .098), (.126, .148, .14), .017)
S.mouth('dazed', -.066, .066, lambda u: -.14 + .01 * np.sin(u * TAU * 1.5), lambda u: .004 + .036 * np.sin(np.pi * u) ** .6, lambda u, v, q, a, b: mix(fill('#3d0f16', u), C(S.lip), step(.2, .08, np.minimum(v, 1 - v) * step(0, .16, u) * step(1, .84, u))))
S.tongue('dazed', -.02, -.142, .85, -.012)

if __name__ == '__main__':
    F.finish(S, __file__)
