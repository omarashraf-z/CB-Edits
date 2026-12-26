"""Draws the few pictures the Blender room needs: woven cane and what is on the screens."""
import math, os, random
from PIL import Image, ImageDraw, ImageFont, ImageFilter
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'tex')
INK, CREAM, ORANGE, GREY, CLAY = (26, 24, 22), (226, 217, 200), (235, 84, 24), (120, 112, 102), (134, 62, 34)

def cane():  # woven cane for the ahwa chairs, black = hole
    im = Image.new('L', (512, 512), 0); d = ImageDraw.Draw(im); q = 64
    for i in range(-8, 17):
        for o in (0, 14): d.line([(i * q + o, 0), (i * q + o, 512)], fill=230, width=7); d.line([(0, i * q + o), (512, i * q + o)], fill=230, width=7)
        d.line([(i * q, 0), (i * q + 512, 512)], fill=180, width=9); d.line([(i * q + 512, 0), (i * q, 512)], fill=180, width=9)
    im.save(f'{OUT}/cane.png')
def screens():
    im = Image.new('RGB', (1280, 800), (22, 22, 24)); d = ImageDraw.Draw(im); d.rectangle([40, 40, 860, 500], fill=(150, 128, 104)); d.polygon([(40, 500), (40, 330), (240, 200), (420, 330), (600, 170), (860, 360), (860, 500)], fill=(74, 62, 54)); d.ellipse([640, 80, 710, 150], fill=(240, 214, 176)); random.seed(2)
    d.rectangle([900, 40, 1240, 500], fill=(34, 34, 38))
    for i in range(8): d.rectangle([920, 70 + i * 50, 920 + random.randint(80, 290), 88 + i * 50], fill=(84, 84, 90))
    for r in range(4):
        x = 40
        while x < 1200: w = random.randint(50, 210); d.rectangle([x, 540 + r * 58, x + w - 6, 588 + r * 58], fill=random.choice([ORANGE, (96, 96, 104), (150, 146, 140), (62, 62, 68)])); x += w
    d.rectangle([610, 520, 614, 780], fill=(255, 255, 255)); im.save(f'{OUT}/edit.png')
    im = Image.new('RGB', (800, 600), (150, 146, 138)); d = ImageDraw.Draw(im)
    d.ellipse([190, 90, 610, 510], outline=(30, 29, 28), width=10); d.line([(0, 300), (800, 300)], fill=(30, 29, 28), width=4); d.line([(400, 0), (400, 600)], fill=(30, 29, 28), width=4); d.ellipse([230, 130, 570, 470], outline=(30, 29, 28), width=5)
    f = ImageFont.truetype(f'{OUT}/zt.ttf', 300); f.set_variation_by_axes([800]) if hasattr(f, 'set_variation_by_axes') else None
    d.text((400, 290), '3', font=f, fill=(24, 23, 22), anchor='mm')
    for y in range(0, 600, 4): d.line([(0, y), (800, y)], fill=tuple(int(v * .8) for v in (150, 146, 138)), width=1)
    im.filter(ImageFilter.GaussianBlur(1)).save(f'{OUT}/tv.png')
if __name__ == '__main__':
    cane(); screens()
