const {app, dialog} = require('electron');
const fs = require('fs');
const path = require('path');
const {QA, PROBE, TESTS} = process.env;
if (!QA || !path.isAbsolute(QA) || !QA.endsWith('/qa') || process.arch !== 'arm64') {
    throw Error('Expected isolated Apple Silicon test');
}
app.setPath('userData', path.join(QA, 'Profile'));
app.setPath('documents', path.join(QA, 'Documents'));
console.log(process.arch, app.getPath('documents'), process.versions.electron);
dialog.showErrorBox = (title, body) => {
    console.error(body);
    app.exit(3);
};
setTimeout(() => app.exit(4), 35000);
app.on('browser-window-created', (event, win) => {
    const reopen = PROBE === 'reopen';
    win.setSize(reopen ? 1020 : 1440, reopen ? 800 : 900);
    win.webContents.on('did-finish-load', async () => {
        try {
            await new Promise(resolve => setTimeout(resolve, 1400));
            if (reopen && win.webContents.getURL().includes('editor.html')) win.setSize(1440, 900);
            win.show();
            win.focus();
            win.webContents.focus();
            const test = fs.readFileSync(path.join(TESTS, PROBE + '.js'), 'utf8');
            const result = await win.webContents.executeJavaScript(test);
            console.log('RESULT', result);
            if (result === 'navigate') return;
            await new Promise(resolve => setTimeout(resolve, 400));
            fs.writeFileSync(path.join(QA, PROBE + '.png'), (await win.webContents.capturePage()).toPNG());
            if (result === 'close') win.close();
            else app.exit(result === 'ok' ? 0 : 2);
        } catch (error) {
            console.error(error);
            app.exit(1);
        }
    });
});
