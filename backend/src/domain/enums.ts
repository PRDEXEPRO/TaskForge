/**
 * Alan (domain) genelinde kullanılan sabit kümeler.
 * String enum tercih edildi: veritabanındaki ENUM kolonlarıyla ve
 * JSON yanıtlarıyla birebir aynı değerleri taşırlar.
 */

export enum TaskStatus {
  TODO = 'TODO',
  IN_PROGRESS = 'IN_PROGRESS',
  DONE = 'DONE',
}

export enum TaskPriority {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
  CRITICAL = 'CRITICAL',
}

/** Sistem genelindeki rol: tüm projeler üzerinde yetkili yönetici ya da standart kullanıcı. */
export enum SystemRole {
  ADMIN = 'ADMIN',
  USER = 'USER',
}

/** Bir kullanıcının belirli bir projedeki rolü. */
export enum ProjectRole {
  MANAGER = 'MANAGER',
  MEMBER = 'MEMBER',
  VIEWER = 'VIEWER',
}

export const SYSTEM_ROLE_LABEL: Readonly<Record<SystemRole, string>> = {
  [SystemRole.ADMIN]: 'Sistem yöneticisi',
  [SystemRole.USER]: 'Standart kullanıcı',
};

export const PROJECT_ROLE_LABEL: Readonly<Record<ProjectRole, string>> = {
  [ProjectRole.MANAGER]: 'Proje yöneticisi',
  [ProjectRole.MEMBER]: 'Proje çalışanı',
  [ProjectRole.VIEWER]: 'Görüntüleyici',
};

/** Sıralama algoritmalarında önceliği sayısal olarak karşılaştırmak için ağırlıklar. */
export const PRIORITY_WEIGHT: Readonly<Record<TaskPriority, number>> = {
  [TaskPriority.LOW]: 1,
  [TaskPriority.MEDIUM]: 2,
  [TaskPriority.HIGH]: 3,
  [TaskPriority.CRITICAL]: 4,
};

export const TASK_STATUS_LABEL: Readonly<Record<TaskStatus, string>> = {
  [TaskStatus.TODO]: 'Yapılacak',
  [TaskStatus.IN_PROGRESS]: 'Devam ediyor',
  [TaskStatus.DONE]: 'Tamamlandı',
};
