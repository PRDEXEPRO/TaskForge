import { FormEvent, useMemo, useState } from 'react';
import { ApiError } from '../api/httpClient';
import { Dependency, Task } from '../api/types';
import { Card, EmptyState, ErrorMessage } from './common';

interface Props {
  tasks: Task[];
  dependencies: Dependency[];
  /** Görüntüleyici yalnızca listeyi görür; form ve kaldır düğmeleri gizlenir. */
  canManage: boolean;
  onAdd(taskId: number, dependsOnTaskId: number): Promise<void>;
  onRemove(dependencyId: number): Promise<void>;
}

/** Bağımlılık ekleme formu ve mevcut bağımlılıkların listesi. */
export function DependencyPanel({ tasks, dependencies, canManage, onAdd, onRemove }: Props) {
  const [taskId, setTaskId] = useState('');
  const [dependsOnId, setDependsOnId] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [cycle, setCycle] = useState<string[] | null>(null);

  const titleOf = useMemo(() => {
    const map = new Map(tasks.map((t) => [t.id, t.title]));
    return (id: number) => map.get(id) ?? `#${id}`;
  }, [tasks]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setCycle(null);
    try {
      await onAdd(Number(taskId), Number(dependsOnId));
      setDependsOnId('');
    } catch (err) {
      if (err instanceof ApiError && err.code === 'CYCLE_DETECTED') {
        const details = err.details as { cycle: Array<{ title: string }> };
        setCycle(details.cycle.map((n) => n.title));
      } else {
        setError(err instanceof Error ? err.message : 'Bağımlılık eklenemedi.');
      }
    }
  };

  return (
    <Card title="Bağımlılıklar">
      {canManage && (
        <form className="dependency-form" onSubmit={submit}>
          <label>
            Bu görev
            <select value={taskId} onChange={(e) => setTaskId(e.target.value)} required>
              <option value="">Görev seçin…</option>
              {tasks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
          </label>
          <span className="dependency-arrow">şu görev bitmeden başlayamaz →</span>
          <label>
            Ön koşul
            <select value={dependsOnId} onChange={(e) => setDependsOnId(e.target.value)} required>
              <option value="">Ön koşul seçin…</option>
              {tasks
                .filter((t) => String(t.id) !== taskId)
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
            </select>
          </label>
          <button className="btn primary" disabled={tasks.length < 2}>
            Bağımlılık ekle
          </button>
        </form>
      )}

      {cycle && (
        <div className="cycle-alert" role="alert">
          <strong>Döngüsel bağımlılık engellendi.</strong> Bu bağımlılık eklenseydi şu döngü oluşacaktı:
          <div className="cycle-path">
            {cycle.map((title, i) => (
              <span key={i}>
                {i > 0 && <span className="cycle-arrow">→</span>}
                <span className="chip">{title}</span>
              </span>
            ))}
          </div>
        </div>
      )}
      <ErrorMessage message={error} />

      {dependencies.length === 0 ? (
        <EmptyState>Henüz bağımlılık tanımlanmadı.</EmptyState>
      ) : (
        <ul className="dependency-list">
          {dependencies.map((d) => (
            <li key={d.id}>
              <span className="chip">{titleOf(d.dependsOnTaskId)}</span>
              <span className="muted">bitince</span>
              <span className="chip strong">{titleOf(d.taskId)}</span>
              <span className="muted">başlayabilir</span>
              {canManage && (
                <button className="btn small danger-ghost" onClick={() => void onRemove(d.id)}>
                  Kaldır
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
