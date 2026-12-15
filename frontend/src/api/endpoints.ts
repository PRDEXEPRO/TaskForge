import { http } from './httpClient';
import {
  Activity,
  Dependency,
  Member,
  Project,
  ProjectAccess,
  ProjectSummary,
  ProjectRole,
  Schedule,
  StrategyInfo,
  StrategyType,
  SystemRole,
  Task,
  TaskAction,
  TaskInput,
  User,
} from './types';

/** Kaynak bazında gruplanmış API çağrıları; bileşenler URL bilmez. */

interface AuthResponse {
  user: User;
  token: string;
}

export const authApi = {
  login: (email: string, password: string) => http.post<AuthResponse>('/auth/login', { email, password }),
  register: (name: string, email: string, password: string) =>
    http.post<AuthResponse>('/auth/register', { name, email, password }),
  me: () => http.get<{ user: User }>('/auth/me').then((r) => r.user),
};

export const projectApi = {
  list: () => http.get<{ projects: ProjectSummary[] }>('/projects').then((r) => r.projects),
  create: (name: string, description: string) =>
    http.post<{ project: Project }>('/projects', { name, description }).then((r) => r.project),
  get: (id: number) => http.get<{ project: Project; access: ProjectAccess }>(`/projects/${id}`),
  update: (id: number, changes: { name?: string; description?: string | null }) =>
    http.patch<{ project: Project }>(`/projects/${id}`, changes).then((r) => r.project),
  remove: (id: number) => http.delete(`/projects/${id}`),
  members: (id: number) => http.get<{ members: Member[] }>(`/projects/${id}/members`).then((r) => r.members),
  addMember: (id: number, email: string, role: ProjectRole) => http.post(`/projects/${id}/members`, { email, role }),
  changeMemberRole: (id: number, userId: number, role: ProjectRole) =>
    http.patch(`/projects/${id}/members/${userId}`, { role }),
  removeMember: (id: number, userId: number) => http.delete(`/projects/${id}/members/${userId}`),
  activity: (id: number) =>
    http.get<{ activities: Activity[] }>(`/projects/${id}/activity`).then((r) => r.activities),
};

export const taskApi = {
  list: (projectId: number) => http.get<{ tasks: Task[] }>(`/projects/${projectId}/tasks`).then((r) => r.tasks),
  create: (projectId: number, input: TaskInput) =>
    http.post<{ task: Task }>(`/projects/${projectId}/tasks`, input).then((r) => r.task),
  update: (projectId: number, taskId: number, input: Partial<TaskInput>) =>
    http.patch<{ task: Task }>(`/projects/${projectId}/tasks/${taskId}`, input).then((r) => r.task),
  remove: (projectId: number, taskId: number) => http.delete(`/projects/${projectId}/tasks/${taskId}`),
  changeStatus: (projectId: number, taskId: number, action: TaskAction) =>
    http.post<{ task: Task }>(`/projects/${projectId}/tasks/${taskId}/status`, { action }).then((r) => r.task),
};

export const dependencyApi = {
  list: (projectId: number) =>
    http.get<{ dependencies: Dependency[] }>(`/projects/${projectId}/dependencies`).then((r) => r.dependencies),
  add: (projectId: number, taskId: number, dependsOnTaskId: number) =>
    http.post(`/projects/${projectId}/dependencies`, { taskId, dependsOnTaskId }),
  remove: (projectId: number, dependencyId: number) =>
    http.delete(`/projects/${projectId}/dependencies/${dependencyId}`),
};

export const scheduleApi = {
  strategies: () => http.get<{ strategies: StrategyInfo[] }>('/schedule/strategies').then((r) => r.strategies),
  analyze: (projectId: number, strategy: StrategyType) =>
    http.get<{ schedule: Schedule }>(`/projects/${projectId}/schedule?strategy=${strategy}`).then((r) => r.schedule),
};

export const adminApi = {
  users: () => http.get<{ users: User[] }>('/admin/users').then((r) => r.users),
  changeSystemRole: (userId: number, systemRole: SystemRole) =>
    http.patch<{ user: User }>(`/admin/users/${userId}`, { systemRole }).then((r) => r.user),
};
