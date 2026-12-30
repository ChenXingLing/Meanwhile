"""Prepare a separate npm-based runtime without touching the desktop profile."""
from pathlib import Path
import hashlib, tarfile, json, subprocess, shutil, sys

root = Path(__file__).resolve().parent
cache = root / '.work'
archive = cache / 'aurabot-1.3.5.tgz'
digest = hashlib.sha256(archive.read_bytes()).hexdigest()
if digest != '59b0b0670f716d3c3817457ff1da36fad457e0f3db665306146404c9d3413b40':
    raise ValueError('Unexpected release digest')
runtime = cache / 'runtime-next'
dsh = runtime / 'dsh'
dsh.mkdir(parents=True, exist_ok=True)
if not (runtime / 'host').exists():
    with tarfile.open(archive) as tar:
        tar.extractall(runtime / 'host', filter='data')
assert json.loads((runtime / 'host/package/package.json').read_bytes())['version']=='1.3.5'
if '--host-only' not in sys.argv:
    for name in ('package.json','package-lock.json'):
        shutil.copyfile(root / 'runtime-next' / name, dsh / name)
    subprocess.run([shutil.which('npm.cmd') or 'npm','ci','--cache',str(cache/'npm'),
                    '--ignore-scripts','--no-fund','--no-audit'], cwd=dsh, check=True)
print(runtime, digest)
