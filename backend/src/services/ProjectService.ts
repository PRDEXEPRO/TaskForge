import { Project, ProjectChanges, ProjectMemberView, ProjectSummary } from '../domain/entities';
import { PROJECT_ROLE_LABEL, ProjectRole, SystemRole } from '../domain/enums';
import { ConflictError, NotFoundError, ValidationError } from '../domain/errors';
import { createEvent, DomainEventType, EventActor, IEventPublisher } from '../domain/events';
import { IProjectMemberRepository, IProjectRepository, IUserRepository } from '../repositories/interfaces';

export interface CreateProjectInput {
  name: string;
  description?: string | null;
}

/**
 * Proje ve üyelik kullanım senaryoları.
 * Yetki kontrolü ("bu kullanıcının MEMBER_MANAGE yetkisi var mı?") API
 * katmanında ProjectAccessPolicy ile yapılır; servis yalnızca iş
 * kurallarıyla (ör. projede en az bir yönetici kalmalı) ilgilenir.
 */
export class ProjectService {
  constructor(
    private readonly projects: IProjectRepository,
    private readonly members: IProjectMemberRepository,
    private readonly users: IUserRepository,
    private readonly events: IEventPublisher,
  ) {}

  /** Standart kullanıcı üyesi olduğu projeleri, sistem yöneticisi tüm projeleri görür. */
  async listForUser(userId: number): Promise<ProjectSummary[]> {
    const user = await this.users.findById(userId);
    return user?.systemRole === SystemRole.ADMIN
      ? this.projects.findAllSummaries(userId)
      : this.projects.findSummariesByMember(userId);
  }

  async create(actor: EventActor, input: CreateProjectInput): Promise<Project> {
    const project = await this.projects.create({
      name: input.name.trim(),
      description: input.description?.trim() || null,
      ownerId: actor.id,
    });
    // Projeyi oluşturan kullanıcı projenin ilk yöneticisi olur.
    await this.members.add(project.id, actor.id, ProjectRole.MANAGER);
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

  async addMember(
    actor: EventActor,
    projectId: number,
    email: string,
    role: ProjectRole = ProjectRole.MEMBER,
  ): Promise<ProjectMemberView> {
    const user = await this.users.findByEmail(email.trim().toLowerCase());
    if (!user) throw new NotFoundError('Bu e-posta adresiyle kayıtlı kullanıcı bulunamadı.');
    if (await this.members.find(projectId, user.id)) {
      throw new ConflictError(`${user.name} zaten bu projenin üyesi.`);
    }

    const membership = await this.members.add(projectId, user.id, role);
    const view: ProjectMemberView = { ...membership, name: user.name, email: user.email };
    this.events.publish(
      createEvent(
        DomainEventType.MEMBER_ADDED,
        projectId,
        actor,
        `${actor.name}, ${user.name} kullanıcısını ${PROJECT_ROLE_LABEL[role].toLocaleLowerCase('tr-TR')} olarak projeye ekledi.`,
        { member: view },
      ),
    );
    return view;
  }

  async changeMemberRole(
    actor: EventActor,
    projectId: number,
    userId: number,
    role: ProjectRole,
  ): Promise<ProjectMemberView> {
    const membership = await this.requireMembership(projectId, userId);
    if (membership.role === role) throw new ValidationError('Üye zaten bu role sahip.');
    if (membership.role === ProjectRole.MANAGER) await this.assertNotLastManager(projectId, 'rolü değiştirilemez');

    await this.members.updateRole(projectId, userId, role);
    const view = (await this.members.listByProject(projectId)).find((m) => m.userId === userId)!;
    this.events.publish(
      createEvent(
        DomainEventType.MEMBER_ROLE_CHANGED,
        projectId,
        actor,
        `${actor.name}, ${view.name} kullanıcısının rolünü "${PROJECT_ROLE_LABEL[role]}" yaptı.`,
        { member: view },
      ),
    );
    return view;
  }

  async removeMember(actor: EventActor, projectId: number, userId: number): Promise<void> {
    const membership = await this.requireMembership(projectId, userId);
    if (membership.role === ProjectRole.MANAGER) await this.assertNotLastManager(projectId, 'projeden çıkarılamaz');

    await this.members.remove(projectId, userId);
    this.events.publish(
      createEvent(DomainEventType.MEMBER_REMOVED, projectId, actor, `${actor.name} bir üyeyi projeden çıkardı.`, {
        userId,
      }),
    );
  }

  private async requireMembership(projectId: number, userId: number) {
    const membership = await this.members.find(projectId, userId);
    if (!membership) throw new NotFoundError('Kullanıcı bu projenin üyesi değil.');
    return membership;
  }

  /** İş kuralı: bir projede her zaman en az bir proje yöneticisi bulunmalıdır. */
  private async assertNotLastManager(projectId: number, action: string): Promise<void> {
    if ((await this.members.countByRole(projectId, ProjectRole.MANAGER)) <= 1) {
      throw new ValidationError(`Projenin tek yöneticisi ${action}; önce başka bir üyeyi yönetici yapın.`);
    }
  }
}
