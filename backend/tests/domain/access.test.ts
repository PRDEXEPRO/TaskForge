import { describe, expect, it } from 'vitest';
import { AccessGrant, Permission, ROLE_PERMISSIONS } from '../../src/domain/access/permissions';
import { ProjectRole, SystemRole } from '../../src/domain/enums';
import { ForbiddenError, NotFoundError } from '../../src/domain/errors';
import { InMemoryRepositoryFactory } from '../../src/repositories/memory/InMemoryRepositories';
import { AdminAccessStrategy, MembershipAccessStrategy } from '../../src/services/access/ProjectAccessStrategy';
import { ProjectAccessPolicy } from '../../src/services/ProjectAccessPolicy';

describe('RBAC yetki matrisi', () => {
  it('roller hiyerarşiktir: her rol bir alttakinin tüm yetkilerini içerir', () => {
    const viewer = ROLE_PERMISSIONS[ProjectRole.VIEWER];
    const member = ROLE_PERMISSIONS[ProjectRole.MEMBER];
    const manager = ROLE_PERMISSIONS[ProjectRole.MANAGER];
    expect([...viewer].every((p) => member.has(p))).toBe(true);
    expect([...member].every((p) => manager.has(p))).toBe(true);
    expect(manager.size).toBe(Object.values(Permission).length);
  });

  it('görüntüleyici yalnızca okur; çalışan görev siler ve ekip yönetemez', () => {
    expect([...ROLE_PERMISSIONS[ProjectRole.VIEWER]]).toEqual([Permission.PROJECT_VIEW]);
    const member = AccessGrant.forRole(ProjectRole.MEMBER);
    expect(member.can(Permission.TASK_CREATE)).toBe(true);
    expect(member.can(Permission.TASK_DELETE)).toBe(false);
    expect(member.can(Permission.MEMBER_MANAGE)).toBe(false);
  });

  it('yetki yoksa açıklayıcı ForbiddenError fırlatır', () => {
    expect(() => AccessGrant.forRole(ProjectRole.VIEWER).require(Permission.TASK_CREATE)).toThrow(ForbiddenError);
    expect(() => AccessGrant.forRole(ProjectRole.VIEWER).require(Permission.TASK_CREATE)).toThrow(/görev ekleme/);
  });
});

describe('ProjectAccessPolicy + erişim stratejileri (Strategy)', () => {
  async function setup() {
    const factory = new InMemoryRepositoryFactory();
    const users = factory.createUserRepository();
    const projects = factory.createProjectRepository();
    const members = factory.createProjectMemberRepository();
    const user = await users.create({ name: 'U', email: 'u@x.com', passwordHash: 'h', systemRole: SystemRole.USER });
    const admin = await users.create({ name: 'A', email: 'a@x.com', passwordHash: 'h', systemRole: SystemRole.ADMIN });
    const project = await projects.create({ name: 'P', description: null, ownerId: user.id });
    const policy = new ProjectAccessPolicy(projects, users, {
      [SystemRole.ADMIN]: new AdminAccessStrategy(members),
      [SystemRole.USER]: new MembershipAccessStrategy(members),
    });
    return { users, members, policy, user, admin, project };
  }

  it('standart kullanıcı üye değilse 403, üyeyse rolü kadar yetki', async () => {
    const { policy, members, user, project } = await setup();
    await expect(policy.resolve(project.id, user.id)).rejects.toBeInstanceOf(ForbiddenError);
    await members.add(project.id, user.id, ProjectRole.VIEWER);
    const grant = await policy.resolve(project.id, user.id);
    expect(grant.role).toBe(ProjectRole.VIEWER);
    await expect(policy.authorize(project.id, user.id, Permission.TASK_CREATE)).rejects.toBeInstanceOf(ForbiddenError);
  });

  it('sistem yöneticisi üye olmadan tüm yetkilere sahiptir', async () => {
    const { policy, admin, project } = await setup();
    const grant = await policy.authorize(project.id, admin.id, Permission.PROJECT_DELETE);
    expect(grant.viaAdmin).toBe(true);
    expect(grant.role).toBeNull();
  });

  it('strateji, sistem rolü değişince bir sonraki istekte değişir', async () => {
    const { policy, users, user, project } = await setup();
    await expect(policy.resolve(project.id, user.id)).rejects.toBeInstanceOf(ForbiddenError);
    await users.updateSystemRole(user.id, SystemRole.ADMIN);
    expect((await policy.resolve(project.id, user.id)).viaAdmin).toBe(true);
  });

  it('olmayan proje için 404', async () => {
    const { policy, admin } = await setup();
    await expect(policy.resolve(999, admin.id)).rejects.toBeInstanceOf(NotFoundError);
  });
});
