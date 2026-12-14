import { describe, expect, it } from 'vitest';
import { TaskStatus } from '../../src/domain/enums';
import { CriticalPathAnalyzer } from '../../src/graph/CriticalPathAnalyzer';
import { ParallelGroupAnalyzer } from '../../src/graph/ParallelGroupAnalyzer';
import { makeGraph, makeTask } from '../helpers';

/**
 * Örnek proje:
 *   1 (3s) ──► 2 (2s) ──► 4 (4s)
 *   1 (3s) ──► 3 (6s) ──► 4
 *   5 (1s) bağımsız
 * Kritik yol: 1 -> 3 -> 4 = 13 saat
 */
const tasks = [
  makeTask(1, { durationHours: 3 }),
  makeTask(2, { durationHours: 2 }),
  makeTask(3, { durationHours: 6 }),
  makeTask(4, { durationHours: 4 }),
  makeTask(5, { durationHours: 1 }),
];
const pairs: Array<[number, number]> = [[2, 1], [3, 1], [4, 2], [4, 3]];

describe('ParallelGroupAnalyzer', () => {
  const analyzer = new ParallelGroupAnalyzer();

  it('görevleri paralel yürütülebilir aşamalara ayırır', () => {
    const groups = analyzer.groupByLevel(makeGraph(tasks, pairs));
    expect(groups.map((g) => g.taskIds.sort())).toEqual([[1, 5], [2, 3], [4]]);
    expect(groups.map((g) => g.durationHours)).toEqual([3, 6, 4]);
  });

  it('hemen başlatılabilecek ve bekleyen görevleri ayırır', () => {
    const progressed = tasks.map((t) => (t.id === 1 ? { ...t, status: TaskStatus.DONE } : t));
    const result = analyzer.findReadiness(makeGraph(progressed, pairs));
    expect(result.readyTaskIds.sort()).toEqual([2, 3, 5]);
    expect(result.blockedTaskIds).toEqual([4]);
  });

  it('devam eden görevleri ne hazır ne bekleyen sayar', () => {
    const progressed = tasks.map((t) => (t.id === 5 ? { ...t, status: TaskStatus.IN_PROGRESS } : t));
    const result = analyzer.findReadiness(makeGraph(progressed, pairs));
    expect(result.readyTaskIds).toEqual([1]);
    expect(result.blockedTaskIds.sort()).toEqual([2, 3, 4]);
  });
});

describe('CriticalPathAnalyzer (CPM)', () => {
  const analyzer = new CriticalPathAnalyzer();

  it('proje süresini ve kritik yolu hesaplar', () => {
    const result = analyzer.analyze(makeGraph(tasks, pairs));
    expect(result.projectDurationHours).toBe(13);
    expect(result.criticalPath).toEqual([1, 3, 4]);
  });

  it('ES/EF/LS/LF ve bolluk değerlerini doğru hesaplar', () => {
    const timing = new Map(analyzer.analyze(makeGraph(tasks, pairs)).timings.map((t) => [t.taskId, t]));
    expect(timing.get(2)).toMatchObject({ earliestStart: 3, earliestFinish: 5, latestStart: 7, latestFinish: 9, slack: 4, isCritical: false });
    expect(timing.get(3)).toMatchObject({ earliestStart: 3, earliestFinish: 9, slack: 0, isCritical: true });
    expect(timing.get(5)).toMatchObject({ earliestStart: 0, latestStart: 12, slack: 12 });
  });

  it('özel süre seçiciyle kalan süreyi hesaplar', () => {
    const result = analyzer.analyze(makeGraph(tasks, pairs), (n) => (n.id === 1 ? 0 : n.durationHours));
    expect(result.projectDurationHours).toBe(10);
  });

  it('boş grafta sıfır döndürür', () => {
    expect(analyzer.analyze(makeGraph([], []))).toEqual({ projectDurationHours: 0, criticalPath: [], timings: [] });
  });
});
