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
} from '../domain/entities';
import { ProjectRole, SystemRole } from '../domain/enums';

/**
 * Repository (Depo) deseni.
 * Servisler veri erişimini yalnızca bu arayüzler üzerinden yapar (DIP);
 * verinin MySQL'de mi bellekte mi tutulduğunu bilmez. Arayüzler kaynak
 * başına ayrılmıştır, böylece her servis yalnızca ihtiyacı olana bağımlıdır (ISP).
 */

export interface IUserRepository {
  findById(id: number): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
  /** Yönetim paneli için tüm kullanıcılar, kayıt sırasına göre. */
  list(): Promise<User[]>;
  create(data: NewUser): Promise<User>;
  updateSystemRole(id: number, role: SystemRole): Promise<User>;
  countBySystemRole(role: SystemRole): Promise<number>;
}

export interface IProjectRepository {
  findById(id: number): Promise<Project | null>;
  /** Kullanıcının üyesi olduğu projeler, rolü ve görev sayılarıyla. */
  findSummariesByMember(userId: number): Promise<ProjectSummary[]>;
  /** Sistem yöneticisi için tüm projeler; `role`, izleyenin varsa üyelik rolüdür. */
  findAllSummaries(viewerId: number): Promise<ProjectSummary[]>;
  create(data: NewProject): Promise<Project>;
  update(id: number, changes: ProjectChanges): Promise<Project>;
  delete(id: number): Promise<void>;
}

export interface IProjectMemberRepository {
  find(projectId: number, userId: number): Promise<ProjectMember | null>;
  listByProject(projectId: number): Promise<ProjectMemberView[]>;
  add(projectId: number, userId: number, role: ProjectRole): Promise<ProjectMember>;
  updateRole(projectId: number, userId: number, role: ProjectRole): Promise<ProjectMember>;
  countByRole(projectId: number, role: ProjectRole): Promise<number>;
  remove(projectId: number, userId: number): Promise<void>;
}

export interface ITaskRepository {
  findById(id: number): Promise<Task | null>;
  findByProject(projectId: number): Promise<Task[]>;
  create(data: NewTask): Promise<Task>;
  update(id: number, changes: TaskChanges): Promise<Task>;
  delete(id: number): Promise<void>;
}

export interface IDependencyRepository {
  findById(id: number): Promise<Dependency | null>;
  findByProject(projectId: number): Promise<Dependency[]>;
  create(data: NewDependency): Promise<Dependency>;
  delete(id: number): Promise<void>;
}

export interface IActivityLogRepository {
  create(data: NewActivityLog): Promise<ActivityLog>;
  findRecentByProject(projectId: number, limit: number): Promise<ActivityLog[]>;
}

/**
 * Abstract Factory (Soyut Fabrika) deseni.
 * Birbiriyle uyumlu çalışması gereken depo ailesini (hepsi MySQL ya da
 * hepsi bellek içi) tek noktadan üretir. Bileşim kökü yapılandırmaya göre
 * yalnızca hangi fabrikanın kullanılacağına karar verir.
 */
export interface RepositoryFactory {
  createUserRepository(): IUserRepository;
  createProjectRepository(): IProjectRepository;
  createProjectMemberRepository(): IProjectMemberRepository;
  createTaskRepository(): ITaskRepository;
  createDependencyRepository(): IDependencyRepository;
  createActivityLogRepository(): IActivityLogRepository;
  /** Altyapı kaynaklarını (ör. bağlantı havuzu) serbest bırakır. */
  close(): Promise<void>;
}
