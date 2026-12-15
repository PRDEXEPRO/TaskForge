import { useCallback, useEffect, useState } from 'react';
import { adminApi } from '../api/endpoints';
import { SystemRole, User } from '../api/types';
import { Card, ErrorMessage, SystemRoleTag } from '../components/common';
import { useAuth } from '../context/AuthContext';
import { SYSTEM_ROLE_LABEL } from '../labels';

const ROLES: SystemRole[] = ['ADMIN', 'USER'];

/** Sistem yöneticisi paneli: kullanıcı listesi ve sistem rolü atama. */
export function AdminPage() {
  const { user: me } = useAuth();
  const [users, setUsers] = useState<User[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    adminApi
      .users()
      .then(setUsers)
      .catch((e: Error) => setError(e.message));
  }, []);

  useEffect(load, [load]);

  const change = async (userId: number, role: SystemRole) => {
    setError(null);
    try {
      await adminApi.changeSystemRole(userId, role);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Rol değiştirilemedi.');
    }
  };

  const adminCount = users?.filter((u) => u.systemRole === 'ADMIN').length ?? 0;

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Kullanıcı yönetimi</h1>
          <p className="muted">
            Sistem yöneticileri tüm projeleri görür ve yönetir. Proje içi roller (yönetici, çalışan, görüntüleyici)
            her projenin “Ekip” sekmesinden atanır.
          </p>
        </div>
      </div>

      <Card title={users ? `Kullanıcılar (${users.length}) · ${adminCount} yönetici` : 'Kullanıcılar'}>
        <ErrorMessage message={error} />
        {users === null && !error && <p className="muted">Yükleniyor…</p>}
        {users && (
          <div className="table-wrap">
            <table className="task-table admin-table">
              <thead>
                <tr>
                  <th>Kullanıcı</th>
                  <th>E-posta</th>
                  <th>Kayıt</th>
                  <th>Sistem rolü</th>
                  <th>Değiştir</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td>
                      <strong>{u.name}</strong>
                      {u.id === me?.id && <span className="muted"> (siz)</span>}
                    </td>
                    <td className="muted">{u.email}</td>
                    <td className="muted">{new Date(u.createdAt).toLocaleDateString('tr-TR')}</td>
                    <td>
                      <SystemRoleTag role={u.systemRole} />
                    </td>
                    <td>
                      <select
                        className="role-select"
                        aria-label={`${u.name} sistem rolü`}
                        value={u.systemRole}
                        disabled={u.id === me?.id}
                        title={u.id === me?.id ? 'Kendi rolünüzü değiştiremezsiniz' : undefined}
                        onChange={(e) => void change(u.id, e.target.value as SystemRole)}
                      >
                        {ROLES.map((r) => (
                          <option key={r} value={r}>
                            {SYSTEM_ROLE_LABEL[r]}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
