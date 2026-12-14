import { AppContainer } from '../container';
import { TaskPriority } from '../domain/enums';
import { ConflictError } from '../domain/errors';
import { TaskAction } from '../domain/task-state/TaskState';

export const DEMO_USERS = {
  owner: { name: 'Demo Kullanıcı', email: 'demo@taskforge.dev', password: 'demo1234' },
  member: { name: 'Ayşe Yılmaz', email: 'ayse@taskforge.dev', password: 'demo1234' },
};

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

async function ensureUser(c: AppContainer, data: (typeof DEMO_USERS)['owner']) {
  try {
    return { created: true, ...(await c.authService.register(data)) };
  } catch (error) {
    if (error instanceof ConflictError) return { created: false, ...(await c.authService.login(data)) };
    throw error;
  }
}

/**
 * Demo verisi: iki kullanıcı ve bağımlılıkları tanımlı örnek bir proje.
 * Tüm kayıtlar servisler üzerinden oluşturulur; böylece iş kuralları
 * (doğrulama zinciri, durum makinesi) demo verisi için de geçerlidir.
 * İdempotenttir: demo kullanıcısı zaten varsa hiçbir şey yapmaz.
 */
export async function seedDemoData(c: AppContainer): Promise<void> {
  const owner = await ensureUser(c, DEMO_USERS.owner);
  if (!owner.created) {
    console.log('[seed] Demo verisi zaten mevcut, atlandı.');
    return;
  }
  const member = await ensureUser(c, DEMO_USERS.member);
  const actor = { id: owner.user.id, name: owner.user.name };

  const project = await c.projectService.create(actor, {
    name: 'E-Ticaret Sitesi Lansmanı',
    description: 'Görev bağımlılıklarını ve akıllı iş sıralamasını gösteren örnek proje.',
  });
  await c.projectService.addMember(actor, project.id, member.user.email);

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

  console.log(
    `[seed] Demo verisi oluşturuldu. Giriş: ${DEMO_USERS.owner.email} / ${DEMO_USERS.owner.password} ` +
      `(ikinci kullanıcı: ${DEMO_USERS.member.email})`,
  );
}
