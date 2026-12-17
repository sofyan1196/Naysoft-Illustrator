const https = require('node:https');

const ALLOWED_GOOGLE_FONT_HOSTS = new Set(['fonts.googleapis.com', 'fonts.gstatic.com']);
const MAX_FONT_BYTES = 10 * 1024 * 1024;

function sanitizeFontFamilyName(raw) {
  const clean = String(raw || '').trim().replace(/\s+/g, ' ');
  if (!clean || clean.length > 80) return null;
  if (!/^[A-Za-z0-9 _-]+$/.test(clean)) return null;
  return clean;
}

function normalizeRequestedWeight(raw) {
  const num = Math.round(Number(raw) || 400);
  if (num < 100) return 100;
  if (num > 900) return 900;
  return num;
}

function normalizeRequestedStyle(raw) {
  return String(raw || '').toLowerCase() === 'italic' ? 'italic' : 'normal';
}

function selectBestGoogleFontTtfFromCss(cssText, targetWeight = 400, targetStyle = 'normal') {
  const blocks = String(cssText || '').match(/@font-face\s*\{[^}]*\}/gi) || [];
  const candidates = [];

  for (const block of blocks) {
    const urlMatch = block.match(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+\.(?:ttf|otf))\)/i);
    if (!urlMatch) continue;
    const styleMatch = block.match(/font-style:\s*(normal|italic)/i);
    const weightMatch = block.match(/font-weight:\s*(\d{3})/i);
    const style = styleMatch ? styleMatch[1].toLowerCase() : 'normal';
    const weight = weightMatch ? Number(weightMatch[1]) : 400;
    const url = urlMatch[1];

    try {
      const parsed = new URL(url);
      if (parsed.protocol !== 'https:' || parsed.hostname.toLowerCase() !== 'fonts.gstatic.com') {
        continue;
      }
      const stylePenalty = style === targetStyle ? 0 : 10000;
      const weightPenalty = Math.abs(weight - targetWeight);
      candidates.push({ url: parsed.toString(), style, weight, score: stylePenalty + weightPenalty });
    } catch {
      // ignore invalid URL
    }
  }

  candidates.sort((a, b) => a.score - b.score);
  return candidates[0] || null;
}

function httpsGetGoogleFont(url, headers = {}, timeoutMs = 8000) {
  return new Promise((resolve, reject) => {
    let parsed;
    try {
      parsed = new URL(url);
    } catch {
      reject(new Error('URL Google Font tidak valid.'));
      return;
    }

    if (
      parsed.protocol !== 'https:' ||
      parsed.username ||
      parsed.password ||
      parsed.port ||
      !ALLOWED_GOOGLE_FONT_HOSTS.has(parsed.hostname.toLowerCase())
    ) {
      reject(new Error('Host Google Font tidak diizinkan.'));
      return;
    }

    const req = https.request(
      parsed,
      {
        method: 'GET',
        headers: {
          // curl User-Agent instructs Google Fonts CSS2 to return direct TrueType (.ttf) URLs compatible with opentype.js
          'User-Agent': 'curl/7.81.0',
          Accept: '*/*',
          ...headers,
        },
      },
      (res) => {
        const status = res.statusCode || 0;
        const chunks = [];
        let total = 0;
        let aborted = false;

        res.on('data', (chunk) => {
          if (aborted) return;
          total += chunk.length;
          if (total > MAX_FONT_BYTES) {
            aborted = true;
            req.destroy();
            reject(new Error('Ukuran file font melebihi batas 10 MB.'));
            return;
          }
          chunks.push(chunk);
        });

        res.on('end', () => {
          if (!aborted) {
            resolve({
              status,
              headers: res.headers,
              body: Buffer.concat(chunks),
            });
          }
        });

        res.on('error', (err) => {
          if (!aborted) reject(err);
        });
      }
    );

    req.setTimeout(timeoutMs, () => {
      req.destroy(new Error('Koneksi unduhan font Google melewati batas waktu.'));
    });
    req.on('error', reject);
    req.end();
  });
}

function createFontApiHandler(deps = {}) {
  const requestFn = deps.httpsGet || httpsGetGoogleFont;
  const cache = new Map();

  return async function handleFontApiRequest(_req, res, reqUrl) {
    const pathname = decodeURIComponent(reqUrl.pathname || '');
    if (pathname !== '/api/fonts/ttf') return false;

    const family = sanitizeFontFamilyName(reqUrl.searchParams.get('family'));
    if (!family) {
      res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: false, error: 'Nama font tidak valid.' }));
      return true;
    }

    const weight = normalizeRequestedWeight(reqUrl.searchParams.get('weight'));
    const style = normalizeRequestedStyle(reqUrl.searchParams.get('style'));
    const cacheKey = `${family.toLowerCase()}::${weight}::${style}`;

    const cached = cache.get(cacheKey);
    if (cached) {
      res.writeHead(200, {
        'Content-Type': 'font/ttf',
        'Content-Length': String(cached.body.length),
        'Cache-Control': 'public, max-age=86400',
        'X-Font-Matched-Weight': String(cached.weight),
        'X-Font-Matched-Style': cached.style,
      });
      res.end(cached.body);
      return true;
    }

    try {
      const encoded = encodeURIComponent(family).replace(/%20/g, '+');
      const cssQueries = [
        `https://fonts.googleapis.com/css2?family=${encoded}:ital,wght@0,400;0,500;0,600;0,700;0,800;1,400;1,700`,
        `https://fonts.googleapis.com/css2?family=${encoded}:wght@400;500;600;700;800`,
        `https://fonts.googleapis.com/css2?family=${encoded}`,
      ];

      let chosen = null;
      for (const cssUrl of cssQueries) {
        const cssRes = await requestFn(cssUrl, {}, 6500);
        if (cssRes.status >= 200 && cssRes.status < 300) {
          chosen = selectBestGoogleFontTtfFromCss(cssRes.body.toString('utf-8'), weight, style);
          if (chosen) break;
        }
      }

      if (!chosen) {
        res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, error: `Font "${family}" tidak tersedia sebagai TTF.` }));
        return true;
      }

      const fontRes = await requestFn(chosen.url, {}, 9000);
      if (fontRes.status < 200 || fontRes.status >= 300 || !fontRes.body || fontRes.body.length === 0) {
        res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, error: 'Gagal mengunduh file font TTF dari Google Fonts.' }));
        return true;
      }

      if (cache.size >= 48) {
        const oldestKey = cache.keys().next().value;
        if (oldestKey) cache.delete(oldestKey);
      }
      cache.set(cacheKey, { body: fontRes.body, weight: chosen.weight, style: chosen.style });

      res.writeHead(200, {
        'Content-Type': 'font/ttf',
        'Content-Length': String(fontRes.body.length),
        'Cache-Control': 'public, max-age=86400',
        'X-Font-Matched-Weight': String(chosen.weight),
        'X-Font-Matched-Style': chosen.style,
      });
      res.end(fontRes.body);
      return true;
    } catch (err) {
      res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(
        JSON.stringify({
          ok: false,
          error: err instanceof Error ? err.message : 'Gagal memuat font TTF.',
        })
      );
      return true;
    }
  };
}

module.exports = {
  sanitizeFontFamilyName,
  normalizeRequestedWeight,
  normalizeRequestedStyle,
  selectBestGoogleFontTtfFromCss,
  createFontApiHandler,
};
