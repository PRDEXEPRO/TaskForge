import { Project, ProjectChanges, ProjectMemberView, ProjectSummary } from '../domain/entities';
import { ProjectRole } from '../domain/enums';
import { ConflictError, NotFoundError, ValidationError } from '../domain/errors';
import { createEvent, DomainEventType, EventActor, IEventPublisher } from '../domain/events';
import { IProjectMemberRepository, IProjectRepository, IUserRepository } from '../repositories/interfaces';

export interface CreateProjectInput {
  name: string;
  description?: string | null;
}

/**
 * Proje ve üyelik kullanım senaryoları.
 * Yetki kontrolü (üye mi / sahip mi) API katmanında ProjectAccessPolicy ile
 * yapılır; servis yalnızca iş kurallarıyla ilgilenir.
 */
export class ProjectService {
  constructor(
    private readonly projects: IProjectRepository,
    private readonly members: IProjectMemberRepository,
    private readonly users: IUserRepository,
    private readonly events: IEventPublisher,
  ) {}

  listForUser(userId: number): Promise<ProjectSummary[]> {
    return this.projects.findSummariesByMember(userId);
  }

  async create(actor: EventActor, input: CreateProjectInput): Promise<Project> {
    const project = await this.projects.create({
      name: input.name.trim(),
      description: input.description?.trim() || null,
      ownerId: actor.id,
    });
    await this.members.add(project.id, actor.id, ProjectRole.OWNER);
    return project;
  }

  async getById(projectId: number): Promise<Project> {
    const project = await this.projects.findById(projectId);
    if (!project) throw new NotFoundError('Proje bulunamadı.');
    return project;
  }

  async update(actor: EventActor, projectId: number, changes: ProjectChanges): Promise<Project> {
    const project = await this.projects.update(projectId, {
      name: changes.name?.trim(),
      description: changes.description === undefined ? undefined : changes.description?.trim() || null,
    });
    this.events.publish(
      createEvent(DomainEventType.PROJECT_UPDATED, projectId, actor, `${actor.name} proje bilgilerini güncelledi.`, {
        project,
      }),
    );
    return project;
  }

  async delete(actor: EventActor, projectId: number): Promise<void> {
    await this.projects.delete(projectId);
    this.events.publish(
      createEvent(DomainEventType.PROJECT_DELETED, projectId, actor, `${actor.name} projeyi sildi.`, { projectId }),
    );
  }

  listMembers(projectId: number): Promise<ProjectMemberView[]> {
    return this.members.listByProject(projectId);
  }

  async addMember(actor: EventActor, projectId: number, email: string): Promise<ProjectMemberView> {
    const user = await this.users.findByEmail(email.trim().toLowerCase());
    if (!user) throw new NotFoundError('Bu e-posta adresiyle kayıtlı kullanıcı bulunamadı.');
    if (await this.members.find(projectId, user.id)) {
      throw new ConflictError(`${user.name} zaten bu projenin üyesi.`);
    }

    const membership = await this.members.add(projectId, user.id, ProjectRole.MEMBER);
    const view: ProjectMemberView = { ...membership, name: user.name, email: user.email };
    this.events.publish(
      createEvent(DomainEventType.MEMBER_ADDED, projectId, actor, `${actor.name}, ${user.name} kullanıcısını projeye ekledi.`, {
        member: view,
      }),
    );
    return view;
  }

  async removeMember(actor: EventActor, projectId: number, userId: number): Promise<void> {
    const membership = await this.members.find(projectId, userId);
    if (!membership) throw new NotFoundError('Kullanıcı bu projenin üyesi değil.');
    if (membership.role === ProjectRole.OWNER) {
      throw new ValidationError('Proje sahibi projeden çıkarılamaz.');
    }

    await this.members.remove(projectId, userId);
    this.events.publish(
      createEvent(DomainEventType.MEMBER_REMOVED, projectId, actor, `${actor.name} bir üyeyi projeden çıkardı.`, {
        userId,
      }),
    );
  }
}
