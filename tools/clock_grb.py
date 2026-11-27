"""
clock_grb.py — hero art for the personal site: a pencil-sketch clock with a
gamma-ray-burst engine at its centre and two flat triangular jets.

Decorative only: no numbers, units or physics claims. There are no clock
hands; the engine takes their place at the centre.

Look: every line is drawn two or three times, slightly off, with overshooting
ends (like a quick pencil study). The bezel is hatched and shaded on the
lower-left, the jets are soft washes with fan lines, and a few construction
lines and dots are left around the edges.

Two still layers (transparent, 1200 px). The page animates them with CSS: the
dotted ring turns slowly and a light band runs out along each jet.

Render (Manim CE 0.18.1, same engine as the Astro-Video pipeline):
  docker exec grb-video manim render -s tools/clock_grb.py ClockGRB ClockDots
then add pencil grain, fix Manim's premultiplied alpha and save the WebPs:
  python3 tools/pack_clock.py <ClockGRB.png> <ClockDots.png>
"""
import os
import tempfile

import numpy as np
from manim import *  # noqa: F401,F403
from fontTools.ttLib import TTCollection, TTFont
from fontTools.pens.svgPathPen import SVGPathPen

INK = "#2A2724"      # soft graphite
WASH = "#F4ECD6"     # warm pencil wash for the jets
VEIL = "#F6F2E8"
ACCENT = "#1A6E3D"

config.pixel_width = 1200
config.pixel_height = 1200
config.frame_width = 8
config.frame_height = 8
config.frame_rate = 20
config.transparent = True
config.background_opacity = 0.0

R = 2.9
ANG = 45 * DEGREES
RNG = np.random.default_rng(7)


def unit(a):
    return np.array([np.cos(a), np.sin(a), 0.0])


# ── pencil helpers: lots of strokes are batched into ONE mobject each ─────
def batch(strokes, width, opacity, color=INK):
    m = VMobject(stroke_color=color, stroke_width=width, stroke_opacity=opacity, fill_opacity=0)
    m.set_cap_style(CapStyleType.ROUND)
    for pts in strokes:
        if len(pts) < 2:
            continue
        m.start_new_path(pts[0])
        m.add_points_as_corners(pts[1:])
    return m


def sline(a, b, amp=0.012, n=9):
    a, b = np.array(a, float), np.array(b, float)
    d = b - a
    nrm = np.array([-d[1], d[0], 0.0]) / (np.linalg.norm(d) + 1e-9)
    ph = RNG.uniform(0, TAU, 2)
    k = np.linspace(0, 1, n)
    return [a + d * kk + nrm * amp * (np.sin(4 * kk + ph[0]) + .5 * np.sin(9 * kk + ph[1])) for kk in k]


def sarc(r, a0, a1, amp=0.006, n=None, cx=0.0, cy=0.0):
    n = n or max(8, int(abs(a1 - a0) / TAU * 160))
    ph = RNG.uniform(0, TAU, 3)
    th = np.linspace(a0, a1, n)
    rr = r * (1 + amp * (np.sin(3 * th + ph[0]) + .6 * np.sin(7 * th + ph[1]) + .4 * np.sin(13 * th + ph[2])))
    return [np.array([cx + q * np.cos(t), cy + q * np.sin(t), 0.0]) for q, t in zip(rr, th)]


def circle_passes(r, passes=((1.0, 0.0), (0.6, 0.004)), amp=0.006):
    """Several slightly different, overshooting loops, like a hand-drawn circle."""
    out = []
    for _, jit in passes:
        a0 = RNG.uniform(0, TAU)
        out.append(sarc(r * (1 + RNG.uniform(-jit, jit)), a0, a0 + TAU + RNG.uniform(.08, .3), amp))
    return out


def _font():
    here = os.path.dirname(os.path.abspath(__file__))
    cands = [os.path.join(here, "..", "assets", "fonts", "serif.ttf"),
             "/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc",
             "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf"]
    try:
        import matplotlib
        cands.append(os.path.join(os.path.dirname(matplotlib.__file__), "mpl-data/fonts/ttf/DejaVuSerif-Bold.ttf"))
    except Exception:
        pass
    for p in cands:
        if os.path.exists(p):
            return TTCollection(p).fonts[0] if p.endswith(".ttc") else TTFont(p)
    raise RuntimeError("no serif font found")


def numeral(text, height, opacity=0.88):
    """Roman numeral as filled vector shapes (no Pango or LaTeX needed)."""
    f = _font()
    gs, cmap, upm = f.getGlyphSet(), f.getBestCmap(), f["head"].unitsPerEm
    x, paths = 0, []
    for ch in text:
        name = cmap[ord(ch)]
        pen = SVGPathPen(gs)
        gs[name].draw(pen)
        paths.append(f'<path transform="translate({x},{upm}) scale(1,-1)" d="{pen.getCommands()}"/>')
        x += f["hmtx"][name][0]
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {x} {int(upm*1.2)}">{"".join(paths)}</svg>'
    fd, path = tempfile.mkstemp(suffix=".svg")
    with os.fdopen(fd, "w") as fh:
        fh.write(svg)
    m = SVGMobject(path)
    m.set_fill(INK, opacity).set_stroke(width=0)
    m.set_height(height)
    return m


class ClockGRB(Scene):
    def construct(self):
        d, n = unit(ANG), unit(ANG + PI / 2)

        # ── drafting-sheet marks around the drawing ─────────────────
        cons = [sline([-3.95, 0, 0], [3.95, 0, 0], .01), sline([0, -3.95, 0], [0, 3.95, 0], .01),
                sline([-3.35, 3.05, 0], [-2.6, 3.05, 0], .01), sline([-3.35, 3.05, 0], [-3.35, 2.3, 0], .01),
                sline([3.35, -3.05, 0], [2.6, -3.05, 0], .01), sline([3.35, -3.05, 0], [3.35, -2.3, 0], .01)]
        grid = []   # small x/y grid, bottom right
        for k in range(5):
            grid.append(sline([2.4 + k * .28, -3.55, 0], [2.4 + k * .28, -2.55, 0], .006))
            grid.append(sline([2.4, -3.55 + k * .25, 0], [3.5, -3.55 + k * .25, 0], .006))
        self.add(batch(cons, 1.0, .3), batch(grid, .8, .22))
        for ends in ([[2.4, -3.55, 0], [3.75, -3.55, 0]], [[2.4, -3.55, 0], [2.4, -2.35, 0]]):
            self.add(batch([sline(*ends, .005)], 1.2, .5))

        # dashed outer circle with two arrowheads (turning direction)
        dash = []
        a = 0.0
        while a < TAU:
            seg = RNG.uniform(.10, .17)
            dash.append(sarc(R * 1.13, a, a + seg, .004))
            a += seg + RNG.uniform(.05, .09)
        self.add(batch(dash, 1.4, .6))
        for ang, sgn in ((62 * DEGREES, 1), (242 * DEGREES, 1)):
            tip = unit(ang) * R * 1.13
            tan = unit(ang - PI / 2)
            nor = unit(ang)
            self.add(batch([[tip - tan * .22 + nor * .1, tip, tip - tan * .22 - nor * .1]], 1.6, .75))

        # ── clock face ──────────────────────────────────────────────
        self.add(batch(circle_passes(R, ((1, 0), (.8, .006), (.45, .010))), 3.8, .85),
                 batch(circle_passes(R * 0.955, ((1, 0), (.5, .005))), 1.6, .7),
                 batch(circle_passes(R * 0.895, ((1, 0), (.5, .005))), 1.4, .7),
                 batch(circle_passes(R * 0.62, ((1, 0),)), 1.0, .5))

        # hatched bezel, darker toward the lower left
        hatch, shade = [], []
        for i in range(260):
            th = i * TAU / 260 + RNG.uniform(-.004, .004)
            r0, r1 = R * RNG.uniform(.958, .966), R * RNG.uniform(.985, .995)
            slant = .035
            hatch.append(sline(unit(th) * r0, unit(th + slant) * r1, .004, 4))
            lit = .5 + .5 * np.cos(th - 225 * DEGREES)       # 1 on the shaded side
            if RNG.random() < lit ** 1.6:
                shade.append(sline(unit(th + .01) * r0, unit(th + .01 + slant * 1.3) * r1, .004, 4))
        self.add(batch(hatch, .9, .55), batch(shade, 1.0, .55))

        # ticks (hour ticks bold)
        small, big = [], []
        for i in range(60):
            th = i * TAU / 60 + RNG.uniform(-.003, .003)
            if i % 5 == 0:
                big.append(sline(unit(th) * R * .905, unit(th) * R * .95, .004, 4))
            else:
                small.append(sline(unit(th) * R * .925, unit(th) * R * .95, .003, 3))
        self.add(batch(small, 1.3, .7), batch(big, 3.0, .85))

        # numerals, each a touch off-level, with a faint pencil ghost
        names = ["XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"]
        for k, txt in enumerate(names):
            pos = unit(PI / 2 - k * TAU / 12) * R * 0.765
            tilt = RNG.uniform(-2.5, 2.5) * DEGREES
            ghost = numeral(txt, 0.31, .12).rotate(tilt).move_to(pos + np.array([.012, -.01, 0]))
            main = numeral(txt, 0.3, .9).rotate(tilt).move_to(pos)
            self.add(ghost, main)

        # ── two flat triangular jets, drawn as pencil washes ─────────
        L, half = 6.2, 0.80
        for sgn in (1, -1):
            apex, far = sgn * d * 0.35, sgn * d * L
            for k, (w, op) in enumerate(((1.0, .22), (.74, .2), (.5, .2), (.27, .2))):
                wob = RNG.uniform(.97, 1.03)
                tri = Polygon(apex, far + n * half * w * wob, far - n * half * w / wob, stroke_width=0)
                tri.set_fill(WASH, op)
                self.add(tri)
            edges = []
            for side in (1, -1):
                for rep in range(3):
                    off = RNG.uniform(-.01, .01)
                    edges.append(sline(apex + n * off, far + side * n * half + n * off, .012, 14))
            self.add(batch(edges[:2] + edges[3:5], 2.0, .85), batch([edges[2], edges[5]], 1.0, .4))
            fan = []                                     # pencil streaks along the flow
            for f in np.linspace(-.8, .8, 17):
                s_end = RNG.uniform(.45, 1.0)
                p1 = apex + (far - apex) * s_end + n * half * f * s_end
                fan.append(sline(apex + sgn * d * RNG.uniform(.3, .9), p1, .008, 12))
            self.add(batch(fan, .8, .24))
            arcs = []                                    # faint arcs across the jet
            base = ANG + (PI if sgn < 0 else 0)
            spread = np.arctan2(half, L) * 1.02
            for r in (1.75, 2.75, 3.9, 5.1):
                arcs.append(sarc(r, base - spread, base + spread, .004, 18, apex[0], apex[1]))
                arcs.append(sarc(r + .07, base - spread * .8, base + spread * .8, .004, 14, apex[0], apex[1]))
            self.add(batch(arcs, 1.1, .4))
            tick = []                                    # short slanted hatching on the shaded edge
            for j in range(26):
                s = RNG.uniform(.08, .9)
                c = sgn * d * (.35 + (L - .35) * s) - n * half * s * .93
                tick.append(sline(c, c + n * .28 * s + sgn * d * .08, .004, 3))
            self.add(batch(tick, .9, .35))

            # spray of specks beyond the clock
            specks = []
            for _ in range(22):
                r = RNG.uniform(3.6, 5.4)
                specks.append(Dot(sgn * d * r + n * RNG.normal(0, .55), radius=RNG.uniform(.01, .024),
                                  color=INK, fill_opacity=RNG.uniform(.4, .8)))
            self.add(*specks)

        # ── short rays around the engine ─────────────────────────────
        rays = []
        for i in range(28):
            th = i * TAU / 28 + RNG.uniform(-.04, .04)
            rays.append(sline(unit(th) * .55, unit(th) * RNG.uniform(.66, .78), .003, 3))
        self.add(batch(rays, 1.0, .45))

        # ── a small constellation, as on a star chart ────────────────
        c0 = unit(135 * DEGREES) * 1.92
        stars = [c0 + np.array(v) for v in ([0, 0, 0], [.2, .12, 0], [.36, -.02, 0], [.26, -.22, 0], [.52, .1, 0])]
        self.add(batch([sline(stars[i], stars[j], .003, 3) for i, j in ((0, 1), (1, 2), (2, 3), (2, 4))], .8, .4),
                 *[Dot(p, radius=RNG.uniform(.018, .03), color=INK, fill_opacity=.8) for p in stars])

        # ── engine: a plain circle in the centre ─────────────────────
        self.add(Circle(radius=0.47, stroke_width=0).set_fill(VEIL, 0.95))
        eh = []
        for i in range(70):
            th = i * TAU / 70
            lit = .5 + .5 * np.cos(th - 225 * DEGREES)
            if RNG.random() < .25 + .6 * lit:
                eh.append(sline(unit(th) * .335, unit(th + .12) * .455, .003, 3))
        self.add(batch(eh, .8, .5),
                 batch(circle_passes(0.47, ((1, 0), (.6, .008)), .004), 3.0, .88),
                 batch(circle_passes(0.33, ((1, 0), (.5, .008)), .004), 1.8, .8),
                 batch(circle_passes(0.2, ((1, 0),), .004), 1.3, .7),
                 Circle(radius=0.085, stroke_width=0).set_fill(ACCENT, .95))



class ClockDots(Scene):
    """The dotted ring on its own, so the page can turn it."""
    def construct(self):
        self.add(VGroup(*[Dot(unit(i * TAU / 72) * R * 0.545, radius=0.021, color=INK, fill_opacity=.8)
                          for i in range(72)]))
