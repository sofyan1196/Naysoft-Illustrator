import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  ExternalLink,
  FolderGit2,
  Loader2,
  RefreshCw,
  RotateCcw,
  X,
} from 'lucide-react';
import {
  DesktopInfo,
  UpdaterState,
  formatBytesMb,
  parseGitHubRepoSlug,
} from '../vector/appUpdater';

interface UpdateModalProps {
  isOpen: boolean;
  onClose: () => void;
  desktopInfo: DesktopInfo | null;
  updaterState: UpdaterState;
  repoOwner: string;
  repoName: string;
  onChangeRepo: (owner: string, repo: string) => Promise<void> | void;
  onCheckForUpdates: () => Promise<void> | void;
  onDownloadUpdate: () => Promise<void> | void;
  onQuitAndInstall: () => Promise<void> | void;
  onOpenExternal: (url: string) => void;
}

export const UpdateModal: React.FC<UpdateModalProps> = ({
  isOpen,
  onClose,
  desktopInfo,
  updaterState,
  repoOwner,
  repoName,
  onChangeRepo,
  onCheckForUpdates,
  onDownloadUpdate,
  onQuitAndInstall,
  onOpenExternal,
}) => {
  const [repoInput, setRepoInput] = useState(`${repoOwner}/${repoName}`);
  const [showRepoSettings, setShowRepoSettings] = useState(false);
  const [repoError, setRepoError] = useState<string | null>(null);

  useEffect(() => {
    setRepoInput(`${repoOwner}/${repoName}`);
  }, [repoOwner, repoName]);

  if (!isOpen) return null;

  const isDesktop = Boolean(desktopInfo?.isDesktop);
  const canAutoUpdate = Boolean(desktopInfo?.canAutoUpdate || updaterState.canAutoUpdate);
  const releasesPageUrl =
    updaterState.releaseUrl || `https://github.com/${repoOwner}/${repoName}/releases`;

  const handleSaveRepo = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseGitHubRepoSlug(repoInput);
    if (!parsed) {
      setRepoError('Masukkan format owner/repo yang valid (mis. sofyan1196/Naysoft-Illustrator).');
      return;
    }
    setRepoError(null);
    await onChangeRepo(parsed.owner, parsed.repo);
    setShowRepoSettings(false);
  };

  return (
    <div
      className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Pembaruan Aplikasi GitHub Release"
    >
      <div className="bg-[#1C1D21] border border-[#32353D] rounded-xl w-full max-w-lg shadow-2xl overflow-hidden text-xs text-[#D1D5DB]">
        <div className="px-5 py-4 border-b border-[#32353D] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <RefreshCw className="w-4 h-4 text-[#60A5FA]" />
            <div>
              <h2 className="text-sm font-semibold text-white">Pembaruan Aplikasi &amp; GitHub Release</h2>
              <p className="text-[11px] text-[#9CA3AF]">
                Bangun &amp; perbarui VektorAI Studio Windows (7–11) langsung dari rilis GitHub
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Tutup dialog pembaruan"
            onClick={onClose}
            className="p-1.5 rounded-md text-[#9CA3AF] hover:text-white hover:bg-[#2A2D34]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Current Version Metadata */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#2A2D34]">
            <div className="flex items-center gap-2 text-[11px] text-[#9CA3AF]">
              <span className="text-white font-semibold font-mono-num">
                v{updaterState.currentVersion}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {isDesktop
                  ? canAutoUpdate
                    ? `Desktop Windows (${desktopInfo?.arch || 'x64'}) · Auto-Update Aktif`
                    : `Desktop Windows Portable (${desktopInfo?.arch || 'x64'})`
                  : 'Mode Web Browser'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setRepoInput(`${repoOwner}/${repoName}`);
                setShowRepoSettings((v) => !v);
              }}
              className="text-[11px] text-[#93C5FD] hover:text-white flex items-center gap-1 whitespace-nowrap"
            >
              <FolderGit2 className="w-3.5 h-3.5" />
              {repoOwner}/{repoName}
            </button>
          </div>

          {/* Optional Repository Override */}
          {showRepoSettings && (
            <form
              onSubmit={handleSaveRepo}
              className="p-3 rounded-lg bg-[#141518] border border-[#32353D] space-y-2"
            >
              <label htmlFor="github-repo-input" className="block text-[11px] font-medium text-white">
                Repository Sumber GitHub Release
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="github-repo-input"
                  type="text"
                  value={repoInput}
                  onChange={(e) => setRepoInput(e.target.value)}
                  placeholder="owner/repo atau URL GitHub"
                  className="flex-1 bg-[#1C1D21] border border-[#32353D] rounded px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#2F80ED]"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded bg-[#2F80ED] hover:bg-[#2563EB] text-white font-medium whitespace-nowrap"
                >
                  Simpan &amp; Cek
                </button>
              </div>
              {repoError && <p className="text-[11px] text-[#FCA5A5]">{repoError}</p>}
            </form>
          )}

          {/* Status Surface */}
          <div className="p-4 rounded-lg bg-[#141518] border border-[#32353D] space-y-3">
            {updaterState.status === 'idle' && (
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="font-medium text-white">Siap Memeriksa Pembaruan</div>
                  <p className="text-[11px] text-[#9CA3AF] mt-0.5">
                    Klik tombol di bawah untuk mengecek versi .exe terbaru dari GitHub Releases.
                  </p>
                </div>
              </div>
            )}

            {updaterState.status === 'checking' && (
              <div className="flex items-center gap-2.5 text-white">
                <Loader2 className="w-4 h-4 text-[#60A5FA] animate-spin shrink-0" />
                <span>Memeriksa rilis terbaru pada {repoOwner}/{repoName}...</span>
              </div>
            )}

            {updaterState.status === 'not-available' && (
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="font-semibold text-white">
                    Aplikasi Sudah Versi Terbaru (v{updaterState.latestVersion || updaterState.currentVersion})
                  </div>
                  <p className="text-[11px] text-[#9CA3AF]">
                    {updaterState.infoMessage ||
                      'Tidak ada pembaruan yang lebih baru pada GitHub Releases saat ini.'}
                  </p>
                </div>
              </div>
            )}

            {updaterState.status === 'available' && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="font-semibold text-white flex items-center gap-2">
                    <Download className="w-4 h-4 text-[#FF9A00]" />
                    <span>Pembaruan Tersedia: v{updaterState.latestVersion}</span>
                  </div>
                  {updaterState.releaseDate && (
                    <span className="text-[11px] text-[#9CA3AF] tabular-nums">
                      {new Date(updaterState.releaseDate).toLocaleDateString('id-ID')}
                    </span>
                  )}
                </div>
                {updaterState.releaseNotes && (
                  <div className="p-2.5 rounded bg-[#1C1D21] border border-[#2A2D34] text-[11px] text-[#D1D5DB] max-h-36 overflow-y-auto whitespace-pre-wrap">
                    {updaterState.releaseNotes}
                  </div>
                )}
                <p className="text-[11px] text-[#9CA3AF]">
                  {updaterState.source === 'web-server'
                    ? 'Server sudah menjalankan versi terbaru. Muat ulang halaman untuk menerapkan pembaruan secara langsung (pekerjaan di kanvas tetap tersimpan).'
                    : canAutoUpdate
                      ? 'Aplikasi akan mengunduh pembaruan langsung dari GitHub Release dan memasangnya saat restart.'
                      : 'Unduh installer Windows 7–11 (.exe) terbaru dari GitHub Release untuk memperbarui aplikasi.'}
                </p>
              </div>
            )}

            {updaterState.status === 'downloading' && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-white">
                  <span className="font-medium flex items-center gap-2">
                    <Loader2 className="w-3.5 h-3.5 text-[#60A5FA] animate-spin" />
                    Mengunduh Pembaruan...
                  </span>
                  <span className="font-mono-num">
                    {Math.round(updaterState.progressPercent ?? 0)}%
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-[#25272C] overflow-hidden">
                  <div
                    className="h-full bg-[#2F80ED] transition-all duration-150"
                    style={{ width: `${Math.min(100, Math.max(0, updaterState.progressPercent ?? 0))}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] text-[#9CA3AF] font-mono-num">
                  <span>
                    {formatBytesMb(updaterState.transferredBytes)} / {formatBytesMb(updaterState.totalBytes)}
                  </span>
                  <span>{formatBytesMb(updaterState.bytesPerSecond)}/s</span>
                </div>
              </div>
            )}

            {updaterState.status === 'downloaded' && (
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="font-semibold text-white">
                    Pembaruan v{updaterState.latestVersion} Siap Dipasang
                  </div>
                  <p className="text-[11px] text-[#9CA3AF]">
                    Klik &ldquo;Mulai Ulang &amp; Instal&rdquo; untuk menutup aplikasi dan memasang versi terbaru secara otomatis.
                  </p>
                </div>
              </div>
            )}

            {updaterState.status === 'error' && (
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-[#F59E0B] shrink-0 mt-0.5" />
                <div className="space-y-1 min-w-0">
                  <div className="font-semibold text-white">Pemeriksaan Pembaruan Gagal</div>
                  <p className="text-[11px] text-[#FCA5A5] break-words">
                    {updaterState.error || 'Terjadi kesalahan saat menghubungi GitHub Releases.'}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Info Note */}
          <p className="text-[11px] text-[#9CA3AF]">
            Kompatibel dengan Windows 7 SP1, Windows 8/8.1, Windows 10, &amp; Windows 11 (x64 &amp; x86). Build otomatis dijalankan lewat GitHub Actions saat tag rilis <span className="font-mono-num text-[#E5E7EB]">v*</span> dipush.
          </p>

          {/* Footer Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={() => onOpenExternal(releasesPageUrl)}
              className="px-3 py-1.5 rounded-md bg-[#25272C] hover:bg-[#32353D] border border-[#32353D] text-[#E5E7EB] flex items-center gap-1.5 whitespace-nowrap"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Halaman Release
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={updaterState.status === 'checking' || updaterState.status === 'downloading'}
                onClick={() => void onCheckForUpdates()}
                className="px-3 py-1.5 rounded-md bg-[#25272C] hover:bg-[#32353D] disabled:opacity-50 border border-[#32353D] text-white flex items-center gap-1.5 whitespace-nowrap"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${updaterState.status === 'checking' ? 'animate-spin' : ''}`} />
                Cek Pembaruan
              </button>

              {updaterState.status === 'available' && (
                <button
                  type="button"
                  onClick={() => {
                    if (isDesktop || updaterState.source === 'web-server') {
                      void onDownloadUpdate();
                    } else {
                      onOpenExternal(updaterState.downloadUrl || releasesPageUrl);
                    }
                  }}
                  className="px-3.5 py-1.5 rounded-md bg-[#2F80ED] hover:bg-[#2563EB] text-white font-semibold flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  {updaterState.source === 'web-server'
                    ? 'Muat Ulang & Perbarui'
                    : canAutoUpdate
                      ? 'Unduh & Pasang Update'
                      : 'Unduh Installer (.exe)'}
                </button>
              )}

              {updaterState.status === 'downloaded' && (
                <button
                  type="button"
                  onClick={() => void onQuitAndInstall()}
                  className="px-3.5 py-1.5 rounded-md bg-[#10B981] hover:bg-[#059669] text-white font-semibold flex items-center gap-1.5 whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Mulai Ulang &amp; Instal
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
