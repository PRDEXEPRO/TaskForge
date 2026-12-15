import { FormEvent, useState } from 'react';
import { ErrorMessage } from '../components/common';
import { useAuth } from '../context/AuthContext';

type Mode = 'login' | 'register';

/** Her rolü denemek için örnek hesaplar (sunucudaki demo verisiyle aynı). */
const DEMO_ACCOUNTS = [
  { email: 'admin@taskforge.dev', role: 'Sistem yöneticisi', hint: 'Tüm projeler, kullanıcı rolleri' },
  { email: 'demo@taskforge.dev', role: 'Proje yöneticisi', hint: 'Ekip, görev silme, proje ayarları' },
  { email: 'ayse@taskforge.dev', role: 'Proje çalışanı', hint: 'Görev ve bağımlılık işlemleri' },
  { email: 'mehmet@taskforge.dev', role: 'Görüntüleyici', hint: 'Yalnızca görüntüleme' },
];
const DEMO_PASSWORD = 'demo1234';

export function AuthPage() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState<Mode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (mode === 'login') await login(email, password);
      else await register(name, email, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'İşlem başarısız.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-hero">
        <div className="brand large">
          <span className="brand-mark">TF</span> TaskForge
        </div>
        <h1>Görev bağımlılıklarını tanımlayın, doğru sırayı sistem bulsun.</h1>
        <ul>
          <li>Bağımlılıklara uyan otomatik yürütme sırası</li>
          <li>Döngüsel bağımlılıkların anında tespiti</li>
          <li>Paralel yürütülebilecek görevler ve kritik yol</li>
          <li>Ekip arkadaşlarınızla gerçek zamanlı güncellemeler</li>
          <li>Rol tabanlı yetkilendirme: yönetici, proje yöneticisi, çalışan, görüntüleyici</li>
        </ul>
      </div>

      <form className="auth-card" onSubmit={submit}>
        <div className="tabs">
          <button type="button" className={mode === 'login' ? 'active' : ''} onClick={() => setMode('login')}>
            Giriş yap
          </button>
          <button type="button" className={mode === 'register' ? 'active' : ''} onClick={() => setMode('register')}>
            Kayıt ol
          </button>
        </div>

        {mode === 'register' && (
          <label>
            Ad soyad
            <input value={name} onChange={(e) => setName(e.target.value)} required minLength={2} autoComplete="name" />
          </label>
        )}
        <label>
          E-posta
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
        </label>
        <label>
          Parola
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={mode === 'register' ? 6 : 1}
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
          />
        </label>
        <ErrorMessage message={error} />
        <button className="btn primary block" disabled={busy}>
          {busy ? 'Lütfen bekleyin…' : mode === 'login' ? 'Giriş yap' : 'Hesap oluştur'}
        </button>
        {mode === 'login' && (
          <div className="demo-accounts">
            <p className="muted small">
              Örnek hesaplar (parola <code>{DEMO_PASSWORD}</code>) — birini seçip giriş yapın:
            </p>
            {DEMO_ACCOUNTS.map((a) => (
              <button
                key={a.email}
                type="button"
                className={`demo-account ${email === a.email ? 'active' : ''}`}
                onClick={() => {
                  setEmail(a.email);
                  setPassword(DEMO_PASSWORD);
                }}
              >
                <strong>{a.role}</strong>
                <span className="muted small">
                  {a.email} · {a.hint}
                </span>
              </button>
            ))}
          </div>
        )}
      </form>
    </div>
  );
}
