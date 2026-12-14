import { FormEvent, useState } from 'react';
import { Activity, Member } from '../api/types';
import { formatTime } from '../labels';
import { Card, EmptyState, ErrorMessage } from './common';

interface Props {
  members: Member[];
  activities: Activity[];
  isOwner: boolean;
  currentUserId: number;
  onAddMember(email: string): Promise<void>;
  onRemoveMember(userId: number): Promise<void>;
}

/** Proje ekibi ve etkinlik akışı. */
export function TeamPanel({ members, activities, isOwner, currentUserId, onAddMember, onRemoveMember }: Props) {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await onAddMember(email);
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
              <span className={`tag ${m.role === 'OWNER' ? 'critical' : ''}`}>
                {m.role === 'OWNER' ? 'Sahip' : 'Üye'}
              </span>
              {isOwner && m.role !== 'OWNER' && (
                <button className="btn small danger-ghost" onClick={() => void onRemoveMember(m.userId)}>
                  Çıkar
                </button>
              )}
            </li>
          ))}
        </ul>
        {isOwner ? (
          <form className="inline-form" onSubmit={submit}>
            <input
              type="email"
              placeholder="Kayıtlı kullanıcının e-postası"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <button className="btn primary">Üye ekle</button>
          </form>
        ) : (
          <p className="muted small">Üye eklemeyi yalnızca proje sahibi yapabilir.</p>
        )}
        <ErrorMessage message={error} />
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
