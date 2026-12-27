"""Turns the renders into the files the site loads (assets/images/room/).
  python export.py day|night room pano.png       the whole room, 2k and 4k
  python export.py day|night walk folder         the steps of the walk in (00.png ...)
  python export.py day|night slices folder       the sharp slices (0.png ... 7.png)
  python export.py depth folder                  distances for the walk (00.exr ...), the same by day and night"""
import os, sys
import numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets/images/room/'); os.makedirs(OUT, exist_ok=True)
what, *a = sys.argv[1:]
def names(folder, ext): return sorted(f for f in os.listdir(folder) if f.endswith(ext))
if what == 'depth':
    import bpy
    for f in names(a[0], '.exr'):
        im = bpy.data.images.load(os.path.abspath(f'{a[0]}/{f}')); im.colorspace_settings.name = 'Non-Color'; w, h = im.size
        d = np.empty(w * h * im.channels, np.float32); im.pixels.foreach_get(d); d = d.reshape(h, w, im.channels)[::-1, :, 0]
        d = np.clip(d / 12.75, 0, .9999) * 255; hi = np.floor(d); lo = np.round((d - hi) * 16) * 15.9375  # to 3 mm, which keeps the files small
        Image.fromarray(np.dstack([hi, lo, hi * 0]).astype(np.uint8)).save(OUT + f'w{f[:2]}.webp', lossless=True, quality=90, method=5)
elif a[0] == 'room':
    im = Image.open(a[1]).convert('RGB')
    for name, w, q in (('4k', 4096, 84), ('2k', 2048, 72)): im.resize((w, round(im.height * w / im.width)), Image.LANCZOS).save(OUT + f'{what}-room-{name}.webp', quality=q, method=6)
else:
    for f in names(a[1], '.png'): Image.open(f'{a[1]}/{f}').convert('RGB').save(OUT + f"{what}-{'w' if a[0] == 'walk' else 's'}{f[:-4]}.webp", quality=84, method=5)
fs = sorted(os.listdir(OUT)); print(len(fs), 'files', sum(os.path.getsize(OUT + f) for f in fs) // 1024, 'KB')
