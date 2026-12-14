import { TaskStatus } from '../domain/enums';
import { ConflictError, CycleDetectedError, ValidationError } from '../domain/errors';
import { DependencyCandidate, DependencyRule } from './DependencyRule';

/** Bir görev kendisine bağımlı olamaz (1 düğümlü döngü). */
export class SelfDependencyRule extends DependencyRule {
  protected check({ task, dependsOn }: DependencyCandidate): void {
    if (task.id === dependsOn.id) {
      throw new ValidationError('Bir görev kendisine bağımlı olamaz.');
    }
  }
}

/** Bağımlılığın iki ucu da aynı projeye ait olmalıdır. */
export class SameProjectRule extends DependencyRule {
  protected check({ projectId, task, dependsOn }: DependencyCandidate): void {
    if (task.projectId !== projectId || dependsOn.projectId !== projectId) {
      throw new ValidationError('Yalnızca aynı projedeki görevler arasında bağımlılık tanımlanabilir.');
    }
  }
}

/** Aynı bağımlılık ikinci kez eklenemez. */
export class DuplicateDependencyRule extends DependencyRule {
  protected check({ task, dependsOn, existingDependencies }: DependencyCandidate): void {
    const exists = existingDependencies.some(
      (d) => d.taskId === task.id && d.dependsOnTaskId === dependsOn.id,
    );
    if (exists) {
      throw new ConflictError(`"${task.title}" zaten "${dependsOn.title}" görevine bağımlı.`);
    }
  }
}

/**
 * Başlamış/tamamlanmış bir görev, henüz tamamlanmamış bir göreve bağımlı
 * yapılamaz; aksi halde "aktif görevin tüm ön koşulları tamamdır"
 * değişmezi bozulur.
 */
export class StatusConsistencyRule extends DependencyRule {
  protected check({ task, dependsOn }: DependencyCandidate): void {
    if (task.status !== TaskStatus.TODO && dependsOn.status !== TaskStatus.DONE) {
      throw new ConflictError(
        `"${task.title}" zaten başlamış veya tamamlanmış; tamamlanmamış "${dependsOn.title}" görevine bağımlı yapılamaz.`,
      );
    }
  }
}

/**
 * Yeni kenar (dependsOn -> task) ancak grafikte zaten task'tan dependsOn'a
 * bir yol varsa döngü oluşturur. Bu yol bulunursa döngü, kullanıcıya
 * gösterilmek üzere görev başlıklarıyla birlikte raporlanır.
 */
export class CycleRule extends DependencyRule {
  protected check({ task, dependsOn, graph }: DependencyCandidate): void {
    const path = graph.findPath(task.id, dependsOn.id);
    if (!path) return;

    const cycleIds = [dependsOn.id, ...path];
    throw new CycleDetectedError(cycleIds.map((id) => ({ id, title: graph.getNode(id).title })));
  }
}
