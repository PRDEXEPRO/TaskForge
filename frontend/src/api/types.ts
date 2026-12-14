/** Sunucunun JSON yanıtlarıyla birebir eşleşen tipler. */

export type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'DONE';
export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type ProjectRole = 'OWNER' | 'MEMBER';
export type TaskAction = 'start' | 'complete' | 'pause' | 'reopen';
export type StrategyType = 'PRIORITY' | 'SHORTEST_DURATION' | 'CRITICAL_PATH';

export interface User {
  id: number;
  name: string;
  email: string;
}

export interface Project {
  id: number;
  name: string;
  description: string | null;
  ownerId: number;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectSummary extends Project {
  role: ProjectRole;
  taskCount: number;
  doneCount: number;
}

export interface Member {
  projectId: number;
  userId: number;
  role: ProjectRole;
  name: string;
  email: string;
  joinedAt: string;
}

export interface Task {
  id: number;
  projectId: number;
  title: string;
  description: string | null;
  priority: TaskPriority;
  durationHours: number;
  status: TaskStatus;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Dependency {
  id: number;
  projectId: number;
  taskId: number;
  dependsOnTaskId: number;
}

export interface Activity {
  id: number;
  type: string;
  message: string;
  createdAt: string;
}

export interface StrategyInfo {
  type: StrategyType;
  label: string;
  description: string;
}

export interface TaskTiming {
  taskId: number;
  earliestStart: number;
  earliestFinish: number;
  latestStart: number;
  latestFinish: number;
  slack: number;
  isCritical: boolean;
}

export interface Schedule {
  projectId: number;
  strategy: StrategyInfo;
  stats: {
    taskCount: number;
    dependencyCount: number;
    todo: number;
    inProgress: number;
    done: number;
    completionPercent: number;
    sequentialDurationHours: number;
  };
  hasCycle: boolean;
  cycle: Array<{ id: number; title: string }>;
  executionOrder: Array<{
    position: number;
    taskId: number;
    title: string;
    priority: TaskPriority;
    durationHours: number;
    status: TaskStatus;
  }>;
  parallelGroups: Array<{ level: number; taskIds: number[]; durationHours: number }>;
  readyTaskIds: number[];
  blockedTaskIds: number[];
  criticalPath: { taskIds: number[]; totalDurationHours: number; remainingDurationHours: number };
  timings: TaskTiming[];
}

export interface ProjectEvent {
  type: string;
  projectId: number;
  actor: { id: number; name: string };
  message: string;
  occurredAt: string;
}

export interface TaskInput {
  title: string;
  description?: string | null;
  priority: TaskPriority;
  durationHours: number;
}
