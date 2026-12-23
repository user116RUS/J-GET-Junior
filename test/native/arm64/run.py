"""Run from the checkout on Apple Silicon. Only disposable copies are instrumented."""
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile

root = Path(__file__).resolve().parents[3]
tests = Path(__file__).resolve().parent
archive = Path(sys.argv[1]).resolve()
modules = Path(os.environ.get('NODE_PATH', root / 'node_modules')).resolve()
run = subprocess.check_call
(root / 'out').mkdir(exist_ok=True)
work = Path(tempfile.mkdtemp(prefix='arm64-', dir=root/'out'))
qa = work / 'qa'
for folder in ['Documents', 'Profile']:
    (qa/folder).mkdir(parents=True)
print('Test results in', work, flush=True)
app = work / 'ScratchJGET.app'
code = app / 'Contents/Resources/app'
renderer = code/'src/app/appEntry.js'
run(['ditto', '-x', '-k', archive, work])
run(['codesign', '--verify', '--deep', '--strict', app])
production = renderer.read_bytes()
manifest = code/'package.json'
package = json.loads(manifest.read_text())
assert package['main'] == 'src/main.js'
package['main'] = 'probe.cjs'
manifest.write_text(json.dumps(package))
(code/'probe.cjs').write_text((tests/'start.cjs').read_text() + "\nrequire('./src/main.js');\n")

# The first two passes expose editor modules only in a test bundle.
source = root/'src/app'
entry = (source/'appEntry.js').read_text() + '\nwindow.Q = {};\n'
for name in 'IO ScratchJr Project UI Library Paint PaintUndo Palette Thumbs SVGTools'.split():
    module = next((source/'src').rglob(name+'.js')).relative_to(source)
    entry += f"import QA{name} from './{module}'; window.Q.{name} = QA{name};\n"
subprocess.run([os.environ.get('ESBUILD','esbuild'), '--bundle', '--define:global=window',
                '--platform=browser', '--alias:jszip='+str(modules/'jszip/dist/jszip.js'),
                '--outfile='+str(renderer)], cwd=source, input=entry.encode(), check=True,
               env=dict(os.environ, NODE_PATH=str(modules)))
for phase in ['check', 'reopen', 'production']:
    if phase == 'production':
        renderer.write_bytes(production)
    if phase != 'reopen':
        run(['codesign','--force','--deep','--sign','-',app])
    with (work/(phase+'.log')).open('wb') as log:
        run([app/'Contents/MacOS/ScratchJGET', '--enable-logging=stderr'],
            stdout=log, stderr=subprocess.STDOUT, timeout=50,
            env=dict(os.environ, QA=str(qa), PROBE=phase, TESTS=str(tests)))
    expected = 'RESULT close' if phase == 'check' else 'RESULT ok'
    assert expected in (work/(phase+'.log')).read_text(), phase
    print(phase, 'passed', flush=True)
