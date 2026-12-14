import { Schedule, StrategyInfo, StrategyType, Task } from '../api/types';
import { formatHours } from '../labels';
import { Card, EmptyState, PriorityBadge, StatusBadge } from './common';

interface Props {
  schedule: Schedule;
  tasks: Task[];
  strategies: StrategyInfo[];
  strategy: StrategyType;
  onStrategyChange(strategy: StrategyType): void;
}

/** Akıllı iş sıralamasının sonuçları: strateji seçimi, yürütme sırası, paralel aşamalar, kritik yol. */
export function SchedulePanel({ schedule, tasks, strategies, strategy, onStrategyChange }: Props) {
  const titleOf = new Map(tasks.map((t) => [t.id, t.title]));
  const name = (id: number) => titleOf.get(id) ?? `#${id}`;

  return (
    <div className="schedule-grid">
      <Card title="Sıralama stratejisi">
        <div className="strategy-options">
          {strategies.map((s) => (
            <label key={s.type} className={`strategy ${s.type === strategy ? 'selected' : ''}`}>
              <input
                type="radio"
                name="strategy"
                value={s.type}
                checked={s.type === strategy}
                onChange={() => onStrategyChange(s.type)}
              />
              <span className="strategy-label">{s.label}</span>
              <span className="strategy-desc">{s.description}</span>
            </label>
          ))}
        </div>
      </Card>

      {schedule.hasCycle ? (
        <Card title="Döngüsel bağımlılık tespit edildi">
          <div className="cycle-alert">
            Projede bir döngü var; yürütme sırası hesaplanamıyor. Döngüdeki bağımlılıklardan birini kaldırın:
            <div className="cycle-path">
              {schedule.cycle.map((n, i) => (
                <span key={i}>
                  {i > 0 && <span className="cycle-arrow">→</span>}
                  <span className="chip">{n.title}</span>
                </span>
              ))}
            </div>
          </div>
        </Card>
      ) : (
        <>
          <Card title="Şimdi paralel başlatılabilir">
            {schedule.readyTaskIds.length === 0 ? (
              <EmptyState>Şu anda başlatılabilecek bekleyen görev yok.</EmptyState>
            ) : (
              <div className="chips">
                {schedule.readyTaskIds.map((id) => (
                  <span key={id} className="chip ready">
                    {name(id)}
                  </span>
                ))}
              </div>
            )}
            {schedule.blockedTaskIds.length > 0 && (
              <p className="muted small">
                Ön koşul bekleyen {schedule.blockedTaskIds.length} görev var.
              </p>
            )}
          </Card>

          <Card title="Kritik yol">
            {schedule.criticalPath.taskIds.length === 0 ? (
              <EmptyState>Görev yok.</EmptyState>
            ) : (
              <>
                <div className="cycle-path">
                  {schedule.criticalPath.taskIds.map((id, i) => (
                    <span key={id}>
                      {i > 0 && <span className="cycle-arrow">→</span>}
                      <span className="chip critical">{name(id)}</span>
                    </span>
                  ))}
                </div>
                <p className="muted small">
                  Bu zincirdeki herhangi bir gecikme tüm projeyi geciktirir. Planlanan süre{' '}
                  <strong>{formatHours(schedule.criticalPath.totalDurationHours)}</strong>, kalan süre{' '}
                  <strong>{formatHours(schedule.criticalPath.remainingDurationHours)}</strong>.
                </p>
              </>
            )}
          </Card>

          <Card title={`Yürütme sırası — ${schedule.strategy.label}`}>
            {schedule.executionOrder.length === 0 ? (
              <EmptyState>Görev yok.</EmptyState>
            ) : (
              <ol className="execution-order">
                {schedule.executionOrder.map((step) => (
                  <li key={step.taskId} className={`step-${step.status}`}>
                    <span className="step-pos">{step.position}</span>
                    <span className="step-title">{step.title}</span>
                    <PriorityBadge priority={step.priority} />
                    <span className="muted">{formatHours(step.durationHours)}</span>
                    <StatusBadge status={step.status} />
                  </li>
                ))}
              </ol>
            )}
          </Card>

          <Card title="Paralel yürütme aşamaları">
            {schedule.parallelGroups.length === 0 ? (
              <EmptyState>Görev yok.</EmptyState>
            ) : (
              <div className="parallel-groups">
                {schedule.parallelGroups.map((g) => (
                  <div key={g.level} className="parallel-group">
                    <div className="parallel-head">
                      Aşama {g.level + 1}
                      <span className="muted"> · {formatHours(g.durationHours)}</span>
                    </div>
                    {g.taskIds.map((id) => (
                      <div key={id} className="parallel-task">
                        {name(id)}
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
