import { DependencyGraph } from './DependencyGraph';

/**
 * Temel topolojik sıra (Kahn, kimlik sırasıyla belirlenimci).
 * Analiz sınıflarının (CPM, paralel gruplar, kritik yol stratejisi) ortak
 * ihtiyacıdır; tek yerde tanımlanarak tekrar önlenir (DRY).
 * Graf döngü içeriyorsa hata fırlatır — çağıranlar önce CycleDetector kullanır.
 */
export function topologicalOrder(graph: DependencyGraph): number[] {
  const inDegree = new Map<number, number>();
  const ready: number[] = [];

  for (const id of graph.getNodeIds()) {
    const degree = graph.getPredecessors(id).length;
    inDegree.set(id, degree);
    if (degree === 0) ready.push(id);
  }
  ready.sort((a, b) => a - b);

  const order: number[] = [];
  for (let head = 0; head < ready.length; head++) {
    const id = ready[head];
    order.push(id);
    for (const next of graph.getSuccessors(id)) {
      const remaining = inDegree.get(next)! - 1;
      inDegree.set(next, remaining);
      if (remaining === 0) ready.push(next);
    }
  }

  if (order.length !== graph.size) {
    throw new Error('Graf döngü içerdiği için topolojik sıralama yapılamaz.');
  }
  return order;
}
