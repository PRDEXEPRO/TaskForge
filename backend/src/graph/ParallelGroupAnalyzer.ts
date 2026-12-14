import { TaskStatus } from '../domain/enums';
import { DependencyGraph } from './DependencyGraph';
import { topologicalOrder } from './topology';

export interface ParallelGroup {
  /** 0'dan başlayan aşama numarası. */
  level: number;
  taskIds: number[];
  /** Aşamanın en uzun görevinin süresi: aşama paralel yürütülürse geçen süre. */
  durationHours: number;
}

export interface ReadinessResult {
  /** Şu anda paralel olarak başlatılabilecek görevler (TODO ve tüm ön koşulları DONE). */
  readyTaskIds: number[];
  /** Tamamlanmamış ön koşulu olduğu için bekleyen TODO görevler. */
  blockedTaskIds: number[];
}

/**
 * Paralel yürütülebilecek görevleri belirler.
 *
 * 1) Aşamalar (levels): bir görevin aşaması, öncüllerinin en büyük
 *    aşamasının bir fazlasıdır. Aynı aşamadaki görevler arasında yol
 *    bulunamaz; dolayısıyla aynı anda yürütülebilirler.
 * 2) Hazırlık (readiness): mevcut ilerlemeye göre hemen başlanabilecek işler.
 */
export class ParallelGroupAnalyzer {
  groupByLevel(graph: DependencyGraph): ParallelGroup[] {
    const level = new Map<number, number>();
    for (const id of topologicalOrder(graph)) {
      const predecessorLevels = graph.getPredecessors(id).map((p) => level.get(p)!);
      level.set(id, predecessorLevels.length === 0 ? 0 : Math.max(...predecessorLevels) + 1);
    }

    const groups: ParallelGroup[] = [];
    for (const [id, lvl] of level) {
      groups[lvl] ??= { level: lvl, taskIds: [], durationHours: 0 };
      groups[lvl].taskIds.push(id);
      groups[lvl].durationHours = Math.max(groups[lvl].durationHours, graph.getNode(id).durationHours);
    }
    return groups;
  }

  findReadiness(graph: DependencyGraph): ReadinessResult {
    const readyTaskIds: number[] = [];
    const blockedTaskIds: number[] = [];

    for (const node of graph.getNodes()) {
      if (node.status !== TaskStatus.TODO) continue;
      const allPrerequisitesDone = graph
        .getPredecessors(node.id)
        .every((p) => graph.getNode(p).status === TaskStatus.DONE);
      (allPrerequisitesDone ? readyTaskIds : blockedTaskIds).push(node.id);
    }
    return { readyTaskIds, blockedTaskIds };
  }
}
