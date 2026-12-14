import { describe, expect, it, vi } from 'vitest';
import { TaskStatus } from '../../src/domain/enums';
import { InvalidStateTransitionError } from '../../src/domain/errors';
import { createEvent, DomainEventType, InMemoryEventBus } from '../../src/domain/events';
import { TaskAction } from '../../src/domain/task-state/TaskState';
import { TaskStateMachine } from '../../src/domain/task-state/TaskStateMachine';
import { KeyedLock } from '../../src/services/KeyedLock';
import { makeTask } from '../helpers';

describe('TaskStateMachine (State deseni)', () => {
  const machine = new TaskStateMachine();
  const prerequisiteDone = makeTask(10, { status: TaskStatus.DONE });
  const prerequisiteTodo = makeTask(11, { title: 'Ön koşul' });

  it('ön koşulları tamamlanmış TODO görevi başlatır', () => {
    const ctx = { task: makeTask(1), prerequisites: [prerequisiteDone], dependents: [] };
    expect(machine.apply(TaskAction.START, ctx)).toBe(TaskStatus.IN_PROGRESS);
  });

  it('ön koşulu bitmemiş görevi başlatmaz ve engelleyeni bildirir', () => {
    const ctx = { task: makeTask(1), prerequisites: [prerequisiteDone, prerequisiteTodo], dependents: [] };
    expect(() => machine.apply(TaskAction.START, ctx)).toThrow(/Ön koşul/);
    try {
      machine.apply(TaskAction.START, ctx);
    } catch (error) {
      expect((error as InvalidStateTransitionError).details).toEqual({ blockingTaskIds: [11] });
    }
  });

  it('geçerli geçiş zinciri: TODO → IN_PROGRESS → TODO → IN_PROGRESS → DONE', () => {
    let task = makeTask(1);
    for (const [action, expected] of [
      [TaskAction.START, TaskStatus.IN_PROGRESS],
      [TaskAction.PAUSE, TaskStatus.TODO],
      [TaskAction.START, TaskStatus.IN_PROGRESS],
      [TaskAction.COMPLETE, TaskStatus.DONE],
    ] as const) {
      const status = machine.apply(action, { task, prerequisites: [], dependents: [] });
      expect(status).toBe(expected);
      task = { ...task, status };
    }
  });

  it.each([
    [TaskStatus.TODO, TaskAction.COMPLETE],
    [TaskStatus.TODO, TaskAction.REOPEN],
    [TaskStatus.IN_PROGRESS, TaskAction.START],
    [TaskStatus.DONE, TaskAction.START],
    [TaskStatus.DONE, TaskAction.PAUSE],
  ])('%s durumunda %s eylemini reddeder', (status, action) => {
    const ctx = { task: makeTask(1, { status }), prerequisites: [], dependents: [] };
    expect(() => machine.apply(action, ctx)).toThrow(InvalidStateTransitionError);
  });

  it('ardılı başlamış görevin yeniden açılmasını reddeder', () => {
    const task = makeTask(1, { status: TaskStatus.DONE });
    const startedDependent = makeTask(2, { status: TaskStatus.IN_PROGRESS });
    expect(() =>
      machine.apply(TaskAction.REOPEN, { task, prerequisites: [], dependents: [startedDependent] }),
    ).toThrow(InvalidStateTransitionError);
    expect(machine.apply(TaskAction.REOPEN, { task, prerequisites: [], dependents: [makeTask(3)] })).toBe(
      TaskStatus.IN_PROGRESS,
    );
  });
});

describe('InMemoryEventBus (Observer deseni)', () => {
  const event = createEvent(DomainEventType.TASK_CREATED, 1, { id: 1, name: 'A' }, 'mesaj', {});

  it('olayı tüm gözlemcilere iletir, abonelik iptal edilebilir', () => {
    const bus = new InMemoryEventBus();
    const first = { handle: vi.fn() };
    const second = { handle: vi.fn() };
    bus.subscribe(first);
    const unsubscribe = bus.subscribe(second);
    bus.publish(event);
    unsubscribe();
    bus.publish(event);
    expect(first.handle).toHaveBeenCalledTimes(2);
    expect(second.handle).toHaveBeenCalledTimes(1);
  });

  it('hata veren gözlemci diğerlerini engellemez', async () => {
    const reported = vi.fn();
    const bus = new InMemoryEventBus(reported);
    const healthy = { handle: vi.fn() };
    bus.subscribe({ handle: () => Promise.reject(new Error('asenkron hata')) });
    bus.subscribe({
      handle: () => {
        throw new Error('senkron hata');
      },
    });
    bus.subscribe(healthy);
    bus.publish(event);
    await new Promise((r) => setTimeout(r, 0));
    expect(healthy.handle).toHaveBeenCalledOnce();
    expect(reported).toHaveBeenCalledTimes(2);
  });
});

describe('KeyedLock', () => {
  it('aynı anahtardaki işleri sırayla, farklı anahtarları bağımsız yürütür', async () => {
    const lock = new KeyedLock();
    const log: string[] = [];
    const job = (label: string, ms: number) => async () => {
      log.push(`${label}:start`);
      await new Promise((r) => setTimeout(r, ms));
      log.push(`${label}:end`);
    };
    await Promise.all([lock.runExclusive('p1', job('a', 20)), lock.runExclusive('p1', job('b', 1))]);
    expect(log).toEqual(['a:start', 'a:end', 'b:start', 'b:end']);
  });

  it('başarısız iş kuyruğu kilitlemez', async () => {
    const lock = new KeyedLock();
    await expect(lock.runExclusive('k', async () => Promise.reject(new Error('x')))).rejects.toThrow('x');
    await expect(lock.runExclusive('k', async () => 42)).resolves.toBe(42);
  });
});
