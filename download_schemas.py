"""Download public CycloneDX schema assets, never BOM data."""
import json
import base64
import subprocess
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent / 'schemas'
ROOT.mkdir(exist_ok=True)

def download(item):
    target = ROOT / item['name']
    data = json.loads(subprocess.check_output(['curl', '-fsSL', '--retry', '1', '--max-time', '20', item['url']]))
    target.write_bytes(base64.b64decode(data['content']))
    return target.name

if __name__ == '__main__':
    items = json.loads(subprocess.check_output(['curl', '-fsSL', 'https://api.github.com/repos/CycloneDX/specification/contents/schema']))
    selected = [x for x in items if x['name'].endswith(('.json', '.xsd'))]
    selected.append({'name': 'LICENSE', 'url': 'https://api.github.com/repos/CycloneDX/specification/contents/LICENSE'})
    with ThreadPoolExecutor(max_workers=6) as pool:
        for name in pool.map(download, selected):
            print(name)
