"""Turns the renders into the files the site loads (assets/images/room/).
  python export.py day|night pano.png front.png mid.png
  python export.py depth room.npy front.npy mid.npy"""
import os, sys
import numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets/images/room/'); os.makedirs(OUT, exist_ok=True)
what, *files = sys.argv[1:]
if what == 'depth':
    for src, name in zip(files, ('room', 'front', 'mid')):
        d = np.clip(np.load(src) / 12.75, 0, .9999) * 255; hi = np.floor(d); lo = np.floor((d - hi) * 255)
        Image.fromarray(np.dstack([hi, lo, hi * 0]).astype(np.uint8)).save(OUT + f'{name}-depth.png', optimize=True)
else:
    im = Image.open(files[0]).convert('RGB')
    for name, w, q in (('8k', 8192, 82), ('4k', 4096, 82), ('2k', 2048, 72)): (im if im.width == w else im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)).save(OUT + f'{what}-room-{name}.webp', quality=q, method=6)
    for src, name in zip(files[1:], ('front', 'mid')): Image.open(src).convert('RGB').save(OUT + f'{what}-{name}.webp', quality=82, method=6)
for f in sorted(os.listdir(OUT)): print(f, os.path.getsize(OUT + f) // 1024, 'KB')
