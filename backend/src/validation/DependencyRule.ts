import { Dependency, Task } from '../domain/entities';
import { DependencyGraph } from '../graph/DependencyGraph';

/** Bir bağımlılık eklenmeden önce kuralların değerlendirdiği aday. */
export interface DependencyCandidate {
  projectId: number;
  /** Bağımlı görev (sonra yapılacak). */
  task: Task;
  /** Ön koşul görev (önce yapılacak). */
  dependsOn: Task;
  existingDependencies: Dependency[];
  /** Projenin mevcut bağımlılık grafı (yeni kenar henüz eklenmemiş). */
  graph: DependencyGraph;
}

/**
 * Chain of Responsibility (Sorumluluk Zinciri) deseni.
 * Her kural tek bir iş kuralını denetler (SRP). Kural geçerse adayı
 * zincirdeki sonraki kurala iletir; ihlal varsa uygun alan hatasını fırlatır.
 * Yeni kural eklemek mevcut kuralları değiştirmeyi gerektirmez (OCP).
 */
export abstract class DependencyRule {
  private next: DependencyRule | null = null;

  /** Sonraki halkayı bağlar ve onu döndürür: a.setNext(b).setNext(c) */
  setNext(rule: DependencyRule): DependencyRule {
    this.next = rule;
    return rule;
  }

  validate(candidate: DependencyCandidate): void {
    this.check(candidate);
    this.next?.validate(candidate);
  }

  protected abstract check(candidate: DependencyCandidate): void;
}
