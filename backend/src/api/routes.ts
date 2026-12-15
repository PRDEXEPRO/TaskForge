import { Router } from 'express';
import { AppContainer } from '../container';
import { Permission } from '../domain/access/permissions';
import { SystemRole } from '../domain/enums';
import { AdminController } from './controllers/AdminController';
import { AuthController } from './controllers/AuthController';
import { DependencyController } from './controllers/DependencyController';
import { ProjectController } from './controllers/ProjectController';
import { ScheduleController } from './controllers/ScheduleController';
import { TaskController } from './controllers/TaskController';
import { asyncHandler as h, authenticate, requirePermission, requireSystemRole, validate } from './middleware';
import {
  addMemberSchema,
  changeMemberRoleSchema,
  changeStatusSchema,
  changeSystemRoleSchema,
  createDependencySchema,
  createProjectSchema,
  createTaskSchema,
  loginSchema,
  registerSchema,
  scheduleQuerySchema,
  updateProjectSchema,
  updateTaskSchema,
} from './schemas';

/**
 * REST uç noktaları.
 * Proje altındaki tüm kaynaklar `/projects/:projectId/...` altında toplanır.
 * Her rota yalnızca gerektirdiği yetkiyi bildirir (`can(Permission.X)`);
 * hangi rolün o yetkiye sahip olduğu RBAC matrisinde tanımlıdır.
 */
export function createApiRouter(c: AppContainer): Router {
  const auth = new AuthController(c.authService);
  const admin = new AdminController(c.userAdminService);
  const projects = new ProjectController(c.projectService, c.activityService);
  const tasks = new TaskController(c.taskService);
  const deps = new DependencyController(c.dependencyService);
  const schedule = new ScheduleController(c.scheduleService);

  const requireAuth = authenticate(c.tokens);
  const can = (permission: Permission) => requirePermission(c.access, permission);
  const requireAdmin = requireSystemRole(c.access, SystemRole.ADMIN);

  const api = Router();

  api.get('/health', (_req, res) => res.json({ status: 'ok', driver: c.config.dbDriver }));

  // ---- Kimlik doğrulama ----
  api.post('/auth/register', validate(registerSchema), h(auth.register));
  api.post('/auth/login', validate(loginSchema), h(auth.login));
  api.get('/auth/me', requireAuth, h(auth.me));

  // ---- Sistem yönetimi (yalnızca ADMIN) ----
  api.get('/admin/users', requireAuth, requireAdmin, h(admin.listUsers));
  api.patch(
    '/admin/users/:userId',
    requireAuth,
    requireAdmin,
    validate(changeSystemRoleSchema),
    h(admin.changeSystemRole),
  );

  // ---- Sıralama stratejileri (proje bağımsız) ----
  api.get('/schedule/strategies', requireAuth, h(schedule.strategies));

  // ---- Projeler ----
  api.get('/projects', requireAuth, h(projects.list));
  api.post('/projects', requireAuth, validate(createProjectSchema), h(projects.create));

  const project = Router({ mergeParams: true });
  api.use('/projects/:projectId', requireAuth, project);

  const view = can(Permission.PROJECT_VIEW);

  project.get('/', view, h(projects.get));
  project.patch('/', can(Permission.PROJECT_UPDATE), validate(updateProjectSchema), h(projects.update));
  project.delete('/', can(Permission.PROJECT_DELETE), h(projects.remove));

  // ---- Ekip ----
  const manageMembers = can(Permission.MEMBER_MANAGE);
  project.get('/members', view, h(projects.listMembers));
  project.post('/members', manageMembers, validate(addMemberSchema), h(projects.addMember));
  project.patch('/members/:userId', manageMembers, validate(changeMemberRoleSchema), h(projects.changeMemberRole));
  project.delete('/members/:userId', manageMembers, h(projects.removeMember));

  project.get('/activity', view, h(projects.listActivity));

  // ---- Görevler ----
  project.get('/tasks', view, h(tasks.list));
  project.post('/tasks', can(Permission.TASK_CREATE), validate(createTaskSchema), h(tasks.create));
  project.patch('/tasks/:taskId', can(Permission.TASK_UPDATE), validate(updateTaskSchema), h(tasks.update));
  project.delete('/tasks/:taskId', can(Permission.TASK_DELETE), h(tasks.remove));
  project.post(
    '/tasks/:taskId/status',
    can(Permission.TASK_STATUS_CHANGE),
    validate(changeStatusSchema),
    h(tasks.changeStatus),
  );

  // ---- Bağımlılıklar ----
  const manageDeps = can(Permission.DEPENDENCY_MANAGE);
  project.get('/dependencies', view, h(deps.list));
  project.post('/dependencies', manageDeps, validate(createDependencySchema), h(deps.create));
  project.delete('/dependencies/:dependencyId', manageDeps, h(deps.remove));

  // ---- Akıllı iş sıralama analizi ----
  project.get('/schedule', view, validate(scheduleQuerySchema, 'query'), h(schedule.analyze));

  return api;
}
