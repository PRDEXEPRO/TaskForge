/**
 * Observer (Gözlemci) deseni: alan olayları ve olay yolu.
 *
 * Servisler bir değişiklik yaptığında yalnızca `IEventPublisher.publish`
 * çağırır; olayı kimin dinlediğini (Socket.IO ağ geçidi, etkinlik günlüğü ...)
 * bilmez. Yeni bir tepki eklemek için servis koduna dokunmadan yeni bir
 * `EventSubscriber` kaydetmek yeterlidir (OCP, Low Coupling).
 */

export enum DomainEventType {
  PROJECT_UPDATED = 'project.updated',
  PROJECT_DELETED = 'project.deleted',
  MEMBER_ADDED = 'member.added',
  MEMBER_REMOVED = 'member.removed',
  MEMBER_ROLE_CHANGED = 'member.role_changed',
  TASK_CREATED = 'task.created',
  TASK_UPDATED = 'task.updated',
  TASK_DELETED = 'task.deleted',
  TASK_STATUS_CHANGED = 'task.status_changed',
  DEPENDENCY_ADDED = 'dependency.added',
  DEPENDENCY_REMOVED = 'dependency.removed',
}

export interface EventActor {
  id: number;
  name: string;
}

export interface DomainEvent<TPayload = unknown> {
  type: DomainEventType;
  projectId: number;
  actor: EventActor;
  /** İnsan tarafından okunabilir açıklama (etkinlik akışında gösterilir). */
  message: string;
  payload: TPayload;
  occurredAt: Date;
}

export function createEvent<TPayload>(
  type: DomainEventType,
  projectId: number,
  actor: EventActor,
  message: string,
  payload: TPayload,
): DomainEvent<TPayload> {
  return { type, projectId, actor, message, payload, occurredAt: new Date() };
}

/** Gözlemci arayüzü. */
export interface EventSubscriber {
  handle(event: DomainEvent): void | Promise<void>;
}

/** Servislerin bağımlı olduğu dar arayüz (ISP): yalnızca yayınlama. */
export interface IEventPublisher {
  publish(event: DomainEvent): void;
}

/** Bileşim kökünün (composition root) kullandığı tam arayüz. */
export interface IEventBus extends IEventPublisher {
  subscribe(subscriber: EventSubscriber): () => void;
}

export type ErrorReporter = (error: unknown, event: DomainEvent) => void;

/**
 * Süreç içi olay yolu (Subject).
 * Bir gözlemcinin hatası diğer gözlemcileri ve isteği yapan kullanıcıyı
 * etkilemez; hata yalnızca raporlanır.
 */
export class InMemoryEventBus implements IEventBus {
  private readonly subscribers = new Set<EventSubscriber>();

  constructor(
    private readonly reportError: ErrorReporter = (error, event) =>
      console.error(`[event-bus] "${event.type}" işlenirken hata:`, error),
  ) {}

  subscribe(subscriber: EventSubscriber): () => void {
    this.subscribers.add(subscriber);
    return () => this.subscribers.delete(subscriber);
  }

  publish(event: DomainEvent): void {
    for (const subscriber of this.subscribers) {
      try {
        Promise.resolve(subscriber.handle(event)).catch((error) => this.reportError(error, event));
      } catch (error) {
        this.reportError(error, event);
      }
    }
  }
}
