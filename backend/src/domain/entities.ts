import { ProjectRole, SystemRole, TaskPriority, TaskStatus } from './enums';

/**
 * Alan varlıkları (entities).
 * Varlıklar saf veri kayıtlarıdır; davranış, ilgili alan sınıflarında
 * toplanmıştır (TaskStateMachine, DependencyGraph, CycleDetector ...).
 * Böylece varlıklar hem MySQL satırlarından hem de bellek içi depodan
 * kolayca üretilebilir ve JSON'a sorunsuz dönüştürülür.
 */

export interface User {
  id: number;
  name: string;
  email: string;
  passwordHash: string;
  systemRole: SystemRole;
  createdAt: Date;
}

/** Parola özeti olmadan dışarıya açılabilen kullanıcı görünümü. */
export type PublicUser = Omit<User, 'passwordHash'>;

export function toPublicUser(user: User): PublicUser {
  const { passwordHash: _ignored, ...publicUser } = user;
  return publicUser;
}

export interface Project {
  id: number;
  name: string;
  description: string | null;
  ownerId: number;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Kullanıcının proje listesinde gördüğü özet bilgi.
 * `role` kullanıcının projedeki rolüdür; sistem yöneticisi üyesi olmadığı
 * projeleri de gördüğünden bu alan `null` olabilir.
 */
export interface ProjectSummary extends Project {
  role: ProjectRole | null;
  taskCount: number;
  doneCount: number;
}

export interface ProjectMember {
  projectId: number;
  userId: number;
  role: ProjectRole;
  joinedAt: Date;
}

/** Üye listesi için kullanıcı bilgisiyle zenginleştirilmiş üyelik. */
export interface ProjectMemberView extends ProjectMember {
  name: string;
  email: string;
}

export interface Task {
  id: number;
  projectId: number;
  title: string;
  description: string | null;
  priority: TaskPriority;
  durationHours: number;
  status: TaskStatus;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Yönlü bağımlılık kenarı: `taskId` görevi, `dependsOnTaskId` görevi
 * tamamlanmadan başlayamaz. Grafikte kenar yönü: dependsOnTaskId -> taskId.
 */
export interface Dependency {
  id: number;
  projectId: number;
  taskId: number;
  dependsOnTaskId: number;
  createdAt: Date;
}

export interface ActivityLog {
  id: number;
  projectId: number;
  userId: number | null;
  type: string;
  message: string;
  createdAt: Date;
}

// ---- Oluşturma / güncelleme veri tipleri (DTO) ----

export type NewUser = Pick<User, 'name' | 'email' | 'passwordHash' | 'systemRole'>;
export type NewProject = Pick<Project, 'name' | 'description' | 'ownerId'>;
export type ProjectChanges = Partial<Pick<Project, 'name' | 'description'>>;
export type NewTask = Pick<Task, 'projectId' | 'title' | 'description' | 'priority' | 'durationHours'>;
export type TaskChanges = Partial<
  Pick<Task, 'title' | 'description' | 'priority' | 'durationHours' | 'status' | 'completedAt'>
>;
export type NewDependency = Pick<Dependency, 'projectId' | 'taskId' | 'dependsOnTaskId'>;
export type NewActivityLog = Pick<ActivityLog, 'projectId' | 'userId' | 'type' | 'message'>;
