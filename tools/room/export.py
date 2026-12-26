"""Turns the renders into the files the site loads.  python export.py pano.png front.png mid.png depth.npy front-depth.npy mid-depth.npy"""
import os, sys
import numpy as np
from PIL import Image, ImageFilter
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets/images/room/'); os.makedirs(OUT, exist_ok=True)
pano, front, mid, dep, depf, depm = sys.argv[1:]
im = Image.open(pano).convert('RGB')
for name, w, q in (('8k', 8192, 82), ('4k', 4096, 82), ('2k', 2048, 72)):
    if im.width >= w * .99 or name == '2k' or (name == '4k' and im.width >= 2048): im.resize((w, round(im.height * w / im.width)), Image.LANCZOS).save(OUT + f'room-{name}.webp', quality=q, method=6)
for src, name in ((front, 'front'), (mid, 'mid')): Image.open(src).convert('RGB').save(OUT + f'{name}.webp', quality=82, method=6)
for src, name in ((dep, 'room'), (depf, 'front'), (depm, 'mid')):
    d = np.clip(np.load(src) / 12.75, 0, .9999) * 255; hi = np.floor(d); lo = np.floor((d - hi) * 255)
    Image.fromarray(np.dstack([hi, lo, hi * 0]).astype(np.uint8)).save(OUT + f'{name}-depth.png', optimize=True)
for f in sorted(os.listdir(OUT)): print(f, os.path.getsize(OUT + f) // 1024, 'KB')
