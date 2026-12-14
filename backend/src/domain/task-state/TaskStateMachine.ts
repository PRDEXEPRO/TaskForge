import { TaskStatus } from '../enums';
import { DoneState, InProgressState, TaskAction, TaskState, TodoState, TransitionContext } from './TaskState';

type ActionHandler = (state: TaskState, ctx: TransitionContext) => TaskStatus;

const ACTION_HANDLERS: Readonly<Record<TaskAction, ActionHandler>> = {
  [TaskAction.START]: (state, ctx) => state.start(ctx),
  [TaskAction.COMPLETE]: (state, ctx) => state.complete(ctx),
  [TaskAction.PAUSE]: (state, ctx) => state.pause(ctx),
  [TaskAction.REOPEN]: (state, ctx) => state.reopen(ctx),
};

/**
 * Durum nesnelerini çözen ve bir eylemi geçerli duruma yönlendiren bağlam sınıfı.
 * Durum nesneleri durumsuz (stateless) olduğu için tek örnekleri paylaşılır.
 */
export class TaskStateMachine {
  private readonly states: Readonly<Record<TaskStatus, TaskState>> = {
    [TaskStatus.TODO]: new TodoState(),
    [TaskStatus.IN_PROGRESS]: new InProgressState(),
    [TaskStatus.DONE]: new DoneState(),
  };

  stateOf(status: TaskStatus): TaskState {
    return this.states[status];
  }

  /** Eylemi uygular ve görevin geçeceği yeni durumu döndürür; kural ihlalinde hata fırlatır. */
  apply(action: TaskAction, ctx: TransitionContext): TaskStatus {
    return ACTION_HANDLERS[action](this.stateOf(ctx.task.status), ctx);
  }
}
