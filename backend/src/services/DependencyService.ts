import { Dependency } from '../domain/entities';
import { NotFoundError } from '../domain/errors';
import { createEvent, DomainEventType, EventActor, IEventPublisher } from '../domain/events';
import { DependencyGraphBuilder } from '../graph/DependencyGraphBuilder';
import { ITaskRepository, IDependencyRepository } from '../repositories/interfaces';
import { DependencyValidationChain } from '../validation/DependencyValidationChain';
import { KeyedLock } from './KeyedLock';

export interface AddDependencyInput {
  /** Bağımlı görev (sonra yapılacak). */
  taskId: number;
  /** Ön koşul görev (önce yapılacak). */
  dependsOnTaskId: number;
}

/** Görevler arasındaki bağımlılıkların yönetimi. */
export class DependencyService {
  constructor(
    private readonly tasks: ITaskRepository,
    private readonly dependencies: IDependencyRepository,
    private readonly validationChain: DependencyValidationChain,
    private readonly events: IEventPublisher,
    private readonly lock: KeyedLock,
  ) {}

  list(projectId: number): Promise<Dependency[]> {
    return this.dependencies.findByProject(projectId);
  }

  /**
   * Bağımlılığı, doğrulama zincirinden (kendine bağımlılık, proje, tekrar,
   * durum tutarlılığı, döngü) geçerse kaydeder.
   */
  add(actor: EventActor, projectId: number, input: AddDependencyInput): Promise<Dependency> {
    return this.lock.runExclusive(`project:${projectId}`, () => this.validateAndCreate(actor, projectId, input));
  }

  private async validateAndCreate(actor: EventActor, projectId: number, input: AddDependencyInput): Promise<Dependency> {
    const [task, dependsOn, projectTasks, existingDependencies] = await Promise.all([
      this.tasks.findById(input.taskId),
      this.tasks.findById(input.dependsOnTaskId),
      this.tasks.findByProject(projectId),
      this.dependencies.findByProject(projectId),
    ]);
    if (!task || !dependsOn) throw new NotFoundError('Bağımlılıkta belirtilen görev bulunamadı.');

    this.validationChain.validate({
      projectId,
      task,
      dependsOn,
      existingDependencies,
      graph: DependencyGraphBuilder.from(projectTasks, existingDependencies),
    });

    const dependency = await this.dependencies.create({
      projectId,
      taskId: task.id,
      dependsOnTaskId: dependsOn.id,
    });
    this.events.publish(
      createEvent(
        DomainEventType.DEPENDENCY_ADDED,
        projectId,
        actor,
        `${actor.name}: "${task.title}" artık "${dependsOn.title}" görevine bağımlı.`,
        { dependency },
      ),
    );
    return dependency;
  }

  async remove(actor: EventActor, projectId: number, dependencyId: number): Promise<void> {
    const dependency = await this.dependencies.findById(dependencyId);
    if (!dependency || dependency.projectId !== projectId) {
      throw new NotFoundError('Bağımlılık bu projede bulunamadı.');
    }
    const [task, dependsOn] = await Promise.all([
      this.tasks.findById(dependency.taskId),
      this.tasks.findById(dependency.dependsOnTaskId),
    ]);
    await this.dependencies.delete(dependencyId);
    this.events.publish(
      createEvent(
        DomainEventType.DEPENDENCY_REMOVED,
        projectId,
        actor,
        `${actor.name}: "${task?.title ?? '?'}" ile "${dependsOn?.title ?? '?'}" arasındaki bağımlılığı kaldırdı.`,
        { dependency },
      ),
    );
  }
}
