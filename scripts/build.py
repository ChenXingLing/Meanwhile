"""Run with Python 3.10+ and Node 22.2+ on PATH. No external packages."""
from pathlib import Path
import hashlib, json, os, shutil, subprocess, sys, tempfile, zipfile

ROOT = Path(__file__).resolve().parents[1]
CORE = ROOT / 'modules/meanwhile'
OUT = ROOT / 'dist'
EXTRAS = ROOT / 'extras'
NODE = os.getenv('NODE', 'node')
VERSION = json.loads((CORE/'module.json').read_text('utf8'))['version']


def run(*args, cwd=ROOT, ok=True, env=None):
    result = subprocess.run([NODE, *args], cwd=cwd, env=env, capture_output=not ok)
    if (result.returncode == 0) != ok:
        raise RuntimeError(f'Unexpected result {result.returncode}: {args}')


def files(root):
    return {p.relative_to(root).as_posix(): p.read_bytes()
            for p in sorted(root.rglob('*')) if p.is_file()}


def pack(name, data):
    path = OUT / f'{name}-v{VERSION}.zip'
    with zipfile.ZipFile(path.with_suffix('.tmp'), 'w') as z:
        for key, content in sorted(data.items()):
            z.writestr(zipfile.ZipInfo(key), content, zipfile.ZIP_DEFLATED, 9)
    with zipfile.ZipFile(path.with_suffix('.tmp')) as z:
        assert not z.testzip()
    path.with_suffix('.tmp').replace(path)
    print(path.name, path.stat().st_size)


def test_suite(root, host, enhanced):
    env = dict(os.environ, MEANWHILE_TEST_EXTRAS=str(int(enhanced)))
    for p in (ROOT/'tests').glob('*.mjs'):
        shutil.copyfile(p, root/p.name)
    for p in sorted(root.glob('test*.mjs')):
        if p.name == 'test-trial.mjs' and not enhanced:
            continue
        print(p.name, flush=True)
        run(p.name, *([] if p.name=='test-breeze.mjs' else [host]), cwd=root, env=env)


def verify(base, extras, host):
    with tempfile.TemporaryDirectory() as temp:
        root = Path(temp)/'meanwhile'
        package = Path(temp)/'extras'
        for folder, data in [(root, base), (package, extras)]:
            for name, content in data.items():
                dst = folder/name
                dst.parent.mkdir(parents=True, exist_ok=True)
                dst.write_bytes(content)

        def patch(mode, **kw):
            run(package/'install.mjs', mode, root, **kw)

        meta = root/'module.json'
        meta.write_text('{"id":"meanwhile","version":"0.0.0","api":1}', 'utf8')
        patch('install', ok=False)
        meta.write_bytes(base['module.json'])
        entry = root/'index.mjs'
        entry.write_bytes(base['index.mjs']+b'\n// local change')
        patch('install', ok=False)
        entry.write_bytes(base['index.mjs'])
        assert files(root)==base
        print('PASS version and modified-file guards', flush=True)
        patch('install')
        full = files(root)
        assert len(full)==len(base)+1
        patch('install')
        assert files(root)==full
        entry.write_bytes(base['index.mjs'])
        patch('install')
        assert files(root)==full
        patch('remove')
        patch('remove')
        assert files(root)==base, 'Market files changed'
        if host:
            test_suite(root, host, False)
            patch('install')
            test_suite(root, host, True)


def build(host=None, *, check_only=False):
    run(ROOT/'scripts/docs.mjs')
    run(ROOT/'scripts/panel.mjs')
    base = files(CORE)
    assert not any(b'hub.onMessage' in b or b'trialCall' in b or b'trialLife' in b for b in base.values())
    assert all(not k.startswith('.') and not k.endswith(('.zip','.log','.db')) for k in base)
    if any(EXTRAS.glob('plan-*')) or (EXTRAS/'一键安装.bat').exists():
        raise RuntimeError('Local installation plans must not be packaged')
    extras = files(EXTRAS)
    extras['LICENSE'] = base['LICENSE']
    targets = ['lib/runtime.mjs','lib/journal.mjs','panel.js','index.mjs']
    digest = {name: hashlib.sha256(base[name]).hexdigest() for name in targets}
    extras['base.json'] = json.dumps(dict(version=VERSION, files=digest), indent=2).encode()
    verify(base, extras, host)
    if check_only:
        return
    OUT.mkdir(exist_ok=True)
    pack('meanwhile', base)
    pack('meanwhile-extras', extras)


if __name__ == '__main__':
    build(*(arg for arg in sys.argv[1:] if arg != '--check-only'), check_only='--check-only' in sys.argv)
