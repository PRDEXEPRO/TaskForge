import { useMemo } from 'react';
import { Dependency, Schedule, Task } from '../api/types';
import { formatHours, STATUS_LABEL } from '../labels';
import { EmptyState } from './common';

interface Props {
  tasks: Task[];
  dependencies: Dependency[];
  schedule: Schedule;
}

const NODE_W = 180;
const NODE_H = 58;
const COL_GAP = 70;
const ROW_GAP = 18;
const PAD = 16;

/**
 * Bağımlılık grafının katmanlı (layered) çizimi.
 * Sütunlar sunucunun hesapladığı paralel aşamalardır: aynı sütundaki
 * görevler aynı anda yürütülebilir. Kritik yol kenarları vurgulanır.
 */
export function DependencyGraphView({ tasks, dependencies, schedule }: Props) {
  const layout = useMemo(() => {
    const byId = new Map(tasks.map((t) => [t.id, t]));
    const position = new Map<number, { x: number; y: number }>();
    schedule.parallelGroups.forEach((group, col) => {
      group.taskIds.forEach((id, row) => {
        position.set(id, { x: PAD + col * (NODE_W + COL_GAP), y: PAD + 22 + row * (NODE_H + ROW_GAP) });
      });
    });
    const rows = Math.max(1, ...schedule.parallelGroups.map((g) => g.taskIds.length));
    const width = PAD * 2 + schedule.parallelGroups.length * (NODE_W + COL_GAP) - COL_GAP;
    const height = PAD * 2 + 22 + rows * (NODE_H + ROW_GAP) - ROW_GAP;

    const path = schedule.criticalPath.taskIds;
    const criticalEdges = new Set(path.slice(1).map((id, i) => `${path[i]}->${id}`));
    return { byId, position, width, height, criticalEdges, critical: new Set(path), ready: new Set(schedule.readyTaskIds) };
  }, [tasks, schedule]);

  if (schedule.hasCycle) {
    return <EmptyState>Graf döngü içerdiği için çizilemiyor.</EmptyState>;
  }
  if (tasks.length === 0) {
    return <EmptyState>Görev eklendiğinde bağımlılık grafı burada görünecek.</EmptyState>;
  }

  return (
    <div className="graph-scroll">
      <svg
        className="dependency-graph"
        width={layout.width}
        height={layout.height}
        viewBox={`0 0 ${layout.width} ${layout.height}`}
        role="img"
        aria-label="Görev bağımlılık grafı"
      >
        <defs>
          <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
            <path d="M0,0 L10,5 L0,10 z" className="arrow-head" />
          </marker>
          <marker id="arrow-critical" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
            <path d="M0,0 L10,5 L0,10 z" className="arrow-head critical" />
          </marker>
        </defs>

        {schedule.parallelGroups.map((group, col) => (
          <text key={group.level} x={PAD + col * (NODE_W + COL_GAP) + NODE_W / 2} y={PAD + 6} className="level-label">
            Aşama {col + 1} · {formatHours(group.durationHours)}
          </text>
        ))}

        {dependencies.map((d) => {
          const from = layout.position.get(d.dependsOnTaskId);
          const to = layout.position.get(d.taskId);
          if (!from || !to) return null;
          const x1 = from.x + NODE_W;
          const y1 = from.y + NODE_H / 2;
          const x2 = to.x;
          const y2 = to.y + NODE_H / 2;
          const mid = (x1 + x2) / 2;
          const isCritical = layout.criticalEdges.has(`${d.dependsOnTaskId}->${d.taskId}`);
          return (
            <path
              key={d.id}
              d={`M${x1},${y1} C${mid},${y1} ${mid},${y2} ${x2 - 2},${y2}`}
              className={`edge ${isCritical ? 'critical' : ''}`}
              markerEnd={`url(#${isCritical ? 'arrow-critical' : 'arrow'})`}
            />
          );
        })}

        {[...layout.position.entries()].map(([id, { x, y }]) => {
          const task = layout.byId.get(id);
          if (!task) return null;
          const classes = [
            'node',
            `node-${task.status}`,
            layout.critical.has(id) ? 'node-critical' : '',
            layout.ready.has(id) ? 'node-ready' : '',
          ].join(' ');
          return (
            <g key={id} transform={`translate(${x},${y})`} className={classes}>
              <title>
                {task.title} — {STATUS_LABEL[task.status]}, {formatHours(task.durationHours)}
              </title>
              <rect width={NODE_W} height={NODE_H} rx={10} />
              <text x={12} y={23} className="node-title">
                {task.title.length > 22 ? `${task.title.slice(0, 21)}…` : task.title}
              </text>
              <text x={12} y={43} className="node-meta">
                {formatHours(task.durationHours)} · {STATUS_LABEL[task.status]}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
