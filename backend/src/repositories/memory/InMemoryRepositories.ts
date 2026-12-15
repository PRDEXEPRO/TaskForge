import {
  ActivityLog,
  Dependency,
  NewActivityLog,
  NewDependency,
  NewProject,
  NewTask,
  NewUser,
  Project,
  ProjectChanges,
  ProjectMember,
  ProjectMemberView,
  ProjectSummary,
  Task,
  TaskChanges,
  User,
} from '../../domain/entities';
import { ProjectRole, SystemRole, TaskStatus } from '../../domain/enums';
import { NotFoundError } from '../../domain/errors';
import {
  IActivityLogRepository,
  IDependencyRepository,
  IProjectMemberRepository,
  IProjectRepository,
  ITaskRepository,
  IUserRepository,
  RepositoryFactory,
} from '../interfaces';

/**
 * Bellek içi veri deposu. Tüm bellek içi depolar aynı deposu paylaşır;
 * böylece MySQL'deki ON DELETE CASCADE davranışı burada da taklit edilebilir.
 * Testlerde ve `DB_DRIVER=memory` demo modunda kullanılır (LSP: MySQL
 * depolarının yerine birebir geçer).
 */
export class InMemoryDataStore {
  users: User[] = [];
  projects: Project[] = [];
  members: ProjectMember[] = [];
  tasks: Task[] = [];
  dependencies: Dependency[] = [];
  activities: ActivityLog[] = [];
  private sequence = 0;

  nextId(): number {
    this.sequence += 1;
    return this.sequence;
  }

  deleteTaskCascade(taskId: number): void {
    this.tasks = this.tasks.filter((t) => t.id !== taskId);
    this.dependencies = this.dependencies.filter((d) => d.taskId !== taskId && d.dependsOnTaskId !== taskId);
  }

  deleteProjectCascade(projectId: number): void {
    this.projects = this.projects.filter((p) => p.id !== projectId);
    this.members = this.members.filter((m) => m.projectId !== projectId);
    this.tasks = this.tasks.filter((t) => t.projectId !== projectId);
    this.dependencies = this.dependencies.filter((d) => d.projectId !== projectId);
    this.activities = this.activities.filter((a) => a.projectId !== projectId);
  }
}

/** Üye listesinde yöneticiler önce, görüntüleyiciler sonda gösterilir. */
const ROLE_ORDER: Readonly<Record<ProjectRole, number>> = {
  [ProjectRole.MANAGER]: 0,
  [ProjectRole.MEMBER]: 1,
  [ProjectRole.VIEWER]: 2,
};

/** Depo dışına referans sızdırmamak için kopyalar (kapsülleme). */
const copy = <T>(value: T): T => structuredClone(value);

export class InMemoryUserRepository implements IUserRepository {
  constructor(private readonly store: InMemoryDataStore) {}

  async findById(id: number): Promise<User | null> {
    const user = this.store.users.find((u) => u.id === id);
    return user ? copy(user) : null;
  }

  async findByEmail(email: string): Promise<User | null> {
    const normalized = email.toLowerCase();
    const user = this.store.users.find((u) => u.email.toLowerCase() === normalized);
    return user ? copy(user) : null;
  }

  async list(): Promise<User[]> {
    return this.store.users.map(copy);
  }

  async create(data: NewUser): Promise<User> {
    const user: User = { id: this.store.nextId(), ...data, createdAt: new Date() };
    this.store.users.push(user);
    return copy(user);
  }

  async updateSystemRole(id: number, role: SystemRole): Promise<User> {
    const user = this.store.users.find((u) => u.id === id);
    if (!user) throw new NotFoundError('Kullanıcı bulunamadı.');
    user.systemRole = role;
    return copy(user);
  }

  async countBySystemRole(role: SystemRole): Promise<number> {
    return this.store.users.filter((u) => u.systemRole === role).length;
  }
}

export class InMemoryProjectRepository implements IProjectRepository {
  constructor(private readonly store: InMemoryDataStore) {}

  async findById(id: number): Promise<Project | null> {
    const project = this.store.projects.find((p) => p.id === id);
    return project ? copy(project) : null;
  }

  async findSummariesByMember(userId: number): Promise<ProjectSummary[]> {
    const memberOf = new Set(this.store.members.filter((m) => m.userId === userId).map((m) => m.projectId));
    return this.summaries(userId, (p) => memberOf.has(p.id));
  }

  async findAllSummaries(viewerId: number): Promise<ProjectSummary[]> {
    return this.summaries(viewerId, () => true);
  }

  private summaries(viewerId: number, include: (project: Project) => boolean): ProjectSummary[] {
    return this.store.projects
      .filter(include)
      .map((project) => {
        const tasks = this.store.tasks.filter((t) => t.projectId === project.id);
        const membership = this.store.members.find((m) => m.projectId === project.id && m.userId === viewerId);
        return {
          ...copy(project),
          role: membership?.role ?? null,
          taskCount: tasks.length,
          doneCount: tasks.filter((t) => t.status === TaskStatus.DONE).length,
        };
      })
      .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
  }

  async create(data: NewProject): Promise<Project> {
    const now = new Date();
    const project: Project = { id: this.store.nextId(), ...data, createdAt: now, updatedAt: now };
    this.store.projects.push(project);
    return copy(project);
  }

  async update(id: number, changes: ProjectChanges): Promise<Project> {
    const project = this.store.projects.find((p) => p.id === id);
    if (!project) throw new NotFoundError('Proje bulunamadı.');
    Object.assign(project, changes, { updatedAt: new Date() });
    return copy(project);
  }

  async delete(id: number): Promise<void> {
    this.store.deleteProjectCascade(id);
  }
}

export class InMemoryProjectMemberRepository implements IProjectMemberRepository {
  constructor(private readonly store: InMemoryDataStore) {}

  async find(projectId: number, userId: number): Promise<ProjectMember | null> {
    const member = this.store.members.find((m) => m.projectId === projectId && m.userId === userId);
    return member ? copy(member) : null;
  }

  async listByProject(projectId: number): Promise<ProjectMemberView[]> {
    return this.store.members
      .filter((m) => m.projectId === projectId)
      .map((m) => {
        const user = this.store.users.find((u) => u.id === m.userId)!;
        return { ...copy(m), name: user.name, email: user.email };
      })
      .sort((a, b) => ROLE_ORDER[a.role] - ROLE_ORDER[b.role] || a.joinedAt.getTime() - b.joinedAt.getTime());
  }

  async add(projectId: number, userId: number, role: ProjectRole): Promise<ProjectMember> {
    const member: ProjectMember = { projectId, userId, role, joinedAt: new Date() };
    this.store.members.push(member);
    return copy(member);
  }

  async updateRole(projectId: number, userId: number, role: ProjectRole): Promise<ProjectMember> {
    const member = this.store.members.find((m) => m.projectId === projectId && m.userId === userId);
    if (!member) throw new NotFoundError('Kullanıcı bu projenin üyesi değil.');
    member.role = role;
    return copy(member);
  }

  async countByRole(projectId: number, role: ProjectRole): Promise<number> {
    return this.store.members.filter((m) => m.projectId === projectId && m.role === role).length;
  }

  async remove(projectId: number, userId: number): Promise<void> {
    this.store.members = this.store.members.filter((m) => !(m.projectId === projectId && m.userId === userId));
  }
}

export class InMemoryTaskRepository implements ITaskRepository {
  constructor(private readonly store: InMemoryDataStore) {}

  async findById(id: number): Promise<Task | null> {
    const task = this.store.tasks.find((t) => t.id === id);
    return task ? copy(task) : null;
  }

  async findByProject(projectId: number): Promise<Task[]> {
    return this.store.tasks.filter((t) => t.projectId === projectId).map(copy);
  }

  async create(data: NewTask): Promise<Task> {
    const now = new Date();
    const task: Task = {
      id: this.store.nextId(),
      ...data,
      status: TaskStatus.TODO,
      completedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    this.store.tasks.push(task);
    return copy(task);
  }

  async update(id: number, changes: TaskChanges): Promise<Task> {
    const task = this.store.tasks.find((t) => t.id === id);
    if (!task) throw new NotFoundError('Görev bulunamadı.');
    Object.assign(task, changes, { updatedAt: new Date() });
    return copy(task);
  }

  async delete(id: number): Promise<void> {
    this.store.deleteTaskCascade(id);
  }
}

export class InMemoryDependencyRepository implements IDependencyRepository {
  constructor(private readonly store: InMemoryDataStore) {}

  async findById(id: number): Promise<Dependency | null> {
    const dependency = this.store.dependencies.find((d) => d.id === id);
    return dependency ? copy(dependency) : null;
  }

  async findByProject(projectId: number): Promise<Dependency[]> {
    return this.store.dependencies.filter((d) => d.projectId === projectId).map(copy);
  }

  async create(data: NewDependency): Promise<Dependency> {
    const dependency: Dependency = { id: this.store.nextId(), ...data, createdAt: new Date() };
    this.store.dependencies.push(dependency);
    return copy(dependency);
  }

  async delete(id: number): Promise<void> {
    this.store.dependencies = this.store.dependencies.filter((d) => d.id !== id);
  }
}

export class InMemoryActivityLogRepository implements IActivityLogRepository {
  constructor(private readonly store: InMemoryDataStore) {}

  async create(data: NewActivityLog): Promise<ActivityLog> {
    const entry: ActivityLog = { id: this.store.nextId(), ...data, createdAt: new Date() };
    this.store.activities.push(entry);
    return copy(entry);
  }

  async findRecentByProject(projectId: number, limit: number): Promise<ActivityLog[]> {
    return this.store.activities
      .filter((a) => a.projectId === projectId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime() || b.id - a.id)
      .slice(0, limit)
      .map(copy);
  }
}

/** Bellek içi depo ailesini üreten somut fabrika. */
export class InMemoryRepositoryFactory implements RepositoryFactory {
  constructor(private readonly store: InMemoryDataStore = new InMemoryDataStore()) {}

  createUserRepository(): IUserRepository {
    return new InMemoryUserRepository(this.store);
  }

  createProjectRepository(): IProjectRepository {
    return new InMemoryProjectRepository(this.store);
  }

  createProjectMemberRepository(): IProjectMemberRepository {
    return new InMemoryProjectMemberRepository(this.store);
  }

  createTaskRepository(): ITaskRepository {
    return new InMemoryTaskRepository(this.store);
  }

  createDependencyRepository(): IDependencyRepository {
    return new InMemoryDependencyRepository(this.store);
  }

  createActivityLogRepository(): IActivityLogRepository {
    return new InMemoryActivityLogRepository(this.store);
  }

  async close(): Promise<void> {
    /* serbest bırakılacak kaynak yok */
  }
}
