# TaskForge — Görev Bağımlılığı ve Akıllı İş Sıralama Sistemi

Kullanıcıların projeler ve görevler oluşturabildiği, görevler arasındaki bağımlılıkları tanımlayabildiği; öncelik, süre ve tamamlanma durumunu takip edebildiği web tabanlı bir uygulama. Sistem görevlerin **yürütülme sırasını otomatik belirler**, **döngüsel bağımlılıkları tespit eder** ve **paralel yürütülebilecek görevleri** gösterir. Ekip üyelerinin yaptığı değişiklikler **Socket.IO** ile anında diğer üyelere yansır.

> 📘 Genel proje raporu (PDF): **[docs/TaskForge_Rapor.pdf](docs/TaskForge_Rapor.pdf)** · 📄 Ayrıntılı tasarım raporu: **[docs/RAPOR.md](docs/RAPOR.md)** · 🎤 Sunum ve savunma rehberi: **[docs/SUNUM_REHBERI.md](docs/SUNUM_REHBERI.md)** · 📐 UML kaynakları: **[docs/diagrams](docs/diagrams)**

## Özellikler

- **Akıllı iş sıralaması** — Bağımlılıklara uyan yürütme sırası; 3 seçilebilir strateji: *Öncelik önce*, *En kısa süre önce (SPT)*, *Kritik yol önce*
- **Döngü tespiti** — Döngü oluşturacak bağımlılık reddedilir ve döngünün yolu gösterilir (ör. `C → A → B → C`)
- **Paralel yürütme** — Aynı anda yapılabilecek görevler aşamalar hâlinde; "şimdi başlatılabilir" görevler ayrıca listelenir
- **Kritik yol (CPM)** — Proje süresi, kalan süre, her görevin en erken başlangıcı ve bolluğu
- **Görev yaşam döngüsü** — `TODO → IN_PROGRESS → DONE`; ön koşulları bitmemiş görev başlatılamaz
- **Bağımlılık grafı** — Paralel aşamaları sütun, kritik yolu kırmızı gösteren SVG çizimi
- **Rol tabanlı yetkilendirme (RBAC)** — Sistem yöneticisi, proje yöneticisi, proje çalışanı ve görüntüleyici rolleri; arayüz yalnızca rolün yapabileceği işlemleri gösterir, sunucu her isteği yetki matrisine göre denetler
- **Ekip çalışması** — E-posta ile üye ekleme ve rol atama, gerçek zamanlı bildirimler ve etkinlik akışı

## Teknolojiler

| Katman | Teknoloji |
|---|---|
| İstemci | React 18, TypeScript, Vite, React Router, socket.io-client |
| Sunucu | Node.js, Express 4, TypeScript, Socket.IO 4, Zod, JWT, bcrypt |
| Veritabanı | MySQL 8 (mysql2) — ya da test/demo için bellek içi depolar |
| Test | Vitest, Supertest, socket.io-client (81 test) |

## Mimari özeti

Sunucu **katmanlı mimari** ile tasarlanmıştır: `api` (sunum) → `services` (uygulama) → `domain` / `graph` / `validation` (alan) → `repositories` / `infrastructure` (altyapı). Somut sınıflar yalnızca `container.ts` (Composition Root) içinde oluşturulup enjekte edilir.

| Desen | Kullanıldığı yer |
|---|---|
| Strategy + Template Method + Factory | Sıralama stratejileri (`graph/scheduling`) |
| Strategy + RBAC | Erişim çözümleme: `AdminAccessStrategy` / `MembershipAccessStrategy` + rol → yetki matrisi (`domain/access`) |
| Chain of Responsibility | Bağımlılık doğrulama kuralları (`validation`) |
| State | Görev yaşam döngüsü (`domain/task-state`) |
| Observer | Olay yolu → Socket.IO ağ geçidi ve etkinlik günlüğü |
| Facade | `ScheduleService` (analiz) |
| Builder | `DependencyGraphBuilder` |
| Repository + Abstract Factory + Singleton | Veri erişimi (`repositories`), MySQL bağlantı havuzu |
| Dependency Injection | `container.ts` |

## Kurulum ve çalıştırma

Gereksinimler: **Node.js 20+** (ve MySQL için **Docker Desktop**).

```powershell
npm install
```

### Seçenek A — Hızlı demo (MySQL gerekmez)

Bellek içi depolarla çalışır, açılışta demo verisi yükler (sunucu kapanınca veriler silinir).

```powershell
npm run dev:memory
```

Tarayıcıda **http://localhost:5173** adresini açın ve örnek hesaplardan biriyle giriş yapın (giriş ekranında hesaba tıklamak formu doldurur):

| E-posta | Parola | Rol | Yapabildikleri |
|---|---|---|---|
| `admin@taskforge.dev` | `demo1234` | Sistem yöneticisi | Tüm projeler (tam yetki) + kullanıcıların sistem rolünü yönetme |
| `demo@taskforge.dev` | `demo1234` | Proje yöneticisi | Örnek projede her şey: ekip ve rol yönetimi, görev silme, projeyi düzenleme/silme |
| `ayse@taskforge.dev` | `demo1234` | Proje çalışanı | Görev ekleme/düzenleme, durum değiştirme, bağımlılık yönetimi |
| `mehmet@taskforge.dev` | `demo1234` | Görüntüleyici | Yalnızca görüntüleme (plan, görevler, graf, etkinlik) |

Gerçek zamanlı güncellemeyi görmek için iki farklı hesabı iki ayrı tarayıcı penceresinde açın.

### Seçenek B — MySQL ile

1. Ortam dosyasını oluşturun:

   ```powershell
   Copy-Item backend/.env.example backend/.env
   ```

2. MySQL'i başlatın (şema `database/schema.sql` ile otomatik oluşturulur):

   ```powershell
   npm run db:up
   ```

3. (İsteğe bağlı) Demo verisini yükleyin:

   ```powershell
   npm run seed
   ```

4. API ve arayüzü birlikte başlatın:

   ```powershell
   npm run dev
   ```

Kendi MySQL sunucunuzu kullanıyorsanız `database/schema.sql` dosyasını çalıştırıp `backend/.env` içindeki `DB_*` değerlerini düzenleyin.

> Rol desteğinden önce oluşturulmuş bir veritabanınız varsa `database/migrations/002_roles.sql` dosyasını bir kez çalıştırın (OWNER → MANAGER dönüşümü ve `system_role` kolonu), ardından `npm run seed` eksik örnek hesapları ekler.

### Test ve derleme

```powershell
npm test
```

```powershell
npm run build
```

## REST API (özet)

Tüm uç noktalar `/api` altındadır. Ayrıntılı tablo ve örnek yanıtlar için [rapordaki API bölümüne](docs/RAPOR.md#11-rest-api-ve-gerçek-zamanlı-olaylar) bakın.

| Yöntem | Uç nokta | Açıklama |
|---|---|---|
| POST | `/auth/register`, `/auth/login` | Kayıt / giriş |
| GET, POST | `/projects` | Projeleri listele / oluştur |
| GET, PATCH, DELETE | `/projects/:id` | Proje ayrıntısı / düzenle / sil |
| GET, POST | `/projects/:id/members` | Üyeleri listele / rolüyle üye ekle |
| PATCH, DELETE | `/projects/:id/members/:userId` | Üyenin proje rolünü değiştir / çıkar |
| GET, POST, PATCH, DELETE | `/projects/:id/tasks` | Görevler |
| POST | `/projects/:id/tasks/:taskId/status` | Durum geçişi (`start`, `complete`, `pause`, `reopen`) |
| GET, POST, DELETE | `/projects/:id/dependencies` | Bağımlılıklar |
| GET | `/projects/:id/schedule?strategy=PRIORITY` | Akıllı plan: sıra, paralel aşamalar, kritik yol |
| GET, PATCH | `/admin/users`, `/admin/users/:id` | Kullanıcılar ve sistem rolü (yalnızca sistem yöneticisi) |

### Roller ve yetkiler

| İşlem | Görüntüleyici | Proje çalışanı | Proje yöneticisi | Sistem yöneticisi |
|---|:-:|:-:|:-:|:-:|
| Planı, görevleri, grafı, etkinliği görüntüleme | ✓ | ✓ | ✓ | ✓ (tüm projeler) |
| Görev ekleme / düzenleme / durum değiştirme | — | ✓ | ✓ | ✓ |
| Bağımlılık ekleme / kaldırma | — | ✓ | ✓ | ✓ |
| Görev silme | — | — | ✓ | ✓ |
| Ekip ve proje rolü yönetimi | — | — | ✓ | ✓ |
| Projeyi düzenleme / silme | — | — | ✓ | ✓ |
| Kullanıcıların sistem rolünü yönetme | — | — | — | ✓ |

Rol → yetki eşlemesi tek bir matriste (`backend/src/domain/access/permissions.ts`) tutulur; rotalar rol adı değil yetki ister (`can(Permission.TASK_DELETE)`).

## Proje yapısı

```
TaskForge/
├── backend/            Node.js + Express + Socket.IO API (TypeScript)
│   ├── src/api         Router, ara katmanlar, Zod şemaları, controller'lar
│   ├── src/services    Kullanım senaryoları, yetkilendirme politikası ve erişim stratejileri
│   ├── src/domain      Varlıklar, hatalar, olaylar, görev durum makinesi, RBAC yetki matrisi
│   ├── src/graph       Bağımlılık grafı ve algoritmalar, sıralama stratejileri
│   ├── src/validation  Bağımlılık doğrulama zinciri
│   ├── src/repositories MySQL ve bellek içi depolar
│   └── tests/          Birim, entegrasyon ve gerçek zamanlı testler
├── frontend/           React istemcisi (TypeScript + Vite)
├── database/           MySQL şeması ve geçiş (migration) betikleri
├── docs/               Genel rapor (PDF), tasarım raporu, sunum, UML diyagramları (PlantUML)
└── docker-compose.yml  MySQL 8
```
