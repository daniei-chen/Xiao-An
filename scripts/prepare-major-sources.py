"""Cache the pinned public recollection sources used by the local content review.

Raw papers stay outside the shipped app. Every cached blob is checked against
the pinned Git tree before it can be used to prepare a content batch.
"""
import concurrent.futures
import hashlib
import json
import pathlib
import sys
import urllib.request

workspace = pathlib.Path(sys.argv[1])
source_dir = workspace / 'tmp' / 'verbal-research'
destination = workspace / 'tmp' / 'major-upgrade' / 'papers'
destination.mkdir(parents=True, exist_ok=True)
index = json.loads((source_dir / 'sir-index.json').read_text(encoding='utf-8-sig'))
tree = json.loads((source_dir / 'Sireneason_xingce-quiz_tree.json').read_text(encoding='utf-8-sig'))
blobs = {item['path']: item['sha'] for item in tree['tree']}
revision = 'a56ec4dc22fbf4b759cc40b05638401e0ddbb901'


def fetch(paper):
    filename = f"{paper['id']}.json"
    source_path = f'data/papers/{filename}'
    target = destination / filename
    expected = blobs[source_path]
    data = target.read_bytes() if target.exists() else None
    if data is None:
        url = f'https://raw.githubusercontent.com/Sireneason/xingce-quiz/{revision}/{source_path}'
        with urllib.request.urlopen(url, timeout=40) as response:
            data = response.read()
        target.write_bytes(data)
    actual = hashlib.sha1(f'blob {len(data)}\0'.encode() + data).hexdigest()
    if actual != expected:
        raise ValueError(f'{filename} blob fingerprint mismatch')
    parsed = json.loads(data)
    if parsed['id'] != paper['id']:
        raise ValueError(f'{filename} paper identity mismatch')
    return {**paper, 'gitBlobSha': actual}


papers = [paper for paper in index['papers'] if paper['m'] in [1, 2, 5]
          and 2017 <= paper['year'] <= 2026 and '市考' not in paper['region']]
# Cover years and regions before selecting additional examples from any stratum.
selected = []
for module in [1, 2, 5]:
    module_papers = [paper for paper in papers if paper['m'] == module]
    strata = {}
    for paper in module_papers:
        strata.setdefault((paper['year'], paper['region']), []).append(paper)
    for depth in range(3):
        for key in sorted(strata):
            if len(strata[key]) > depth:
                selected.append(strata[key][depth])
        if sum(paper['m'] == module for paper in selected) >= 150:
            break

# Political questions often repeat across provinces. Include the remaining
# indexed papers so the combination pool can be deduplicated before curation.
selected_ids = {paper['id'] for paper in selected}
selected.extend(paper for paper in index['papers']
                if paper['m'] == 1 and paper['year'] <= 2026
                and paper['id'] not in selected_ids)

completed, errors = [], []
with concurrent.futures.ThreadPoolExecutor(max_workers=12) as executor:
    futures = {executor.submit(fetch, paper): paper for paper in selected}
    for future in concurrent.futures.as_completed(futures):
        paper = futures[future]
        try:
            completed.append(future.result())
        except Exception as error:
            errors.append({'id': paper['id'], 'error': str(error)})
        if (len(completed) + len(errors)) % 50 == 0:
            print(f'{len(completed)} papers verified, {len(errors)} failures', flush=True)

manifest = {'repository': 'Sireneason/xingce-quiz', 'revision': revision,
            'papers': sorted(completed, key=lambda paper: paper['id']), 'errors': errors}
(destination.parent / 'manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding='utf-8')
print(json.dumps({'verified': len(completed), 'errors': errors}, ensure_ascii=False), flush=True)
