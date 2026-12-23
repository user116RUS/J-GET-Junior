// Expose only the local desktop operations. Never pass an Electron event to the page.
const {contextBridge, ipcRenderer, webFrame} = require('electron');
webFrame.setVisualZoomLevelLimits(1, 1);
const sync = new Set([
    'database_stmt', 'database_query', 'io_getsettings', 'io_getmedia', 'io_getmediadata',
    'io_getmediadone', 'io_getmedialen', 'io_setmedia', 'io_setmedianame', 'io_getmd5',
    'io_remove', 'io_cleanassets', 'io_getAudioData', 'io_getfile', 'io_gettextresource', 'io_setfile'
]);
contextBridge.exposeInMainWorld('desktopIPC', {
    sendSync (channel, ...args) {
        if (!sync.has(channel)) throw new Error('Unsupported request');
        return ipcRenderer.sendSync(channel, ...args);
    },
    send (channel, result) {
        if (channel === 'check-for-updates' || channel === 'editor-ready' || channel === 'editor-close-result') ipcRenderer.send(channel, result);
    },
    on (channel, callback) {
        if (channel === 'update-finished' || channel === 'databaseRestored' || channel === 'save-before-close') {
            ipcRenderer.on(channel, (event, arg) => callback(null, arg));
        }
    }
});
