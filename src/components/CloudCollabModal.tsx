import React, { useCallback, useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Cloud,
  CloudUpload,
  Copy,
  FolderClosed,
  History,
  Layers,
  LogIn,
  LogOut,
  Palette,
  RefreshCw,
  Share2,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type { CollabConnectionStatus } from '../vector/collabClient';
import type { CollabParticipant } from '../vector/collabSync';
import {
  deleteCloudProject,
  deleteCloudVersionSnapshot,
  deleteSharedCloudAsset,
  incrementSharedAssetDownloads,
  listCloudProjects,
  listCloudVersions,
  listSharedCloudAssets,
  loadCloudProjectDocument,
  publishSharedCloudAsset,
  saveProjectToCloud,
  type CloudProjectRecord,
  type CloudVersionRecord,
  type CloudVisibility,
  type SharedAssetType,
  type SharedCloudAssetRecord,
} from '../vector/cloudWorkspace';
import { migrateVectorDocument } from '../vector/documentSerializer';
import type {
  Artboard,
  ColorSwatch,
  GraphicStyleItem,
  SymbolDefinition,
  VectorDocument,
  VectorObject,
} from '../vector/types';

export type CloudCollabTab = 'cloudSync' | 'sharedAssets' | 'collab';

interface CloudCollabModalProps {
  isOpen: boolean;
  initialTab?: CloudCollabTab;
  onClose: () => void;
  user: User | null;
  authReady: boolean;
  onSignInGoogle: () => Promise<void>;
  onSignOut: () => Promise<void>;
  activeDoc: VectorDocument;
  onDocCloudLinked: (cloudProjectId: string, collabRoomId: string) => void;
  onOpenDocumentInTab: (doc: VectorDocument) => void;
  onRestoreVersionToActiveDoc: (doc: VectorDocument, label: string) => void;
  onImportSharedSymbol: (symbol: SymbolDefinition) => void;
  onImportSharedSwatches: (swatches: ColorSwatch[], label: string) => void;
  onImportSharedGraphicStyle: (style: GraphicStyleItem) => void;
  // Live Collaboration props
  collabStatus: CollabConnectionStatus;
  collabRoomId: string;
  collabParticipants: CollabParticipant[];
  onJoinCollabRoom: (roomId: string, displayName: string) => void;
  onLeaveCollabRoom: () => void;
  onNotify: (msg: string) => void;
}

export const CloudCollabModal: React.FC<CloudCollabModalProps> = ({
  isOpen,
  initialTab = 'cloudSync',
  onClose,
  user,
  authReady,
  onSignInGoogle,
  onSignOut,
  activeDoc,
  onDocCloudLinked,
  onOpenDocumentInTab,
  onRestoreVersionToActiveDoc,
  onImportSharedSymbol,
  onImportSharedSwatches,
  onImportSharedGraphicStyle,
  collabStatus,
  collabRoomId,
  collabParticipants,
  onJoinCollabRoom,
  onLeaveCollabRoom,
  onNotify,
}) => {
  const [tab, setTab] = useState<CloudCollabTab>(initialTab);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Cloud Sync state
  const [visibility, setVisibility] = useState<CloudVisibility>('private');
  const [versionLabel, setVersionLabel] = useState('');
  const [cloudProjects, setCloudProjects] = useState<CloudProjectRecord[]>([]);
  const [versionsForId, setVersionsForId] = useState<string | null>(null);
  const [versionsList, setVersionsList] = useState<CloudVersionRecord[]>([]);

  // Shared Assets state
  const [sharedAssets, setSharedAssets] = useState<SharedCloudAssetRecord[]>([]);
  const [assetFilter, setAssetFilter] = useState<'all' | SharedAssetType>('all');
  const [publishType, setPublishType] = useState<SharedAssetType>('swatch_palette');
  const [publishName, setPublishName] = useState('');
  const [publishCategory, setPublishCategory] = useState('Branding');
  const [publishTags, setPublishTags] = useState('vektor, warna');
  const [publishVis, setPublishVis] = useState<'public' | 'private'>('public');
  const [selectedSymbolId, setSelectedSymbolId] = useState('');
  const [selectedStyleId, setSelectedStyleId] = useState('');

  // Live Collab state
  const [roomInput, setRoomInput] = useState(
    collabRoomId || activeDoc.collabRoomId || `studio-${activeDoc.id.slice(-6)}`
  );
  const [guestNameInput, setGuestNameInput] = useState(
    user?.displayName || user?.email?.split('@')[0] || 'Desainer Tamu'
  );

  useEffect(() => {
    if (isOpen) {
      setTab(initialTab);
      setErrorMsg(null);
      setRoomInput(
        collabRoomId || activeDoc.collabRoomId || `studio-${activeDoc.id.slice(-6)}`
      );
      if (user?.displayName) {
        setGuestNameInput(user.displayName);
      }
      const firstSym = activeDoc.symbols?.[0]?.id ?? '';
      const firstStyle = activeDoc.graphicStyles?.[0]?.id ?? '';
      setSelectedSymbolId(firstSym);
      setSelectedStyleId(firstStyle);
    }
  }, [isOpen, initialTab, collabRoomId, activeDoc.id, activeDoc.collabRoomId, activeDoc.symbols, activeDoc.graphicStyles, user?.displayName]);

  const refreshCloudProjects = useCallback(async () => {
    if (!user) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const list = await listCloudProjects(user.uid);
      setCloudProjects(list);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat daftar proyek Cloud.');
    } finally {
      setBusy(false);
    }
  }, [user]);

  const refreshSharedAssets = useCallback(async () => {
    if (!user) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const list = await listSharedCloudAssets(user.uid);
      setSharedAssets(list);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat pustaka aset Cloud.');
    } finally {
      setBusy(false);
    }
  }, [user]);

  useEffect(() => {
    if (!isOpen || !user || !authReady) return;
    if (tab === 'cloudSync') {
      void refreshCloudProjects();
    } else if (tab === 'sharedAssets') {
      void refreshSharedAssets();
    }
  }, [isOpen, tab, user, authReady, refreshCloudProjects, refreshSharedAssets]);

  if (!isOpen) return null;

  const handleSaveCloud = async () => {
    if (!user) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await saveProjectToCloud(user, activeDoc, {
        cloudProjectId: activeDoc.cloudProjectId,
        visibility,
        collabRoomId: activeDoc.collabRoomId || roomInput,
        createVersionLabel:
          versionLabel.trim() || `Backup ${new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}`,
        versionReason: 'cloud-sync',
      });
      onDocCloudLinked(res.projectId, res.collabRoomId);
      setVersionLabel('');
      await refreshCloudProjects();
      onNotify(
        res.strippedLargeImages > 0
          ? `Proyek tersinkron ke Cloud (${res.strippedLargeImages} raster besar ditandai linked agar muat < 1 MB).`
          : 'Proyek & snapshot versi berhasil disinkronkan ke Cloud!'
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan proyek ke Cloud.');
    } finally {
      setBusy(false);
    }
  };

  const handleOpenCloudProject = async (projectId: string) => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const { document } = await loadCloudProjectDocument(projectId);
      onOpenDocumentInTab(document);
      onNotify(`Proyek Cloud "${document.title}" dibuka di tab baru.`);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membuka proyek Cloud.');
    } finally {
      setBusy(false);
    }
  };

  const handleLoadVersions = async (projectId: string) => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const vers = await listCloudVersions(projectId);
      setVersionsForId(projectId);
      setVersionsList(vers);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat riwayat versi Cloud.');
    } finally {
      setBusy(false);
    }
  };

  const handleRestoreVersion = (ver: CloudVersionRecord) => {
    const raw = ver.documentPayload as Partial<VectorDocument>;
    const restored = migrateVectorDocument({
      ...raw,
      artboard: (raw.artboard as Artboard) ?? activeDoc.artboard,
      objects: Array.isArray(raw.objects) ? (raw.objects as VectorObject[]) : [],
    });
    onRestoreVersionToActiveDoc(
      { ...restored, cloudProjectId: ver.projectId, sourceFormat: 'Cloud Version' },
      ver.label
    );
    onNotify(`Versi Cloud "${ver.label}" dipulihkan.`);
    onClose();
  };

  const handleGoogleSignIn = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      await onSignInGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal masuk dengan Google.';
      if (!msg.includes('popup-closed-by-user')) {
        setErrorMsg(msg);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteProject = async (projectId: string, title: string) => {
    setBusy(true);
    setErrorMsg(null);
    try {
      await deleteCloudProject(projectId);
      if (versionsForId === projectId) {
        setVersionsForId(null);
      }
      await refreshCloudProjects();
      onNotify(`Proyek Cloud "${title}" dihapus.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menghapus proyek Cloud.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteVersion = async (projectId: string, versionId: string) => {
    setBusy(true);
    setErrorMsg(null);
    try {
      await deleteCloudVersionSnapshot(projectId, versionId);
      await handleLoadVersions(projectId);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menghapus snapshot versi.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteAsset = async (assetId: string, name: string) => {
    setBusy(true);
    setErrorMsg(null);
    try {
      await deleteSharedCloudAsset(assetId);
      await refreshSharedAssets();
      onNotify(`Aset "${name}" dihapus dari Pustaka Cloud.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menghapus aset Cloud.');
    } finally {
      setBusy(false);
    }
  };

  const handlePublishAsset = async () => {
    if (!user) return;
    const trimmedName = publishName.trim();
    if (!trimmedName) {
      setErrorMsg('Isi nama aset terlebih dahulu.');
      return;
    }

    let payload:
      | { symbol: SymbolDefinition }
      | { swatches: ColorSwatch[] }
      | { graphicStyle: GraphicStyleItem };

    if (publishType === 'symbol') {
      const sym = (activeDoc.symbols ?? []).find((s) => s.id === selectedSymbolId);
      if (!sym) {
        setErrorMsg('Pilih simbol yang tersedia dari dokumen aktif.');
        return;
      }
      payload = { symbol: sym };
    } else if (publishType === 'graphic_style') {
      const st = (activeDoc.graphicStyles ?? []).find((g) => g.id === selectedStyleId);
      if (!st) {
        setErrorMsg('Pilih Graphic Style yang tersedia dari dokumen aktif.');
        return;
      }
      payload = { graphicStyle: st };
    } else {
      const sw = activeDoc.swatches ?? [];
      if (sw.length === 0) {
        setErrorMsg('Dokumen tidak memiliki swatches warna untuk dibagikan.');
        return;
      }
      payload = { swatches: sw.slice(0, 24) };
    }

    setBusy(true);
    setErrorMsg(null);
    try {
      await publishSharedCloudAsset(user, {
        assetType: publishType,
        name: trimmedName,
        category: publishCategory,
        visibility: publishVis,
        tags: publishTags.split(','),
        payload,
      });
      setPublishName('');
      await refreshSharedAssets();
      onNotify(`Aset "${trimmedName}" berhasil diterbitkan ke Pustaka Cloud.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menerbitkan aset ke Cloud.');
    } finally {
      setBusy(false);
    }
  };

  const handleImportAsset = async (asset: SharedCloudAssetRecord) => {
    try {
      if (asset.assetType === 'symbol' && asset.payload.symbol) {
        onImportSharedSymbol(asset.payload.symbol as SymbolDefinition);
        onNotify(`Simbol "${asset.name}" ditambahkan ke dokumen.`);
      } else if (asset.assetType === 'swatch_palette' && Array.isArray(asset.payload.swatches)) {
        onImportSharedSwatches(asset.payload.swatches as ColorSwatch[], asset.name);
        onNotify(`Palet "${asset.name}" diimpor ke Swatches dokumen.`);
      } else if (asset.assetType === 'graphic_style' && asset.payload.graphicStyle) {
        onImportSharedGraphicStyle(asset.payload.graphicStyle as GraphicStyleItem);
        onNotify(`Graphic Style "${asset.name}" ditambahkan ke dokumen.`);
      }
      await incrementSharedAssetDownloads(asset);
      setSharedAssets((prev) =>
        prev.map((a) => (a.id === asset.id ? { ...a, downloads: a.downloads + 1 } : a))
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengimpor aset Cloud.');
    }
  };

  const copyInviteLink = async () => {
    const cleanRoom = roomInput.trim() || 'studio-team';
    const url = `${window.location.origin}${window.location.pathname}?collab=${encodeURIComponent(cleanRoom)}`;
    try {
      await navigator.clipboard.writeText(url);
      onNotify(`Tautan ruang "${cleanRoom}" disalin ke clipboard!`);
    } catch {
      onNotify(`Bagikan kode ruang: ${cleanRoom}`);
    }
  };

  const filteredAssets =
    assetFilter === 'all'
      ? sharedAssets
      : sharedAssets.filter((a) => a.assetType === assetFilter);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
      onMouseDown={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[88vh] bg-[#1C1D22] border border-[#32353D] rounded-xl shadow-2xl flex flex-col overflow-hidden text-[#F3F4F6]"
        onMouseDown={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[#32353D] flex items-center justify-between gap-3 bg-[#17181C]">
          <div className="flex items-center gap-2.5 min-w-0">
            <Cloud className="w-5 h-5 text-[#38BDF8] shrink-0" />
            <div>
              <h2 className="text-sm font-semibold text-white">
                Cloud Workspace, Aset Bersama &amp; Kolaborasi Real-Time
              </h2>
              <p className="text-[11px] text-[#9CA3AF]">
                Sinkronisasi proyek lintas perangkat, backup versi Cloud, pustaka aset tim, dan editing bersama live.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {user ? (
              <div className="flex items-center gap-2 bg-[#23252B] border border-[#32353D] rounded-lg px-2.5 py-1">
                {user.photoURL && (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'User'}
                    className="w-5 h-5 rounded-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                )}
                <span className="text-xs text-[#E5E7EB] max-w-[120px] truncate">
                  {user.displayName || user.email}
                </span>
                <button
                  type="button"
                  onClick={() => void onSignOut()}
                  title="Keluar Akun Google"
                  className="p-1 text-[#9CA3AF] hover:text-red-400"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleGoogleSignIn()}
                className="px-3 py-1.5 rounded-lg bg-[#2F80ED] hover:bg-[#2563EB] disabled:opacity-50 text-white text-xs font-medium flex items-center gap-1.5"
              >
                <LogIn className="w-3.5 h-3.5" />
                Masuk Google
              </button>
            )}
            <button
              type="button"
              aria-label="Tutup"
              onClick={onClose}
              className="p-1.5 rounded-lg text-[#9CA3AF] hover:text-white hover:bg-[#2A2D34]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="px-5 pt-2.5 border-b border-[#32353D] flex items-center gap-2 bg-[#1A1B20]">
          <button
            type="button"
            onClick={() => setTab('cloudSync')}
            className={`px-3 py-2 text-xs font-medium border-b-2 transition-colors flex items-center gap-1.5 ${
              tab === 'cloudSync'
                ? 'border-[#2F80ED] text-white'
                : 'border-transparent text-[#9CA3AF] hover:text-white'
            }`}
          >
            <FolderClosed className="w-3.5 h-3.5" />
            Sinkron Cloud &amp; Backup
          </button>
          <button
            type="button"
            onClick={() => setTab('sharedAssets')}
            className={`px-3 py-2 text-xs font-medium border-b-2 transition-colors flex items-center gap-1.5 ${
              tab === 'sharedAssets'
                ? 'border-[#2F80ED] text-white'
                : 'border-transparent text-[#9CA3AF] hover:text-white'
            }`}
          >
            <Share2 className="w-3.5 h-3.5" />
            Pustaka Aset Bersama
          </button>
          <button
            type="button"
            onClick={() => setTab('collab')}
            className={`px-3 py-2 text-xs font-medium border-b-2 transition-colors flex items-center gap-1.5 ${
              tab === 'collab'
                ? 'border-[#10B981] text-white'
                : 'border-transparent text-[#9CA3AF] hover:text-white'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            Kolaborasi Live
            {collabStatus === 'connected' && (
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
            )}
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {errorMsg && (
            <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/40 text-xs text-red-300">
              {errorMsg}
            </div>
          )}

          {/* TAB 1: CLOUD SYNC & VERSION BACKUP */}
          {tab === 'cloudSync' && (
            <>
              {!user ? (
                <div className="p-6 rounded-xl bg-[#23252B] border border-[#32353D] text-center space-y-3">
                  <Cloud className="w-8 h-8 text-[#38BDF8] mx-auto" />
                  <h3 className="text-sm font-semibold text-white">
                    Masuk Akun untuk Mengaktifkan Cloud Sync
                  </h3>
                  <p className="text-xs text-[#9CA3AF] max-w-md mx-auto">
                    Simpan proyek vektor, cadangkan riwayat versi lintas perangkat, dan sinkronkan dokumen Anda secara aman di Cloud Firestore.
                  </p>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleGoogleSignIn()}
                    className="px-4 py-2 rounded-lg bg-[#2F80ED] hover:bg-[#2563EB] disabled:opacity-50 text-white text-xs font-medium inline-flex items-center gap-2"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    Masuk dengan Google
                  </button>
                </div>
              ) : (
                <>
                  {/* Sync Current Document Box */}
                  <div className="p-4 rounded-xl bg-[#23252B] border border-[#32353D] space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-semibold text-white">
                          Dokumen Aktif: {activeDoc.title}
                        </div>
                        <div className="text-[11px] text-[#9CA3AF]">
                          {activeDoc.objects.length} objek · {activeDoc.layers.length} layer
                          {activeDoc.cloudProjectId
                            ? ` · Terhubung ke ID: ${activeDoc.cloudProjectId}`
                            : ' · Belum disinkron ke Cloud'}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleSaveCloud()}
                        className="px-3.5 py-1.5 rounded-lg bg-[#2F80ED] hover:bg-[#2563EB] disabled:opacity-50 text-white text-xs font-medium flex items-center gap-1.5"
                      >
                        <CloudUpload className="w-3.5 h-3.5" />
                        {busy ? 'Menyimpan...' : 'Sinkron & Backup'}
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                      <label className="text-[11px] text-[#9CA3AF] space-y-1">
                        <span>Visibilitas Proyek</span>
                        <select
                          value={visibility}
                          onChange={(e) => setVisibility(e.target.value as CloudVisibility)}
                          className="w-full bg-[#141518] border border-[#32353D] rounded-lg px-2.5 py-1.5 text-xs text-white"
                        >
                          <option value="private">Privat (Hanya Akun Saya)</option>
                          <option value="shared">Berbagi Tim (Dapat Diedit Kolaborator)</option>
                        </select>
                      </label>
                      <label className="text-[11px] text-[#9CA3AF] space-y-1">
                        <span>Label Snapshot Versi Cloud</span>
                        <input
                          type="text"
                          placeholder="mis. Layout Kemasan v2"
                          value={versionLabel}
                          onChange={(e) => setVersionLabel(e.target.value)}
                          className="w-full bg-[#141518] border border-[#32353D] rounded-lg px-2.5 py-1.5 text-xs text-white"
                        />
                      </label>
                    </div>
                  </div>

                  {/* Cloud Projects List */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-semibold text-[#E5E7EB]">
                        Proyek Tersimpan di Cloud ({cloudProjects.length})
                      </h3>
                      <button
                        type="button"
                        onClick={() => void refreshCloudProjects()}
                        className="text-[11px] text-[#9CA3AF] hover:text-white flex items-center gap-1"
                      >
                        <RefreshCw className="w-3 h-3" /> Muat Ulang
                      </button>
                    </div>

                    {cloudProjects.length === 0 ? (
                      <div className="p-4 rounded-lg bg-[#17181C] border border-[#2C2F36] text-xs text-[#9CA3AF]">
                        Belum ada proyek yang disinkronkan ke Cloud. Klik &ldquo;Sinkron &amp; Backup&rdquo; di atas untuk memulai.
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {cloudProjects.map((proj) => {
                          const isOwner = proj.ownerId === user.uid;
                          const isVersionsOpen = versionsForId === proj.id;
                          return (
                            <div
                              key={proj.id}
                              className="p-3 rounded-lg bg-[#23252B] border border-[#32353D] space-y-2"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2">
                                    <span className="text-xs font-semibold text-white truncate">
                                      {proj.title}
                                    </span>
                                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#141518] border border-[#32353D] text-[#9CA3AF]">
                                      {proj.visibility === 'shared' ? 'Tim' : 'Privat'}
                                    </span>
                                  </div>
                                  <div className="text-[11px] text-[#9CA3AF]">
                                    {proj.artboardSummary} · {proj.objectCount} objek · oleh {proj.ownerName} ·{' '}
                                    {new Date(proj.updatedAtMs).toLocaleString('id-ID')}
                                  </div>
                                </div>

                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => void handleOpenCloudProject(proj.id)}
                                    className="px-2.5 py-1 rounded bg-[#2F80ED] hover:bg-[#2563EB] text-white text-[11px] font-medium"
                                  >
                                    Buka
                                  </button>
                                  {proj.collabRoomId && (
                                    <button
                                      type="button"
                                      title="Gabung sesi kolaborasi live proyek ini"
                                      onClick={() => {
                                        onJoinCollabRoom(
                                          proj.collabRoomId,
                                          user.displayName || user.email?.split('@')[0] || 'Desainer'
                                        );
                                        setTab('collab');
                                        onNotify(`Bergabung ke ruang live "${proj.collabRoomId}"...`);
                                      }}
                                      className="px-2 py-1 rounded bg-[#10B981]/20 hover:bg-[#10B981]/30 border border-[#10B981]/40 text-[#34D399] text-[11px] flex items-center gap-1"
                                    >
                                      <Users className="w-3 h-3" /> Live
                                    </button>
                                  )}
                                  {isOwner && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        isVersionsOpen
                                          ? setVersionsForId(null)
                                          : void handleLoadVersions(proj.id)
                                      }
                                      className="px-2.5 py-1 rounded bg-[#141518] hover:bg-[#2A2D34] border border-[#32353D] text-[#E5E7EB] text-[11px] flex items-center gap-1"
                                    >
                                      <History className="w-3 h-3" /> Versi
                                    </button>
                                  )}
                                  {isOwner && (
                                    <button
                                      type="button"
                                      title="Hapus dari Cloud"
                                      onClick={() => void handleDeleteProject(proj.id, proj.title)}
                                      className="p-1.5 rounded text-[#9CA3AF] hover:text-red-400 hover:bg-[#141518]"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              </div>

                              {isVersionsOpen && (
                                <div className="pt-2 border-t border-[#32353D] space-y-1.5">
                                  <div className="text-[11px] font-medium text-[#38BDF8]">
                                    Riwayat Backup Versi ({versionsList.length})
                                  </div>
                                  {versionsList.length === 0 ? (
                                    <div className="text-[11px] text-[#9CA3AF]">
                                      Belum ada snapshot versi pada proyek ini.
                                    </div>
                                  ) : (
                                    versionsList.map((ver) => (
                                      <div
                                        key={ver.id}
                                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded bg-[#141518] border border-[#2C2F36] text-[11px]"
                                      >
                                        <div>
                                          <span className="text-white font-medium">{ver.label}</span>
                                          <span className="text-[#9CA3AF] ml-2">
                                            {ver.objectCount} objek ·{' '}
                                            {new Date(ver.createdAtMs).toLocaleString('id-ID')}
                                          </span>
                                        </div>
                                        <div className="flex items-center gap-1.5">
                                          <button
                                            type="button"
                                            onClick={() => handleRestoreVersion(ver)}
                                            className="px-2 py-0.5 rounded bg-[#10B981]/20 text-[#34D399] hover:bg-[#10B981]/30 text-[11px]"
                                          >
                                            Pulihkan
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => void handleDeleteVersion(ver.projectId, ver.id)}
                                            className="p-1 text-[#9CA3AF] hover:text-red-400"
                                          >
                                            <Trash2 className="w-3 h-3" />
                                          </button>
                                        </div>
                                      </div>
                                    ))
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </>
              )}
            </>
          )}

          {/* TAB 2: SHARED CLOUD ASSETS LIBRARY */}
          {tab === 'sharedAssets' && (
            <>
              {!user ? (
                <div className="p-6 rounded-xl bg-[#23252B] border border-[#32353D] text-center space-y-3">
                  <Share2 className="w-8 h-8 text-[#38BDF8] mx-auto" />
                  <h3 className="text-sm font-semibold text-white">
                    Masuk Akun untuk Pustaka Aset Cloud Bersama
                  </h3>
                  <p className="text-xs text-[#9CA3AF] max-w-md mx-auto">
                    Bagikan &amp; impor Simbol Vektor, Palet Warna (Swatches), dan Graphic Styles antar kreator di Cloud.
                  </p>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleGoogleSignIn()}
                    className="px-4 py-2 rounded-lg bg-[#2F80ED] hover:bg-[#2563EB] disabled:opacity-50 text-white text-xs font-medium inline-flex items-center gap-2"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    Masuk dengan Google
                  </button>
                </div>
              ) : (
                <>
                  {/* Publish Asset Form */}
                  <div className="p-4 rounded-xl bg-[#23252B] border border-[#32353D] space-y-3">
                    <div className="text-xs font-semibold text-white">
                      Terbitkan Aset dari Dokumen Aktif ke Cloud
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <label className="text-[11px] text-[#9CA3AF] space-y-1">
                        <span>Jenis Aset</span>
                        <select
                          value={publishType}
                          onChange={(e) => setPublishType(e.target.value as SharedAssetType)}
                          className="w-full bg-[#141518] border border-[#32353D] rounded-lg px-2.5 py-1.5 text-xs text-white"
                        >
                          <option value="swatch_palette">Palet Warna (Swatches)</option>
                          <option value="symbol">Simbol Vektor</option>
                          <option value="graphic_style">Graphic Style</option>
                        </select>
                      </label>
                      <label className="text-[11px] text-[#9CA3AF] space-y-1">
                        <span>Nama Aset</span>
                        <input
                          type="text"
                          placeholder="mis. Palet Nusantara"
                          value={publishName}
                          onChange={(e) => setPublishName(e.target.value)}
                          className="w-full bg-[#141518] border border-[#32353D] rounded-lg px-2.5 py-1.5 text-xs text-white"
                        />
                      </label>
                      <label className="text-[11px] text-[#9CA3AF] space-y-1">
                        <span>Kategori</span>
                        <input
                          type="text"
                          value={publishCategory}
                          onChange={(e) => setPublishCategory(e.target.value)}
                          className="w-full bg-[#141518] border border-[#32353D] rounded-lg px-2.5 py-1.5 text-xs text-white"
                        />
                      </label>
                    </div>

                    {publishType === 'symbol' && (
                      <label className="block text-[11px] text-[#9CA3AF] space-y-1">
                        <span>Pilih Simbol Dokumen</span>
                        <select
                          value={selectedSymbolId}
                          onChange={(e) => setSelectedSymbolId(e.target.value)}
                          className="w-full bg-[#141518] border border-[#32353D] rounded-lg px-2.5 py-1.5 text-xs text-white"
                        >
                          {(activeDoc.symbols ?? []).map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name} ({s.items.length} item)
                            </option>
                          ))}
                        </select>
                      </label>
                    )}

                    {publishType === 'graphic_style' && (
                      <label className="block text-[11px] text-[#9CA3AF] space-y-1">
                        <span>Pilih Graphic Style Dokumen</span>
                        <select
                          value={selectedStyleId}
                          onChange={(e) => setSelectedStyleId(e.target.value)}
                          className="w-full bg-[#141518] border border-[#32353D] rounded-lg px-2.5 py-1.5 text-xs text-white"
                        >
                          {(activeDoc.graphicStyles ?? []).map((st) => (
                            <option key={st.id} value={st.id}>
                              {st.name}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          placeholder="tag1, tag2"
                          value={publishTags}
                          onChange={(e) => setPublishTags(e.target.value)}
                          className="w-40 bg-[#141518] border border-[#32353D] rounded-lg px-2.5 py-1 text-xs text-white"
                        />
                        <select
                          value={publishVis}
                          onChange={(e) => setPublishVis(e.target.value as 'public' | 'private')}
                          className="bg-[#141518] border border-[#32353D] rounded-lg px-2 py-1 text-xs text-white"
                        >
                          <option value="public">Publik</option>
                          <option value="private">Privat</option>
                        </select>
                      </div>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handlePublishAsset()}
                        className="px-3.5 py-1.5 rounded-lg bg-[#2F80ED] hover:bg-[#2563EB] disabled:opacity-50 text-white text-xs font-medium"
                      >
                        Terbitkan ke Cloud
                      </button>
                    </div>
                  </div>

                  {/* Browse Shared Assets */}
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        {(
                          [
                            ['all', 'Semua'],
                            ['swatch_palette', 'Palet'],
                            ['symbol', 'Simbol'],
                            ['graphic_style', 'Style'],
                          ] as const
                        ).map(([id, label]) => (
                          <button
                            key={id}
                            type="button"
                            onClick={() => setAssetFilter(id)}
                            className={`px-2.5 py-1 rounded text-[11px] font-medium ${
                              assetFilter === id
                                ? 'bg-[#2F80ED] text-white'
                                : 'bg-[#23252B] text-[#9CA3AF] hover:text-white'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => void refreshSharedAssets()}
                        className="text-[11px] text-[#9CA3AF] hover:text-white flex items-center gap-1"
                      >
                        <RefreshCw className="w-3 h-3" /> Segarkan
                      </button>
                    </div>

                    {filteredAssets.length === 0 ? (
                      <div className="p-4 rounded-lg bg-[#17181C] border border-[#2C2F36] text-xs text-[#9CA3AF]">
                        Belum ada aset Cloud pada kategori ini. Terbitkan simbol, palet, atau graphic style Anda untuk mulai berbagi.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {filteredAssets.map((asset) => {
                          const Icon =
                            asset.assetType === 'swatch_palette'
                              ? Palette
                              : asset.assetType === 'symbol'
                                ? Layers
                                : Sparkles;
                          return (
                            <div
                              key={asset.id}
                              className="p-3 rounded-lg bg-[#23252B] border border-[#32353D] flex flex-col justify-between gap-2"
                            >
                              <div className="space-y-1">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-semibold text-white flex items-center gap-1.5 truncate">
                                    <Icon className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />
                                    {asset.name}
                                  </span>
                                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#141518] text-[#9CA3AF]">
                                    {asset.category}
                                  </span>
                                </div>
                                <div className="text-[11px] text-[#9CA3AF]">
                                  Oleh {asset.authorName} · {asset.downloads}× diimpor
                                </div>
                              </div>
                              <div className="flex items-center justify-between pt-1">
                                <button
                                  type="button"
                                  onClick={() => void handleImportAsset(asset)}
                                  className="px-2.5 py-1 rounded bg-[#2F80ED] hover:bg-[#2563EB] text-white text-[11px] font-medium"
                                >
                                  Impor ke Dokumen
                                </button>
                                {asset.ownerId === user.uid && (
                                  <button
                                    type="button"
                                    onClick={() => void handleDeleteAsset(asset.id, asset.name)}
                                    className="p-1 text-[#9CA3AF] hover:text-red-400"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </>
              )}
            </>
          )}

          {/* TAB 3: REAL-TIME COLLABORATION */}
          {tab === 'collab' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-[#23252B] border border-[#32353D] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-white">
                      Sesi Editing Multi-Pengguna Real-Time (WebSocket)
                    </div>
                    <div className="text-[11px] text-[#9CA3AF]">
                      Status:{' '}
                      <span
                        className={
                          collabStatus === 'connected'
                            ? 'text-emerald-400 font-medium'
                            : collabStatus === 'reconnecting' || collabStatus === 'connecting'
                              ? 'text-amber-400 font-medium'
                              : 'text-[#9CA3AF]'
                        }
                      >
                        {collabStatus === 'connected'
                          ? `Terhubung di ruang "${collabRoomId}"`
                          : collabStatus === 'connecting'
                            ? 'Menghubungkan...'
                            : collabStatus === 'reconnecting'
                              ? 'Menghubungkan ulang...'
                              : 'Belum terhubung'}
                      </span>
                    </div>
                  </div>
                  {collabStatus === 'connected' && (
                    <button
                      type="button"
                      onClick={() => {
                        onLeaveCollabRoom();
                        onNotify('Keluar dari sesi kolaborasi live.');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-red-600/80 hover:bg-red-600 text-white text-xs font-medium"
                    >
                      Keluar Sesi
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label className="text-[11px] text-[#9CA3AF] space-y-1">
                    <span>Kode Ruang Kolaborasi</span>
                    <input
                      type="text"
                      value={roomInput}
                      disabled={collabStatus === 'connected'}
                      onChange={(e) => setRoomInput(e.target.value)}
                      className="w-full bg-[#141518] border border-[#32353D] rounded-lg px-2.5 py-1.5 text-xs text-white disabled:opacity-60 font-mono-num"
                    />
                  </label>
                  <label className="text-[11px] text-[#9CA3AF] space-y-1">
                    <span>Nama Tampilan Anda</span>
                    <input
                      type="text"
                      value={guestNameInput}
                      disabled={collabStatus === 'connected'}
                      onChange={(e) => setGuestNameInput(e.target.value)}
                      className="w-full bg-[#141518] border border-[#32353D] rounded-lg px-2.5 py-1.5 text-xs text-white disabled:opacity-60"
                    />
                  </label>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {collabStatus !== 'connected' && (
                    <button
                      type="button"
                      onClick={() => {
                        onJoinCollabRoom(roomInput, guestNameInput);
                        onNotify(`Bergabung ke ruang kolaborasi "${roomInput}"...`);
                      }}
                      className="px-4 py-1.5 rounded-lg bg-[#10B981] hover:bg-[#059669] text-white text-xs font-medium flex items-center gap-1.5"
                    >
                      <Users className="w-3.5 h-3.5" />
                      Gabung / Mulai Sesi Live
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void copyInviteLink()}
                    className="px-3 py-1.5 rounded-lg bg-[#141518] hover:bg-[#2A2D34] border border-[#32353D] text-xs text-[#E5E7EB] flex items-center gap-1.5"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    Salin Tautan Undangan
                  </button>
                </div>
              </div>

              {/* Active Participants */}
              <div className="p-4 rounded-xl bg-[#17181C] border border-[#2C2F36] space-y-2.5">
                <div className="text-xs font-semibold text-[#E5E7EB]">
                  Desainer Aktif di Ruang ({collabParticipants.length})
                </div>
                {collabParticipants.length === 0 ? (
                  <div className="text-xs text-[#9CA3AF]">
                    Mulai sesi di atas lalu buka tautan undangan di tab atau perangkat lain untuk melihat kursor dan suntingan vektor sinkron seketika.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {collabParticipants.map((p) => (
                      <div
                        key={p.clientId}
                        className="px-3 py-2 rounded-lg bg-[#23252B] border border-[#32353D] flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: p.color }}
                          />
                          <span className="text-xs text-white truncate">{p.displayName}</span>
                        </div>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#141518] text-[#9CA3AF] font-mono-num">
                          {p.tool}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
