import React, { useEffect, useState } from 'react';
import { BrandLogo } from './BrandLogo';
import { BRAND_INFO } from '../vector/brandAssets';

interface SplashScreenProps {
  onFinish: () => void;
  readySignal?: boolean;
}

const INIT_STAGES = [
  { pct: 24, label: 'Menginisialisasi Bezier & Path Geometry Engine...' },
  { pct: 56, label: 'Memuat Color Management, CMYK & ICC Profile...' },
  { pct: 84, label: 'Menyiapkan Layer, Artboard & Recovery Storage...' },
  { pct: 100, label: 'Workspace NAYSOFT VECTA siap digunakan' },
];

export const SplashScreen: React.FC<SplashScreenProps> = ({
  onFinish,
  readySignal = true,
}) => {
  const [stageIdx, setStageIdx] = useState(0);
  const [fadingOut, setFadingOut] = useState(false);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const enterTimer = window.setTimeout(() => setVisible(true), 20);
    const t1 = window.setTimeout(() => setStageIdx(1), 240);
    const t2 = window.setTimeout(() => setStageIdx(2), 520);
    const t3 = window.setTimeout(() => setStageIdx(3), 820);
    return () => {
      window.clearTimeout(enterTimer);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, []);

  useEffect(() => {
    if (stageIdx < 3 || !readySignal) return;
    const fadeTimer = window.setTimeout(() => setFadingOut(true), 260);
    const doneTimer = window.setTimeout(() => onFinish(), 560);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, [stageIdx, readySignal, onFinish]);

  const stage = INIT_STAGES[stageIdx] ?? INIT_STAGES[0];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Memuat NAYSOFT VECTA"
      className={`fixed inset-0 z-[100] bg-[#1E1E1E] flex items-center justify-center p-6 transition-opacity duration-300 ${
        visible && !fadingOut ? 'opacity-100' : 'opacity-0'
      }`}
    >
      <div className="relative w-full max-w-lg rounded-xl bg-[#252525] border border-[#454545] shadow-2xl overflow-hidden">
        {/* Top subtle orange accent hairline */}
        <div className="h-1 w-full bg-gradient-to-r from-[#FF9A00] to-[#FF5A1F]" />

        <div className="p-8 space-y-6">
          <div className="flex items-center gap-4">
            <div
              className={`transition-transform duration-500 ${
                visible ? 'scale-100 opacity-100' : 'scale-95 opacity-0'
              }`}
            >
              <BrandLogo variant="icon" theme="dark" size={64} />
            </div>

            <div className="min-w-0">
              <div className="text-[11px] font-semibold tracking-[0.2em] text-[#FF9A00]">
                {BRAND_INFO.brandName}
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-[#F2F2F2] leading-tight">
                {BRAND_INFO.productName}
              </h1>
              <p className="text-xs text-[#A0A0A0] mt-0.5">
                Professional Vector Design · {BRAND_INFO.tagline}
              </p>
            </div>
          </div>

          {/* Real initialization progress */}
          <div className="space-y-2 pt-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#F2F2F2] truncate pr-3">{stage.label}</span>
              <span className="font-mono-num text-[#FF9A00] font-semibold shrink-0">
                {stage.pct}%
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-[#1E1E1E] border border-[#383838] overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#FF9A00] to-[#FF5A1F] transition-all duration-200"
                style={{ width: `${stage.pct}%` }}
              />
            </div>
          </div>

          <div className="pt-4 border-t border-[#454545] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#A0A0A0]">
            <div className="flex items-center gap-2 font-mono-num">
              <span>Version {BRAND_INFO.version}</span>
              <span aria-hidden="true">·</span>
              <span>Build {BRAND_INFO.build}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[#F2F2F2]">{BRAND_INFO.developerCredit}</span>
              <button
                type="button"
                onClick={onFinish}
                className="ml-2 text-[#A0A0A0] hover:text-[#F2F2F2] underline underline-offset-2"
              >
                Lewati
              </button>
            </div>
          </div>
          <div className="text-[10px] text-[#707070] text-center">
            {BRAND_INFO.copyright}
          </div>
        </div>
      </div>
    </div>
  );
};
