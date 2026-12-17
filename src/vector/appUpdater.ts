export type UpdaterStatus =
  | 'idle'
  | 'checking'
  | 'available'
  | 'not-available'
  | 'downloading'
  | 'downloaded'
  | 'error';

export type UpdaterSource = 'github-release' | 'github-tag' | 'web-server' | 'electron';

export interface UpdaterState {
  status: UpdaterStatus;
  currentVersion: string;
  latestVersion?: string;
  source?: UpdaterSource;
  infoMessage?: string;
  releaseNotes?: string;
  releaseDate?: string;
  releaseUrl?: string;
  downloadUrl?: string;
  progressPercent?: number;
  bytesPerSecond?: number;
  transferredBytes?: number;
  totalBytes?: number;
  canAutoUpdate?: boolean;
  checkedAt?: number;
  error?: string;
}

export interface DesktopInfo {
  isDesktop: boolean;
  version: string;
  platform: string;
  arch: string;
  osRelease: string;
  repoOwner: string;
  repoName: string;
  isPackaged: boolean;
  canAutoUpdate: boolean;
  updaterState?: UpdaterState;
}

export interface DesktopSystemFontItem {
  family: string;
  path?: string;
  category?: 'Sans' | 'Serif' | 'Display' | 'Mono';
}

export interface DesktopWindowState {
  isMaximized: boolean;
  isFullScreen?: boolean;
}

export interface DesktopTitlebarLayout {
  isDesktop: boolean;
  showCaptionButtons: boolean;
  showMacTrafficInset: boolean;
  enableWindowDrag: boolean;
  maximizeTitle: string;
}

export function resolveDesktopTitlebarLayout(params: {
  isDesktop: boolean;
  platform?: string | null;
  isMaximized?: boolean;
}): DesktopTitlebarLayout {
  const isDesktop = Boolean(params.isDesktop);
  const platform = String(params.platform || '').toLowerCase();
  const isMac = platform === 'darwin';
  const isMaximized = Boolean(params.isMaximized);
  return {
    isDesktop,
    showCaptionButtons: isDesktop && !isMac,
    showMacTrafficInset: isDesktop && isMac,
    enableWindowDrag: isDesktop,
    maximizeTitle: isMaximized ? 'Restore Down' : 'Maximize',
  };
}

export interface DesktopBridge {
  getInfo: () => Promise<DesktopInfo>;
  checkForUpdates: () => Promise<UpdaterState>;
  downloadUpdate: () => Promise<UpdaterState>;
  quitAndInstall: () => Promise<{ ok: boolean }>;
  setRepo: (owner: string, repo: string) => Promise<{ ok: boolean; owner: string; repo: string }>;
  openExternal: (url: string) => Promise<{ ok: boolean }>;
  listSystemFonts?: () => Promise<DesktopSystemFontItem[]>;
  readSystemFont?: (family: string) => Promise<{ family: string; base64: string } | null>;
  pickMockupFolder?: () => Promise<{
    canceled: boolean;
    folderPath?: string;
    files: Array<{ name: string; dataUrl: string; filePath?: string }>;
  }>;
  minimizeWindow?: () => Promise<{ ok: boolean }>;
  toggleMaximizeWindow?: () => Promise<{ ok: boolean; isMaximized: boolean }>;
  closeWindow?: () => Promise<{ ok: boolean }>;
  isWindowMaximized?: () => Promise<boolean>;
  onWindowStateChange?: (callback: (state: DesktopWindowState) => void) => () => void;
  onUpdaterStatus: (callback: (state: UpdaterState) => void) => () => void;
}

declare global {
  interface Window {
    vektorDesktop?: DesktopBridge;
  }
}

export function deriveBuildNumber(version: string): string {
  const parts = String(version || '0.0.0')
    .trim()
    .replace(/^v/i, '')
    .split('-')[0]
    .split('.')
    .map((part) => parseInt(part, 10) || 0);
  return String((parts[0] ?? 0) * 1000 + (parts[1] ?? 0) * 100 + (parts[2] ?? 0));
}

export const APP_VERSION: string =
  typeof import.meta !== 'undefined' && import.meta.env?.VITE_APP_VERSION
    ? String(import.meta.env.VITE_APP_VERSION)
    : '1.6.0';

export const APP_BUILD: string =
  typeof import.meta !== 'undefined' && import.meta.env?.VITE_APP_BUILD
    ? String(import.meta.env.VITE_APP_BUILD)
    : deriveBuildNumber(APP_VERSION);

export const DEFAULT_GITHUB_REPO = {
  owner: 'sofyan1196',
  repo: 'Naysoft-Illustrator',
};

const REPO_STORAGE_KEY = 'vektorai_github_release_repo_v1';

export function compareSemver(a: string, b: string): number {
  const norm = (raw: string): number[] =>
    String(raw || '0.0.0')
      .trim()
      .replace(/^v/i, '')
      .split('-')[0]
      .split('.')
      .map((part) => parseInt(part, 10) || 0);
  const pa = norm(a);
  const pb = norm(b);
  for (let i = 0; i < 3; i++) {
    const va = pa[i] ?? 0;
    const vb = pb[i] ?? 0;
    if (va > vb) return 1;
    if (va < vb) return -1;
  }
  return 0;
}

export function parseGitHubRepoSlug(input: string): { owner: string; repo: string } | null {
  const trimmed = String(input || '').trim();
  if (!trimmed) return null;
  const urlMatch = trimmed.match(/github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git|\/|$)/i);
  if (urlMatch) {
    return { owner: urlMatch[1], repo: urlMatch[2] };
  }
  const slugMatch = trimmed.match(/^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)$/);
  if (slugMatch) {
    return { owner: slugMatch[1], repo: slugMatch[2] };
  }
  return null;
}

export interface GitHubReleaseAssetLike {
  name?: string;
  browser_download_url?: string;
  size?: number;
}

export function pickWindowsInstallerAsset(
  assets: GitHubReleaseAssetLike[]
): { name: string; url: string; size?: number } | null {
  if (!Array.isArray(assets) || assets.length === 0) return null;
  const setupExe = assets.find(
    (a) =>
      typeof a?.name === 'string' &&
      /setup.*\.exe$/i.test(a.name) &&
      typeof a.browser_download_url === 'string'
  );
  if (setupExe && setupExe.name && setupExe.browser_download_url) {
    return { name: setupExe.name, url: setupExe.browser_download_url, size: setupExe.size };
  }
  const anyExe = assets.find(
    (a) =>
      typeof a?.name === 'string' &&
      /\.exe$/i.test(a.name) &&
      !/\.blockmap$/i.test(a.name) &&
      typeof a.browser_download_url === 'string'
  );
  if (anyExe && anyExe.name && anyExe.browser_download_url) {
    return { name: anyExe.name, url: anyExe.browser_download_url, size: anyExe.size };
  }
  return null;
}

export function formatBytesMb(bytes?: number): string {
  if (!bytes || !Number.isFinite(bytes) || bytes <= 0) return '0 MB';
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function loadSavedUpdaterRepo(): { owner: string; repo: string } {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return DEFAULT_GITHUB_REPO;
    const raw = window.localStorage.getItem(REPO_STORAGE_KEY);
    if (!raw) return DEFAULT_GITHUB_REPO;
    const parsed = JSON.parse(raw) as { owner?: string; repo?: string };
    const valid = parseGitHubRepoSlug(`${parsed?.owner || ''}/${parsed?.repo || ''}`);
    return valid ?? DEFAULT_GITHUB_REPO;
  } catch {
    return DEFAULT_GITHUB_REPO;
  }
}

export function saveUpdaterRepo(owner: string, repo: string): { owner: string; repo: string } {
  const valid = parseGitHubRepoSlug(`${owner}/${repo}`) ?? DEFAULT_GITHUB_REPO;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(REPO_STORAGE_KEY, JSON.stringify(valid));
    }
  } catch {
    // ignore storage quota
  }
  return valid;
}

export async function checkServerVersionWeb(
  currentVersion: string = APP_VERSION
): Promise<UpdaterState | null> {
  if (typeof window === 'undefined' || typeof fetch !== 'function') return null;
  try {
    const res = await fetch('/api/version', { cache: 'no-store' });
    if (!res.ok) return null;
    const data = (await res.json()) as { version?: string; releaseTag?: string };
    const serverVersion = String(data?.version || '').replace(/^v/i, '').trim();
    if (serverVersion && compareSemver(serverVersion, currentVersion) > 0) {
      return {
        status: 'available',
        source: 'web-server',
        currentVersion,
        latestVersion: serverVersion,
        releaseNotes:
          `Versi web baru v${serverVersion} sudah aktif pada server (versi tab saat ini: v${currentVersion}). Klik "Muat Ulang & Perbarui" untuk memakai versi terbaru.`,
        canAutoUpdate: true,
        checkedAt: Date.now(),
      };
    }
  } catch {
    // ignore when running offline or without Express backend
  }
  return null;
}

export async function checkGitHubReleaseWeb(
  owner: string,
  repo: string,
  currentVersion: string = APP_VERSION
): Promise<UpdaterState> {
  const valid = parseGitHubRepoSlug(`${owner}/${repo}`);
  if (!valid) {
    return {
      status: 'error',
      currentVersion,
      error: 'Format repository harus owner/repo (contoh: sofyan1196/Naysoft-Illustrator).',
      checkedAt: Date.now(),
    };
  }

  const serverUpdate = await checkServerVersionWeb(currentVersion);
  if (serverUpdate) {
    return serverUpdate;
  }

  const baseReleasesUrl = `https://github.com/${valid.owner}/${valid.repo}/releases`;

  try {
    const res = await fetch(
      `https://api.github.com/repos/${encodeURIComponent(valid.owner)}/${encodeURIComponent(valid.repo)}/releases/latest`,
      {
        headers: {
          Accept: 'application/vnd.github+json',
        },
      }
    );

    if (res.status === 404) {
      // Fallback: check all releases (incl. prerelease) or git tags before reporting status
      const [allReleasesRes, tagsRes] = await Promise.all([
        fetch(
          `https://api.github.com/repos/${encodeURIComponent(valid.owner)}/${encodeURIComponent(valid.repo)}/releases?per_page=5`,
          { headers: { Accept: 'application/vnd.github+json' } }
        ).catch(() => null),
        fetch(
          `https://api.github.com/repos/${encodeURIComponent(valid.owner)}/${encodeURIComponent(valid.repo)}/tags?per_page=5`,
          { headers: { Accept: 'application/vnd.github+json' } }
        ).catch(() => null),
      ]);

      if (allReleasesRes && allReleasesRes.ok) {
        const list = (await allReleasesRes.json()) as Array<{
          tag_name?: string;
          body?: string;
          published_at?: string;
          html_url?: string;
          assets?: GitHubReleaseAssetLike[];
        }>;
        const topRelease = Array.isArray(list) ? list[0] : undefined;
        if (topRelease?.tag_name) {
          const relVer = String(topRelease.tag_name).replace(/^v/i, '').trim();
          const asset = pickWindowsInstallerAsset(topRelease.assets ?? []);
          const relUrl = topRelease.html_url || baseReleasesUrl;
          if (relVer && compareSemver(relVer, currentVersion) > 0) {
            return {
              status: 'available',
              source: 'github-release',
              currentVersion,
              latestVersion: relVer,
              releaseNotes: String(topRelease.body || '').trim(),
              releaseDate: topRelease.published_at,
              releaseUrl: relUrl,
              downloadUrl: asset?.url || relUrl,
              canAutoUpdate: false,
              checkedAt: Date.now(),
            };
          }
          const isLocalAhead = Boolean(relVer && compareSemver(relVer, currentVersion) < 0);
          return {
            status: 'not-available',
            source: 'github-release',
            currentVersion,
            latestVersion: isLocalAhead ? currentVersion : relVer || currentVersion,
            infoMessage: isLocalAhead
              ? `Rilis publik GitHub saat ini v${relVer}; versi aplikasi Anda (v${currentVersion}) sudah lebih baru.`
              : undefined,
            releaseNotes: String(topRelease.body || '').trim(),
            releaseDate: topRelease.published_at,
            releaseUrl: relUrl,
            downloadUrl: asset?.url,
            canAutoUpdate: false,
            checkedAt: Date.now(),
          };
        }
      }

      if (tagsRes && tagsRes.ok) {
        const tags = (await tagsRes.json()) as Array<{ name?: string }>;
        const semverTag = Array.isArray(tags)
          ? tags.find((t) => /^v?\d+\.\d+\.\d+/.test(String(t?.name || '')))
          : undefined;
        if (semverTag?.name) {
          const tagVer = String(semverTag.name).replace(/^v/i, '').trim();
          if (compareSemver(tagVer, currentVersion) > 0) {
            return {
              status: 'available',
              source: 'github-tag',
              currentVersion,
              latestVersion: tagVer,
              releaseUrl: `${baseReleasesUrl}/tag/${encodeURIComponent(semverTag.name)}`,
              downloadUrl: baseReleasesUrl,
              releaseNotes: `Tag rilis ${semverTag.name} terdeteksi di repository GitHub.`,
              canAutoUpdate: false,
              checkedAt: Date.now(),
            };
          }
        }
      }

      return {
        status: 'not-available',
        source: 'github-release',
        currentVersion,
        latestVersion: currentVersion,
        releaseUrl: baseReleasesUrl,
        infoMessage: `Belum ada paket rilis (.exe) yang dipublikasikan pada ${valid.owner}/${valid.repo}. Jalankan GitHub Actions atau push tag v${currentVersion} / versi berikutnya untuk menerbitkan update.`,
        canAutoUpdate: false,
        checkedAt: Date.now(),
      };
    }

    if (!res.ok) {
      return {
        status: 'error',
        currentVersion,
        releaseUrl: baseReleasesUrl,
        error: `GitHub API mengembalikan status ${res.status}.`,
        checkedAt: Date.now(),
      };
    }

    const data = (await res.json()) as {
      tag_name?: string;
      body?: string;
      published_at?: string;
      html_url?: string;
      assets?: GitHubReleaseAssetLike[];
    };

    const latestVersion = String(data.tag_name || '').replace(/^v/i, '').trim();
    const asset = pickWindowsInstallerAsset(data.assets ?? []);
    const releaseUrl = data.html_url || `${baseReleasesUrl}/latest`;

    if (latestVersion && compareSemver(latestVersion, currentVersion) > 0) {
      return {
        status: 'available',
        source: 'github-release',
        currentVersion,
        latestVersion,
        releaseNotes: String(data.body || '').trim(),
        releaseDate: data.published_at,
        releaseUrl,
        downloadUrl: asset?.url || releaseUrl,
        canAutoUpdate: false,
        checkedAt: Date.now(),
      };
    }

    const isLocalAhead = Boolean(latestVersion && compareSemver(latestVersion, currentVersion) < 0);
    return {
      status: 'not-available',
      source: 'github-release',
      currentVersion,
      latestVersion: isLocalAhead ? currentVersion : latestVersion || currentVersion,
      infoMessage: isLocalAhead
        ? `Rilis publik GitHub saat ini v${latestVersion}; versi aplikasi Anda (v${currentVersion}) sudah lebih baru.`
        : undefined,
      releaseNotes: String(data.body || '').trim(),
      releaseDate: data.published_at,
      releaseUrl,
      downloadUrl: asset?.url,
      canAutoUpdate: false,
      checkedAt: Date.now(),
    };
  } catch (err) {
    return {
      status: 'error',
      currentVersion,
      releaseUrl: baseReleasesUrl,
      error: err instanceof Error ? err.message : 'Gagal menghubungi GitHub Releases.',
      checkedAt: Date.now(),
    };
  }
}
