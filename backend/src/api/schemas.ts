import { z } from 'zod';
import { ProjectRole, SystemRole, TaskPriority } from '../domain/enums';
import { TaskAction } from '../domain/task-state/TaskState';
import { SchedulingStrategyType } from '../graph/scheduling/SchedulingStrategy';

/**
 * İstek gövdesi / sorgu doğrulama şemaları (DTO doğrulaması).
 * Doğrulama API sınırında bir kez yapılır; servisler tipi garanti edilmiş
 * veriyle çalışır.
 */

const text = (max: number) => z.string().trim().max(max);

export const registerSchema = z.object({
  name: text(100).min(2, 'Ad en az 2 karakter olmalıdır.'),
  email: z.string().trim().email('Geçerli bir e-posta adresi girin.').max(190),
  password: z.string().min(6, 'Parola en az 6 karakter olmalıdır.').max(100),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Geçerli bir e-posta adresi girin.'),
  password: z.string().min(1, 'Parola gerekli.'),
});

export const createProjectSchema = z.object({
  name: text(150).min(1, 'Proje adı gerekli.'),
  description: text(2000).nullish(),
});

export const updateProjectSchema = createProjectSchema
  .partial()
  .refine((v) => Object.values(v).some((x) => x !== undefined), 'Güncellenecek en az bir alan gönderin.');

const projectRole = z.nativeEnum(ProjectRole, { errorMap: () => ({ message: 'Geçersiz proje rolü.' }) });

export const addMemberSchema = z.object({
  email: z.string().trim().email('Geçerli bir e-posta adresi girin.'),
  role: projectRole.default(ProjectRole.MEMBER),
});

export const changeMemberRoleSchema = z.object({ role: projectRole });

export const changeSystemRoleSchema = z.object({
  systemRole: z.nativeEnum(SystemRole, { errorMap: () => ({ message: 'Geçersiz sistem rolü.' }) }),
});

const duration = z.coerce
  .number({ invalid_type_error: 'Süre sayı olmalıdır.' })
  .positive('Süre 0\'dan büyük olmalıdır.')
  .max(10000, 'Süre en fazla 10000 saat olabilir.');

export const createTaskSchema = z.object({
  title: text(200).min(1, 'Görev başlığı gerekli.'),
  description: text(5000).nullish(),
  priority: z.nativeEnum(TaskPriority).default(TaskPriority.MEDIUM),
  durationHours: duration,
});

export const updateTaskSchema = z
  .object({
    title: text(200).min(1, 'Görev başlığı gerekli.'),
    description: text(5000).nullish(),
    priority: z.nativeEnum(TaskPriority),
    durationHours: duration,
  })
  .partial()
  .refine((v) => Object.values(v).some((x) => x !== undefined), 'Güncellenecek en az bir alan gönderin.');

export const changeStatusSchema = z.object({
  action: z.nativeEnum(TaskAction, { errorMap: () => ({ message: 'Geçersiz durum eylemi.' }) }),
});

export const createDependencySchema = z.object({
  taskId: z.coerce.number().int().positive(),
  dependsOnTaskId: z.coerce.number().int().positive(),
});

export const scheduleQuerySchema = z.object({
  strategy: z.nativeEnum(SchedulingStrategyType).default(SchedulingStrategyType.PRIORITY),
});
