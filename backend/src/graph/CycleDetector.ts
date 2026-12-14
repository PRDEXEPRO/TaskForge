import { DependencyGraph } from './DependencyGraph';

export interface CycleDetectionResult {
  hasCycle: boolean;
  /** Döngü varsa kenar yönünde düğüm yolu; ilk ve son eleman aynıdır (A, B, C, A). */
  cycle: number[];
}

const enum Color {
  /** Yığında; ziyareti sürüyor. */
  GRAY = 1,
  /** Tüm ardılları işlendi. */
  BLACK = 2,
}

interface Frame {
  id: number;
  successors: Iterator<number>;
}

/**
 * Üç renkli DFS ile döngü tespiti — O(V + E).
 * Gri (yığında olan) bir düğüme geri kenar bulunduğunda döngü vardır.
 * Derin graflarda çağrı yığını taşmasını önlemek için özyinelemesiz
 * (iteratif) yazılmıştır ve döngünün kendisini (yolunu) da döndürür.
 */
export class CycleDetector {
  detect(graph: DependencyGraph): CycleDetectionResult {
    const color = new Map<number, Color>();
    const parent = new Map<number, number>();

    for (const start of graph.getNodeIds()) {
      if (color.has(start)) continue;

      color.set(start, Color.GRAY);
      const stack: Frame[] = [{ id: start, successors: graph.getSuccessors(start)[Symbol.iterator]() }];

      while (stack.length > 0) {
        const top = stack[stack.length - 1];
        const next = top.successors.next();

        if (next.done) {
          color.set(top.id, Color.BLACK);
          stack.pop();
          continue;
        }

        const neighbor = next.value;
        const neighborColor = color.get(neighbor);

        if (neighborColor === undefined) {
          color.set(neighbor, Color.GRAY);
          parent.set(neighbor, top.id);
          stack.push({ id: neighbor, successors: graph.getSuccessors(neighbor)[Symbol.iterator]() });
        } else if (neighborColor === Color.GRAY) {
          return { hasCycle: true, cycle: this.extractCycle(parent, top.id, neighbor) };
        }
      }
    }

    return { hasCycle: false, cycle: [] };
  }

  /** `from -> to` geri kenarı ile kapanan döngüyü ebeveyn zincirinden çıkarır. */
  private extractCycle(parent: Map<number, number>, from: number, to: number): number[] {
    const path = [from];
    let cursor = from;
    while (cursor !== to) {
      cursor = parent.get(cursor)!;
      path.push(cursor);
    }
    path.reverse();
    path.push(to);
    return path;
  }
}
