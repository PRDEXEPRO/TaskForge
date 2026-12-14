import { Dependency, Task } from '../src/domain/entities';
import { TaskPriority, TaskStatus } from '../src/domain/enums';
import { DependencyGraph } from '../src/graph/DependencyGraph';
import { DependencyGraphBuilder } from '../src/graph/DependencyGraphBuilder';

export function makeTask(id: number, overrides: Partial<Task> = {}): Task {
  const now = new Date('2026-01-01T00:00:00Z');
  return {
    id,
    projectId: 1,
    title: `T${id}`,
    description: null,
    priority: TaskPriority.MEDIUM,
    durationHours: 1,
    status: TaskStatus.TODO,
    completedAt: null,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

/** [bağımlı, önkoşul] çiftlerinden bağımlılık kayıtları üretir. */
export function makeDependencies(pairs: Array<[number, number]>): Dependency[] {
  return pairs.map(([taskId, dependsOnTaskId], i) => ({
    id: 1000 + i,
    projectId: 1,
    taskId,
    dependsOnTaskId,
    createdAt: new Date(),
  }));
}

export function makeGraph(tasks: Task[], pairs: Array<[number, number]>): DependencyGraph {
  return DependencyGraphBuilder.from(tasks, makeDependencies(pairs));
}

/** Sıranın tüm bağımlılıklara uyduğunu doğrular: her ön koşul bağımlısından önce gelir. */
export function respectsDependencies(order: number[], pairs: Array<[number, number]>): boolean {
  const position = new Map(order.map((id, i) => [id, i]));
  return pairs.every(([task, prerequisite]) => position.get(prerequisite)! < position.get(task)!);
}
