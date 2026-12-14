import { describe, expect, it } from 'vitest';
import { Task } from '../../src/domain/entities';
import { TaskStatus } from '../../src/domain/enums';
import { ConflictError, CycleDetectedError, ValidationError } from '../../src/domain/errors';
import { DependencyCandidate, DependencyRule } from '../../src/validation/DependencyRule';
import { DependencyValidationChain } from '../../src/validation/DependencyValidationChain';
import { makeDependencies, makeGraph, makeTask } from '../helpers';

const chain = new DependencyValidationChain();

function candidate(
  task: Task,
  dependsOn: Task,
  tasks: Task[],
  pairs: Array<[number, number]> = [],
): DependencyCandidate {
  return {
    projectId: 1,
    task,
    dependsOn,
    existingDependencies: makeDependencies(pairs),
    graph: makeGraph(tasks, pairs),
  };
}

describe('DependencyValidationChain (Chain of Responsibility)', () => {
  const [a, b, c] = [makeTask(1, { title: 'A' }), makeTask(2, { title: 'B' }), makeTask(3, { title: 'C' })];
  const all = [a, b, c];

  it('geçerli bağımlılığı kabul eder', () => {
    expect(() => chain.validate(candidate(b, a, all))).not.toThrow();
  });

  it('kendine bağımlılığı reddeder', () => {
    expect(() => chain.validate(candidate(a, a, all))).toThrow(ValidationError);
  });

  it('başka projedeki görevi reddeder', () => {
    const foreign = makeTask(9, { projectId: 2 });
    expect(() => chain.validate(candidate(a, foreign, all))).toThrow(ValidationError);
  });

  it('tekrarlanan bağımlılığı reddeder', () => {
    expect(() => chain.validate(candidate(b, a, all, [[2, 1]]))).toThrow(ConflictError);
  });

  it('başlamış görevi tamamlanmamış göreve bağlamayı reddeder', () => {
    const started = { ...b, status: TaskStatus.IN_PROGRESS };
    expect(() => chain.validate(candidate(started, a, [a, started, c]))).toThrow(ConflictError);
    const doneA = { ...a, status: TaskStatus.DONE };
    expect(() => chain.validate(candidate(started, doneA, [doneA, started, c]))).not.toThrow();
  });

  it('döngü oluşturacak bağımlılığı döngü yoluyla birlikte reddeder', () => {
    // Mevcut: A -> B -> C. Yeni: A, C'ye bağımlı olsun (C -> A) => döngü
    try {
      chain.validate(candidate(a, c, all, [[2, 1], [3, 2]]));
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(CycleDetectedError);
      const cycle = (error as CycleDetectedError).cycle.map((n) => n.title);
      expect(cycle).toEqual(['C', 'A', 'B', 'C']);
      expect((error as Error).message).toContain('C → A → B → C');
    }
  });

  it('özel kural listesiyle kurulabilir ve kuralları verilen sırayla çalıştırır', () => {
    const calls: string[] = [];
    class Spy extends DependencyRule {
      constructor(private readonly label: string) {
        super();
      }
      protected check(): void {
        calls.push(this.label);
      }
    }
    new DependencyValidationChain([new Spy('1'), new Spy('2'), new Spy('3')]).validate(candidate(b, a, all));
    expect(calls).toEqual(['1', '2', '3']);
  });
});
