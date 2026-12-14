import { TaskPriority, TaskStatus } from '../domain/enums';

/** Grafikteki bir düğüm: algoritmaların ihtiyaç duyduğu görev bilgisi. */
export interface GraphNode {
  id: number;
  title: string;
  durationHours: number;
  priority: TaskPriority;
  status: TaskStatus;
}

/**
 * Görev bağımlılıklarının yönlü graf (DAG) gösterimi.
 * Kenar yönü: ön koşul -> bağımlı görev ("önce bu, sonra şu").
 *
 * Komşuluk listeleri hem ardıl hem öncül yönünde tutulur; böylece ileri
 * ve geri geçişler (CPM) O(V+E) karmaşıklıkta yapılabilir.
 * Sınıf yalnızca graf yapısından sorumludur (SRP); döngü tespiti, sıralama
 * ve analiz ayrı sınıflardadır.
 */
export class DependencyGraph {
  private readonly nodes = new Map<number, GraphNode>();
  private readonly successors = new Map<number, Set<number>>();
  private readonly predecessors = new Map<number, Set<number>>();
  private edges = 0;

  addNode(node: GraphNode): void {
    if (this.nodes.has(node.id)) return;
    this.nodes.set(node.id, node);
    this.successors.set(node.id, new Set());
    this.predecessors.set(node.id, new Set());
  }

  /** `from` (ön koşul) -> `to` (bağımlı) kenarı ekler. */
  addEdge(from: number, to: number): void {
    const out = this.successors.get(from);
    const incoming = this.predecessors.get(to);
    if (!out || !incoming) {
      throw new Error(`Kenar eklenemedi: ${from} -> ${to} (düğüm bulunamadı)`);
    }
    if (out.has(to)) return;
    out.add(to);
    incoming.add(from);
    this.edges += 1;
  }

  hasNode(id: number): boolean {
    return this.nodes.has(id);
  }

  getNode(id: number): GraphNode {
    const node = this.nodes.get(id);
    if (!node) throw new Error(`Düğüm bulunamadı: ${id}`);
    return node;
  }

  getNodes(): GraphNode[] {
    return [...this.nodes.values()];
  }

  getNodeIds(): number[] {
    return [...this.nodes.keys()];
  }

  getSuccessors(id: number): number[] {
    return [...(this.successors.get(id) ?? [])];
  }

  getPredecessors(id: number): number[] {
    return [...(this.predecessors.get(id) ?? [])];
  }

  get size(): number {
    return this.nodes.size;
  }

  get edgeCount(): number {
    return this.edges;
  }

  /**
   * `from` düğümünden `to` düğümüne kenar yönünde bir yol varsa düğüm
   * listesini, yoksa `null` döndürür (BFS, en kısa yol).
   * Yeni bir kenarın döngü oluşturup oluşturmayacağını anlamak için kullanılır.
   */
  findPath(from: number, to: number): number[] | null {
    if (!this.hasNode(from) || !this.hasNode(to)) return null;
    if (from === to) return [from];

    const parent = new Map<number, number>();
    const visited = new Set<number>([from]);
    const queue: number[] = [from];

    for (let head = 0; head < queue.length; head++) {
      const current = queue[head];
      for (const next of this.successors.get(current) ?? []) {
        if (visited.has(next)) continue;
        visited.add(next);
        parent.set(next, current);
        if (next === to) return this.rebuildPath(parent, from, to);
        queue.push(next);
      }
    }
    return null;
  }

  private rebuildPath(parent: Map<number, number>, from: number, to: number): number[] {
    const path = [to];
    let cursor = to;
    while (cursor !== from) {
      cursor = parent.get(cursor)!;
      path.push(cursor);
    }
    return path.reverse();
  }
}
