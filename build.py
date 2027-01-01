import itertools
import json
from pathlib import Path
import re
import sys
from urllib.parse import urlparse

root = Path(__file__).resolve().parent
data = json.loads((root / 'ontology.json').read_text(encoding='utf-8'))
keys = data['axis_order']
dims = data['dimensions']
prefixes = data['axis_prefixes']
profiles = data['profile_dimensions']
facets = data['facets']
confidence_levels = data['confidence_levels']
assert set(confidence_levels) == {'high', 'medium', 'low'} and all(confidence_levels.values())
assert set(keys) == set(dims) == set(prefixes) and len(keys) == len(set(keys))
all_prefixes = list(prefixes.values()) + [p['prefix'] for p in profiles.values()] + [facets['prefix']]
assert len(set(all_prefixes)) == len(all_prefixes)
assert all(re.fullmatch(r'[A-Z]', p) for p in all_prefixes)
axis_ids = {}
for k in keys:
    values = dims[k]
    axis_ids[k] = {v['id'] for v in values}
    assert values and len(axis_ids[k]) == len(values), k
    assert len({v['code'] for v in values}) == len(values), k
    for v in values:
        assert re.fullmatch(r'[a-z0-9-]+', v['id']) and v['label']
        assert re.fullmatch(prefixes[k] + r'\d{2,}', v['code']), v
for k, p in profiles.items():
    assert p['values'] and len({v['id'] for v in p['values']}) == len(p['values'])
    assert all(re.fullmatch(r'[a-z0-9-]+', v['id']) and v['label'] for v in p['values'])
    assert len({v['code'] for v in p['values']}) == len(p['values'])
    assert all(re.fullmatch(p['prefix'] + r'\d{2,}', v['code']) for v in p['values'])
facet_ids = {f['id'] for f in facets['values']}
assert len(facet_ids) == len(facets['values'])
assert len({f['code'] for f in facets['values']}) == len(facet_ids)
for f in facets['values']:
    assert re.fullmatch(r'[a-z0-9-]+', f['id']) and f['label'] and f['description']
    assert re.fullmatch(facets['prefix'] + r'\d{2,}', f['code'])
def coordinate(mapping):
    for key in keys:
        assert mapping[key] in axis_ids[key], (key, mapping)
    return tuple(mapping[k] for k in keys)
def unique_ids(items):
    assert len({item['id'] for item in items}) == len(items), 'Duplicate IDs'
    assert all(re.fullmatch(r'[a-z0-9-]+', item['id']) for item in items)
unique_ids(data['categories'])
unique_ids(data['examples'])
categories = {c['id']: c for c in data['categories']}
for c in categories.values():
    coordinate(c['mapping'])
    assert c['name'] and c['description'] and c['example']
primary_categories = set()
for example in data['examples']:
    assert example['name'] and example['mappings']
    for m in example['mappings']:
        addr = coordinate(m)
        assert m['kind'] in {'primary', 'related', 'researched'}
        if m['kind'] in {'primary', 'related'} or 'category' in m:
            assert m['category'] in categories
        if m['kind'] == 'researched':
            assert m.get('confidence') in confidence_levels and m.get('rationale') and m.get('sources')
        if 'confidence' in m:
            assert m['confidence'] in confidence_levels
        for source in m.get('sources', []):
            url = urlparse(source['url'])
            assert source['title'] and url.scheme == 'https' and url.hostname and not url.username and not url.password
        assert len(set(m.get('facets', []))) == len(m.get('facets', []))
        assert set(m.get('facets', [])) <= facet_ids
        if m['kind'] == 'primary':
            assert addr == coordinate(categories[m['category']]['mapping'])
            assert m['category'] not in primary_categories
            primary_categories.add(m['category'])
        for k, value in m.get('profile', {}).items():
            assert value in {v['id'] for v in profiles[k]['values']}, (k, value)
assert primary_categories == set(categories)
for concept in data['concepts']:
    coordinate(concept['mapping'])
    assert concept['title'] and concept['description']
combos = list(itertools.product(*(dims[k] for k in keys)))
addresses = {'.'.join(v['code'] for v in row) for row in combos}
semantic = {'.'.join(prefixes[k] + ':' + v['id'] for k, v in zip(keys, row)) for row in combos}
assert len(addresses) == len(semantic) == len(combos)
template = (root / 'template.html').read_text(encoding='utf-8')
assert template.count('__ONTOLOGY_DATA__') == 1
payload = json.dumps(data, ensure_ascii=False, separators=(',', ':')).replace('<', chr(92) + 'u003c')
output = template.replace('__ONTOLOGY_DATA__', payload)
dest = root / 'index.html'
if '--check' in sys.argv:
    assert dest.read_text(encoding='utf-8') == output, 'Run python3 build.py'
else:
    dest.write_text(output, encoding='utf-8')
print(f'Validated {len(categories)} categories, {len(data["examples"])} examples and {len(combos)} stable combinations.')
