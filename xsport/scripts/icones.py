# Génère les icônes PNG de XSPORT (X citron devant, trait blanc derrière, fond noir).
# Usage : python scripts/icones.py   (depuis le dossier xsport/)
from PIL import Image, ImageDraw
import os

NOIR, CITRON, BLANC = (11, 12, 10), (217, 229, 25), (255, 255, 255)
TRAIT_ARRIERE = [(68, 10), (90, 10), (32, 90), (10, 90)]
TRAIT_AVANT   = [(10, 10), (32, 10), (90, 90), (68, 90)]

def icone(taille, part_x, rayon=0.0):
    s = 4  # suréchantillonnage pour des bords nets
    T = taille * s
    img = Image.new('RGBA', (T, T), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    if rayon:
        d.rounded_rectangle([0, 0, T - 1, T - 1], radius=int(T * rayon), fill=NOIR)
    else:
        d.rectangle([0, 0, T, T], fill=NOIR)
    cote = T * part_x
    o = (T - cote) / 2
    pt = lambda p: (o + p[0] / 100 * cote, o + p[1] / 100 * cote)
    d.polygon([pt(p) for p in TRAIT_ARRIERE], fill=BLANC)
    gouttiere = max(1, int(cote * 0.035))
    av = [pt(p) for p in TRAIT_AVANT]
    for a, b in zip(av, av[1:] + av[:1]):   # bordure noire autour du trait avant : l'espace entre les deux traits
        d.line([a, b], fill=NOIR, width=2 * gouttiere)
    d.polygon([pt(p) for p in TRAIT_AVANT], fill=CITRON)
    return img.resize((taille, taille), Image.LANCZOS)

os.makedirs('public/icons', exist_ok=True)
icone(192, 0.62).save('public/icons/icon-192.png')
icone(512, 0.62).save('public/icons/icon-512.png')
icone(512, 0.48).save('public/icons/maskable-512.png')
icone(180, 0.62).convert('RGB').save('public/icons/apple-touch-icon.png')
icone(64, 0.70, rayon=0.22).save('public/icons/favicon-64.png')
print('Icônes créées dans public/icons')
