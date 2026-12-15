import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { projectApi } from '../api/endpoints';
import { ProjectSummary } from '../api/types';
import { Card, EmptyState, ErrorMessage, RoleTag } from '../components/common';
import { useAuth } from '../context/AuthContext';

export function ProjectsPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const isAdmin = user?.systemRole === 'ADMIN';
  const [projects, setProjects] = useState<ProjectSummary[] | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    projectApi
      .list()
      .then(setProjects)
      .catch((e: Error) => setError(e.message));
  }, []);

  useEffect(load, [load]);

  const create = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const project = await projectApi.create(name, description);
      navigate(`/projects/${project.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Proje oluşturulamadı.');
    }
  };

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>{isAdmin ? 'Tüm projeler' : 'Projelerim'}</h1>
          <p className="muted">
            {isAdmin
              ? 'Sistem yöneticisi olarak sistemdeki tüm projeleri görüyorsunuz.'
              : 'Yöneticisi, çalışanı veya görüntüleyicisi olduğunuz projeler.'}
          </p>
        </div>
      </div>

      <div className="projects-layout">
        <div className="project-grid">
          {projects === null && !error && <p className="muted">Yükleniyor…</p>}
          {projects?.length === 0 && <EmptyState>Henüz projeniz yok. Sağdaki formla ilk projenizi oluşturun.</EmptyState>}
          {projects?.map((p) => {
            const percent = p.taskCount === 0 ? 0 : Math.round((p.doneCount / p.taskCount) * 100);
            return (
              <Link key={p.id} to={`/projects/${p.id}`} className="project-card">
                <div className="project-card-head">
                  <h3>{p.name}</h3>
                  <RoleTag role={p.role} />
                </div>
                <p className="muted small">{p.description || 'Açıklama yok'}</p>
                <div className="progress" aria-label={`%${percent} tamamlandı`}>
                  <div style={{ width: `${percent}%` }} />
                </div>
                <p className="small muted">
                  {p.doneCount}/{p.taskCount} görev tamamlandı · %{percent}
                </p>
              </Link>
            );
          })}
        </div>

        <Card title="Yeni proje">
          <form className="stack" onSubmit={create}>
            <label>
              Proje adı
              <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={150} />
            </label>
            <label>
              Açıklama
              <textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
            </label>
            <ErrorMessage message={error} />
            <button className="btn primary">Oluştur</button>
          </form>
        </Card>
      </div>
    </div>
  );
}
