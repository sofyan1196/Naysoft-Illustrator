export type UpdaterStatus =
  | 'idle'
  | 'checking'
  | 'available'
  | 'not-available'
  | 'downloading'
  | 'downloaded'
  | 'error';

export interface UpdaterState {
  status: UpdaterStatus;
  currentVersion: string;
  latestVersion?: string;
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

export interface DesktopBridge {
  getInfo: () => Promise<DesktopInfo>;
  checkForUpdates: () => Promise<UpdaterState>;
  downloadUpdate: () => Promise<UpdaterState>;
  quitAndInstall: () => Promise<{ ok: boolean }>;
  setRepo: (owner: string, repo: string) => Promise<{ ok: boolean; owner: string; repo: string }>;
  openExternal: (url: string) => Promise<{ ok: boolean }>;
  onUpdaterStatus: (callback: (state: UpdaterState) => void) => () => void;
}

declare global {
  interface Window {
    vektorDesktop?: DesktopBridge;
  }
}

export const APP_VERSION: string =
  typeof import.meta !== 'undefined' && import.meta.env?.VITE_APP_VERSION
    ? String(import.meta.env.VITE_APP_VERSION)
    : '1.0.0';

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
      return {
        status: 'error',
        currentVersion,
        releaseUrl: `https://github.com/${valid.owner}/${valid.repo}/releases`,
        error: `Belum ada GitHub Release pada ${valid.owner}/${valid.repo}. Push tag v1.0.x untuk membuat rilis pertama.`,
        checkedAt: Date.now(),
      };
    }
    if (!res.ok) {
      return {
        status: 'error',
        currentVersion,
        releaseUrl: `https://github.com/${valid.owner}/${valid.repo}/releases`,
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
    const releaseUrl =
      data.html_url || `https://github.com/${valid.owner}/${valid.repo}/releases/latest`;

    if (latestVersion && compareSemver(latestVersion, currentVersion) > 0) {
      return {
        status: 'available',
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

    return {
      status: 'not-available',
      currentVersion,
      latestVersion: latestVersion || currentVersion,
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
      releaseUrl: `https://github.com/${valid.owner}/${valid.repo}/releases`,
      error: err instanceof Error ? err.message : 'Gagal menghubungi GitHub Releases.',
      checkedAt: Date.now(),
    };
  }
}
