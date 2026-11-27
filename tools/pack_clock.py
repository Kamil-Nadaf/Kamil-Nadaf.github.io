"""
pack_clock.py — turn Manim's transparent PNG frames into the hero animation.

Manim's Cairo renderer writes premultiplied colours into transparent PNGs, so
translucent shapes come out darker than they should. This script divides the
colour by alpha, then packs an animated WebP (and a still PNG for reduced motion).

  python3 tools/pack_clock.py <frames-dir> [out-dir]
"""
import glob, os, subprocess, sys, tempfile
import numpy as np
from PIL import Image

src = sys.argv[1]
out = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(__file__), "..", "assets", "media")
tmp = tempfile.mkdtemp()
frames = sorted(glob.glob(os.path.join(src, "*.png")))
for i, f in enumerate(frames):
    a = np.asarray(Image.open(f).convert("RGBA")).astype(np.float32)
    al = a[..., 3:4] / 255.0
    a[..., :3] = np.clip(a[..., :3] / np.maximum(al, 1e-4), 0, 255)
    Image.fromarray(a.astype(np.uint8), "RGBA").save(os.path.join(tmp, f"f{i:04d}.png"))
subprocess.check_call(["ffmpeg", "-y", "-loglevel", "error", "-framerate", "20", "-i", os.path.join(tmp, "f%04d.png"),
                       "-vf", "fps=15,scale=560:560:flags=lanczos", "-loop", "0", "-c:v", "libwebp_anim",
                       "-quality", "60", "-compression_level", "4", os.path.join(out, "clock-grb.webp")])
Image.open(os.path.join(tmp, f"f{len(frames)//4:04d}.png")).resize((560, 560), Image.LANCZOS).save(os.path.join(out, "clock-grb.png"))
