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

# Research leads are hypotheses unless explicitly promoted. Never inflate coverage.
source_qualities = {'primary-official', 'secondary', 'reference', 'original-archive'}
review_statuses = {'promoted', 'existing-mapping', 'alternate-mapping', 'mapping-review', 'source-review', 'provisional'}
purpose_bases = {'unknown', 'unintended-inferred', 'documented', 'interpretive'}
examples_by_id = {e['id']: e for e in data['examples']}
leads = data.get('research_leads', [])
unique_ids(leads)
assert len({(l['work'], l['subject']) for l in leads}) == len(leads)
lead_by_id = {l['id']: l for l in leads}
def validate_assessment(m):
    if 'purpose_basis' in m:
        assert m['purpose_basis'] in purpose_bases
        if m['purpose_basis'] == 'unknown':
            assert m.get('purpose', m.get('mapping', {}).get('purpose')) == 'unknown'
        if m['purpose_basis'] == 'unintended-inferred':
            assert m.get('purpose', m.get('mapping', {}).get('purpose')) == 'no-intended-purpose'
    for axis, confidence in m.get('axis_confidence', {}).items():
        assert axis in keys and confidence in confidence_levels
    alternatives = [coordinate(a) for a in m.get('alternate_coordinates', [])]
    assert len(alternatives) == len(set(alternatives))
    if alternatives:
        assert coordinate(m.get('mapping', m)) not in alternatives
    for source in m.get('sources', []):
        url = urlparse(source['url'])
        assert source['title'] and url.scheme == 'https' and url.hostname and not url.username and not url.password
        if 'quality' in source: assert source['quality'] in source_qualities
for lead in leads:
    assert lead['subject'] and lead['work'] and lead['rationale'] and lead['sources']
    assert lead['review_status'] in review_statuses and lead['confidence'] in confidence_levels
    assert isinstance(lead['baseline_occupied'], bool)
    assert all(s.get('quality') in source_qualities for s in lead['sources'])
    assert len(lead['facets']) == len(set(lead['facets'])) and set(lead['facets']) <= facet_ids
    lead_coord = coordinate(lead['mapping'])
    validate_assessment(lead)
    if 'example_id' in lead: assert lead['example_id'] in examples_by_id
    if lead['review_status'] in {'promoted', 'existing-mapping'}:
        assert any(coordinate(m) == lead_coord for m in examples_by_id[lead['example_id']]['mappings'])
    if lead['review_status'] == 'promoted':
        assert any(m.get('lead_id') == lead['id'] and m['kind'] == 'researched' for m in examples_by_id[lead['example_id']]['mappings'])
for example in data['examples']:
    for m in example['mappings']:
        validate_assessment(m)
        if 'lead_id' in m:
            assert lead_by_id[m['lead_id']]['review_status'] == 'promoted' and lead_by_id[m['lead_id']]['example_id'] == example['id']
            assert coordinate(m) == coordinate(lead_by_id[m['lead_id']]['mapping'])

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
