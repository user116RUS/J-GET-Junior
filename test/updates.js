const assert = require('assert');
const {EventEmitter} = require('events');
const {selectUpdate, createChecker} = require('../src/updates');

function release (version) {
    return {tag_name: 'v' + version, assets: ['ScratchJGET-Setup.exe',
        'ScratchJGET-' + version + '-mac-Apple-Silicon.zip'].map(name =>
        ({name, size: 23, state: 'uploaded', browser_download_url: 'https://invalid.example/ignored'}))};
}
const here = '1.3.2-jget.6';
const next = release('1.3.2-jget.10');
const base = 'https://github.com/user116RUS/J-GET-Junior/releases';
assert.strictEqual(selectUpdate(next, here, 'win32', 'x64').url, base + '/download/v1.3.2-jget.10/ScratchJGET-Setup.exe');
assert.strictEqual(selectUpdate(next, here, 'darwin', 'arm64').url,
    base + '/download/v1.3.2-jget.10/ScratchJGET-1.3.2-jget.10-mac-Apple-Silicon.zip');
assert(!selectUpdate(next, here, 'darwin', 'x64').url);
assert(!selectUpdate({...next, assets: []}, here, 'win32', 'x64').url);
assert(!selectUpdate(next, '1.4.0-jget.1', 'win32', 'x64'));
assert(!selectUpdate(release(here), here, 'win32', 'x64'));
assert.throws(() => selectUpdate({...next, prerelease: true}, here, 'win32', 'x64'));
assert.throws(() => selectUpdate({...next, tag_name: 'v9/../../'}, here, 'win32', 'x64'));

async function simulate (statusCode, body, choice) {
    const seen = [];
    const net = {request: target => {
        assert.strictEqual(target, 'https://api.github.com/repos/user116RUS/J-GET-Junior/releases/latest');
        const req = new EventEmitter();
        req.abort = req.setHeader = () => {};
        req.end = () => {
            const res = Object.assign(new EventEmitter(), {statusCode});
            req.emit('response', res);
            res.emit('data', Buffer.from(body));
            res.emit('end');
        };
        return req;
    }};
    const win = {isDestroyed: () => false, webContents: {isDestroyed: () => false, send: msg => seen.push(msg)}};
    const check = createChecker({net, app: {getVersion: () => here},
        dialog: {showMessageBox: (w, data) => {seen.push(data.message); return choice;}},
        shell: {openExternal: url => seen.push(url)}}, () => win);
    await Promise.all([check(), check()]);
    assert.strictEqual(seen.pop(), 'update-finished');
    return seen;
}
(async () => {
    assert.deepStrictEqual(await simulate(200, JSON.stringify(release(here)), 0), ['Обновлений нет']);
    assert.deepStrictEqual(await simulate(403, '', 0), ['Не удалось проверить обновления', base]);
    assert.deepStrictEqual(await simulate(200, 'broken', 1), ['Не удалось проверить обновления']);
    const update = selectUpdate(next, here, process.platform, process.arch);
    if (update.url) {
        const ready = 'Доступна версия 1.3.2-jget.10';
        assert.deepStrictEqual(await simulate(200, JSON.stringify(next), 1), [ready]);
        assert.deepStrictEqual(await simulate(200, JSON.stringify(next), 0), [ready, update.url]);
    }
    console.log('PASS stable version, platform, missing files, duplicate check, cancel, download and offline');
})().catch(error => { console.error(error); process.exitCode = 1; });
