export const BRAND_INFO = {
  brandName: 'NAYSOFT',
  productName: 'NAYSOFT VECTA',
  category: 'Professional Vector Graphics Editor',
  tagline: 'Design Without Limits.',
  developer: 'Sofyan Hadi',
  developerCredit: 'Developed by Sofyan Hadi',
  version: '1.2.0',
  build: '1200',
  copyright: '© 2026 Naysoft. All Rights Reserved.',
  aboutDescription:
    'Naysoft Vecta is a professional vector graphics editor designed for creating illustrations, logos, typography, icons, and scalable graphic designs.',
} as const;

export type BrandLogoVariant =
  | 'icon-dark'
  | 'icon-light'
  | 'horizontal-dark'
  | 'horizontal-light';

/**
 * Generates an original geometric N + V vector mark SVG for NAYSOFT VECTA.
 * Uses only charcoal (#252525 / #1E1E1E), light (#F2F2F2), and orange (#FF9A00 / #FF5A1F).
 */
export function buildBrandLogoSvg(variant: BrandLogoVariant = 'icon-dark'): string {
  const isLight = variant === 'icon-light' || variant === 'horizontal-light';
  const isHorizontal = variant === 'horizontal-dark' || variant === 'horizontal-light';

  const bgFill = isLight ? '#FFFFFF' : '#202020';
  const bgStroke = isLight ? '#D4D4D4' : '#454545';
  const textPrimary = isLight ? '#252525' : '#F2F2F2';
  const textSecondary = isLight ? '#5A5A5A' : '#A0A0A0';
  const facetBack = isLight ? '#252525' : '#323232';

  const mark = `
    <defs>
      <linearGradient id="nv_orange_grad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#FF9A00" />
        <stop offset="100%" stop-color="#FF5A1F" />
      </linearGradient>
      <linearGradient id="nv_amber_grad" x1="0%" y1="100%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="#FF5A1F" />
        <stop offset="100%" stop-color="#FFB340" />
      </linearGradient>
    </defs>
    <rect x="4" y="4" width="120" height="120" rx="24" fill="${bgFill}" stroke="${bgStroke}" stroke-width="3" />
    <!-- Architectural N / V geometric monogram -->
    <polygon points="28,98 28,30 46,30 46,72 64,98 46,98" fill="${facetBack}" />
    <polygon points="28,30 48,30 74,78 64,98 44,58 44,98 28,98" fill="url(#nv_orange_grad)" />
    <polygon points="64,98 82,30 100,30 78,98" fill="url(#nv_amber_grad)" />
    <polygon points="84,30 100,30 100,98 84,98 84,56" fill="${isLight ? '#252525' : '#F2F2F2'}" opacity="0.92" />
    <!-- Precision geometric vector anchor diamond -->
    <polygon points="64,23 70,29 64,35 58,29" fill="#FF9A00" />
  `;

  if (!isHorizontal) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="512" height="512" fill="none">${mark}</svg>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 520 128" width="520" height="128" fill="none">
    ${mark}
    <text x="148" y="64" font-family="'Segoe UI', 'Plus Jakarta Sans', Arial, sans-serif" font-size="38" font-weight="800" letter-spacing="2" fill="${textPrimary}">NAYSOFT <tspan fill="#FF9A00">VECTA</tspan></text>
    <text x="150" y="94" font-family="'Segoe UI', 'Plus Jakarta Sans', Arial, sans-serif" font-size="16" font-weight="500" letter-spacing="1.4" fill="${textSecondary}">DESIGN WITHOUT LIMITS.</text>
  </svg>`;
}

export async function renderBrandLogoPngBytes(
  variant: BrandLogoVariant,
  width = 512,
  height = variant.startsWith('horizontal') ? Math.round((width * 128) / 520) : width
): Promise<Uint8Array> {
  const svgMarkup = buildBrandLogoSvg(variant);
  const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Gagal merender SVG logo ke PNG.'));
      el.src = url;
    });

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D tidak tersedia.');
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const pngBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((res) => {
        if (res) resolve(res);
        else reject(new Error('Gagal membuat file PNG.'));
      }, 'image/png');
    });
    return new Uint8Array(await pngBlob.arrayBuffer());
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Builds a valid Windows .ICO container wrapping PNG icon images (Vista/7/8/10/11 standard).
 */
export function buildIcoFromPngEntries(
  entries: Array<{ width: number; height: number; png: Uint8Array }>
): Uint8Array {
  const count = entries.length;
  const headerSize = 6 + count * 16;
  let totalSize = headerSize;
  for (const e of entries) {
    totalSize += e.png.byteLength;
  }

  const out = new Uint8Array(totalSize);
  const view = new DataView(out.buffer);
  view.setUint16(0, 0, true); // reserved
  view.setUint16(2, 1, true); // type 1 = ICO
  view.setUint16(4, count, true);

  let offset = headerSize;
  for (let i = 0; i < count; i++) {
    const entry = entries[i];
    const dirOffset = 6 + i * 16;
    out[dirOffset + 0] = entry.width >= 256 ? 0 : entry.width;
    out[dirOffset + 1] = entry.height >= 256 ? 0 : entry.height;
    out[dirOffset + 2] = 0; // palette count
    out[dirOffset + 3] = 0; // reserved
    view.setUint16(dirOffset + 4, 1, true); // planes
    view.setUint16(dirOffset + 6, 32, true); // bpp
    view.setUint32(dirOffset + 8, entry.png.byteLength, true);
    view.setUint32(dirOffset + 12, offset, true);
    out.set(entry.png, offset);
    offset += entry.png.byteLength;
  }

  return out;
}

export async function exportBrandLogoIco(variant: 'icon-dark' | 'icon-light' = 'icon-dark'): Promise<Uint8Array> {
  const sizes = [32, 64, 256];
  const entries = await Promise.all(
    sizes.map(async (sz) => ({
      width: sz,
      height: sz,
      png: await renderBrandLogoPngBytes(variant, sz, sz),
    }))
  );
  return buildIcoFromPngEntries(entries);
}
