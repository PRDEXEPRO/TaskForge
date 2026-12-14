import { describe, expect, it } from 'vitest';
import { TaskPriority, TaskStatus } from '../../src/domain/enums';
import { ValidationError } from '../../src/domain/errors';
import { PriorityQueue } from '../../src/graph/PriorityQueue';
import { SchedulingStrategyType } from '../../src/graph/scheduling/SchedulingStrategy';
import { SchedulingStrategyFactory } from '../../src/graph/scheduling/SchedulingStrategyFactory';
import {
  CriticalPathFirstStrategy,
  PriorityFirstStrategy,
  ShortestDurationFirstStrategy,
} from '../../src/graph/scheduling/strategies';
import { makeGraph, makeTask, respectsDependencies } from '../helpers';

describe('PriorityQueue', () => {
  it('karşılaştırıcıya göre sıralı çıkarır', () => {
    const queue = new PriorityQueue<number>((a, b) => a - b);
    [5, 1, 4, 2, 3, 0].forEach((n) => queue.push(n));
    const out: number[] = [];
    while (!queue.isEmpty()) out.push(queue.pop()!);
    expect(out).toEqual([0, 1, 2, 3, 4, 5]);
  });
});

describe('Sıralama stratejileri', () => {
  // 1 (LOW, 1s) ve 2 (CRITICAL, 5s) bağımsız; 3 ikisine de bağımlı.
  const tasks = [
    makeTask(1, { priority: TaskPriority.LOW, durationHours: 1 }),
    makeTask(2, { priority: TaskPriority.CRITICAL, durationHours: 5 }),
    makeTask(3, { priority: TaskPriority.MEDIUM, durationHours: 2 }),
  ];
  const pairs: Array<[number, number]> = [[3, 1], [3, 2]];

  it('PriorityFirst: hazır görevlerden yüksek öncelikliyi önce seçer', () => {
    expect(new PriorityFirstStrategy().createOrder(makeGraph(tasks, pairs))).toEqual([2, 1, 3]);
  });

  it('ShortestDurationFirst: hazır görevlerden kısa süreliyi önce seçer', () => {
    expect(new ShortestDurationFirstStrategy().createOrder(makeGraph(tasks, pairs))).toEqual([1, 2, 3]);
  });

  it('CriticalPathFirst: proje sonuna en uzun zinciri olan görevleri önce seçer', () => {
    // 1 (1s) -> 4 (10s) zinciri (rank 11 ve 10), 2 (CRITICAL, 3s) tek başına (rank 3).
    const t = [
      makeTask(1, { durationHours: 1, priority: TaskPriority.LOW }),
      makeTask(2, { durationHours: 3, priority: TaskPriority.CRITICAL }),
      makeTask(4, { durationHours: 10 }),
    ];
    expect(new CriticalPathFirstStrategy().createOrder(makeGraph(t, [[4, 1]]))).toEqual([1, 4, 2]);
    // Aynı grafta öncelik stratejisi kritik görevi öne alır:
    expect(new PriorityFirstStrategy().createOrder(makeGraph(t, [[4, 1]]))).toEqual([2, 1, 4]);
  });

  it('tamamlanmış görevleri sıranın başına koyar', () => {
    const t = [
      makeTask(1, { priority: TaskPriority.CRITICAL }),
      makeTask(2, { priority: TaskPriority.LOW, status: TaskStatus.DONE }),
    ];
    expect(new PriorityFirstStrategy().createOrder(makeGraph(t, []))).toEqual([2, 1]);
  });

  it('her strateji tüm bağımlılıklara uyar', () => {
    const many = Array.from({ length: 30 }, (_, i) =>
      makeTask(i + 1, {
        durationHours: ((i * 7) % 11) + 1,
        priority: Object.values(TaskPriority)[i % 4],
      }),
    );
    const manyPairs: Array<[number, number]> = [];
    for (let i = 2; i <= 30; i++) {
      manyPairs.push([i, Math.max(1, i - 3)]);
      if (i % 5 === 0) manyPairs.push([i, 1]);
    }
    for (const type of Object.values(SchedulingStrategyType)) {
      const order = SchedulingStrategyFactory.withDefaults().create(type).createOrder(makeGraph(many, manyPairs));
      expect(order).toHaveLength(30);
      expect(respectsDependencies(order, manyPairs)).toBe(true);
    }
  });

  it('döngülü grafta sıra üretmeyi reddeder', () => {
    const graph = makeGraph([makeTask(1), makeTask(2)], [[1, 2], [2, 1]]);
    expect(() => new PriorityFirstStrategy().createOrder(graph)).toThrow();
  });
});

describe('SchedulingStrategyFactory', () => {
  it('kayıtlı tüm stratejileri listeler', () => {
    const types = SchedulingStrategyFactory.withDefaults()
      .listAvailable()
      .map((s) => s.type);
    expect(types).toEqual(Object.values(SchedulingStrategyType));
  });

  it('kayıtlı olmayan strateji için ValidationError fırlatır', () => {
    expect(() => new SchedulingStrategyFactory().create(SchedulingStrategyType.PRIORITY)).toThrow(ValidationError);
  });

  it('her çağrıda yeni örnek üretir (durum paylaşılmaz)', () => {
    const factory = SchedulingStrategyFactory.withDefaults();
    expect(factory.create(SchedulingStrategyType.CRITICAL_PATH)).not.toBe(
      factory.create(SchedulingStrategyType.CRITICAL_PATH),
    );
  });
});
