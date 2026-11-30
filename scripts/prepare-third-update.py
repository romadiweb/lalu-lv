"""Prepare the 29 illustrated entries in Grabulīši rotaļlieas mājas lapai 3.docx."""
import json
import re
import sys
import xml.etree.ElementTree as ET
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
source = json.loads((ROOT / 'data/content-updates/2026-11-rattles-3-source.json').read_text(encoding='utf-8'))
sources = {p['external_id']: p for p in source['products']}
palette = [p['name'] for p in json.loads((ROOT / 'data/rattle-palette.json').read_text(encoding='utf-8'))]
elephant_colors = ['Kā attēlā', 'Rozā', 'Zila', 'Zaļa', 'Pelēka', 'Dzeltena']
with zipfile.ZipFile(sys.argv[1]) as doc:
    ns = {'w': 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'}
    paragraphs = [''.join(t.text or '' for t in p.findall('.//w:t', ns)).strip()
                  for p in ET.fromstring(doc.read('word/document.xml')).findall('.//w:p', ns)]


def clean(text):
    text = re.sub(r'\s+', ' ', text).strip()
    return re.sub(r'\s+([.,;:!?])', r'\1', text)


common = [clean(paragraphs[i]) for i in range(16, 21)]
care = [clean(paragraphs[i]) for i in [22, 23, 24]]
products, families, assets = [], [], {}


def add(image, source_id, slug, name, intro_indices, size_index, category, quantity, price=None, parts=None, colors=None):
    original = sources[source_id]
    intro = '\n\n'.join(clean(paragraphs[i]) for i in intro_indices)
    size = clean(paragraphs[size_index])
    if not re.search(r'\d', size):
        size = ''
    elif image in range(8, 16):
        size = size.replace('Garums pelei', 'Pelītes garums')
    else:
        size = size.replace('Garums pelei', 'Garums')
    availability = f'Pieejams {quantity} gab.' if quantity == 1 else f'Pieejami {quantity} gab.'
    description = '\n\n'.join(([availability] if quantity else []) + [intro] + common + ([size] if size else []) + care)
    choices = parts or [(None, price)]
    families.append(dict(slug=slug, name=name, document_image=image, source_id=source_id,
                         choices=len(choices) if parts else 2, quantity=quantity,
                         category=category, colors=colors or [], parts=[label for label, _ in choices if label],
                         base_price_cents=min(p for _, p in choices), has_document_size=bool(size)))
    for asset in original['images']:
        assets[asset['url']] = asset
    for number, (part, cost) in enumerate(choices):
        # The original URL/ID remains the animal rattle; the two rings get new IDs.
        option_slug = slug if number == 0 else f'{slug}-opcija-komplekts-{number + 1}'
        for boxed in ([False] if parts else [False, True]):
            product_slug = option_slug + ('-davanu-kastite' if boxed else '')
            products.append(dict(slug=product_slug, family=slug,
                                 name=name + (f' — {part}' if part else '') + (' dāvanu kastītē' if boxed else ''),
                                 category=category, short_description=intro.split('\n\n')[0], description=description,
                                 price_cents=cost + (300 if boxed else 0), stock_status='in_stock',
                                 colors=colors or [], is_washable=True, is_top_product=False,
                                 is_limited_stock=quantity in [1, 3], sort_order=14 + image,
                                 old_url=original['old_url'],
                                 images=[dict(url=i['url'], alt=name) for i in original['images']]))


add(1, '3379422', 'grabulitis-zobgrauzis-latvietis-1', 'Grabulītis “Latvietis” riņķītī', [15], 21, 'grabulisi', 3, 1400, colors=palette)
add(2, '3379426', 'grabulitis-zobgrauzis-latvietis-2', 'Grabulītis “Latvietis” kātiņā (Nr. 1)', [31], 37, 'grabulisi', 3, 1400, colors=palette)
add(3, '3379427', 'grabulitis-zobgrauzis-latvietis-3', 'Grabulītis “Latvietis” kātiņā (Nr. 2)', [53], 59, 'grabulisi', 3, 1400, colors=palette)
add(4, '3379461', 'grabulis-laimigais-zilonens', 'Grabulis “Laimīgais zilonītis”', [73], 80, 'grabulisi', 10, 1500, colors=palette)
add(5, '3379474', 'grabulis-zakens-zils', 'Grabulis “Zaķēns” (zils)', [94, 95], 101, 'grabulisi', 10, 1500, colors=palette)
add(6, '3379558', 'grabulis-zakens-peleks', 'Grabulis “Zaķēns” (pelēks)', [113, 114], 120, 'grabulisi', 10, 1500, colors=palette)
add(7, '3547696', 'komplekts-varaviksnu-zakis-un-tarpins', 'Komplekts “Varavīkšņu zaķis un Tārpiņš”', [133, 134], 141, 'komplekti', 10, 2500, colors=palette)

mouse = [
    (8, '3899570', 'gaisi-zils-ar-peleku', 'gaiši zils ar pelēku', 155, 156, 162),
    (9, '3899593', 'berniem', 'krēmkrāsa ar pelēku', 174, 175, 181),
    (10, '3899598', 'mints-ar-peleku', 'mints ar pelēku', 196, 197, 203),
    (11, '3899602', 'sarkans-ar-peleku', 'sarkans ar pelēku', 215, 216, 222),
    (12, '3899608', 'roza-ar-peleku', 'rozā ar pelēku', 236, 237, 243),
    (13, '3899612', 'sarkans-ar-peleku-2', 'sarkana pelīte', 256, 257, 263),
    (14, '3899621', 'zils-ar-peleku', 'zils ar pelēku', 276, 277, 283),
    (15, '3899622', 'fuksija-ar-peleku', 'fuksija ar pelēku', 299, 300, 306),
    # This photo is under Kaķis in the source catalog and Pelīte in the owner's brief.
    (16, '3899636', 'bess-ar-peleku', 'bēšs ar pelēku', 320, 321, 327),
]
for image, source_id, suffix, color, heading, intro, size in mouse:
    add(image, source_id, f'grauzamrinkis-un-grabulitis-pelite-{suffix}',
        f'Graužamriņķis un grabulītis “Pelīte” ({color})', [heading, intro], size, 'grabulisi', None,
        parts=[('Grabulis pelīte', 1000), ('Grabulis Nr. 1', 800), ('Grabulis Nr. 2', 800)], colors=palette)

cats = [
    (17, '3899647', 'fuksija-ar-peleku', 'fuksija ar pelēku', 339, 340, 346),
    (18, '3899654', 'tirkizs-ar-peleku', 'tirkīzs ar pelēku', 358, 359, 365),
    (19, '3899660', 'lilla-ar-peleku', 'lillā ar pelēku', 378, 379, 385),
    (20, '3899666', 'persiks-ar-peleku', 'persiks ar pelēku', 397, 398, 404),
    (21, '3899671', 'blush-ar-peleku', 'blush ar pelēku', 416, 417, 423),
    (22, '3899679', 'violets-ar-peleku', 'violets ar pelēku', 436, 437, 443),
]
for image, source_id, suffix, color, heading, intro, size in cats:
    add(image, source_id, f'grauzamrinkis-un-grabulitis-kakis-{suffix}',
        f'Graužamriņķis un grabulītis “Kaķis” ({color})', [heading, intro], size, 'grabulisi', None,
        parts=[('Grabulis kaķītis', 1000), ('Grabulis Nr. 1', 800), ('Grabulis Nr. 2', 800)], colors=palette)

add(23, '3673770', 'sunitis-poga-apskavienu-sunitis', 'Sunītis Poga — apskāvienu sunītis', [453], 459, 'rotallietas', 1, 2000)
add(24, '3673769', 'sunitis-piko-piedzivojumu-mekletajs', 'Sunītis Piko — piedzīvojumu meklētājs', [472], 478, 'rotallietas', 1, 2000)
add(25, '3673765', 'sunitis-ciepa-jautribas-kamolins', 'Sunītis Čiepa — jautrības kamoliņš', [489], 495, 'rotallietas', 1, 2000)
add(26, '3673814', 'begimots-rotallieta-es-esmu-hipins-piko', 'Begimots rotaļlieta. Es esmu Hipiņš Piko!', [509], 515, 'rotallietas', 1, 2000)
add(27, '2943499', 'es-esmu-roza-zilonitis-piko', 'Es esmu rozā zilonītis Piko!', [538], 544, 'rotallietas', 5, 1200, colors=elephant_colors)
add(28, '2943741', 'es-esmu-zils-zilonitis-kipars', 'Es esmu zils zilonītis Ķipars!', [563], 569, 'rotallietas', 5, 1200, colors=elephant_colors)
add(29, '2944293', 'es-esmu-peleks-zilonitis-cucins', 'Es esmu pelēks zilonītis Čučiņš!', [590], 596, 'rotallietas', 5, 1200, colors=elephant_colors)

output = dict(source_document=Path(sys.argv[1]).name, families=families, products=products, palette=palette,
              assets=list(assets.values()), notes=[
                  'All 29 illustrated sections were matched visually to their old-site galleries.',
                  'Existing product slugs and IDs are retained; the animal rattle stays on its original URL at EUR 10 and each numbered ring gets a separate EUR 8 choice.',
                  'The 15 mouse/cat sections specify component prices only; no unpriced gift-box choices are added to these sections.',
                  'The ninth mouse photo is classified as Kaķis in the old site but called Pelīte in the brief; the brief is followed, using the visually matching source photo.',
                  'Blank dimensions are omitted and the copied word pelei is removed from dog dimensions.',
                  'Rattles use the shared palette; the three small elephants use precisely the requested five colors plus Kā attēlā.',
                  'The red-striped dog is Poga, purple-striped dog Piko and blue-striped dog Čiepa, according to the document images.',
                  'All photos are stored in project files for deployment. Availability quantities are displayed in descriptions.'
              ])
(ROOT / 'data/content-updates/2026-11-rattles-3.json').write_text(json.dumps(output, ensure_ascii=False, indent=2), encoding='utf-8')
print(f'Prepared {len(families)} listings, {len(products)} choices and {len(assets)} gallery images.')
