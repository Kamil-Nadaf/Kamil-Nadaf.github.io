"""
clock_grb.py — hero art for the personal site: a pencil-sketch clock with a
gamma-ray-burst engine at its centre and two flat triangular jets.

Decorative only: no numbers, units or physics claims. There are no clock
hands; the engine takes their place at the centre.

Render (Manim CE 0.18.1, same engine as the Astro-Video pipeline):
  docker exec grb-video manim render --save_pngs tools/clock_grb.py ClockGRB
then un-premultiply the alpha (Manim writes premultiplied colours into the PNGs, which darkens
soft edges: see tools/pack_clock.py) and pack the frames (160 PNGs at 20 fps) into assets/media/clock-grb.webp with ffmpeg:
  ffmpeg -framerate 20 -i frames/%04d.png -vf fps=15,scale=560:560 -loop 0 \
         -c:v libwebp_anim -quality 60 assets/media/clock-grb.webp

Transparent background, 8 s seamless loop. Change INK / VEIL below to match
another site colour preset.
"""
import os
import tempfile

import numpy as np
from manim import *  # noqa: F401,F403
from fontTools.ttLib import TTCollection, TTFont
from fontTools.pens.svgPathPen import SVGPathPen

INK = "#14181B"
VEIL = "#F6F7F4"     # the pale, see-through jets
ACCENT = "#1A6E3D"   # engine core

config.pixel_width = 720
config.pixel_height = 720
config.frame_width = 8
config.frame_height = 8
config.frame_rate = 20
config.transparent = True
config.background_opacity = 0.0

LOOP = 8.0
R = 2.9
ANG = 45 * DEGREES


def unit(a):
    return np.array([np.cos(a), np.sin(a), 0.0])


# ── hand-drawn feel: every line wobbles a little and is drawn twice ────────
def rough_circle(r, seed, amp=0.0035, width=2.0, opacity=0.9, dashed=False):
    rng = np.random.default_rng(seed)
    p = rng.uniform(0, TAU, 3)
    th = np.linspace(0, TAU, 220, endpoint=False)
    rr = r * (1 + amp * (np.sin(3 * th + p[0]) + .6 * np.sin(7 * th + p[1]) + .4 * np.sin(13 * th + p[2])))
    pts = np.stack([rr * np.cos(th), rr * np.sin(th), np.zeros_like(th)], 1)
    m = VMobject(stroke_color=INK, stroke_width=width, stroke_opacity=opacity, fill_opacity=0)
    m.set_points_smoothly(np.vstack([pts, pts[:1]]))
    return DashedVMobject(m, num_dashes=60, dashed_ratio=0.55) if dashed else m


def rough_line(a, b, seed, amp=0.006, width=1.6, opacity=0.85):
    rng = np.random.default_rng(seed)
    a, b = np.array(a, float), np.array(b, float)
    d = b - a
    nrm = np.array([-d[1], d[0], 0.0]) / (np.linalg.norm(d) + 1e-9)
    n = 10
    ph = rng.uniform(0, TAU, 2)
    pts = [a + d * k / n + nrm * amp * (np.sin(5 * k / n + ph[0]) + .5 * np.sin(11 * k / n + ph[1])) for k in range(n + 1)]
    m = VMobject(stroke_color=INK, stroke_width=width, stroke_opacity=opacity, fill_opacity=0)
    m.set_points_smoothly(np.array(pts))
    return m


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


def numeral(text, height):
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
    m.set_fill(INK, 0.9).set_stroke(width=0)
    m.set_height(height)
    return m


class ClockGRB(Scene):
    def construct(self):
        t = ValueTracker(0)
        d, n = unit(ANG), unit(ANG + PI / 2)

        # ── faint construction lines, like a drafting sheet ─────────
        self.add(rough_line([-3.9, 0, 0], [3.9, 0, 0], 1, width=1.0, opacity=.28),
                 rough_line([0, -3.9, 0], [0, 3.9, 0], 2, width=1.0, opacity=.28),
                 rough_circle(R * 1.1, 3, amp=.006, width=1.1, opacity=.5, dashed=True))

        # ── clock face: double outer ring, ticks, numerals ──────────
        self.add(rough_circle(R, 4, width=4.2), rough_circle(R * 0.975, 5, width=1.6, opacity=.7),
                 rough_circle(R * 0.9, 6, width=1.4, opacity=.8))
        for i in range(60):
            a = i * TAU / 60
            big = i % 5 == 0
            self.add(rough_line(unit(a) * R * (0.915 if big else 0.935), unit(a) * R * 0.965, 10 + i,
                                amp=.006, width=2.8 if big else 1.4))
        names = ["XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"]
        for k, txt in enumerate(names):
            self.add(numeral(txt, 0.32).move_to(unit(PI / 2 - k * TAU / 12) * R * 0.77))

        # dotted inner ring (turns slowly, seamless: 8 dot pitches per loop)
        def dots():
            shift = -8 * (TAU / 72) * t.get_value()
            return VGroup(*[Dot(unit(i * TAU / 72 + shift) * R * 0.5, radius=0.022, color=INK, fill_opacity=.85)
                            for i in range(72)])
        self.add(always_redraw(dots))

        # ── two flat triangular jets ─────────────────────────────────
        L, half = 6.2, 0.78          # length, half-width at the far end
        for sgn in (1, -1):
            apex = sgn * d * 0.3
            far = sgn * d * L
            tri = Polygon(apex, far + n * half, far - n * half, stroke_width=0)
            tri.set_fill(VEIL, 0.55)
            self.add(tri)
            # pencil edges and a few hatch lines inside
            self.add(rough_line(apex, far + n * half, 20 + sgn, amp=.006, width=2.0, opacity=.9),
                     rough_line(apex, far - n * half, 30 + sgn, amp=.006, width=2.0, opacity=.9))
            for k, f in enumerate((-.55, -.25, .25, .55)):
                self.add(rough_line(apex + sgn * d * .4, far * .93 + n * half * f * .93, 40 + k + 5 * sgn,
                                    amp=.008, width=.9, opacity=.35))

            # a brighter band travels outward along each jet (2 passes per loop)
            def band(sgn=sgn, apex=apex):
                s = (t.get_value() * 2) % 1
                r0, r1 = 0.3 + (L - 0.3) * s, 0.3 + (L - 0.3) * min(1, s + .16)
                w = lambda r: (r - 0.3) / (L - 0.3) * half
                p = [sgn * d * r0 + n * w(r0), sgn * d * r1 + n * w(r1), sgn * d * r1 - n * w(r1), sgn * d * r0 - n * w(r0)]
                m = Polygon(*p, stroke_width=0)
                m.set_fill(VEIL, 0.5 * np.sin(PI * s))
                return m
            self.add(always_redraw(band))

        # ── engine: a plain circle in the centre ─────────────────────
        eng = Circle(radius=0.36, stroke_width=0).set_fill(VEIL, 1)
        self.add(eng, rough_circle(0.36, 60, amp=.006, width=3.0), rough_circle(0.25, 61, amp=.006, width=1.8),
                 Circle(radius=0.11, stroke_width=0).set_fill(ACCENT, 1))

        self.play(t.animate.set_value(1), run_time=LOOP, rate_func=linear)
