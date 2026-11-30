"""Prepare the toy corrections from Apraksti veikalam LaLu 1 d.docx."""
import hashlib
import json
import re
import shutil
import sys
import xml.etree.ElementTree as ET
import zipfile
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
archive_path = ROOT / 'data/content-updates/2026-11-toys-source.json'
archive = json.loads(archive_path.read_text(encoding='utf-8'))
ring_assets = {a['url'] for a in json.loads((ROOT / 'data/content-updates/2026-11-teething.json').read_text(encoding='utf-8'))['assets']}
assets = {}
for product in archive['products']:
    for image in product['images']:
        original = image['url']
        local = '/images/toy-products/' + Path(original).name
        target = ROOT / ('public' + local)
        target.parent.mkdir(parents=True, exist_ok=True)
        if original != local:
            source = (ROOT / ('public' + original)).resolve()
            assert source.is_relative_to(ROOT / 'public/images') and target.resolve().is_relative_to(ROOT / 'public/images')
            if original in ring_assets:
                shutil.copyfile(source, target)
            elif source.exists():
                shutil.move(source, target)
        image['url'] = local
        assets[local] = image
archive_path.write_text(json.dumps(archive, ensure_ascii=False, indent=2), encoding='utf-8')
sources = {p['external_id']: p for p in archive['products']}

with zipfile.ZipFile(sys.argv[1]) as doc:
    ns = {'w': 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'}
    paragraphs = [''.join(t.text or '' for t in p.findall('.//w:t', ns)).strip()
                  for p in ET.fromstring(doc.read('word/document.xml')).findall('.//w:p', ns)]
    frog_source = ROOT / 'public/images/toy-products/varde-puika-document-original.jpg'
    frog_source.write_bytes(doc.read('word/media/image8.jpeg'))
    # This embedded reference is stored sideways without an EXIF orientation tag.
    frog = ROOT / 'public/images/toy-products/varde-puika.jpg'
    with Image.open(frog_source) as photo:
        photo.transpose(Image.Transpose.ROTATE_270).save(frog, quality=95)
    frog_url = '/images/toy-products/varde-puika.jpg'
    assets[frog_url] = dict(url=frog_url, source='word/media/image8.jpeg',
                           sha256=hashlib.sha256(frog.read_bytes()).hexdigest())


def clean(text):
    text = re.sub(r'\s+', ' ', text).strip().replace('Ap kalu', 'Ap kaklu')
    return re.sub(r'\s+([.,;:!?])', r'\1', text)


def intro(index):
    return clean(re.sub(r'^\s*\.?\s*\d+\.\s*', '', paragraphs[index]))


common = [clean(paragraphs[i]) for i in [88, 89, 90, 91, 92, 94, 95]]
products = []
families = []


def add_family(slug, name, text, size, choices, order, quantity=None, top=False, limited=False):
    families.append(dict(slug=slug, name=name, choices=len(choices), base_price_cents=min(c['price'] for c in choices)))
    availability = f'Pieejams {quantity} gab.' if quantity == 1 else f'Pieejami {quantity} gab.'
    description = '\n\n'.join(([availability] if quantity else []) + [text] + common[:5] + [f'Garums aptuveni {size} cm.'] + common[5:])
    for choice in choices:
        boxed = choice.get('boxed', False)
        product_slug = choice['slug']
        images = choice['images']
        products.append(dict(slug=product_slug, name=name + (f" — {choice['color']}" if choice.get('color') else '') + (' dāvanu kastītē' if boxed else ''),
                             family=slug, category='rotallietas', short_description=text, description=description,
                             price_cents=choice['price'], is_top_product=top, is_limited_stock=limited,
                             is_washable=True, stock_status='in_stock', sort_order=order,
                             old_url=choice.get('old_url'),
                             images=[dict(url=i['url'], alt=name + (f" — {choice['color']}" if choice.get('color') else '')) for i in images]))


colors = [('Rozā', '3381363'), ('Zils', '3381355'), ('Pelēks', '3381337'), ('Dzeltens', '3381357')]
pink_slug = 'lalu-tamboretais-zakitis-roza-pavasaris'
pink_choices = []
small_choices = []
for number, (color, source_id) in enumerate(colors, 1):
    for boxed in [False, True]:
        suffix = '-davanu-kastite' if boxed else ''
        pink_choices.append(dict(slug=f'{pink_slug}-opcija-krasa-{number}{suffix}', color=color, boxed=boxed,
                                 price=1300 if boxed else 1000, images=sources['2934318']['images'], old_url=sources['2934318']['old_url']))
        small_choices.append(dict(slug=f'lalu-tamboretais-zakitis-ar-nonemamu-apkakliti-{number}{suffix}', color=color,
                                  boxed=boxed, price=1300 if boxed else 1000, images=sources[source_id]['images'], old_url=sources[source_id]['old_url']))
add_family(pink_slug, 'LaLu tamborētais zaķītis “Rozā pavasaris”', intro(9), '13', pink_choices, 2)
add_family('lalu-tamboretais-zakitis-ar-nonemamu-apkakliti', 'LaLu tamborētais zaķītis ar noņemamu apkaklīti', intro(22), '13', small_choices, 3)

definitions = [
    ('skaista-roku-radita-tamboreta-zaku-meitenite-kleitina', 'Skaista roku radīta, tamborēta zaķu meitenīte kleitiņā', intro(29), '17', '3682395', 1500, 6, 10, True, False),
    ('tamboreta-varde-kleitina-varzu-meitenite', 'Tamborēta varde kleitiņā. Varžu meitenīte.', re.sub(r'^\(4 gb 20 e \)\s*', '', intro(45)) + ' ' + clean(paragraphs[46]), '24', '2942620', 2000, 10, 4, False, False),
    ('tamboreta-varde-puika-varzu-puisitis', 'Tamborēta varde puika. Varžu puisītis.', re.sub(r'^\(4 gb 20 e \)\s*', '', clean(paragraphs[55])) + ' ' + clean(paragraphs[56]), '24', None, 2000, 10, 4, False, False),
    ('tamborets-rotalu-lacis-pekainis', 'Tamborēts rotaļu lācis “Pekainis”', intro(66), '25–26', '2942610', 2500, 11, 1, False, True),
    ('tamborets-rotalu-lacis-maigas-krasas', 'Tamborēts rotaļu lācis maigās krāsās', intro(84).replace('lācis Maigas krāsas lācis', 'lācis maigās krāsās'), '25–26', '3673920', 2500, 12, 1, False, True),
    ('raibs-tamborets-kakis-ar-baltu-purninu-un-asti', 'Raibs tamborēts kaķis ar baltu purniņu un asti', intro(102), '28–29', '3682398', 2500, 13, 1, False, True),
]
for slug, name, text, size, source_id, price, order, quantity, top, limited in definitions:
    photos = sources[source_id]['images'] if source_id else [dict(url=frog_url)]
    choices = [dict(slug=slug + ('-davanu-kastite' if boxed else ''), boxed=boxed,
                    price=price + (300 if boxed else 0), images=photos,
                    old_url=sources[source_id]['old_url'] if source_id else None) for boxed in [False, True]]
    add_family(slug, name, text, size, choices, order, quantity, top, limited)

content = dict(source_document=Path(sys.argv[1]).name, families=families, products=products,
               assets=list(assets.values()), notes=[
                   'All available galleries for the ten matching old-site listings have been downloaded.',
                   'The frog-boy image is the embedded document reference, rotated upright. Its original resolution is 437 × 327; the separately sent original is not included in this document.',
                   'The cat gallery is the matching Minka, Pinka listing (3682398), replacing the incorrect cat.',
                   'Both rabbit styles offer the four existing colors and gift packaging. Color-specific small rabbits retain their corresponding galleries.',
                   'Availability quantities are stated in descriptions, matching the existing status-based inventory model.',
                   'Facebook and Instagram icons were implemented in the previous update.'
               ])
(ROOT / 'data/content-updates/2026-11-toys.json').write_text(json.dumps(content, ensure_ascii=False, indent=2), encoding='utf-8')
print(f'Prepared {len(families)} product families, {len(products)} choices, {len(assets)} unique gallery images.')
