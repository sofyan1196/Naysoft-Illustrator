import express from 'express';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, WebSocket } from 'ws';
import { GoogleGenAI, Type } from '@google/genai';
import {
  applyIdempotentDelta,
  sanitizeRoomId,
} from './src/vector/collabSync.ts';
import type {
  CollabClientMessage,
  CollabParticipant,
  CollabServerMessage,
} from './src/vector/collabSync.ts';
import type { ArtboardItem, VectorLayer, VectorObject } from './src/vector/types.ts';

interface CollabRoomState {
  roomId: string;
  seq: number;
  objects: VectorObject[];
  layers: VectorLayer[];
  artboard: ArtboardItem | null;
  participants: Map<string, CollabParticipant>;
  sockets: Map<string, WebSocket>;
  lastActiveAt: number;
}

const rooms = new Map<string, CollabRoomState>();

function getOrCreateRoom(roomId: string): CollabRoomState {
  let room = rooms.get(roomId);
  if (!room) {
    room = {
      roomId,
      seq: 0,
      objects: [],
      layers: [],
      artboard: null,
      participants: new Map(),
      sockets: new Map(),
      lastActiveAt: Date.now(),
    };
    rooms.set(roomId, room);
  }
  return room;
}

function broadcastToRoom(
  room: CollabRoomState,
  msg: CollabServerMessage,
  excludeClientId?: string
): void {
  const raw = JSON.stringify(msg);
  for (const [cid, sock] of room.sockets.entries()) {
    if (excludeClientId && cid === excludeClientId) continue;
    if (sock.readyState === WebSocket.OPEN) {
      sock.send(raw);
    }
  }
}

function removeClientFromRoom(roomId: string, clientId: string): void {
  const room = rooms.get(roomId);
  if (!room) return;
  const existed = room.participants.delete(clientId);
  room.sockets.delete(clientId);
  room.lastActiveAt = Date.now();
  if (existed) {
    broadcastToRoom(room, {
      type: 'user:left',
      roomId,
      clientId,
      participants: [...room.participants.values()],
    });
  }
}

// Periodically prune idle empty rooms (older than 30 minutes)
setInterval(() => {
  const now = Date.now();
  for (const [roomId, room] of rooms.entries()) {
    if (room.participants.size === 0 && now - room.lastActiveAt > 30 * 60 * 1000) {
      rooms.delete(roomId);
    }
  }
}, 5 * 60 * 1000).unref();

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function parseBase64Image(raw: string): { mimeType: string; data: string } | null {
  const match = raw.match(/^data:(image\/(?:png|jpeg|jpg|webp));base64,(.+)$/i);
  if (match) {
    const mimeType = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
    return { mimeType, data: match[2].replace(/\s+/g, '') };
  }
  const clean = raw.replace(/\s+/g, '');
  if (clean.length > 32) {
    return { mimeType: 'image/png', data: clean };
  }
  return null;
}

async function startServer(): Promise<void> {
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const app = express();
  const server = http.createServer(app);
  const PORT = Number(process.env.PORT || 3000);
  const isProd = process.env.NODE_ENV === 'production';

  app.use(express.json({ limit: '15mb' }));

  const readAppVersion = (): string => {
    try {
      const pkgRaw = fs.readFileSync(path.join(__dirname, 'package.json'), 'utf8');
      const pkg = JSON.parse(pkgRaw) as { version?: string };
      if (pkg?.version) return String(pkg.version).trim();
    } catch {
      // fallback
    }
    return '1.0.0';
  };

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'NAYSOFT VECTA Collaboration Server',
      version: readAppVersion(),
      build: '1000',
      aiConfigured: Boolean((process.env.GEMINI_API_KEY || '').trim()),
      activeRooms: rooms.size,
      timestamp: Date.now(),
    });
  });

  app.get('/api/version', (_req, res) => {
    const version = readAppVersion();
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      name: 'NAYSOFT VECTA',
      brand: 'NAYSOFT',
      developer: 'Sofyan Hadi',
      version,
      build: '1000',
      releaseTag: `v${version}`,
      timestamp: Date.now(),
    });
  });

  app.post('/api/ai/vectorize', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        ok: false,
        error: 'Layanan AI Vector belum aktif: GEMINI_API_KEY belum dikonfigurasi pada server.',
      });
      return;
    }

    const body = req.body as {
      prompt?: string;
      style?: string;
      width?: number;
      height?: number;
      colorLimit?: number;
      paletteCount?: number;
      referenceImageBase64?: string;
      imageDataUrl?: string;
    };

    const promptText = String(body?.prompt || '').trim();
    const style = String(body?.style || 'Flat Minimalis').trim();
    const targetW = Math.min(2000, Math.max(120, Math.round(Number(body?.width) || 400)));
    const targetH = Math.min(2000, Math.max(120, Math.round(Number(body?.height) || 400)));
    const colorLimit = Math.min(
      16,
      Math.max(2, Math.round(Number(body?.colorLimit ?? body?.paletteCount) || 6))
    );
    const refImageRaw =
      typeof body?.referenceImageBase64 === 'string'
        ? body.referenceImageBase64
        : typeof body?.imageDataUrl === 'string'
        ? body.imageDataUrl
        : '';
    const refImage = refImageRaw ? parseBase64Image(refImageRaw) : null;

    if (!promptText && !refImage) {
      res.status(400).json({
        ok: false,
        error: 'Masukkan deskripsi ilustrasi atau unggah gambar referensi terlebih dahulu.',
      });
      return;
    }

    try {
      const systemInstruction =
        'You are a senior vector graphic illustrator. Produce clean, layered, editable SVG markup ' +
        'with viewBox="0 0 W H" using explicit <path>, <circle>, <ellipse>, <rect>, <polygon>, and <g> elements. ' +
        'Avoid raster <image>, <foreignObject>, external URLs, or scripts. Use cohesive hex colors and smooth cubic Bezier curves (C/S/Q).';

      const userInstruction = refImage
        ? `Reconstruct and vectorize the provided reference image as crisp layered SVG artwork (${targetW}x${targetH}, viewBox="0 0 ${targetW} ${targetH}"). ` +
          `Style: ${style}. Max palette colors: ${colorLimit}. ${promptText ? `Additional user guidance: ${promptText}` : ''}`
        : `Design a clean editable SVG illustration (${targetW}x${targetH}, viewBox="0 0 ${targetW} ${targetH}") in "${style}" style using up to ${colorLimit} cohesive hex colors for: "${promptText}".`;

      const contents: Array<string | { inlineData: { mimeType: string; data: string } }> = [];
      if (refImage) {
        contents.push({ inlineData: refImage });
      }
      contents.push(userInstruction);

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              description: { type: Type.STRING },
              svg: { type: Type.STRING },
              suggestedPalette: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
            required: ['title', 'description', 'svg', 'suggestedPalette'],
          },
        },
      });

      const rawText = (response.text || '').trim();
      const parsed = JSON.parse(rawText) as {
        title?: string;
        description?: string;
        svg?: string;
        suggestedPalette?: string[];
      };
      const svgMarkup = String(parsed?.svg || '').trim();
      if (!svgMarkup.toLowerCase().includes('<svg')) {
        res.status(500).json({
          ok: false,
          error: 'Model tidak menghasilkan markup <svg> yang valid.',
        });
        return;
      }

      res.json({
        ok: true,
        title: String(parsed?.title || 'AI Vector Artwork'),
        description: String(parsed?.description || ''),
        svg: svgMarkup,
        suggestedPalette: Array.isArray(parsed?.suggestedPalette) ? parsed.suggestedPalette : [],
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal menghubungi layanan AI Vector.';
      res.status(500).json({ ok: false, error: message });
    }
  });

  app.post('/api/ai/suggest-layers', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        ok: false,
        error: 'Layanan AI belum aktif: GEMINI_API_KEY belum dikonfigurasi pada server.',
      });
      return;
    }

    const body = req.body as {
      objects?: Array<{
        id: string;
        type: string;
        name: string;
        fill?: string | null;
        bounds?: { x: number; y: number; width: number; height: number };
      }>;
    };

    const items = Array.isArray(body?.objects) ? body.objects.slice(0, 60) : [];
    if (items.length === 0) {
      res.status(400).json({ ok: false, error: 'Tidak ada objek kanvas untuk dianalisis.' });
      return;
    }

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Analyze these vector canvas objects and suggest semantic, concise Indonesian designer layer/object names (max 3 words each) plus a short 1-sentence color harmony note:\n${JSON.stringify(items)}`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              suggestions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    name: { type: Type.STRING },
                  },
                  required: ['id', 'name'],
                },
              },
              paletteHarmony: { type: Type.STRING },
            },
            required: ['suggestions', 'paletteHarmony'],
          },
        },
      });

      const parsed = JSON.parse((response.text || '').trim()) as {
        suggestions?: Array<{ id: string; name: string }>;
        paletteHarmony?: string;
      };
      res.json({
        ok: true,
        suggestions: Array.isArray(parsed?.suggestions) ? parsed.suggestions : [],
        paletteHarmony: String(parsed?.paletteHarmony || ''),
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal menganalisis layer dengan AI.';
      res.status(500).json({ ok: false, error: message });
    }
  });

  app.get('/api/collab/rooms/:roomId', (req, res) => {
    const roomId = sanitizeRoomId(req.params.roomId || '');
    const room = rooms.get(roomId);
    res.json({
      roomId,
      active: Boolean(room),
      participantCount: room ? room.participants.size : 0,
      seq: room ? room.seq : 0,
    });
  });

  const wss = new WebSocketServer({ server, path: '/ws/collab' });

  wss.on('connection', (ws) => {
    let boundRoomId: string | null = null;
    let boundClientId: string | null = null;

    ws.on('message', (data) => {
      try {
        const msg = JSON.parse(data.toString('utf8')) as CollabClientMessage;
        if (!msg || typeof msg.type !== 'string') return;

        if (msg.type === 'join') {
          const roomId = sanitizeRoomId(msg.roomId || 'default-room');
          const clientId = String(msg.clientId || '').slice(0, 64);
          if (!clientId) return;

          if (boundRoomId && boundClientId && (boundRoomId !== roomId || boundClientId !== clientId)) {
            removeClientFromRoom(boundRoomId, boundClientId);
          }

          boundRoomId = roomId;
          boundClientId = clientId;
          const room = getOrCreateRoom(roomId);
          room.lastActiveAt = Date.now();

          if (
            room.objects.length === 0 &&
            msg.initialSnapshot &&
            Array.isArray(msg.initialSnapshot.objects)
          ) {
            room.objects = msg.initialSnapshot.objects;
            room.layers = Array.isArray(msg.initialSnapshot.layers) ? msg.initialSnapshot.layers : [];
            room.artboard = msg.initialSnapshot.artboard ?? null;
            room.seq = Math.max(1, room.seq);
          }

          const participant: CollabParticipant = {
            clientId,
            userId: String(msg.userId || clientId).slice(0, 128),
            displayName: String(msg.displayName || 'Desainer').slice(0, 80),
            color: String(msg.color || '#2F80ED').slice(0, 24),
            cursorX: null,
            cursorY: null,
            selectedIds: [],
            tool: 'select',
            lastActiveAt: Date.now(),
          };

          room.participants.set(clientId, participant);
          room.sockets.set(clientId, ws);

          const participantsList = [...room.participants.values()];
          // Send authoritative initial state to joining client
          const fullSync: CollabServerMessage = {
            type: 'sync:full',
            roomId,
            seq: room.seq,
            objects: room.objects,
            layers: room.layers,
            artboard: room.artboard,
            participants: participantsList,
          };
          ws.send(JSON.stringify(fullSync));

          // Notify other connected clients in the room
          broadcastToRoom(
            room,
            {
              type: 'user:joined',
              roomId,
              participant,
              participants: participantsList,
            },
            clientId
          );
          return;
        }

        if (!boundRoomId || !boundClientId) return;
        const room = rooms.get(boundRoomId);
        if (!room) return;
        room.lastActiveAt = Date.now();

        if (msg.type === 'object:delta') {
          const upserts = Array.isArray(msg.upserts) ? msg.upserts : [];
          const deletes = Array.isArray(msg.deletes) ? msg.deletes : [];
          const orderIds = Array.isArray(msg.orderIds) ? msg.orderIds : undefined;

          room.objects = applyIdempotentDelta(room.objects, upserts, deletes, orderIds);
          if (Array.isArray(msg.layers) && msg.layers.length > 0) {
            room.layers = msg.layers;
          }
          if (msg.artboard) {
            room.artboard = msg.artboard;
          }
          room.seq += 1;

          broadcastToRoom(
            room,
            {
              type: 'object:delta',
              roomId: boundRoomId,
              sourceClientId: boundClientId,
              seq: room.seq,
              upserts,
              deletes,
              orderIds,
              layers: msg.layers,
              artboard: msg.artboard,
            },
            boundClientId
          );
          return;
        }

        if (msg.type === 'cursor:moved') {
          const existingParticipant = room.participants.get(boundClientId);
          if (existingParticipant) {
            existingParticipant.cursorX = typeof msg.x === 'number' ? msg.x : null;
            existingParticipant.cursorY = typeof msg.y === 'number' ? msg.y : null;
            existingParticipant.selectedIds = Array.isArray(msg.selectedIds) ? msg.selectedIds.slice(0, 20) : [];
            existingParticipant.tool = String(msg.tool || 'select').slice(0, 32);
            existingParticipant.lastActiveAt = Date.now();
          }

          broadcastToRoom(
            room,
            {
              type: 'cursor:moved',
              roomId: boundRoomId,
              sourceClientId: boundClientId,
              x: typeof msg.x === 'number' ? msg.x : null,
              y: typeof msg.y === 'number' ? msg.y : null,
              selectedIds: Array.isArray(msg.selectedIds) ? msg.selectedIds.slice(0, 20) : [],
              tool: String(msg.tool || 'select').slice(0, 32),
            },
            boundClientId
          );
          return;
        }

        if (msg.type === 'sync:request') {
          ws.send(
            JSON.stringify({
              type: 'sync:full',
              roomId: boundRoomId,
              seq: room.seq,
              objects: room.objects,
              layers: room.layers,
              artboard: room.artboard,
              participants: [...room.participants.values()],
            } satisfies CollabServerMessage)
          );
          return;
        }

        if (msg.type === 'leave') {
          removeClientFromRoom(boundRoomId, boundClientId);
          boundRoomId = null;
          boundClientId = null;
        }
      } catch {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'error', message: 'Format pesan kolaborasi tidak valid.' } satisfies CollabServerMessage));
        }
      }
    });

    ws.on('close', () => {
      if (boundRoomId && boundClientId) {
        removeClientFromRoom(boundRoomId, boundClientId);
      }
    });
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`NAYSOFT VECTA server running on http://0.0.0.0:${PORT} (ws:/ws/collab)`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start NAYSOFT VECTA server:', err);
  process.exit(1);
});
