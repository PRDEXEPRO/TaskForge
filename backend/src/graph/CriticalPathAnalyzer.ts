import { DependencyGraph, GraphNode } from './DependencyGraph';
import { topologicalOrder } from './topology';

export interface TaskTiming {
  taskId: number;
  earliestStart: number;
  earliestFinish: number;
  latestStart: number;
  latestFinish: number;
  /** Projeyi geciktirmeden görevin kayabileceği süre (bolluk). */
  slack: number;
  isCritical: boolean;
}

export interface CriticalPathResult {
  /** Sınırsız paralellikte projenin en kısa toplam süresi. */
  projectDurationHours: number;
  criticalPath: number[];
  timings: TaskTiming[];
}

export type DurationSelector = (node: GraphNode) => number;

const EPSILON = 1e-9;
const round = (value: number): number => Math.round(value * 100) / 100;

/**
 * Kritik Yol Yöntemi (CPM).
 * İleri geçiş: ES = max(öncüllerin EF), EF = ES + süre.
 * Geri geçiş:  LF = min(ardılların LS), LS = LF - süre.
 * Bolluğu 0 olan görevler kritiktir; herhangi birinin gecikmesi projeyi geciktirir.
 * Karmaşıklık: O(V + E).
 */
export class CriticalPathAnalyzer {
  analyze(
    graph: DependencyGraph,
    durationOf: DurationSelector = (node) => node.durationHours,
  ): CriticalPathResult {
    if (graph.size === 0) {
      return { projectDurationHours: 0, criticalPath: [], timings: [] };
    }

    const order = topologicalOrder(graph);
    const es = new Map<number, number>();
    const ef = new Map<number, number>();
    const ls = new Map<number, number>();
    const lf = new Map<number, number>();

    for (const id of order) {
      const start = Math.max(0, ...graph.getPredecessors(id).map((p) => ef.get(p)!));
      es.set(id, start);
      ef.set(id, start + durationOf(graph.getNode(id)));
    }

    const projectDuration = Math.max(...ef.values());

    for (let i = order.length - 1; i >= 0; i--) {
      const id = order[i];
      const successors = graph.getSuccessors(id);
      const finish = successors.length === 0 ? projectDuration : Math.min(...successors.map((s) => ls.get(s)!));
      lf.set(id, finish);
      ls.set(id, finish - durationOf(graph.getNode(id)));
    }

    const timings: TaskTiming[] = order.map((id) => {
      const slack = ls.get(id)! - es.get(id)!;
      return {
        taskId: id,
        earliestStart: round(es.get(id)!),
        earliestFinish: round(ef.get(id)!),
        latestStart: round(ls.get(id)!),
        latestFinish: round(lf.get(id)!),
        slack: round(slack),
        isCritical: Math.abs(slack) < EPSILON,
      };
    });

    return {
      projectDurationHours: round(projectDuration),
      criticalPath: this.traceCriticalPath(graph, es, ef, projectDuration),
      timings,
    };
  }

  /** Proje sonunda biten kritik görevden başlayarak kritik öncüller boyunca geriye yürür. */
  private traceCriticalPath(
    graph: DependencyGraph,
    es: Map<number, number>,
    ef: Map<number, number>,
    projectDuration: number,
  ): number[] {
    const isTight = (a: number, b: number) => Math.abs(a - b) < EPSILON;
    let current = [...ef.entries()]
      .filter(([, finish]) => isTight(finish, projectDuration))
      .map(([id]) => id)
      .sort((a, b) => a - b)[0];

    const path = [current];
    for (;;) {
      const previous = graph
        .getPredecessors(current)
        .filter((p) => isTight(ef.get(p)!, es.get(current)!))
        .sort((a, b) => a - b)[0];
      if (previous === undefined) break;
      path.push(previous);
      current = previous;
    }
    return path.reverse();
  }
}
