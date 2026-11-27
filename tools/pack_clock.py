"""
pack_clock.py — finish the two Manim stills for the hero.

Manim's Cairo renderer writes premultiplied colours into transparent PNGs, so
see-through shapes come out darker than they should. This divides colour by
alpha, adds a fixed paper-tooth grain to the pencil lines, and saves WebPs.

  python3 tools/pack_clock.py <ClockGRB.png> <ClockDots.png> [out-dir]
"""
import os, sys
import numpy as np
from PIL import Image, ImageFilter

base, dots = sys.argv[1], sys.argv[2]
out = sys.argv[3] if len(sys.argv) > 3 else os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets", "media")


def finish(path, grain=True):
    a = np.asarray(Image.open(path).convert("RGBA")).astype(np.float32)
    al = a[..., 3:4] / 255.0
    a[..., :3] = np.clip(a[..., :3] / np.maximum(al, 1e-4), 0, 255)
    if grain:
        h, w = a.shape[:2]
        g = Image.fromarray((np.random.default_rng(3).random((h, w)) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(.8))
        g = np.asarray(g).astype(np.float32)
        g = (g - g.min()) / (g.max() - g.min())
        a[..., 3] *= 0.6 + 0.4 * np.clip((g - .25) * 2.2, 0, 1)
    return Image.fromarray(a.astype(np.uint8), "RGBA")


finish(base).save(os.path.join(out, "clock-grb.webp"), "WEBP", quality=86, method=6)
finish(dots, grain=False).save(os.path.join(out, "clock-dots.webp"), "WEBP", quality=90, method=6)
print("saved", out)
