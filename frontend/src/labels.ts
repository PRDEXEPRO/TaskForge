import { TaskPriority, TaskStatus } from './api/types';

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

export const formatHours = (hours: number) => `${Number.isInteger(hours) ? hours : hours.toFixed(1)} sa`;

export const formatTime = (iso: string) =>
  new Date(iso).toLocaleString('tr-TR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
