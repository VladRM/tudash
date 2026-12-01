#!/usr/bin/env python3
"""Desenează transcrierea unui nivel (levels/<slug>/transcription.js) PESTE pozele originale, ca să
verifici că fiecare obiect transcris stă exact peste ce a desenat copilul. Scrie câte un PNG pe imagine
(doar banda de jos a pozei, unde e nivelul).

Necesită Pillow și node (transcrierea e citită prin node).

    python tools/img_overlay.py SLUG_SAU_CALE OUT_DIR [Y_SUS]

SLUG_SAU_CALE = slug-ul nivelului (ex. candelabrul → levels/candelabrul/transcription.js) sau calea unui
fișier de transcriere. Pozele (images[].src) sunt căi față de rădăcina proiectului (ex. drawings/...).

Exemplu:
    python tools/img_overlay.py candelabrul /tmp/overlay      # scrie overlay_img1.png, overlay_img2.png

Culori: albastru = block, verde = slab, roșu = țepi, portocaliu = orb, magenta = pad,
violet = portal, turcoaz = linie decorativă.
"""
import json
import os
import subprocess
import sys
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def main():
    if len(sys.argv) < 3:
        print(__doc__)
        sys.exit(1)
    which, out_dir = sys.argv[1], sys.argv[2]
    if os.path.isfile(which):
        tr_path = os.path.abspath(which)
    else:
        tr_path = os.path.join(ROOT, 'levels', which, 'transcription.js')
        if not os.path.isfile(tr_path):
            print('Nu găsesc transcrierea: %s (nici fișier, nici levels/%s/transcription.js)' % (which, which))
            sys.exit(1)
    y_top = int(sys.argv[3]) if len(sys.argv) > 3 else 950
    data = json.loads(subprocess.check_output(
        ['node', '-e', 'const T=require(process.argv[1]);console.log(JSON.stringify({images:T.images,objects:T.objects}))', tr_path]))
    os.makedirs(out_dir, exist_ok=True)
    tr_dir = os.path.dirname(tr_path)
    for img in data['images']:
        # pozele sunt căutate față de rădăcina proiectului, apoi lângă transcriere
        src = next(p for p in [os.path.join(ROOT, img['src']), os.path.join(tr_dir, img['src'])] if os.path.exists(p))
        im = Image.open(src).convert('RGB')
        d = ImageDraw.Draw(im)
        floor = img['floorPy']
        for o in data['objects']:
            if o['img'] != img['id']:
                continue
            k = o['kind']
            if k == 'block':
                d.rectangle([o['x1'], o['y1'], o['x2'], o['y2']], outline=(0, 90, 255), width=4)
            elif k == 'slab':
                d.line([o['x1'], o['y'], o['x2'], o['y']], fill=(0, 160, 0), width=6)
            elif k == 'spikes' and o.get('dir') in ('left', 'right'):
                # țepi laterali: șir vertical y1..y2, baza la basePx, vârfurile la tipPx
                n = o['count']
                h = (o['y2'] - o['y1']) / n
                for i in range(n):
                    y = o['y1'] + i * h
                    d.polygon([(o['basePx'], y), (o['basePx'], y + h), (o['tipPx'], y + h / 2)], outline=(255, 0, 0), width=3)
            elif k == 'spikes':
                n = o['count']
                w = (o['x2'] - o['x1']) / n
                for i in range(n):
                    x = o['x1'] + i * w
                    d.polygon([(x, o['basePy']), (x + w, o['basePy']), (x + w / 2, o['tipPy'])], outline=(255, 0, 0), width=3)
            elif k == 'orb':
                d.ellipse([o['cx'] - 18, o['cy'] - 18, o['cx'] + 18, o['cy'] + 18], outline=(255, 140, 0), width=4)
            elif k == 'pad':
                d.rectangle([o['x1'], floor - 8, o['x2'], floor], outline=(255, 0, 255), width=4)
            elif k == 'portal':
                d.rectangle([o['x1'], o['y1'], o['x2'], o['y2']], outline=(160, 0, 255), width=4)
            elif k == 'line':
                d.line([tuple(p) for p in o['points']], fill=(0, 200, 200), width=3)
        out = os.path.join(out_dir, 'overlay_%s.png' % img['id'])
        im.crop((0, y_top, im.width, im.height)).save(out)
        print('scris', out)


if __name__ == '__main__':
    main()
