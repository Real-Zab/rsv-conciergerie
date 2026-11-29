#!/usr/bin/env python3
"""Prépare les photos du site : tri, doublons, WebP en deux tailles, manifeste.

Usage : python3 outils/photos.py <dossier_source_des_photos>
Le dossier source contient les dossiers accueil/, residences/, vehicules/, hotels/, ...
Résultat : public/photos/<nom>-768.webp et <nom>-1536.webp, plus outils/photos.json.
Les noms sont stables : pour remplacer une photo de démo par une vraie, gardez le même nom.
"""
import hashlib, json, os, sys
from PIL import Image

src = sys.argv[1]
here = os.path.dirname(os.path.abspath(__file__))
out = os.path.join(here, '..', 'public', 'photos')
os.makedirs(out, exist_ok=True)

# (dossier, sous-dossier) -> (préfixe de nom, alt FR, alt EN)
CATS = {
    ('residences', 'villas-et-appartements'): ('residences', 'Résidence de standing à Dakar', 'High-end residence in Dakar'),
    ('hotels', 'chambres-et-suites'): ('hotels-chambres', 'Chambre ou suite d’hôtel', 'Hotel room or suite'),
    ('hotels', 'facades-et-exterieurs'): ('hotels-facades', 'Façade et extérieurs d’un hôtel', 'Hotel façade and grounds'),
    ('hotels', 'halls-et-receptions'): ('hotels-halls', 'Hall et réception d’hôtel', 'Hotel lobby and reception'),
    ('hotels', 'piscines-et-jardins'): ('hotels-piscines', 'Piscine et jardin d’hôtel', 'Hotel pool and garden'),
    ('hotels', 'services-et-details'): ('hotels-services', 'Service et détails d’hôtel', 'Hotel service and details'),
    ('restaurants', 'boissons-sans-alcool'): ('restaurants-boissons', 'Boisson servie à table', 'Drink served at the table'),
    ('restaurants', 'plats-signature'): ('restaurants-plats', 'Plat signature d’un restaurant', 'Restaurant signature dish'),
    ('restaurants', 'salles-et-ambiances'): ('restaurants-salles', 'Salle de restaurant', 'Restaurant dining room'),
    ('restaurants', 'terrasses'): ('restaurants-terrasses', 'Terrasse de restaurant face à la mer', 'Seaside restaurant terrace'),
    ('vehicules', 'berlines'): ('vehicules-berlines', 'Berline de prestige', 'Prestige sedan'),
    ('vehicules', 'cabriolets'): ('vehicules-cabriolets', 'Cabriolet de luxe', 'Luxury convertible'),
    ('vehicules', 'limousines'): ('vehicules-vans-limousine', 'Intérieur de véhicule de cérémonie', 'Ceremonial vehicle interior'),
    ('vehicules', 'suv-4x4'): ('vehicules-suv', 'SUV et 4x4 de luxe', 'Luxury SUV and 4x4'),
    ('vehicules', 'vans-minibus'): ('vehicules-vans', 'Van de prestige', 'Prestige van'),
    ('experiences', 'destinations-et-nautisme'): ('experiences-destinations', 'Destination et sortie en mer', 'Destination and boat trip'),
    ('experiences', 'spa-bien-etre'): ('experiences-spa', 'Spa et soins', 'Spa and treatments'),
    ('experiences', 'sport-bien-etre'): ('experiences-sport', 'Sport et bien-être', 'Fitness and wellness'),
    ('evenements', 'mariages'): ('evenements-mariages', 'Mariage en bord de mer', 'Seaside wedding'),
    ('evenements', 'receptions'): ('evenements-receptions', 'Réception et décor', 'Reception and decor'),
    ('adhesion-a-propos', 'conciergerie-et-accueil'): ('conciergerie', 'Conciergerie et accueil', 'Concierge and welcome'),
}
SKIP = {('vehicules', 'planches-contact')}   # montages de plusieurs vues, pas des photos
HOME = ('accueil', 'visuels-principaux')     # copies d'images déjà classées ailleurs

def key(path):
    im = Image.open(path).convert('L').resize((32, 32))
    return hashlib.md5(im.tobytes()).hexdigest()

# 1) repérer les doublons
seen = {}
for d in sorted(os.listdir(src)):
    dp = os.path.join(src, d)
    if not os.path.isdir(dp):
        continue
    for s in sorted(os.listdir(dp)):
        sp = os.path.join(dp, s)
        if not os.path.isdir(sp) or (d, s) in SKIP:
            continue
        for f in sorted(os.listdir(sp)):
            if f.lower().endswith('.jpg'):
                seen.setdefault(key(os.path.join(sp, f)), []).append(((d, s), os.path.join(sp, f)))

manifest, counters, dups, orphans = {}, {}, 0, []
canon = []   # (préfixe, nom de fichier d'origine, chemin) : numérotation dans l'ordre alphabétique des fichiers
for k, items in seen.items():
    real = [i for i in items if i[0] != HOME]
    if not real:
        orphans.append(items[0][1])
        continue
    dups += len(items) - 1
    (cat, path) = real[0]
    canon.append((CATS[cat][0], cat, os.path.basename(path), path))
for pre, cat, base, path in sorted(canon, key=lambda c: (c[0], c[2])):
    _, alt_fr, alt_en = CATS[cat]
    counters[pre] = counters.get(pre, 0) + 1
    name = f'{pre}-{counters[pre]:02d}'
    im = Image.open(path).convert('RGB')
    w, h = im.size
    for width in (768, 1536):
        tw = min(width, w)
        th = round(h * tw / w)
        im.resize((tw, th), Image.LANCZOS).save(os.path.join(out, f'{name}-{width}.webp'), 'WEBP', quality=78, method=5)
    manifest[name] = {'w': w, 'h': h, 'fr': alt_fr, 'en': alt_en, 'src': base}

json.dump(manifest, open(os.path.join(here, 'photos.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(len(manifest), 'photos,', dups, 'doublons écartés,', len(orphans), 'visuels d’accueil sans original ailleurs')
for o in orphans:
    print('  seul à l’accueil :', o)
for pre in sorted(counters):
    print(f'  {pre}: {counters[pre]}')
