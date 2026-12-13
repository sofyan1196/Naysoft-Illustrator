import React, { useEffect, useState } from 'react';
import {
  Activity,
  ArchiveRestore,
  Clock,
  Cpu,
  HardDrive,
  History,
  Play,
  Plus,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import {
  BenchmarkResultRow,
  generateSyntheticBenchmarkObjects,
  runSpatialAndRenderBenchmark,
} from '../vector/spatialIndex';
import {
  HISTORY_DEPTH_OPTIONS,
  RecoverySnapshot,
  deleteRecoverySnapshot,
  listRecoverySnapshots,
} from '../vector/workspaceStorage';
import { isWebWorkerSupported } from '../vector/workerClient';
import { VectorObject } from '../vector/types';

export type RecoveryModalTab = 'recovery' | 'history' | 'benchmark';

interface RecoveryPerformanceModalProps {
  isOpen: boolean;
  initialTab?: RecoveryModalTab;
  onClose: () => void;
  historyDepth: number;
  onChangeHistoryDepth: (depth: number) => void;
  currentObjectCount: number;
  visibleInViewportCount: number;
  crashRecoveryAvailable: boolean;
  onRestoreCrashSession: () => void;
  onDismissCrashSession: () => void;
  onCreateManualSnapshot: (label?: string) => Promise<void>;
  onRestoreSnapshot: (snap: RecoverySnapshot) => void;
  onSpawnStressObjects?: (objects: VectorObject[], label: string) => void;
}

export const RecoveryPerformanceModal: React.FC<RecoveryPerformanceModalProps> = ({
  isOpen,
  initialTab = 'recovery',
  onClose,
  historyDepth,
  onChangeHistoryDepth,
  currentObjectCount,
  visibleInViewportCount,
  crashRecoveryAvailable,
  onRestoreCrashSession,
  onDismissCrashSession,
  onCreateManualSnapshot,
  onRestoreSnapshot,
  onSpawnStressObjects,
}) => {
  const [tab, setTab] = useState<RecoveryModalTab>(initialTab);
  const [snapshots, setSnapshots] = useState<RecoverySnapshot[]>([]);
  const [loadingSnaps, setLoadingSnaps] = useState(false);
  const [customLabel, setCustomLabel] = useState('');
  const [benchmarkRows, setBenchmarkRows] = useState<BenchmarkResultRow[] | null>(null);
  const [runningBench, setRunningBench] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setTab(initialTab);
    }
  }, [isOpen, initialTab]);

  const refreshSnapshots = async () => {
    setLoadingSnaps(true);
    try {
      const list = await listRecoverySnapshots();
      setSnapshots(list);
    } finally {
      setLoadingSnaps(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      refreshSnapshots();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const culledCount = Math.max(0, currentObjectCount - visibleInViewportCount);
  const workerReady = isWebWorkerSupported();

  const handleSaveSnapshot = async () => {
    await onCreateManualSnapshot(customLabel.trim() || undefined);
    setCustomLabel('');
    await refreshSnapshots();
  };

  const handleDeleteSnapshot = async (id: string) => {
    await deleteRecoverySnapshot(id);
    await refreshSnapshots();
  };

  const handleRunBenchmark = () => {
    setRunningBench(true);
    setTimeout(() => {
      const results = runSpatialAndRenderBenchmark([100, 1000, 5000, 10000]);
      setBenchmarkRows(results);
      setRunningBench(false);
    }, 16);
  };

  const handleCreateStressDoc = (count: number) => {
    if (!onSpawnStressObjects) return;
    const objs = generateSyntheticBenchmarkObjects(count);
    onSpawnStressObjects(objs, `Uji Performa ${count.toLocaleString('id-ID')} Objek`);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Pemulihan Workspace, History & Performa"
      onClick={onClose}
    >
      <div
        className="bg-[#1C1D21] border border-[#32353D] rounded-xl w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden text-[#F3F4F6] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 border-b border-[#32353D] bg-[#23252B] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <HardDrive className="w-4 h-4 text-[#60A5FA]" />
            <h2 className="text-sm font-semibold">
              Pemulihan IndexedDB, History &amp; Performa Kanvas
            </h2>
          </div>
          <button
            type="button"
            aria-label="Tutup modal pemulihan dan performa"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#9CA3AF] hover:text-white hover:bg-[#32353D]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="px-5 pt-3 border-b border-[#32353D] flex items-center gap-2 bg-[#18191D]">
          <button
            type="button"
            onClick={() => setTab('recovery')}
            className={`px-3 py-2 text-xs font-medium border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap ${
              tab === 'recovery'
                ? 'border-[#2F80ED] text-white'
                : 'border-transparent text-[#9CA3AF] hover:text-white'
            }`}
          >
            <ArchiveRestore className="w-3.5 h-3.5" /> Pemulihan &amp; Snapshot
          </button>
          <button
            type="button"
            onClick={() => setTab('history')}
            className={`px-3 py-2 text-xs font-medium border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap ${
              tab === 'history'
                ? 'border-[#2F80ED] text-white'
                : 'border-transparent text-[#9CA3AF] hover:text-white'
            }`}
          >
            <History className="w-3.5 h-3.5" /> Kedalaman History
          </button>
          <button
            type="button"
            onClick={() => setTab('benchmark')}
            className={`px-3 py-2 text-xs font-medium border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap ${
              tab === 'benchmark'
                ? 'border-[#2F80ED] text-white'
                : 'border-transparent text-[#9CA3AF] hover:text-white'
            }`}
          >
            <Activity className="w-3.5 h-3.5" /> Benchmark 100–10.000 Objek
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {crashRecoveryAvailable && (
            <div className="p-3.5 rounded-lg bg-amber-500/10 border border-amber-500/40 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs font-semibold text-amber-200">
                    Sesi sebelumnya tidak tertutup sempurna
                  </div>
                  <div className="text-[11px] text-amber-200/80">
                    Salinan kerja terakhir tersimpan aman di IndexedDB dan siap dipulihkan.
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onDismissCrashSession}
                  className="px-2.5 py-1.5 rounded bg-[#23252B] hover:bg-[#32353D] text-xs text-[#D1D5DB]"
                >
                  Abaikan
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onRestoreCrashSession();
                    onClose();
                  }}
                  className="px-3 py-1.5 rounded bg-amber-500 hover:bg-amber-400 text-xs font-semibold text-black"
                >
                  Pulihkan Sesi Terakhir
                </button>
              </div>
            </div>
          )}

          {tab === 'recovery' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  value={customLabel}
                  onChange={(e) => setCustomLabel(e.target.value)}
                  placeholder="Nama checkpoint versi (opsional)..."
                  className="flex-1 min-w-[200px] bg-[#141518] border border-[#32353D] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#2F80ED]"
                />
                <button
                  type="button"
                  onClick={handleSaveSnapshot}
                  className="px-3.5 py-2 rounded-lg bg-[#2F80ED] hover:bg-[#2563EB] text-xs font-semibold text-white flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" /> Simpan Snapshot Versi
                </button>
              </div>

              <div className="border border-[#32353D] rounded-lg overflow-hidden">
                <div className="px-3.5 py-2 bg-[#23252B] border-b border-[#32353D] flex items-center justify-between text-[11px] text-[#9CA3AF]">
                  <span>Daftar Checkpoint Pemulihan IndexedDB (Maks 12 Versi)</span>
                  <span className="font-mono-num tabular-nums">{snapshots.length} tersimpan</span>
                </div>
                {loadingSnaps ? (
                  <div className="p-6 text-center text-xs text-[#9CA3AF]">
                    Memuat daftar snapshot IndexedDB...
                  </div>
                ) : snapshots.length === 0 ? (
                  <div className="p-6 text-center text-xs text-[#9CA3AF]">
                    Belum ada snapshot versi tersimpan. Autosave berjalan otomatis setiap beberapa
                    perubahan atau klik &ldquo;Simpan Snapshot Versi&rdquo; di atas.
                  </div>
                ) : (
                  <div className="divide-y divide-[#2A2D34]">
                    {snapshots.map((snap) => (
                      <div
                        key={snap.id}
                        className="px-3.5 py-2.5 flex items-center justify-between gap-3 hover:bg-[#23252B]/60"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-white truncate">{snap.label}</div>
                          <div className="text-[11px] text-[#9CA3AF] flex items-center gap-2 mt-0.5 font-mono-num tabular-nums">
                            <span className="inline-flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {new Date(snap.savedAt).toLocaleString('id-ID')}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{snap.docCount} dokumen</span>
                            <span aria-hidden="true">·</span>
                            <span>{snap.objectCount} objek</span>
                            <span aria-hidden="true">·</span>
                            <span>
                              {snap.reason === 'manual'
                                ? 'Manual'
                                : snap.reason === 'crash-guard'
                                ? 'Sesi'
                                : 'Autosave'}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              onRestoreSnapshot(snap);
                              onClose();
                            }}
                            className="px-2.5 py-1.5 rounded bg-[#2A2D34] hover:bg-[#2F80ED] text-xs font-medium text-white transition-colors"
                          >
                            Pulihkan
                          </button>
                          <button
                            type="button"
                            aria-label={`Hapus snapshot ${snap.label}`}
                            onClick={() => handleDeleteSnapshot(snap.id)}
                            className="p-1.5 rounded text-[#9CA3AF] hover:text-red-400 hover:bg-[#2A2D34]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'history' && (
            <div className="space-y-4">
              <div className="p-4 rounded-lg border border-[#32353D] bg-[#23252B]/60 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-xs font-semibold text-white">
                      Batas Langkah Undo / Redo per Dokumen
                    </h3>
                    <p className="text-[11px] text-[#9CA3AF] mt-0.5">
                      Atur kedalaman riwayat aksi untuk menyeimbangkan keluwesan edit dan penggunaan
                      memori pada kanvas besar.
                    </p>
                  </div>
                  <span className="text-sm font-semibold font-mono-num tabular-nums text-[#60A5FA]">
                    {historyDepth} langkah
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-2">
                  {HISTORY_DEPTH_OPTIONS.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => onChangeHistoryDepth(opt)}
                      className={`py-2 px-3 rounded-lg border text-xs font-medium font-mono-num tabular-nums transition-colors ${
                        historyDepth === opt
                          ? 'bg-[#2F80ED] border-[#2F80ED] text-white'
                          : 'bg-[#141518] border-[#32353D] text-[#D1D5DB] hover:border-[#4B5563]'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'benchmark' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-lg border border-[#32353D] bg-[#23252B]/60">
                  <div className="text-[11px] text-[#9CA3AF]">Total Objek Aktif</div>
                  <div className="text-base font-semibold font-mono-num tabular-nums mt-0.5">
                    {currentObjectCount.toLocaleString('id-ID')}
                  </div>
                </div>
                <div className="p-3 rounded-lg border border-[#32353D] bg-[#23252B]/60">
                  <div className="text-[11px] text-[#9CA3AF]">Terlihat di Layar</div>
                  <div className="text-base font-semibold font-mono-num tabular-nums mt-0.5 text-[#60A5FA]">
                    {visibleInViewportCount.toLocaleString('id-ID')}
                  </div>
                </div>
                <div className="p-3 rounded-lg border border-[#32353D] bg-[#23252B]/60">
                  <div className="text-[11px] text-[#9CA3AF]">Di-cull (Offscreen)</div>
                  <div className="text-base font-semibold font-mono-num tabular-nums mt-0.5 text-[#10B981]">
                    {culledCount.toLocaleString('id-ID')}
                  </div>
                </div>
                <div className="p-3 rounded-lg border border-[#32353D] bg-[#23252B]/60">
                  <div className="text-[11px] text-[#9CA3AF]">WebWorker Engine</div>
                  <div className="text-sm font-semibold mt-1 flex items-center gap-1.5">
                    <Cpu className="w-3.5 h-3.5 text-[#60A5FA]" />
                    {workerReady ? 'Aktif (Off-thread)' : 'Fallback Sinkron'}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={runningBench}
                  onClick={handleRunBenchmark}
                  className="px-4 py-2 rounded-lg bg-[#2F80ED] hover:bg-[#2563EB] disabled:opacity-50 text-xs font-semibold text-white flex items-center gap-1.5"
                >
                  <Play className="w-3.5 h-3.5" />
                  {runningBench ? 'Menjalankan Benchmark...' : 'Jalankan Benchmark 100 – 10.000 Objek'}
                </button>
                {onSpawnStressObjects && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleCreateStressDoc(1000)}
                      className="px-3 py-2 rounded-lg bg-[#23252B] hover:bg-[#32353D] border border-[#32353D] text-xs text-[#E5E7EB]"
                    >
                      Buka Kanvas Uji 1.000 Objek
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCreateStressDoc(5000)}
                      className="px-3 py-2 rounded-lg bg-[#23252B] hover:bg-[#32353D] border border-[#32353D] text-xs text-[#E5E7EB]"
                    >
                      Buka Kanvas Uji 5.000 Objek
                    </button>
                  </>
                )}
              </div>

              {benchmarkRows && (
                <div className="border border-[#32353D] rounded-lg overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#23252B] text-[#9CA3AF] border-b border-[#32353D]">
                      <tr>
                        <th className="px-3 py-2 font-medium">Objek</th>
                        <th className="px-3 py-2 font-medium">Build Quadtree</th>
                        <th className="px-3 py-2 font-medium">50× Query Quadtree</th>
                        <th className="px-3 py-2 font-medium">50× Scan Linear</th>
                        <th className="px-3 py-2 font-medium">Percepatan</th>
                        <th className="px-3 py-2 font-medium">Culling Offscreen</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#2A2D34] font-mono-num tabular-nums">
                      {benchmarkRows.map((r) => (
                        <tr key={r.objectCount} className="hover:bg-[#23252B]/40">
                          <td className="px-3 py-2 font-semibold text-white">
                            {r.objectCount.toLocaleString('id-ID')}
                          </td>
                          <td className="px-3 py-2">{r.buildIndexMs.toFixed(2)} ms</td>
                          <td className="px-3 py-2 text-[#60A5FA]">{r.quadtreeQueryMs.toFixed(2)} ms</td>
                          <td className="px-3 py-2 text-[#9CA3AF]">{r.linearScanMs.toFixed(2)} ms</td>
                          <td className="px-3 py-2 text-[#10B981] font-semibold">
                            {r.speedupFactor.toFixed(1)}×
                          </td>
                          <td className="px-3 py-2">
                            {r.culledCount.toLocaleString('id-ID')} /{' '}
                            {r.objectCount.toLocaleString('id-ID')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
