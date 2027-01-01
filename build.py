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

# Validate the v0.3.0 overlay without changing the legacy axis product.
creative = data['creative']
assert creative['schema_version'] == data['version'] == '0.3.0'
assert creative['axis_order'] == ['K','W','V','H','P','E','I','L']
registry = {prefixes[k]: dims[k] for k in keys} | creative['dimensions']
assert set(registry) == set(creative['axis_order'])
for pre, values in registry.items():
    unique_ids(values)
    assert len({v['code'] for v in values}) == len(values)
    assert all(re.fullmatch(pre + r'\d{2,}', v['code']) and v['label'] for v in values)
tag_values = creative['tag_registry']['values']
unique_ids(tag_values)
assert creative['tag_registry']['prefix'] == facets['prefix']
assert len({t['code'] for t in tag_values}) == len(tag_values)
assert all(re.fullmatch(r'D\d{2,}', t['code']) and t['family'] for t in tag_values)
assert [(v['id'],v['code']) for v in tag_values[:len(facets['values'])]] == [(v['id'],v['code']) for v in facets['values']]
valid_tags = {t['id'] for t in tag_values}
records = creative['records']
expected = {(e['id'], i) for e in data['examples'] for i in range(len(e['mappings']))} | {(f'original-concept:{i+1}',0) for i in range(len(data['concepts']))}
assert len(records) == len(expected) == len({r['id'] for r in records})
assert {(r['example_id'],r['legacy_index']) for r in records} == expected
for r in records:
    xid, i = r['example_id'],r['legacy_index']
    assert r['id'] == f'{xid}:{i}' and r['profile_basis'] == 'interpretive'
    m = data['concepts'][int(xid.split(':')[1])-1]['mapping'] if xid.startswith('original-concept:') else examples_by_id[xid]['mappings'][i]
    assert r['legacy_coordinate'] == '.'.join(next(v['code'] for v in dims[k] if v['id']==m[k]) for k in keys)
    a = r['axes']
    assert {'K','W','V','H','P'} <= set(a) <= set(registry)
    assert all(a[prefixes[k]] == m[k] for k in keys)
    assert all(v in {x['id'] for x in registry[k]} for k,v in a.items())
    rel = r['relation']
    assert all(isinstance(rel.get(k),str) and rel[k] for k in ('source','operation','affected_subject','threatened_principle','consequence'))
    assert rel['operation']==a['H'] and rel['threatened_principle']==a['V']
    assert len(set(r['tags'])) == len(r['tags']) and set(r['tags']) <= valid_tags and set(m.get('facets',[])) <= set(r['tags'])
    assert r['assessment'] in {'core','adjacent','uncertain','analogy'}
print(f'Validated {len(records)} extended relational mappings and {len(tag_values)} tags.')

combos = list(itertools.product(*(dims[k] for k in keys)))
addresses = {'.'.join(v['code'] for v in row) for row in combos}
semantic = {'.'.join(prefixes[k] + ':' + v['id'] for k, v in zip(keys, row)) for row in combos}
assert len(addresses) == len(semantic) == len(combos)
template = (root / 'template.html').read_text(encoding='utf-8')
assert template.count('__ONTOLOGY_DATA__') == 1
payload = json.dumps(data, ensure_ascii=False, separators=(',', ':')).replace('<', chr(92) + 'u003c')
assert template.count('__CREATIVE_SECTION__') == template.count('__CREATIVE_SCRIPT__') == 1
assert template.count('__CLOUD_SECTION__') == template.count('__CLOUD_SCRIPT__') == 1
output = template.replace('__ONTOLOGY_DATA__', payload).replace('__CREATIVE_SECTION__', (root/'creative-section.html').read_text(encoding='utf-8')).replace('__CREATIVE_SCRIPT__', (root/'creative.js').read_text(encoding='utf-8'))
output = output.replace('__CLOUD_SECTION__', (root/'cloud-section.html').read_text(encoding='utf-8')).replace('__CLOUD_SCRIPT__', (root/'cloud.js').read_text(encoding='utf-8'))
for placeholder, filename in {
    '__WORKSPACE_CSS__': 'workspace.css',
    '__WORKSPACE_SIDE__': 'workspace-side.html',
    '__WORKSPACE_RESEARCH__': 'workspace-research.html',
    '__WORKSPACE_CREATIVE__': 'workspace-creative.html',
    '__WORKSPACE_SCRIPT__': 'workspace.js',
}.items():
    assert output.count(placeholder) == 1
    output = output.replace(placeholder, (root / filename).read_text(encoding='utf-8'))
dest = root / 'index.html' 
if '--check' in sys.argv:
    assert dest.read_text(encoding='utf-8') == output, 'Run python3 build.py'
else:
    dest.write_text(output, encoding='utf-8')
print(f'Validated {len(categories)} categories, {len(data["examples"])} examples and {len(combos)} stable combinations.')
