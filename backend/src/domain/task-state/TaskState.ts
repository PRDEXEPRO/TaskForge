import { Task } from '../entities';
import { TaskStatus, TASK_STATUS_LABEL } from '../enums';
import { InvalidStateTransitionError } from '../errors';

/** Kullanıcının bir görev üzerinde tetikleyebileceği eylemler. */
export enum TaskAction {
  START = 'start',
  COMPLETE = 'complete',
  PAUSE = 'pause',
  REOPEN = 'reopen',
}

const ACTION_LABEL: Readonly<Record<TaskAction, string>> = {
  [TaskAction.START]: 'başlat',
  [TaskAction.COMPLETE]: 'tamamla',
  [TaskAction.PAUSE]: 'duraklat',
  [TaskAction.REOPEN]: 'yeniden aç',
};

/**
 * Bir geçişin kurallarını değerlendirmek için gereken bağlam:
 * görevin ön koşulları (bağımlı olduğu görevler) ve ardılları
 * (bu göreve bağımlı olan görevler).
 */
export interface TransitionContext {
  task: Task;
  prerequisites: Task[];
  dependents: Task[];
}

/**
 * State (Durum) deseni.
 * Görevin yaşam döngüsündeki her durum, hangi eylemlere izin verdiğini ve
 * eylem sonucunda hangi duruma geçileceğini kendisi bilir. Böylece
 * "if (status === ...)" dalları servis koduna dağılmaz.
 */
export interface TaskState {
  readonly status: TaskStatus;
  start(ctx: TransitionContext): TaskStatus;
  complete(ctx: TransitionContext): TaskStatus;
  pause(ctx: TransitionContext): TaskStatus;
  reopen(ctx: TransitionContext): TaskStatus;
}

/** Varsayılan olarak her eylemi reddeden temel durum; alt sınıflar yalnızca izinli eylemleri ezer. */
abstract class BaseTaskState implements TaskState {
  abstract readonly status: TaskStatus;

  start(_ctx: TransitionContext): TaskStatus {
    throw this.invalid(TaskAction.START);
  }

  complete(_ctx: TransitionContext): TaskStatus {
    throw this.invalid(TaskAction.COMPLETE);
  }

  pause(_ctx: TransitionContext): TaskStatus {
    throw this.invalid(TaskAction.PAUSE);
  }

  reopen(_ctx: TransitionContext): TaskStatus {
    throw this.invalid(TaskAction.REOPEN);
  }

  protected invalid(action: TaskAction): InvalidStateTransitionError {
    return new InvalidStateTransitionError(
      `"${TASK_STATUS_LABEL[this.status]}" durumundaki bir görev için "${ACTION_LABEL[action]}" işlemi yapılamaz.`,
    );
  }
}

/** TODO: yalnızca tüm ön koşulları tamamlanmışsa başlatılabilir. */
export class TodoState extends BaseTaskState {
  readonly status = TaskStatus.TODO;

  start(ctx: TransitionContext): TaskStatus {
    const blocking = ctx.prerequisites.filter((t) => t.status !== TaskStatus.DONE);
    if (blocking.length > 0) {
      throw new InvalidStateTransitionError(
        `"${ctx.task.title}" başlatılamaz; önce şu görevler tamamlanmalı: ${blocking
          .map((t) => `"${t.title}"`)
          .join(', ')}.`,
        { blockingTaskIds: blocking.map((t) => t.id) },
      );
    }
    return TaskStatus.IN_PROGRESS;
  }
}

/** IN_PROGRESS: tamamlanabilir veya duraklatılıp TODO'ya döndürülebilir. */
export class InProgressState extends BaseTaskState {
  readonly status = TaskStatus.IN_PROGRESS;

  complete(_ctx: TransitionContext): TaskStatus {
    return TaskStatus.DONE;
  }

  pause(_ctx: TransitionContext): TaskStatus {
    return TaskStatus.TODO;
  }
}

/**
 * DONE: yeniden açılabilir; ancak ardıllarından biri başlamışsa yeniden açmak
 * "aktif bir görevin tüm ön koşulları tamamlanmıştır" değişmezini bozacağından
 * reddedilir.
 */
export class DoneState extends BaseTaskState {
  readonly status = TaskStatus.DONE;

  reopen(ctx: TransitionContext): TaskStatus {
    const started = ctx.dependents.filter((t) => t.status !== TaskStatus.TODO);
    if (started.length > 0) {
      throw new InvalidStateTransitionError(
        `"${ctx.task.title}" yeniden açılamaz; ona bağlı şu görevler zaten başlamış: ${started
          .map((t) => `"${t.title}"`)
          .join(', ')}.`,
        { startedDependentIds: started.map((t) => t.id) },
      );
    }
    return TaskStatus.IN_PROGRESS;
  }
}
