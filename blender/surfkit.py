"""Shared tools for finished-looking characters: few triangles, detail in textures.

A Surf is a smooth patch described by a function of (u, v). The same function is sampled
  - coarsely, to make the light mesh the phone draws, and
  - finely, to paint a colour texture and a bump (normal) texture: seams, stitches, folds, print.
All patches of a character share one colour texture and one normal texture.

Positions are in GAME axes: x right, y up, front of the character is -z, metres.
Origin is the middle of the torso, the same as rider() in game.js.
"""
import math
import pathlib
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

TAU = math.tau
SIZE = 1024
PAD = 3
FACES = ('calm', 'worried', 'scream', 'dazed')


# ---------- Small maths ----------
def C(hex_color):
    c = np.array([int(hex_color.lstrip('#')[i:i + 2], 16) / 255 for i in (0, 2, 4)])
    return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)


def to_srgb(c):
    c = np.clip(c, 0, 1)
    return np.where(c <= .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055)


def step(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def mix(a, b, t):
    t = np.asarray(t)[..., None] if np.ndim(t) else t
    return a * (1 - t) + b * t


def fill(color, like):
    return np.broadcast_to(C(color) if isinstance(color, str) else color, (*np.shape(like), 3)).copy()


def unit(a):
    n = np.linalg.norm(a, axis=-1, keepdims=True)
    return a / np.maximum(n, 1e-9)


def vec(x, y, z):
    return np.stack(np.broadcast_arrays(x, y, z), -1).astype(float)


def key(x, xs, ys):
    """Smooth curve through (xs, ys); ys may be numbers or points."""
    xs, ys = np.asarray(xs, float), np.asarray(ys, float)
    x = np.clip(x, xs[0], xs[-1])
    d = np.diff(ys, axis=0) / (np.diff(xs) if ys.ndim == 1 else np.diff(xs)[:, None])
    m = np.concatenate([d[:1], (d[:-1] + d[1:]) / 2, d[-1:]])
    # no overshoot: flat where the direction changes, gentle next to flat stretches
    inner = np.where(d[:-1] * d[1:] <= 0, 0, 2 * d[:-1] * d[1:] / np.where(d[:-1] + d[1:] == 0, 1, d[:-1] + d[1:]))
    m[1:-1] = inner
    i = np.clip(np.searchsorted(xs, x, side='right') - 1, 0, len(xs) - 2)
    h = xs[i + 1] - xs[i]
    t = (x - xs[i]) / h
    if ys.ndim > 1:
        t, h = t[..., None], h[..., None]
    return (2 * t ** 3 - 3 * t ** 2 + 1) * ys[i] + (t ** 3 - 2 * t ** 2 + t) * h * m[i] + (3 * t ** 2 - 2 * t ** 3) * ys[i + 1] + (t ** 3 - t ** 2) * h * m[i + 1]


def wobble(x, y, seed=0, scale=1.0):
    """Cheap smooth noise, about -1 to 1."""
    r, out = np.random.default_rng(seed), 0
    for k in range(7):
        a, f, p = r.uniform(0, TAU), scale * r.uniform(.6, 1.7), r.uniform(0, TAU)
        out = out + np.sin((x * math.cos(a) + y * math.sin(a)) * f + p)
    return out / 3.2


def grain(shape, seed=1):
    return np.random.default_rng(seed).uniform(-1, 1, shape)


# ---------- Sewing: each returns (mask 0..1) or a height in metres ----------
def seg_dist(x, y, a, b):
    ax, ay, bx, by = *a, *b
    dx, dy = bx - ax, by - ay
    t = np.clip(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy), 0, 1)
    return np.hypot(x - ax - t * dx, y - ay - t * dy), t


def fold(x, y, pts, width, height):
    """One cloth fold along a bent line, fading at both ends, with a dip beside it."""
    best = np.full(np.shape(x), 9.0)
    along = np.zeros(np.shape(x))
    n = len(pts) - 1
    for i in range(n):
        d, t = seg_dist(x, y, pts[i], pts[i + 1])
        hit = d < best
        best, along = np.where(hit, d, best), np.where(hit, (i + t) / n, along)
    fade = np.sqrt(np.clip(np.sin(np.pi * np.clip(along, .0, 1)), 0, 1)) * (.35 + .65 * np.sin(np.pi * along))
    return height * fade * (np.exp(-(best / width) ** 2) - .55 * np.exp(-((best - 1.9 * width) / width) ** 2))


def stitch(along, across, pitch=.017, long=.6, wide=.0028):
    """Dashed thread line."""
    ph = np.abs((along / pitch) % 1 - .5) * 2
    return step(long + .12, long - .12, ph) * step(wide * 1.5, wide * .5, np.abs(across))


def line(d, w):
    return np.exp(-(d / w) ** 2)


def disc(x, y, r, soft=.0015):
    return step(r + soft, r - soft, np.hypot(x, y))


def box2(x, y, w, h, r):
    """Signed distance to a rounded rectangle (half sizes w, h)."""
    qx, qy = np.abs(x) - w + r, np.abs(y) - h + r
    return np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - r


def star(x, y, r, turn=0.0, inner=.48, soft=.0014):
    a, d = np.arctan2(y, x) + turn, np.hypot(x, y)
    k = np.abs((a / (TAU / 5)) % 1 - .5) * 2  # 1 at a tip, 0 between tips
    ph = k * math.pi / 5
    ti, tip = math.pi / 5, np.array([r, 0.0])
    q = np.array([r * inner * math.cos(ti), r * inner * math.sin(ti)])
    b = ti - ph  # angle from the tip direction
    e = q - tip
    edge = (tip[0] * e[1] - tip[1] * e[0]) / (np.cos(b) * e[1] - np.sin(b) * e[0])
    return step(soft, -soft, d - edge)


# ---------- Soft modelling: blended blobs seen from one centre ----------
def ellipsoid(p, c, r):
    q = p - np.asarray(c)
    r = np.asarray(r, float)
    k0, k1 = np.linalg.norm(q / r, axis=-1), np.linalg.norm(q / r ** 2, axis=-1)
    return np.where(k0 < 1e-6, -r.min(), k0 * (k0 - 1) / np.maximum(k1, 1e-9))


def capsule(p, a, b, r):
    a, b = np.asarray(a, float), np.asarray(b, float)
    d = b - a
    t = np.clip(((p - a) @ d) / (d @ d), 0, 1)
    return np.linalg.norm(p - a - t[..., None] * d, axis=-1) - r


def join(a, b, k):
    h = np.clip(.5 + .5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)


def carve(a, b, k):
    return -join(-a, b, k)


def cast(sdf, origin, direction, far):
    """Outermost place where the blob is crossed, walking from far back to the origin."""
    lo, hi = np.zeros(direction.shape[:-1]), np.full(direction.shape[:-1], float(far))
    for _ in range(22):
        m = (lo + hi) / 2
        inside = sdf(origin + direction * m[..., None]) < 0
        lo, hi = np.where(inside, m, lo), np.where(inside, hi, m)
    return origin + direction * lo[..., None]


# ---------- Shape makers: each returns fn(u, v) -> points ----------
def tube(path, radii, flat=1.0, side=(1, 0, 0), at=None, square=2.0):
    """Tube through points. radii at the points (0 closes the end). flat squashes across side."""
    path = np.asarray(path, float)
    at = np.linspace(0, 1, len(path)) if at is None else at

    def fn(u, v):
        p = key(v, at, path)
        d = unit(key(np.clip(v + .01, 0, 1), at, path) - key(np.clip(v - .01, 0, 1), at, path))
        s = np.broadcast_to(np.asarray(side, float), p.shape)
        a = unit(s - d * (s * d).sum(-1, keepdims=True))
        b = np.cross(d, a)
        r = np.maximum(key(v, at, radii), 0)
        fl = key(v, at, flat) if np.ndim(flat) else flat
        c, q = np.cos(TAU * u), np.sin(TAU * u)
        c, q = np.sign(c) * np.abs(c) ** (2 / square), np.sign(q) * np.abs(q) ** (2 / square)
        return p + a * (c * r)[..., None] + b * (q * r * fl)[..., None]
    return fn


def ball(c, r, yaw=0.0, roll=0.0):
    """Ellipsoid whose pole faces forward (-z), so an iris can be painted round the pole at v = 1."""
    c, r = np.asarray(c, float), np.asarray(r, float)

    def fn(u, v):
        t = np.pi * v
        x, y, z = np.sin(t) * np.cos(TAU * u) * r[0], np.sin(t) * np.sin(TAU * u) * r[1], np.cos(t) * r[2]
        x, y = x * math.cos(roll) - y * math.sin(roll), x * math.sin(roll) + y * math.cos(roll)
        return c + vec(x * math.cos(yaw) + z * math.sin(yaw), y, -x * math.sin(yaw) + z * math.cos(yaw))
    return fn


# ---------- Patches and parts ----------
class Surf:
    def __init__(self, part, fn, color, lo_u, lo_v, closed=True, bump=None, gloss=False, flip=None, sharp=1.0, twin=None, ao=1.0, about=None, sway=None):
        """color(u, v, p, s, h) -> rgb, bump(same) -> metres. s and h are metres round and along the patch.
        lo_u, lo_v: how many columns and rows the light mesh gets, or their exact positions.
        twin: name of the part that gets a left-right mirrored copy, sharing the texture."""
        self.part, self.fn, self.bump, self.closed, self.gloss, self.flip = part, fn, bump, closed, gloss, flip
        self.color = color if callable(color) else (lambda u, v, p, s, h, c=color: fill(c, u))
        self.lu = np.linspace(0, 1, lo_u + 1) if np.isscalar(lo_u) else np.asarray(lo_u, float)
        self.lv = np.linspace(0, 1, lo_v + 1) if np.isscalar(lo_v) else np.asarray(lo_v, float)
        self.twin, self.ao, self.sway = twin, ao, sway  # sway(u, v, p) -> {name: offset}, for cloth the game can flutter
        p = self.sample(np.linspace(0, 1, 49), np.linspace(0, 1, 33))[0]
        self.wide = np.linalg.norm(np.diff(p, axis=1), axis=-1).sum(1).max()
        self.tall = np.linalg.norm(np.diff(p, axis=0), axis=-1).sum(0).mean()
        self.sharp = sharp
        if flip is None:  # work out which side is outside
            q, n, _, _ = self.sample(np.linspace(.02, .98, 25), np.linspace(.05, .95, 13))
            self.flip = (n * (q - (q.mean(1, keepdims=True) if about is None else np.asarray(about)))).sum() < 0

    def sample(self, us, vs):
        u, v = np.meshgrid(us, vs)
        p = self.fn(u, v)
        e = 1e-3
        wrap = (lambda x: x % 1) if self.closed else (lambda x: np.clip(x, 0, 1))
        du = self.fn(wrap(u + e), v) - self.fn(wrap(u - e), v)
        # near a closed tip the direction along u vanishes, so step slightly inside
        w = np.clip(v, 2e-3, 1 - 2e-3)
        thin = np.linalg.norm(du, axis=-1) < 1e-6
        if thin.any():
            du = np.where(thin[..., None], self.fn(wrap(u + e), w) - self.fn(wrap(u - e), w), du)
        dv = self.fn(u, np.clip(v + e, 0, 1)) - self.fn(u, np.clip(v - e, 0, 1))
        n = unit(np.cross(du, dv))
        return p, (-n if self.flip else n), du, dv

    def paint(self, w, h, shadow):
        us, vs = (np.arange(w) + .5) / w, (np.arange(h) + .5) / h
        u, v = np.meshgrid(us, vs)
        p, n, du, dv = self.sample(us, vs)
        s, t = (u - .5) * self.wide, v * self.tall
        col = self.color(u, v, p, s, t)
        hi = p
        if self.bump:
            b = np.broadcast_to(self.bump(u, v, p, s, t), u.shape)
            hi = p + n * b[..., None]
            soft = blur(b, 3, self.closed)
            col = col * (1 + np.clip((b - soft) * 170, -.38, .2))[..., None]
        # Real slope of the detailed surface
        if self.closed:
            gu = np.roll(hi, -1, 1) - np.roll(hi, 1, 1)
        else:
            gu = np.gradient(hi, axis=1)
        gv = np.gradient(hi, axis=0)
        nh = unit(np.cross(gu, gv)) * (-1 if self.flip else 1)
        bad = (nh * n).sum(-1) < .15
        nh = np.where(bad[..., None], n, nh)
        # Compare with the smooth shading of the light mesh
        nl = self.low_normal(us, vs)
        tu = unit(du - nl * (du * nl).sum(-1, keepdims=True))
        bt = np.cross(nl, tu)
        bt *= np.where((bt * dv).sum(-1, keepdims=True) < 0, -1, 1)
        nt = vec((nh * tu).sum(-1), (nh * bt).sum(-1), np.maximum((nh * nl).sum(-1), .15))
        nt = unit(nt) * .5 + .5
        # Soft shadow where parts meet, tinted warm so it never looks dirty
        sh = resize(shadow, us, vs, self.closed)[..., None]
        col = col * (C('#8a5a70') * 1.0 + (1 - C('#8a5a70')) * sh)
        mode = 'wrap' if self.closed else 'edge'
        grow = lambda a: np.pad(np.pad(a, ((0, 0), (PAD, PAD), (0, 0)), mode=mode), ((PAD, PAD), (0, 0), (0, 0)), mode='edge')
        return grow(to_srgb(col)), grow(nt)

    def low_normal(self, us, vs):
        n = self.sample(self.lu, self.lv)[1]
        i = np.clip(np.searchsorted(self.lu, us, side='right') - 1, 0, len(self.lu) - 2)
        j = np.clip(np.searchsorted(self.lv, vs, side='right') - 1, 0, len(self.lv) - 2)
        a = ((us - self.lu[i]) / (self.lu[i + 1] - self.lu[i]))[None, :, None]
        b = ((vs - self.lv[j]) / (self.lv[j + 1] - self.lv[j]))[:, None, None]
        g = lambda y, x: n[np.ix_(y, x)]
        return unit((g(j, i) * (1 - a) + g(j, i + 1) * a) * (1 - b) + (g(j + 1, i) * (1 - a) + g(j + 1, i + 1) * a) * b)

    def mesh(self, mirror=False):
        """Vertices, normals, faces and uv corners of the light mesh."""
        p, n, _, _ = self.sample(self.lu, self.lv)
        if mirror:
            p, n = p * [-1, 1, 1], n * [-1, 1, 1]
        cols = len(self.lu) - 1 if self.closed else len(self.lu)
        ids, V, N, self.order = np.zeros((len(self.lv), len(self.lu)), int), [], [], []
        for j in range(len(self.lv)):
            tip = np.ptp(p[j], axis=0).max() < 1e-5
            for i in range(cols):
                if tip and i:
                    ids[j, i] = ids[j, 0]
                    continue
                ids[j, i] = len(V)
                V.append(p[j, i])
                self.order.append((j, i))
                N.append(unit(n[j].mean(0)) if tip else n[j, i])
            if self.closed:
                ids[j, -1] = ids[j, 0]
        F, UV = [], []
        for j in range(len(self.lv) - 1):
            for i in range(len(self.lu) - 1):
                q = [(j, i), (j, i + 1), (j + 1, i + 1), (j + 1, i)]
                if self.flip != mirror:
                    q = q[::-1]
                f, uv = [], []
                for a, b in q:
                    if ids[a, b] not in f:
                        f.append(ids[a, b])
                        uv.append((self.lu[b], self.lv[a]))
                if len(f) > 2:
                    F.append(f)
                    UV.append(uv)
        return V, N, F, UV


def blur(a, r, closed):
    k = np.ones(2 * r + 1) / (2 * r + 1)
    a = np.pad(a, ((r, r), (0, 0)), mode='edge')
    a = np.pad(a, ((0, 0), (r, r)), mode='wrap' if closed else 'edge')
    a = np.apply_along_axis(np.convolve, 0, a, k, 'valid')
    return np.apply_along_axis(np.convolve, 1, a, k, 'valid')


def resize(a, us, vs, closed):
    h, w = a.shape
    x, y = us * w - .5, np.clip(vs * h - .5, 0, h - 1)
    if not closed:
        x = np.clip(x, 0, w - 1)
    x0, y0 = np.floor(x).astype(int), np.minimum(np.floor(y).astype(int), h - 1)
    fx, fy = (x - x0)[None, :], (y - y0)[:, None]
    x1, y1 = ((x0 + 1) % w if closed else np.minimum(x0 + 1, w - 1)), np.minimum(y0 + 1, h - 1)
    x0 = x0 % w
    return (a[np.ix_(y0, x0)] * (1 - fx) + a[np.ix_(y0, x1)] * fx) * (1 - fy) + (a[np.ix_(y1, x0)] * (1 - fx) + a[np.ix_(y1, x1)] * fx) * fy


class Part:
    """One node in the .glb with its own pivot, so the game can swing or hide it."""
    def __init__(self, name, pivot=(0, 0, 0), parent=None, group='main'):
        self.name, self.pivot, self.parent, self.group, self.surfs = name, np.asarray(pivot, float), parent, group, []


class Character:
    def __init__(self, name):
        self.name, self.parts, self.surfs = name, {}, []

    def part(self, *a, **k):
        p = Part(*a, **k)
        self.parts[p.name] = p
        return p

    def add(self, part, *a, **k):
        s = Surf(self.parts[part], *a, **k)
        self.surfs.append(s)
        self.parts[part].surfs.append((s, False))
        if s.twin:
            self.parts[s.twin].surfs.append((s, True))
        return s

    # ---------- Soft shadows ----------
    def shadows(self):
        groups = {}
        for p in self.parts.values():
            if p.name.startswith('face_') and p.name != 'face_calm':
                continue
            V, F = groups.setdefault(p.group, ([], []))
            for s, m in p.surfs:
                v, _, f, _ = s.mesh(m)
                k = len(V)
                V += [tuple(x) for x in v]
                F += [[k + i for i in q] for q in f]
        trees = {g: BVHTree.FromPolygons(V, F) for g, (V, F) in groups.items()}
        r = np.random.default_rng(4)
        z, a = np.sqrt((np.arange(20) + .5) / 20), np.arange(20) * 2.39996
        rays = vec(np.sqrt(1 - z * z) * np.cos(a), np.sqrt(1 - z * z) * np.sin(a), z)
        far, out = .16, {}
        for s in self.surfs:
            tree = trees[s.part.group]
            w, h = max(6, min(28, int(s.wide / .025))), max(4, min(22, int(s.tall / .025)))
            p, n, _, _ = s.sample((np.arange(w) + .5) / w, (np.arange(h) + .5) / h)
            occ = np.ones((h, w))
            for j in range(h):
                for i in range(w):
                    nn = n[j, i]
                    t = unit(np.cross(nn, [.31, .84, .44]))
                    d = rays @ np.array([t, np.cross(nn, t), nn])
                    o, hit = Vector(p[j, i] + nn * .007), 0.0
                    for q in d:
                        dist = tree.ray_cast(o, Vector(q), far)[3]
                        if dist is not None:
                            hit += 1 - dist / far
                    occ[j, i] = max(0, 1 - 1.35 * hit / len(d))
            out[s] = 1 - (1 - blur(occ, 1, s.closed)) * s.ao
        return out

    # ---------- Fit all patches into one square picture ----------
    def pack(self):
        def attempt(scale):
            box = sorted(((s, max(4, int(s.wide * s.sharp * scale)), max(4, int(s.tall * s.sharp * scale))) for s in self.surfs), key=lambda b: -b[2])
            sky, spots = [(0, 0, SIZE)], {}  # skyline: x, y, width
            for s, w, h in box:
                W, H, best = w + 2 * PAD, h + 2 * PAD, None
                for i in range(len(sky)):
                    x, y, room, k = sky[i][0], 0, 0, i
                    if x + W > SIZE:
                        break
                    while room < W:
                        y = max(y, sky[k][1])
                        room += sky[k][2]
                        k += 1
                    if y + H <= SIZE and (best is None or y < best[1]):
                        best = (x, y)
                if best is None:
                    return None
                x, y = best
                spots[s] = (x + PAD, y + PAD, w, h)
                new = []
                for a, b, c in sky:
                    if a < x:
                        new.append((a, b, min(c, x - a)))
                    if a + c > x + W:
                        q = max(a, x + W)
                        new.append((q, b, a + c - q))
                sky = sorted(new + [(x, y + H, W)])
            return spots
        lo, hi = 50.0, 2000.0
        for _ in range(16):
            m = (lo + hi) / 2
            lo, hi = (m, hi) if attempt(m) else (lo, m)
        self.scale = lo
        return attempt(lo)

    def build(self, work):
        """Paint the textures, then make the Blender objects."""
        work = pathlib.Path(work)
        work.mkdir(parents=True, exist_ok=True)
        spots, shadow = self.pack(), self.shadows()
        col, nor = np.full((SIZE, SIZE, 3), .5), np.full((SIZE, SIZE, 3), (.5, .5, 1.0))
        for s, (x, y, w, h) in spots.items():
            c, n = s.paint(w, h, shadow[s])
            at = np.s_[y - PAD:y + h + PAD, x - PAD:x + w + PAD]
            col[at], nor[at] = c, n
        images = []
        for tag, data in (('color', col), ('normal', nor)):
            im = bpy.data.images.new(f'{self.name}_{tag}', SIZE, SIZE)
            if tag == 'normal':
                im.colorspace_settings.name = 'Non-Color'
            im.pixels.foreach_set(np.dstack([data, np.ones((SIZE, SIZE))]).astype(np.float32).ravel())
            im.filepath_raw, im.file_format = str(work / f'{self.name}_{tag}.png'), 'PNG'
            im.save()
            images.append(im)
        mats = [material(self.name + tag, *images, rough) for tag, rough in (('_cloth', .85), ('_gloss', .28))]
        to_b = lambda p: (float(p[0]), float(-p[2]), float(p[1]))
        made = {}
        for p in self.parts.values():
            V, N, F, UV, M, moves = [], [], [], [], [], {}
            for s, m in p.surfs:
                v, n, f, uv = s.mesh(m)
                x, y, w, h = spots[s]
                k = len(V)
                if s.sway:
                    gu, gv = np.meshgrid(s.lu, s.lv)
                    for name, off in s.sway(gu, gv, s.fn(gu, gv)).items():
                        moves.setdefault(name, {}).update({k + q: off[ji] * ([-1, 1, 1] if m else 1) for q, ji in enumerate(s.order)})
                V += v
                N += n
                F += [[k + i for i in q] for q in f]
                UV += [((x + a * w) / SIZE, (y + b * h) / SIZE) for q in uv for a, b in q]
                M += [int(s.gloss)] * len(f)
            me = bpy.data.meshes.new(p.name)
            me.from_pydata([to_b(q - p.pivot) for q in V], [], F)
            layer = me.uv_layers.new(name='UVMap')
            layer.data.foreach_set('uv', np.array(UV, np.float32).ravel())
            kinds = sorted(set(M))
            for q in kinds:
                me.materials.append(mats[q])
            me.polygons.foreach_set('material_index', [kinds.index(q) for q in M])
            me.polygons.foreach_set('use_smooth', [True] * len(F))
            me.normals_split_custom_set_from_vertices([to_b(q) for q in N])
            ob = bpy.data.objects.new(p.name, me)
            bpy.context.scene.collection.objects.link(ob)
            if moves:
                ob.shape_key_add(name='Basis')
                for name, off in moves.items():
                    sk = ob.shape_key_add(name=name)
                    for q, d in off.items():
                        sk.data[q].co = to_b(V[q] - p.pivot + d)
            base = p.pivot
            if p.parent:
                ob.parent = made[p.parent]
                base = p.pivot - self.parts[p.parent].pivot
            ob.location = to_b(base)
            p.tris = sum(len(q) - 2 for q in F)
            made[p.name] = ob
        faces = [p.tris for p in self.parts.values() if p.name.startswith('face_')]
        spare = sum(p.tris for p in self.parts.values() if p.name.startswith('walk'))  # legs that only show when nobody sits
        rest = sum(p.tris for p in self.parts.values()) - sum(faces) - spare
        print('  ' + ', '.join(f'{p.name} {p.tris}' for p in self.parts.values()))
        print(f'{self.name}: {rest + max(faces)} triangles on screen at once (limit 6000), {rest + sum(faces) + spare} in the file, {1000 / self.scale:.1f} mm per texture dot')
        return made

    def export(self, path):
        path = pathlib.Path(path)
        path.parent.mkdir(exist_ok=True)
        bpy.ops.export_scene.gltf(filepath=str(path), export_format='GLB', export_yup=True, export_animations=False,
                                  export_image_format='JPEG', export_image_quality=88)
        print('saved', path.name, path.stat().st_size // 1024, 'KB')


def material(name, color, normal, rough):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    n, link = m.node_tree.nodes, m.node_tree.links.new
    b = next(x for x in n if x.type == 'BSDF_PRINCIPLED')
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = 0
    a, c, d = n.new('ShaderNodeTexImage'), n.new('ShaderNodeTexImage'), n.new('ShaderNodeNormalMap')
    a.image, c.image = color, normal
    link(a.outputs['Color'], b.inputs['Base Color'])
    link(c.outputs['Color'], d.inputs['Color'])
    link(d.outputs['Normal'], b.inputs['Normal'])
    m.use_backface_culling = True
    return m


def lettering(text, x, y, high):
    """Mask of a word, centred on (0, 0), using Blender's own font."""
    cu = bpy.data.curves.new('t', 'FONT')
    cu.body, cu.align_x, cu.align_y, cu.size, cu.offset = text, 'CENTER', 'CENTER', 1, .025
    ob = bpy.data.objects.new('t', cu)
    bpy.context.scene.collection.objects.link(ob)
    me = ob.to_mesh()
    me.calc_loop_triangles()
    P = np.array([v.co[:2] for v in me.vertices])
    P = (P - (P.max(0) + P.min(0)) / 2) * high / np.ptp(P[:, 1])
    out = np.zeros(np.shape(x), bool)
    for t in me.loop_triangles:
        a, b, c = P[list(t.vertices)]
        near = (x >= min(a[0], b[0], c[0])) & (x <= max(a[0], b[0], c[0])) & (y >= min(a[1], b[1], c[1])) & (y <= max(a[1], b[1], c[1]))
        e = lambda p, q: (q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0])
        i, j, k = e(a, b), e(b, c), e(c, a)
        out |= near & (((i >= 0) & (j >= 0) & (k >= 0)) | ((i <= 0) & (j <= 0) & (k <= 0)))
    ob.to_mesh_clear()
    bpy.data.objects.remove(ob)
    return out.astype(float)


def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)
