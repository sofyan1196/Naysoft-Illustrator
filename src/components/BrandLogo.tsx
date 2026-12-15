import React, { useId } from 'react';

export interface BrandLogoProps {
  variant?: 'icon' | 'horizontal';
  theme?: 'dark' | 'light';
  size?: number;
  className?: string;
  showTagline?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  variant = 'icon',
  theme = 'dark',
  size = 28,
  className = '',
  showTagline = false,
}) => {
  const uid = useId().replace(/:/g, '');
  const isLight = theme === 'light';
  const bgFill = isLight ? '#FFFFFF' : '#202020';
  const bgStroke = isLight ? '#D4D4D4' : '#454545';
  const facetBack = isLight ? '#252525' : '#323232';
  const accentRight = isLight ? '#252525' : '#F2F2F2';

  const mark = (
    <svg
      width={size}
      height={size}
      viewBox="0 0 128 128"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`nv_o1_${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FF9A00" />
          <stop offset="100%" stopColor="#FF5A1F" />
        </linearGradient>
        <linearGradient id={`nv_o2_${uid}`} x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#FF5A1F" />
          <stop offset="100%" stopColor="#FFB340" />
        </linearGradient>
      </defs>
      <rect
        x="4"
        y="4"
        width="120"
        height="120"
        rx="24"
        fill={bgFill}
        stroke={bgStroke}
        strokeWidth="4"
      />
      <polygon points="28,98 28,30 46,30 46,72 64,98 46,98" fill={facetBack} />
      <polygon points="28,30 48,30 74,78 64,98 44,58 44,98 28,98" fill={`url(#nv_o1_${uid})`} />
      <polygon points="64,98 82,30 100,30 78,98" fill={`url(#nv_o2_${uid})`} />
      <polygon points="84,30 100,30 100,98 84,98 84,56" fill={accentRight} opacity="0.92" />
      <polygon points="64,23 70,29 64,35 58,29" fill="#FF9A00" />
    </svg>
  );

  if (variant === 'icon') {
    return <span className={`inline-flex items-center justify-center shrink-0 ${className}`}>{mark}</span>;
  }

  return (
    <div className={`inline-flex items-center gap-2 shrink-0 select-none ${className}`}>
      {mark}
      <div className="leading-none">
        <div
          className={`font-bold tracking-wide whitespace-nowrap ${
            isLight ? 'text-[#252525]' : 'text-[#F2F2F2]'
          } ${size >= 40 ? 'text-base' : 'text-xs'}`}
        >
          NAYSOFT <span className="text-[#FF9A00]">VECTA</span>
        </div>
        {showTagline && (
          <div
            className={`mt-1 text-[10px] tracking-wider uppercase whitespace-nowrap ${
              isLight ? 'text-[#666666]' : 'text-[#A0A0A0]'
            }`}
          >
            Design Without Limits.
          </div>
        )}
      </div>
    </div>
  );
};
