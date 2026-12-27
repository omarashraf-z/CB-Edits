"""Puts the renders of building.py on the page: pictures into assets/images/who/, places of the windows into assets/css/building.css.
  python export_building.py <folder with day.png night.png day-phone.png night-phone.png and their .json> [css]"""
import json, os, sys
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); A = HERE + '/../../assets/'; src = sys.argv[1]
def css(info):
    out = [f'.bd{{--ratio:{info["ratio"]}}}']
    for k, e in info['items'].items():
        g = .5  # the pictures reach a little behind the frames
        x, y, w, h = e['x'] - g, e['y'] - g * .5, e['w'] + 2 * g, e['h'] + g
        if k == 'crest': out.append(f'.bd-crest{{left:{x + w / 2:.2f}%;top:{y + h / 2:.2f}%;width:{w * .74:.2f}%}}'); continue
        out.append(f'.bw--{k}{{left:{x:.2f}%;top:{y:.2f}%;width:{w:.2f}%;height:{h:.2f}%;--lx:{(e["lx"] - x) / w * 100:.1f}%;--ly:{(e["ly"] - y) / h * 100:.1f}%;--turn:{e["turn"]}deg}}')
    return out
d, p = (json.load(open(f'{src}/{n}.json')) for n in ('day', 'day-phone'))
open(A + 'css/building.css', 'w').write('/* Made by tools/room/export_building.py: where the windows of the Who We Are building are. Its look is in city.css. */\n' + '\n'.join(css(d)) + '\n@media (max-width:767px){\n' + '\n'.join('  ' + l for l in css(p)) + '\n}\n')
if 'css' not in sys.argv:
    for n in ('day', 'night', 'day-phone', 'night-phone'):
        if os.path.exists(f'{src}/{n}.png'): Image.open(f'{src}/{n}.png').save(A + f'images/who/building-{n}.webp', quality=84, alpha_quality=90, method=5); print(n, os.path.getsize(A + f'images/who/building-{n}.webp') // 1024, 'KB')
