"""Archive the complete old teething-ring and set catalogs, including all galleries."""
import concurrent.futures
import hashlib
import html
import json
import re
import subprocess
import tempfile
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CACHE = Path(tempfile.gettempdir()) / 'lalu-teething-source'
CACHE.mkdir(exist_ok=True)
OUT = ROOT / 'data/content-updates/2026-11-teething-source.json'


def fetch(url):
    target = CACHE / hashlib.sha256(url.encode()).hexdigest()
    if not target.exists():
        subprocess.run(['curl.exe', '--fail', '--silent', '--show-error', '--location',
                        '--retry', '2', '--max-time', '90', '-A', 'Mozilla/5.0', url,
                        '-o', str(target)], check=True)
    return target.read_bytes()


def variable(source, name):
    match = re.search(r'var ' + name + r' = (.*?);\s*(?:\n|</script>)', source)
    if not match:
        raise ValueError(f'Missing {name}')
    return json.loads(match[1])


class Text(HTMLParser):
    def __init__(self):
        super().__init__()
        self.parts = []

    def handle_starttag(self, tag, attrs):
        if tag in ('p', 'li', 'br', 'div', 'h2', 'h3'):
            self.parts.append('\n\n')

    def handle_endtag(self, tag):
        if tag in ('p', 'li', 'div', 'h2', 'h3'):
            self.parts.append('\n\n')

    def handle_data(self, data):
        self.parts.append(data)

    def result(self):
        return '\n\n'.join(re.sub(r'\s+', ' ', html.unescape(p)).strip()
                           for p in ''.join(self.parts).split('\n\n') if p.strip())


def collect(item):
    category, external_id, path = item
    url = 'https://www.lalu.lv' + path
    source = fetch(url).decode('utf-8')
    api = variable(source, 'mozCatItemMozApi')
    pictures = variable(source, 'mozCatItemPictures')
    # The description follows the item form, before sharing and structured metadata.
    body = source.split('<div class="cat-item-text">', 1)[1]
    body = body.split('</form>', 1)[1].split('<div class="moze-social">', 1)[0]
    body = re.sub(r'<script\b[^>]*>.*?</script>', '', body, flags=re.S)
    parser = Text()
    parser.feed(body)
    gallery = pictures['item'] + [p for v in pictures.get('variants', [])
                                  for p in (v.get('pictures', []) if isinstance(v, dict) else [])]
    # Keep the original structured gallery too, so variant associations are never lost.
    result = dict(category=category, external_id=external_id, old_url=url,
                  api=api, pictures=pictures, description=parser.result(), images=[])
    urls = list(dict.fromkeys(p['url'] for p in gallery))
    # Include variant-only images even when the legacy gallery uses a keyed map.
    urls += [u.replace('\\/', '/') for u in re.findall(r'"url":\s*"([^"]+)"',
             json.dumps(pictures)) if u.replace('\\/', '/') not in urls]
    for image_url in urls:
        raw = fetch(image_url)
        digest = hashlib.sha256(raw).hexdigest()
        extension = Path(image_url.split('?', 1)[0]).suffix.lower()
        if extension not in ('.jpg', '.jpeg', '.png', '.webp'):
            raise ValueError(f'Unexpected image type {image_url}')
        local = f'/images/teething-products/{digest[:20]}{extension}'
        target = ROOT / ('public' + local)
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(raw)
        result['images'].append(dict(source_url=image_url, url=local, sha256=digest))
    if not result['images'] or not result['description']:
        raise ValueError(f'Empty product {url}')
    print(f"Archived {category} {external_id}: {len(result['images'])} images", flush=True)
    return result


if __name__ == '__main__':
    items = []
    counts = {}
    for category in ['grauzamrinki', 'komplekti']:
        source = fetch(f'https://www.lalu.lv/veikals/category/rotallietas/{category}/').decode('utf-8')
        links = re.findall(r'data-cat-item-id="(\d+)" data-cat-item-link="([^"]+)"', source)
        counts[category] = len(links)
        items.extend((category, product_id, path) for product_id, path in links)
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        products = list(pool.map(collect, items))
    OUT.write_text(json.dumps(dict(source_counts=counts, products=products), ensure_ascii=False, indent=2), encoding='utf-8')
    print(f'Saved {len(products)} products to {OUT}', flush=True)
