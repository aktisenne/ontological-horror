import json
from pathlib import Path
import sys

root = Path(__file__).resolve().parent
data = json.loads((root / 'ontology.json').read_text(encoding='utf-8'))
dims = data['dimensions']
cats = data['categories']
assert len({c['id'] for c in cats}) == len(cats), 'Duplicate category IDs'
for c in cats:
    for key in ('substrate', 'mechanism', 'purpose'):
        assert isinstance(c[key], int) and 0 <= c[key] < len(dims[key]), (c['id'], key)
    assert c['name'] and c['description'] and c['example']
ids = {c['id'] for c in cats}
for example in data['related_examples']:
    assert set(example['categories']) <= ids
template = (root / 'template.html').read_text(encoding='utf-8')
assert template.count('__ONTOLOGY_DATA__') == 1
payload = json.dumps(data, ensure_ascii=False, separators=(',', ':')).replace('<', '\\u003c')
output = template.replace('__ONTOLOGY_DATA__', payload)
dest = root / 'index.html'
if '--check' in sys.argv:
    assert dest.read_text(encoding='utf-8') == output, 'Run python3 build.py'
else:
    dest.write_text(output, encoding='utf-8')
print(f'Validated {len(cats)} categories and {len(dims["substrate"])*len(dims["mechanism"])*len(dims["purpose"])} combinations.')
