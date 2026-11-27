"""
clock_grb.py — hero art for the personal site: a clock whose centre is a
gamma-ray-burst engine firing two jets.

Decorative only: no numbers, units or physics claims are drawn. The disk sits
perpendicular to the jets, as in the usual cartoon of a burst engine.

Render (Manim CE 0.18.1, same engine as the Astro-Video pipeline):
  docker exec grb-video manim render --save_pngs tools/clock_grb.py ClockGRB
  python3 tools/clock_grb_pack.py    # frames -> assets/media/clock-grb.webp + clock-grb.png

Transparent background, 8 s seamless loop. Colours are the site's (content.yml
theme); change INK / LIGHT / ACCENT below to match another preset.
"""
import glob
import os
import tempfile

import numpy as np
from manim import *  # noqa: F401,F403
from fontTools.ttLib import TTCollection, TTFont
from fontTools.pens.svgPathPen import SVGPathPen

INK = "#111519"
LIGHT = "#F4F6F5"
ACCENT = "#1A6E3D"

config.pixel_width = 720
config.pixel_height = 720
config.frame_width = 8
config.frame_height = 8
config.frame_rate = 20
config.transparent = True
config.background_opacity = 0.0

LOOP = 8.0          # seconds, seamless
R = 3.0             # clock radius
ANG = 45 * DEGREES  # jet direction


def _font():
    here = os.path.dirname(os.path.abspath(__file__))
    cands = [
        os.path.join(here, "..", "assets", "fonts", "serif.ttf"),
        "/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc",
        "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf",
    ]
    try:
        import matplotlib
        cands.append(os.path.join(os.path.dirname(matplotlib.__file__), "mpl-data/fonts/ttf/DejaVuSerif-Bold.ttf"))
    except Exception:
        pass
    for p in cands:
        if os.path.exists(p):
            return TTCollection(p).fonts[0] if p.endswith(".ttc") else TTFont(p)
    raise RuntimeError("no serif font found")


def numeral(text, height):
    """Roman numeral as filled vector shapes (works without Pango/LaTeX)."""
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
    m.set_fill(INK, 1).set_stroke(width=0)
    m.set_height(height)
    return m


def unit(a):
    return np.array([np.cos(a), np.sin(a), 0])


class ClockGRB(Scene):
    def construct(self):
        t = ValueTracker(0)
        d, n = unit(ANG), unit(ANG + PI / 2)

        # ── clock face ──────────────────────────────────────────────
        outer = Circle(radius=R, stroke_color=INK, stroke_width=4).set_fill(opacity=0)
        inner = Circle(radius=R * 0.9, stroke_color=INK, stroke_width=1.6).set_fill(opacity=0)
        self.add(outer, inner)

        ticks = VGroup(*[
            Line(unit(i * TAU / 60) * (R * 0.94), unit(i * TAU / 60) * (R * 0.985),
                 stroke_color=INK, stroke_width=3.2 if i % 5 == 0 else 1.6)
            for i in range(60)
        ])
        ticks.add_updater(lambda m: m.become(self._ticks_at(t.get_value())))
        self.add(ticks)

        for k in range(12):
            a = PI / 2 - k * TAU / 12
            txt = ["XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"][k]
            self.add(numeral(txt, 0.34).move_to(unit(a) * R * 0.78))

        dash = DashedVMobject(Circle(radius=R * 0.55, stroke_color=INK, stroke_width=1.6),
                              num_dashes=36, dashed_ratio=0.62)
        dash.add_updater(lambda m: m.rotate(0, about_point=ORIGIN))  # static; kept for editing
        self.add(dash)

        # ── hands ───────────────────────────────────────────────────
        def hand(turns, length, width):
            def make():
                a = PI / 2 - turns * TAU * t.get_value()
                return Line(ORIGIN, unit(a) * length, stroke_color=INK, stroke_width=width,
                            cap_style=CapStyleType.ROUND)
            return always_redraw(make)
        self.add(hand(1, R * 0.5, 6), hand(4, R * 0.74, 3.6))

        # ── jets (disk is perpendicular to them) ────────────────────
        L = 7.4
        segs = 90
        for sgn in (1, -1):
            for i in range(segs):
                a0, a1 = i / segs, (i + 1) / segs
                fade = (1 - a0) ** 1.3
                w = 0.09 + 0.22 * a0
                p0, p1 = sgn * d * (0.2 + L * a0), sgn * d * (0.2 + L * a1)
                self.add(Polygon(p0 + n * w, p1 + n * w, p1 - n * w, p0 - n * w,
                                 fill_color=LIGHT, fill_opacity=min(1, 1.15 * fade), stroke_width=0))
            for off, o in ((0.20, .45), (-0.20, .45), (0.34, .25), (-0.34, .25)):
                for i in range(14):
                    a0, a1 = i / 14, (i + 1) / 14
                    p0 = sgn * d * (0.5 + 6.5 * a0) + n * off * (0.2 + 2.2 * a0) * 0.6
                    p1 = sgn * d * (0.5 + 6.5 * a1) + n * off * (0.2 + 2.2 * a1) * 0.6
                    self.add(Line(p0, p1, stroke_color=INK, stroke_width=0.8,
                                  stroke_opacity=o * (1 - a0)))

            # knots travelling outward, three per jet, evenly phased, loop every 2 s
            for ph in (0.0, 1 / 3, 2 / 3):
                dot = Dot(radius=0.07, color=ACCENT)
                ring = Circle(radius=0.1, stroke_color=ACCENT, stroke_width=2).set_fill(opacity=0)

                def upd(m, ph=ph, sgn=sgn):
                    s = ((t.get_value() * 4 + ph) % 1)
                    e = 1 - (1 - s) ** 2
                    r = 0.45 + 6.2 * e
                    m.move_to(sgn * d * r)
                    k = max(0.0, 1 - s ** 3)
                    m.set_opacity(k) if isinstance(m, Dot) else m.set_stroke(opacity=k)
                    if not isinstance(m, Dot):
                        m.scale_to_fit_width(0.2 + 0.55 * s)
                    return m
                dot.add_updater(upd)
                ring.add_updater(upd)
                self.add(ring, dot)

        # ── engine ──────────────────────────────────────────────────
        disk = Ellipse(width=0.42, height=1.34, stroke_color=INK, stroke_width=3).set_fill(LIGHT, 1)
        mid = Ellipse(width=0.22, height=0.78, stroke_width=0).set_fill(INK, 1)
        core = Circle(radius=0.17, stroke_color=LIGHT, stroke_width=3).set_fill(INK, 1)
        eng = VGroup(disk, mid, core).rotate(ANG - 0)  # long axis ⟂ jets
        eng.rotate(0)
        self.add(eng)

        self.play(t.animate.set_value(1), run_time=LOOP, rate_func=linear)

    @staticmethod
    def _ticks_at(tv):
        shift = -12 * (TAU / 60) * tv   # 12 pitches per loop → seamless
        g = VGroup(*[
            Line(unit(i * TAU / 60 + shift) * (R * 0.94), unit(i * TAU / 60 + shift) * (R * 0.985),
                 stroke_color=INK, stroke_width=3.2 if i % 5 == 0 else 1.6)
            for i in range(60)
        ])
        return g
