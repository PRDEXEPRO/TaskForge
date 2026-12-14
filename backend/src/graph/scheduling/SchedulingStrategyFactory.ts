import { ValidationError } from '../../domain/errors';
import { ISchedulingStrategy, SchedulingStrategyType, StrategyInfo } from './SchedulingStrategy';
import { CriticalPathFirstStrategy, PriorityFirstStrategy, ShortestDurationFirstStrategy } from './strategies';

type StrategyCreator = () => ISchedulingStrategy;

/**
 * Factory (Fabrika) deseni — kayıt (registry) tabanlı.
 * İstemci (ScheduleService) somut strateji sınıflarını tanımaz; yalnızca
 * türünü ister. Yeni bir strateji eklemek için `register` çağrısı yeterlidir,
 * fabrikayı kullanan kod değişmez (OCP).
 * Strateji örnekleri her istekte yeniden üretilir: CriticalPathFirstStrategy
 * gibi ön hesaplama yapan stratejiler eşzamanlı isteklerde durum paylaşmaz.
 */
export class SchedulingStrategyFactory {
  private readonly creators = new Map<SchedulingStrategyType, StrategyCreator>();

  static withDefaults(): SchedulingStrategyFactory {
    return new SchedulingStrategyFactory()
      .register(SchedulingStrategyType.PRIORITY, () => new PriorityFirstStrategy())
      .register(SchedulingStrategyType.SHORTEST_DURATION, () => new ShortestDurationFirstStrategy())
      .register(SchedulingStrategyType.CRITICAL_PATH, () => new CriticalPathFirstStrategy());
  }

  register(type: SchedulingStrategyType, creator: StrategyCreator): this {
    this.creators.set(type, creator);
    return this;
  }

  create(type: SchedulingStrategyType): ISchedulingStrategy {
    const creator = this.creators.get(type);
    if (!creator) {
      throw new ValidationError(`Bilinmeyen sıralama stratejisi: ${type}`);
    }
    return creator();
  }

  listAvailable(): StrategyInfo[] {
    return [...this.creators.values()].map((create) => {
      const { type, label, description } = create();
      return { type, label, description };
    });
  }
}
