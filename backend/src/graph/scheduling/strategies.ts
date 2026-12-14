import { DependencyGraph, GraphNode } from '../DependencyGraph';
import { topologicalOrder } from '../topology';
import { byDurationAsc, byPriorityDesc, KahnSchedulingStrategy, SchedulingStrategyType } from './SchedulingStrategy';

/** Hazır görevler arasında önce en yüksek öncelikli olanı seçer; eşitlikte kısa süreli olan öne geçer. */
export class PriorityFirstStrategy extends KahnSchedulingStrategy {
  readonly type = SchedulingStrategyType.PRIORITY;
  readonly label = 'Öncelik öncelikli';
  readonly description = 'Bağımlılıklara uyarak hazır görevlerden en yüksek öncelikliyi önce sıralar.';

  protected compare(a: GraphNode, b: GraphNode): number {
    return byPriorityDesc(a, b) || byDurationAsc(a, b);
  }
}

/**
 * En kısa işlem süresi (SPT) kuralı: hazır görevlerden en kısa süreliyi
 * önce seçer; ortalama tamamlanma süresini en aza indirir, hızlı kazanım sağlar.
 */
export class ShortestDurationFirstStrategy extends KahnSchedulingStrategy {
  readonly type = SchedulingStrategyType.SHORTEST_DURATION;
  readonly label = 'En kısa süre önce';
  readonly description = 'Hazır görevlerden en kısa sürecek olanı önce sıralar (SPT kuralı).';

  protected compare(a: GraphNode, b: GraphNode): number {
    return byDurationAsc(a, b) || byPriorityDesc(a, b);
  }
}

/**
 * Kritik yol öncelikli liste çizelgeleme.
 * Her görev için "kendisinden proje sonuna kadar en uzun yol" (rank) hesaplanır;
 * rank'i büyük olan görevler gecikirse proje gecikeceğinden önce sıralanır.
 */
export class CriticalPathFirstStrategy extends KahnSchedulingStrategy {
  readonly type = SchedulingStrategyType.CRITICAL_PATH;
  readonly label = 'Kritik yol önce';
  readonly description = 'Proje süresini belirleyen en uzun zincirdeki görevleri önce sıralar.';

  private rank = new Map<number, number>();

  protected prepare(graph: DependencyGraph): void {
    this.rank = new Map();
    const order = topologicalOrder(graph);
    for (let i = order.length - 1; i >= 0; i--) {
      const id = order[i];
      const longestTail = Math.max(0, ...graph.getSuccessors(id).map((s) => this.rank.get(s)!));
      this.rank.set(id, graph.getNode(id).durationHours + longestTail);
    }
  }

  protected compare(a: GraphNode, b: GraphNode): number {
    return this.rank.get(b.id)! - this.rank.get(a.id)! || byPriorityDesc(a, b);
  }
}
