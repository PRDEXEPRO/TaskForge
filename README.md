# TaskForge — Görev Bağımlılığı ve Akıllı İş Sıralama Sistemi

Kullanıcıların projeler ve görevler oluşturabildiği, görevler arasındaki bağımlılıkları tanımlayabildiği; öncelik, süre ve tamamlanma durumunu takip edebildiği web tabanlı bir uygulama. Sistem görevlerin **yürütülme sırasını otomatik belirler**, **döngüsel bağımlılıkları tespit eder** ve **paralel yürütülebilecek görevleri** gösterir. Ekip üyelerinin yaptığı değişiklikler **Socket.IO** ile anında diğer üyelere yansır.

> 📄 Ayrıntılı tasarım raporu: **[docs/RAPOR.md](docs/RAPOR.md)** · 🎤 Sunum ve savunma rehberi: **[docs/SUNUM_REHBERI.md](docs/SUNUM_REHBERI.md)** · 📐 UML kaynakları: **[docs/diagrams](docs/diagrams)**

## Özellikler

- **Akıllı iş sıralaması** — Bağımlılıklara uyan yürütme sırası; 3 seçilebilir strateji: *Öncelik önce*, *En kısa süre önce (SPT)*, *Kritik yol önce*
- **Döngü tespiti** — Döngü oluşturacak bağımlılık reddedilir ve döngünün yolu gösterilir (ör. `C → A → B → C`)
- **Paralel yürütme** — Aynı anda yapılabilecek görevler aşamalar hâlinde; "şimdi başlatılabilir" görevler ayrıca listelenir
- **Kritik yol (CPM)** — Proje süresi, kalan süre, her görevin en erken başlangıcı ve bolluğu
- **Görev yaşam döngüsü** — `TODO → IN_PROGRESS → DONE`; ön koşulları bitmemiş görev başlatılamaz
- **Bağımlılık grafı** — Paralel aşamaları sütun, kritik yolu kırmızı gösteren SVG çizimi
- **Ekip çalışması** — Proje sahibi/üye rolleri, e-posta ile üye ekleme, gerçek zamanlı bildirimler ve etkinlik akışı

## Teknolojiler

| Katman | Teknoloji |
|---|---|
| İstemci | React 18, TypeScript, Vite, React Router, socket.io-client |
| Sunucu | Node.js, Express 4, TypeScript, Socket.IO 4, Zod, JWT, bcrypt |
| Veritabanı | MySQL 8 (mysql2) — ya da test/demo için bellek içi depolar |
| Test | Vitest, Supertest, socket.io-client (63 test) |

## Mimari özeti

Sunucu **katmanlı mimari** ile tasarlanmıştır: `api` (sunum) → `services` (uygulama) → `domain` / `graph` / `validation` (alan) → `repositories` / `infrastructure` (altyapı). Somut sınıflar yalnızca `container.ts` (Composition Root) içinde oluşturulup enjekte edilir.

| Desen | Kullanıldığı yer |
|---|---|
| Strategy + Template Method + Factory | Sıralama stratejileri (`graph/scheduling`) |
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

Tarayıcıda **http://localhost:5173** adresini açın ve demo hesabıyla giriş yapın:

| E-posta | Parola | Rol |
|---|---|---|
| `demo@taskforge.dev` | `demo1234` | Örnek projenin sahibi |
| `ayse@taskforge.dev` | `demo1234` | Örnek projenin üyesi (gerçek zamanlı güncellemeyi denemek için ikinci tarayıcıda açın) |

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
| GET, POST, DELETE | `/projects/:id/members` | Üyeler |
| GET, POST, PATCH, DELETE | `/projects/:id/tasks` | Görevler |
| POST | `/projects/:id/tasks/:taskId/status` | Durum geçişi (`start`, `complete`, `pause`, `reopen`) |
| GET, POST, DELETE | `/projects/:id/dependencies` | Bağımlılıklar |
| GET | `/projects/:id/schedule?strategy=PRIORITY` | Akıllı plan: sıra, paralel aşamalar, kritik yol |

## Proje yapısı

```
TaskForge/
├── backend/            Node.js + Express + Socket.IO API (TypeScript)
│   ├── src/api         Router, ara katmanlar, Zod şemaları, controller'lar
│   ├── src/services    Kullanım senaryoları
│   ├── src/domain      Varlıklar, hatalar, olaylar, görev durum makinesi
│   ├── src/graph       Bağımlılık grafı ve algoritmalar, sıralama stratejileri
│   ├── src/validation  Bağımlılık doğrulama zinciri
│   ├── src/repositories MySQL ve bellek içi depolar
│   └── tests/          Birim, entegrasyon ve gerçek zamanlı testler
├── frontend/           React istemcisi (TypeScript + Vite)
├── database/           MySQL şeması
├── docs/               Rapor, sunum rehberi, UML diyagramları (PlantUML)
└── docker-compose.yml  MySQL 8
```
