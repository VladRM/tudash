#!/usr/bin/env python3
"""Decupează o zonă dintr-o poză de desen, îi crește contrastul și desenează o grilă cu
coordonatele ORIGINALE în pixeli (linii la 50 px, etichete la 100 px pe x și 50 px pe y).
Folosit la transcriere: citești de pe grilă unde e fiecare obiect.

Necesită Pillow (vezi docs/desen-in-nivel.md, „Unelte").

    python tools/img_grid.py POZA OUT.png X0 X1 Y0 Y1 [SCALA]

Exemplu (treimea din stânga a benzii de jos):
    python tools/img_grid.py drawings/candelabrul_a.jpeg /tmp/g1a.png 0 750 1150 1500 1.6
"""
import sys
from PIL import Image, ImageDraw, ImageOps, ImageEnhance


def main():
    if len(sys.argv) < 7:
        print(__doc__)
        sys.exit(1)
    src, out = sys.argv[1], sys.argv[2]
    x0, x1, y0, y1 = map(int, sys.argv[3:7])
    scale = float(sys.argv[7]) if len(sys.argv) > 7 else 1.6
    im = Image.open(src).convert('L')
    im = ImageOps.autocontrast(im.crop((x0, y0, x1, y1)), cutoff=1)
    im = ImageEnhance.Contrast(im).enhance(1.6).convert('RGB')
    im = im.resize((int((x1 - x0) * scale), int((y1 - y0) * scale)), Image.LANCZOS)
    d = ImageDraw.Draw(im)
    for x in range((x0 // 50 + 1) * 50, x1, 50):
        X = (x - x0) * scale
        d.line([(X, 0), (X, im.height)], fill=(255, 0, 0) if x % 100 == 0 else (255, 180, 180), width=1)
        if x % 100 == 0:
            d.text((X + 2, 2), str(x), fill=(200, 0, 0))
    for y in range((y0 // 50 + 1) * 50, y1, 50):
        Y = (y - y0) * scale
        d.line([(0, Y), (im.width, Y)], fill=(0, 0, 255) if y % 100 == 0 else (180, 180, 255), width=1)
        d.text((2, Y + 2), str(y), fill=(0, 0, 200))
    im.save(out)
    print('scris', out)


if __name__ == '__main__':
    main()
