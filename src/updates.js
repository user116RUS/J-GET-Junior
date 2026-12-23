// The renderer only requests a check. It cannot provide a URL, a version or a filename.
const releases = 'https://github.com/user116RUS/J-GET-Junior/releases';
const latest = 'https://api.github.com/repos/user116RUS/J-GET-Junior/releases/latest';

function parts (version) {
    const match = /^(\d{1,8})\.(\d{1,8})\.(\d{1,8})-jget\.(\d{1,8})$/.exec(version);
    if (!match) throw new Error('Invalid release number');
    return match.slice(1).map(Number);
}

function selectUpdate (release, installed, platform, arch) {
    if (!release || release.draft || release.prerelease || typeof release.tag_name !== 'string' ||
        release.tag_name[0] !== 'v' || !Array.isArray(release.assets)) throw new Error('Invalid release');
    const version = release.tag_name.slice(1);
    const remote = parts(version);
    const local = parts(installed);
    const difference = remote.findIndex((part, i) => part !== local[i]);
    if (difference < 0 || remote[difference] < local[difference]) return null;
    let filename;
    if (platform === 'win32' && arch === 'x64') filename = 'ScratchJGET-Setup.exe';
    if (platform === 'darwin' && arch === 'arm64') filename = 'ScratchJGET-' + version + '-mac-Apple-Silicon.zip';
    if (!filename || !release.assets.some(item => item.name === filename && item.state === 'uploaded' && item.size > 0)) {
        return {version};
    }
    return {version, url: releases + '/download/v' + version + '/' + filename};
}

function fetchLatest (net) {
    return new Promise((resolve, reject) => {
        const req = net.request(latest);
        let body = '';
        let finished = false;
        const timer = setTimeout(fail, 10000);
        function fail () {
            if (finished) return;
            finished = true;
            clearTimeout(timer);
            reject(new Error('Update service unavailable'));
            req.abort();
        }
        req.on('error', fail);
        req.on('response', res => {
            res.on('error', fail);
            res.on('aborted', fail);
            if (res.statusCode !== 200) return fail();
            res.on('data', chunk => {
                body += chunk.toString('utf8');
                if (body.length > 512000) fail();
            });
            res.on('end', () => {
                if (finished) return;
                clearTimeout(timer);
                finished = true;
                try { resolve(JSON.parse(body)); } catch (error) { reject(error); }
            });
        });
        req.setHeader('User-Agent', 'ScratchJGET-Desktop');
        req.setHeader('Cache-Control', 'no-cache');
        req.end();
    });
}

function createChecker ({net, app, shell, dialog}, getWindow) {
    let checking = false;
    return async function check () {
        const win = getWindow();
        if (checking || !win || win.isDestroyed()) return;
        checking = true;
        const version = app.getVersion();
        const show = options => (dialog.showMessageBoxSync || dialog.showMessageBox)(win,
            Object.assign({type: 'info', title: 'ScratchJGET', noLink: true, buttons: ['OK']}, options));
        try {
            let update;
            try {
                update = selectUpdate(await fetchLatest(net), version, process.platform, process.arch);
            } catch (error) {
                update = {};
            }
            if (win.isDestroyed()) return;
            if (update === null) {
                show({message: 'Обновлений нет', detail: 'Установлена версия ScratchJGET ' + version + '.'});
                return;
            }
            const available = !!update.url;
            const message = available ? 'Доступна версия ' + update.version :
                (update.version ? 'Для этого компьютера пока нет новой сборки' : 'Не удалось проверить обновления');
            const detail = available ? 'Браузер скачает файл. Сохраните проекты и закройте ScratchJGET. ' +
                (process.platform === 'win32' ? 'Затем запустите скачанный установщик.' :
                    'Распакуйте ZIP и замените ScratchJGET в папке «Программы».') :
                'Проверьте подключение к интернету или откройте список выпусков на GitHub.';
            const answer = show({message, detail: 'Сейчас установлена версия ' + version + '.\n' + detail,
                buttons: [available ? 'Скачать обновление' : 'Открыть GitHub', 'Отмена'], defaultId: 1, cancelId: 1});
            if (answer === 0) {
                const opened = await shell.openExternal(update.url || releases);
                if (opened === false) throw new Error('Browser unavailable');
            }
        } catch (error) {
            if (!win.isDestroyed()) show({message: 'Не удалось открыть браузер', detail: releases});
        } finally {
            checking = false;
            if (!win.isDestroyed() && !win.webContents.isDestroyed()) win.webContents.send('update-finished');
        }
    };
}

module.exports = {selectUpdate, createChecker};
