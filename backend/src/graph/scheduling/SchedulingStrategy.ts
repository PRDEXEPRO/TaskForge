import { PRIORITY_WEIGHT, TaskStatus } from '../../domain/enums';
import { DependencyGraph, GraphNode } from '../DependencyGraph';
import { PriorityQueue } from '../PriorityQueue';

export enum SchedulingStrategyType {
  PRIORITY = 'PRIORITY',
  SHORTEST_DURATION = 'SHORTEST_DURATION',
  CRITICAL_PATH = 'CRITICAL_PATH',
}

export interface StrategyInfo {
  type: SchedulingStrategyType;
  label: string;
  description: string;
}

/**
 * Strategy (Strateji) deseni: "hazır görevlerden hangisi önce?" sorusunun
 * cevabı değiştirilebilir bir algoritmadır. Tüm stratejiler bağımlılıklara
 * uyan (topolojik) bir sıra üretir; yalnızca eşit derecede hazır görevler
 * arasındaki tercih farklıdır.
 */
export interface ISchedulingStrategy extends StrategyInfo {
  createOrder(graph: DependencyGraph): number[];
}

/** Tamamlanan ve süren işler sıranın başında yer alır; sıra gerçek ilerlemeyi yansıtır. */
const STATUS_RANK: Readonly<Record<TaskStatus, number>> = {
  [TaskStatus.DONE]: 0,
  [TaskStatus.IN_PROGRESS]: 1,
  [TaskStatus.TODO]: 2,
};

export const byPriorityDesc = (a: GraphNode, b: GraphNode): number =>
  PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority];

export const byDurationAsc = (a: GraphNode, b: GraphNode): number => a.durationHours - b.durationHours;

/**
 * Template Method (Şablon Metot) deseni.
 * Kahn algoritmasının iskeleti (giriş derecesi hesabı, hazır kuyruğu,
 * kenarların gevşetilmesi) burada sabittir. Alt sınıflar yalnızca
 * `compare` adımını (ve gerekirse `prepare` kancasını) tanımlar.
 * Karmaşıklık: O((V + E) log V).
 */
export abstract class KahnSchedulingStrategy implements ISchedulingStrategy {
  abstract readonly type: SchedulingStrategyType;
  abstract readonly label: string;
  abstract readonly description: string;

  createOrder(graph: DependencyGraph): number[] {
    this.prepare(graph);

    const inDegree = new Map<number, number>();
    const ready = new PriorityQueue<GraphNode>((a, b) => this.compareNodes(a, b));

    for (const node of graph.getNodes()) {
      const degree = graph.getPredecessors(node.id).length;
      inDegree.set(node.id, degree);
      if (degree === 0) ready.push(node);
    }

    const order: number[] = [];
    while (!ready.isEmpty()) {
      const node = ready.pop()!;
      order.push(node.id);
      for (const nextId of graph.getSuccessors(node.id)) {
        const remaining = inDegree.get(nextId)! - 1;
        inDegree.set(nextId, remaining);
        if (remaining === 0) ready.push(graph.getNode(nextId));
      }
    }

    if (order.length !== graph.size) {
      throw new Error('Graf döngü içerdiği için yürütme sırası oluşturulamaz.');
    }
    return order;
  }

  /** Kanca (hook): strateji sıralama öncesi ön hesaplama yapabilir. */
  protected prepare(_graph: DependencyGraph): void {
    /* varsayılan: hiçbir şey */
  }

  /** Değişen adım: negatif değer `a` görevinin önce seçileceğini belirtir. */
  protected abstract compare(a: GraphNode, b: GraphNode): number;

  private compareNodes(a: GraphNode, b: GraphNode): number {
    return (
      STATUS_RANK[a.status] - STATUS_RANK[b.status] ||
      this.compare(a, b) ||
      a.id - b.id // belirlenimci (deterministic) sonuç için son eşitlik bozucu
    );
  }
}
