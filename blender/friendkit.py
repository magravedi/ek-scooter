"""Body parts shared by Chotu, Pinky and Bunty: head, faces, hands, legs, shoes and flying cloth.
Built the same way as raju.py, but every size is a number you can change. raju.py does not use this file.

Everything on the head is written in "face space": Raju's head size, middle of the head at (0, 0, 0).
Friend places it at `head` and scales it by `hk`, so one set of eyes fits every head.
"""
import math
import numpy as np
import surfkit as K
from surfkit import C, TAU, ball, capsule, carve, cast, ellipsoid, fill, join, key, line, mix, step, stitch, tube, unit, vec, wobble

INK, WHITE, GOLD, CREAM = '#2b1230', '#ffffff', '#ffc02a', '#fff3d6'
MIRROR = np.array([-1, 1, 1])


class Torso:
    """Cross-sections of a body: rows of (height, half width, half depth, middle in z)."""
    def __init__(s, rows, n=2.5, ring=0.0, loose=.03):
        s.Y, s.X, s.D, s.Z = np.array(rows, float).T
        s.n = n
        s.A = np.linspace(0, TAU, 721)
        q = s(s.A, np.full(721, ring), loose)
        s.L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))])

    def __call__(s, a, y, off=0.0):
        """a is the angle from the front, growing towards +x."""
        rx, rz, cz = key(y, s.Y, s.X) + off, key(y, s.Y, s.D) + off, key(y, s.Y, s.Z)
        q, c = np.sin(a), np.cos(a)
        return vec(np.sign(q) * np.abs(q) ** (2 / s.n) * rx, y, cz - np.sign(c) * np.abs(c) ** (2 / s.n) * rz)

    def back(s, a):
        """Metres of cloth from the middle of the back, reading left to right from behind."""
        return s.L[360] - np.interp(a, s.A, s.L)

    def front(s, a):
        """Metres of cloth from the middle of the front, reading left to right from the front."""
        q = np.interp(a, s.A, s.L)
        return np.where(a < math.pi, -q, s.L[-1] - q)


def folds(x, y, lines, width=.014, height=.008):
    return sum(K.fold(x, y, q, width, height) for q in lines)


def lathe(profile, centre=(0, 0, 0), tilt=(0, 0), squash=1.0):
    """Turned shape from (radius, height) corners. tilt leans it (sideways, forwards)."""
    pr = np.asarray(profile, float)
    at = np.linspace(0, 1, len(pr))
    cs, sn, cf, sf = math.cos(tilt[0]), math.sin(tilt[0]), math.cos(tilt[1]), math.sin(tilt[1])

    def fn(u, v):
        r, y = np.interp(v, at, pr[:, 0]), np.interp(v, at, pr[:, 1])
        x, z = r * np.cos(TAU * u), r * np.sin(TAU * u) * squash
        x, y = x * cs - y * sn, x * sn + y * cs
        y, z = y * cf - z * sf, y * sf + z * cf
        return np.asarray(centre) + vec(x, y, z)
    return fn, at


def slab(outline, y0, y1, rim=.004):
    """Flat sole: outline(angle) -> (x, z), between two heights. Use rows [0, .2, .4, .6, .8, 1]."""
    def fn(u, v):
        x, z = outline(TAU * u)
        k = np.interp(v, [0, .2, .4, .6, .8, 1], [0, .94, 1, 1, .94, 0])
        y = np.interp(v, [0, .2, .4, .6, .8, 1], [y0, y0, y0 + rim, y1 - rim, y1, y1])
        cx, cz = np.mean(outline(np.linspace(0, TAU, 60, endpoint=False)), axis=1)
        return vec(cx + (x - cx) * k, y, cz + (z - cz) * k)
    return fn


def cloth(path, wide, waves=3.0, ph=0.0, across=(.25, 1, .22), deep=.017):
    """Thin two-sided flying cloth: u goes round it, v along it."""
    path = np.asarray(path, float)
    at = np.linspace(0, 1, len(path))
    across = unit(np.array(across, float))

    def fn(u, v):
        x = np.where(u < .5, u * 4 - 1, 3 - u * 4)
        side = np.where(u < .5, 1.0, -1.0) * step(0, .06, .5 - np.abs(x) / 2)
        p, d = key(v, at, path), unit(key(np.clip(v + .02, 0, 1), at, path) - key(np.clip(v - .02, 0, 1), at, path))
        n = unit(np.cross(d, np.broadcast_to(across, d.shape)))
        w = key(v, at, wide)
        crease = deep * np.sin(x * 2.6 + v * waves + ph) * step(0, .5, w / .08)
        return p + across * (x * w)[..., None] + n * (crease + side * .0035)[..., None]
    return fn


CLOTH_U = [0, .125, .25, .375, .5, .625, .75, .875, 1]
cloth_x = lambda u: np.where(u < .5, u * 4 - 1, 3 - u * 4)  # -1 to 1 across the cloth


def solid_teeth(gap=.026, hole=None):
    """hole: (x, half width) of a missing tooth."""
    def col(u, v, q, s, h):
        c = mix(fill('#fffaf0', u), C('#b9a798'), .8 * line(((q[..., 0] / gap + .5) % 1 - .5) * gap, .0016))
        return c if hole is None else mix(c, C('#26040a'), step(hole[1] + .001, hole[1] - .001, np.abs(q[..., 0] - hole[0])))
    return col


def mouth_col(rows=1, gap=.021, wave=0.0, edge='#3d0f16', rim=.13, hole=None, lipstick=None):
    """Teeth between lips. lipstick paints a thick coloured edge."""
    def col(u, v, q, s, h):
        e = np.minimum(v, 1 - v) * step(0, .16, u) * step(1, .84, u)
        c = solid_teeth(gap, hole)(u, v, q, s, h)
        if rows == 2:
            c = mix(c, C('#4a1018'), line(v - .5 - wave * np.sin(u * TAU * 4), .055))
        c = mix(c, C(edge), step(rim + .03, rim - .02, e))
        if lipstick:
            c = mix(c, C(lipstick), step(rim - .01, rim - .05, e))
            c = mix(c, C(WHITE), .35 * step(rim - .05, rim - .09, e) * line(v - .87, .04) * line(u - .5, .16))
        return c
    return col


class Friend:
    def __init__(s, name, shoulder, upper, fore, waist, neck, head, hk, skin, warm, dark, lip, hair, lid):
        s.R = R = K.Character(name)
        s.P, s.upper, s.fore, s.H, s.hk = np.array(shoulder, float), upper, fore, np.array(head, float), hk
        s.E = s.P - [0, upper, 0]
        s.skin, s.warm, s.dark, s.lip, s.hair, s.lid = skin, warm, dark, lip, hair, lid
        R.part('body')
        R.part('chest', waist)
        for n, m in (('l', MIRROR), ('r', 1)):
            R.part('arm_' + n, s.P * m, 'chest', group='arm')
            R.part('fore_' + n, s.E * m, 'arm_' + n, group='arm')
        R.part('head', neck, 'chest')
        for f in K.FACES:
            R.part('face_' + f, neck, 'head')

    # ================= Arms: straight down here, friends.js bends them =================
    def bare_arm(s, elbow=.06, belly=.067, wrist=.042, k=1.0, cols=9, above=.15, sharp=.5):
        """Skin from the sleeve to the wrist. k is the size of the hand that follows."""
        R, E, e = s.R, s.E, elbow / .061
        far = s.fore - .09 * k
        tone = lambda u, v, p, a, b: fill(s.skin, u) * (1 + .03 * wobble(a, b, 31, 40))[..., None]
        R.add('arm_r', tube(E + [(.004, above, .004), (0, .05, 0), (0, 0, 0), (0, -.04 * e, 0), (0, -.058 * e, 0)], [elbow * .98, elbow, elbow * .98, elbow * .7, 0]), s.skin, cols, 4, twin='arm_l', sharp=.35, ao=.35)
        y = [.058 * e, .04 * e, 0, -.26 * far, -.52 * far, -.75 * far, -.91 * far, -far]
        R.add('fore_r', tube(E + np.array([(0, q, 0) for q in y]), [0, elbow * .7, elbow, belly, belly * .9, wrist * 1.12, wrist, wrist * .72], at=[0, .05, .14, .36, .58, .78, .92, 1]), tone, cols, [0, .05, .14, .3, .5, .76, 1], twin='fore_l', sharp=.55, ao=.35)

    def wrist(s, up=0.0, k=1.0):
        return s.E + np.array([0, -s.fore + .012 * k + .138 * k + up, 0])

    def hands(s, k=1.0, fat=1.0, nail='#f0b79a', cols=(10, 5, 6), sharp=.8, only=None, flat=False):
        """A palm, four curled fingers and a thumb, closed round a grip. only: 'l' or 'r'. flat: straight fingers, for holding a phone."""
        def add(fn, col, *a, **b):
            if only == 'l':
                s.R.add('fore_l', lambda u, v: fn(u, v) * MIRROR, lambda u, v, p, x, y: col(u, v, p * MIRROR, x, y), *a, **b)
            else:
                s.R.add('fore_r', fn, col, *a, twin=None if only else 'fore_l', **b)
        HC = s.HC = s.E + np.array([0, -s.fore + .012 * k, -.004 * k])

        def sdf(p):
            q = (p - HC) / k
            d = join(ellipsoid(q, (.002, .0, -.004), (.056 * fat ** .5, .05, .031 * fat)), capsule(q, (0, .11, .004), (0, .03, .002), .039 * fat ** .5), .035)
            d = join(d, capsule(q, (-.03, .022, .008), (-.046, .0, .02), .022 * fat), .02)
            for i in range(4):
                d = join(d, ellipsoid(q, (-.039 + i * .026, -.036, -.014), (.0165, .02, .017 * fat)), .008)
            return d

        def palm(u, v):
            t = np.pi * v
            return cast(sdf, HC, vec(np.sin(t) * np.cos(TAU * u), np.cos(t), np.sin(t) * np.sin(TAU * u)), .2 * k)

        def palm_col(u, v, p, a, b):
            q = (p - HC) / k
            c = mix(fill(s.skin, u), C(s.warm), .45 * step(-.02, -.045, q[..., 1]))
            for i in range(3):
                c = mix(c, C(s.dark), .6 * line(q[..., 0] + .026 - i * .026, .003) * step(-.03, -.045, q[..., 1]))
            return c

        def finger(at):
            def col(u, v, p, a, b):
                c = mix(fill(s.skin, u), C(s.warm), .3 + .3 * line(v - .42, .1))
                c = mix(c, C(s.dark), .5 * line(v - .36, .02) + .5 * line(v - .62, .02))
                return mix(c, C(nail), .9 * step(.02, -.02, np.hypot((u - at) * 1.1, v - .82) - .1))
            return col
        add(palm, palm_col, cols[0], [0, .18, .34, .48, .62, .76, .88, 1], sharp=sharp)
        for i in range(4):
            x, l = -.039 + i * .026, (.0, .008, .005, -.008)[i]
            pts = HC + k * np.array([(x, -.022, -.012), (x, -.052 - l * .5, -.012), (x, -.082 - l, .012), (x, -.078 - l, .05), (x, -.046, .07), (x, -.034, .07)])
            if flat:
                pts = HC + k * np.array([(x, -.022, -.012), (x, -.055, -.014), (x, -.092 - l, -.009), (x, -.122 - l, .002), (x, -.142 - l, .012), (x, -.148 - l, .014)])
            add(tube(pts, k * fat * np.array([.012, .0168, .0166, .0158, .0135, 0]), at=[0, .2, .44, .7, .93, 1]), finger(.75), cols[1], [0, .25, .5, .78, 1], sharp=sharp * .8)
        pts = HC + k * np.array([(-.036, .03, .006), (-.056, .012, .03), (-.05, -.008, .06), (-.03, -.02, .08), (-.022, -.024, .084)])
        if flat:
            pts = HC + k * np.array([(-.036, .03, .004), (-.064, .008, .02), (-.058, -.022, .048), (-.034, -.044, .06), (-.026, -.05, .06)])
        add(tube(pts, k * fat * np.array([.016, .0195, .0185, .0155, 0]), at=[0, .3, .64, .93, 1]), finger(.5), cols[2], [0, .3, .62, .85, 1], sharp=sharp * .8)

    # ================= Bare feet, for chappals and sandals =================
    def foot(s, at, yaw=0.0, k=1.0, cols=10, sharp=.8, part='body', twin='body'):
        """at: under the ankle, on top of the sole. Returns a function that turns foot space into body space."""
        at, cy, sy = np.asarray(at, float), math.cos(yaw), math.sin(yaw)

        def place(q):
            x, z = q[..., 0] * k, q[..., 2] * k
            return at + np.stack([x * cy - z * sy, q[..., 1] * k, x * sy + z * cy], -1)
        toes = [(-.036, -.138, .0185), (-.012, -.142, .0135), (.009, -.135, .0125), (.028, -.124, .0115), (.043, -.108, .0105)]

        def sdf(q):
            d = join(ellipsoid(q, (0, .034, .035), (.037, .036, .05)), ellipsoid(q, (.002, .03, -.05), (.047, .028, .072)), .03)
            d = join(d, capsule(q, (0, .04, .03), (0, .13, .03), .037), .03)
            for x, z, r in toes:
                d = join(d, ellipsoid(q, (x, r * .95, z), (r * 1.02, r, r * 1.45)), .006)
            return d
        o = np.array([.002, .034, -.03])

        def fn(u, v):
            t = np.pi * v
            return cast(sdf, o, vec(np.sin(t) * np.cos(TAU * u), np.sin(t) * np.sin(TAU * u), np.cos(t)), .2)

        def col(u, v, p, a, b):
            q = fn(u, v)
            c = mix(fill(s.skin, u), C(s.warm), .4 * step(-.09, -.13, q[..., 2]))
            c = mix(c, C(s.dark), .5 * step(.012, .0, q[..., 1]))
            for x, z, r in toes:
                c = mix(c, C('#f0b79a'), .85 * step(1.05, .9, np.hypot((q[..., 0] - x) / (r * .62), (q[..., 2] - z + r * .55) / (r * .62))) * step(r, r * 1.3, q[..., 1]))
            for (x, z, r), (x2, z2, r2) in zip(toes, toes[1:]):
                c = mix(c, C(s.dark), .7 * line(q[..., 0] - (x + r + x2 - r2) / 2, .0022) * step(-.112, -.122, q[..., 2]))
            return c
        s.R.add(part, lambda u, v: place(fn(u, v)), col, cols, [0, .14, .3, .48, .64, .76, .85, .92, 1], twin=twin, sharp=sharp)
        place.part, place.twin = part, twin
        return place

    def sole(s, place, thick, color, cols=13, sharp=.8, gloss=False, wide=1.0):
        """A flat sole under a foot() of the same place."""
        def outline(a):
            z = -.045 - .118 * np.cos(a)
            w = np.interp(z, [-.17, -.1, .0, .08], [.055, .058, .043, .041]) * wide
            return np.sign(np.sin(a)) * np.abs(np.sin(a)) ** .72 * w + .002, z
        fn = slab(outline, -thick, .002)
        s.R.add(place.part, lambda u, v: place(fn(u, v)), lambda u, v, p, a, b: color(u, v, fn(u, v)), cols, [0, .2, .4, .6, .8, 1], twin=place.twin, sharp=sharp, gloss=gloss)

    # ================= Head =================
    def on(s, x, y, lift=0.0):
        """Point on the front of the face, in face space."""
        x, y = np.broadcast_arrays(np.asarray(x, float), np.asarray(y, float))
        o = vec(x, y, -.05)
        return cast(s.sdf, o, np.broadcast_to([0., 0, -1], o.shape), .4) + vec(0, 0, -np.asarray(lift, float))

    def add(s, part, fn, color, lo_u, lo_v, bump=None, about=None, **k):
        """Like R.add, but fn, colours and bumps are in face space."""
        H, hk = s.H, s.hk
        if not k.get('closed', True) and about is None:
            about = (0, 0, 0)
        c = color if not callable(color) else (lambda u, v, p, a, b: color(u, v, (p - H) / hk, a / hk, b / hk))
        z = None if bump is None else (lambda u, v, p, a, b: hk * bump(u, v, (p - H) / hk, a / hk, b / hk))
        return s.R.add(part, lambda u, v: H + hk * fn(u, v), c, lo_u, lo_v, bump=z, about=None if about is None else H + hk * np.asarray(about, float), **k)

    def skull(s, sdf, color, cols=16, rows=12, wide=2.35, lo=-1.35, hi=.95, sharp=1.0):
        s.sdf = sdf

        def fn(u, v):
            w = (u - .5) * 2
            a, e = wide * (.55 * w + .45 * w ** 3), lo + (hi - lo) * v
            return cast(sdf, np.zeros(3), vec(np.cos(e) * np.sin(a), np.sin(e), -np.cos(e) * np.cos(a)), .45)
        s.add('head', fn, color, cols, rows, closed=False, sharp=sharp)

    def skin_col(s, extra=None, blush='#d9603f', rosy=.42, nose=.036, cheek=(.115, -.062), nostril=.017, brow_line=.4):
        """Skin with warm cheeks and nose, nostrils and a soft line round the eyes."""
        def col(u, v, q, a, b):
            x, y, z = np.abs(q[..., 0]), q[..., 1], q[..., 2]
            front = step(-.02, -.1, z)
            c = fill(s.skin, u)
            c = mix(c, C(blush), rosy * np.exp(-((x - cheek[0]) / .046) ** 2 - ((y - cheek[1]) / .036) ** 2))
            c = mix(c, C(s.warm), .5 * front * np.exp(-(x / .045) ** 2 - ((y + nose) / .036) ** 2) * step(-.2, -.23, z))
            c = mix(c, C(s.dark), .85 * front * np.exp(-((x - nostril) / .008) ** 2 - ((y + nose + .031) / .005) ** 2))
            c = mix(c, C(s.dark), brow_line * front * line(np.hypot((x - .08) / 1.1, y - .036) - .064, .012))
            if extra:
                c = extra(c, q)
            return c * (1 + .025 * wobble(q[..., 0], y, 41, 30))[..., None]
        return col

    def ear(s, x=.212, y=-.015, z=.012, r=(.026, .058, .044), turn=.5, sharp=.9):
        """Both ears. turn swings them out from the head."""
        c, t = np.array([x, y, z]), turn

        def fn(u, v):
            a = np.pi * v
            px, py, pz = np.cos(a) * r[0], np.sin(a) * np.cos(TAU * u) * r[1], np.sin(a) * np.sin(TAU * u) * r[2]
            px = px - .35 * r[0] * np.exp(-((py / r[1]) ** 2 + (pz / r[2]) ** 2) * 3) * (px > 0)  # hollow
            pz = pz * (1 - .25 * step(.2, -1, py / r[1]))
            return c + vec(px * math.cos(t) - pz * math.sin(t) * -1 * 0 + pz * math.sin(t), py, pz * math.cos(t) - px * math.sin(t))

        def col(u, v, q, a, b):
            e = np.hypot(np.cos(TAU * u) * np.sin(np.pi * v), np.sin(TAU * u) * np.sin(np.pi * v))
            c1 = mix(fill(s.skin, u), C(s.warm), .5 * step(.75, 1, e))
            return mix(c1, C(s.dark), (.75 * step(.72, .5, e) * step(.1, .3, e) + .35 * step(.3, .1, e)) * (v < .5))
        s.add('head', fn, col, 10, [0, .2, .36, .5, .75, 1], twin='head', sharp=sharp, bump=lambda u, v, q, a, b: .004 * line(np.sin(np.pi * v) * (v < .5) - .8, .1))

    def cap(s, sdf, edge, color, cols=24, rows=(0, .06, .2, .36, .52, .68, .84, 1), bump=None, inside=.03, top=math.pi / 2, origin=(0, 0, 0), **k):
        """Hair: covers the head from edge(angle) up. The first row is tucked in, so the edge looks thick."""
        o = np.asarray(origin, float)

        def fn(u, v):
            a = TAU * u
            lo = edge(a)
            e = lo + (top - lo) * np.clip((v - .06) / .94, 0, 1)
            d = vec(np.cos(e) * np.sin(a), np.sin(e), -np.cos(e) * np.cos(a))
            return cast(sdf, o, d, .6) - d * (inside * (1 - step(0, .06, v)))[..., None]
        s.add('head', fn, color, cols, list(rows), bump=bump, **k)
        return fn

    # ================= Faces =================
    def iris(s, look, size, spiral=False, tint=('#3a1c10', '#8a4a20', '#c67a35')):
        def col(u, v, q, a, b):
            t = np.pi * (1 - v)
            x, y = np.sin(t) * np.cos(TAU * u) - look[0], np.sin(t) * np.sin(TAU * u) - look[1]
            r = np.hypot(x, y)
            c = mix(fill('#fffdf6', u), C('#d9c3b4'), .55 * step(.72, 1.0, np.hypot(x + look[0], y + look[1])))
            if spiral:
                w = np.arctan2(y, x)
                return mix(c, C(INK), step(.25, .45, np.sin(w - r * 21)) * step(.83, .76, r))
            c = mix(c, C(tint[0]), step(size + .02, size - .02, r))
            c = mix(c, C(tint[1]), step(size - .07, size - .11, r))
            c = mix(c, C(tint[2]), .7 * step(size - .08, size - .2, r) * step(.1, -.35 * size, y))
            c = mix(c, C('#120a0c'), step(size * .56 + .02, size * .56 - .02, r))
            return mix(c, C(WHITE), step(.03, -.01, np.hypot(x - size * .38, y - size * .42) - size * .27) + .7 * step(.03, -.01, np.hypot(x + size * .36, y + size * .4) - size * .12))
        return col

    def eye(s, face, sg, r, look=(0, 0), size=.5, lid=None, tilt=0.0, low=None, spiral=False, at=(.079, .036), shadow=None, lashes=0, cols=14):
        """lid: how far down the upper lid reaches (1 is halfway). shadow: colour on the lid. lashes: how many."""
        c = s.on(sg * max(at[0], r * 1.04), at[1], -.02 + max(0, r - .064) * .9).reshape(3)
        deep, yaw = .046 * max(1, r / .064), -sg * .26
        s.add('face_' + face, ball(c, (r * .95, r, deep), yaw), s.iris(look, size, spiral), cols, [.44, .6, .78, 1], gloss=True, sharp=1.5)
        turn = lambda px, py, pz: c + vec(px * math.cos(yaw) + pz * math.sin(yaw), py, -px * math.sin(yaw) + pz * math.cos(yaw))

        def lid_fn(amount, up):
            def fn(u, v):
                a = -.12 + (math.pi + .24) * (1 - u)
                open_ = math.asin(max(-1, min(1, 1 - amount)))
                f = open_ + (math.pi * .56 - open_) * (1 - v)
                k = 1.09 + .035 * step(.6, 1, v)
                px, py, pz = np.cos(a) * r * .95 * k, np.sin(a) * np.sin(f) * r * k, -np.sin(a) * np.cos(f) * deep * k - .001
                t = tilt * sg
                px, py = px * math.cos(t) - py * math.sin(t), px * math.sin(t) + py * math.cos(t)
                return turn(px, py if up else -py, pz)
            return fn
        paint = lambda u, v, q, a, b: mix(mix(fill(shadow or s.lid, u), C(s.dark), .5 * line(v - .45, .08)), C(s.hair), step(.84, .9, v))
        if lid is not None:
            s.add('face_' + face, lid_fn(lid, True), paint, 9, [0, .5, .85, 1], closed=False, about=c, sharp=1.0)
        if lashes:
            fn = lid_fn(.02 if lid is None else lid, True)
            for i in range(lashes):  # a few long ones at the outer corner
                u = np.array([(.9 - .13 * i) if sg > 0 else (.1 + .13 * i)])
                p = fn(u, np.array([.97]))[0]
                out = np.array([sg * (.026 - .007 * i), .017 + .004 * i, -.008])
                s.add('face_' + face, tube([p + [0, 0, .004], p + out * .55 + [0, -.004, -.002], p + out], [.0068, .005, 0]), s.hair, 4, 2, sharp=.3)
        if low is not None:
            s.add('face_' + face, lid_fn(low, False), s.lid, 9, [0, .55, 1], closed=False, about=c, sharp=.6)

    def hairs(s, shine='#5a3f45'):
        return lambda u, v, q, a, b: mix(fill(s.hair, u), C(shine), .75 * step(.55, 1, np.sin(TAU * u * 7 + 3 * np.sin(v * 9))) * step(0, .2, np.sin(np.pi * v)))

    def strands(s, shine='#6a4a50', n=70, band=.55, wide=.12, curl=3.0):
        """Combed hair for cap(): fine strands with one soft band of light."""
        def col(u, v, q, a, b):
            w = .5 + .5 * np.sin(TAU * u * n + curl * np.sin(v * 5) + 2 * np.sin(TAU * u * 9))
            c = fill(s.hair, u) * (1 + .5 * (w - .5))[..., None]
            return mix(c, C(shine), (.25 + .6 * w) * line(v - band - .03 * np.sin(TAU * u * 11) - .02 * np.sin(TAU * u * 23), wide) * .8)
        return col

    def strip(s, face, pts, radii, color=None, bump=True, cols=6, rows=6, lift=.014, flat=.8, sharp=1.0, twin=None):
        p = np.array([s.on(x, y, lift).reshape(3) for x, y in pts])
        s.add('face_' + face, tube(p, radii, flat=flat, side=(0, 1, .2)), color or s.hairs(), cols, rows,
              bump=(lambda u, v, q, a, b: .0022 * np.sin(TAU * u * 7 + 3 * np.sin(v * 9))) if bump else None, sharp=sharp, twin=twin)

    def brows(s, face, l, r, th=.021, x=(.022, .06, .1, .155), lift=0.0):
        """Heights at the inner end, middle and outer end, for his right (l) and left (r) brow."""
        for sg, (i, m, o) in ((-1, l), (1, r)):
            s.strip(face, [(sg * x[0], i), (sg * x[1], (i + m) / 2 + .002), (sg * x[2], m), (sg * x[3], o)], [.004, th, th * .95, .002], lift=lift + (.02 if m < .14 else .03))

    def mouth(s, face, x0, x1, mid, tall, color, cols=12, rows=4, lift=.007, fat=.007):
        """A flat mouth lying on the face. mid(u) is its centre line, tall(u) its opening."""
        s.add('face_' + face, lambda u, v: s.on(x0 + (x1 - x0) * u, mid(u) + (v - .5) * tall(u), lift + fat * np.sin(np.pi * v) * np.sin(np.pi * u)), color, cols, rows, closed=False, sharp=1.5)

    def shout(s, y=-.158, r=(.098, .1, .05), lips=None, tooth=None, cols=16, lift=.008):
        """The screaming mouth: lips that fold back inside, upper teeth and a tongue."""
        MC, MR = s.on(0, y).reshape(3) + [0, 0, lift], np.array(r)

        def fn(u, v):
            q = key(v, [0, .16, .3, .42, .7, 1], [1.08, 1.06, 1.0, .93, .6, 0])
            z = key(v, [0, .16, .3, .42, .7, 1], [.03, -.028, -.04, -.012, .012, .016])
            px, py = np.cos(TAU * u), np.sin(TAU * u)
            py = np.where(py > 0, py * .78, py * 1.08)
            return MC + vec(px * MR[0] * q * (1 - .1 * py), py * MR[1] * q, z - .16 * (py * MR[1] * q))
        s.add('face_scream', fn, lambda u, v, q, a, b: mix(mix(fill(lips or s.lip, u), C('#6e0f1c'), step(.36, .43, v)), C('#26040a'), step(.5, .8, v)), cols, [0, .16, .3, .42, .7, 1], sharp=.8, flip=True)
        kx, ky = MR[0] / .098, MR[1] / .1
        s.add('face_scream', lambda u, v: MC + vec((u - .5) * .152 * kx, (.066 - .04 * v - .034 * (2 * (u - .5)) ** 2) * ky, -.03 + .024 * (2 * (u - .5)) ** 2 - .008 * np.sin(np.pi * v)), tooth or solid_teeth(), 9, 2, closed=False, flip=False, gloss=True)
        s.add('face_scream', lambda u, v: MC + [0, -.06 * ky, -.013] + ball((0, 0, 0), (.06 * kx, .036 * ky, .024))(u, v), lambda u, v, q, a, b: mix(fill('#ea5f6c', u), C('#a92f42'), .7 * line(q[..., 0], .004)), 11, [0, .5, .75, 1], sharp=.7)

    def tongue(s, face, x, y, long=1.0, slant=.01):
        t = s.on(x, y, .006).reshape(3)
        s.add('face_' + face, tube([t + [0, .004, .008], t + [.002, -.004, -.014], t + [slant * .6, -.04 * long, -.026], t + [slant, -.078 * long, -.02], t + [slant, -.086 * long, -.012]], [.02, .025, .031, .025, 0], flat=.4),
              lambda u, v, q, a, b: mix(fill('#ea5f6c', u), C('#a92f42'), .7 * line(q[..., 0] - t[0] - slant * .8 * v - .001, .003)), 10, 6, sharp=.8)

    def sweat(s, drops=((-.166, -.03, 1.35), (.168, .01, 1.1))):
        paint = lambda u, v, q, a, b: mix(fill('#4dbdf5', u), C('#e8fbff'), step(.2, .8, np.sin(TAU * u - .8) * .5 + .5 * v))
        for x, y, k in drops:
            d = s.on(x, y, .014).reshape(3)
            s.add('face_worried', tube([d + [0, .034 * k, .006], d + [0, .012 * k, 0], d + [0, -.008 * k, 0], d + [0, -.022 * k, 0]], [0, .008 * k, .015 * k, 0]), paint, 8, 5, gloss=True, sharp=.8)


def flutter(free, middle=.02, size=.055, waves=4):
    """Two wave shapes for a hem. free(a, p) says how loose the cloth is. The game blends them with the wind."""
    def sway(u, v, p):
        a = np.arctan2(p[..., 0], -(p[..., 2] - middle))
        f = free(a, p)
        out = unit(vec(p[..., 0], 0, p[..., 2] - middle))
        lift = lambda w: out * (f * w)[..., None] + vec(0, 1, 0) * (f * w * .45)[..., None]
        return {'wind_a': lift(size + .04 * np.sin(a * waves)), 'wind_b': lift(size - .04 * np.sin(a * waves + .7))}
    return sway


def collar(scale=(1, 1, 1), move=(0, 0, 0)):
    """Open shirt collar, the same cut as Raju's."""
    def fn(u, v):
        w = (u - .5) * 2
        t, sg = np.abs(w), np.sign(w)
        ks = [0, .3, .55, .78, .92, 1]
        inn = key(t, ks, [(0, .285, .062), (.06, .285, .04), (.096, .285, -.03), (.09, .27, -.095), (.066, .235, -.15), (.045, .19, -.176)])
        top = key(t, ks, [(0, .352, .078), (.069, .35, .052), (.108, .342, -.03), (.103, .318, -.112), (.072, .272, -.168), (.045, .212, -.192)])
        out = key(t, ks, [(0, .272, .135), (.105, .27, .098), (.182, .262, -.018), (.19, .228, -.135), (.178, .172, -.198), (.075, .176, -.212)])
        lift = key(v, [0, .3, .42, .7, 1], [0, .0, .008, .012, .006])
        p = np.where((v < .36)[..., None], inn + (top - inn) * step(0, .36, v)[..., None], top + (out - top) * np.clip((v - .36) / .64, 0, 1)[..., None])
        p = p + unit(vec(p[..., 0], .09, p[..., 2] + .02)) * lift[..., None]
        return p * vec(sg, 1, 1) * np.array(scale) + np.array(move)
    return fn


COLLAR_U, COLLAR_V = [0, .06, .14, .23, .32, .41, .5, .59, .68, .77, .86, .94, 1], [0, .28, .42, .7, 1]


def finish(friend, file):
    import pathlib
    import tempfile
    K.clear()
    friend.R.build(pathlib.Path(tempfile.gettempdir()) / 'ek-scooter-paint')
    friend.R.export(pathlib.Path(file).resolve().parent.parent / 'models' / (friend.R.name + '.glb'))
