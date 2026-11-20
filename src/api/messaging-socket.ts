// Mirrors veterinary-clinic-web/src/api/messaging-socket.ts. Differences: the
// server origin comes from API_BASE_URL, and only the websocket transport is
// used (long-polling has no benefit in React Native).
import { io, Socket } from 'socket.io-client';
import { API_EXTRA_HEADERS, SOCKET_PATH, SOCKET_SERVER_URL } from '@/config';
import { refreshAccessToken } from './client';
import { tokenStore } from './token-store';

export { SOCKET_SERVER_URL };

let socket: Socket | null = null;

export function getMessagingSocket(): Socket {
  if (socket) return socket;

  const created = io(`${SOCKET_SERVER_URL}/messaging`, {
    path: SOCKET_PATH,
    transports: ['websocket'],
    extraHeaders: API_EXTRA_HEADERS,
    autoConnect: false,
    reconnection: true,
    reconnectionDelay: 1000,
    auth: (cb) => cb({ token: tokenStore.getAccessToken() }),
  });

  let refreshing = false;
  created.on('connect_error', (error) => {
    // The auth middleware rejects without retrying - refresh once, then reconnect.
    if (error.message === 'TOKEN_EXPIRED' && !refreshing && tokenStore.getRefreshToken()) {
      refreshing = true;
      refreshAccessToken()
        .then(() => created.connect())
        .catch(() => undefined)
        .finally(() => {
          refreshing = false;
        });
    }
  });

  socket = created;
  return created;
}

export function connectMessagingSocket(): Socket {
  const s = getMessagingSocket();
  if (!s.connected) s.connect();
  return s;
}

export function disconnectMessagingSocket() {
  socket?.disconnect();
  socket = null;
}

export interface SocketAck {
  ok: boolean;
  error?: string;
  [key: string]: unknown;
}

/** Emits an event and waits for the server ack, with a timeout so the UI never hangs offline. */
export function emitWithAck<T extends SocketAck = SocketAck>(
  event: string,
  payload: unknown,
  timeoutMs = 8000,
): Promise<T> {
  const s = getMessagingSocket();
  return new Promise((resolve) => {
    s.timeout(timeoutMs).emit(event, payload, (err: Error | null, response: T) => {
      if (err) resolve({ ok: false, error: 'Không kết nối được máy chủ' } as T);
      else resolve(response);
    });
  });
}
