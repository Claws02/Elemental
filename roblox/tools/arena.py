"""The arena as parts: a laid floor with runes in it, a ring of standing stones, bowls of fire, and the old stone's terrace by the gate."""
import math, random

MAT = dict(Slate=800, Concrete=816, Marble=784, Granite=832, Cobblestone=880, Neon=288, Rock=896, Basalt=788, Sandstone=912, Limestone=820, Pavement=836, SmoothPlastic=272, Metal=1088, Grass=1280)
RUNE = (64, 122, 116)


def mul(a, b):
    """Two CFrames as (x, y, z, r00..r22)."""
    ax, ay, az, *R = a
    bx, by, bz, *S = b
    p = [R[i * 3] * bx + R[i * 3 + 1] * by + R[i * 3 + 2] * bz for i in range(3)]
    r = [sum(R[i * 3 + k] * S[k * 3 + j] for k in range(3)) for i in range(3) for j in range(3)]
    return (ax + p[0], ay + p[1], az + p[2], *r)


def at(x, y, z):
    return (x, y, z, 1, 0, 0, 0, 1, 0, 0, 0, 1)


def ry(a):
    c, s = math.cos(a), math.sin(a)
    return (0, 0, 0, c, 0, s, 0, 1, 0, -s, 0, c)


def rx(a):
    c, s = math.cos(a), math.sin(a)
    return (0, 0, 0, 1, 0, 0, 0, c, -s, 0, s, c)


def rz(a):
    c, s = math.cos(a), math.sin(a)
    return (0, 0, 0, c, -s, 0, s, c, 0, 0, 0, 1)


def arena():
    rnd = random.Random(7)
    parts = []

    def part(name, size, cf, color, mat='Slate', shape='Block', **k):
        parts.append(dict(name=name, size=size, cf=cf, color=color, mat=MAT[mat], shape=shape, **k))

    def ring(name, r, n, thick, high, y, color, mat, gap=0.0, skip=None, **k):
        for i in range(n):
            a = i / n * math.tau
            if skip and skip(a):
                continue
            long = r * math.tau / n * (1 - gap)
            part(name, (long, high, thick), mul(mul(at(0, y, 0), ry(a)), at(0, 0, r)), color(i) if callable(color) else color, mat, **k)

    gate = lambda w: (lambda a: abs(math.atan2(math.sin(a), math.cos(a))) < w)  # the way in is toward +Z
    stone = lambda i=0: rnd.choice([(122, 112, 104), (110, 102, 98), (134, 122, 110), (102, 96, 94)])

    # The floor, darker toward the middle.
    flat = lambda r, h, y, c, m='Slate', n='Floor': part(n, (h, r * 2, r * 2), mul(at(0, y, 0), rz(math.pi / 2)), c, m, 'Cylinder')
    flat(66, 6, -3, (118, 108, 100))
    flat(57, 0.12, 0.01, (104, 97, 94), 'Pavement')
    flat(33, 0.12, 0.05, (92, 86, 86), 'Slate')
    flat(13, 0.12, 0.09, (78, 74, 78), 'Basalt')
    # Runes: three rings and eight rays, broken as old things are.
    for r, n, w, y in ((13.6, 24, 0.55, 0.16), (33.6, 40, 0.5, 0.12), (57.6, 56, 0.6, 0.08)):
        ring('Rune', r, n, w, 0.1, y, RUNE, 'Neon', gap=0.34, tags=['Rune'], solid=False)
    for i in range(8):
        a = i / 8 * math.tau + math.pi / 8
        for d in (17, 21.5, 26, 38, 43, 48, 53):
            y = 0.13 if d < 33 else 0.09
            part('Rune', (0.5, 0.1, 2.8 if (d * 2) % 3 else 1.4), mul(mul(at(0, y, 0), ry(a)), at(0, 0, d)), RUNE, 'Neon', tags=['Rune'], solid=False)
    # A sign for each element at the four quarters.
    for i, c in enumerate([(196, 88, 40), (150, 118, 80), (58, 128, 190), (160, 200, 190)]):
        a = i / 4 * math.tau + math.pi / 4
        base = mul(mul(at(0, 0.14, 0), ry(a)), at(0, 0, 45))
        for k in range(3):  # a triangle, up for fire and air, down for water and earth
            t = k / 3 * math.tau + (math.pi if i in (1, 2) else 0)
            part('Sign', (6.2, 0.12, 0.6), mul(mul(base, ry(t)), at(0, 0, 1.9)), c, 'Neon', tags=['Rune'], solid=False)
        if i in (1, 3):
            part('Sign', (4, 0.12, 0.5), mul(base, at(0, 0, 0.4)), c, 'Neon', tags=['Rune'], solid=False)
    # The kerb, and a wall nobody sees that keeps a hard blow from throwing you out.
    ring('Kerb', 65.2, 48, 3, 2.6, 0.5, stone, 'Slate', gap=0.02, skip=gate(0.13))
    ring('Edge', 67.5, 32, 1, 70, 34, (255, 255, 255), 'SmoothPlastic', gap=-0.04, skip=gate(0.1), see=1)

    # Gates of standing stone.
    broken = {2: 'fallen', 7: 'one', 10: 'low'}
    for i in range(14):
        a = i / 14 * math.tau
        if abs(math.atan2(math.sin(a), math.cos(a))) < 0.1:
            continue  # the way in has its own
        f = mul(mul(at(0, 0, 0), ry(a + rnd.uniform(-0.03, 0.03))), at(0, 0, 84 + rnd.uniform(-1, 1)))
        high = rnd.uniform(19, 24)
        what = broken.get(i)
        for s in (-1, 1):
            h = high * (0.45 if what == 'low' and s == 1 else 1)
            if what == 'one' and s == 1:
                part('Fallen', (4.6, 5, high), mul(mul(f, at(6, 1.6, 8)), mul(ry(0.5), rx(0.06))), stone())
                continue
            part('Stone', (4.6, h + 4, 5.4), mul(mul(f, at(s * 6.2, h / 2 - 2, 0)), mul(rz(-s * 0.035), ry(rnd.uniform(-0.1, 0.1)))), stone())
            part('Mark', (1.1, 4.2, 0.2), mul(mul(f, at(s * 6.2, h * 0.6, -2.75)), rz(-s * 0.035)), RUNE, 'Neon', tags=['Rune'], solid=False)
        if not what:
            part('Lintel', (18.4, 4, 6), mul(mul(f, at(0, high + 1.7, 0)), rz(rnd.uniform(-0.02, 0.02))), stone())
        elif what == 'fallen':
            part('Lintel', (16, 4, 5.4), mul(mul(f, at(0, 1.4, -8)), mul(ry(0.4), rz(0.12))), stone())

    # Bowls of fire between them.
    for i in range(8):
        a = i / 8 * math.tau + math.pi / 8
        f = mul(ry(a), at(0, 0, 73.5))
        part('Post', (3, 7, 3), mul(f, at(0, 2.6, 0)), stone())
        part('Bowl', (1.8, 5.6, 5.6), mul(mul(f, at(0, 6.8, 0)), rz(math.pi / 2)), (70, 60, 62), 'Metal', 'Cylinder')
        part('Coals', (0.6, 4.4, 4.4), mul(mul(f, at(0, 7.6, 0)), rz(math.pi / 2)), (255, 120, 36), 'Neon', 'Cylinder', fire=True, solid=False)

    # The terrace, where the old stone stands.
    part('Terrace', (44, 6, 66), at(0, -3, 104), (124, 114, 106), 'Pavement')
    part('Path', (16, 0.2, 58), at(0, 0.02, 98), (104, 98, 96), 'Slate')
    for s in (-1, 1):
        for k in range(6):
            part('Kerb', (3, 3 + rnd.uniform(-0.5, 1.4), 9.6), mul(at(s * 23, 0.8, 77 + k * 10.4), ry(rnd.uniform(-0.05, 0.05))), stone())
        part('Gate stone', (6, 30, 6.4), mul(at(s * 12, 13, 71), rz(-s * 0.03)), stone())
        part('Mark', (1.4, 7, 0.2), at(s * 11.6, 15, 74.3), (120, 220, 200), 'Neon', solid=False)
        part('Post', (3, 5, 3), at(s * 17, 2, 118), stone())
        part('Coals', (0.6, 3.6, 3.6), mul(at(s * 17, 4.8, 118), rz(math.pi / 2)), (255, 120, 36), 'Neon', 'Cylinder', fire=True, solid=False)
    part('Gate lintel', (34, 5, 7.4), at(0, 30, 71), (118, 108, 100))
    part('Back', (47, 5, 3), at(0, 1.4, 138), (110, 102, 98))
    # Loose rock beyond the stones.
    for _ in range(26):
        a, r, s = rnd.uniform(0, math.tau), rnd.uniform(100, 165), rnd.uniform(2, 7)
        if abs(math.atan2(math.sin(a), math.cos(a))) < 0.35:
            continue
        part('Rock', (s * 1.4, s, s * 1.2), mul(mul(ry(a), at(0, s * 0.2 - 1, r)), mul(ry(rnd.uniform(0, 6)), rx(rnd.uniform(-0.4, 0.4)))), stone(), 'Rock')
    return parts
