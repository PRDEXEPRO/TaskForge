import { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { ProjectEvent } from '../api/types';

export type ConnectionState = 'connecting' | 'live' | 'offline';

/**
 * Projenin Socket.IO odasına katılır ve gelen her olayda `onEvent` çağırır.
 * Bileşen kaldırıldığında bağlantıyı kapatır. Geri çağırım ref'te tutulur;
 * böylece her render'da yeniden bağlanılmaz.
 */
export function useProjectRealtime(
  projectId: number,
  token: string | null,
  onEvent: (event: ProjectEvent) => void,
): ConnectionState {
  const [state, setState] = useState<ConnectionState>('connecting');
  const handler = useRef(onEvent);
  handler.current = onEvent;

  useEffect(() => {
    if (!token) return;
    const socket = io({ auth: { token }, transports: ['websocket', 'polling'] });

    socket.on('connect', () => {
      socket.emit('project:join', projectId, (ack: { ok: boolean }) => setState(ack.ok ? 'live' : 'offline'));
    });
    socket.on('disconnect', () => setState('offline'));
    socket.on('connect_error', () => setState('offline'));
    socket.on('project:event', (event: ProjectEvent) => handler.current(event));

    return () => {
      socket.emit('project:leave', projectId);
      socket.disconnect();
    };
  }, [projectId, token]);

  return state;
}
