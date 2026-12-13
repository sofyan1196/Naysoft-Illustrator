import express from 'express';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, WebSocket } from 'ws';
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

async function startServer(): Promise<void> {
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const app = express();
  const server = http.createServer(app);
  const PORT = Number(process.env.PORT || 3000);
  const isProd = process.env.NODE_ENV === 'production';

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'VektorAI Studio Collaboration Server',
      activeRooms: rooms.size,
      timestamp: Date.now(),
    });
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
    console.log(`VektorAI Studio server running on http://0.0.0.0:${PORT} (ws:/ws/collab)`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start VektorAI Studio server:', err);
  process.exit(1);
});
