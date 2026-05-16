const { app, BrowserWindow, ipcMain, Tray, Menu, nativeImage } = require('electron');
const path = require('path');
const { exec, execSync } = require('child_process');
const fs = require('fs');

let mainWindow;
let tray = null;
let isConnected = false;

// Determine paths for packaged vs dev mode
const isPackaged = app.isPackaged;
const resourcesPath = isPackaged ? process.resourcesPath : __dirname;

const WG_PATH = 'C:\\Program Files\\WireGuard\\wireguard.exe';
const WG_INSTALLER = path.join(resourcesPath, 'wireguard-installer.exe');
let WG_CONF_PATH = path.join(resourcesPath, 'vpn.conf');
const WG_TUNNEL_NAME = 'vpn';

// Settings Management
const CONFIG_PATH = path.join(app.getPath('userData'), 'config.json');
const USER_CONFIGS_DIR = path.join(app.getPath('userData'), 'configs');

// Ensure configs directory exists
if (!fs.existsSync(USER_CONFIGS_DIR)) {
  fs.mkdirSync(USER_CONFIGS_DIR, { recursive: true });
}

let settings = {
  autoConnect: false,
  killSwitch: false,
  startMinimized: false,
  notifications: true,
  currentServer: null
};

// VPN Configuration Storage
let vpnData = {
  server: 'Unknown',
  location: 'No server selected',
  endpoint: '—',
  ip: '—',
  countryCode: 'UN'
};

let serverList = [];

// Fetch Location from IP
async function fetchLocation(ip) {
  try {
    const cleanIp = ip.split(':')[0];
    const response = await fetch(`https://freeipapi.com/api/json/${cleanIp}`);
    const data = await response.json();
    return {
      cityName: data.cityName || 'Unknown City',
      countryName: data.countryName || 'Unknown Country',
      countryCode: data.countryCode || 'UN'
    };
  } catch (e) {
    return { cityName: 'Unknown', countryName: 'Unknown Country', countryCode: 'UN' };
  }
}

async function parseVpnConfig(filePath) {
  try {
    if (fs.existsSync(filePath)) {
      const content = fs.readFileSync(filePath, 'utf-8');
      const data = { server: 'Unknown', endpoint: '—', ip: '—' };

      const endpointMatch = content.match(/Endpoint\s*=\s*(.*)/i);
      if (endpointMatch) {
        data.endpoint = endpointMatch[1].trim();
        data.server = data.endpoint.split(':')[0];
      }

      const addressMatch = content.match(/Address\s*=\s*(.*)/i);
      if (addressMatch) {
        data.ip = addressMatch[1].split('/')[0].trim();
      }

      // Fetch real location
      const loc = await fetchLocation(data.server);
      
      return {
        ...data,
        location: `${loc.cityName}, ${loc.countryName}`,
        countryCode: loc.countryCode,
        file: path.basename(filePath)
      };
    }
  } catch (e) { console.error('Failed to parse vpn.conf:', e); }
  return null;
}

ipcMain.handle('vpn:add-server', async () => {
  const { dialog } = require('electron');
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Import WireGuard Config',
    filters: [{ name: 'WireGuard Config', extensions: ['conf'] }],
    properties: ['openFile']
  });

  if (!result.canceled && result.filePaths.length > 0) {
    const src = result.filePaths[0];
    const destName = path.basename(src);
    const dest = path.join(USER_CONFIGS_DIR, destName);
    
    fs.copyFileSync(src, dest);
    await refreshServerList();
    return { success: true };
  }
  return { success: false };
});

ipcMain.handle('vpn:remove-server', async (event, fileName) => {
  try {
    const filePath = path.join(USER_CONFIGS_DIR, fileName);
    if (fs.existsSync(filePath)) {
      if (isConnected && settings.currentServer === fileName) {
        await disconnectVPN();
      }
      fs.unlinkSync(filePath);
      if (settings.currentServer === fileName) {
        settings.currentServer = null;
        saveSettings();
      }
      await refreshServerList();
      return { success: true };
    }
  } catch (e) { console.error('Failed to remove server:', e); }
  return { success: false };
});

async function refreshServerList() {
  const files = fs.readdirSync(USER_CONFIGS_DIR).filter(f => f.endsWith('.conf'));
  const list = [];
  for (const f of files) {
    const info = await parseVpnConfig(path.join(USER_CONFIGS_DIR, f));
    if (info) list.push(info);
  }
  serverList = list;
  
  // Restore last used server or pick first available
  const active = serverList.find(s => s.file === settings.currentServer) || serverList[0];
  if (active) {
    vpnData = active;
    settings.currentServer = active.file; // Update if we picked the first one
    WG_CONF_PATH = path.join(USER_CONFIGS_DIR, active.file);
    saveSettings();
  } else {
    vpnData = { server: 'Unknown', location: 'No server selected', endpoint: '—', ip: '—', countryCode: 'UN' };
    settings.currentServer = null;
  }
}

function loadSettings() {
  try {
    if (fs.existsSync(CONFIG_PATH)) {
      const data = fs.readFileSync(CONFIG_PATH, 'utf-8');
      settings = { ...settings, ...JSON.parse(data) };
    }
    refreshServerList();
  } catch (e) { console.error('Failed to load settings:', e); }
}

function saveSettings() {
  try {
    fs.writeFileSync(CONFIG_PATH, JSON.stringify(settings, null, 2));
  } catch (e) { console.error('Failed to save settings:', e); }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 420,
    height: 720,
    minWidth: 380,
    minHeight: 680,
    resizable: false,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    show: !settings.startMinimized,
    icon: path.join(__dirname, 'assets', 'icon.png'),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js')
    }
  });

  mainWindow.loadFile('renderer/index.html');
  mainWindow.setMenuBarVisibility(false);

  mainWindow.on('close', (event) => {
    if (!app.isQuitting) {
      event.preventDefault();
      mainWindow.hide();
    }
  });

  // Handle auto-connect on startup
  if (settings.autoConnect) {
    mainWindow.webContents.on('did-finish-load', () => {
      setTimeout(() => {
        mainWindow.webContents.send('vpn:quick-connect');
      }, 2000);
    });
  }
}

// ... (previous functions remain)

// IPC Handlers
ipcMain.handle('settings:get', () => settings);
ipcMain.handle('settings:set', (event, newSettings) => {
  settings = { ...settings, ...newSettings };
  saveSettings();
  return { success: true };
});

ipcMain.handle('vpn:get-servers', () => serverList);

ipcMain.handle('vpn:switch-server', async (event, fileName) => {
  if (isConnected) {
    await disconnectVPN();
  }
  settings.currentServer = fileName;
  saveSettings();
  await refreshServerList();
  return { success: true };
});

// Function to ensure WireGuard is ready
async function ensureWireGuard() {
  if (fs.existsSync(WG_PATH)) return true;
  
  if (!fs.existsSync(WG_INSTALLER)) {
    throw new Error('WireGuard engine missing from app resources.');
  }

  // Run installer silently
  return new Promise((resolve, reject) => {
    exec(`"${WG_INSTALLER}" /install /quiet /norestart`, (err) => {
      if (err) reject(new Error('Failed to install VPN engine: ' + err.message));
      else {
        // Wait a bit for installation to finalize
        setTimeout(() => resolve(true), 3000);
      }
    });
  });
}

// Real VPN connect
async function connectVPN() {
  try {
    await ensureWireGuard();
    
    return new Promise((resolve, reject) => {
      const cmd = `"${WG_PATH}" /installtunnelservice "${WG_CONF_PATH}"`;
      
      exec(cmd, { windowsHide: true }, (err) => {
        if (err) {
          const errorMsg = err.message.includes('Access is denied') 
            ? 'Permission Denied: Please run as Administrator'
            : 'VPN Error: ' + err.message;
          reject(new Error(errorMsg));
        } else {
          isConnected = true;
          resolve({ success: true });
        }
      });
    });
  } catch (err) {
    throw err;
  }
}

// Real VPN disconnect
async function disconnectVPN() {
  return new Promise((resolve, reject) => {
    const cmd = `"${WG_PATH}" /uninstalltunnelservice ${WG_TUNNEL_NAME}`;
    
    exec(cmd, { windowsHide: true }, (err) => {
      isConnected = false;
      resolve({ success: true });
    });
  });
}

// Get connection stats
function getConnectionStats() {
  return {
    connected: isConnected,
    server: vpnData.server,
    location: vpnData.location,
    countryCode: vpnData.countryCode,
    protocol: 'WireGuard',
    ip: isConnected ? vpnData.ip : null
  };
}

// IPC Handlers
ipcMain.handle('vpn:connect', async () => {
  try {
    if (!settings.currentServer || serverList.length === 0) {
      return { success: false, error: 'Please add and select a server first.' };
    }
    const result = await connectVPN();
    mainWindow?.webContents.send('vpn:status-changed', { connected: true });
    return result;
  } catch (err) {
    return { success: false, error: err.message };
  }
});

ipcMain.handle('vpn:disconnect', async () => {
  try {
    const result = await disconnectVPN();
    mainWindow?.webContents.send('vpn:status-changed', { connected: false });
    return result;
  } catch (err) {
    return { success: false, error: err.message };
  }
});

ipcMain.handle('vpn:status', () => {
  return getConnectionStats();
});

ipcMain.handle('window:minimize', () => {
  mainWindow?.minimize();
});

ipcMain.handle('window:close', () => {
  mainWindow?.hide();
});

ipcMain.handle('app:quit', () => {
  app.isQuitting = true;
  app.quit();
});

// App lifecycle
const gotTheLock = app.requestSingleInstanceLock();

if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', (event, commandLine, workingDirectory) => {
    // Someone tried to run a second instance, we should focus our window.
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    loadSettings();
    
    // Suppress native WireGuard notifications for a branded experience
  exec('reg add HKLM\\Software\\WireGuard /v NoNotifications /t REG_DWORD /d 1 /f', { windowsHide: true });
  
  createWindow();

  // Create system tray
  const trayIcon = nativeImage.createFromPath(path.join(__dirname, 'assets', 'icon.png')).resize({ width: 16, height: 16 });
  
  tray = new Tray(trayIcon);
  const contextMenu = Menu.buildFromTemplate([
    { label: 'Show CRUZE VPN', click: () => mainWindow?.show() },
    { type: 'separator' },
    { label: 'Quick Connect', click: () => {
      mainWindow?.webContents.send('vpn:quick-connect');
    }},
    { label: 'Disconnect', click: () => {
      mainWindow?.webContents.send('vpn:quick-disconnect');
    }},
    { type: 'separator' },
    { label: 'Quit', click: () => {
      app.isQuitting = true;
      if (isConnected) {
        disconnectVPN().finally(() => app.quit());
      } else {
        app.quit();
      }
    }}
  ]);
  
  tray.setToolTip('CRUZE VPN');
  tray.setContextMenu(contextMenu);
  tray.on('double-click', () => mainWindow?.show());
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    // Don't quit, keep in tray
  }
});

app.on('before-quit', async () => {
  if (isConnected) {
    try {
      await disconnectVPN();
    } catch (e) {
      console.error('Failed to disconnect on quit:', e);
    }
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});
}
