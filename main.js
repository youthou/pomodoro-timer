const { app, BrowserWindow, ipcMain, Notification, Tray, Menu, nativeImage } = require('electron');
const path = require('path');
const zlib = require('zlib');

let mainWindow;
let tray;

function showOrFocusWindow() {
  if (mainWindow.isVisible()) {
    mainWindow.focus();
  } else {
    mainWindow.show();
  }
}

function makeTrayIcon() {
  const size = 16;
  const center = size / 2;
  const r = size / 2 - 1;

  const raw = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x - center + 0.5;
      const dy = y - center + 0.5;
      const idx = (y * size + x) * 4;
      if (Math.sqrt(dx * dx + dy * dy) <= r) {
        raw[idx] = 255; raw[idx + 1] = 69; raw[idx + 2] = 74; raw[idx + 3] = 255;
      }
    }
  }

  const stride = size * 4;
  const filtered = Buffer.alloc(size * (1 + stride));
  for (let y = 0; y < size; y++) {
    filtered[y * (1 + stride)] = 0;
    raw.copy(filtered, y * (1 + stride) + 1, y * stride, (y + 1) * stride);
  }

  const deflated = zlib.deflateSync(filtered);

  const crc32 = (buf) => {
    let c = 0xFFFFFFFF;
    for (let i = 0; i < buf.length; i++) {
      c ^= buf[i];
      for (let j = 0; j < 8; j++) c = (c >>> 1) ^ (c & 1 ? 0xEDB88320 : 0);
    }
    return (c ^ 0xFFFFFFFF) >>> 0;
  };

  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length, 0);
    const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td), 0);
    return Buffer.concat([len, td, crc]);
  };

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;

  const buf = Buffer.concat([signature, chunk('IHDR', ihdr), chunk('IDAT', deflated), chunk('IEND', Buffer.alloc(0))]);
  return nativeImage.createFromBuffer(buf, { width: size, height: size });
}

function buildTrayMenu() {
  return Menu.buildFromTemplate([
    { label: '显示窗口', click: showOrFocusWindow },
    {
      label: '窗口置顶',
      type: 'checkbox',
      checked: mainWindow ? mainWindow.isAlwaysOnTop() : false,
      click: (item) => {
        mainWindow.setAlwaysOnTop(item.checked);
        mainWindow.webContents.send('sync-always-on-top', item.checked);
      }
    },
    { type: 'separator' },
    { label: '退出番茄钟', click: () => app.quit() }
  ]);
}

function createTray() {
  tray = new Tray(makeTrayIcon());
  tray.setToolTip('番茄钟');
  tray.on('right-click', () => tray.popUpContextMenu(buildTrayMenu()));
  tray.on('click', showOrFocusWindow);
}

const isDebug = process.argv.includes('--dev');

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 360,
    height: 460,
    resizable: false,
    frame: false,
    transparent: true,
    vibrancy: 'under-window',
    visualEffectState: 'active',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js')
    }
  });

  mainWindow.loadFile('renderer/index.html', { query: isDebug ? { dev: '1' } : {} });
}

ipcMain.handle('show-notification', (_, title, body) => {
  if (Notification.isSupported()) {
    new Notification({ title, body }).show();
  }
});

ipcMain.handle('set-always-on-top', (_, flag) => mainWindow.setAlwaysOnTop(flag));
ipcMain.handle('close-window', () => mainWindow.hide());
ipcMain.handle('update-tray-tooltip', (_, text) => { if (tray) tray.setToolTip(text); });
ipcMain.handle('get-always-on-top', () => mainWindow.isAlwaysOnTop());

app.whenReady().then(() => {
  createWindow();
  createTray();
});

app.on('window-all-closed', () => {
  // 不退出，托盘常驻
});
