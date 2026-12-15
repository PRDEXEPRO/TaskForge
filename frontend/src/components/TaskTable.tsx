import { useMemo, useState } from 'react';
import { Dependency, Schedule, Task, TaskAction, TaskInput } from '../api/types';
import { formatHours } from '../labels';
import { EmptyState, PriorityBadge, StatusBadge } from './common';
import { TaskForm } from './TaskForm';

interface Props {
  tasks: Task[];
  dependencies: Dependency[];
  schedule: Schedule;
  /** Kullanıcının rolüne göre gösterilecek satır işlemleri. */
  permissions: { changeStatus: boolean; update: boolean; delete: boolean };
  onAction(taskId: number, action: TaskAction): void;
  onUpdate(taskId: number, input: TaskInput): Promise<void>;
  onDelete(task: Task): void;
}

const ACTIONS: Record<Task['status'], Array<{ action: TaskAction; label: string; tone: string }>> = {
  TODO: [{ action: 'start', label: 'Başlat', tone: 'primary' }],
  IN_PROGRESS: [
    { action: 'complete', label: 'Tamamla', tone: 'success' },
    { action: 'pause', label: 'Duraklat', tone: 'ghost' },
  ],
  DONE: [{ action: 'reopen', label: 'Yeniden aç', tone: 'ghost' }],
};

/** Görev listesi; satırlar seçili stratejinin yürütme sırasına göre dizilir. */
export function TaskTable({ tasks, dependencies, schedule, permissions, onAction, onUpdate, onDelete }: Props) {
  const [editingId, setEditingId] = useState<number | null>(null);

  const view = useMemo(() => {
    const byId = new Map(tasks.map((t) => [t.id, t]));
    const position = new Map(schedule.executionOrder.map((s) => [s.taskId, s.position]));
    const timing = new Map(schedule.timings.map((t) => [t.taskId, t]));
    const critical = new Set(schedule.criticalPath.taskIds);
    const ready = new Set(schedule.readyTaskIds);
    const prerequisitesOf = (id: number) =>
      dependencies.filter((d) => d.taskId === id).map((d) => byId.get(d.dependsOnTaskId)!).filter(Boolean);

    const rows = [...tasks].sort(
      (a, b) => (position.get(a.id) ?? Infinity) - (position.get(b.id) ?? Infinity) || a.id - b.id,
    );
    return { rows, position, timing, critical, ready, prerequisitesOf };
  }, [tasks, dependencies, schedule]);

  const hasActions = permissions.changeStatus || permissions.update || permissions.delete;
  const columns = hasActions ? 9 : 8;

  if (tasks.length === 0) return <EmptyState>Henüz görev yok.</EmptyState>;

  return (
    <div className="table-wrap">
      <table className="task-table">
        <thead>
          <tr>
            <th title="Seçili stratejiye göre yürütme sırası">#</th>
            <th>Görev</th>
            <th>Öncelik</th>
            <th>Süre</th>
            <th title="En erken başlangıç (saat)">Başlangıç</th>
            <th title="Projeyi geciktirmeden kayabileceği süre">Bolluk</th>
            <th>Ön koşullar</th>
            <th>Durum</th>
            {hasActions && <th aria-label="İşlemler" />}
          </tr>
        </thead>
        <tbody>
          {view.rows.map((task) => {
            const prerequisites = view.prerequisitesOf(task.id);
            const blocking = prerequisites.filter((p) => p.status !== 'DONE');
            const timing = view.timing.get(task.id);

            if (editingId === task.id) {
              return (
                <tr key={task.id} className="editing">
                  <td colSpan={columns}>
                    <TaskForm
                      initial={{
                        title: task.title,
                        description: task.description,
                        priority: task.priority,
                        durationHours: task.durationHours,
                      }}
                      submitLabel="Güncelle"
                      onSubmit={async (input) => {
                        await onUpdate(task.id, input);
                        setEditingId(null);
                      }}
                      onCancel={() => setEditingId(null)}
                    />
                  </td>
                </tr>
              );
            }

            return (
              <tr key={task.id} className={view.critical.has(task.id) ? 'is-critical' : undefined}>
                <td className="muted">{view.position.get(task.id) ?? '–'}</td>
                <td>
                  <div className="task-title">
                    {task.title}
                    {view.critical.has(task.id) && (
                      <span className="tag critical" title="Kritik yol üzerinde">
                        kritik yol
                      </span>
                    )}
                    {view.ready.has(task.id) && (
                      <span className="tag ready" title="Tüm ön koşulları tamam, şimdi başlatılabilir">
                        hazır
                      </span>
                    )}
                  </div>
                  {task.description && <div className="task-desc">{task.description}</div>}
                </td>
                <td>
                  <PriorityBadge priority={task.priority} />
                </td>
                <td>{formatHours(task.durationHours)}</td>
                <td className="muted">{timing ? `${timing.earliestStart}. sa` : '–'}</td>
                <td className="muted">{timing ? formatHours(timing.slack) : '–'}</td>
                <td>
                  {prerequisites.length === 0 ? (
                    <span className="muted">—</span>
                  ) : (
                    <div className="chips">
                      {prerequisites.map((p) => (
                        <span key={p.id} className={`chip ${p.status === 'DONE' ? 'done' : ''}`}>
                          {p.title}
                        </span>
                      ))}
                    </div>
                  )}
                </td>
                <td>
                  <StatusBadge status={task.status} />
                </td>
                {hasActions && (
                  <td className="row-actions">
                    {permissions.changeStatus && ACTIONS[task.status].map(({ action, label, tone }) => {
                      const disabled = action === 'start' && blocking.length > 0;
                      return (
                        <button
                          key={action}
                          className={`btn small ${tone}`}
                          disabled={disabled}
                          title={disabled ? `Önce tamamlanmalı: ${blocking.map((b) => b.title).join(', ')}` : undefined}
                          onClick={() => onAction(task.id, action)}
                        >
                          {label}
                        </button>
                      );
                    })}
                    {permissions.update && (
                      <button className="btn small ghost" onClick={() => setEditingId(task.id)} title="Düzenle">
                        Düzenle
                      </button>
                    )}
                    {permissions.delete && (
                      <button className="btn small danger-ghost" onClick={() => onDelete(task)} title="Sil">
                        Sil
                      </button>
                    )}
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
