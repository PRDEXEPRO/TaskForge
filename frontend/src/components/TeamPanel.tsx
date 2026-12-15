import { FormEvent, useState } from 'react';
import { Activity, Member, ProjectRole } from '../api/types';
import { formatTime, PROJECT_ROLE_HINT, PROJECT_ROLE_LABEL, PROJECT_ROLES } from '../labels';
import { Card, EmptyState, ErrorMessage, RoleTag } from './common';

interface Props {
  members: Member[];
  activities: Activity[];
  /** MEMBER_MANAGE yetkisi: üye ekleme/çıkarma ve rol değiştirme. */
  canManage: boolean;
  currentUserId: number;
  onAddMember(email: string, role: ProjectRole): Promise<void>;
  onChangeRole(userId: number, role: ProjectRole): Promise<void>;
  onRemoveMember(userId: number): Promise<void>;
}

function RoleSelect({ value, onChange, label }: { value: ProjectRole; onChange(role: ProjectRole): void; label: string }) {
  return (
    <select
      className="role-select"
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value as ProjectRole)}
    >
      {PROJECT_ROLES.map((r) => (
        <option key={r} value={r} title={PROJECT_ROLE_HINT[r]}>
          {PROJECT_ROLE_LABEL[r]}
        </option>
      ))}
    </select>
  );
}

/** Proje ekibi (roller ile) ve etkinlik akışı. */
export function TeamPanel({
  members,
  activities,
  canManage,
  currentUserId,
  onAddMember,
  onChangeRole,
  onRemoveMember,
}: Props) {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<ProjectRole>('MEMBER');
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await onAddMember(email, role);
      setEmail('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Üye eklenemedi.');
    }
  };

  return (
    <div className="team-grid">
      <Card title={`Ekip (${members.length})`}>
        <ul className="member-list">
          {members.map((m) => (
            <li key={m.userId}>
              <span className="avatar">{m.name.slice(0, 1).toUpperCase()}</span>
              <span className="grow">
                <strong>{m.name}</strong>
                {m.userId === currentUserId && <span className="muted"> (siz)</span>}
                <span className="muted small block">{m.email}</span>
              </span>
              {canManage ? (
                <>
                  <RoleSelect
                    label={`${m.name} rolü`}
                    value={m.role}
                    onChange={(next) => void onChangeRole(m.userId, next)}
                  />
                  <button className="btn small danger-ghost" onClick={() => void onRemoveMember(m.userId)}>
                    Çıkar
                  </button>
                </>
              ) : (
                <RoleTag role={m.role} />
              )}
            </li>
          ))}
        </ul>
        {canManage ? (
          <form className="inline-form" onSubmit={submit}>
            <input
              type="email"
              placeholder="Kayıtlı kullanıcının e-postası"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <RoleSelect label="Yeni üyenin rolü" value={role} onChange={setRole} />
            <button className="btn primary">Üye ekle</button>
          </form>
        ) : (
          <p className="muted small">Ekibi ve rolleri yalnızca proje yöneticisi yönetebilir.</p>
        )}
        <ErrorMessage message={error} />
      </Card>

      <Card title="Roller ve yetkiler">
        <table className="role-matrix">
          <thead>
            <tr>
              <th>İşlem</th>
              {PROJECT_ROLES.map((r) => (
                <th key={r}>{PROJECT_ROLE_LABEL[r]}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ROLE_MATRIX.map(([label, allowed]) => (
              <tr key={label}>
                <td>{label}</td>
                {PROJECT_ROLES.map((r) => (
                  <td key={r} className={allowed.includes(r) ? 'yes' : 'no'}>
                    {allowed.includes(r) ? '✓' : '—'}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <p className="muted small">Sistem yöneticisi tüm projelerde tüm işlemleri yapabilir.</p>
      </Card>

      <Card title="Etkinlik akışı">
        {activities.length === 0 ? (
          <EmptyState>Henüz etkinlik yok.</EmptyState>
        ) : (
          <ul className="activity-list">
            {activities.map((a) => (
              <li key={a.id}>
                <span className="activity-time">{formatTime(a.createdAt)}</span>
                <span>{a.message}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

/** Kullanıcıya gösterilen özet yetki tablosu (sunucudaki RBAC matrisinin okunur hâli). */
const ROLE_MATRIX: Array<[string, ProjectRole[]]> = [
  ['Planı ve görevleri görüntüleme', ['MANAGER', 'MEMBER', 'VIEWER']],
  ['Görev ekleme / düzenleme', ['MANAGER', 'MEMBER']],
  ['Görev durumu değiştirme', ['MANAGER', 'MEMBER']],
  ['Bağımlılık ekleme / kaldırma', ['MANAGER', 'MEMBER']],
  ['Görev silme', ['MANAGER']],
  ['Ekip ve rol yönetimi', ['MANAGER']],
  ['Projeyi düzenleme / silme', ['MANAGER']],
];
