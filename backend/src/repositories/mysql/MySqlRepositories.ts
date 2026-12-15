import { RowDataPacket } from 'mysql2/promise';
import {
  ActivityLog,
  Dependency,
  NewActivityLog,
  NewDependency,
  NewProject,
  NewTask,
  NewUser,
  Project,
  ProjectChanges,
  ProjectMember,
  ProjectMemberView,
  ProjectSummary,
  Task,
  TaskChanges,
  User,
} from '../../domain/entities';
import { ProjectRole, SystemRole, TaskPriority, TaskStatus } from '../../domain/enums';
import { NotFoundError } from '../../domain/errors';
import {
  IActivityLogRepository,
  IDependencyRepository,
  IProjectMemberRepository,
  IProjectRepository,
  ITaskRepository,
  IUserRepository,
  RepositoryFactory,
} from '../interfaces';
import { Database } from './Database';

type Row = RowDataPacket & Record<string, any>;

// ---------------------------------------------------------------------------
// Satır -> varlık eşleyicileri (tek yerde, DRY)
// ---------------------------------------------------------------------------

const toUser = (r: Row): User => ({
  id: r.id,
  name: r.name,
  email: r.email,
  passwordHash: r.password_hash,
  systemRole: r.system_role as SystemRole,
  createdAt: new Date(r.created_at),
});

const toProject = (r: Row): Project => ({
  id: r.id,
  name: r.name,
  description: r.description,
  ownerId: r.owner_id,
  createdAt: new Date(r.created_at),
  updatedAt: new Date(r.updated_at),
});

const toMember = (r: Row): ProjectMember => ({
  projectId: r.project_id,
  userId: r.user_id,
  role: r.role as ProjectRole,
  joinedAt: new Date(r.joined_at),
});

const toTask = (r: Row): Task => ({
  id: r.id,
  projectId: r.project_id,
  title: r.title,
  description: r.description,
  priority: r.priority as TaskPriority,
  durationHours: Number(r.duration_hours),
  status: r.status as TaskStatus,
  completedAt: r.completed_at ? new Date(r.completed_at) : null,
  createdAt: new Date(r.created_at),
  updatedAt: new Date(r.updated_at),
});

const toDependency = (r: Row): Dependency => ({
  id: r.id,
  projectId: r.project_id,
  taskId: r.task_id,
  dependsOnTaskId: r.depends_on_task_id,
  createdAt: new Date(r.created_at),
});

const toActivity = (r: Row): ActivityLog => ({
  id: r.id,
  projectId: r.project_id,
  userId: r.user_id,
  type: r.type,
  message: r.message,
  createdAt: new Date(r.created_at),
});

/** Alan adlarını kolon adlarına çevirerek dinamik ve güvenli bir SET ifadesi üretir. */
function buildSet(changes: object, columns: Record<string, string>): { sql: string; params: unknown[] } {
  const entries = Object.entries(changes).filter(([key, value]) => value !== undefined && key in columns);
  return {
    sql: entries.map(([key]) => `${columns[key]} = ?`).join(', '),
    params: entries.map(([, value]) => value),
  };
}

// ---------------------------------------------------------------------------
// Depolar
// ---------------------------------------------------------------------------

export class MySqlUserRepository implements IUserRepository {
  constructor(private readonly db: Database) {}

  async findById(id: number): Promise<User | null> {
    const rows = await this.db.query<Row>('SELECT * FROM users WHERE id = ?', [id]);
    return rows[0] ? toUser(rows[0]) : null;
  }

  async findByEmail(email: string): Promise<User | null> {
    const rows = await this.db.query<Row>('SELECT * FROM users WHERE email = ?', [email.toLowerCase()]);
    return rows[0] ? toUser(rows[0]) : null;
  }

  async list(): Promise<User[]> {
    const rows = await this.db.query<Row>('SELECT * FROM users ORDER BY id');
    return rows.map(toUser);
  }

  async create(data: NewUser): Promise<User> {
    const result = await this.db.execute(
      'INSERT INTO users (name, email, password_hash, system_role) VALUES (?, ?, ?, ?)',
      [data.name, data.email.toLowerCase(), data.passwordHash, data.systemRole],
    );
    return (await this.findById(result.insertId))!;
  }

  async updateSystemRole(id: number, role: SystemRole): Promise<User> {
    await this.db.execute('UPDATE users SET system_role = ? WHERE id = ?', [role, id]);
    const user = await this.findById(id);
    if (!user) throw new NotFoundError('Kullanıcı bulunamadı.');
    return user;
  }

  async countBySystemRole(role: SystemRole): Promise<number> {
    const rows = await this.db.query<Row>('SELECT COUNT(*) AS n FROM users WHERE system_role = ?', [role]);
    return Number(rows[0]?.n ?? 0);
  }
}

export class MySqlProjectRepository implements IProjectRepository {
  constructor(private readonly db: Database) {}

  async findById(id: number): Promise<Project | null> {
    const rows = await this.db.query<Row>('SELECT * FROM projects WHERE id = ?', [id]);
    return rows[0] ? toProject(rows[0]) : null;
  }

  async findSummariesByMember(userId: number): Promise<ProjectSummary[]> {
    return this.summaries(userId, true);
  }

  async findAllSummaries(viewerId: number): Promise<ProjectSummary[]> {
    return this.summaries(viewerId, false);
  }

  /** Tek sorgu iki kullanım için: yalnızca üyesi olunan projeler ya da tümü (DRY). */
  private async summaries(viewerId: number, onlyMember: boolean): Promise<ProjectSummary[]> {
    const rows = await this.db.query<Row>(
      `SELECT p.*, m.role,
              COUNT(t.id) AS task_count,
              COALESCE(SUM(t.status = 'DONE'), 0) AS done_count
         FROM projects p
         ${onlyMember ? 'JOIN' : 'LEFT JOIN'} project_members m ON m.project_id = p.id AND m.user_id = ?
         LEFT JOIN tasks t ON t.project_id = p.id
        GROUP BY p.id, m.role
        ORDER BY p.updated_at DESC`,
      [viewerId],
    );
    return rows.map((r) => ({
      ...toProject(r),
      role: (r.role as ProjectRole | null) ?? null,
      taskCount: Number(r.task_count),
      doneCount: Number(r.done_count),
    }));
  }

  async create(data: NewProject): Promise<Project> {
    const result = await this.db.execute('INSERT INTO projects (name, description, owner_id) VALUES (?, ?, ?)', [
      data.name,
      data.description,
      data.ownerId,
    ]);
    return (await this.findById(result.insertId))!;
  }

  async update(id: number, changes: ProjectChanges): Promise<Project> {
    const set = buildSet(changes, { name: 'name', description: 'description' });
    if (set.sql) {
      await this.db.execute(`UPDATE projects SET ${set.sql} WHERE id = ?`, [...set.params, id]);
    }
    const project = await this.findById(id);
    if (!project) throw new NotFoundError('Proje bulunamadı.');
    return project;
  }

  async delete(id: number): Promise<void> {
    await this.db.execute('DELETE FROM projects WHERE id = ?', [id]);
  }
}

export class MySqlProjectMemberRepository implements IProjectMemberRepository {
  constructor(private readonly db: Database) {}

  async find(projectId: number, userId: number): Promise<ProjectMember | null> {
    const rows = await this.db.query<Row>('SELECT * FROM project_members WHERE project_id = ? AND user_id = ?', [
      projectId,
      userId,
    ]);
    return rows[0] ? toMember(rows[0]) : null;
  }

  async listByProject(projectId: number): Promise<ProjectMemberView[]> {
    const rows = await this.db.query<Row>(
      `SELECT m.*, u.name, u.email
         FROM project_members m
         JOIN users u ON u.id = m.user_id
        WHERE m.project_id = ?
        ORDER BY FIELD(m.role, 'MANAGER', 'MEMBER', 'VIEWER'), m.joined_at`,
      [projectId],
    );
    return rows.map((r) => ({ ...toMember(r), name: r.name, email: r.email }));
  }

  async add(projectId: number, userId: number, role: ProjectRole): Promise<ProjectMember> {
    await this.db.execute('INSERT INTO project_members (project_id, user_id, role) VALUES (?, ?, ?)', [
      projectId,
      userId,
      role,
    ]);
    return (await this.find(projectId, userId))!;
  }

  async updateRole(projectId: number, userId: number, role: ProjectRole): Promise<ProjectMember> {
    await this.db.execute('UPDATE project_members SET role = ? WHERE project_id = ? AND user_id = ?', [
      role,
      projectId,
      userId,
    ]);
    const member = await this.find(projectId, userId);
    if (!member) throw new NotFoundError('Kullanıcı bu projenin üyesi değil.');
    return member;
  }

  async countByRole(projectId: number, role: ProjectRole): Promise<number> {
    const rows = await this.db.query<Row>(
      'SELECT COUNT(*) AS n FROM project_members WHERE project_id = ? AND role = ?',
      [projectId, role],
    );
    return Number(rows[0]?.n ?? 0);
  }

  async remove(projectId: number, userId: number): Promise<void> {
    await this.db.execute('DELETE FROM project_members WHERE project_id = ? AND user_id = ?', [projectId, userId]);
  }
}

export class MySqlTaskRepository implements ITaskRepository {
  constructor(private readonly db: Database) {}

  async findById(id: number): Promise<Task | null> {
    const rows = await this.db.query<Row>('SELECT * FROM tasks WHERE id = ?', [id]);
    return rows[0] ? toTask(rows[0]) : null;
  }

  async findByProject(projectId: number): Promise<Task[]> {
    const rows = await this.db.query<Row>('SELECT * FROM tasks WHERE project_id = ? ORDER BY id', [projectId]);
    return rows.map(toTask);
  }

  async create(data: NewTask): Promise<Task> {
    const result = await this.db.execute(
      'INSERT INTO tasks (project_id, title, description, priority, duration_hours) VALUES (?, ?, ?, ?, ?)',
      [data.projectId, data.title, data.description, data.priority, data.durationHours],
    );
    return (await this.findById(result.insertId))!;
  }

  async update(id: number, changes: TaskChanges): Promise<Task> {
    const set = buildSet(changes, {
      title: 'title',
      description: 'description',
      priority: 'priority',
      durationHours: 'duration_hours',
      status: 'status',
      completedAt: 'completed_at',
    });
    if (set.sql) {
      await this.db.execute(`UPDATE tasks SET ${set.sql} WHERE id = ?`, [...set.params, id]);
    }
    const task = await this.findById(id);
    if (!task) throw new NotFoundError('Görev bulunamadı.');
    return task;
  }

  async delete(id: number): Promise<void> {
    await this.db.execute('DELETE FROM tasks WHERE id = ?', [id]);
  }
}

export class MySqlDependencyRepository implements IDependencyRepository {
  constructor(private readonly db: Database) {}

  async findById(id: number): Promise<Dependency | null> {
    const rows = await this.db.query<Row>('SELECT * FROM task_dependencies WHERE id = ?', [id]);
    return rows[0] ? toDependency(rows[0]) : null;
  }

  async findByProject(projectId: number): Promise<Dependency[]> {
    const rows = await this.db.query<Row>('SELECT * FROM task_dependencies WHERE project_id = ? ORDER BY id', [
      projectId,
    ]);
    return rows.map(toDependency);
  }

  async create(data: NewDependency): Promise<Dependency> {
    const result = await this.db.execute(
      'INSERT INTO task_dependencies (project_id, task_id, depends_on_task_id) VALUES (?, ?, ?)',
      [data.projectId, data.taskId, data.dependsOnTaskId],
    );
    return (await this.findById(result.insertId))!;
  }

  async delete(id: number): Promise<void> {
    await this.db.execute('DELETE FROM task_dependencies WHERE id = ?', [id]);
  }
}

export class MySqlActivityLogRepository implements IActivityLogRepository {
  constructor(private readonly db: Database) {}

  async create(data: NewActivityLog): Promise<ActivityLog> {
    const result = await this.db.execute(
      'INSERT INTO activity_logs (project_id, user_id, type, message) VALUES (?, ?, ?, ?)',
      [data.projectId, data.userId, data.type, data.message],
    );
    const rows = await this.db.query<Row>('SELECT * FROM activity_logs WHERE id = ?', [result.insertId]);
    return toActivity(rows[0]);
  }

  async findRecentByProject(projectId: number, limit: number): Promise<ActivityLog[]> {
    const rows = await this.db.query<Row>(
      'SELECT * FROM activity_logs WHERE project_id = ? ORDER BY created_at DESC, id DESC LIMIT ?',
      [projectId, limit],
    );
    return rows.map(toActivity);
  }
}

/** MySQL depo ailesini üreten somut fabrika. */
export class MySqlRepositoryFactory implements RepositoryFactory {
  constructor(private readonly db: Database) {}

  createUserRepository(): IUserRepository {
    return new MySqlUserRepository(this.db);
  }

  createProjectRepository(): IProjectRepository {
    return new MySqlProjectRepository(this.db);
  }

  createProjectMemberRepository(): IProjectMemberRepository {
    return new MySqlProjectMemberRepository(this.db);
  }

  createTaskRepository(): ITaskRepository {
    return new MySqlTaskRepository(this.db);
  }

  createDependencyRepository(): IDependencyRepository {
    return new MySqlDependencyRepository(this.db);
  }

  createActivityLogRepository(): IActivityLogRepository {
    return new MySqlActivityLogRepository(this.db);
  }

  close(): Promise<void> {
    return this.db.close();
  }
}
