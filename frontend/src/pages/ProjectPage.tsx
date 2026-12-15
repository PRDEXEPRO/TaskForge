import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { dependencyApi, projectApi, scheduleApi, taskApi } from '../api/endpoints';
import { ProjectEvent, ProjectRole, StrategyInfo, StrategyType, Task, TaskAction, TaskInput } from '../api/types';
import { Card, ErrorMessage, RoleTag, Stat, Toasts } from '../components/common';
import { DependencyGraphView } from '../components/DependencyGraphView';
import { DependencyPanel } from '../components/DependencyPanel';
import { SchedulePanel } from '../components/SchedulePanel';
import { TaskForm } from '../components/TaskForm';
import { TaskTable } from '../components/TaskTable';
import { TeamPanel } from '../components/TeamPanel';
import { useAuth } from '../context/AuthContext';
import { useProjectData } from '../hooks/useProjectData';
import { useProjectRealtime } from '../hooks/useProjectRealtime';
import { useToasts } from '../hooks/useToasts';
import { can, formatHours } from '../labels';

type Tab = 'plan' | 'tasks' | 'dependencies' | 'team';

const TABS: Array<{ id: Tab; label: string }> = [
  { id: 'plan', label: 'Akıllı plan' },
  { id: 'tasks', label: 'Görevler' },
  { id: 'dependencies', label: 'Bağımlılıklar' },
  { id: 'team', label: 'Ekip & etkinlik' },
];

const CONNECTION_LABEL = { connecting: 'Bağlanıyor…', live: 'Canlı', offline: 'Çevrimdışı' } as const;

/**
 * Proje sayfası (container bileşen): veriyi ve işlemleri yönetir, alt
 * bileşenlere yalnızca prop olarak iletir. Her başarılı işlemden ve her
 * gerçek zamanlı olaydan sonra veri yeniden yüklenir; böylece yürütme sırası
 * ve analiz her zaman sunucunun hesapladığı güncel hâli gösterir.
 */
export function ProjectPage() {
  const projectId = Number(useParams().projectId);
  const navigate = useNavigate();
  const { user, token } = useAuth();
  const [tab, setTab] = useState<Tab>('plan');
  const [strategy, setStrategy] = useState<StrategyType>('PRIORITY');
  const [strategies, setStrategies] = useState<StrategyInfo[]>([]);
  const { data, error, reload } = useProjectData(projectId, strategy);
  const { toasts, push, dismiss } = useToasts();

  useEffect(() => {
    scheduleApi.strategies().then(setStrategies).catch(() => undefined);
  }, []);

  const onEvent = useCallback(
    (event: ProjectEvent) => {
      if (event.type === 'project.deleted') {
        navigate('/');
        return;
      }
      if (event.actor.id !== user?.id) push(event.message);
      void reload();
    },
    [navigate, push, reload, user?.id],
  );
  const connection = useProjectRealtime(projectId, token, onEvent);

  /** Tüm kullanıcı işlemleri için ortak sarmalayıcı: hata bildirimi + yeniden yükleme (DRY). */
  const run = useCallback(
    async (work: () => Promise<unknown>, success?: string, rethrow = false) => {
      try {
        await work();
        if (success) push(success, 'success');
        await reload();
      } catch (err) {
        if (rethrow) throw err;
        push(err instanceof Error ? err.message : 'İşlem başarısız.', 'error');
      }
    },
    [push, reload],
  );

  if (error && !data) {
    return (
      <div className="page">
        <ErrorMessage message={error} />
        <Link to="/">← Projelere dön</Link>
      </div>
    );
  }
  if (!data) return <div className="page muted">Yükleniyor…</div>;

  const { project, access, tasks, dependencies, members, activities, schedule } = data;
  // Arayüz yalnızca kullanıcının yapabileceği işlemleri gösterir; asıl denetim sunucudadır.
  const permissions = {
    createTask: can(access, 'TASK_CREATE'),
    updateTask: can(access, 'TASK_UPDATE'),
    deleteTask: can(access, 'TASK_DELETE'),
    changeStatus: can(access, 'TASK_STATUS_CHANGE'),
    manageDependencies: can(access, 'DEPENDENCY_MANAGE'),
    manageMembers: can(access, 'MEMBER_MANAGE'),
    deleteProject: can(access, 'PROJECT_DELETE'),
  };
  const readOnly = !Object.values(permissions).some(Boolean);

  const handleAction = (taskId: number, action: TaskAction) => run(() => taskApi.changeStatus(projectId, taskId, action));
  const handleDelete = (task: Task) => {
    if (window.confirm(`"${task.title}" görevi ve bağımlılıkları silinsin mi?`)) {
      void run(() => taskApi.remove(projectId, task.id), 'Görev silindi.');
    }
  };
  const deleteProject = () => {
    if (window.confirm(`"${project.name}" projesi tüm görevleriyle birlikte kalıcı olarak silinsin mi?`)) {
      void projectApi.remove(projectId).then(() => navigate('/'));
    }
  };

  return (
    <div className="page">
      <Toasts toasts={toasts} onDismiss={dismiss} />

      <div className="page-head">
        <div>
          <Link to="/" className="muted small">
            ← Projeler
          </Link>
          <h1>{project.name}</h1>
          {project.description && <p className="muted">{project.description}</p>}
        </div>
        <div className="head-actions">
          <RoleTag role={access.role} />
          <span className={`connection ${connection}`}>{CONNECTION_LABEL[connection]}</span>
          {permissions.deleteProject && (
            <button className="btn small danger-ghost" onClick={deleteProject}>
              Projeyi sil
            </button>
          )}
        </div>
      </div>

      {readOnly && (
        <div className="role-banner" role="status">
          <strong>Salt okunur erişim.</strong> Bu projede görüntüleyici rolündesiniz; planı, görevleri ve etkinlikleri
          görebilir ancak değişiklik yapamazsınız. Değişiklik yetkisi için proje yöneticisine başvurun.
        </div>
      )}
      {access.viaAdmin && !access.role && (
        <div className="role-banner admin" role="status">
          <strong>Yönetici erişimi.</strong> Bu projenin üyesi değilsiniz; sistem yöneticisi olarak tüm yetkilere sahipsiniz.
        </div>
      )}

      <div className="stats">
        <Stat label="Görev" value={schedule.stats.taskCount} />
        <Stat label="Bağımlılık" value={schedule.stats.dependencyCount} />
        <Stat label="Tamamlanma" value={`%${schedule.stats.completionPercent}`} />
        <Stat
          label="Sıralı süre"
          value={formatHours(schedule.stats.sequentialDurationHours)}
          hint="Tüm görevler tek tek, art arda yapılsaydı"
        />
        <Stat
          label="Paralel süre (kritik yol)"
          value={formatHours(schedule.criticalPath.totalDurationHours)}
          hint="Paralel yürütülebilen görevler aynı anda yapılırsa"
        />
        <Stat label="Kalan süre" value={formatHours(schedule.criticalPath.remainingDurationHours)} />
      </div>
      <div className="progress large">
        <div style={{ width: `${schedule.stats.completionPercent}%` }} />
      </div>

      <nav className="tabs page-tabs">
        {TABS.map((t) => (
          <button key={t.id} className={tab === t.id ? 'active' : ''} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </nav>

      {tab === 'plan' && (
        <>
          <Card title="Bağımlılık grafı" actions={<span className="muted small">Sütunlar paralel yürütülebilecek aşamalardır</span>}>
            <DependencyGraphView tasks={tasks} dependencies={dependencies} schedule={schedule} />
          </Card>
          <SchedulePanel
            schedule={schedule}
            tasks={tasks}
            strategies={strategies}
            strategy={strategy}
            onStrategyChange={setStrategy}
          />
        </>
      )}

      {tab === 'tasks' && (
        <>
          {permissions.createTask && (
            <Card title="Yeni görev">
              <TaskForm
                submitLabel="Görev ekle"
                onSubmit={(input: TaskInput) => run(() => taskApi.create(projectId, input), 'Görev eklendi.', true)}
              />
            </Card>
          )}
          <Card title="Görevler" actions={<span className="muted small">Sıra: {schedule.strategy.label}</span>}>
            <TaskTable
              tasks={tasks}
              dependencies={dependencies}
              schedule={schedule}
              permissions={{
                changeStatus: permissions.changeStatus,
                update: permissions.updateTask,
                delete: permissions.deleteTask,
              }}
              onAction={handleAction}
              onUpdate={(taskId, input) => run(() => taskApi.update(projectId, taskId, input), 'Görev güncellendi.', true)}
              onDelete={handleDelete}
            />
          </Card>
        </>
      )}

      {tab === 'dependencies' && (
        <DependencyPanel
          tasks={tasks}
          dependencies={dependencies}
          canManage={permissions.manageDependencies}
          onAdd={(taskId, dependsOnTaskId) =>
            run(() => dependencyApi.add(projectId, taskId, dependsOnTaskId), 'Bağımlılık eklendi.', true)
          }
          onRemove={(dependencyId) => run(() => dependencyApi.remove(projectId, dependencyId), 'Bağımlılık kaldırıldı.')}
        />
      )}

      {tab === 'team' && user && (
        <TeamPanel
          members={members}
          activities={activities}
          canManage={permissions.manageMembers}
          currentUserId={user.id}
          onAddMember={(email, role) => run(() => projectApi.addMember(projectId, email, role), 'Üye eklendi.', true)}
          onChangeRole={(userId, role: ProjectRole) =>
            run(() => projectApi.changeMemberRole(projectId, userId, role), 'Rol güncellendi.')
          }
          onRemoveMember={(userId) => run(() => projectApi.removeMember(projectId, userId), 'Üye çıkarıldı.')}
        />
      )}
    </div>
  );
}
