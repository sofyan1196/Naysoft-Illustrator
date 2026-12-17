const { app, BrowserWindow, Menu, ipcMain, shell, session, dialog } = require('electron');
const http = require('node:http');
const https = require('node:https');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { createCititexApiHandler } = require('./cititexProxy.cjs');
const { createFontApiHandler } = require('./fontProxy.cjs');

// Windows 7 / legacy GPU stability & Windows taskbar identity
if (process.platform === 'win32') {
  app.setAppUserModelId('com.naysoft.vecta');
  app.commandLine.appendSwitch('disable-gpu-sandbox');
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.cjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.wasm': 'application/wasm',
};

let mainWindow = null;
let staticServer = null;
let serverUrl = null;
let autoUpdaterInstance = null;
const systemFontFileCache = new Map();

function classifySystemFontCategory(family) {
  const lower = String(family || '').toLowerCase();
  if (/(mono|code|consol|courier|menlo|monaco|terminal|fixed|hack|jetbrains|fira)/i.test(lower)) {
    return 'Mono';
  }
  if (/(serif|times|georgia|garamond|palatino|cambria|baskerville|book|bodoni|caslon|didot|century)/i.test(lower)) {
    return 'Serif';
  }
  if (/(display|script|brush|hand|comic|impact|bebas|lobster|pacifico|stencil|poster|black|fat|decorative|callig)/i.test(lower)) {
    return 'Display';
  }
  return 'Sans';
}

function readSfntFamilyFromBuffer(buf, offset = 0) {
  if (!buf || buf.length < offset + 12) return null;
  const tag = buf.toString('ascii', offset, offset + 4);
  if (tag === 'ttcf' && buf.length >= offset + 16) {
    const firstOffset = buf.readUInt32BE(offset + 12);
    return readSfntFamilyFromBuffer(buf, firstOffset);
  }
  const numTables = buf.readUInt16BE(offset + 4);
  if (!numTables || numTables > 128) return null;

  let nameOffset = 0;
  let nameLength = 0;
  for (let i = 0; i < numTables; i++) {
    const recOffset = offset + 12 + i * 16;
    if (recOffset + 16 > buf.length) break;
    const t = buf.toString('ascii', recOffset, recOffset + 4);
    if (t === 'name') {
      nameOffset = buf.readUInt32BE(recOffset + 8);
      nameLength = buf.readUInt32BE(recOffset + 12);
      break;
    }
  }
  if (!nameOffset || nameOffset + 6 > buf.length) return null;
  const count = buf.readUInt16BE(nameOffset + 2);
  const stringStorage = nameOffset + buf.readUInt16BE(nameOffset + 4);
  let fallbackName = null;
  let preferredName = null;

  for (let i = 0; i < count; i++) {
    const rec = nameOffset + 6 + i * 12;
    if (rec + 12 > buf.length) break;
    const platformId = buf.readUInt16BE(rec);
    const encodingId = buf.readUInt16BE(rec + 2);
    const languageId = buf.readUInt16BE(rec + 4);
    const nameId = buf.readUInt16BE(rec + 6);
    const len = buf.readUInt16BE(rec + 8);
    const strOff = stringStorage + buf.readUInt16BE(rec + 10);

    if (nameId !== 1 && nameId !== 16) continue;
    if (len <= 0 || strOff + len > buf.length || strOff + len > nameOffset + nameLength + 4096) continue;

    let decoded = '';
    if (platformId === 3 || platformId === 0) {
      // UTF-16BE
      const slice = buf.subarray(strOff, strOff + len);
      const chars = [];
      for (let j = 0; j + 1 < slice.length; j += 2) {
        const code = (slice[j] << 8) | slice[j + 1];
        if (code > 0) chars.push(String.fromCharCode(code));
      }
      decoded = chars.join('').trim();
    } else if (platformId === 1 && encodingId === 0) {
      decoded = buf.toString('latin1', strOff, strOff + len).replace(/\0/g, '').trim();
    }
    if (!decoded) continue;

    const isEnglishWin = platformId === 3 && (languageId === 0x0409 || languageId === 0);
    if (nameId === 16 && (isEnglishWin || !preferredName)) {
      preferredName = decoded;
    } else if (nameId === 1 && (isEnglishWin || !fallbackName)) {
      fallbackName = decoded;
    }
  }
  return preferredName || fallbackName;
}

function readSfntFamilyQuick(filePath) {
  let fd = null;
  try {
    fd = fs.openSync(filePath, 'r');
    const stat = fs.fstatSync(fd);
    const readSize = Math.min(stat.size, 131072);
    const buf = Buffer.allocUnsafe(readSize);
    fs.readSync(fd, buf, 0, readSize, 0);
    return readSfntFamilyFromBuffer(buf, 0);
  } catch {
    return null;
  } finally {
    if (fd !== null) {
      try {
        fs.closeSync(fd);
      } catch {
        // ignore
      }
    }
  }
}

function scanSystemFontFiles() {
  const dirs = [];
  if (process.platform === 'win32') {
    const winDir = process.env.WINDIR || 'C:\\Windows';
    dirs.push(path.join(winDir, 'Fonts'));
    if (process.env.LOCALAPPDATA) {
      dirs.push(path.join(process.env.LOCALAPPDATA, 'Microsoft', 'Windows', 'Fonts'));
    }
  } else if (process.platform === 'darwin') {
    dirs.push('/System/Library/Fonts', '/Library/Fonts', path.join(os.homedir(), 'Library', 'Fonts'));
  } else {
    dirs.push(
      '/usr/share/fonts',
      '/usr/local/share/fonts',
      path.join(os.homedir(), '.local', 'share', 'fonts'),
      path.join(os.homedir(), '.fonts')
    );
  }

  const byFamily = new Map();
  systemFontFileCache.clear();

  const walk = (dir, depth) => {
    if (depth > 3 || !dir || !fs.existsSync(dir)) return;
    let entries = [];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath, depth + 1);
        continue;
      }
      if (!entry.isFile()) continue;
      if (!/\.(ttf|otf|ttc)$/i.test(entry.name)) continue;

      const sfntFamily = readSfntFamilyQuick(fullPath);
      const cleanFallback = entry.name
        .replace(/\.(ttf|otf|ttc)$/i, '')
        .replace(/[-_]+/g, ' ')
        .replace(/\b(Regular|Bold|Italic|Light|Medium|SemiBold|ExtraBold|Thin|Black)\b/gi, '')
        .trim();
      const family = (sfntFamily || cleanFallback).trim();
      if (!family || family.startsWith('.')) continue;

      const key = family.toLowerCase();
      const isRegularCandidate = !/(bold|italic|oblique|thin|light|black|cond|narrow)/i.test(entry.name);
      const isDirectSfnt = /\.(ttf|otf)$/i.test(entry.name);
      if (isDirectSfnt && (!systemFontFileCache.has(key) || isRegularCandidate)) {
        systemFontFileCache.set(key, fullPath);
      }
      if (!byFamily.has(key)) {
        byFamily.set(key, {
          family,
          path: fullPath,
          category: classifySystemFontCategory(family),
        });
      }
    }
  };

  for (const d of dirs) {
    walk(d, 0);
  }

  return Array.from(byFamily.values()).sort((a, b) => a.family.localeCompare(b.family));
}

function readDefaultRepoFromPackage() {
  const fallback = { owner: 'sofyan1196', repo: 'Naysoft-Illustrator' };
  try {
    const pkgPath = path.join(__dirname, '..', 'package.json');
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    const pub = Array.isArray(pkg?.build?.publish) ? pkg.build.publish[0] : pkg?.build?.publish;
    if (pub?.owner && pub?.repo) {
      return { owner: String(pub.owner), repo: String(pub.repo) };
    }
    const repoUrl = String(pkg?.repository?.url || pkg?.repository || '');
    const m = repoUrl.match(/github\.com[:/]([^/]+)\/([^/.]+)/i);
    if (m) {
      return { owner: m[1], repo: m[2] };
    }
  } catch {
    // ignore
  }
  return fallback;
}

function getUpdaterConfigPath() {
  return path.join(app.getPath('userData'), 'updater-config.json');
}

function loadUpdaterRepo() {
  const def = readDefaultRepoFromPackage();
  try {
    const raw = fs.readFileSync(getUpdaterConfigPath(), 'utf8');
    const parsed = JSON.parse(raw);
    const owner = String(parsed?.owner || '').trim();
    const repo = String(parsed?.repo || '').trim();
    if (/^[A-Za-z0-9_.-]+$/.test(owner) && /^[A-Za-z0-9_.-]+$/.test(repo)) {
      return { owner, repo };
    }
  } catch {
    // use default
  }
  return def;
}

function saveUpdaterRepo(owner, repo) {
  const cleanOwner = String(owner || '').trim();
  const cleanRepo = String(repo || '').trim();
  if (!/^[A-Za-z0-9_.-]+$/.test(cleanOwner) || !/^[A-Za-z0-9_.-]+$/.test(cleanRepo)) {
    throw new Error('Nama owner/repository GitHub tidak valid.');
  }
  fs.mkdirSync(app.getPath('userData'), { recursive: true });
  fs.writeFileSync(
    getUpdaterConfigPath(),
    JSON.stringify({ owner: cleanOwner, repo: cleanRepo }, null, 2),
    'utf8'
  );
  return { owner: cleanOwner, repo: cleanRepo };
}

function compareSemver(a, b) {
  const norm = (v) =>
    String(v || '0.0.0')
      .replace(/^v/i, '')
      .split('-')[0]
      .split('.')
      .map((n) => parseInt(n, 10) || 0);
  const pa = norm(a);
  const pb = norm(b);
  for (let i = 0; i < 3; i++) {
    const da = pa[i] || 0;
    const db = pb[i] || 0;
    if (da > db) return 1;
    if (da < db) return -1;
  }
  return 0;
}

function normalizeReleaseNotes(notes) {
  if (!notes) return '';
  if (typeof notes === 'string') {
    return notes.replace(/<[^>]+>/g, '').trim();
  }
  if (Array.isArray(notes)) {
    return notes
      .map((entry) => (typeof entry === 'string' ? entry : entry?.note || ''))
      .join('\n')
      .replace(/<[^>]+>/g, '')
      .trim();
  }
  return '';
}

function canUseNativeAutoUpdater() {
  if (!app.isPackaged) return false;
  if (process.env.PORTABLE_EXECUTABLE_FILE) return false;
  const appUpdateYml = path.join(process.resourcesPath, 'app-update.yml');
  return fs.existsSync(appUpdateYml);
}

let lastUpdaterState = {
  status: 'idle',
  currentVersion: app.getVersion(),
  canAutoUpdate: false,
};

function emitUpdaterState(nextState) {
  lastUpdaterState = {
    ...lastUpdaterState,
    ...nextState,
    currentVersion: app.getVersion(),
    canAutoUpdate: canUseNativeAutoUpdater(),
    checkedAt: Date.now(),
  };
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('updater:status', lastUpdaterState);
  }
  return lastUpdaterState;
}

function initAutoUpdater() {
  if (autoUpdaterInstance) return autoUpdaterInstance;
  try {
    const { autoUpdater } = require('electron-updater');
    autoUpdater.autoDownload = false;
    autoUpdater.autoInstallOnAppQuit = true;
    autoUpdater.allowPrerelease = false;

    const repoCfg = loadUpdaterRepo();
    try {
      autoUpdater.setFeedURL({
        provider: 'github',
        owner: repoCfg.owner,
        repo: repoCfg.repo,
        releaseType: 'release',
        vPrefixedTagName: true,
      });
    } catch {
      // keep baked app-update.yml feed if needed
    }

    autoUpdater.on('checking-for-update', () => {
      emitUpdaterState({ status: 'checking', error: undefined });
    });

    autoUpdater.on('update-available', (info) => {
      const cfg = loadUpdaterRepo();
      const ver = String(info?.version || '').replace(/^v/i, '');
      emitUpdaterState({
        status: 'available',
        latestVersion: ver,
        releaseNotes: normalizeReleaseNotes(info?.releaseNotes),
        releaseDate: info?.releaseDate,
        releaseUrl: `https://github.com/${cfg.owner}/${cfg.repo}/releases/tag/v${ver}`,
        progressPercent: 0,
        error: undefined,
      });
    });

    autoUpdater.on('update-not-available', (info) => {
      emitUpdaterState({
        status: 'not-available',
        latestVersion: String(info?.version || app.getVersion()).replace(/^v/i, ''),
        error: undefined,
      });
    });

    autoUpdater.on('download-progress', (progress) => {
      emitUpdaterState({
        status: 'downloading',
        progressPercent: Math.round(Number(progress?.percent || 0) * 10) / 10,
        bytesPerSecond: Number(progress?.bytesPerSecond || 0),
        transferredBytes: Number(progress?.transferred || 0),
        totalBytes: Number(progress?.total || 0),
      });
    });

    autoUpdater.on('update-downloaded', (info) => {
      const ver = String(info?.version || lastUpdaterState.latestVersion || '').replace(/^v/i, '');
      emitUpdaterState({
        status: 'downloaded',
        latestVersion: ver,
        releaseNotes: normalizeReleaseNotes(info?.releaseNotes) || lastUpdaterState.releaseNotes,
        progressPercent: 100,
        error: undefined,
      });
    });

    autoUpdater.on('error', (err) => {
      emitUpdaterState({
        status: 'error',
        error: err instanceof Error ? err.message : String(err || 'Gagal memeriksa pembaruan.'),
      });
    });

    autoUpdaterInstance = autoUpdater;
    return autoUpdaterInstance;
  } catch {
    return null;
  }
}

function fetchGitHubJsonHttps(requestPath, userAgentVersion) {
  return new Promise((resolve, reject) => {
    const req = https.get(
      {
        hostname: 'api.github.com',
        path: requestPath,
        headers: {
          'User-Agent': `NAYSOFT-VECTA/${userAgentVersion}`,
          Accept: 'application/vnd.github+json',
        },
        timeout: 12000,
      },
      (res) => {
        let body = '';
        res.on('data', (chunk) => {
          body += chunk;
        });
        res.on('end', () => {
          if (res.statusCode === 404) {
            resolve(null);
            return;
          }
          if (!res.statusCode || res.statusCode >= 400) {
            reject(new Error(`GitHub API merespons status ${res.statusCode}.`));
            return;
          }
          try {
            resolve(JSON.parse(body));
          } catch {
            reject(new Error('Respons GitHub Release tidak valid.'));
          }
        });
      }
    );
    req.on('error', reject);
    req.on('timeout', () => {
      req.destroy(new Error('Koneksi ke GitHub Releases timeout.'));
    });
  });
}

async function fetchGitHubLatestReleaseHttps(owner, repo) {
  const ver = app.getVersion();
  const base = `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
  const latest = await fetchGitHubJsonHttps(`${base}/releases/latest`, ver);
  if (latest) return latest;

  // Fallback: check recent non-draft releases if /releases/latest returned 404
  const list = await fetchGitHubJsonHttps(`${base}/releases?per_page=5`, ver).catch(() => null);
  if (Array.isArray(list)) {
    const nonDraft = list.find((item) => item && !item.draft && item.tag_name);
    if (nonDraft) return nonDraft;
  }
  return null;
}

async function performUpdateCheck() {
  const repoCfg = loadUpdaterRepo();
  const updater = initAutoUpdater();
  if (canUseNativeAutoUpdater() && updater) {
    emitUpdaterState({ status: 'checking', error: undefined, infoMessage: undefined });
    try {
      updater.setFeedURL({
        provider: 'github',
        owner: repoCfg.owner,
        repo: repoCfg.repo,
        releaseType: 'release',
        vPrefixedTagName: true,
      });
    } catch {
      // ignore
    }
    try {
      await updater.checkForUpdates();
      if (lastUpdaterState.status !== 'error') {
        return lastUpdaterState;
      }
    } catch {
      // Fall back to GitHub Releases API below
    }
  }

  // Fallback for Portable .exe, unpacked mode, or releases without latest.yml
  emitUpdaterState({ status: 'checking', error: undefined, infoMessage: undefined });
  try {
    const rel = await fetchGitHubLatestReleaseHttps(repoCfg.owner, repoCfg.repo);
    const current = app.getVersion();
    const baseReleasesUrl = `https://github.com/${repoCfg.owner}/${repoCfg.repo}/releases`;
    if (!rel) {
      return emitUpdaterState({
        status: 'not-available',
        latestVersion: current,
        releaseUrl: baseReleasesUrl,
        infoMessage: `Belum ada paket rilis (.exe) yang dipublikasikan pada ${repoCfg.owner}/${repoCfg.repo}. Push tag v${current} atau jalankan GitHub Actions untuk menerbitkan pembaruan.`,
        error: undefined,
      });
    }
    const latestTag = String(rel?.tag_name || '').replace(/^v/i, '');
    const assets = Array.isArray(rel?.assets) ? rel.assets : [];
    const exeAsset =
      assets.find((a) => /setup.*\.exe$/i.test(String(a?.name || ''))) ||
      assets.find((a) => /\.exe$/i.test(String(a?.name || '')));
    if (latestTag && compareSemver(latestTag, current) > 0) {
      return emitUpdaterState({
        status: 'available',
        latestVersion: latestTag,
        releaseNotes: String(rel?.body || '').trim(),
        releaseDate: rel?.published_at,
        releaseUrl: rel?.html_url || `${baseReleasesUrl}/latest`,
        downloadUrl: exeAsset?.browser_download_url || rel?.html_url,
        error: undefined,
      });
    }
    const isLocalAhead = Boolean(latestTag && compareSemver(latestTag, current) < 0);
    return emitUpdaterState({
      status: 'not-available',
      latestVersion: isLocalAhead ? current : latestTag || current,
      infoMessage: isLocalAhead
        ? `Rilis publik GitHub saat ini v${latestTag}; versi aplikasi lokal Anda (v${current}) sudah lebih baru.`
        : undefined,
      releaseUrl: rel?.html_url || baseReleasesUrl,
      error: undefined,
    });
  } catch (err) {
    return emitUpdaterState({
      status: 'error',
      error: err instanceof Error ? err.message : String(err || 'Gagal menghubungi GitHub Releases.'),
    });
  }
}

function startStaticDistServer() {
  return new Promise((resolve, reject) => {
    const distDir = path.resolve(__dirname, '..', 'dist');
    const handleCititexApiRequest = createCititexApiHandler();
    const handleFontApiRequest = createFontApiHandler();
    const srv = http.createServer(async (req, res) => {
      try {
        const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
        const pathname = decodeURIComponent(reqUrl.pathname);

        if (pathname === '/api/health') {
          const ver = app.getVersion();
          const verParts = String(ver || '0.0.0').replace(/^v/i, '').split('-')[0].split('.').map((n) => parseInt(n, 10) || 0);
          const build = String((verParts[0] || 0) * 1000 + (verParts[1] || 0) * 100 + (verParts[2] || 0));
          res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              ok: true,
              desktop: true,
              service: 'NAYSOFT VECTA Desktop',
              version: ver,
              build,
              aiConfigured: Boolean((process.env.GEMINI_API_KEY || '').trim()),
              timestamp: Date.now(),
            })
          );
          return;
        }

        if (pathname === '/api/version') {
          const ver = app.getVersion();
          const verParts = String(ver || '0.0.0').replace(/^v/i, '').split('-')[0].split('.').map((n) => parseInt(n, 10) || 0);
          const build = String((verParts[0] || 0) * 1000 + (verParts[1] || 0) * 100 + (verParts[2] || 0));
          res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              name: app.getName(),
              version: ver,
              build,
              releaseTag: `v${ver}`,
              desktop: true,
              timestamp: Date.now(),
            })
          );
          return;
        }

        if (pathname.startsWith('/api/cititex/')) {
          const handled = await handleCititexApiRequest(req, res, reqUrl);
          if (handled) return;
        }

        if (pathname === '/api/fonts/ttf') {
          const handled = await handleFontApiRequest(req, res, reqUrl);
          if (handled) return;
        }

        if (pathname.startsWith('/api/')) {
          res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: `Endpoint ${pathname} tidak tersedia pada mode desktop.` }));
          return;
        }

        const relPath = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
      let filePath = path.resolve(distDir, relPath);
      if (!filePath.startsWith(distDir + path.sep) && filePath !== path.join(distDir, 'index.html')) {
        filePath = path.join(distDir, 'index.html');
      }
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        filePath = path.join(distDir, 'index.html');
      }

      const ext = path.extname(filePath).toLowerCase();
      const mime = MIME_TYPES[ext] || 'application/octet-stream';
      const cacheControl = ext === '.html' ? 'no-store' : 'public, max-age=31536000, immutable';

      fs.readFile(filePath, (err, content) => {
        if (err) {
          res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
          res.end('Gagal memuat aset aplikasi desktop.');
          return;
        }
        res.writeHead(200, {
          'Content-Type': mime,
          'Cache-Control': cacheControl,
        });
        res.end(content);
      });
      } catch (err) {
        if (!res.headersSent) {
          res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: err instanceof Error ? err.message : 'Internal desktop server error' }));
        } else {
          res.end();
        }
      }
    });

    srv.on('error', () => {
      // Fallback to OS ephemeral port if 41730 is occupied
      srv.listen(0, '127.0.0.1', () => {
        const addr = srv.address();
        staticServer = srv;
        resolve(`http://127.0.0.1:${addr.port}`);
      });
    });

    srv.listen(41730, '127.0.0.1', () => {
      const addr = srv.address();
      if (!addr || typeof addr === 'string') {
        reject(new Error('Gagal memulai server internal desktop.'));
        return;
      }
      staticServer = srv;
      resolve(`http://127.0.0.1:${addr.port}`);
    });
  });
}

async function createWindow() {
  if (!serverUrl) {
    const devOverride = process.env.VITE_DEV_SERVER_URL;
    serverUrl = devOverride || (await startStaticDistServer());
  }

  Menu.setApplicationMenu(null);

  const isMac = process.platform === 'darwin';

  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 680,
    title: `NAYSOFT VECTA v${app.getVersion()}`,
    backgroundColor: '#1E1E1E',
    frame: isMac ? true : false,
    ...(isMac
      ? {
          titleBarStyle: 'hiddenInset',
          trafficLightPosition: { x: 10, y: 10 },
        }
      : {}),
    icon: path.join(__dirname, 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  const emitWindowState = () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    mainWindow.webContents.send('desktop:window-state', {
      isMaximized: mainWindow.isMaximized() || mainWindow.isFullScreen(),
      isFullScreen: mainWindow.isFullScreen(),
    });
  };

  mainWindow.on('maximize', emitWindowState);
  mainWindow.on('unmaximize', emitWindowState);
  mainWindow.on('enter-full-screen', emitWindowState);
  mainWindow.on('leave-full-screen', emitWindowState);

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    try {
      const parsed = new URL(url);
      if (
        parsed.hostname === 'accounts.google.com' ||
        parsed.hostname.endsWith('.firebaseapp.com')
      ) {
        return { action: 'allow' };
      }
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        shell.openExternal(url);
      }
    } catch {
      // ignore invalid URL
    }
    return { action: 'deny' };
  });

  await mainWindow.loadURL(serverUrl);
  emitWindowState();

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  // Gentle background check 4s after launch
  setTimeout(() => {
    performUpdateCheck().catch(() => {});
  }, 4000);
}

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(async () => {
    try {
      session.defaultSession.setPermissionCheckHandler((_wc, permission) => {
        if (permission === 'local-fonts') return true;
        return true;
      });
      session.defaultSession.setPermissionRequestHandler((_wc, permission, callback) => {
        if (permission === 'local-fonts') {
          callback(true);
          return;
        }
        callback(true);
      });
    } catch {
      // ignore if session handlers are unavailable
    }

    ipcMain.handle('desktop:list-system-fonts', () => {
      try {
        return scanSystemFontFiles();
      } catch {
        return [];
      }
    });

    ipcMain.handle('desktop:read-system-font', (_event, family) => {
      try {
        const key = String(family || '').trim().toLowerCase();
        if (!key) return null;
        if (systemFontFileCache.size === 0) {
          scanSystemFontFiles();
        }
        const filePath = systemFontFileCache.get(key);
        if (!filePath || !fs.existsSync(filePath)) return null;
        const stat = fs.statSync(filePath);
        if (stat.size > 15 * 1024 * 1024) return null;
        const base64 = fs.readFileSync(filePath).toString('base64');
        return { family: String(family).trim(), base64 };
      } catch {
        return null;
      }
    });

    ipcMain.handle('desktop:get-info', () => {
      const cfg = loadUpdaterRepo();
      return {
        isDesktop: true,
        version: app.getVersion(),
        platform: process.platform,
        arch: process.arch,
        osRelease: os.release(),
        repoOwner: cfg.owner,
        repoName: cfg.repo,
        isPackaged: app.isPackaged,
        canAutoUpdate: canUseNativeAutoUpdater(),
        updaterState: lastUpdaterState,
      };
    });

    ipcMain.handle('desktop:window-minimize', () => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.minimize();
        return { ok: true };
      }
      return { ok: false };
    });

    ipcMain.handle('desktop:window-toggle-maximize', () => {
      if (!mainWindow || mainWindow.isDestroyed()) {
        return { ok: false, isMaximized: false };
      }
      if (mainWindow.isFullScreen()) {
        mainWindow.setFullScreen(false);
      } else if (mainWindow.isMaximized()) {
        mainWindow.unmaximize();
      } else {
        mainWindow.maximize();
      }
      return {
        ok: true,
        isMaximized: mainWindow.isMaximized() || mainWindow.isFullScreen(),
      };
    });

    ipcMain.handle('desktop:window-close', () => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.close();
        return { ok: true };
      }
      return { ok: false };
    });

    ipcMain.handle('desktop:window-is-maximized', () => {
      if (!mainWindow || mainWindow.isDestroyed()) return false;
      return Boolean(mainWindow.isMaximized() || mainWindow.isFullScreen());
    });

    ipcMain.handle('updater:check', async () => {
      return await performUpdateCheck();
    });

    ipcMain.handle('updater:download', async () => {
      const updater = initAutoUpdater();
      if (canUseNativeAutoUpdater() && updater) {
        emitUpdaterState({ status: 'downloading', progressPercent: 0, error: undefined });
        try {
          await updater.downloadUpdate();
          return lastUpdaterState;
        } catch (err) {
          try {
            await updater.checkForUpdates();
            await updater.downloadUpdate();
            return lastUpdaterState;
          } catch (retryErr) {
            const targetUrl = lastUpdaterState.downloadUrl || lastUpdaterState.releaseUrl;
            if (targetUrl) {
              await shell.openExternal(targetUrl);
              return emitUpdaterState({
                status: 'available',
                error: undefined,
                infoMessage: 'Membuka tautan penginstal resmi dari GitHub Releases.',
              });
            }
            const msg = retryErr instanceof Error ? retryErr.message : err instanceof Error ? err.message : 'Gagal mengunduh pembaruan.';
            return emitUpdaterState({ status: 'error', error: msg });
          }
        }
      }
      if (lastUpdaterState.downloadUrl) {
        await shell.openExternal(lastUpdaterState.downloadUrl);
      } else if (lastUpdaterState.releaseUrl) {
        await shell.openExternal(lastUpdaterState.releaseUrl);
      }
      return lastUpdaterState;
    });

    ipcMain.handle('updater:install', () => {
      const updater = initAutoUpdater();
      if (canUseNativeAutoUpdater() && updater) {
        setImmediate(() => {
          updater.quitAndInstall(false, true);
        });
        return { ok: true };
      }
      return { ok: false };
    });

    ipcMain.handle('updater:set-repo', (_event, payload) => {
      const saved = saveUpdaterRepo(payload?.owner, payload?.repo);
      return { ok: true, ...saved };
    });

    ipcMain.handle('desktop:open-external', async (_event, targetUrl) => {
      const parsed = new URL(String(targetUrl || ''));
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        throw new Error('Hanya tautan HTTP/HTTPS yang diperbolehkan.');
      }
      await shell.openExternal(parsed.toString());
      return { ok: true };
    });

    ipcMain.handle('desktop:pick-mockup-folder', async () => {
      try {
        const res = await dialog.showOpenDialog(mainWindow || undefined, {
          title: 'Pilih Folder Mockup Kaos Lokal',
          properties: ['openDirectory'],
        });
        if (res.canceled || !res.filePaths || res.filePaths.length === 0) {
          return { canceled: true, files: [] };
        }
        const folderPath = res.filePaths[0];
        const entries = fs.readdirSync(folderPath, { withFileTypes: true });
        const files = [];
        for (const entry of entries) {
          if (!entry.isFile()) continue;
          const ext = path.extname(entry.name).toLowerCase();
          if (!['.png', '.jpg', '.jpeg', '.webp'].includes(ext)) continue;
          const fullPath = path.join(folderPath, entry.name);
          const stat = fs.statSync(fullPath);
          if (stat.size <= 0 || stat.size > 15 * 1024 * 1024) continue;
          const mime = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
          const b64 = fs.readFileSync(fullPath).toString('base64');
          files.push({
            name: entry.name,
            filePath: fullPath,
            dataUrl: `data:${mime};base64,${b64}`,
          });
          if (files.length >= 60) break;
        }
        return { canceled: false, folderPath, files };
      } catch {
        return { canceled: true, files: [] };
      }
    });

    await createWindow();

    app.on('activate', async () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        await createWindow();
      }
    });
  });

  app.on('window-all-closed', () => {
    if (staticServer) {
      staticServer.close();
      staticServer = null;
    }
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}
