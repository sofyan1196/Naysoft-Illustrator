import {
  CollabClientMessage,
  CollabParticipant,
  CollabServerMessage,
  pickCollabColor,
  sanitizeRoomId,
} from './collabSync';
import type { ArtboardItem, VectorLayer, VectorObject } from './types';

export type CollabConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'reconnecting';

export interface CollabSessionCallbacks {
  onStatusChange: (status: CollabConnectionStatus) => void;
  onFullSync: (payload: {
    roomId: string;
    seq: number;
    objects: VectorObject[];
    layers: VectorLayer[];
    artboard: ArtboardItem | null;
    participants: CollabParticipant[];
  }) => void;
  onRemoteDelta: (payload: {
    roomId: string;
    sourceClientId: string;
    seq: number;
    upserts: VectorObject[];
    deletes: string[];
    orderIds?: string[];
    layers?: VectorLayer[];
    artboard?: ArtboardItem;
  }) => void;
  onParticipantsChange: (participants: CollabParticipant[]) => void;
  onRemoteCursor: (payload: {
    clientId: string;
    x: number | null;
    y: number | null;
    selectedIds: string[];
    tool: string;
  }) => void;
  onError?: (message: string) => void;
}

export class CollabSessionClient {
  readonly clientId: string;
  readonly roomId: string;
  readonly userId: string;
  readonly displayName: string;
  readonly color: string;

  private ws: WebSocket | null = null;
  private callbacks: CollabSessionCallbacks;
  private intentionallyClosed = false;
  private reconnectAttempt = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private pendingDeltas: CollabClientMessage[] = [];
  private initialSnapshot?: {
    objects: VectorObject[];
    layers: VectorLayer[];
    artboard: ArtboardItem;
  };
  private participantsMap = new Map<string, CollabParticipant>();
  private lastCursorEmitAt = 0;
  private pendingCursorMsg: CollabClientMessage | null = null;
  private cursorThrottleTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(opts: {
    roomId: string;
    userId: string;
    displayName: string;
    initialSnapshot?: {
      objects: VectorObject[];
      layers: VectorLayer[];
      artboard: ArtboardItem;
    };
    callbacks: CollabSessionCallbacks;
  }) {
    this.roomId = sanitizeRoomId(opts.roomId);
    this.userId = opts.userId;
    this.displayName = opts.displayName || 'Desainer Tamu';
    this.clientId = `cli_${Math.random().toString(36).slice(2, 10)}`;
    this.color = pickCollabColor(opts.userId || this.clientId);
    this.initialSnapshot = opts.initialSnapshot;
    this.callbacks = opts.callbacks;
  }

  connect(): void {
    if (typeof window === 'undefined') return;
    this.intentionallyClosed = false;
    this.openSocket(false);
  }

  private openSocket(isReconnect: boolean): void {
    this.callbacks.onStatusChange(isReconnect ? 'reconnecting' : 'connecting');
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${proto}//${window.location.host}/ws/collab`;

    try {
      const socket = new WebSocket(wsUrl);
      this.ws = socket;

      socket.onopen = () => {
        this.reconnectAttempt = 0;
        this.callbacks.onStatusChange('connected');
        const joinMsg: CollabClientMessage = {
          type: 'join',
          roomId: this.roomId,
          clientId: this.clientId,
          userId: this.userId,
          displayName: this.displayName,
          color: this.color,
          initialSnapshot: isReconnect ? undefined : this.initialSnapshot,
        };
        socket.send(JSON.stringify(joinMsg));

        if (isReconnect) {
          socket.send(JSON.stringify({ type: 'sync:request', roomId: this.roomId } satisfies CollabClientMessage));
        }

        // Flush queued deltas recorded while disconnected
        while (this.pendingDeltas.length > 0 && socket.readyState === WebSocket.OPEN) {
          const queued = this.pendingDeltas.shift();
          if (queued) socket.send(JSON.stringify(queued));
        }
      };

      socket.onmessage = (ev) => {
        try {
          const msg = JSON.parse(String(ev.data)) as CollabServerMessage;
          this.handleServerMessage(msg);
        } catch {
          // Ignore malformed frame
        }
      };

      socket.onerror = () => {
        this.callbacks.onError?.('Koneksi WebSocket kolaborasi terganggu.');
      };

      socket.onclose = () => {
        this.ws = null;
        if (this.intentionallyClosed) {
          this.callbacks.onStatusChange('disconnected');
          return;
        }
        this.scheduleReconnect();
      };
    } catch {
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect(): void {
    if (this.intentionallyClosed) return;
    this.callbacks.onStatusChange('reconnecting');
    const delayMs = Math.min(10000, 1000 * Math.pow(2, this.reconnectAttempt));
    this.reconnectAttempt++;
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.reconnectTimer = setTimeout(() => {
      this.openSocket(true);
    }, delayMs);
  }

  private handleServerMessage(msg: CollabServerMessage): void {
    switch (msg.type) {
      case 'sync:full': {
        this.participantsMap.clear();
        for (const p of msg.participants) {
          this.participantsMap.set(p.clientId, p);
        }
        this.callbacks.onParticipantsChange(msg.participants);
        this.callbacks.onFullSync({
          roomId: msg.roomId,
          seq: msg.seq,
          objects: msg.objects,
          layers: msg.layers,
          artboard: msg.artboard,
          participants: msg.participants,
        });
        break;
      }
      case 'object:delta': {
        if (msg.sourceClientId === this.clientId) return;
        this.callbacks.onRemoteDelta({
          roomId: msg.roomId,
          sourceClientId: msg.sourceClientId,
          seq: msg.seq,
          upserts: msg.upserts,
          deletes: msg.deletes,
          orderIds: msg.orderIds,
          layers: msg.layers,
          artboard: msg.artboard,
        });
        break;
      }
      case 'user:joined': {
        this.participantsMap.clear();
        for (const p of msg.participants) {
          this.participantsMap.set(p.clientId, p);
        }
        this.callbacks.onParticipantsChange(msg.participants);
        break;
      }
      case 'user:left': {
        this.participantsMap.delete(msg.clientId);
        this.callbacks.onParticipantsChange(msg.participants);
        break;
      }
      case 'cursor:moved': {
        if (msg.sourceClientId === this.clientId) return;
        const existing = this.participantsMap.get(msg.sourceClientId);
        if (existing) {
          this.participantsMap.set(msg.sourceClientId, {
            ...existing,
            cursorX: msg.x,
            cursorY: msg.y,
            selectedIds: msg.selectedIds,
            tool: msg.tool,
            lastActiveAt: Date.now(),
          });
          this.callbacks.onParticipantsChange([...this.participantsMap.values()]);
        }
        this.callbacks.onRemoteCursor({
          clientId: msg.sourceClientId,
          x: msg.x,
          y: msg.y,
          selectedIds: msg.selectedIds,
          tool: msg.tool,
        });
        break;
      }
      case 'error': {
        this.callbacks.onError?.(msg.message);
        break;
      }
    }
  }

  sendDelta(payload: {
    upserts: VectorObject[];
    deletes: string[];
    orderIds?: string[];
    layers?: VectorLayer[];
    artboard?: ArtboardItem;
  }): void {
    const msg: CollabClientMessage = {
      type: 'object:delta',
      roomId: this.roomId,
      clientId: this.clientId,
      upserts: payload.upserts,
      deletes: payload.deletes,
      orderIds: payload.orderIds,
      layers: payload.layers,
      artboard: payload.artboard,
    };

    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    } else if (!this.intentionallyClosed) {
      this.pendingDeltas.push(msg);
      if (this.pendingDeltas.length > 64) {
        this.pendingDeltas.shift();
      }
    }
  }

  sendCursor(x: number | null, y: number | null, selectedIds: string[], tool: string): void {
    const msg: CollabClientMessage = {
      type: 'cursor:moved',
      roomId: this.roomId,
      clientId: this.clientId,
      x,
      y,
      selectedIds: selectedIds.slice(0, 20),
      tool,
    };

    const now = Date.now();
    const elapsed = now - this.lastCursorEmitAt;
    if (elapsed >= 50) {
      this.lastCursorEmitAt = now;
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify(msg));
      }
      return;
    }

    this.pendingCursorMsg = msg;
    if (!this.cursorThrottleTimer) {
      this.cursorThrottleTimer = setTimeout(() => {
        this.cursorThrottleTimer = null;
        if (this.pendingCursorMsg && this.ws && this.ws.readyState === WebSocket.OPEN) {
          this.lastCursorEmitAt = Date.now();
          this.ws.send(JSON.stringify(this.pendingCursorMsg));
        }
        this.pendingCursorMsg = null;
      }, 50 - elapsed);
    }
  }

  disconnect(): void {
    this.intentionallyClosed = true;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.cursorThrottleTimer) {
      clearTimeout(this.cursorThrottleTimer);
      this.cursorThrottleTimer = null;
    }
    if (this.ws) {
      if (this.ws.readyState === WebSocket.OPEN) {
        try {
          this.ws.send(
            JSON.stringify({
              type: 'leave',
              roomId: this.roomId,
              clientId: this.clientId,
            } satisfies CollabClientMessage)
          );
        } catch {
          // Ignore send error during close
        }
      }
      this.ws.close();
      this.ws = null;
    }
    this.callbacks.onStatusChange('disconnected');
  }
}
