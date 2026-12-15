import { AppContainer } from '../container';
import { ProjectRole, SystemRole, TaskPriority } from '../domain/enums';
import { EventActor } from '../domain/events';
import { ConflictError } from '../domain/errors';
import { TaskAction } from '../domain/task-state/TaskState';

/**
 * Rollerin her birini gösteren örnek hesaplar (parola: demo1234).
 *  - admin   : Sistem yöneticisi — tüm projeler + kullanıcı rolleri
 *  - manager : Proje yöneticisi — demo projesinin tüm yetkileri, ekip yönetimi
 *  - member  : Proje çalışanı   — görev / bağımlılık / durum işlemleri
 *  - viewer  : Görüntüleyici    — yalnızca okuma
 */
export const DEMO_USERS = {
  admin: { name: 'Sistem Yöneticisi', email: 'admin@taskforge.dev', password: 'demo1234', systemRole: SystemRole.ADMIN },
  manager: { name: 'Demo Kullanıcı', email: 'demo@taskforge.dev', password: 'demo1234', systemRole: SystemRole.USER },
  member: { name: 'Ayşe Yılmaz', email: 'ayse@taskforge.dev', password: 'demo1234', systemRole: SystemRole.USER },
  viewer: { name: 'Mehmet Kaya', email: 'mehmet@taskforge.dev', password: 'demo1234', systemRole: SystemRole.USER },
} as const;

const DEMO_PROJECT_NAME = 'E-Ticaret Sitesi Lansmanı';

/** Demo projesindeki rol dağılımı. */
const DEMO_MEMBERSHIPS = [
  { user: DEMO_USERS.member, role: ProjectRole.MEMBER },
  { user: DEMO_USERS.viewer, role: ProjectRole.VIEWER },
] as const;

interface SeedTask {
  key: string;
  title: string;
  priority: TaskPriority;
  durationHours: number;
  dependsOn: string[];
}

const SAMPLE_TASKS: SeedTask[] = [
  { key: 'req', title: 'Gereksinim analizi', priority: TaskPriority.HIGH, durationHours: 8, dependsOn: [] },
  { key: 'db', title: 'Veritabanı tasarımı', priority: TaskPriority.HIGH, durationHours: 12, dependsOn: ['req'] },
  { key: 'ux', title: 'UI/UX tasarımı', priority: TaskPriority.MEDIUM, durationHours: 16, dependsOn: ['req'] },
  { key: 'api', title: 'Backend API geliştirme', priority: TaskPriority.CRITICAL, durationHours: 40, dependsOn: ['db'] },
  { key: 'web', title: 'Frontend geliştirme', priority: TaskPriority.HIGH, durationHours: 32, dependsOn: ['ux'] },
  { key: 'pay', title: 'Ödeme entegrasyonu', priority: TaskPriority.CRITICAL, durationHours: 16, dependsOn: ['api'] },
  { key: 'docs', title: 'Kullanıcı dokümantasyonu', priority: TaskPriority.LOW, durationHours: 6, dependsOn: ['web'] },
  { key: 'infra', title: 'Sunucu altyapısı kurulumu', priority: TaskPriority.MEDIUM, durationHours: 8, dependsOn: [] },
  { key: 'test', title: 'Entegrasyon testleri', priority: TaskPriority.HIGH, durationHours: 12, dependsOn: ['api', 'web', 'pay'] },
  { key: 'launch', title: 'Canlıya alma', priority: TaskPriority.CRITICAL, durationHours: 4, dependsOn: ['test', 'infra', 'docs'] },
];

type DemoUser = (typeof DEMO_USERS)[keyof typeof DEMO_USERS];

async function ensureUser(c: AppContainer, data: DemoUser) {
  try {
    return { created: true, ...(await c.authService.register(data, data.systemRole)) };
  } catch (error) {
    if (error instanceof ConflictError) return { created: false, ...(await c.authService.login(data)) };
    throw error;
  }
}

/** Üyeliği yoksa ekler; eski sürümle oluşturulmuş demo verisini de tamamlar. */
async function ensureMemberships(c: AppContainer, actor: EventActor, projectId: number): Promise<void> {
  for (const { user, role } of DEMO_MEMBERSHIPS) {
    try {
      await c.projectService.addMember(actor, projectId, user.email, role);
    } catch (error) {
      if (!(error instanceof ConflictError)) throw error;
    }
  }
}

/**
 * Demo verisi: her rolden bir kullanıcı ve bağımlılıkları tanımlı örnek proje.
 * Tüm kayıtlar servisler üzerinden oluşturulur; böylece iş kuralları
 * (doğrulama zinciri, durum makinesi) demo verisi için de geçerlidir.
 * İdempotenttir: proje zaten varsa yalnızca eksik kullanıcı/üyelikleri tamamlar.
 */
export async function seedDemoData(c: AppContainer): Promise<void> {
  await ensureUser(c, DEMO_USERS.admin);
  const manager = await ensureUser(c, DEMO_USERS.manager);
  await ensureUser(c, DEMO_USERS.member);
  await ensureUser(c, DEMO_USERS.viewer);
  const actor = { id: manager.user.id, name: manager.user.name };

  if (!manager.created) {
    const existing = (await c.projectService.listForUser(manager.user.id)).find((p) => p.name === DEMO_PROJECT_NAME);
    if (existing) await ensureMemberships(c, actor, existing.id);
    console.log('[seed] Demo verisi zaten mevcut; eksik rol/üyelikler tamamlandı.');
    return;
  }

  const project = await c.projectService.create(actor, {
    name: DEMO_PROJECT_NAME,
    description: 'Görev bağımlılıklarını ve akıllı iş sıralamasını gösteren örnek proje.',
  });
  await ensureMemberships(c, actor, project.id);

  const idOf = new Map<string, number>();
  for (const t of SAMPLE_TASKS) {
    const task = await c.taskService.create(actor, project.id, {
      title: t.title,
      priority: t.priority,
      durationHours: t.durationHours,
    });
    idOf.set(t.key, task.id);
  }
  for (const t of SAMPLE_TASKS) {
    for (const prerequisite of t.dependsOn) {
      await c.dependencyService.add(actor, project.id, {
        taskId: idOf.get(t.key)!,
        dependsOnTaskId: idOf.get(prerequisite)!,
      });
    }
  }

  // Biraz ilerleme: analiz tamamlandı, veritabanı tasarımı sürüyor.
  await c.taskService.changeStatus(actor, project.id, idOf.get('req')!, TaskAction.START);
  await c.taskService.changeStatus(actor, project.id, idOf.get('req')!, TaskAction.COMPLETE);
  await c.taskService.changeStatus(actor, project.id, idOf.get('db')!, TaskAction.START);

  console.log('[seed] Demo verisi oluşturuldu. Örnek hesaplar (parola: demo1234):');
  for (const [key, u] of Object.entries(DEMO_USERS)) console.log(`[seed]   ${key.padEnd(7)} ${u.email}`);
}
