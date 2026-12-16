const { app, BrowserWindow, Menu, ipcMain, shell } = require('electron');
const http = require('node:http');
const https = require('node:https');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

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

function fetchGitHubLatestReleaseHttps(owner, repo) {
  return new Promise((resolve, reject) => {
    const req = https.get(
      {
        hostname: 'api.github.com',
        path: `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/releases/latest`,
        headers: {
          'User-Agent': `NAYSOFT-VECTA/${app.getVersion()}`,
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
    return emitUpdaterState({
      status: 'not-available',
      latestVersion: latestTag || current,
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
    const srv = http.createServer((req, res) => {
      const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
      const pathname = decodeURIComponent(reqUrl.pathname);

      if (pathname === '/api/health') {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(
          JSON.stringify({
            ok: true,
            desktop: true,
            service: 'NAYSOFT VECTA Desktop',
            version: app.getVersion(),
            aiConfigured: Boolean((process.env.GEMINI_API_KEY || '').trim()),
            timestamp: Date.now(),
          })
        );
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

  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 680,
    title: `NAYSOFT VECTA v${app.getVersion()}`,
    backgroundColor: '#1C1D21',
    icon: path.join(__dirname, 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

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
