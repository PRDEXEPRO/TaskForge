import { Permission, ProjectAccess, ProjectRole, SystemRole, TaskPriority, TaskStatus } from './api/types';

export const STATUS_LABEL: Record<TaskStatus, string> = {
  TODO: 'Yapılacak',
  IN_PROGRESS: 'Devam ediyor',
  DONE: 'Tamamlandı',
};

export const PRIORITY_LABEL: Record<TaskPriority, string> = {
  LOW: 'Düşük',
  MEDIUM: 'Orta',
  HIGH: 'Yüksek',
  CRITICAL: 'Kritik',
};

export const PRIORITIES: TaskPriority[] = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];

export const PROJECT_ROLE_LABEL: Record<ProjectRole, string> = {
  MANAGER: 'Proje yöneticisi',
  MEMBER: 'Proje çalışanı',
  VIEWER: 'Görüntüleyici',
};

export const PROJECT_ROLE_HINT: Record<ProjectRole, string> = {
  MANAGER: 'Tüm proje yetkileri: ekip, proje ayarları, görev silme',
  MEMBER: 'Görev ekler, düzenler, durumunu değiştirir; bağımlılık yönetir',
  VIEWER: 'Yalnızca görüntüler; hiçbir değişiklik yapamaz',
};

export const PROJECT_ROLES: ProjectRole[] = ['MANAGER', 'MEMBER', 'VIEWER'];

export const SYSTEM_ROLE_LABEL: Record<SystemRole, string> = {
  ADMIN: 'Sistem yöneticisi',
  USER: 'Standart kullanıcı',
};

/** Yetki kontrolü tek noktada: bileşenler rol adı değil yetki sorar (sunucudaki RBAC ile aynı dil). */
export const can = (access: ProjectAccess | null | undefined, permission: Permission) =>
  Boolean(access?.permissions.includes(permission));

export const formatHours = (hours: number) => `${Number.isInteger(hours) ? hours : hours.toFixed(1)} sa`;

export const formatTime = (iso: string) =>
  new Date(iso).toLocaleString('tr-TR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
