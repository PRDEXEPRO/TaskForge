import { beforeEach, describe, expect, it } from 'vitest';
import { bearer, createTestApp, registerUser, TestApp } from './testApp';

describe('REST API — uçtan uca senaryolar', () => {
  let t: TestApp;
  let token: string;
  let projectId: number;

  const createTask = async (title: string, durationHours: number, priority = 'MEDIUM') => {
    const res = await t.http
      .post(`/api/projects/${projectId}/tasks`)
      .set(bearer(token))
      .send({ title, durationHours, priority });
    expect(res.status).toBe(201);
    return res.body.task.id as number;
  };

  const addDependency = (taskId: number, dependsOnTaskId: number) =>
    t.http.post(`/api/projects/${projectId}/dependencies`).set(bearer(token)).send({ taskId, dependsOnTaskId });

  const changeStatus = (taskId: number, action: string) =>
    t.http.post(`/api/projects/${projectId}/tasks/${taskId}/status`).set(bearer(token)).send({ action });

  beforeEach(async () => {
    t = createTestApp();
    ({ token } = await registerUser(t, 'Yusuf', 'yusuf@example.com'));
    const res = await t.http.post('/api/projects').set(bearer(token)).send({ name: 'Proje' });
    projectId = res.body.project.id;
  });

  describe('kimlik doğrulama', () => {
    it('kayıt, giriş ve profil', async () => {
      const login = await t.http.post('/api/auth/login').send({ email: 'yusuf@example.com', password: 'parola123' });
      expect(login.status).toBe(200);
      expect(login.body.user).not.toHaveProperty('passwordHash');

      const me = await t.http.get('/api/auth/me').set(bearer(login.body.token));
      expect(me.body.user.email).toBe('yusuf@example.com');
    });

    it('hatalı parola ve tekrar kayıt reddedilir', async () => {
      const bad = await t.http.post('/api/auth/login').send({ email: 'yusuf@example.com', password: 'yanlis' });
      expect(bad.status).toBe(401);
      const dup = await t.http
        .post('/api/auth/register')
        .send({ name: 'Başka', email: 'YUSUF@example.com', password: 'parola123' });
      expect(dup.status).toBe(409);
    });

    it('belirteçsiz istek 401 döner', async () => {
      expect((await t.http.get('/api/projects')).status).toBe(401);
    });

    it('geçersiz gövde alan bazlı hata ayrıntısıyla 400 döner', async () => {
      const res = await t.http.post('/api/auth/register').send({ name: 'A', email: 'x', password: '1' });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(res.body.error.details.length).toBeGreaterThanOrEqual(3);
    });
  });

  describe('projeler ve yetkilendirme', () => {
    it('üye olmayan kullanıcı projeye erişemez', async () => {
      const other = await registerUser(t, 'Ali', 'ali@example.com');
      const res = await t.http.get(`/api/projects/${projectId}/tasks`).set(bearer(other.token));
      expect(res.status).toBe(403);
    });

    it('yönetici üye ekler; çalışan görev görür ama üye ekleyemez', async () => {
      const ali = await registerUser(t, 'Ali', 'ali@example.com');
      await registerUser(t, 'Ayşe', 'ayse@example.com');
      const add = await t.http
        .post(`/api/projects/${projectId}/members`)
        .set(bearer(token))
        .send({ email: 'ali@example.com' });
      expect(add.status).toBe(201);

      expect((await t.http.get(`/api/projects/${projectId}/tasks`).set(bearer(ali.token))).status).toBe(200);
      const forbidden = await t.http
        .post(`/api/projects/${projectId}/members`)
        .set(bearer(ali.token))
        .send({ email: 'ayse@example.com' });
      expect(forbidden.status).toBe(403);

      const list = await t.http.get('/api/projects').set(bearer(ali.token));
      expect(list.body.projects[0]).toMatchObject({ id: projectId, role: 'MEMBER' });
    });

    it('olmayan proje 404 döner', async () => {
      expect((await t.http.get('/api/projects/9999').set(bearer(token))).status).toBe(404);
    });
  });

  describe('bağımlılıklar ve akıllı sıralama', () => {
    it('döngüsel bağımlılığı 409 CYCLE_DETECTED ile reddeder', async () => {
      const a = await createTask('A', 1);
      const b = await createTask('B', 1);
      const c = await createTask('C', 1);
      expect((await addDependency(b, a)).status).toBe(201);
      expect((await addDependency(c, b)).status).toBe(201);

      const res = await addDependency(a, c);
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('CYCLE_DETECTED');
      expect(res.body.error.details.cycle.map((n: { title: string }) => n.title)).toEqual(['C', 'A', 'B', 'C']);
    });

    it('kendine bağımlılık 400, tekrar 409, başka projenin görevi 400', async () => {
      const a = await createTask('A', 1);
      const b = await createTask('B', 1);
      expect((await addDependency(a, a)).status).toBe(400);
      await addDependency(b, a);
      expect((await addDependency(b, a)).status).toBe(409);

      const other = await t.http.post('/api/projects').set(bearer(token)).send({ name: 'Diğer' });
      const foreign = await t.http
        .post(`/api/projects/${other.body.project.id}/tasks`)
        .set(bearer(token))
        .send({ title: 'Yabancı', durationHours: 1 });
      expect((await addDependency(a, foreign.body.task.id)).status).toBe(400);
    });

    it('yürütme sırası, paralel gruplar ve kritik yolu döndürür', async () => {
      const design = await createTask('Tasarım', 4, 'HIGH');
      const backend = await createTask('Backend', 10, 'CRITICAL');
      const frontend = await createTask('Frontend', 6, 'MEDIUM');
      const release = await createTask('Yayın', 1, 'HIGH');
      await addDependency(backend, design);
      await addDependency(frontend, design);
      await addDependency(release, backend);
      await addDependency(release, frontend);

      const res = await t.http.get(`/api/projects/${projectId}/schedule?strategy=PRIORITY`).set(bearer(token));
      expect(res.status).toBe(200);
      const s = res.body.schedule;
      expect(s.hasCycle).toBe(false);
      expect(s.executionOrder.map((x: { taskId: number }) => x.taskId)).toEqual([design, backend, frontend, release]);
      expect(s.parallelGroups.map((g: { taskIds: number[] }) => g.taskIds)).toEqual([
        [design],
        [backend, frontend],
        [release],
      ]);
      expect(s.criticalPath).toMatchObject({ taskIds: [design, backend, release], totalDurationHours: 15 });
      expect(s.stats).toMatchObject({ taskCount: 4, dependencyCount: 4, sequentialDurationHours: 21 });
      expect(s.readyTaskIds).toEqual([design]);
    });

    it('geçersiz strateji 400 döner; strateji listesi alınabilir', async () => {
      expect((await t.http.get(`/api/projects/${projectId}/schedule?strategy=X`).set(bearer(token))).status).toBe(400);
      const list = await t.http.get('/api/schedule/strategies').set(bearer(token));
      expect(list.body.strategies).toHaveLength(3);
    });

    it('görev silinince bağımlılıkları da silinir', async () => {
      const a = await createTask('A', 1);
      const b = await createTask('B', 1);
      await addDependency(b, a);
      await t.http.delete(`/api/projects/${projectId}/tasks/${a}`).set(bearer(token)).expect(204);
      const deps = await t.http.get(`/api/projects/${projectId}/dependencies`).set(bearer(token));
      expect(deps.body.dependencies).toEqual([]);
    });
  });

  describe('görev durum geçişleri', () => {
    it('ön koşulu bitmemiş görev başlatılamaz (422); bitince başlatılır', async () => {
      const a = await createTask('A', 1);
      const b = await createTask('B', 1);
      await addDependency(b, a);

      const blocked = await changeStatus(b, 'start');
      expect(blocked.status).toBe(422);
      expect(blocked.body.error.details.blockingTaskIds).toEqual([a]);

      await changeStatus(a, 'start').expect(200);
      const done = await changeStatus(a, 'complete');
      expect(done.body.task).toMatchObject({ status: 'DONE' });
      expect(done.body.task.completedAt).not.toBeNull();

      expect((await changeStatus(b, 'start')).body.task.status).toBe('IN_PROGRESS');
      // B başladığı için A yeniden açılamaz
      expect((await changeStatus(a, 'reopen')).status).toBe(422);
    });

    it('her değişiklik etkinlik akışına kaydedilir (Observer)', async () => {
      const a = await createTask('A', 1);
      await changeStatus(a, 'start');
      await new Promise((r) => setTimeout(r, 0));
      const res = await t.http.get(`/api/projects/${projectId}/activity`).set(bearer(token));
      expect(res.body.activities.map((x: { type: string }) => x.type)).toEqual([
        'task.status_changed',
        'task.created',
      ]);
    });
  });

  it('bilinmeyen uç nokta 404, bozuk JSON 400 döner', async () => {
    expect((await t.http.get('/api/yok')).status).toBe(404);
    const res = await t.http
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email":');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_JSON');
  });
});
