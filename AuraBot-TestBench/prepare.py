"""Extract only the local runtime files needed by the headless bench."""
import hashlib
import json
import os
from pathlib import Path
import struct
import sys
import tarfile
import uuid

root = Path(__file__).resolve().parent
cache = root / '.work'
cache.mkdir(exist_ok=True)
asar = Path(sys.argv[1] if len(sys.argv)>1 else
            r'D:\Program Files\DeepSeek Harness\resources\app.asar')
archive = root.parent.parent / 'AuraBot-v1.3.4/aurabot-1.3.4.tgz'
digest = hashlib.sha256(archive.read_bytes()).hexdigest()
if digest != 'e81597736440d91ec7a52b67f82df31cf892e404edc4d28493ac626002b13d73':
    raise ValueError('Unexpected AuraBot archive')
runtime = cache / ('runtime-' + uuid.uuid4().hex)
runtime.mkdir()
with tarfile.open(archive) as tar:
    tar.extractall(runtime / 'host', filter='data')

with asar.open('rb') as f:
    header = struct.unpack('<4I', f.read(16))
    tree = json.loads(f.read(header[3]))['files']['dsh']['files']

    def extract(files, base):
        for name, entry in files.items():
            dest = base / name
            if dest.parent != base:
                raise ValueError(name)
            if 'files' in entry:
                extract(entry['files'], dest)
            elif 'offset' in entry and dest.suffix in {
                    '.js','.json','.mjs','.cjs','.yaml','.yml','.wasm'}:
                dest.parent.mkdir(parents=True, exist_ok=True)
                f.seek(8 + header[1] + int(entry['offset']))
                dest.write_bytes(f.read(entry['size']))

    extract(tree, runtime / 'dsh')
version = json.loads((runtime/'dsh/desktop-runtime.json').read_bytes())['release']['version']
if version != '0.3.0-rc.4':
    raise ValueError(version)
(cache/'current').write_text(runtime.name, encoding='ascii')
print(runtime.name, version, digest)

