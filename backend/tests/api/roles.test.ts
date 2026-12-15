import { beforeEach, describe, expect, it } from 'vitest';
import { SystemRole } from '../../src/domain/enums';
import { bearer, createTestApp, registerUser, TestApp } from './testApp';

/**
 * Rol tabanlı yetkilendirme — uçtan uca.
 * Rotalar yetki ister, roller RBAC matrisinden yetki alır; bu testler
 * dört rolün (yönetici, proje yöneticisi, çalışan, görüntüleyici)
 * API sınırında doğru davranışı gösterdiğini doğrular.
 */
describe('Roller ve yetkiler (RBAC)', () => {
  let t: TestApp;
  let manager: Awaited<ReturnType<typeof registerUser>>;
  let member: Awaited<ReturnType<typeof registerUser>>;
  let viewer: Awaited<ReturnType<typeof registerUser>>;
  let projectId: number;
  let taskId: number;

  const p = (path = '') => `/api/projects/${projectId}${path}`;

  beforeEach(async () => {
    t = createTestApp();
    manager = await registerUser(t, 'Yönetici', 'pm@example.com');
    member = await registerUser(t, 'Çalışan', 'dev@example.com');
    viewer = await registerUser(t, 'İzleyici', 'view@example.com');

    projectId = (await t.http.post('/api/projects').set(bearer(manager.token)).send({ name: 'Proje' })).body.project.id;
    await t.http.post(p('/members')).set(bearer(manager.token)).send({ email: 'dev@example.com', role: 'MEMBER' });
    await t.http.post(p('/members')).set(bearer(manager.token)).send({ email: 'view@example.com', role: 'VIEWER' });
    taskId = (await t.http.post(p('/tasks')).set(bearer(manager.token)).send({ title: 'Görev', durationHours: 2 })).body
      .task.id;
  });

  it('proje detayı kullanıcının rolünü ve yetki listesini döner', async () => {
    const res = await t.http.get(p()).set(bearer(viewer.token));
    expect(res.status).toBe(200);
    expect(res.body.access).toEqual({ role: 'VIEWER', viaAdmin: false, permissions: ['PROJECT_VIEW'] });

    const mgr = await t.http.get(p()).set(bearer(manager.token));
    expect(mgr.body.access.role).toBe('MANAGER');
    expect(mgr.body.access.permissions).toContain('MEMBER_MANAGE');
  });

  it('görüntüleyici her şeyi okur ama hiçbir şeyi değiştiremez', async () => {
    for (const path of ['', '/tasks', '/dependencies', '/members', '/activity', '/schedule']) {
      expect((await t.http.get(p(path)).set(bearer(viewer.token))).status).toBe(200);
    }
    const attempts = [
      t.http.post(p('/tasks')).send({ title: 'X', durationHours: 1 }),
      t.http.patch(p(`/tasks/${taskId}`)).send({ title: 'Y' }),
      t.http.post(p(`/tasks/${taskId}/status`)).send({ action: 'start' }),
      t.http.delete(p(`/tasks/${taskId}`)),
      t.http.post(p('/dependencies')).send({ taskId, dependsOnTaskId: taskId }),
      t.http.patch(p()).send({ name: 'Yeni ad' }),
    ];
    for (const attempt of attempts) {
      const res = await attempt.set(bearer(viewer.token));
      expect(res.status).toBe(403);
      expect(res.body.error.message).toMatch(/Görüntüleyici rolü/);
    }
  });

  it('proje çalışanı görev yönetir ama görev silemez, ekibi ve projeyi yönetemez', async () => {
    const token = bearer(member.token);
    expect((await t.http.post(p('/tasks')).set(token).send({ title: 'Yeni', durationHours: 1 })).status).toBe(201);
    expect((await t.http.post(p(`/tasks/${taskId}/status`)).set(token).send({ action: 'start' })).status).toBe(200);
    expect((await t.http.patch(p(`/tasks/${taskId}`)).set(token).send({ title: 'Düzenlendi' })).status).toBe(200);

    expect((await t.http.delete(p(`/tasks/${taskId}`)).set(token)).status).toBe(403);
    expect((await t.http.post(p('/members')).set(token).send({ email: 'pm@example.com' })).status).toBe(403);
    expect((await t.http.delete(p()).set(token)).status).toBe(403);
  });

  it('proje yöneticisi rolleri değiştirir; rol değişikliği hemen etkili olur', async () => {
    const promote = await t.http.patch(p(`/members/${viewer.user.id}`)).set(bearer(manager.token)).send({ role: 'MEMBER' });
    expect(promote.status).toBe(200);
    expect(promote.body.member).toMatchObject({ userId: viewer.user.id, role: 'MEMBER' });

    const create = await t.http.post(p('/tasks')).set(bearer(viewer.token)).send({ title: 'Artık yazabilir', durationHours: 1 });
    expect(create.status).toBe(201);

    const activity = await t.http.get(p('/activity')).set(bearer(manager.token));
    expect(activity.body.activities.some((a: { type: string }) => a.type === 'member.role_changed')).toBe(true);
  });

  it('projenin tek yöneticisi düşürülemez ve çıkarılamaz', async () => {
    const demote = await t.http.patch(p(`/members/${manager.user.id}`)).set(bearer(manager.token)).send({ role: 'MEMBER' });
    expect(demote.status).toBe(400);
    expect((await t.http.delete(p(`/members/${manager.user.id}`)).set(bearer(manager.token))).status).toBe(400);

    // İkinci bir yönetici atandıktan sonra ilk yönetici rolünü bırakabilir.
    await t.http.patch(p(`/members/${member.user.id}`)).set(bearer(manager.token)).send({ role: 'MANAGER' });
    const retry = await t.http.patch(p(`/members/${manager.user.id}`)).set(bearer(manager.token)).send({ role: 'MEMBER' });
    expect(retry.status).toBe(200);
  });

  it('geçersiz rol adı 400 döner', async () => {
    const res = await t.http.post(p('/members')).set(bearer(manager.token)).send({ email: 'x@example.com', role: 'OWNER' });
    expect(res.status).toBe(400);
  });

  describe('sistem yöneticisi', () => {
    let adminToken: string;

    beforeEach(async () => {
      await t.container.authService.register(
        { name: 'Admin', email: 'admin@example.com', password: 'parola123' },
        SystemRole.ADMIN,
      );
      adminToken = (await t.http.post('/api/auth/login').send({ email: 'admin@example.com', password: 'parola123' })).body
        .token;
    });

    it('kayıt ile admin olunamaz: yeni hesaplar her zaman standart kullanıcıdır', async () => {
      const res = await t.http
        .post('/api/auth/register')
        .send({ name: 'Sinsi', email: 'sinsi@example.com', password: 'parola123', systemRole: 'ADMIN' });
      expect(res.body.user.systemRole).toBe('USER');
    });

    it('üyesi olmadığı projeleri listeler ve tam yetkiyle yönetir', async () => {
      const list = await t.http.get('/api/projects').set(bearer(adminToken));
      expect(list.body.projects).toEqual([expect.objectContaining({ id: projectId, role: null })]);

      const detail = await t.http.get(p()).set(bearer(adminToken));
      expect(detail.body.access).toMatchObject({ role: null, viaAdmin: true });
      expect((await t.http.delete(p(`/tasks/${taskId}`)).set(bearer(adminToken))).status).toBe(204);
    });

    it('kullanıcı listesini görür ve sistem rolünü değiştirir', async () => {
      const users = await t.http.get('/api/admin/users').set(bearer(adminToken));
      expect(users.status).toBe(200);
      expect(users.body.users).toHaveLength(4);
      expect(users.body.users[0]).not.toHaveProperty('passwordHash');

      const promote = await t.http
        .patch(`/api/admin/users/${viewer.user.id}`)
        .set(bearer(adminToken))
        .send({ systemRole: 'ADMIN' });
      expect(promote.body.user.systemRole).toBe('ADMIN');
      // Yükseltilen kullanıcı hemen yönetim paneline erişebilir (JWT yenilemeden).
      expect((await t.http.get('/api/admin/users').set(bearer(viewer.token))).status).toBe(200);
    });

    it('standart kullanıcı yönetim uç noktalarına erişemez', async () => {
      expect((await t.http.get('/api/admin/users').set(bearer(manager.token))).status).toBe(403);
    });

    it('yönetici kendi yetkisini ve son yöneticiyi düşüremez', async () => {
      const me = (await t.http.get('/api/auth/me').set(bearer(adminToken))).body.user;
      const self = await t.http.patch(`/api/admin/users/${me.id}`).set(bearer(adminToken)).send({ systemRole: 'USER' });
      expect(self.status).toBe(400);
    });
  });
});
