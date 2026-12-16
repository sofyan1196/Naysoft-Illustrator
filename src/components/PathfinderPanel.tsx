import React from 'react';
import { PathfinderOp, VectorObject } from '../vector/types';

interface PathfinderPanelProps {
  nonTextSelectedCount: number;
  selectionCount?: number;
  primary?: VectorObject | null;
  onPathfinder: (op: PathfinderOp) => void;
  onCreateCompoundShape?: (op?: PathfinderOp) => void;
  onUpdateCompoundShapeOp?: (objectId: string, op: PathfinderOp) => void;
  onExpandCompoundShape?: (objectId: string) => void;
  onOpenOuterOutline?: () => void;
}

export const PathfinderPanel: React.FC<PathfinderPanelProps> = ({
  nonTextSelectedCount,
  selectionCount,
  primary,
  onPathfinder,
  onCreateCompoundShape,
  onUpdateCompoundShapeOp,
  onExpandCompoundShape,
  onOpenOuterOutline,
}) => {
  const canOperate = nonTextSelectedCount >= 2;
  const hasAnySelection = (selectionCount ?? nonTextSelectedCount) >= 1;

  return (
    <div className="space-y-3 select-none" data-testid="floating-pathfinder-panel">
      {/* Shape Modes (Row 1 — Adobe Illustrator CC exact order) */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-[10.5px] font-medium text-[#BDBDBD]">Shape Modes:</span>
          {!canOperate && (
            <span className="text-[10px] text-[#8E8E8E]">Select 2+ shapes</span>
          )}
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          <button
            type="button"
            disabled={!canOperate}
            aria-label="Shape Mode: Unite"
            title="Unite (Combine selected shapes into one)"
            onClick={() => onPathfinder('unite')}
            className="h-9 rounded bg-[#2B2B2B] hover:bg-[#3A3A3A] border border-[#3E3E3E] disabled:opacity-40 flex flex-col items-center justify-center gap-0.5 text-[#E5E7EB] transition-colors"
          >
            <svg width="16" height="12" viewBox="0 0 18 14" fill="currentColor" aria-hidden="true">
              <path d="M1 1h9v4h7v8H8V9H1V1z" />
            </svg>
            <span className="text-[9px] leading-none text-[#CCCCCC]">Unite</span>
          </button>

          <button
            type="button"
            disabled={!canOperate}
            aria-label="Shape Mode: Minus Front"
            title="Minus Front (Subtract front shapes from back)"
            onClick={() => onPathfinder('minus')}
            className="h-9 rounded bg-[#2B2B2B] hover:bg-[#3A3A3A] border border-[#3E3E3E] disabled:opacity-40 flex flex-col items-center justify-center gap-0.5 text-[#E5E7EB] transition-colors"
          >
            <svg width="16" height="12" viewBox="0 0 18 14" fill="none" aria-hidden="true">
              <path d="M1 1h9v4H8v4H1V1z" fill="currentColor" />
              <rect x="8.5" y="5.5" width="8" height="7" stroke="currentColor" strokeDasharray="2 1.5" />
            </svg>
            <span className="text-[9px] leading-none text-[#CCCCCC]">Minus</span>
          </button>

          <button
            type="button"
            disabled={!canOperate}
            aria-label="Shape Mode: Intersect"
            title="Intersect (Keep overlapping area only)"
            onClick={() => onPathfinder('intersect')}
            className="h-9 rounded bg-[#2B2B2B] hover:bg-[#3A3A3A] border border-[#3E3E3E] disabled:opacity-40 flex flex-col items-center justify-center gap-0.5 text-[#E5E7EB] transition-colors"
          >
            <svg width="16" height="12" viewBox="0 0 18 14" fill="none" aria-hidden="true">
              <rect x="1.5" y="1.5" width="8" height="7" stroke="currentColor" opacity="0.45" />
              <rect x="8.5" y="5.5" width="8" height="7" stroke="currentColor" opacity="0.45" />
              <rect x="8" y="5" width="2" height="4" fill="currentColor" />
            </svg>
            <span className="text-[9px] leading-none text-[#CCCCCC]">Intersect</span>
          </button>

          <button
            type="button"
            disabled={!canOperate}
            aria-label="Shape Mode: Exclude"
            title="Exclude (Punch out overlapping area)"
            onClick={() => onPathfinder('exclude')}
            className="h-9 rounded bg-[#2B2B2B] hover:bg-[#3A3A3A] border border-[#3E3E3E] disabled:opacity-40 flex flex-col items-center justify-center gap-0.5 text-[#E5E7EB] transition-colors"
          >
            <svg width="16" height="12" viewBox="0 0 18 14" fill="currentColor" aria-hidden="true">
              <path fillRule="evenodd" d="M1 1h9v4h7v8H8V9H1V1zm7 4v4h2V5H8z" />
            </svg>
            <span className="text-[9px] leading-none text-[#CCCCCC]">Exclude</span>
          </button>
        </div>
      </div>

      {/* Pathfinders (Row 2 — Divide, Trim, Merge, Crop, Outline, Minus Back) */}
      <div className="pt-2 border-t border-[#363636]">
        <div className="mb-1.5 text-[10.5px] font-medium text-[#BDBDBD]">Pathfinders:</div>
        <div className="grid grid-cols-6 gap-1">
          <button
            type="button"
            disabled={!canOperate}
            aria-label="Pathfinder: Divide"
            title="Divide — Separate overlapping pieces into distinct paths"
            onClick={() => onPathfinder('divide')}
            className="h-9 rounded bg-[#2B2B2B] hover:bg-[#3A3A3A] border border-[#3E3E3E] disabled:opacity-40 flex flex-col items-center justify-center gap-0.5 text-[#E5E7EB] transition-colors"
          >
            <svg width="14" height="11" viewBox="0 0 18 14" fill="none" aria-hidden="true">
              <rect x="1.5" y="1.5" width="8" height="7" stroke="currentColor" />
              <rect x="8.5" y="5.5" width="8" height="7" stroke="currentColor" />
              <rect x="8" y="5" width="2" height="4" fill="currentColor" />
            </svg>
            <span className="text-[8px] leading-none text-[#CCCCCC]">Divide</span>
          </button>

          <button
            type="button"
            disabled={!canOperate}
            aria-label="Pathfinder: Trim"
            title="Trim — Remove hidden overlapping parts of back shapes"
            onClick={() => onPathfinder('trim')}
            className="h-9 rounded bg-[#2B2B2B] hover:bg-[#3A3A3A] border border-[#3E3E3E] disabled:opacity-40 flex flex-col items-center justify-center gap-0.5 text-[#E5E7EB] transition-colors"
          >
            <svg width="14" height="11" viewBox="0 0 18 14" fill="none" aria-hidden="true">
              <path d="M1 1h9v4H8v4H1V1z" fill="currentColor" opacity="0.7" />
              <rect x="8" y="5" width="9" height="8" fill="currentColor" />
            </svg>
            <span className="text-[8px] leading-none text-[#CCCCCC]">Trim</span>
          </button>

          <button
            type="button"
            disabled={!canOperate}
            aria-label="Pathfinder: Merge"
            title="Merge — Combine touching same-color shapes & trim others"
            onClick={() => onPathfinder('merge')}
            className="h-9 rounded bg-[#2B2B2B] hover:bg-[#3A3A3A] border border-[#3E3E3E] disabled:opacity-40 flex flex-col items-center justify-center gap-0.5 text-[#E5E7EB] transition-colors"
          >
            <svg width="14" height="11" viewBox="0 0 18 14" fill="currentColor" aria-hidden="true">
              <path d="M1 1h9v4h7v8H8V9H1V1z" opacity="0.85" />
            </svg>
            <span className="text-[8px] leading-none text-[#CCCCCC]">Merge</span>
          </button>

          <button
            type="button"
            disabled={!canOperate}
            aria-label="Pathfinder: Crop"
            title="Crop — Clip back artwork to front shape boundary"
            onClick={() => onPathfinder('crop')}
            className="h-9 rounded bg-[#2B2B2B] hover:bg-[#3A3A3A] border border-[#3E3E3E] disabled:opacity-40 flex flex-col items-center justify-center gap-0.5 text-[#E5E7EB] transition-colors"
          >
            <svg width="14" height="11" viewBox="0 0 18 14" fill="none" aria-hidden="true">
              <rect x="1.5" y="1.5" width="8" height="7" stroke="currentColor" strokeDasharray="2 1.5" opacity="0.55" />
              <rect x="8" y="5" width="8.5" height="7.5" stroke="currentColor" />
              <rect x="8" y="5" width="2" height="4" fill="currentColor" />
            </svg>
            <span className="text-[8px] leading-none text-[#CCCCCC]">Crop</span>
          </button>

          <button
            type="button"
            disabled={!canOperate}
            aria-label="Pathfinder: Outline"
            title="Outline — Convert overlapping shapes into wireframe segments"
            onClick={() => onPathfinder('outline')}
            className="h-9 rounded bg-[#2B2B2B] hover:bg-[#3A3A3A] border border-[#3E3E3E] disabled:opacity-40 flex flex-col items-center justify-center gap-0.5 text-[#E5E7EB] transition-colors"
          >
            <svg width="14" height="11" viewBox="0 0 18 14" fill="none" aria-hidden="true">
              <rect x="1.5" y="1.5" width="8" height="7" stroke="currentColor" strokeWidth="1.2" />
              <rect x="8.5" y="5.5" width="8" height="7" stroke="currentColor" strokeWidth="1.2" />
            </svg>
            <span className="text-[8px] leading-none text-[#CCCCCC]">Outline</span>
          </button>

          <button
            type="button"
            disabled={!canOperate}
            aria-label="Pathfinder: Minus Back"
            title="Minus Back — Subtract back shapes from front"
            onClick={() => onPathfinder('minusBack')}
            className="h-9 rounded bg-[#2B2B2B] hover:bg-[#3A3A3A] border border-[#3E3E3E] disabled:opacity-40 flex flex-col items-center justify-center gap-0.5 text-[#E5E7EB] transition-colors"
          >
            <svg width="14" height="11" viewBox="0 0 18 14" fill="none" aria-hidden="true">
              <rect x="1.5" y="1.5" width="8" height="7" stroke="currentColor" strokeDasharray="2 1.5" />
              <path d="M10 5h7v8H8V9h2V5z" fill="currentColor" />
            </svg>
            <span className="text-[8px] leading-none text-[#CCCCCC]">M.Back</span>
          </button>
        </div>
      </div>

      {/* Compound Shape Controls */}
      {canOperate && onCreateCompoundShape && (
        <button
          type="button"
          onClick={() => onCreateCompoundShape('unite')}
          className="w-full py-1.5 px-2 rounded bg-[#2680EB]/20 hover:bg-[#2680EB]/35 border border-[#2680EB]/50 text-[10.5px] font-medium text-[#93C5FD] transition-colors"
        >
          Make Compound Shape (Non-Destructive)
        </button>
      )}

      {onOpenOuterOutline && (
        <button
          type="button"
          disabled={!hasAnySelection}
          onClick={onOpenOuterOutline}
          title="Gabungkan objek multi-warna jadi 1 siluet lalu beri 1 outline warna seragam di belakangnya"
          className="w-full py-1.5 px-2 rounded bg-[#FF9A00]/15 hover:bg-[#FF9A00]/25 border border-[#FF9A00]/45 disabled:opacity-40 text-[10.5px] font-medium text-[#FCD34D] transition-colors"
        >
          Outer Outline (1 Warna Siluet)...
        </button>
      )}

      {primary?.type === 'path' && primary.compoundShape && (
        <div className="p-2 rounded bg-[#141518] border border-[#2680EB]/40 space-y-1.5">
          <div className="flex items-center justify-between text-[10px]">
            <span className="text-[#93C5FD] font-semibold">Compound Shape</span>
            {onExpandCompoundShape && (
              <button
                type="button"
                onClick={() => onExpandCompoundShape(primary.id)}
                className="px-2 py-0.5 rounded bg-[#2B2B2B] hover:bg-[#3A3A3A] text-white"
              >
                Expand
              </button>
            )}
          </div>
          <div className="grid grid-cols-4 gap-1">
            {(['unite', 'minus', 'intersect', 'exclude'] as const).map((op) => (
              <button
                key={op}
                type="button"
                onClick={() => onUpdateCompoundShapeOp?.(primary.id, op)}
                className={`py-1 rounded text-[9.5px] capitalize ${
                  primary.compoundShape?.op === op
                    ? 'bg-[#2680EB] text-white'
                    : 'bg-[#1C1D21] text-[#9CA3AF] hover:text-white'
                }`}
              >
                {op}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
