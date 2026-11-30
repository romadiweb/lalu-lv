"""Apply the owner's DOCX brief to the archived catalog without losing choices."""
import json
import re
import unicodedata
import xml.etree.ElementTree as ET
import zipfile
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
source = json.loads((ROOT / 'data/content-updates/2026-11-teething-source.json').read_text(encoding='utf-8'))
with zipfile.ZipFile(sys.argv[1]) as doc:
    ns = {'w': 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'}
    body = ET.fromstring(doc.read('word/document.xml'))
    paragraphs = [''.join(t.text or '' for t in p.findall('.//w:t', ns)).strip()
                  for p in body.findall('.//w:p', ns)]
starts = [i for i, p in enumerate(paragraphs) if p.startswith('Grabulītis, graužam lietas')]
descriptions = []
for start in starts:
    end = next(i for i in range(start, len(paragraphs)) if paragraphs[i].startswith('Ekrānā redzamais'))
    descriptions.append('\n\n'.join(re.sub(r'\s+', ' ', p).strip() for p in paragraphs[start:end + 1] if p))
assert len(descriptions) == 2


def slugify(text):
    return re.sub('[^a-z0-9]+', '-', unicodedata.normalize('NFD', text).encode('ascii', 'ignore').decode().lower()).strip('-')


products = []
assets = {}
families = []
for index, original in enumerate(source['products']):
    api = original['api']
    title = re.sub(r'\s+', ' ', api['name']).strip()
    old_slug = original['old_url'].rstrip('/').split('/')[-1]
    base_slug = slugify(old_slug)
    if base_slug.isdigit():
        base_slug = ('grauzamrinkis-' if original['category'] == 'grauzamrinki' else 'grabulisu-komplekts-') + base_slug
    # A source ID guarantees that separate photographs with identical headings stay separate.
    base_slug += '-' + original['external_id'] if not base_slug.endswith(original['external_id']) else ''
    is_ring = original['category'] == 'grauzamrinki'
    small = is_ring and api['price'] == 8
    description = ('Pieejami 10 gab.\n\n' + descriptions[1 if small else 0]) if is_ring else original['description']
    variants = api['variants']
    labels = [' / '.join(o['title'] for o in v['options']) for v in variants]
    packaging_only = bool(labels) and all(re.search(r'(?:[Aa]r|[Bb]ez) dāvanu kast', label) for label in labels)
    numbered = small or (bool(labels) and all(re.match(r'Nr\.?\s*\d+', label) for label in labels))
    color = bool(labels) and not packaging_only and not numbered
    choices = []
    if is_ring and not small:
        colors = list(dict.fromkeys(labels)) if color else [None]
        for number, label in enumerate(colors, 1):
            for boxed in [False, True]:
                choices.append(dict(label=label, number=number, boxed=boxed, price=1300 if boxed else 1000))
    else:
        for number, variant in enumerate(variants, 1):
            label = labels[number - 1]
            boxed = bool(re.search(r'(?:[Aa]r dāvanu kast|[Dd]āvanu kastītē)', label))
            if numbered:
                number = int(re.search(r'\d+', label)[0])
                label = f'Nr. {number}'
            elif packaging_only:
                label = None
            choices.append(dict(label=label, number=number, boxed=boxed,
                                price=round(variant['price'] * 100) if variant['price'] is not None else None,
                                legacy_variant_id=variant['id']))
        if not choices:
            choices = [dict(label=None, number=1, boxed=False, price=round(api['price'] * 100) if api['price'] is not None else None)]
    images = [dict(url=image['url'], alt=title) for image in original['images']]
    for image in original['images']:
        assets[image['url']] = image
    for choice in choices:
        kind = 'krasa' if color else 'komplekts' if numbered else 'iepakojums'
        slug = f"{base_slug}-opcija-{kind}-{choice['number']}" + ('-davanu-kastite' if choice['boxed'] else '')
        name = title + (f" — {choice['label']}" if choice['label'] else '') + (' dāvanu kastītē' if choice['boxed'] else '')
        products.append(dict(external_id=f"mozello-{original['external_id']}-{kind}-{choice['number']}" + ('-box' if choice['boxed'] else ''),
                             source_id=original['external_id'], slug=slug, name=name,
                             short_description=(descriptions[1 if small else 0].split('\n\n')[0] if is_ring else original['description'].split('\n\n')[0]),
                             description=description, price_cents=choice['price'],
                             stock_status='in_stock', is_washable=True,
                             category=original['category'], sort_order=200 + index,
                             old_url=original['old_url'], images=images))
    families.append(dict(source_id=original['external_id'], slug=base_slug, title=title,
                         category=original['category'], small=small, choices=len(choices)))

output = dict(source_counts=source['source_counts'], document_counts=dict(grauzamrinki=54, komplekti=49),
              notes=['All 54 ring listings were found.',
                     'The current sets category contains 46 listings. All four pages (419 listings) of the old catalog were checked; no other listings in the sets category were found.',
                     'Large rings: EUR 10 / EUR 13 with gift box. Small rings: EUR 8; existing EUR 10 boxed choices retained.',
                     'The set Saulainais lauvēns (2968143) has no price in the source; retain enquiry pricing.',
                     'Ring availability of 10 pieces is stated in the description; the existing shop does not track numeric inventory.'],
              families=families, products=products, assets=list(assets.values()))
(ROOT / 'data/content-updates/2026-11-teething.json').write_text(json.dumps(output, ensure_ascii=False, indent=2), encoding='utf-8')
print(f"Prepared {len(families)} listings, {len(products)} purchasable choices and {len(assets)} image files.")
