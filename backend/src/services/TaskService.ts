import { Task } from '../domain/entities';
import { TaskPriority, TaskStatus, TASK_STATUS_LABEL } from '../domain/enums';
import { NotFoundError } from '../domain/errors';
import { createEvent, DomainEventType, EventActor, IEventPublisher } from '../domain/events';
import { TaskAction } from '../domain/task-state/TaskState';
import { TaskStateMachine } from '../domain/task-state/TaskStateMachine';
import { IDependencyRepository, ITaskRepository } from '../repositories/interfaces';
import { KeyedLock } from './KeyedLock';

export interface CreateTaskInput {
  title: string;
  description?: string | null;
  priority: TaskPriority;
  durationHours: number;
}

export type UpdateTaskInput = Partial<CreateTaskInput>;

/** Görev oluşturma, düzenleme, silme ve durum geçişi kullanım senaryoları. */
export class TaskService {
  constructor(
    private readonly tasks: ITaskRepository,
    private readonly dependencies: IDependencyRepository,
    private readonly stateMachine: TaskStateMachine,
    private readonly events: IEventPublisher,
    private readonly lock: KeyedLock,
  ) {}

  list(projectId: number): Promise<Task[]> {
    return this.tasks.findByProject(projectId);
  }

  async create(actor: EventActor, projectId: number, input: CreateTaskInput): Promise<Task> {
    const task = await this.tasks.create({
      projectId,
      title: input.title.trim(),
      description: input.description?.trim() || null,
      priority: input.priority,
      durationHours: input.durationHours,
    });
    this.publish(DomainEventType.TASK_CREATED, actor, task, `${actor.name} "${task.title}" görevini oluşturdu.`);
    return task;
  }

  async update(actor: EventActor, projectId: number, taskId: number, input: UpdateTaskInput): Promise<Task> {
    await this.getInProject(projectId, taskId);
    const task = await this.tasks.update(taskId, {
      title: input.title?.trim(),
      description: input.description === undefined ? undefined : input.description?.trim() || null,
      priority: input.priority,
      durationHours: input.durationHours,
    });
    this.publish(DomainEventType.TASK_UPDATED, actor, task, `${actor.name} "${task.title}" görevini güncelledi.`);
    return task;
  }

  async delete(actor: EventActor, projectId: number, taskId: number): Promise<void> {
    const task = await this.getInProject(projectId, taskId);
    await this.tasks.delete(taskId); // bağımlılıkları da silinir (CASCADE)
    this.publish(DomainEventType.TASK_DELETED, actor, task, `${actor.name} "${task.title}" görevini sildi.`);
  }

  /**
   * Durum geçişi State deseniyle yürütülür: hangi geçişin geçerli olduğuna
   * görevin mevcut durum nesnesi karar verir.
   */
  changeStatus(actor: EventActor, projectId: number, taskId: number, action: TaskAction): Promise<Task> {
    // Bağımlılık eklemeyle aynı kilit: komşu görevlerin durumu okunurken değişmesin.
    return this.lock.runExclusive(`project:${projectId}`, () => this.transition(actor, projectId, taskId, action));
  }

  private async transition(actor: EventActor, projectId: number, taskId: number, action: TaskAction): Promise<Task> {
    const [projectTasks, projectDependencies] = await Promise.all([
      this.tasks.findByProject(projectId),
      this.dependencies.findByProject(projectId),
    ]);
    const task = projectTasks.find((t) => t.id === taskId);
    if (!task) throw new NotFoundError('Görev bu projede bulunamadı.');

    const byId = new Map(projectTasks.map((t) => [t.id, t]));
    const prerequisites = projectDependencies
      .filter((d) => d.taskId === taskId)
      .map((d) => byId.get(d.dependsOnTaskId)!)
      .filter(Boolean);
    const dependents = projectDependencies
      .filter((d) => d.dependsOnTaskId === taskId)
      .map((d) => byId.get(d.taskId)!)
      .filter(Boolean);

    const nextStatus = this.stateMachine.apply(action, { task, prerequisites, dependents });
    const updated = await this.tasks.update(taskId, {
      status: nextStatus,
      completedAt: nextStatus === TaskStatus.DONE ? new Date() : null,
    });

    this.publish(
      DomainEventType.TASK_STATUS_CHANGED,
      actor,
      updated,
      `${actor.name} "${updated.title}" görevinin durumunu "${TASK_STATUS_LABEL[nextStatus]}" yaptı.`,
    );
    return updated;
  }

  private async getInProject(projectId: number, taskId: number): Promise<Task> {
    const task = await this.tasks.findById(taskId);
    if (!task || task.projectId !== projectId) throw new NotFoundError('Görev bu projede bulunamadı.');
    return task;
  }

  private publish(type: DomainEventType, actor: EventActor, task: Task, message: string): void {
    this.events.publish(createEvent(type, task.projectId, actor, message, { task }));
  }
}
