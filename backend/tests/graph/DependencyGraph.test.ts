import { describe, expect, it } from 'vitest';
import { CycleDetector } from '../../src/graph/CycleDetector';
import { topologicalOrder } from '../../src/graph/topology';
import { makeGraph, makeTask, respectsDependencies } from '../helpers';

const tasks = (n: number) => Array.from({ length: n }, (_, i) => makeTask(i + 1));

describe('DependencyGraph & Builder', () => {
  it('kenar yönünü ön koşuldan bağımlıya kurar', () => {
    const graph = makeGraph(tasks(2), [[2, 1]]); // 2, 1'e bağımlı
    expect(graph.getSuccessors(1)).toEqual([2]);
    expect(graph.getPredecessors(2)).toEqual([1]);
    expect(graph.edgeCount).toBe(1);
  });

  it('grafik dışındaki görevlere işaret eden kenarları atlar', () => {
    const graph = makeGraph(tasks(2), [[2, 1], [2, 99]]);
    expect(graph.edgeCount).toBe(1);
  });

  it('findPath en kısa yolu döndürür, yol yoksa null', () => {
    const graph = makeGraph(tasks(4), [[2, 1], [3, 2], [4, 1], [3, 4]]);
    expect(graph.findPath(1, 3)).toHaveLength(3);
    expect(graph.findPath(3, 1)).toBeNull();
  });
});

describe('CycleDetector', () => {
  const detector = new CycleDetector();

  it('döngüsüz grafta döngü bulmaz', () => {
    const result = detector.detect(makeGraph(tasks(4), [[2, 1], [3, 2], [4, 2]]));
    expect(result).toEqual({ hasCycle: false, cycle: [] });
  });

  it('üç düğümlü döngüyü yoluyla birlikte bulur', () => {
    // 1 -> 2 -> 3 -> 1
    const result = detector.detect(makeGraph(tasks(3), [[2, 1], [3, 2], [1, 3]]));
    expect(result.hasCycle).toBe(true);
    expect(result.cycle[0]).toBe(result.cycle[result.cycle.length - 1]);
    expect(new Set(result.cycle)).toEqual(new Set([1, 2, 3]));
    expect(result.cycle).toHaveLength(4);
  });

  it('döngünün yalnızca döngüye ait düğümleri içerdiğini doğrular', () => {
    // 1 -> 2 -> 3 -> 4 -> 2 (1 döngüde değil)
    const result = detector.detect(makeGraph(tasks(4), [[2, 1], [3, 2], [4, 3], [2, 4]]));
    expect(result.hasCycle).toBe(true);
    expect(result.cycle).not.toContain(1);
  });

  it('derin zincirlerde yığın taşması olmadan çalışır (özyinelemesiz)', () => {
    const n = 20000;
    const pairs: Array<[number, number]> = Array.from({ length: n - 1 }, (_, i) => [i + 2, i + 1]);
    expect(detector.detect(makeGraph(tasks(n), pairs)).hasCycle).toBe(false);
  });
});

describe('topologicalOrder', () => {
  it('bağımlılıklara uyan bir sıra üretir', () => {
    const pairs: Array<[number, number]> = [[3, 1], [3, 2], [4, 3], [5, 1]];
    const order = topologicalOrder(makeGraph(tasks(5), pairs));
    expect(order).toHaveLength(5);
    expect(respectsDependencies(order, pairs)).toBe(true);
  });

  it('döngülü grafta hata fırlatır', () => {
    expect(() => topologicalOrder(makeGraph(tasks(2), [[1, 2], [2, 1]]))).toThrow();
  });
});
