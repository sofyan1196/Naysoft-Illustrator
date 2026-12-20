const https = require('node:https');

const ALLOWED_CITITEX_HOSTS = new Set(['cititex.com', 'www.cititex.com', 'sys3.cititex.com']);
const ALLOWED_CITITEX_PATH_PREFIXES = ['/master/api/v1/uploads/', '/api/uploads/', '/assets/'];
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const CITITEX_CATALOG_TTL_MS = 15 * 60 * 1000;

const CURATED_CITITEX_WEB_PRODUCTS = [
  {
    id: 99,
    slug: 'new-states-apparel-premium-cotton-t-shirt-7200',
    name: 'NSA Premium Cotton 7200',
    shortCode: 'NSA 7200',
    category: 'T-Shirts',
    specBadge: '180gsm 24s · 34 Warna',
    colors: [
      'Black', 'White', 'Navy', 'Maroon', 'Red', 'Royal Blue', 'Sport Grey', 'Charcoal',
      'Forest Green', 'Irish Green', 'Military Green', 'Carolina Blue', 'Aqua Sky', 'Sapphire',
      'Gold', 'Daisy', 'Butter', 'Mustard', 'Orange', 'Light Pink', 'Salmon', 'Heliconia',
      'Lilac', 'Purple', 'Sand', 'Dark Chocolate', 'Chestnut', 'Lime', 'Green Ash',
      'Black Heather', 'Navy Heather', 'Red Heather', 'Dark Green Heather', 'Burgundy Heather',
    ],
    sides: ['front', 'back', 'left', 'right', 'label'],
  },
  {
    id: 87,
    slug: 'new-states-apparel-softstyle-3600',
    name: 'NSA Softstyle 3600',
    shortCode: 'NSA 3600',
    category: 'T-Shirts',
    specBadge: '150gsm 30s · 23 Warna',
    colors: [
      'Black', 'White', 'Navy', 'Maroon', 'Red', 'Royal Blue', 'Sport Grey', 'Charcoal',
      'Forest Green', 'Irish Green', 'Military Green', 'Carolina Blue', 'Sapphire',
      'Gold', 'Daisy', 'Orange', 'Light Pink', 'Heliconia', 'Purple', 'Sand',
      'Dark Chocolate', 'Chestnut', 'Lime',
    ],
    sides: ['front', 'back', 'left', 'right', 'label'],
  },
  {
    id: 94,
    slug: 'new-states-apparel-premium-cotton-long-sleeve-7280',
    name: 'NSA Premium Cotton Long Sleeve 7280',
    shortCode: 'NSA 7280',
    category: 'T-Shirts',
    specBadge: '180gsm 24s Lengan Panjang',
    colors: ['Black', 'White', 'Navy', 'Maroon', 'Red', 'Royal Blue', 'Sport Grey', 'Aqua Sky', 'Gold', 'Forest Green'],
    sides: ['front', 'back', 'left', 'right', 'label'],
  },
  {
    id: 129,
    slug: 'new-states-apparel-premium-cotton-youth-t-shirt-72y00',
    name: 'NSA Youth Kids 72Y00',
    shortCode: 'NSA 72Y00',
    category: 'T-Shirts',
    specBadge: 'Anak XS-XL · 180gsm 24s',
    colors: ['Black', 'White', 'Navy', 'Red', 'Royal Blue', 'Carolina Blue', 'Light Pink', 'Daisy'],
    sides: ['front', 'back', 'left', 'right', 'label'],
  },
  {
    id: 98,
    slug: 'new-states-apparel-premium-cotton-raglan-34-7260',
    name: 'NSA Raglan 3/4 7260',
    shortCode: 'NSA 7260',
    category: 'T-Shirts',
    specBadge: 'Raglan 2 Warna · 180gsm',
    colors: ['White-Black', 'White-Navy', 'White-Red', 'White-Royal Blue', 'White-Forest Green', 'White-Maroon'],
    sides: ['front', 'back', 'left', 'right', 'label'],
  },
  {
    id: 97,
    slug: 'new-states-apparel-premium-cotton-ringer-7250',
    name: 'NSA Ringer 7250',
    shortCode: 'NSA 7250',
    category: 'T-Shirts',
    specBadge: 'Ringer 2 Warna · 180gsm',
    colors: ['White-Black', 'White-Navy', 'White-Red', 'White-Gold', 'White-Forest Green'],
    sides: ['front', 'back', 'left', 'right', 'label'],
  },
  {
    id: 95,
    slug: 'new-states-apparel-heavyweight-t-shirt-5400',
    name: 'NSA Heavyweight 5400',
    shortCode: 'NSA 5400',
    category: 'T-Shirts',
    specBadge: '180gsm 20s · 8 Warna',
    colors: ['Black', 'White', 'Sport Grey', 'Navy', 'Maroon', 'Red', 'Royal Blue', 'Gold'],
    sides: ['front', 'back', 'left', 'right', 'label'],
  },
  {
    id: 124,
    slug: 'new-states-apparel-heavy-weight-long-sleeve-5480',
    name: 'NSA Heavyweight Long Sleeve 5480',
    shortCode: 'NSA 5480',
    category: 'T-Shirts',
    specBadge: '180gsm 20s Lengan Panjang',
    colors: ['Black', 'White', 'Sport Grey', 'Navy', 'Maroon', 'Red', 'Royal Blue'],
    sides: ['front', 'back', 'left', 'right', 'label'],
  },
  {
    id: 118,
    slug: 'new-states-apparel-super-blend-crewneck-sweatshirt-9000',
    name: 'NSA Crewneck Sweatshirt 9000',
    shortCode: 'NSA 9000',
    category: 'Jacket & Hoodies',
    specBadge: '270gsm Fleece · 10 Warna',
    colors: ['Black', 'Navy', 'Sport Grey', 'Maroon', 'White', 'Red', 'Forest Green', 'Royal Blue', 'Black Camo', 'Forest Camo'],
    sides: ['front', 'back', 'left', 'right', 'label'],
  },
  {
    id: 103,
    slug: 'new-states-apparel-super-blend-hooded-sweatshirt-9500',
    name: 'NSA Pullover Hoodie 9500',
    shortCode: 'NSA 9500',
    category: 'Jacket & Hoodies',
    specBadge: '270gsm Fleece · 15 Warna',
    colors: [
      'Black', 'Navy', 'Sport Grey', 'Maroon', 'White', 'Red', 'Forest Green',
      'Royal Blue', 'Gold', 'Lilac', 'Light Blue', 'Light Pink', 'Army', 'Black Camo', 'Forest Camo',
    ],
    sides: ['front', 'back', 'left', 'right', 'label'],
  },
  {
    id: 102,
    slug: 'new-states-apparel-super-blend-full-zip-hooded-sweatshirt-9600',
    name: 'NSA Full Zip Hoodie 9600',
    shortCode: 'NSA 9600',
    category: 'Jacket & Hoodies',
    specBadge: '270gsm Zipper · 7 Warna',
    colors: ['Black', 'Navy', 'Sport Grey', 'Maroon', 'Forest Green', 'Black Camo', 'Forest Camo'],
    sides: ['front', 'back', 'left', 'right', 'label'],
  },
  {
    id: 122,
    slug: 'new-states-apparel-windbreaker-9810',
    name: 'NSA Windbreaker Jacket 9810',
    shortCode: 'NSA 9810',
    category: 'Jacket & Hoodies',
    specBadge: '82gsm Jaket Windbreaker',
    colors: ['Black', 'Navy', 'Maroon', 'Black-Forest Camo'],
    sides: ['front', 'back', 'left', 'right'],
  },
  {
    id: 123,
    slug: 'new-states-apparel-coaches-jacket-9820',
    name: 'NSA Coaches Jacket 9820',
    shortCode: 'NSA 9820',
    category: 'Jacket & Hoodies',
    specBadge: 'Nylon Outdoor Jacket',
    colors: ['Black', 'Navy', 'Forest Camo'],
    sides: ['front', 'back', 'left', 'right'],
  },
  {
    id: 127,
    slug: 'new-states-apparel-bomber-jacket-9830',
    name: 'NSA Bomber Jacket 9830',
    shortCode: 'NSA 9830',
    category: 'Jacket & Hoodies',
    specBadge: 'Bomber Jacket',
    colors: ['Black-White', 'Army', 'Black', 'Navy'],
    sides: ['front', 'back', 'left', 'right'],
  },
  {
    id: 96,
    slug: 'new-states-apparel-premium-cotton-polo-shirt-8100',
    name: 'NSA Premium Cotton Polo 8100',
    shortCode: 'NSA 8100',
    category: 'Polo T-Shirt',
    specBadge: '200gsm Lacoste · 14 Warna',
    colors: ['Black', 'White', 'Navy', 'Maroon', 'Red', 'Royal Blue', 'Sport Grey', 'Irish Green', 'Forest Green'],
    sides: ['front', 'back', 'left', 'right', 'label'],
  },
  {
    id: 139,
    slug: 'new-states-apparel-easy-care-polo-shirt-8165',
    name: 'NSA Easy Care Polo 8165',
    shortCode: 'NSA 8165',
    category: 'Polo T-Shirt',
    specBadge: '200gsm Seragam · 18 Warna',
    colors: ['Black', 'White', 'Navy', 'Maroon', 'Sport Grey', 'Irish Green', 'Forest Green', 'Royal Blue'],
    sides: ['front', 'back', 'left', 'right', 'label'],
  },
  {
    id: 138,
    slug: 'new-states-apparel-dri-fit-t-shirt-2720',
    name: 'NSA Dri-Fit Sport 2720',
    shortCode: 'NSA 2720',
    category: 'Sport T-Shirts',
    specBadge: '150gsm Polyester · 28 Warna',
    colors: [
      'Black', 'White', 'Navy', 'Red', 'Royal Blue', 'Maroon', 'Orange', 'Neon Green',
      'Aqua Sky', 'Carolina Blue', 'Charcoal', 'Lilac', 'Irish Green', 'Daisy',
      'Forest Green', 'Gold', 'Sapphire', 'Military Green', 'Light Pink',
    ],
    sides: ['front', 'back', 'left', 'right', 'label'],
  },
  {
    id: 130,
    slug: 'new-states-apparel-dri-fit-t-shirt-2700',
    name: 'NSA Dri-Fit 2700',
    shortCode: 'NSA 2700',
    category: 'Sport T-Shirts',
    specBadge: '150gsm Sport',
    colors: ['Black', 'White', 'Navy', 'Gold', 'Neon Green', 'Red'],
    sides: ['front', 'back', 'left', 'right'],
  },
  {
    id: 131,
    slug: 'new-states-apparel-dri-fit-t-shirt-2701',
    name: 'NSA Dri-Fit Two-Tone 2701',
    shortCode: 'NSA 2701',
    category: 'Sport T-Shirts',
    specBadge: '150gsm Raglan Sport',
    colors: ['Orange - Charcoal', 'Gold - Grey'],
    sides: ['front', 'back', 'left', 'right'],
  },
  {
    id: 29,
    slug: '6089m-premium-classic-snapback',
    name: 'Yupoong 6089M Classic Snapback',
    shortCode: 'Snapback 6089M',
    category: 'Headwear',
    specBadge: 'Topi Snapback · 9 Warna',
    colors: ['Black', 'Navy', 'Maroon', 'Royal', 'Spruce', 'Dark Grey', 'Red', 'White', 'Dark Heather'],
    sides: ['front', 'back', 'left', 'right'],
  },
];

function isAllowedCititexAssetUrl(rawUrl) {
  try {
    const u = new URL(String(rawUrl || '').trim());
    if (u.protocol !== 'https:') return false;
    if (u.username || u.password || u.port) return false;
    if (!ALLOWED_CITITEX_HOSTS.has(u.hostname.toLowerCase())) return false;
    if (u.pathname.includes('..')) return false;
    return ALLOWED_CITITEX_PATH_PREFIXES.some((prefix) => u.pathname.startsWith(prefix));
  } catch {
    return false;
  }
}

function normalizeCititexImageRequestUrl(rawUrl) {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    if (!ALLOWED_CITITEX_HOSTS.has(parsed.hostname.toLowerCase())) return null;

    if (parsed.pathname === '/_next/image') {
      const inner = parsed.searchParams.get('url');
      if (!inner) return null;
      const resolved = inner.startsWith('/') ? `https://cititex.com${inner}` : inner;
      return isAllowedCititexAssetUrl(resolved) ? resolved : null;
    }

    return isAllowedCititexAssetUrl(trimmed) ? parsed.toString() : null;
  } catch {
    if (trimmed.startsWith('/master/api/v1/uploads/') || trimmed.startsWith('/api/uploads/')) {
      const candidate = `https://cititex.com${trimmed}`;
      return isAllowedCititexAssetUrl(candidate) ? candidate : null;
    }
    return null;
  }
}

function buildCititexAssetUrl(productId, color, side = 'front', variant = 'master') {
  const safeId = Math.max(1, Math.round(Number(productId) || 99));
  const safeColor = encodeURIComponent(String(color || 'Black').trim() || 'Black');
  if (variant === 'thumb') {
    return `https://cititex.com/api/uploads/category/album/front_side/${safeId}-${safeColor}.jpg`;
  }
  return `https://cititex.com/master/api/v1/uploads/category/album/${side}/${safeId}-${safeColor}.jpg`;
}

function formatCititexProductTitleFromSlug(slug) {
  return String(slug || '')
    .replace(/^new-states-apparel-/i, 'nsa-')
    .split('-')
    .filter(Boolean)
    .map((part) => (part.toUpperCase() === 'NSA' ? 'NSA' : part.charAt(0).toUpperCase() + part.slice(1)))
    .join(' ');
}

function inferCititexCategoryFromSlug(slug) {
  const s = String(slug || '').toLowerCase();
  if (s.includes('hood') || s.includes('sweatshirt') || s.includes('jacket') || s.includes('windbreaker') || s.includes('bomber')) {
    return 'Jacket & Hoodies';
  }
  if (s.includes('polo')) return 'Polo T-Shirt';
  if (s.includes('dri-fit') || s.includes('sport')) return 'Sport T-Shirts';
  if (s.includes('snapback') || s.includes('flexfit') || s.includes('hat') || s.includes('yupoong')) {
    return 'Headwear';
  }
  return 'T-Shirts';
}

function parseCititexSitemapXml(xml) {
  const map = new Map();
  const locRegex = /<loc>([^<]+)<\/loc>/gi;
  let match;
  while ((match = locRegex.exec(String(xml || ''))) !== null) {
    const rawUrl = match[1].replace(/&amp;/g, '&').trim();
    if (!rawUrl.includes('/id/product/')) continue;
    try {
      const u = new URL(rawUrl);
      const prodMatch = u.pathname.match(/\/id\/product\/(.+)-(\d+)$/);
      if (!prodMatch) continue;
      const slug = prodMatch[1];
      const id = Number(prodMatch[2]);
      if (!Number.isFinite(id) || id <= 0) continue;
      if (!map.has(id)) {
        map.set(id, { id, slug, colors: new Set() });
      }
      const colorParam = u.searchParams.get('color');
      if (colorParam && colorParam.trim() && colorParam.trim().toLowerCase() !== 'new color') {
        map.get(id).colors.add(colorParam.trim());
      }
    } catch {
      // ignore malformed loc entry
    }
  }
  return Array.from(map.values()).map((item) => ({
    id: item.id,
    slug: item.slug,
    colors: Array.from(item.colors),
  }));
}

function mergeCititexCatalogWithSitemap(sitemapProducts) {
  const byId = new Map();
  for (const prod of CURATED_CITITEX_WEB_PRODUCTS) {
    byId.set(prod.id, {
      ...prod,
      colors: [...prod.colors],
      sides: [...prod.sides],
    });
  }

  for (const live of sitemapProducts || []) {
    const existing = byId.get(live.id);
    if (existing) {
      const mergedColors = new Set(existing.colors);
      for (const c of live.colors || []) mergedColors.add(c);
      existing.colors = Array.from(mergedColors);
      if (!existing.slug && live.slug) existing.slug = live.slug;
    } else {
      byId.set(live.id, {
        id: live.id,
        slug: live.slug,
        name: formatCititexProductTitleFromSlug(live.slug),
        shortCode: String(live.slug || '').split('-').pop().toUpperCase() || `CIT-${live.id}`,
        category: inferCititexCategoryFromSlug(live.slug),
        specBadge: 'Cititex Live Web',
        colors: live.colors && live.colors.length > 0 ? live.colors : ['Black', 'White'],
        sides: ['front', 'back', 'left', 'right'],
      });
    }
  }

  return Array.from(byId.values());
}

/**
 * Node 16 / Electron 22 compatible HTTPS request helper with SSRF-safe redirect checks,
 * timeout enforcement, and max byte cap.
 */
function httpsRequestCititex(url, options = {}, redirectCount = 0) {
  const method = options.method || 'GET';
  const timeoutMs = options.timeoutMs || 10000;
  const maxBytes = options.maxBytes || MAX_IMAGE_BYTES;
  const requireAssetPath = Boolean(options.requireAssetPath);

  return new Promise((resolve, reject) => {
    let parsed;
    try {
      parsed = new URL(url);
    } catch {
      reject(new Error('URL Cititex tidak valid.'));
      return;
    }

    if (
      parsed.protocol !== 'https:' ||
      parsed.username ||
      parsed.password ||
      parsed.port ||
      !ALLOWED_CITITEX_HOSTS.has(parsed.hostname.toLowerCase())
    ) {
      reject(new Error('Host atau protokol Cititex tidak diizinkan.'));
      return;
    }

    if (requireAssetPath && !isAllowedCititexAssetUrl(parsed.toString())) {
      reject(new Error('Path aset Cititex tidak diizinkan.'));
      return;
    }

    const req = https.request(
      parsed,
      {
        method,
        headers: {
          'User-Agent': 'NAYSOFT-VECTA-MockupFetcher/1.0',
          Referer: 'https://cititex.com/',
          Accept:
            options.accept ||
            (method === 'HEAD'
              ? 'image/png,image/jpeg,image/webp;q=0.8,image/*;q=0.7'
              : 'application/xml,text/xml,image/png,image/jpeg,image/webp;q=0.8,image/*;q=0.7'),
        },
      },
      (res) => {
        const status = res.statusCode || 0;
        const location = res.headers.location;
        if ([301, 302, 303, 307, 308].includes(status) && location) {
          res.resume();
          if (redirectCount >= 2) {
            reject(new Error('Terlalu banyak pengalihan URL dari server Cititex.'));
            return;
          }
          try {
            const nextUrl = new URL(location, parsed).toString();
            const nextParsed = new URL(nextUrl);
            if (
              nextParsed.protocol !== 'https:' ||
              !ALLOWED_CITITEX_HOSTS.has(nextParsed.hostname.toLowerCase()) ||
              (requireAssetPath && !isAllowedCititexAssetUrl(nextUrl))
            ) {
              reject(new Error('Pengalihan URL Cititex menuju host luar yang ditolak.'));
              return;
            }
            httpsRequestCititex(nextUrl, options, redirectCount + 1).then(resolve, reject);
            return;
          } catch {
            reject(new Error('URL redirect Cititex tidak valid.'));
            return;
          }
        }

        if (method === 'HEAD') {
          res.resume();
          resolve({
            status,
            headers: res.headers,
            body: Buffer.alloc(0),
            finalUrl: parsed.toString(),
          });
          return;
        }

        const chunks = [];
        let total = 0;
        let aborted = false;

        res.on('data', (chunk) => {
          if (aborted) return;
          total += chunk.length;
          if (total > maxBytes) {
            aborted = true;
            req.destroy();
            reject(new Error('Ukuran file melebihi batas aman (8 MB).'));
            return;
          }
          chunks.push(chunk);
        });

        res.on('end', () => {
          if (aborted) return;
          resolve({
            status,
            headers: res.headers,
            body: Buffer.concat(chunks),
            finalUrl: parsed.toString(),
          });
        });

        res.on('error', (err) => {
          if (!aborted) reject(err);
        });
      }
    );

    req.setTimeout(timeoutMs, () => {
      req.destroy(new Error('Koneksi ke server Cititex melewati batas waktu.'));
    });

    req.on('error', (err) => {
      reject(err);
    });

    req.end();
  });
}

function sendJson(res, statusCode, payload, extraHeaders = {}) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
    ...extraHeaders,
  });
  res.end(JSON.stringify(payload));
}

function createCititexApiHandler(deps = {}) {
  const requestFn = deps.httpsRequest || httpsRequestCititex;
  let catalogCache = null;

  return async function handleCititexApiRequest(req, res, reqUrl) {
    const pathname = decodeURIComponent(reqUrl.pathname || '');
    if (!pathname.startsWith('/api/cititex/')) return false;

    if (pathname === '/api/cititex/catalog') {
      const now = Date.now();
      if (catalogCache && now - catalogCache.fetchedAt < CITITEX_CATALOG_TTL_MS) {
        sendJson(res, 200, {
          ok: true,
          source: catalogCache.liveSynced ? 'live' : 'cached_fallback',
          fetchedAt: catalogCache.fetchedAt,
          products: catalogCache.products,
        });
        return true;
      }

      try {
        const upstream = await requestFn('https://cititex.com/sitemap.xml', {
          method: 'GET',
          timeoutMs: 7000,
          maxBytes: 4 * 1024 * 1024,
          requireAssetPath: false,
        });
        if (upstream.status < 200 || upstream.status >= 300) {
          throw new Error(`HTTP ${upstream.status}`);
        }
        const xml = upstream.body.toString('utf-8');
        const parsed = parseCititexSitemapXml(xml);
        const products = mergeCititexCatalogWithSitemap(parsed);
        catalogCache = { fetchedAt: now, liveSynced: parsed.length > 0, products };
        sendJson(res, 200, {
          ok: true,
          source: 'live',
          fetchedAt: now,
          sitemapProductCount: parsed.length,
          products,
        });
      } catch (err) {
        const fallback = CURATED_CITITEX_WEB_PRODUCTS;
        catalogCache = { fetchedAt: now, liveSynced: false, products: fallback };
        sendJson(res, 200, {
          ok: true,
          source: 'cached_fallback',
          fetchedAt: now,
          warning: err instanceof Error ? err.message : 'Katalog web Cititex offline, memakai indeks tersimpan.',
          products: fallback,
        });
      }
      return true;
    }

    const probeMatch = pathname.match(/^\/api\/cititex\/product\/([^/]+)\/probe$/);
    if (probeMatch) {
      const productId = Math.round(Number(probeMatch[1]));
      if (!Number.isFinite(productId) || productId <= 0 || productId > 999999) {
        sendJson(res, 400, { ok: false, error: 'ID produk Cititex tidak valid.' });
        return true;
      }
      const color = String(reqUrl.searchParams.get('color') || 'Black').trim().slice(0, 60);
      if (!color) {
        sendJson(res, 400, { ok: false, error: 'Warna produk tidak boleh kosong.' });
        return true;
      }

      const candidateSides = ['front', 'back', 'left', 'right', 'label'];
      const checks = await Promise.all(
        candidateSides.map(async (side) => {
          const assetUrl = buildCititexAssetUrl(productId, color, side, 'master');
          if (!isAllowedCititexAssetUrl(assetUrl)) return { side, ok: false, url: assetUrl };
          try {
            const headRes = await requestFn(assetUrl, {
              method: 'HEAD',
              timeoutMs: 4500,
              requireAssetPath: true,
            });
            const ct = String(headRes.headers['content-type'] || '').toLowerCase();
            return {
              side,
              ok: headRes.status >= 200 && headRes.status < 300 && ct.startsWith('image/'),
              url: assetUrl,
            };
          } catch {
            return { side, ok: false, url: assetUrl };
          }
        })
      );

      const availableSides = checks.filter((c) => c.ok).map((c) => c.side);
      const urls = {};
      for (const c of checks) {
        if (c.ok) urls[c.side] = c.url;
      }

      sendJson(res, 200, {
        ok: true,
        productId,
        color,
        availableSides,
        urls,
      });
      return true;
    }

    if (pathname === '/api/cititex/image') {
      const rawUrl = reqUrl.searchParams.get('url') || '';
      const format = reqUrl.searchParams.get('format') || 'json';

      let targetUrl = null;
      if (rawUrl) {
        targetUrl = normalizeCititexImageRequestUrl(rawUrl);
      } else if (reqUrl.searchParams.get('productId')) {
        const pid = Math.round(Number(reqUrl.searchParams.get('productId')));
        const color = String(reqUrl.searchParams.get('color') || 'Black').trim().slice(0, 60);
        const rawSide = String(reqUrl.searchParams.get('side') || 'front').trim().toLowerCase();
        const side =
          rawSide === 'back' || rawSide === 'left' || rawSide === 'right' || rawSide === 'label'
            ? rawSide
            : 'front';
        const variant = reqUrl.searchParams.get('variant') === 'thumb' ? 'thumb' : 'master';
        if (Number.isFinite(pid) && pid > 0 && pid <= 999999 && color) {
          const candidate = buildCititexAssetUrl(pid, color, side, variant);
          if (isAllowedCititexAssetUrl(candidate)) targetUrl = candidate;
        }
      }

      if (!targetUrl) {
        sendJson(res, 400, {
          ok: false,
          error: 'URL mockup Cititex tidak valid atau bukan domain resmi https://cititex.com.',
        });
        return true;
      }

      try {
        const upstream = await requestFn(targetUrl, {
          method: 'GET',
          timeoutMs: 10000,
          maxBytes: MAX_IMAGE_BYTES,
          requireAssetPath: true,
        });

        if (upstream.status < 200 || upstream.status >= 300) {
          sendJson(res, upstream.status === 404 ? 404 : 502, {
            ok: false,
            error:
              upstream.status === 404
                ? 'Foto mockup untuk warna/sisi ini tidak tersedia di web Cititex.'
                : `Cititex mengembalikan status HTTP ${upstream.status}.`,
          });
          return true;
        }

        const contentType = String(upstream.headers['content-type'] || '')
          .split(';')[0]
          .trim()
          .toLowerCase();
        if (!contentType.startsWith('image/')) {
          sendJson(res, 415, {
            ok: false,
            error: 'Respons dari server bukan file gambar yang valid.',
          });
          return true;
        }

        const buf = upstream.body;
        if (!buf || buf.length === 0 || buf.length > MAX_IMAGE_BYTES) {
          sendJson(res, 413, {
            ok: false,
            error: 'Ukuran file mockup melebihi batas aman (8 MB).',
          });
          return true;
        }

        let detectedMime = contentType;
        if (buf.length >= 4 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
          detectedMime = 'image/png';
        } else if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
          detectedMime = 'image/jpeg';
        } else if (
          buf.length >= 12 &&
          buf.toString('ascii', 0, 4) === 'RIFF' &&
          buf.toString('ascii', 8, 12) === 'WEBP'
        ) {
          detectedMime = 'image/webp';
        } else if (buf.length >= 6 && buf.toString('ascii', 0, 3) === 'GIF') {
          detectedMime = 'image/gif';
        }

        if (format === 'raw') {
          res.writeHead(200, {
            'Content-Type': detectedMime,
            'Content-Length': String(buf.length),
            'Cache-Control': 'public, max-age=86400',
            'X-Content-Type-Options': 'nosniff',
          });
          res.end(buf);
          return true;
        }

        const base64 = buf.toString('base64');
        sendJson(
          res,
          200,
          {
            ok: true,
            sourceUrl: targetUrl,
            mimeType: detectedMime,
            bytes: buf.length,
            dataUrl: `data:${detectedMime};base64,${base64}`,
          },
          { 'Cache-Control': 'private, max-age=3600' }
        );
      } catch (err) {
        sendJson(res, 502, {
          ok: false,
          error:
            err instanceof Error
              ? err.message
              : 'Gagal mengunduh gambar mockup dari Cititex.',
        });
      }
      return true;
    }

    return false;
  };
}

module.exports = {
  ALLOWED_CITITEX_HOSTS,
  ALLOWED_CITITEX_PATH_PREFIXES,
  CURATED_CITITEX_WEB_PRODUCTS,
  isAllowedCititexAssetUrl,
  normalizeCititexImageRequestUrl,
  buildCititexAssetUrl,
  parseCititexSitemapXml,
  mergeCititexCatalogWithSitemap,
  httpsRequestCititex,
  createCititexApiHandler,
};
