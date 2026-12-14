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

export enum ProjectRole {
  OWNER = 'OWNER',
  MEMBER = 'MEMBER',
}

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
