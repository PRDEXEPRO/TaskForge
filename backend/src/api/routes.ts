import { Router } from 'express';
import { AppContainer } from '../container';
import { AuthController } from './controllers/AuthController';
import { DependencyController } from './controllers/DependencyController';
import { ProjectController } from './controllers/ProjectController';
import { ScheduleController } from './controllers/ScheduleController';
import { TaskController } from './controllers/TaskController';
import { asyncHandler as h, authenticate, requireProjectAccess, validate } from './middleware';
import {
  addMemberSchema,
  changeStatusSchema,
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
 * Proje altındaki tüm kaynaklar `/projects/:projectId/...` altında toplanır;
 * erişim denetimi bir kez, router seviyesinde yapılır.
 */
export function createApiRouter(c: AppContainer): Router {
  const auth = new AuthController(c.authService);
  const projects = new ProjectController(c.projectService, c.activityService);
  const tasks = new TaskController(c.taskService);
  const deps = new DependencyController(c.dependencyService);
  const schedule = new ScheduleController(c.scheduleService);

  const requireAuth = authenticate(c.tokens);
  const member = requireProjectAccess(c.access, 'member');
  const owner = requireProjectAccess(c.access, 'owner');

  const api = Router();

  api.get('/health', (_req, res) => res.json({ status: 'ok', driver: c.config.dbDriver }));

  // ---- Kimlik doğrulama ----
  api.post('/auth/register', validate(registerSchema), h(auth.register));
  api.post('/auth/login', validate(loginSchema), h(auth.login));
  api.get('/auth/me', requireAuth, h(auth.me));

  // ---- Sıralama stratejileri (proje bağımsız) ----
  api.get('/schedule/strategies', requireAuth, h(schedule.strategies));

  // ---- Projeler ----
  api.get('/projects', requireAuth, h(projects.list));
  api.post('/projects', requireAuth, validate(createProjectSchema), h(projects.create));

  const project = Router({ mergeParams: true });
  api.use('/projects/:projectId', requireAuth, project);

  project.get('/', member, h(projects.get));
  project.patch('/', owner, validate(updateProjectSchema), h(projects.update));
  project.delete('/', owner, h(projects.remove));

  project.get('/members', member, h(projects.listMembers));
  project.post('/members', owner, validate(addMemberSchema), h(projects.addMember));
  project.delete('/members/:userId', owner, h(projects.removeMember));

  project.get('/activity', member, h(projects.listActivity));

  // ---- Görevler ----
  project.get('/tasks', member, h(tasks.list));
  project.post('/tasks', member, validate(createTaskSchema), h(tasks.create));
  project.patch('/tasks/:taskId', member, validate(updateTaskSchema), h(tasks.update));
  project.delete('/tasks/:taskId', member, h(tasks.remove));
  project.post('/tasks/:taskId/status', member, validate(changeStatusSchema), h(tasks.changeStatus));

  // ---- Bağımlılıklar ----
  project.get('/dependencies', member, h(deps.list));
  project.post('/dependencies', member, validate(createDependencySchema), h(deps.create));
  project.delete('/dependencies/:dependencyId', member, h(deps.remove));

  // ---- Akıllı iş sıralama analizi ----
  project.get('/schedule', member, validate(scheduleQuerySchema, 'query'), h(schedule.analyze));

  return api;
}
