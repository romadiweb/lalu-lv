"""Apply all 21 sections of the owner's rattle brief to archived old-site galleries."""
import json
import re
import sys
import xml.etree.ElementTree as ET
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
archive = json.loads((ROOT / 'data/content-updates/2026-11-rattles-source.json').read_text(encoding='utf-8'))
sources = {p['external_id']: p for p in archive['products']}
palette = json.loads((ROOT / 'data/rattle-palette.json').read_text(encoding='utf-8'))
with zipfile.ZipFile(sys.argv[1]) as doc:
    ns = {'w': 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'}
    paragraphs = [''.join(t.text or '' for t in p.findall('.//w:t', ns)).strip()
                  for p in ET.fromstring(doc.read('word/document.xml')).findall('.//w:p', ns)]


def clean(text):
    text = re.sub(r'\s+', ' ', text).strip().replace('Meiteenīte', 'Meitenīte')
    return re.sub(r'\s+([.,;:!?])', r'\1', text).replace('“ Žirafe”', '“Žirafe”').replace('“ Burkāns”', '“Burkāns”')


common = [clean(paragraphs[i]) for i in range(14, 19)]
care = [clean(paragraphs[i]) for i in [20, 21]]
# doc image, source ID, existing/canonical slug, title, intro paragraphs, base price, length, quantity, numbered/size choices
definitions = [
    (1, '2933717', 'rotallieta-laimigais-zilonitis', 'Rotaļlieta “Laimīgais zilonītis”', [12], 1500, '10–11', 10, None),
    (2, '2933810', 'grabulis-jautrais-zilonitis-oranzs', 'Grabulis “Jautrais zīlonītis” (oranžs)', [33], 1500, '10–11', 10, None),
    (3, '2933817', 'grabulis-jautrais-zilonitis-roza', 'Grabulis “Jautrais zīlonītis” (rozā)', [52, 53], 1500, '10–11', 10, None),
    (4, '2933860', 'grabulis-zakens-1', 'Grabulis “Mīlīgais zaķēns” (fuksijas)', [69, 71], 1500, '13–14', 10, None),
    (5, '2933863', 'grabulis-zakens-2', 'Grabulis “Mīlīgais zaķēns” (piparmētru)', [90, 91], 1500, '13–14', 10, None),
    (6, '2942296', 'grabulis-zirafe', 'Grabulis “Žirafe”', [109, 110], 1500, '16', 10, None),
    (7, '2942369', 'grabulis-burkans', 'Grabulis “Burkāns”', [127, 128], 1200, '15–16', 10, None),
    (8, '2942410', 'grabulis-tarpins-varaviksne', 'Grabulis “Tārpiņš” mazuļiem', [145, 146], 1000, '13–14', 10, None),
    (9, '2948844', 'grabulis-tarpins-nr-4-7', 'Grabulis “Tārpiņš” ar gaišu galviņu', [165, 166], 1000, '13–14', 10, [('Nr. 4', 1000), ('Nr. 5', 1000), ('Nr. 6', 1000), ('Nr. 7', 1000)]),
    (10, '2948848', 'grabulis-tarpins-nr-4-6', 'Grabulis “Tārpiņš” ar oranžu galviņu', [185, 186], 1000, '13–14', 10, [('Nr. 4', 1000), ('Nr. 5', 1000), ('Nr. 6', 1000)]),
    (11, '2948852', 'grabulis-tarpins-nr-9-10', 'Grabulis “Tārpiņš” ar dzeltenu galviņu', [203, 204], 1000, '13–14', 10, [('Nr. 9', 1000), ('Nr. 10', 1000)]),
    (12, '2942417', 'grabulis-lacitis', 'Grabulis “Lācītis”', [222, 223], 1200, '10', 10, None),
    (13, '2942598', 'grabulis-pelite-katina', 'Grabulis “Pelīte” kātiņā', [244, 245], 1000, '10', 10, None),
    (14, '2942430', 'grabulis-varaviksne-ar-koka-rinki', 'Grabulis “Varavīksne” ar koka riņķi', [263, 264], 1000, '10', 10, None),
    (15, '2943418', 'grabulis-varaviksne-bumbinas', 'Grabulis “Varavīksne” ar bumbiņām', [284, 285], 1200, '15', 10, None),
    (16, '2967976', 'grabulis-varaviksne-zakis', 'Grabulis “Varavīksne zaķis”', [304, 305], 1100, '18–19', None, [('Lielais grabulis', 1200), ('Mazais grabulis', 1100)]),
    (17, '2986197', 'grabulis-varaviksne-kajinas-zals', 'Grabulis “Varavīksne” ar zaļu riņķīti', [324, 325], 1000, '15', None, None),
    (18, '2986202', 'grabulis-varaviksne-kajinas-zils', 'Grabulis “Varavīksne” ar zilu riņķīti', [341, 342], 1000, '15', None, None),
    (19, '2986207', 'grabulis-varaviksne-kajinas-violets', 'Grabulis “Varavīksne” ar violetu riņķīti', [359, 360], 1000, '15', None, None),
    (20, '3210382', 'grabulis-bitite-maijina', 'Grabulis “Bitīte Maijiņa”', [378, 379], 1500, '13–14', 3, None),
    (21, '3210383', 'grabulis-meitenite-saulespukite', 'Grabulis “Meitenīte Saulespuķīte”', [394, 395], 1500, '13–14', 3, None),
]
products, families, assets = [], [], {}
for doc_image, source_id, slug, name, intro_indices, base_price, length, quantity, variants in definitions:
    source = sources[source_id]
    text = '\n\n'.join(clean(paragraphs[i]) for i in intro_indices)
    description = '\n\n'.join(([f'Pieejami {quantity} gab.'] if quantity else []) + [text] + common + [f'Garums aptuveni {length} cm.'] + care)
    choices = variants or [(None, base_price)]
    families.append(dict(slug=slug, name=name, document_image=doc_image, source_id=source_id,
                         choices=len(choices) * 2, base_price_cents=min(price for _, price in choices),
                         variants=[label for label, _ in choices if label], quantity=quantity))
    for image in source['images']:
        assets[image['url']] = image
    for number, (label, price) in enumerate(choices, 1):
        for boxed in [False, True]:
            product_slug = slug + (f'-opcija-komplekts-{number}' if variants else '') + ('-davanu-kastite' if boxed else '')
            products.append(dict(slug=product_slug, family=slug, name=name + (f' — {label}' if label else '') + (' dāvanu kastītē' if boxed else ''),
                                 category='grabulisi', short_description=text.split('\n\n')[0], description=description,
                                 price_cents=price + (300 if boxed else 0), colors=[c['name'] for c in palette],
                                 is_washable=True, is_top_product=doc_image == 13, is_limited_stock=quantity == 3,
                                 stock_status='in_stock', sort_order=17 if doc_image == 1 else 17 + doc_image if doc_image in [4, 5] else 120 + doc_image,
                                 old_url=source['old_url'], images=[dict(url=i['url'], alt=name) for i in source['images']]))

content = dict(source_document=Path(sys.argv[1]).name, families=families, products=products,
               palette=[c['name'] for c in palette], assets=list(assets.values()), notes=[
                   'All 21 illustrated sections are represented as separate storefront listings, each matched visually to its old-site gallery.',
                   'The shared palette uses the existing yarn-color names plus Kā attēlā; pictured colors remain the default.',
                   'Numbered worms retain Nr. 4–7, Nr. 4–6 and Nr. 9–10 exactly as requested.',
                   'The rainbow rabbit uses the document prices of EUR 12 large / EUR 11 small. Its unspecified packaging surcharge is assumed to be EUR 3, consistently with every other explicit surcharge in the brief.',
                   'Quantity is stated only where specified. Numeric inventory is not tracked by the existing shop.',
                   'All product images use bundled project files; source URLs are retained for provenance only.'
               ])
(ROOT / 'data/content-updates/2026-11-rattles.json').write_text(json.dumps(content, ensure_ascii=False, indent=2), encoding='utf-8')
print(f'Prepared {len(families)} listings, {len(products)} choices, {len(assets)} unique images and {len(palette)} shared color choices.')
