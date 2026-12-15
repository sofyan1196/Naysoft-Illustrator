import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Compass,
  Layers,
  Maximize2,
  PenTool,
  Sparkles,
  X,
} from 'lucide-react';
import { ToolId } from '../vector/types';

export const TOUR_STORAGE_KEY = 'vektorai_tour_completed_v1';

export function hasCompletedTour(): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    return window.localStorage.getItem(TOUR_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function markTourCompleted(): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(TOUR_STORAGE_KEY, 'true');
  } catch {
    // ignore storage quota
  }
}

interface TourStepDef {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  tip: string;
  targetSelector?: string;
  preferredPlacement?: 'center' | 'bottom' | 'right' | 'left' | 'top';
  shortcutHint?: string;
}

const TOUR_STEPS: TourStepDef[] = [
  {
    id: 'welcome',
    title: 'Selamat Datang di VektorAI Studio',
    subtitle: 'Pengenalan Ruang Kerja Desain Vektor',
    description:
      'Tur singkat 7 langkah ini memandu Anda memahami panel alat, kanvas Bezier, manajemen layer, galeri karya contoh, hingga ekspor siap cetak (.AI, .SVG, .PDF/X, .DXF).',
    tip: 'Anda dapat menekan tombol panah kanan/kiri untuk berpindah langkah atau Esc untuk menutup tur kapan saja.',
    preferredPlacement: 'center',
  },
  {
    id: 'topbar',
    title: 'Menu Utama & Aksi Studio',
    subtitle: 'TopBar · File, Objek, Teks, Efek & Ekspor',
    description:
      'Kelola dokumen dari menu File (.AI, .SVG, .EPS, .PDF, .PSD), jalankan operasi path di menu Objek, akses AI Vector Studio, kolaborasi Live, serta ekspor produksi.',
    tip: 'Gunakan Ctrl+K kapan saja untuk membuka Pencarian Perintah cepat dan menemukan alat atau efek apa pun.',
    targetSelector: '[data-tour="topbar"]',
    preferredPlacement: 'bottom',
    shortcutHint: 'Ctrl+K · Ctrl+O · Ctrl+E',
  },
  {
    id: 'controlbar',
    title: 'Tab Dokumen & Bilah Kontrol Cepat',
    subtitle: 'ControlBar · Multi-Tab & Properti Kontekstual',
    description:
      'Buka beberapa proyek vektor sekaligus dalam tab. Baris kedua menampilkan kontrol cepat Fill, Stroke, ketebalan garis, Opacity, Smart Guides, dan Mode Outline sesuai objek yang dipilih.',
    tip: 'Aktifkan Smart Guides untuk meratakan objek secara presisi otomatis saat menggeser di kanvas.',
    targetSelector: '[data-tour="controlbar"]',
    preferredPlacement: 'bottom',
    shortcutHint: 'Ctrl+N Tab Baru',
  },
  {
    id: 'toolrail',
    title: 'Panel Alat Menggambar (ToolRail)',
    subtitle: 'Seleksi · Bezier · Bentuk · Pathfinder · Tipografi',
    description:
      'Pilih Selection (V) untuk memindah/skala objek, Direct Selection (A) untuk menarik handle kurva Bezier, Pen Tool (P) untuk menggambar kurva presisi, serta Shape Builder (Shift+M) dan Type (T).',
    tip: 'Di bagian bawah panel kiri tersedia kotak Fill/Stroke dan tombol tukar warna cepat (X).',
    targetSelector: '[data-tour="toolrail"]',
    preferredPlacement: 'right',
    shortcutHint: 'V · A · P · T · Shift+M',
  },
  {
    id: 'canvas',
    title: 'Kanvas & Artboard Kerja',
    subtitle: 'Area Desain Vektor Presisi',
    description:
      'Seret dari penggaris atas/kiri untuk membuat garis Guide. Tahan Space+Seret untuk menggeser kanvas, Ctrl+Scroll untuk zoom, dan klik-ganda grup untuk masuk ke Mode Isolasi.',
    tip: 'Anda juga bisa langsung menarik file .AI, .SVG, .EPS, atau gambar PNG/JPG dari komputer ke atas kanvas.',
    targetSelector: '[data-tour="canvas"]',
    preferredPlacement: 'center',
    shortcutHint: 'Space+Seret · Ctrl+Scroll',
  },
  {
    id: 'inspector',
    title: 'Panel Inspector Kanan',
    subtitle: 'Properti · Layer · Swatch Warna · Aset Simbol',
    description:
      'Atur koordinat X/Y, Pathfinder (Unite/Minus/Intersect), efek Appearance & Drop Shadow, susunan Layer/Sublayer, Swatch CMYK/Spot, serta perpustakaan Simbol dan Pola.',
    tip: 'Seret batas kiri panel ini untuk memperlebar atau mempersempit ruang Inspector sesuai kebutuhan.',
    targetSelector: '[data-tour="inspector"]',
    preferredPlacement: 'left',
  },
  {
    id: 'gallery_export',
    title: 'Galeri Hasil Karya & Ekspor Siap Cetak',
    subtitle: 'Mulai dari Contoh Karya atau Ekspor Proyek',
    description:
      'Jelajahi Galeri Karya berisi 6 proyek vektor siap edit (Poster, Logo, Kemasan CutContour, Maskot, Infografis, Ornamen), lalu ekspor ke .AI, .SVG, .PDF/X, .DXF, .PLT, atau .PNG.',
    tip: 'Anda bisa mengulang tur ini kapan saja melalui menu Bantuan → Mulai Tur Tutorial.',
    targetSelector: '[data-tour="export-btn"]',
    preferredPlacement: 'bottom',
    shortcutHint: 'Ctrl+E Ekspor',
  },
];

interface RectBox {
  top: number;
  left: number;
  width: number;
  height: number;
}

interface TutorialTourProps {
  isOpen: boolean;
  onClose: (completed?: boolean) => void;
  onSelectTool: (tool: ToolId) => void;
  onFocusInspectorTab: (tab: 'properties' | 'layers' | 'swatches' | 'assets') => void;
  onFitArtboard: () => void;
  onOpenGallery: () => void;
}

export const TutorialTour: React.FC<TutorialTourProps> = ({
  isOpen,
  onClose,
  onSelectTool,
  onFocusInspectorTab,
  onFitArtboard,
  onOpenGallery,
}) => {
  const [stepIdx, setStepIdx] = useState(0);
  const [targetRect, setTargetRect] = useState<RectBox | null>(null);
  const [viewport, setViewport] = useState<{ w: number; h: number }>({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window === 'undefined' ? 800 : window.innerHeight,
  });

  const step = TOUR_STEPS[stepIdx] ?? TOUR_STEPS[0];

  const measureTarget = useCallback(() => {
    setViewport({ w: window.innerWidth, h: window.innerHeight });
    if (!step.targetSelector) {
      setTargetRect(null);
      return;
    }
    const el = document.querySelector(step.targetSelector);
    if (!el) {
      setTargetRect(null);
      return;
    }
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) {
      setTargetRect(null);
      return;
    }
    const pad = 4;
    setTargetRect({
      top: Math.max(0, r.top - pad),
      left: Math.max(0, r.left - pad),
      width: Math.min(window.innerWidth - Math.max(0, r.left - pad), r.width + pad * 2),
      height: Math.min(window.innerHeight - Math.max(0, r.top - pad), r.height + pad * 2),
    });
  }, [step.targetSelector]);

  useEffect(() => {
    if (!isOpen) {
      setStepIdx(0);
      return;
    }
    measureTarget();
    const timer = setTimeout(measureTarget, 80);
    window.addEventListener('resize', measureTarget);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', measureTarget);
    };
  }, [isOpen, measureTarget]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        markTourCompleted();
        onClose(false);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (stepIdx < TOUR_STEPS.length - 1) {
          setStepIdx((i) => i + 1);
        } else {
          markTourCompleted();
          onClose(true);
        }
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setStepIdx((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, stepIdx, onClose]);

  const cardPositionStyle = useMemo<React.CSSProperties>(() => {
    const cardW = Math.min(390, viewport.w - 32);
    const cardEstH = 290;
    const margin = 16;

    if (!targetRect || step.preferredPlacement === 'center') {
      return {
        top: Math.max(margin, Math.round((viewport.h - cardEstH) / 2)),
        left: Math.max(margin, Math.round((viewport.w - cardW) / 2)),
        width: cardW,
      };
    }

    let top = margin;
    let left = margin;

    if (step.preferredPlacement === 'bottom') {
      top = targetRect.top + targetRect.height + 14;
      left = targetRect.left + targetRect.width / 2 - cardW / 2;
      if (top + cardEstH > viewport.h - margin) {
        top = Math.max(margin, targetRect.top - cardEstH - 14);
      }
    } else if (step.preferredPlacement === 'right') {
      left = targetRect.left + targetRect.width + 16;
      top = targetRect.top + 24;
      if (left + cardW > viewport.w - margin) {
        left = Math.max(margin, Math.round((viewport.w - cardW) / 2));
        top = Math.max(margin, Math.round((viewport.h - cardEstH) / 2));
      }
    } else if (step.preferredPlacement === 'left') {
      left = targetRect.left - cardW - 16;
      top = targetRect.top + 32;
      if (left < margin) {
        left = Math.max(margin, Math.round((viewport.w - cardW) / 2));
        top = Math.max(margin, Math.round((viewport.h - cardEstH) / 2));
      }
    } else {
      top = Math.max(margin, targetRect.top - cardEstH - 14);
      left = targetRect.left + targetRect.width / 2 - cardW / 2;
    }

    left = Math.min(Math.max(margin, left), Math.max(margin, viewport.w - cardW - margin));
    top = Math.min(Math.max(margin, top), Math.max(margin, viewport.h - cardEstH - margin));

    return { top, left, width: cardW };
  }, [targetRect, step.preferredPlacement, viewport]);

  if (!isOpen) return null;

  const isFirst = stepIdx === 0;
  const isLast = stepIdx === TOUR_STEPS.length - 1;

  const finishTour = (completed: boolean) => {
    markTourCompleted();
    onClose(completed);
  };

  return (
    <div
      className="fixed inset-0 z-50 pointer-events-none"
      role="dialog"
      aria-modal="true"
      aria-label={`Tur Tutorial VektorAI Studio — Langkah ${stepIdx + 1} dari ${TOUR_STEPS.length}`}
    >
      {/* Spotlight Backdrop Cutout */}
      {targetRect && step.preferredPlacement !== 'center' ? (
        <>
          <div
            className="fixed left-0 right-0 top-0 bg-black/65 pointer-events-auto transition-all duration-200"
            style={{ height: targetRect.top }}
            onClick={() => finishTour(false)}
          />
          <div
            className="fixed left-0 bg-black/65 pointer-events-auto transition-all duration-200"
            style={{
              top: targetRect.top,
              width: targetRect.left,
              height: targetRect.height,
            }}
            onClick={() => finishTour(false)}
          />
          <div
            className="fixed right-0 bg-black/65 pointer-events-auto transition-all duration-200"
            style={{
              top: targetRect.top,
              left: targetRect.left + targetRect.width,
              height: targetRect.height,
            }}
            onClick={() => finishTour(false)}
          />
          <div
            className="fixed left-0 right-0 bottom-0 bg-black/65 pointer-events-auto transition-all duration-200"
            style={{ top: targetRect.top + targetRect.height }}
            onClick={() => finishTour(false)}
          />
          <div
            className="fixed rounded-lg border-2 border-[#2F80ED] shadow-[0_0_0_4px_rgba(47,128,237,0.22)] pointer-events-none transition-all duration-200"
            style={{
              top: targetRect.top,
              left: targetRect.left,
              width: targetRect.width,
              height: targetRect.height,
            }}
          />
        </>
      ) : (
        <div
          className="fixed inset-0 bg-black/65 pointer-events-auto"
          onClick={() => finishTour(false)}
        />
      )}

      {/* Floating Tour Card */}
      <div
        className="fixed z-50 bg-[#1C1D21] border border-[#3B3F4A] rounded-xl shadow-2xl overflow-hidden pointer-events-auto transition-all duration-200"
        style={cardPositionStyle}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-[#32353D] bg-[#18191D] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Compass className="w-4 h-4 text-[#FF9A00] shrink-0" />
            <div className="text-xs text-[#9CA3AF] truncate flex items-center gap-1.5">
              <span className="font-mono-num text-[#E5E7EB] font-medium">
                Langkah {stepIdx + 1}/{TOUR_STEPS.length}
              </span>
              <span aria-hidden="true">·</span>
              <span className="truncate">{step.subtitle}</span>
            </div>
          </div>
          <button
            type="button"
            aria-label="Tutup tur tutorial"
            onClick={() => finishTour(false)}
            className="p-1 rounded-md text-[#9CA3AF] hover:text-white hover:bg-[#2A2D34] shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Progress Track */}
        <div className="h-1 bg-[#141518] w-full">
          <div
            className="h-full bg-[#2F80ED] transition-all duration-200"
            style={{ width: `${((stepIdx + 1) / TOUR_STEPS.length) * 100}%` }}
          />
        </div>

        <div className="p-4 space-y-3">
          <div>
            <h3 className="text-sm font-semibold text-white leading-snug">{step.title}</h3>
            <p className="text-xs text-[#D1D5DB] leading-relaxed mt-1.5">{step.description}</p>
          </div>

          <div className="p-2.5 rounded-lg bg-[#141518] border border-[#2A2D34] text-[11px] text-[#9CA3AF] leading-relaxed">
            <span className="text-[#FBBF24] font-medium">Tips: </span>
            {step.tip}
            {step.shortcutHint && (
              <div className="mt-1.5 pt-1.5 border-t border-[#25272C] font-mono-num text-[10px] text-[#60A5FA]">
                Pintasan: {step.shortcutHint}
              </div>
            )}
          </div>

          {/* Interactive Try-It Actions per step */}
          {step.id === 'welcome' && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  finishTour(false);
                  onOpenGallery();
                }}
                className="px-2.5 py-1.5 rounded-md bg-[#25272C] hover:bg-[#32353D] border border-[#3B3F4A] text-[11px] font-medium text-[#E5E7EB] inline-flex items-center gap-1.5"
              >
                <BookOpen className="w-3.5 h-3.5 text-[#FF9A00]" /> Lihat Galeri Karya Contoh
              </button>
            </div>
          )}

          {step.id === 'toolrail' && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => onSelectTool('pen')}
                className="px-2.5 py-1 rounded-md bg-[#25272C] hover:bg-[#32353D] border border-[#3B3F4A] text-[11px] text-[#E5E7EB] inline-flex items-center gap-1"
              >
                <PenTool className="w-3 h-3 text-[#38BDF8]" /> Coba Pen Tool (P)
              </button>
              <button
                type="button"
                onClick={() => onSelectTool('select')}
                className="px-2.5 py-1 rounded-md bg-[#25272C] hover:bg-[#32353D] border border-[#3B3F4A] text-[11px] text-[#E5E7EB]"
              >
                Kembali Selection (V)
              </button>
            </div>
          )}

          {step.id === 'canvas' && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={onFitArtboard}
                className="px-2.5 py-1 rounded-md bg-[#25272C] hover:bg-[#32353D] border border-[#3B3F4A] text-[11px] text-[#E5E7EB] inline-flex items-center gap-1"
              >
                <Maximize2 className="w-3 h-3 text-[#10B981]" /> Sesuaikan Artboard ke Layar
              </button>
            </div>
          )}

          {step.id === 'inspector' && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => onFocusInspectorTab('layers')}
                className="px-2.5 py-1 rounded-md bg-[#25272C] hover:bg-[#32353D] border border-[#3B3F4A] text-[11px] text-[#E5E7EB] inline-flex items-center gap-1"
              >
                <Layers className="w-3 h-3 text-[#60A5FA]" /> Buka Tab Layer
              </button>
              <button
                type="button"
                onClick={() => onFocusInspectorTab('swatches')}
                className="px-2.5 py-1 rounded-md bg-[#25272C] hover:bg-[#32353D] border border-[#3B3F4A] text-[11px] text-[#E5E7EB] inline-flex items-center gap-1"
              >
                <Sparkles className="w-3 h-3 text-[#F59E0B]" /> Buka Tab Swatches
              </button>
              <button
                type="button"
                onClick={() => onFocusInspectorTab('properties')}
                className="px-2.5 py-1 rounded-md bg-[#25272C] hover:bg-[#32353D] border border-[#3B3F4A] text-[11px] text-[#E5E7EB]"
              >
                Properti
              </button>
            </div>
          )}

          {step.id === 'gallery_export' && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  finishTour(true);
                  onOpenGallery();
                }}
                className="px-2.5 py-1.5 rounded-md bg-[#25272C] hover:bg-[#32353D] border border-[#3B3F4A] text-[11px] font-medium text-[#E5E7EB] inline-flex items-center gap-1.5"
              >
                <BookOpen className="w-3.5 h-3.5 text-[#FF9A00]" /> Buka Galeri Karya (6 Proyek)
              </button>
            </div>
          )}

          {/* Footer Navigation */}
          <div className="pt-2 border-t border-[#32353D] flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => finishTour(false)}
              className="text-[11px] text-[#9CA3AF] hover:text-white transition-colors"
            >
              Lewati Tur
            </button>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={isFirst}
                onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                className="px-2.5 py-1.5 rounded-md bg-[#25272C] hover:bg-[#32353D] disabled:opacity-40 text-xs text-[#E5E7EB] inline-flex items-center gap-1 transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Sebelumnya
              </button>
              {isLast ? (
                <button
                  type="button"
                  onClick={() => finishTour(true)}
                  className="px-3 py-1.5 rounded-md bg-[#10B981] hover:bg-[#059669] text-xs font-medium text-white inline-flex items-center gap-1 transition-colors"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" /> Selesai Tur
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setStepIdx((i) => Math.min(TOUR_STEPS.length - 1, i + 1))}
                  className="px-3 py-1.5 rounded-md bg-[#2F80ED] hover:bg-[#2563EB] text-xs font-medium text-white inline-flex items-center gap-1 transition-colors"
                >
                  Berikutnya <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
