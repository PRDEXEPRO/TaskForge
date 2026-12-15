import { Server, Socket } from 'socket.io';
import { Permission } from '../../domain/access/permissions';
import { AppError } from '../../domain/errors';
import { DomainEvent, DomainEventType, EventSubscriber } from '../../domain/events';
import { ProjectAccessPolicy } from '../../services/ProjectAccessPolicy';
import { AuthUser, ITokenService } from '../security/security';

export const SocketEvents = {
  JOIN: 'project:join',
  LEAVE: 'project:leave',
  PROJECT_EVENT: 'project:event',
} as const;

type Ack = (response: { ok: boolean; error?: string }) => void;

interface SocketData {
  user: AuthUser;
}

const roomOf = (projectId: number) => `project:${projectId}`;

/**
 * Gerçek zamanlı güncellemeler — Observer deseninin birinci gözlemcisi.
 *
 * - Bağlantı el sıkışmasında JWT doğrulanır.
 * - İstemci bir projeye katılmak istediğinde ProjectAccessPolicy ile
 *   PROJECT_VIEW yetkisi denetlenir (görüntüleyici dahil her proje rolü,
 *   sistem yöneticisi ise her proje) ve projeye özel odaya (room) alınır.
 * - Olay yolundan gelen her alan olayı yalnızca ilgili projenin odasına
 *   yayınlanır; böylece kullanıcılar başka projelerin verisini göremez.
 */
export class SocketGateway implements EventSubscriber {
  constructor(
    private readonly io: Server,
    private readonly tokens: ITokenService,
    private readonly access: ProjectAccessPolicy,
  ) {}

  attach(): void {
    this.io.use((socket, next) => {
      try {
        const token = String(socket.handshake.auth?.token ?? '');
        (socket.data as SocketData).user = this.tokens.verify(token);
        next();
      } catch (error) {
        next(error instanceof Error ? error : new Error('Kimlik doğrulanamadı.'));
      }
    });

    this.io.on('connection', (socket) => this.registerHandlers(socket));
  }

  handle(event: DomainEvent): void {
    const room = roomOf(event.projectId);
    this.io.to(room).emit(SocketEvents.PROJECT_EVENT, {
      type: event.type,
      projectId: event.projectId,
      actor: event.actor,
      message: event.message,
      payload: event.payload,
      occurredAt: event.occurredAt.toISOString(),
    });

    if (event.type === DomainEventType.MEMBER_REMOVED) {
      void this.evict(room, (event.payload as { userId: number }).userId);
    }
    if (event.type === DomainEventType.PROJECT_DELETED) {
      this.io.in(room).socketsLeave(room);
    }
  }

  private registerHandlers(socket: Socket): void {
    const user = (socket.data as SocketData).user;

    socket.on(SocketEvents.JOIN, async (projectId: unknown, ack?: Ack) => {
      try {
        const id = Number(projectId);
        await this.access.authorize(id, user.id, Permission.PROJECT_VIEW);
        await socket.join(roomOf(id));
        ack?.({ ok: true });
      } catch (error) {
        ack?.({ ok: false, error: error instanceof AppError ? error.message : 'Projeye katılınamadı.' });
      }
    });

    socket.on(SocketEvents.LEAVE, async (projectId: unknown, ack?: Ack) => {
      await socket.leave(roomOf(Number(projectId)));
      ack?.({ ok: true });
    });
  }

  /** Projeden çıkarılan kullanıcının bağlantılarını odadan çıkarır. */
  private async evict(room: string, userId: number): Promise<void> {
    const sockets = await this.io.in(room).fetchSockets();
    for (const socket of sockets) {
      if ((socket.data as SocketData).user?.id === userId) socket.leave(room);
    }
  }
}
