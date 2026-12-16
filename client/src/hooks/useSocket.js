import { useCallback, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { API_BASE } from '../services/api.js';

const SOCKET_URL = ((import.meta.env.VITE_SOCKET_URL || '').trim() || API_BASE).replace(
  /\/+$/,
  ''
);

export function useSocket({ enabled = true, connectionKey, onConnect } = {}) {
  const socketRef = useRef(null);
  const onConnectRef = useRef(onConnect);
  onConnectRef.current = onConnect;

  const [connected, setConnected] = useState(false);
  const [rttMs, setRttMs] = useState(null);

  useEffect(() => {
    if (!enabled) return undefined;
    const socket = io(SOCKET_URL || undefined, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 500,
      reconnectionDelayMax: 4000
    });
    socketRef.current = socket;

    const handleConnect = () => {
      setConnected(true);
      onConnectRef.current?.(socket);
    };

    const handleDisconnect = () => {
      setConnected(false);
    };

    const handleProbe = (_payload, ack) => {
      if (typeof ack === 'function') ack({ ok: true });
    };

    const handlePong = sentAt => {
      if (typeof sentAt === 'number') {
        setRttMs(Math.max(0, Math.round(Date.now() - sentAt)));
      }
    };

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('latency:probe', handleProbe);
    socket.on('pong', handlePong);

    const pingInterval = setInterval(() => {
      if (socket.connected) {
        socket.emit('ping', Date.now());
      }
    }, 15000);

    return () => {
      clearInterval(pingInterval);
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('latency:probe', handleProbe);
      socket.off('pong', handlePong);
      socket.disconnect();
      socketRef.current = null;
      setConnected(false);
    };
  }, [enabled, connectionKey]);

  const emitAck = useCallback((event, payload = {}, timeoutMs = 6000) => {
    const socket = socketRef.current;
    if (!socket || !socket.connected) {
      return Promise.reject(Object.assign(new Error('Socket not connected'), { code: 'DISCONNECTED' }));
    }
    return new Promise((resolve, reject) => {
      socket.timeout(timeoutMs).emit(event, payload, (err, res) => {
        if (err) {
          return reject(Object.assign(new Error('Request timed out'), { code: 'TIMEOUT' }));
        }
        if (res && res.success === false) {
          const code = res.error?.code || 'COMMAND_FAILED';
          return reject(Object.assign(new Error(code), { code }));
        }
        resolve(res?.data ?? res);
      });
    });
  }, []);

  return { socketRef, connected, rttMs, emitAck };
}
