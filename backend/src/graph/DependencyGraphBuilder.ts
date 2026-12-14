import { Dependency, Task } from '../domain/entities';
import { DependencyGraph } from './DependencyGraph';

/**
 * Builder (Kurucu) deseni.
 * Görev ve bağımlılık kayıtlarından adım adım bir `DependencyGraph` üretir.
 * Grafın nasıl kurulduğu (düğümlerin önce eklenmesi, başka projeye ait
 * kenarların atlanması ...) tek yerde toplanır; istemciler yalnızca
 * akıcı (fluent) arayüzü kullanır.
 */
export class DependencyGraphBuilder {
  private tasks: Task[] = [];
  private dependencies: Array<Pick<Dependency, 'taskId' | 'dependsOnTaskId'>> = [];

  withTasks(tasks: Task[]): this {
    this.tasks = [...this.tasks, ...tasks];
    return this;
  }

  withDependencies(dependencies: Array<Pick<Dependency, 'taskId' | 'dependsOnTaskId'>>): this {
    this.dependencies = [...this.dependencies, ...dependencies];
    return this;
  }

  build(): DependencyGraph {
    const graph = new DependencyGraph();
    for (const task of this.tasks) {
      graph.addNode({
        id: task.id,
        title: task.title,
        durationHours: task.durationHours,
        priority: task.priority,
        status: task.status,
      });
    }
    for (const dep of this.dependencies) {
      // Graf yalnızca verilen görev kümesini kapsar; dışarıya işaret eden kenarlar atlanır.
      if (graph.hasNode(dep.dependsOnTaskId) && graph.hasNode(dep.taskId)) {
        graph.addEdge(dep.dependsOnTaskId, dep.taskId);
      }
    }
    return graph;
  }

  /** Kısayol: tek çağrıda graf üretir. */
  static from(tasks: Task[], dependencies: Dependency[]): DependencyGraph {
    return new DependencyGraphBuilder().withTasks(tasks).withDependencies(dependencies).build();
  }
}
