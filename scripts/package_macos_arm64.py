"""Build on macOS with esbuild, the legacy JS dependencies and the official Electron ZIP."""
import hashlib, json, os, plistlib, shutil, subprocess, sys, tempfile
from pathlib import Path

root = Path(__file__).resolve().parents[1]
mac = root.parent / 'Mac'
zipfile = mac / 'electron-v45.8.2-darwin-arm64.zip'
digest = '4b70082b29acbb746d1a0d4f20290ca7f988f2c07a29a2082b2b3b88bac79b1e'
modules = Path(os.environ.get('NODE_PATH', root / 'node_modules')).resolve()
package = json.loads((root / 'package.json').read_text())
version = package['version']
name = package['productName']
dest = mac / (name + '-' + version + '-mac-Apple-Silicon')
run = subprocess.check_call

def bundle(app):
    resources = app / 'Contents/Resources'
    code = resources / 'app'
    code.mkdir(exist_ok=True)
    (code / 'package.json').write_text(json.dumps({k:package[k] for k in ['name','productName','main','version','license']}))
    for f in ['LICENSE', 'TRADEMARKS']:
        shutil.copy(root / f, code)
    shutil.copytree(root / 'src', code / 'src', dirs_exist_ok=True, ignore=shutil.ignore_patterns('.DS_Store'))
    licenses = code / 'licenses'
    licenses.mkdir(exist_ok=True)
    for mod in ['intl', 'intl-messageformat', 'intl-format-cache', 'intl-messageformat-parser',
                'snapsvg', 'eve', 'jszip', 'pako', 'lie', 'immediate', 'readable-stream', 'set-immediate-shim']:
        for pattern in ['LICENSE*', 'NOTICE*']:
            for file in (modules/mod).glob(pattern):
                if file.is_file():
                    shutil.copy(file, licenses/(mod+'-'+file.name))
    for mod in ['sql.js', 'electron-is-dev']:
        shutil.copytree(modules / mod, code / 'node_modules' / mod, dirs_exist_ok=True)
    run([os.getenv('ESBUILD','esbuild'), str(root/'src/app/appEntry.js'), '--bundle',
         '--define:global=window', '--platform=browser', '--alias:jszip='+str(modules/'jszip/dist/jszip.js'),
         '--outfile='+str(code/'src/app/appEntry.js')], env=dict(os.environ, NODE_PATH=str(modules)))

def build():
    if hashlib.sha256(zipfile.read_bytes()).hexdigest() != digest:
        raise ValueError('Electron checksum mismatch')
    dest.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(dir=dest) as tmp:
        run(['ditto','-x','-k',zipfile,tmp])
        app = Path(tmp)/'Electron.app'
        info = app/'Contents/Info.plist'
        props = plistlib.loads(info.read_bytes())
        props.pop('ElectronAsarIntegrity', None)
        props.update(CFBundleName=name, CFBundleDisplayName=name, CFBundleIdentifier='it.jget.junior',
                     CFBundleExecutable=name, CFBundleVersion=version.replace('-jget.', '.'), CFBundleShortVersionString=version,
                     NSCameraUsageDescription='Камера позволяет добавить фото в рисунок.',
                     NSMicrophoneUsageDescription='Микрофон позволяет записать звук для проекта.')
        info.write_bytes(plistlib.dumps(props))
        (app/'Contents/MacOS/Electron').rename(app/'Contents/MacOS'/name)
        resources = app/'Contents/Resources'
        (resources/'default_app.asar').unlink(missing_ok=True)
        shutil.copy(root/'src/icons/mac/icon.icns',resources/props['CFBundleIconFile'])
        for f in ['LICENSE','LICENSES.chromium.html']:
            if (Path(tmp)/f).exists(): shutil.copy(Path(tmp)/f,resources/('Electron-'+f))
        bundle(app)
        run(['codesign','--force','--deep','--sign','-',app])
        run(['codesign','--verify','--deep','--strict',app])
        app.rename(dest/(name+'.app'))

if __name__ == '__main__':
    if len(sys.argv)>1 and sys.argv[1]=='--bundle-only':
        bundle(Path(sys.argv[2]))
    else:
        build()
