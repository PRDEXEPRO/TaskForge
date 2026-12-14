import { ActivityLog } from '../domain/entities';
import { DomainEvent, DomainEventType, EventSubscriber } from '../domain/events';
import { IActivityLogRepository } from '../repositories/interfaces';

/**
 * Etkinlik günlüğü: Observer deseninin ikinci gözlemcisi.
 * Olay yolundan gelen her alan olayını kalıcı olarak kaydeder ve projenin
 * son etkinliklerini listeler. Servisler bu sınıfı hiç tanımaz.
 */
export class ActivityService implements EventSubscriber {
  constructor(private readonly activities: IActivityLogRepository) {}

  async handle(event: DomainEvent): Promise<void> {
    // Silinen projenin günlüğü de silindiği için kaydedilecek yer yok.
    if (event.type === DomainEventType.PROJECT_DELETED) return;

    await this.activities.create({
      projectId: event.projectId,
      userId: event.actor.id,
      type: event.type,
      message: event.message,
    });
  }

  listRecent(projectId: number, limit = 30): Promise<ActivityLog[]> {
    return this.activities.findRecentByProject(projectId, limit);
  }
}
