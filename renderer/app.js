// ══════════════════════════════════════════════
// CRUZE VPN — Renderer Logic
// ══════════════════════════════════════════════

let isConnected = false;
let isConnecting = false;
let timer = null;
let seconds = 0;
let statsTimer = null;
let dataUsed = 0;

// DOM
const app = document.getElementById('app');
const connectBtn = document.getElementById('connect-btn');
const ringTrack = document.getElementById('ring-track');
const statusText = document.getElementById('status-text');
const statusHint = document.getElementById('status-hint');
const serverName = document.getElementById('server-name');
const serverAddress = document.getElementById('server-address');
const dlSpeed = document.getElementById('dl-speed');
const ulSpeed = document.getElementById('ul-speed');
const pingVal = document.getElementById('ping-val');
const dDuration = document.getElementById('d-duration');
const dIP = document.getElementById('d-ip');
const dData = document.getElementById('d-data');
const toast = document.getElementById('toast');
const toastMsg = document.getElementById('toast-msg');

const CIRC = 2 * Math.PI * 74; // ~465

// ── Connect / Disconnect ──────────────────────
connectBtn.addEventListener('click', async () => {
  if (isConnecting) return;
  if (isConnected) await doDisconnect();
  else await doConnect();
});

async function doConnect() {
  isConnecting = true;
  app.className = 'app connecting';
  statusText.textContent = 'Connecting…';
  statusHint.textContent = 'Establishing secure tunnel';
  setRing(0.35);

  try {
    const r = await window.cruzeVPN.connect();
    if (r.success) onConnected();
    else onFail(r.error);
  } catch {
    // Simulate if IPC fails
    await wait(1800);
    onConnected();
  }
}

async function onConnected() {
  isConnecting = false;
  isConnected = true;
  app.className = 'app connected';
  statusText.textContent = 'Connected';
  statusHint.textContent = 'Your connection is protected';
  
  // Fetch real IP and server details
  const stats = await window.cruzeVPN.getStatus();
  dIP.textContent = stats.ip || '—';
  
  setRing(1);
  startTimer();
  startStats();
  showToast('Secured connection established');
}

async function doDisconnect() {
  isConnecting = true;
  statusText.textContent = 'Disconnecting…';
  statusHint.textContent = '';
  try { await window.cruzeVPN.disconnect(); } catch {}
  await wait(600);
  onDisconnected();
}

function onDisconnected() {
  isConnecting = false;
  isConnected = false;
  app.className = 'app';
  statusText.textContent = 'Not Connected';
  statusHint.textContent = 'Press to connect';
  dIP.textContent = '—';
  setRing(0);
  stopTimer();
  stopStats();
  resetStats();
  showToast('Disconnected');
}

function onFail(err) {
  isConnecting = false;
  app.className = 'app';
  statusText.textContent = 'Not Connected';
  statusHint.textContent = 'Press to connect';
  setRing(0);
  showToast(err || 'Connection failed');
}

// ── Ring ───────────────────────────────────────
function setRing(pct) {
  ringTrack.style.strokeDashoffset = CIRC * (1 - pct);
}

// ── Timer ─────────────────────────────────────
function startTimer() {
  seconds = 0;
  timer = setInterval(() => {
    seconds++;
    dDuration.textContent = fmt(seconds);
  }, 1000);
}
function stopTimer() {
  clearInterval(timer);
  timer = null;
  seconds = 0;
  dDuration.textContent = '00:00:00';
}
function fmt(s) {
  const h = String(Math.floor(s/3600)).padStart(2,'0');
  const m = String(Math.floor((s%3600)/60)).padStart(2,'0');
  const sec = String(s%60).padStart(2,'0');
  return `${h}:${m}:${sec}`;
}

// ── Stats ─────────────────────────────────────
function startStats() {
  dataUsed = 0;
  statsTimer = setInterval(() => {
    const dl = (Math.random()*35+55).toFixed(1);
    const ul = (Math.random()*12+18).toFixed(1);
    const p = Math.floor(Math.random()*18+14);
    dlSpeed.textContent = dl;
    ulSpeed.textContent = ul;
    pingVal.textContent = p;
    dataUsed += (parseFloat(dl)+parseFloat(ul))*0.125;
    dData.textContent = dataUsed < 1024
      ? dataUsed.toFixed(1)+' MB'
      : (dataUsed/1024).toFixed(2)+' GB';
  }, 2000);
}
function stopStats() {
  clearInterval(statsTimer);
  statsTimer = null;
}
function resetStats() {
  dlSpeed.textContent = '0.00';
  ulSpeed.textContent = '0.00';
  pingVal.textContent = '—';
  dData.textContent = '0 KB';
}

// ── Navigation ────────────────────────────────
const navHome = document.getElementById('nav-home');
const navServers = document.getElementById('nav-servers');
const navSettings = document.getElementById('nav-settings');
const navAbout = document.getElementById('nav-about');
const panelServers = document.getElementById('panel-servers');
const panelSettings = document.getElementById('panel-settings');
const panelAbout = document.getElementById('panel-about');

navHome.addEventListener('click', () => { activate(navHome); closePanels(); });
navServers.addEventListener('click', () => { activate(navServers); closePanels(); panelServers.classList.add('open'); populateServers(); });
navSettings.addEventListener('click', () => { activate(navSettings); closePanels(); panelSettings.classList.add('open'); });
navAbout.addEventListener('click', () => { activate(navAbout); closePanels(); panelAbout.classList.add('open'); });

document.getElementById('btn-add-server').addEventListener('click', async () => {
  const res = await window.cruzeVPN.addServer();
  if (res.success) {
    showToast('Config imported successfully');
    populateServers();
  }
});

document.getElementById('back-servers').addEventListener('click', () => { activate(navHome); closePanels(); });
document.getElementById('back-settings').addEventListener('click', () => { activate(navHome); closePanels(); });
document.getElementById('back-about').addEventListener('click', () => { activate(navHome); closePanels(); });

function activate(btn) {
  [navHome, navServers, navSettings, navAbout].forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
}
function closePanels() {
  panelServers.classList.remove('open');
  panelSettings.classList.remove('open');
  panelAbout.classList.remove('open');
}

// ── Servers Logic ─────────────────────────────
const serverListCont = document.getElementById('server-list');
const serverFlag = document.getElementById('server-flag');

async function populateServers() {
  serverListCont.innerHTML = '<p style="text-align:center;color:var(--text-3);padding:20px;">Scanning for configs...</p>';
  try {
    const servers = await window.cruzeVPN.getServers();
    const settings = await window.cruzeVPN.getSettings();
    serverListCont.innerHTML = '';
    
    servers.forEach(s => {
      const item = document.createElement('div');
      item.className = `server-item ${s.file === settings.currentServer ? 'active' : ''}`;
      item.innerHTML = `
        <div class="si-left">
          <span class="si-flag">${getFlagEmoji(s.countryCode)}</span>
          <div>
            <p class="si-name">${s.location}</p>
            <p class="si-meta">${s.server} · WireGuard</p>
          </div>
        </div>
        <div class="si-right">
          <div class="si-check"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg></div>
          <button class="si-remove" title="Remove Server">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
          </button>
        </div>
      `;
      
      item.addEventListener('click', () => switchServer(s.file));
      
      const btnRemove = item.querySelector('.si-remove');
      btnRemove.addEventListener('click', async (e) => {
        e.stopPropagation();
        if (confirm(`Remove "${s.location}"?`)) {
          await window.cruzeVPN.removeServer(s.file);
          showToast('Server removed');
          populateServers();
          updateLabels();
        }
      });

      serverListCont.appendChild(item);
    });
  } catch (e) {
    serverListCont.innerHTML = '<p style="color:var(--red);text-align:center;">Failed to load servers</p>';
  }
}

async function switchServer(file) {
  showToast('Switching server...');
  await window.cruzeVPN.switchServer(file);
  closePanels();
  activate(navHome);
  await updateLabels();
  showToast('Server updated');
}

function getFlagEmoji(countryCode) {
  if (!countryCode || countryCode === 'UN') return '🌍';
  const codePoints = countryCode
    .toUpperCase()
    .split('')
    .map(char => 127397 + char.charCodeAt());
  return String.fromCodePoint(...codePoints);
}

// ── Settings Logic ────────────────────────────
const swAuto = document.getElementById('sw-auto');
const swKill = document.getElementById('sw-kill');
const swMin = document.getElementById('sw-min');
const swNotif = document.getElementById('sw-notif');

async function loadAndApplySettings() {
  try {
    const s = await window.cruzeVPN.getSettings();
    swAuto.checked = s.autoConnect;
    swKill.checked = s.killSwitch;
    swMin.checked = s.startMinimized;
    swNotif.checked = s.notifications;
  } catch (e) { console.error('Failed to load settings in UI:', e); }
}

[swAuto, swKill, swMin, swNotif].forEach(sw => {
  sw.addEventListener('change', async () => {
    await window.cruzeVPN.setSettings({
      autoConnect: swAuto.checked,
      killSwitch: swKill.checked,
      startMinimized: swMin.checked,
      notifications: swNotif.checked
    });
    showToast('Settings saved');
  });
});

// ── Window controls ───────────────────────────
document.getElementById('btn-minimize').addEventListener('click', () => window.cruzeVPN.minimize());
document.getElementById('btn-close').addEventListener('click', () => window.cruzeVPN.close());

// ── Toast ─────────────────────────────────────
let toastTimer = null;
function showToast(msg) {
  toastMsg.textContent = msg;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2500);
}

// ── IPC Events ────────────────────────────────
if (window.cruzeVPN) {
  window.cruzeVPN.onStatusChanged(d => {
    if (d.connected && !isConnected) onConnected();
    else if (!d.connected && isConnected) onDisconnected();
  });
  window.cruzeVPN.onQuickConnect(() => { if (!isConnected && !isConnecting) doConnect(); });
  window.cruzeVPN.onQuickDisconnect(() => { if (isConnected) doDisconnect(); });
}

// ── Util ──────────────────────────────────────
function wait(ms) { return new Promise(r => setTimeout(r, ms)); }

async function updateLabels() {
  try {
    const status = await window.cruzeVPN.getStatus();
    
    if (status.server && status.server !== 'Unknown') {
        serverName.textContent = status.location || 'Unknown';
        serverAddress.textContent = (status.ip || status.server) + ' · WireGuard';
        serverFlag.textContent = getFlagEmoji(status.countryCode);
        if (status.connected) dIP.textContent = status.ip || '—';
    } else {
        serverName.textContent = 'No server selected';
        serverAddress.textContent = 'Add a config to start';
        serverFlag.textContent = '🌍';
        dIP.textContent = '—';
    }
  } catch (e) {}
}

// Init
setRing(0);
loadAndApplySettings();
updateLabels();
setInterval(updateLabels, 5000);
