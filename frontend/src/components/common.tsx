import { ReactNode } from 'react';
import { ProjectRole, SystemRole, TaskPriority, TaskStatus } from '../api/types';
import { Toast } from '../hooks/useToasts';
import { PRIORITY_LABEL, PROJECT_ROLE_HINT, PROJECT_ROLE_LABEL, STATUS_LABEL, SYSTEM_ROLE_LABEL } from '../labels';

export function StatusBadge({ status }: { status: TaskStatus }) {
  return <span className={`badge status-${status}`}>{STATUS_LABEL[status]}</span>;
}

export function PriorityBadge({ priority }: { priority: TaskPriority }) {
  return <span className={`badge priority-${priority}`}>{PRIORITY_LABEL[priority]}</span>;
}

/** Proje rolü etiketi; rol yoksa (yönetici erişimi) sistem yöneticisi olarak gösterilir. */
export function RoleTag({ role }: { role: ProjectRole | null }) {
  if (!role) return <SystemRoleTag role="ADMIN" />;
  return (
    <span className={`tag role-${role}`} title={PROJECT_ROLE_HINT[role]}>
      {PROJECT_ROLE_LABEL[role]}
    </span>
  );
}

export function SystemRoleTag({ role }: { role: SystemRole }) {
  return <span className={`tag role-${role}`}>{SYSTEM_ROLE_LABEL[role]}</span>;
}

export function Card({ title, actions, children }: { title?: ReactNode; actions?: ReactNode; children: ReactNode }) {
  return (
    <section className="card">
      {(title || actions) && (
        <header className="card-header">
          {title && <h3>{title}</h3>}
          {actions}
        </header>
      )}
      {children}
    </section>
  );
}

export function ErrorMessage({ message }: { message: string | null }) {
  return message ? (
    <p className="error-message" role="alert">
      {message}
    </p>
  ) : null;
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <p className="empty">{children}</p>;
}

export function Toasts({ toasts, onDismiss }: { toasts: Toast[]; onDismiss: (id: number) => void }) {
  return (
    <div className="toasts" aria-live="polite">
      {toasts.map((t) => (
        <button key={t.id} className={`toast toast-${t.kind}`} onClick={() => onDismiss(t.id)}>
          {t.text}
        </button>
      ))}
    </div>
  );
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <div className="stat" title={hint}>
      <span className="stat-value">{value}</span>
      <span className="stat-label">{label}</span>
    </div>
  );
}
