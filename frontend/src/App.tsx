import { BrowserRouter, Link, Navigate, NavLink, Route, Routes } from 'react-router-dom';
import { SystemRoleTag } from './components/common';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AdminPage } from './pages/AdminPage';
import { AuthPage } from './pages/AuthPage';
import { ProjectPage } from './pages/ProjectPage';
import { ProjectsPage } from './pages/ProjectsPage';

function Shell() {
  const { user, initializing, logout } = useAuth();

  if (initializing) return <div className="page muted">Oturum doğrulanıyor…</div>;
  if (!user) return <AuthPage />;
  const isAdmin = user.systemRole === 'ADMIN';

  return (
    <>
      <header className="topbar">
        <Link to="/" className="brand">
          <span className="brand-mark">TF</span> TaskForge
        </Link>
        <div className="topbar-user">
          {isAdmin && (
            <NavLink to="/admin" className="btn small ghost">
              Kullanıcı yönetimi
            </NavLink>
          )}
          <span className="avatar">{user.name.slice(0, 1).toUpperCase()}</span>
          <span>{user.name}</span>
          <SystemRoleTag role={user.systemRole} />
          <button className="btn small ghost" onClick={logout}>
            Çıkış
          </button>
        </div>
      </header>
      <main>
        <Routes>
          <Route path="/" element={<ProjectsPage />} />
          <Route path="/projects/:projectId" element={<ProjectPage />} />
          {/* Yetkisiz kullanıcı rotayı hiç görmez; sunucu da ayrıca 403 döner. */}
          <Route path="/admin" element={isAdmin ? <AdminPage /> : <Navigate to="/" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Shell />
      </AuthProvider>
    </BrowserRouter>
  );
}
