# TaskForge — Görev Bağımlılığı ve Akıllı İş Sıralama Sistemi

**Yazılım Tasarımı ve Mimarisi Dersi — Proje Raporu**

| | |
|---|---|
| **Proje adı** | Görev Bağımlılığı ve Akıllı İş Sıralama Sistemi (TaskForge) |
| **Teknolojiler** | React 18 + TypeScript (Vite), Node.js + Express + TypeScript, MySQL 8, Socket.IO 4 |
| **Mimari** | Katmanlı (N-Tier) mimari + İstemci-Sunucu + Olay güdümlü gerçek zamanlı iletişim |
| **Tasarım desenleri** | Strategy (sıralama + erişim), Template Method, Factory, Abstract Factory, Repository, Singleton, Builder, Chain of Responsibility, State, Observer, Facade, Dependency Injection (+ istemcide Provider, Adapter, Custom Hook, Container/Presentational) |
| **Yetkilendirme** | Rol tabanlı erişim denetimi (RBAC): Sistem yöneticisi, Proje yöneticisi, Proje çalışanı, Görüntüleyici |
| **Test** | 81 otomatik test (birim + entegrasyon + gerçek zamanlı) — Vitest, Supertest, socket.io-client |

---

## İçindekiler

1. [Problem tanımı ve gereksinim analizi](#1-problem-tanımı-ve-gereksinim-analizi)
2. [Yazılım mimarisi seçimi](#2-yazılım-mimarisi-seçimi)
3. [Tasarım desenleri ve gerekçeleri](#3-tasarım-desenleri-ve-gerekçeleri)
4. [Algoritmalar](#4-algoritmalar)
5. [UML Sınıf Diyagramı](#5-uml-sınıf-class-diyagramı)
6. [UML Kullanım Senaryosu Diyagramı](#6-uml-kullanım-senaryosu-use-case-diyagramı)
7. [Davranışsal diyagramlar (sıra ve durum)](#7-davranışsal-diyagramlar)
8. [Veritabanı tasarımı](#8-veritabanı-tasarımı)
9. [Yazılım tasarım ilkelerine uygunluk](#9-yazılım-tasarım-ilkelerine-uygunluk)
10. [Çalışabilirlik, kod kalitesi ve hata yönetimi](#10-çalışabilirlik-kod-kalitesi-ve-hata-yönetimi)
11. [REST API ve gerçek zamanlı olaylar](#11-rest-api-ve-gerçek-zamanlı-olaylar)
12. [Test stratejisi](#12-test-stratejisi)
13. [Sınırlamalar ve geliştirme önerileri](#13-sınırlamalar-ve-geliştirme-önerileri)

Diyagramların PlantUML kaynakları [`docs/diagrams`](diagrams) klasöründedir. Rapor içindeki diyagramlar GitHub'da doğrudan görüntülenebilsin diye Mermaid ile de verilmiştir.

---

## 1. Problem tanımı ve gereksinim analizi

### 1.1 Problem

Yazılım geliştirme, inşaat, etkinlik organizasyonu gibi projelerde görevler birbirinden bağımsız değildir: *"Backend API geliştirilmeden ödeme entegrasyonu yapılamaz"*, *"Testler bitmeden canlıya çıkılamaz"*. Bu ilişkiler ekip büyüdükçe akılda tutulamaz ve şu sorunlar ortaya çıkar:

- **Yanlış sıra:** Ön koşulu tamamlanmamış bir işe başlanır, emek boşa gider.
- **Döngüsel bağımlılık:** A→B→C→A gibi bir zincir tanımlanır; hiçbir görev başlayamaz ve bu fark edilmez.
- **Kaçırılan paralellik:** Aynı anda yapılabilecek işler sırayla yapılır, proje gereksiz uzar.
- **Kritik işlerin görünmezliği:** Gecikmesi tüm projeyi geciktirecek görevler bilinmez.
- **Eşgüdüm eksikliği:** Bir ekip üyesinin yaptığı değişikliği diğerleri geç öğrenir.

### 1.2 Amaç

Kullanıcıların projeler ve görevler oluşturabildiği, görevler arasındaki bağımlılıkları tanımlayabildiği; öncelik, süre ve tamamlanma durumunu takip edebildiği; sistemin ise **yürütme sırasını otomatik belirlediği**, **döngüsel bağımlılıkları tespit ettiği** ve **paralel yürütülebilecek görevleri belirlediği** web tabanlı, gerçek zamanlı ve çok kullanıcılı bir uygulama geliştirmek.

### 1.3 Kapsam

| Kapsam içi | Kapsam dışı (bilinçli olarak — YAGNI) |
|---|---|
| Kullanıcı kaydı / girişi (JWT) | Sosyal giriş (OAuth), e-posta doğrulama |
| Proje oluşturma, düzenleme, silme; üye ekleme/çıkarma | Kurumsal rol hiyerarşileri, ekip/departman yapısı |
| Görev CRUD; öncelik (4 seviye), süre (saat), durum (3 durum) | Görev atama, son tarih, takvim, kaynak (insan) kapasitesi |
| Bağımlılık tanımlama/kaldırma ve iş kuralı doğrulama | Bağımlılık türleri (SS, FF, SF) — yalnızca *Finish-to-Start* |
| Otomatik yürütme sırası (3 seçilebilir strateji) | Kaynak kısıtlı çizelgeleme (k işçi ile) |
| Döngü tespiti ve döngü yolunun raporlanması | Dosya ekleri, yorumlar |
| Paralel aşamalar, şu an başlatılabilir görevler | Gantt grafiği dışa aktarma |
| Kritik yol (CPM), bolluk, toplam ve kalan süre | |
| Socket.IO ile gerçek zamanlı güncelleme, etkinlik akışı | |

### 1.4 Paydaşlar ve aktörler

| Aktör | Açıklama |
|---|---|
| **Ziyaretçi** | Hesabı olmayan veya giriş yapmamış kişi. Kayıt olabilir, giriş yapabilir. |
| **Kayıtlı Kullanıcı** | Giriş yapmış kişi. Kendi projelerini listeler, yeni proje oluşturur (oluşturduğu projenin yöneticisi olur). |
| **Görüntüleyici** (`VIEWER`) | Projeye salt okunur eklenmiş kullanıcı (ör. müşteri, paydaş). Planı, görevleri, grafı ve etkinliği görür; hiçbir şeyi değiştiremez. |
| **Proje Çalışanı** (`MEMBER`) | Projede çalışan ekip üyesi. Görüntüleyicinin yapabildiklerine ek olarak görev ekler/düzenler, durumunu değiştirir, bağımlılık yönetir. |
| **Proje Yöneticisi** (`MANAGER`) | Projeden sorumlu kişi. Çalışanın yapabildiklerine ek olarak görev siler, ekibi ve rolleri yönetir, projeyi düzenler/siler. |
| **Sistem Yöneticisi** (`ADMIN`) | Uygulamanın yöneticisi. Üyesi olmasa da tüm projelerde proje yöneticisi yetkisine sahiptir; ayrıca kullanıcıların sistem rolünü yönetir. |

Aktörler bir **genelleştirme hiyerarşisi** oluşturur (Görüntüleyici ⊂ Çalışan ⊂ Proje Yöneticisi ⊂ Sistem Yöneticisi): her rol bir alttakinin tüm yetkilerini devralır. Proje rolleri projeye özeldir — aynı kişi bir projede yönetici, diğerinde görüntüleyici olabilir.

### 1.5 Fonksiyonel gereksinimler

| Kod | Gereksinim | Karşılayan bileşen |
|---|---|---|
| FR-01 | Kullanıcı ad, e-posta ve parola ile kayıt olabilmeli; e-posta tekil olmalı. | `AuthService.register` |
| FR-02 | Kullanıcı e-posta/parola ile giriş yapıp oturum belirteci (JWT) almalı. | `AuthService.login`, `JwtTokenService` |
| FR-03 | Kullanıcı proje oluşturabilmeli; oluşturan kişi projenin yöneticisi olmalı. | `ProjectService.create` |
| FR-04 | Kullanıcı üyesi olduğu projeleri rolü ve ilerleme bilgisiyle listeleyebilmeli; sistem yöneticisi tüm projeleri görmeli. | `ProjectService.listForUser` |
| FR-05 | Proje yöneticisi e-posta ile rolüyle birlikte üye ekleyip çıkarabilmeli, üyenin rolünü değiştirebilmeli; projenin son yöneticisi çıkarılamamalı/düşürülememeli. | `ProjectService.addMember/changeMemberRole/removeMember` |
| FR-06 | Proje çalışanları görev oluşturabilmeli ve düzenleyebilmeli (başlık, açıklama, öncelik, süre); görev silme proje yöneticisine ait olmalı. | `TaskService` |
| FR-07 | Görev durumu `TODO → IN_PROGRESS → DONE` yaşam döngüsünü izlemeli; geçersiz geçişler reddedilmeli. | `TaskStateMachine` (State) |
| FR-08 | Ön koşulları tamamlanmamış bir görev başlatılamamalı; engelleyen görevler bildirilmeli. | `TodoState.start` |
| FR-09 | Ardılı başlamış bir görev yeniden açılamamalı. | `DoneState.reopen` |
| FR-10 | Proje çalışanları iki görev arasında bağımlılık tanımlayıp kaldırabilmeli. | `DependencyService` |
| FR-11 | Kendine bağımlılık, başka projeden görev, tekrarlanan bağımlılık reddedilmeli. | `DependencyValidationChain` |
| FR-12 | **Döngü oluşturacak bağımlılık reddedilmeli ve döngü yolu kullanıcıya gösterilmeli.** | `CycleRule`, `CycleDetectedError` |
| FR-13 | **Sistem bağımlılıklara uyan yürütme sırasını otomatik üretmeli; strateji seçilebilmeli.** | `ISchedulingStrategy`, `SchedulingStrategyFactory` |
| FR-14 | **Paralel yürütülebilecek görevler aşamalar hâlinde ve "şimdi başlatılabilir" listesi olarak gösterilmeli.** | `ParallelGroupAnalyzer` |
| FR-15 | Kritik yol, toplam proje süresi, kalan süre ve her görevin bolluğu hesaplanmalı. | `CriticalPathAnalyzer` |
| FR-16 | Veritabanında (dışarıdan) bir döngü oluşmuşsa analiz bunu tespit edip raporlamalı. | `CycleDetector` |
| FR-17 | Bir üyenin yaptığı değişiklik aynı projeyi açık tutan diğer üyelere **anında** yansımalı. | `SocketGateway` (Observer) |
| FR-18 | Projedeki tüm değişiklikler etkinlik akışında listelenmeli. | `ActivityService` (Observer) |
| FR-19 | Bağımlılık grafı görsel olarak, paralel aşamalar sütun olacak şekilde çizilmeli. | `DependencyGraphView` |
| FR-20 | **Sistem dört rolü desteklemeli: Sistem yöneticisi, Proje yöneticisi, Proje çalışanı, Görüntüleyici; her işlem rolün yetkisine göre izinlenmeli veya 403 ile reddedilmeli.** | `ProjectAccessPolicy`, `ROLE_PERMISSIONS` (RBAC) |
| FR-21 | Görüntüleyici projeyi tümüyle görebilmeli ancak hiçbir değişiklik yapamamalı; arayüz değiştirici kontrolleri gizlemeli. | `Permission.PROJECT_VIEW`, `ProjectPage` |
| FR-22 | Sistem yöneticisi kullanıcı listesini görüp sistem rolünü değiştirebilmeli; kendini ve sistemdeki son yöneticiyi düşürememeli. | `UserAdminService`, `AdminPage` |
| FR-23 | Rol değişikliği oturum yenilenmeden bir sonraki istekte geçerli olmalı. | `ProjectAccessPolicy` (rol her istekte depodan okunur) |
| FR-24 | Her rol için örnek hesap bulunmalı; giriş ekranından tek tıkla seçilebilmeli. | `DemoDataSeeder`, `AuthPage` |

### 1.6 Fonksiyonel olmayan gereksinimler

| Kod | Kategori | Gereksinim ve çözüm |
|---|---|---|
| NFR-01 | Güvenlik | Parolalar bcrypt ile özetlenir; API JWT ile korunur; her proje uç noktasında rol tabanlı yetki (RBAC) denetlenir; kayıt ile yönetici olunamaz; SQL sorguları parametrelidir; Socket.IO odalarına yalnızca `PROJECT_VIEW` yetkisi olanlar katılabilir. |
| NFR-02 | Performans | Graf algoritmaları O(V+E) veya O((V+E) log V); 20 000 düğümlü zincir testte yığın taşması olmadan işlenir (özyinelemesiz DFS). |
| NFR-03 | Tutarlılık | Aynı projedeki bağımlılık ekleme ve durum değişiklikleri `KeyedLock` ile sıraya alınır (yarış durumuna karşı); DB'de benzersizlik ve yabancı anahtar kısıtları vardır. |
| NFR-04 | Kullanılabilirlik | Türkçe arayüz, anlaşılır hata mesajları (ör. döngü yolu), "hazır" ve "kritik yol" etiketleri, devre dışı düğmelerde açıklayıcı ipucu. |
| NFR-05 | Sürdürülebilirlik | Katmanlı mimari, arayüzlere bağımlılık, tek sorumluluklu sınıflar, %100 TypeScript `strict` mod. |
| NFR-06 | Test edilebilirlik | Bileşim kökü sayesinde tüm uygulama MySQL'siz (bellek içi depolarla) ayağa kalkar; 81 otomatik test. |
| NFR-07 | Taşınabilirlik | MySQL Docker Compose ile tek komutla kurulur; `DB_DRIVER=memory` ile veritabanısız demo modu. |
| NFR-08 | Gerçek zamanlılık | Değişiklikler WebSocket üzerinden yalnızca ilgili projenin odasına < 1 sn içinde iletilir. |

### 1.7 Varsayımlar ve kısıtlar

- Bağımlılıklar *Finish-to-Start* türündedir: ön koşul bitmeden bağımlı görev başlayamaz.
- Süre birimi saattir; paralel sürelerde sınırsız iş gücü varsayılır (CPM'in klasik varsayımı).
- Ders kapsamında teknoloji yığını sabittir: React, Node.js, MySQL, Socket.IO.

---

## 2. Yazılım mimarisi seçimi

### 2.1 Seçilen mimari

Sistem üç mimari stilin birleşimidir:

1. **İstemci-Sunucu:** React tek sayfa uygulaması (SPA) ile Node.js API sunucusu birbirinden bağımsız dağıtılabilir.
2. **Katmanlı (N-Tier) mimari — sunucu tarafında:** Sunum (API) → Uygulama (Services) → Alan (Domain, Graph, Validation) → Altyapı (Repositories, Security, Realtime). Bağımlılıklar yalnızca **içe doğru** ve **soyutlamalara** yönelir.
3. **Olay güdümlü (event-driven) iletişim:** Servisler değişiklikleri bir olay yoluna yayınlar; gerçek zamanlı ağ geçidi ve etkinlik günlüğü bu olaylara abone olur.

```mermaid
flowchart TB
    subgraph Client["İstemci — React + Vite"]
        Pages["Sayfalar<br/>(AuthPage, ProjectsPage, ProjectPage, AdminPage)"]
        Comps["Sunum bileşenleri<br/>(TaskTable, DependencyGraphView, SchedulePanel…)"]
        Hooks["Hook'lar<br/>(useProjectData, useProjectRealtime)"]
        Http["HttpClient + endpoints (Adapter)"]
        Pages --> Comps
        Pages --> Hooks --> Http
    end

    subgraph Server["Sunucu — Node.js + Express + Socket.IO"]
        direction TB
        subgraph API["Sunum katmanı"]
            MW["Ara katmanlar<br/>authenticate · requirePermission · requireSystemRole · validate · errorHandler"]
            CTRL["Controller'lar"]
            GW["SocketGateway"]
        end
        subgraph APP["Uygulama katmanı"]
            SVC["AuthService · ProjectService · UserAdminService · TaskService<br/>DependencyService · ScheduleService «Facade» · ActivityService"]
            ACL["ProjectAccessPolicy<br/>Admin / Membership AccessStrategy «Strategy»"]
        end
        subgraph DOMAIN["Alan katmanı"]
            DOM["Varlıklar · RBAC yetki matrisi · AccessGrant<br/>TaskStateMachine «State» · DependencyGraph · CycleDetector · CPM<br/>Stratejiler «Strategy» · Doğrulama zinciri «CoR»<br/>InMemoryEventBus «Observer»"]
        end
        subgraph INFRA["Altyapı katmanı"]
            REPO["Repository arayüzleri + RepositoryFactory «Abstract Factory»"]
            MYSQL["MySql* depoları + Database «Singleton»"]
            MEM["InMemory* depoları"]
        end
        DI["container.ts — Composition Root (DI)"]
        MW --> CTRL --> SVC --> DOM
        MW -->|yetki| ACL --> DOM
        GW -->|oda yetkisi| ACL
        SVC --> REPO
        MYSQL -.->|uygular| REPO
        MEM -.->|uygular| REPO
        DOM -->|olay| GW
    end

    DB[("MySQL 8")]
    Http -->|REST / JSON| MW
    Hooks <-->|WebSocket - Socket.IO| GW
    MYSQL --> DB
```

### 2.2 Katmanların sorumlulukları

| Katman | Klasör | Sorumluluk | Bilmediği şeyler |
|---|---|---|---|
| **Sunum (API)** | `backend/src/api` | HTTP'yi çözümlemek, kimlik/yetki/doğrulama, hata→JSON dönüşümü | İş kuralları, SQL, rol adları (yalnızca yetki adı bilir) |
| **Uygulama** | `backend/src/services` | Kullanım senaryolarını yürütmek, alan nesnelerini koordine etmek, olay yayınlamak | HTTP, Express, MySQL, Socket.IO |
| **Alan** | `backend/src/domain`, `graph`, `validation` | İş kuralları, durum makinesi, graf algoritmaları, doğrulama kuralları | Veritabanı, ağ, çerçeveler (saf TypeScript) |
| **Altyapı** | `backend/src/repositories`, `infrastructure` | Kalıcılık (MySQL/bellek), bcrypt, JWT, Socket.IO | İş kuralları |
| **Bileşim kökü** | `backend/src/container.ts` | Somut sınıfları oluşturup birbirine enjekte etmek | — |

### 2.3 Neden bu mimari? (gerekçelendirme)

| Değerlendirilen seçenek | Karar | Gerekçe |
|---|---|---|
| **Katmanlı mimari** | ✅ Seçildi | Proje orta büyüklükte, tek ekip tarafından geliştirilen bir CRUD + algoritma uygulaması. Katmanlar; algoritmaların (alan) çerçeveden bağımsız test edilmesini, veri kaynağının değiştirilebilmesini (MySQL ↔ bellek) ve sorumlulukların net ayrılmasını sağlar. |
| Mikroservis mimarisi | ❌ Reddedildi | Ayrı dağıtım, servisler arası iletişim, dağıtık işlem ve izleme maliyeti bu ölçek için gereksiz (YAGNI, KISS). Tek bir "sıralama" alanı bölünmeye uygun değil: görev, bağımlılık ve analiz aynı tutarlılık sınırı içinde. |
| Klasik MVC (sunucu taraflı şablon) | ❌ Reddedildi | Gerçek zamanlı, etkileşimli graf ve plan ekranı için SPA (React) daha uygun. Ayrıca MVC'de iş mantığı sıklıkla controller'a yığılır; burada controller'lar bilinçli olarak incedir. |
| Hexagonal / Clean Architecture (tam) | ◐ İlkeleri alındı | Bağımlılık yönünün içe doğru olması ve altyapının arayüzlerle soyutlanması (port-adapter fikri) uygulandı; ancak her kullanım senaryosu için ayrı "use-case" sınıfı ve giriş/çıkış portları gibi ek seremoni KISS gereği eklenmedi. |
| Olay güdümlü mimari (tam, mesaj kuyruğu ile) | ◐ Süreç içi uygulandı | Gerçek zamanlı bildirim ve etkinlik günlüğü için gevşek bağlı olay yolu yeterli. Redis/RabbitMQ gibi bir kuyruk tek sunucu için gereksiz; `IEventBus` arayüzü sayesinde gerektiğinde değiştirilebilir. |

### 2.4 Gerçek zamanlı akış

1. İstemci bağlanırken JWT'yi Socket.IO el sıkışmasında gönderir; `SocketGateway` belirteci doğrular.
2. Proje sayfası açıldığında `project:join` olayı gönderilir; `ProjectAccessPolicy.authorize(..., PROJECT_VIEW)` ile yetki denetlenir (görüntüleyici dahil her proje rolü; sistem yöneticisi her proje) ve soket `project:{id}` odasına alınır.
3. Herhangi bir servis değişiklik yaptığında `IEventPublisher.publish(event)` çağırır.
4. `InMemoryEventBus` olayı tüm gözlemcilere iletir: `SocketGateway` olayı yalnızca ilgili odaya yayar, `ActivityService` olayı veritabanına yazar.
5. Diğer istemciler bildirim gösterir ve verileri (plan dahil) yeniden yükler. Analiz her zaman sunucuda yapıldığından istemciler arasında tutarsızlık oluşmaz.

### 2.5 Proje klasör yapısı

```
TaskForge/
├── backend/
│   ├── src/
│   │   ├── api/                 # Sunum katmanı: routes, middleware, schemas (Zod), controllers
│   │   ├── services/            # Uygulama katmanı: Auth, Project, UserAdmin, Task, Dependency, Schedule, Activity
│   │   │   └── access/          # Strategy: Admin/Membership erişim stratejileri
│   │   ├── domain/              # Varlıklar, enum'lar, hata hiyerarşisi, olaylar, task-state (State)
│   │   │   └── access/          # RBAC: Permission, ROLE_PERMISSIONS, AccessGrant
│   │   ├── graph/               # DependencyGraph, Builder, CycleDetector, CPM, paralel gruplar
│   │   │   └── scheduling/      # Strategy + Template Method + Factory
│   │   ├── validation/          # Chain of Responsibility: bağımlılık kuralları
│   │   ├── repositories/        # Arayüzler + mysql/ + memory/ (Abstract Factory, Singleton)
│   │   ├── infrastructure/      # security/ (bcrypt, JWT), realtime/ (SocketGateway)
│   │   ├── seed/                # Demo verisi
│   │   ├── config/env.ts        # Ortam değişkenlerinin doğrulanması
│   │   ├── container.ts         # Composition Root (DI)
│   │   ├── app.ts / server.ts   # Express uygulaması / HTTP + Socket.IO sunucusu
│   └── tests/                   # 81 test: graph, validation, domain (RBAC dahil), api (roller dahil)
├── frontend/src/
│   ├── api/                     # HttpClient (Adapter), endpoints, tipler
│   ├── context/                 # AuthContext (Provider)
│   ├── hooks/                   # useProjectData, useProjectRealtime, useToasts
│   ├── pages/                   # AuthPage (örnek rol hesapları), ProjectsPage, ProjectPage, AdminPage
│   └── components/              # Sunum bileşenleri (TaskTable, DependencyGraphView, …)
├── database/schema.sql          # MySQL şeması (+ migrations/002_roles.sql)
├── docs/                        # Rapor, sunum rehberi, PlantUML diyagramları
└── docker-compose.yml           # MySQL 8
```

---

## 3. Tasarım desenleri ve gerekçeleri

Desenler "kullanmış olmak için" değil, **bu probleme özgü bir değişim noktasını veya sorumluluğu** çözmek için seçilmiştir. Her desen için: problem → çözüm → projedeki yeri → neden bu desen (ve neden alternatifi değil).

### Özet tablo

| # | Desen | Tür | Projede çözdüğü problem | Dosya |
|---|---|---|---|---|
| 1 | **Strategy** | Davranışsal | "Hazır görevlerden hangisi önce?" sorusunun birden çok geçerli cevabı var | `graph/scheduling/*` |
| 2 | **Template Method** | Davranışsal | Tüm stratejiler aynı Kahn iskeletini paylaşır, yalnızca karşılaştırma farklı | `SchedulingStrategy.ts` |
| 3 | **Factory (registry)** | Yaratımsal | Strateji türünden somut sınıfa geçiş, istemciden gizlenmeli | `SchedulingStrategyFactory.ts` |
| 4 | **Chain of Responsibility** | Davranışsal | Bağımlılık eklerken sıralı, bağımsız iş kuralları | `validation/*` |
| 5 | **State** | Davranışsal | Görevin izinli eylemleri durumuna göre değişir | `domain/task-state/*` |
| 6 | **Observer** | Davranışsal | Değişikliklere birden çok bağımsız tepki (Socket.IO, günlük) | `domain/events.ts`, `SocketGateway`, `ActivityService` |
| 7 | **Facade** | Yapısal | Analiz 6 alt sistemi koordine eder | `services/ScheduleService.ts` |
| 8 | **Builder** | Yaratımsal | Kayıtlardan graf adım adım kurulur | `graph/DependencyGraphBuilder.ts` |
| 9 | **Repository** | Mimari / veri erişimi | İş mantığını SQL'den ayırmak | `repositories/*` |
| 10 | **Abstract Factory** | Yaratımsal | Uyumlu depo ailesi (MySQL veya bellek) | `repositories/interfaces.ts` |
| 11 | **Singleton** | Yaratımsal | Tek bir MySQL bağlantı havuzu | `repositories/mysql/Database.ts` |
| 12 | **Dependency Injection** | Mimari | Somut bağımlılıkların tek yerde bağlanması | `container.ts` |
| 13 | Provider / Context | İstemci | Oturum durumunun uygulama genelinde paylaşımı | `frontend/src/context/AuthContext.tsx` |
| 14 | Adapter | Yapısal (istemci) | `fetch` ayrıntılarını ve hata biçimini bileşenlerden gizlemek | `frontend/src/api/httpClient.ts` |
| 15 | Custom Hook + Container/Presentational | İstemci | Veri/yan etki yönetimini görünümden ayırmak | `hooks/*`, `pages/*`, `components/*` |
| 16 | **Strategy (erişim çözümleme)** | Davranışsal | Kullanıcının projeye erişimi sistem rolüne göre farklı algoritmayla belirlenir | `services/access/ProjectAccessStrategy.ts` |
| 17 | **RBAC yetki matrisi + Value Object** | Mimari / güvenlik | "Hangi rol ne yapabilir?" kuralının tek yerde, veri olarak tutulması | `domain/access/permissions.ts` |

> **Not — Strategy iki kez kullanılır:** sıralamada (3 strateji, 3.1) ve erişim çözümlemede (2 strateji, 3.14). İkisi de aynı değişim noktası türünü çözer: *aynı soruya bağlama göre farklı algoritma.*

### 3.1 Strategy — Akıllı iş sıralaması

**Problem.** Bağımlılıklara uyan (topolojik) sıra genellikle tek değildir. Örneğin *Tasarım* bittiğinde *Backend* ve *Frontend* aynı anda hazırdır; hangisinin önce yapılacağı **işletmenin önceliğine** bağlıdır: en önemli iş mi, en kısa iş mi, projeyi en çok geciktirebilecek iş mi? Bu kararın sabit kodlanması, yeni bir kural eklemek istendiğinde mevcut kodun değiştirilmesini gerektirir.

**Çözüm.** `ISchedulingStrategy` arayüzü ve üç somut strateji:

| Strateji | Kural | Ne zaman uygun? |
|---|---|---|
| `PriorityFirstStrategy` | Hazır görevlerden en yüksek öncelikli olan önce (eşitlikte kısa olan) | İş değeri odaklı ekipler |
| `ShortestDurationFirstStrategy` | En kısa süreli görev önce — **SPT** kuralı (ortalama tamamlanma süresini en aza indirir) | Hızlı kazanım, motivasyon |
| `CriticalPathFirstStrategy` | Proje sonuna kadar en uzun zinciri (rank) olan görev önce | Teslim tarihini korumak |

```mermaid
classDiagram
    direction LR
    class ISchedulingStrategy {
        <<interface>>
        +type: SchedulingStrategyType
        +label: string
        +description: string
        +createOrder(graph: DependencyGraph) number[]
    }
    class KahnSchedulingStrategy {
        <<abstract>>
        +createOrder(graph) number[]
        #prepare(graph) void
        #compare(a: GraphNode, b: GraphNode)* number
        -compareNodes(a, b) number
    }
    class PriorityFirstStrategy {
        #compare(a, b) number
    }
    class ShortestDurationFirstStrategy {
        #compare(a, b) number
    }
    class CriticalPathFirstStrategy {
        -rank: Map~number,number~
        #prepare(graph) void
        #compare(a, b) number
    }
    class SchedulingStrategyFactory {
        -creators: Map
        +withDefaults()$ SchedulingStrategyFactory
        +register(type, creator) this
        +create(type) ISchedulingStrategy
        +listAvailable() StrategyInfo[]
    }
    class ScheduleService {
        <<Facade>>
        +analyze(projectId, strategyType) ScheduleAnalysis
    }
    ISchedulingStrategy <|.. KahnSchedulingStrategy
    KahnSchedulingStrategy <|-- PriorityFirstStrategy
    KahnSchedulingStrategy <|-- ShortestDurationFirstStrategy
    KahnSchedulingStrategy <|-- CriticalPathFirstStrategy
    SchedulingStrategyFactory ..> ISchedulingStrategy : «create»
    ScheduleService --> SchedulingStrategyFactory
    ScheduleService ..> ISchedulingStrategy : kullanır
```

**Neden Strategy?** Algoritma aileleri çalışma zamanında (kullanıcı arayüzündeki seçimle) değiştirilir. `if/switch` ile yazılsaydı her yeni kural `ScheduleService`'i değiştirirdi (OCP ihlali) ve sınıf birden çok sebeple değişirdi (SRP ihlali).

### 3.2 Template Method — Kahn algoritmasının iskeleti

**Problem.** Üç stratejinin %90'ı aynıdır: giriş derecelerini hesapla, giriş derecesi 0 olanları kuyruğa koy, kuyruktan seç, ardılların derecesini azalt. Bu iskeletin her stratejide kopyalanması DRY'ı ihlal eder ve bir hatanın üç yerde düzeltilmesini gerektirir.

**Çözüm.** `KahnSchedulingStrategy.createOrder` sabit algoritma iskeletidir (şablon metot). Değişen adımlar:
- `compare(a, b)` — **soyut adım**: hazır görevler arasındaki tercih.
- `prepare(graph)` — **kanca (hook)**: varsayılan boştur; `CriticalPathFirstStrategy` burada rank'leri hesaplar.

Ortak iyileştirmeler tek yerde yapılır: tamamlanan/süren işlerin sıranın başına alınması (`STATUS_RANK`), belirlenimci sonuç için kimliğe göre son eşitlik bozucu, döngü güvenlik kontrolü.

**Strategy ile ilişkisi:** Strategy *ne* değişeceğini (algoritmanın tamamı, arayüz üzerinden) tanımlar; Template Method stratejiler *arasındaki ortaklığı* kalıtım ile paylaştırır. Arayüz (`ISchedulingStrategy`) korunduğu için Kahn tabanlı olmayan bir strateji (ör. genetik algoritma) de doğrudan arayüzü uygulayabilir.

### 3.3 Factory (kayıt tabanlı) — Strateji üretimi

**Problem.** API'den `"CRITICAL_PATH"` gibi bir metin gelir; bunun somut bir sınıfa çevrilmesi gerekir. `ScheduleService` somut sınıfları tanırsa onlara sıkı bağlanır.

**Çözüm.** `SchedulingStrategyFactory`, tür → üretici fonksiyon kaydı tutar. `withDefaults()` üç stratejiyi kaydeder; `register()` ile yeni strateji eklenir (fabrikanın kendisi bile değişmez). Bilinmeyen tür `ValidationError` üretir. Her `create()` çağrısı **yeni örnek** döndürür: `CriticalPathFirstStrategy` ön hesaplama durumu (rank) tuttuğundan eşzamanlı isteklerde örnek paylaşımı hatalı sonuç verirdi.

### 3.4 Chain of Responsibility — Bağımlılık doğrulama

**Problem.** Bir bağımlılık eklenmeden önce birbirinden bağımsız beş kural denetlenmelidir. Hepsi tek bir metotta `if` zinciri olarak yazılsaydı metot uzar, kurallar ayrı ayrı test edilemez ve yeni kural eklemek mevcut kodu değiştirmeyi gerektirirdi.

**Çözüm.** Her kural `DependencyRule` soyut sınıfından türeyen tek sorumluluklu bir halkadır. Halka kuralı geçerse adayı sonrakine iletir, ihlalde anlamlı bir alan hatası fırlatır.

| Sıra | Kural | İhlalde |
|---|---|---|
| 1 | `SelfDependencyRule` — görev kendine bağımlı olamaz | 400 `VALIDATION_ERROR` |
| 2 | `SameProjectRule` — iki görev de aynı projede olmalı | 400 `VALIDATION_ERROR` |
| 3 | `DuplicateDependencyRule` — aynı bağımlılık tekrar eklenemez | 409 `CONFLICT` |
| 4 | `StatusConsistencyRule` — başlamış görev, bitmemiş göreve bağlanamaz | 409 `CONFLICT` |
| 5 | `CycleRule` — döngü oluşturacak kenar eklenemez; döngü yolu döndürülür | 409 `CYCLE_DETECTED` |

```mermaid
classDiagram
    direction LR
    class DependencyRule {
        <<abstract>>
        -next: DependencyRule
        +setNext(rule) DependencyRule
        +validate(candidate) void
        #check(candidate)* void
    }
    class DependencyValidationChain {
        -head: DependencyRule
        +defaultRules()$ DependencyRule[]
        +validate(candidate) void
    }
    DependencyRule <|-- SelfDependencyRule
    DependencyRule <|-- SameProjectRule
    DependencyRule <|-- DuplicateDependencyRule
    DependencyRule <|-- StatusConsistencyRule
    DependencyRule <|-- CycleRule
    DependencyRule "1" o-- "0..1" DependencyRule : next
    DependencyValidationChain "1" o-- "1..*" DependencyRule
    DependencyService --> DependencyValidationChain
```

**Sıralama bilinçlidir:** ucuz kontroller önce, graf taraması gerektiren döngü kontrolü en sonda. **Neden CoR, neden basit bir `rules.forEach` değil?** Zincir, halkaların sırasını ve kısa devreyi (ilk ihlalde durma) nesnelerin kendisine yükler; `DependencyValidationChain` yapıcısı özel kural listesi alabildiği için testlerde veya farklı proje türlerinde farklı zincirler kurulabilir.

### 3.5 State — Görev yaşam döngüsü

**Problem.** Bir görevin üzerinde yapılabilecek eylemler durumuna bağlıdır ve bazı geçişlerin ek koşulları vardır (ön koşullar tamam mı? ardıllar başladı mı?). Bu mantık servis içinde `if (status === ...)` dallarıyla yazılırsa durum sayısı arttıkça kod karmaşıklaşır.

**Çözüm.** `TaskState` arayüzü; `BaseTaskState` (tüm eylemleri varsayılan olarak reddeder) ve yalnızca izinli eylemleri ezen `TodoState`, `InProgressState`, `DoneState`. `TaskStateMachine` bağlam (context) sınıfıdır: mevcut durumun nesnesini bulur ve eylemi ona yönlendirir. Durum nesneleri durumsuz olduğundan tek örnekleri paylaşılır.

```mermaid
stateDiagram-v2
    [*] --> TODO
    TODO --> IN_PROGRESS : start [tüm ön koşullar DONE]
    IN_PROGRESS --> DONE : complete
    IN_PROGRESS --> TODO : pause
    DONE --> IN_PROGRESS : reopen [hiçbir ardıl başlamamış]
```

**Korunan değişmez (invariant):** *IN_PROGRESS veya DONE olan her görevin tüm ön koşulları DONE'dır.* Bu değişmez üç yerden birlikte korunur: `TodoState.start`, `DoneState.reopen` ve `StatusConsistencyRule`.

### 3.6 Observer — Gerçek zamanlı güncelleme ve etkinlik günlüğü

**Problem.** Bir görev oluşturulduğunda (1) diğer üyelere anlık bildirim gönderilmeli, (2) etkinlik günlüğüne yazılmalı; ileride (3) e-posta bildirimi eklenebilir. Servisler bu tepkilerin hepsini doğrudan çağırırsa Socket.IO'ya, günlüğe ve gelecekteki her kanala bağımlı hâle gelir.

**Çözüm.** Servisler yalnızca dar `IEventPublisher` arayüzüne (ISP) bağımlıdır ve `DomainEvent` yayınlar. `InMemoryEventBus` (Subject) olayı abonelere iletir. Abone (Observer) sınıfları: `SocketGateway` ve `ActivityService`.

```mermaid
classDiagram
    direction LR
    class IEventPublisher {
        <<interface>>
        +publish(event) void
    }
    class IEventBus {
        <<interface>>
        +subscribe(subscriber) Unsubscribe
    }
    class EventSubscriber {
        <<interface>>
        +handle(event) void
    }
    class InMemoryEventBus {
        -subscribers: Set~EventSubscriber~
        +subscribe(s)
        +publish(event)
    }
    IEventPublisher <|-- IEventBus
    IEventBus <|.. InMemoryEventBus
    InMemoryEventBus "1" o-- "0..*" EventSubscriber
    EventSubscriber <|.. SocketGateway
    EventSubscriber <|.. ActivityService
    TaskService --> IEventPublisher
    DependencyService --> IEventPublisher
    ProjectService --> IEventPublisher
```

**Hata yalıtımı:** Bir gözlemcinin hatası (ör. günlük yazılamadı) diğer gözlemcileri ve kullanıcının isteğini etkilemez; olay yolu hatayı yakalayıp raporlar (testle doğrulanmıştır).

### 3.7 Facade — Analiz servisi

**Problem.** "Projenin akıllı planını çıkar" isteği altı alt sistemin koordinasyonunu gerektirir: depolar, graf kurucu, döngü dedektörü, strateji fabrikası, paralel grup analizcisi, CPM analizcisi (iki kez: planlanan ve kalan süre).

**Çözüm.** `ScheduleService.analyze(projectId, strategy)` tek ve basit bir giriş noktası sunar; controller bu karmaşıklığı görmez. Döngü varsa sıralama tanımsız olduğu için yalnızca döngü raporlanır; yoksa tüm analizler tek bir `ScheduleAnalysis` nesnesinde birleştirilir.

### 3.8 Builder — Bağımlılık grafının kurulması

**Problem.** Veritabanı kayıtlarından (görevler + bağımlılıklar) graf kurmanın kuralları vardır: önce düğümler eklenmeli, kenar yönü *ön koşul → bağımlı* olmalı, verilen görev kümesi dışına işaret eden kenarlar atlanmalı. Bu kurallar iki servis (Dependency ve Schedule) tarafından kullanılır.

**Çözüm.** `DependencyGraphBuilder` akıcı (fluent) arayüz sunar: `new DependencyGraphBuilder().withTasks(t).withDependencies(d).build()`, kısayol `DependencyGraphBuilder.from(t, d)`. Kurulum mantığı tek yerdedir (DRY), `DependencyGraph` ise yalnızca yapıdan sorumludur (SRP).

### 3.9 Repository — Veri erişiminin soyutlanması

**Problem.** İş kuralları SQL ile karışırsa hem test edilemez hem de veri kaynağı değiştirilemez.

**Çözüm.** Kaynak başına arayüz (`IUserRepository`, `IProjectRepository`, `IProjectMemberRepository`, `ITaskRepository`, `IDependencyRepository`, `IActivityLogRepository`). Her arayüzün iki uygulaması vardır: `MySql*` (parametreli SQL, satır→varlık eşleyicileri) ve `InMemory*` (testler ve demo modu; ON DELETE CASCADE davranışı da taklit edilir). Arayüzler küçük tutulmuştur (ISP): örneğin `ScheduleService` yalnızca görev ve bağımlılık depolarını görür.

### 3.10 Abstract Factory — Depo ailesi

**Problem.** Depolar birbirleriyle uyumlu olmalıdır: görevler MySQL'de, bağımlılıklar bellekte olamaz. Hangi ailenin kullanılacağı yapılandırmaya bağlıdır.

**Çözüm.** `RepositoryFactory` arayüzü altı depoyu üreten metotlar tanımlar; `MySqlRepositoryFactory` ve `InMemoryRepositoryFactory` somut fabrikalardır. `container.ts` yalnızca `DB_DRIVER` değerine göre fabrikayı seçer; geri kalan kod hangi ailenin kullanıldığını bilmez.

```mermaid
classDiagram
    direction LR
    class RepositoryFactory {
        <<interface>>
        +createUserRepository() IUserRepository
        +createProjectRepository() IProjectRepository
        +createProjectMemberRepository() IProjectMemberRepository
        +createTaskRepository() ITaskRepository
        +createDependencyRepository() IDependencyRepository
        +createActivityLogRepository() IActivityLogRepository
        +close() void
    }
    class Database {
        <<Singleton>>
        -instance: Database$
        -pool: Pool
        -Database(config)
        +getInstance(config)$ Database
        +query(sql, params) T[]
        +execute(sql, params) ResultSetHeader
    }
    class ITaskRepository {
        <<interface>>
    }
    RepositoryFactory <|.. MySqlRepositoryFactory
    RepositoryFactory <|.. InMemoryRepositoryFactory
    MySqlRepositoryFactory --> "1" Database
    MySqlRepositoryFactory ..> MySqlTaskRepository : «create»
    InMemoryRepositoryFactory ..> InMemoryTaskRepository : «create»
    InMemoryRepositoryFactory --> "1" InMemoryDataStore
    ITaskRepository <|.. MySqlTaskRepository
    ITaskRepository <|.. InMemoryTaskRepository
```

### 3.11 Singleton — MySQL bağlantı havuzu

**Problem.** Her depo kendi bağlantı havuzunu açarsa bağlantı sayısı kontrolsüz artar.

**Çözüm.** `Database` sınıfının yapıcısı `private`'tır; tek örnek `Database.getInstance(config)` ile alınır. Singleton'ın bilinen dezavantajları (küresel durum, test zorluğu) şu şekilde sınırlandırılmıştır: depolar `Database`'i doğrudan `getInstance` ile çağırmaz, **yapıcı enjeksiyonu** ile alır; testler hiç `Database` kullanmaz (bellek içi fabrika). Böylece Singleton yalnızca "tek havuz" garantisini verir, bağımlılık gizlemez.

### 3.12 Dependency Injection — Bileşim kökü

`container.ts` uygulamadaki **tek** `new` yoğunluğu olan yerdir: depoları, olay yolunu, güvenlik servislerini, durum makinesini, doğrulama zincirini, strateji fabrikasını ve analizcileri oluşturup yapıcılar üzerinden enjekte eder. Sonuç:
- Servisler yalnızca arayüzlere bağımlıdır (DIP).
- Testler aynı `createContainer` fonksiyonunu bellek içi fabrikayla çağırarak **tüm uygulamayı** MySQL olmadan kurar.
- `TaskService` ve `DependencyService` aynı `KeyedLock` örneğini paylaşır (eşzamanlılık güvencesi).

### 3.13 İstemci tarafı desenler

| Desen | Uygulama | Fayda |
|---|---|---|
| **Provider (Context)** | `AuthProvider` / `useAuth` | Oturum durumu prop zinciri olmadan tüm bileşenlere ulaşır. |
| **Adapter** | `HttpClient` | `fetch`, JWT başlığı, 401 yönetimi ve sunucu hata biçimi → `ApiError` dönüşümü tek yerde. Bileşenler URL veya HTTP ayrıntısı bilmez (`endpoints.ts`). |
| **Custom Hook** | `useProjectData`, `useProjectRealtime`, `useToasts` | Yan etkiler (veri çekme, soket yaşam döngüsü) görünümden ayrılır; yarış durumuna karşı yalnızca en son isteğin sonucu uygulanır. |
| **Container / Presentational** | `ProjectPage` (container) → `TaskTable`, `SchedulePanel`, `DependencyGraphView`, `DependencyPanel`, `TeamPanel` (sunum) | Sunum bileşenleri yalnızca prop alır, test ve yeniden kullanım kolaylaşır. |
| **Yetki güdümlü arayüz** | `can(access, 'TASK_DELETE')` (`labels.ts`) | Bileşenler rol adı değil yetki sorar; sunucudaki RBAC ile aynı dil. Görüntüleyici için form ve düğmeler hiç çizilmez, salt okunur uyarısı gösterilir. |

### 3.14 Strategy + RBAC — Rol tabanlı yetkilendirme

**Problem.** Dört rol vardır ve iki farklı eksende çalışırlar: *sistem rolü* (ADMIN / USER — kullanıcıya bağlı) ve *proje rolü* (MANAGER / MEMBER / VIEWER — kullanıcı-proje ikilisine bağlı). Naif çözüm her rotada `if (role === 'OWNER' || user.isAdmin ...)` yazmaktır: kural 20+ yere dağılır, yeni rol eklemek her rotayı değiştirmeyi gerektirir (OCP ihlali), kurallar zamanla birbirinden ayrışır (DRY ihlali).

**Çözüm — üç parça:**

1. **Yetki matrisi (RBAC, veri güdümlü).** `Permission` enum'u 9 ince taneli yetki tanımlar (`TASK_CREATE`, `MEMBER_MANAGE` ...). `ROLE_PERMISSIONS: Record<ProjectRole, Set<Permission>>` rol → yetki eşlemesini **tek tabloda** tutar. Roller hiyerarşiktir: `VIEWER ⊂ MEMBER ⊂ MANAGER`.
2. **Strategy — erişim çözümleme.** `ProjectAccessStrategy.resolve(projectId, userId): AccessGrant | null` arayüzünün iki uygulaması vardır: `MembershipAccessStrategy` (üyelik rolü kadar yetki; üye değilse `null`) ve `AdminAccessStrategy` (üye olmasa da tüm yetkiler). `ProjectAccessPolicy`, kullanıcının **güncel** sistem rolünü depodan okuyup `Record<SystemRole, Strategy>` kaydından ilgili stratejiyi seçer. Kayıt bileşim kökünde (`container.ts`) kurulur.
3. **Value Object — `AccessGrant`.** Değişmez erişim nesnesi: `can(p)`, `require(p)` (yoksa rolü ve işlemi söyleyen 403) ve istemciye giden `toJSON()` (`{ role, viaAdmin, permissions }`).

```ts
// routes.ts — rotalar rol bilmez, yalnızca gereken yetkiyi bildirir
const can = (p: Permission) => requirePermission(c.access, p);
project.delete('/tasks/:taskId', can(Permission.TASK_DELETE), h(tasks.remove));
project.post('/dependencies', can(Permission.DEPENDENCY_MANAGE), validate(schema), h(deps.create));
api.get('/admin/users', requireAuth, requireSystemRole(c.access, SystemRole.ADMIN), h(admin.listUsers));
```

**Neden bu tasarım?**
- **OCP:** Yeni bir rol (ör. "Denetçi") eklemek = matrise bir satır; yeni bir sistem rolü = yeni bir strateji sınıfı. Rotalar, servisler ve arayüz değişmez.
- **SRP / High Cohesion:** "Kim ne yapabilir?" bilgisi `domain/access` içinde; iş kuralları (son yönetici korunur) servislerde; HTTP ayrıntısı ara katmanda.
- **DRY:** HTTP ara katmanı, Socket.IO oda katılımı ve istemci aynı yetki adlarını kullanır.
- **Güvenlik:** Sistem rolü JWT'ye gömülmez, her istekte depodan okunur; yetkisi alınan yönetici belirtecin süresini beklemeden yetkisini kaybeder. Kayıt şeması `systemRole` alanını kabul etmez (Zod fazla alanları atar) — kayıt yoluyla yönetici olunamaz.
- **Neden Chain of Responsibility değil?** Erişim kararı sıralı kurallar değil, *bağlama göre tek bir algoritma seçimi*dir; Strategy bu niyeti daha açık ifade eder.

| Kural | Nerede | Hata |
|---|---|---|
| Rolün yetkisi yoksa | `AccessGrant.require` | 403 — "Görüntüleyici rolü görev ekleme yetkisine sahip değil." |
| Projenin tek yöneticisi düşürülemez / çıkarılamaz | `ProjectService.assertNotLastManager` | 400 |
| Yönetici kendi yetkisini kaldıramaz; son yönetici korunur | `UserAdminService.changeSystemRole` | 400 |
| Yönetim uç noktaları yalnızca ADMIN | `requireSystemRole` | 403 |

---

## 4. Algoritmalar

### 4.1 Graf modeli

Görevler düğüm, bağımlılıklar yönlü kenardır. Kenar yönü **ön koşul → bağımlı** ("önce bu, sonra şu"). Geçerli bir proje bir **DAG** (yönlü döngüsüz graf) olmalıdır. `DependencyGraph` hem ardıl hem öncül komşuluk listesi tutar; böylece ileri ve geri geçişler O(V+E)'dir.

### 4.2 Döngü tespiti

İki farklı ihtiyaç için iki algoritma kullanılır:

| İhtiyaç | Algoritma | Karmaşıklık | Yer |
|---|---|---|---|
| *Yeni kenar (u → v) döngü oluşturur mu?* | `v`'den `u`'ya yol var mı? → **BFS** (`findPath`). Yol bulunursa döngü = `u → v → … → u` | O(V+E) | `CycleRule` |
| *Mevcut grafta döngü var mı, varsa hangisi?* | **Üç renkli DFS** (beyaz/gri/siyah). Gri düğüme giden kenar = geri kenar = döngü. Ebeveyn zinciri ile döngü yolu çıkarılır. | O(V+E) | `CycleDetector` |

DFS **özyinelemesiz** (açık yığın + iteratör) yazılmıştır; 20 000 düğümlü zincirde çağrı yığını taşması olmadığı testle doğrulanmıştır. BFS en kısa yolu bulduğu için kullanıcıya gösterilen döngü mümkün olan en kısa döngüdür.

### 4.3 Yürütme sırası — öncelikli Kahn algoritması

```
giriş_derecesi(v) = öncül sayısı
hazır ← öncelik kuyruğu (karşılaştırıcı = durum sırası, strateji.compare, kimlik)
tüm giriş_derecesi = 0 olan düğümleri hazır'a ekle
while hazır boş değil:
    v ← hazır.pop()               # strateji burada devreye girer
    sıra.ekle(v)
    for her ardıl w of v:
        giriş_derecesi(w) -= 1
        if giriş_derecesi(w) = 0: hazır.push(w)
if |sıra| ≠ |V|: graf döngü içeriyor
```

Öncelik kuyruğu ikili yığın (binary heap) ile yazılmıştır (`PriorityQueue`); toplam karmaşıklık **O((V+E) log V)**. `CriticalPathFirstStrategy` için `prepare` adımında her görevin *rank*'i (kendisinden proje sonuna en uzun yol) ters topolojik sırada O(V+E) ile hesaplanır.

### 4.4 Paralel yürütme aşamaları

`aşama(v) = 0` (öncülü yoksa), aksi hâlde `max(aşama(öncül)) + 1`. Aynı aşamadaki iki görev arasında yol bulunamaz (yol olsaydı aşamaları farklı olurdu), dolayısıyla **aynı anda yürütülebilirler**. Aşamanın süresi, en uzun görevinin süresidir. Ek olarak *şu an başlatılabilir* görevler (TODO ve tüm öncülleri DONE) ayrıca listelenir.

### 4.5 Kritik Yol Yöntemi (CPM)

- **İleri geçiş:** `ES(v) = max(EF(öncüller))`, `EF(v) = ES(v) + süre(v)`
- **Proje süresi:** `max(EF)`
- **Geri geçiş:** `LF(v) = min(LS(ardıllar))` (ardılı yoksa proje süresi), `LS(v) = LF(v) − süre(v)`
- **Bolluk:** `LS − ES`; bolluğu 0 olan görevler kritiktir.
- **Kalan süre:** Aynı analiz, tamamlanan görevlerin süresi 0 alınarak tekrar çalıştırılır (süre seçici fonksiyon parametresi — OCP).

### 4.6 Örnek: demo projesi

| Görev | Süre | Ön koşullar |
|---|---|---|
| Gereksinim analizi | 8 | — |
| Veritabanı tasarımı | 12 | Gereksinim analizi |
| UI/UX tasarımı | 16 | Gereksinim analizi |
| Backend API geliştirme | 40 | Veritabanı tasarımı |
| Frontend geliştirme | 32 | UI/UX tasarımı |
| Ödeme entegrasyonu | 16 | Backend API |
| Kullanıcı dokümantasyonu | 6 | Frontend |
| Sunucu altyapısı kurulumu | 8 | — |
| Entegrasyon testleri | 12 | Backend API, Frontend, Ödeme |
| Canlıya alma | 4 | Entegrasyon testleri, Sunucu altyapısı, Dokümantasyon |

- **Sıralı süre** (tek kişi, art arda): 154 saat
- **Paralel aşamalar:** ① Gereksinim, Sunucu altyapısı → ② Veritabanı, UI/UX → ③ Backend API, Frontend → ④ Ödeme, Dokümantasyon → ⑤ Entegrasyon testleri → ⑥ Canlıya alma
- **Kritik yol:** Gereksinim → Veritabanı → Backend API → Ödeme → Entegrasyon testleri → Canlıya alma = **92 saat** (paralellik ile %40 kısalma)
- *Canlıya alma* görevini *Backend API*'nin ön koşulu yapmaya çalışmak: `Canlıya alma → Backend API geliştirme → Entegrasyon testleri → Canlıya alma` döngüsü gerekçesiyle **reddedilir**.

---

## 5. UML Sınıf (Class) Diyagramı

Tam diyagram: [`docs/diagrams/class-diagram.puml`](diagrams/class-diagram.puml) (paketler: Domain, Graph, Validation, Repositories, Services). Aşağıda okunabilirlik için alan modeli ve servis katmanı ayrı verilmiştir; desen bazlı alt diyagramlar Bölüm 3'tedir.

### 5.1 Alan modeli (varlıklar, ilişkiler ve çokluklar)

```mermaid
classDiagram
    class User {
        +id: number
        +name: string
        +email: string
        +passwordHash: string
        +systemRole: SystemRole
        +createdAt: Date
    }
    class Project {
        +id: number
        +name: string
        +description: string?
        +ownerId: number
        +createdAt: Date
        +updatedAt: Date
    }
    class ProjectMember {
        +projectId: number
        +userId: number
        +role: ProjectRole
        +joinedAt: Date
    }
    class Task {
        +id: number
        +projectId: number
        +title: string
        +description: string?
        +priority: TaskPriority
        +durationHours: number
        +status: TaskStatus
        +completedAt: Date?
    }
    class Dependency {
        +id: number
        +projectId: number
        +taskId: number
        +dependsOnTaskId: number
    }
    class ActivityLog {
        +id: number
        +projectId: number
        +userId: number?
        +type: string
        +message: string
    }
    class TaskStatus {
        <<enumeration>>
        TODO
        IN_PROGRESS
        DONE
    }
    class TaskPriority {
        <<enumeration>>
        LOW
        MEDIUM
        HIGH
        CRITICAL
    }
    class ProjectRole {
        <<enumeration>>
        MANAGER
        MEMBER
        VIEWER
    }
    class SystemRole {
        <<enumeration>>
        ADMIN
        USER
    }

    User "1" -- "0..*" ProjectMember : üyelik
    Project "1" *-- "1..*" ProjectMember : üyeler
    User "1" -- "0..*" Project : oluşturur
    User --> SystemRole
    Project "1" *-- "0..*" Task : görevler
    Project "1" *-- "0..*" ActivityLog : günlük
    Task "1" -- "0..*" Dependency : bağımlı görev
    Task "1" -- "0..*" Dependency : ön koşul
    Task --> TaskStatus
    Task --> TaskPriority
    ProjectMember --> ProjectRole
```

### 5.2 Servis katmanı ve bağımlılıkları

```mermaid
classDiagram
    direction LR
    class TaskService {
        +list(projectId) Task[]
        +create(actor, projectId, input) Task
        +update(actor, projectId, taskId, input) Task
        +delete(actor, projectId, taskId) void
        +changeStatus(actor, projectId, taskId, action) Task
    }
    class DependencyService {
        +list(projectId) Dependency[]
        +add(actor, projectId, input) Dependency
        +remove(actor, projectId, dependencyId) void
    }
    class ScheduleService {
        <<Facade>>
        +listStrategies() StrategyInfo[]
        +analyze(projectId, strategy) ScheduleAnalysis
    }
    class ProjectAccessPolicy {
        +resolve(projectId, userId) AccessGrant
        +authorize(projectId, userId, permission) AccessGrant
        +assertSystemRole(userId, role) User
    }
    class ProjectAccessStrategy {
        <<interface>>
        +resolve(projectId, userId) AccessGrant?
    }
    class AdminAccessStrategy
    class MembershipAccessStrategy
    class AccessGrant {
        <<value object>>
        +role: ProjectRole?
        +viaAdmin: boolean
        +can(permission) boolean
        +require(permission) void
    }
    class KeyedLock {
        +runExclusive(key, work) T
    }
    class TaskStateMachine {
        +apply(action, ctx) TaskStatus
    }
    class DependencyValidationChain {
        +validate(candidate) void
    }
    class ITaskRepository {
        <<interface>>
    }
    class IDependencyRepository {
        <<interface>>
    }
    class IEventPublisher {
        <<interface>>
    }

    TaskService --> ITaskRepository
    TaskService --> IDependencyRepository
    TaskService --> TaskStateMachine
    TaskService --> IEventPublisher
    TaskService --> KeyedLock
    DependencyService --> ITaskRepository
    DependencyService --> IDependencyRepository
    DependencyService --> DependencyValidationChain
    DependencyService --> IEventPublisher
    DependencyService --> KeyedLock
    DependencyService ..> DependencyGraphBuilder
    ScheduleService --> ITaskRepository
    ScheduleService --> IDependencyRepository
    ScheduleService --> SchedulingStrategyFactory
    ScheduleService --> CycleDetector
    ScheduleService --> ParallelGroupAnalyzer
    ScheduleService --> CriticalPathAnalyzer
    ScheduleService ..> DependencyGraphBuilder
    ProjectAccessPolicy o-- ProjectAccessStrategy : sistem rolüne göre
    ProjectAccessStrategy <|.. AdminAccessStrategy
    ProjectAccessStrategy <|.. MembershipAccessStrategy
    ProjectAccessPolicy ..> AccessGrant : üretir
```

### 5.3 Gösterim açıklaması

| Gösterim | Anlam | Örnek |
|---|---|---|
| `*--` (dolu elmas) | **Kompozisyon:** parça bütünsüz var olamaz | Proje silinince görevleri, üyelikleri ve günlüğü silinir (ON DELETE CASCADE) |
| `o--` (boş elmas) | **Kümelenme:** parça bağımsız var olabilir | Olay yolu ↔ gözlemciler; doğrulama zinciri ↔ kurallar |
| `<|--` | **Kalıtım** | `KahnSchedulingStrategy <|-- PriorityFirstStrategy` |
| `<|..` | **Arayüz gerçekleştirme** | `ITaskRepository <|.. MySqlTaskRepository` |
| `-->` | **Yönlü ilişki (alan olarak tutma)** | `TaskService --> ITaskRepository` (yapıcı enjeksiyonu) |
| `..>` | **Bağımlılık (geçici kullanım / oluşturma)** | `DependencyService ..> DependencyGraphBuilder` |
| `"1" -- "0..*"` | **Çokluk** | Bir proje 0 veya daha çok görev içerir; bir projenin en az 1 üyesi (yönetici) vardır: `1..*` |

**Çokluk kararları:** `Project "1" *-- "1..*" ProjectMember` — proje oluşturulurken oluşturan kişi otomatik olarak *proje yöneticisi* eklendiği ve son yönetici çıkarılamadığı/düşürülemediği için her projede en az bir yönetici vardır. `Task "1" -- "0..*" Dependency` iki ayrı ilişkidir: görev hem *bağımlı* (task_id) hem *ön koşul* (depends_on_task_id) rolünde olabilir; bu, görevler arasında *çoka-çok, yönlü, kendine dönük* bir ilişkinin ara sınıfla modellenmesidir.

---

## 6. UML Kullanım Senaryosu (Use Case) Diyagramı

Kaynak: [`docs/diagrams/use-case-diagram.puml`](diagrams/use-case-diagram.puml)

```mermaid
flowchart LR
    Guest(["👤 Ziyaretçi"])
    User(["👤 Kayıtlı Kullanıcı"])
    Viewer(["👤 Görüntüleyici<br/>VIEWER"])
    Member(["👤 Proje Çalışanı<br/>MEMBER"])
    Manager(["👤 Proje Yöneticisi<br/>MANAGER"])
    Admin(["👤 Sistem Yöneticisi<br/>ADMIN"])
    Admin -.->|genelleştirme| Manager
    Manager -.->|genelleştirme| Member
    Member -.->|genelleştirme| Viewer
    Viewer -.->|genelleştirme| User

    subgraph SYS["TaskForge — Sistem sınırı"]
        UC01(["UC01 Kayıt ol"])
        UC02(["UC02 Giriş yap"])
        UC03(["UC03 Projeleri listele"])
        UC04(["UC04 Proje oluştur"])
        UC11(["UC11 Akıllı iş sıralamasını görüntüle"])
        STR(["Sıralama stratejisi seç"])
        UC12(["UC12 Paralel görevleri görüntüle"])
        UC13(["UC13 Kritik yolu görüntüle"])
        UC14(["UC14 Bağımlılık grafını görüntüle"])
        UC15(["UC15 Etkinlik akışını görüntüle"])
        UC16(["UC16 Gerçek zamanlı güncelleme al"])
        UC07(["UC07 Görev oluştur / düzenle"])
        UC08(["UC08 Görev durumunu değiştir"])
        UC09(["UC09 Bağımlılık tanımla"])
        UC10(["UC10 Bağımlılık kaldır"])
        UC05(["UC05 Projeyi düzenle / sil"])
        UC06(["UC06 Ekibi ve rolleri yönet"])
        UC17(["UC17 Görev sil"])
        UC18(["UC18 Tüm projeleri yönet"])
        UC19(["UC19 Sistem rollerini yönet"])
        AUTH(["Yetkiyi denetle (RBAC)"])
        LAST(["Son yönetici korumasını uygula"])
        PRE(["Ön koşulları denetle"])
        VAL(["Bağımlılık kurallarını doğrula"])
        CYC(["Döngüsel bağımlılığı tespit et"])
        PUB(["Değişikliği yayınla"])
    end

    Guest --- UC01 & UC02
    User --- UC03 & UC04
    Viewer --- UC11 & UC12 & UC13 & UC14 & UC15 & UC16
    Member --- UC07 & UC08 & UC09 & UC10
    Manager --- UC05 & UC06 & UC17
    Admin --- UC18 & UC19

    UC05 & UC06 & UC07 & UC08 & UC09 & UC10 & UC17 -.->|«include»| AUTH
    UC06 & UC19 -.->|«include»| LAST
    UC08 -.->|«include»| PRE
    UC09 -.->|«include»| VAL
    VAL -.->|«include»| CYC
    UC11 & UC12 & UC13 -.->|«include»| CYC
    STR -.->|«extend»| UC11
    UC06 & UC07 & UC08 & UC09 & UC10 & UC17 -.->|«include»| PUB
    PUB -.->|tetikler| UC16
```

### 6.1 İlişkilerin açıklaması

- **Aktör genelleştirmesi (rol hiyerarşisi):** *Sistem Yöneticisi* bir *Proje Yöneticisi*dir (her projede), *Proje Yöneticisi* bir *Proje Çalışanı*dır, *Proje Çalışanı* bir *Görüntüleyici*dir, *Görüntüleyici* bir *Kayıtlı Kullanıcı*dır; alt aktör üst aktörün tüm senaryolarını devralır. Bu hiyerarşi koddaki yetki matrisinin (`VIEWER ⊂ MEMBER ⊂ MANAGER`) birebir karşılığıdır.
- **«include» Yetkiyi denetle:** Her değiştirici senaryo önce aktörün rolünde ilgili yetkinin bulunduğunu denetler (RBAC); yetki yoksa 403 döner. Ekip ve sistem rolü değişiklikleri ayrıca *son yönetici korumasını* içerir.
- **«include» (zorunlu alt davranış):** Bağımlılık tanımlamak her zaman kural doğrulamayı, doğrulama da her zaman döngü tespitini içerir. Görev başlatmak her zaman ön koşul denetimini içerir. Her değişiklik her zaman yayınlanır.
- **«extend» (isteğe bağlı genişleme):** Strateji seçimi, sıralamayı görüntüleme senaryosunu isteğe bağlı olarak genişletir (seçilmezse varsayılan strateji kullanılır).

### 6.2 Önemli senaryoların ayrıntılı tanımları

**UC09 — Bağımlılık tanımla**

| Alan | Açıklama |
|---|---|
| Birincil aktör | Proje Çalışanı (ve kalıtımla Proje Yöneticisi, Sistem Yöneticisi) |
| Ön koşul | Kullanıcı giriş yapmış ve projede `DEPENDENCY_MANAGE` yetkisine sahip; projede en az iki görev var. |
| Ana akış | 1. Çalışan "Bu görev" ve "Ön koşul" görevlerini seçer. 2. Sistem kimliği, rol yetkisini (RBAC) ve istek gövdesini doğrular. 3. Sistem doğrulama zincirini çalıştırır (kendine bağımlılık, aynı proje, tekrar, durum tutarlılığı, döngü). 4. Sistem bağımlılığı kaydeder. 5. Sistem olayı yayınlar; diğer üyelerin ekranı ve plan güncellenir; etkinlik akışına kayıt düşülür. |
| Alternatif akış 3a | Döngü oluşacaksa: sistem 409 `CYCLE_DETECTED` döner, arayüz döngü yolunu (ör. *C → A → B → C*) gösterir; kayıt yapılmaz. |
| Alternatif akış 2a | Kullanıcı görüntüleyiciyse: 403 "Görüntüleyici rolü bağımlılık ekleme/kaldırma yetkisine sahip değil." (Arayüzde form zaten gösterilmez.) |
| Alternatif akış 3b | Bağımlı görev zaten başlamış ve ön koşul bitmemişse: 409, açıklayıcı mesaj. |
| Son koşul | Graf DAG olmaya devam eder; tüm üyeler güncel planı görür. |

**UC08 — Görev durumunu değiştir**

| Alan | Açıklama |
|---|---|
| Birincil aktör | Proje Çalışanı |
| Ana akış | 1. Çalışan "Başlat / Tamamla / Duraklat / Yeniden aç" düğmesine basar. 2. Sistem görevin mevcut durum nesnesine eylemi iletir (State). 3. Geçerliyse yeni durum kaydedilir (DONE ise tamamlanma zamanı yazılır). 4. Olay yayınlanır, plan yeniden hesaplanır (yeni "hazır" görevler belirir). |
| Alternatif akış 2a | Ön koşulu tamamlanmamış görev başlatılamaz: 422, engelleyen görevlerin listesi. (Arayüzde düğme zaten devre dışıdır ve ipucu gösterir.) |
| Alternatif akış 2b | Ardılı başlamış görev yeniden açılamaz: 422. |

**UC11 — Akıllı iş sıralamasını görüntüle**

| Alan | Açıklama |
|---|---|
| Birincil aktör | Görüntüleyici (ve kalıtımla tüm proje rolleri) |
| Ana akış | 1. Kullanıcı "Akıllı plan" sekmesini açar ve isteğe bağlı olarak strateji seçer. 2. Sistem grafı kurar, döngü olup olmadığını denetler. 3. Seçili stratejiyle yürütme sırasını, paralel aşamaları, hazır görevleri, kritik yolu ve süreleri hesaplar. 4. Arayüz grafı (sütunlar = paralel aşamalar, kırmızı = kritik yol) ve listeleri gösterir. |
| Alternatif akış 2a | Grafta döngü varsa (ör. veritabanına dışarıdan eklenmiş): sıralama yerine döngü yolu gösterilir. |

**UC06 — Ekibi ve rolleri yönet**

| Alan | Açıklama |
|---|---|
| Birincil aktör | Proje Yöneticisi (ve kalıtımla Sistem Yöneticisi) |
| Ön koşul | Kullanıcı projede `MEMBER_MANAGE` yetkisine sahip. |
| Ana akış | 1. Yönetici "Ekip" sekmesinde e-posta ve rol (Proje yöneticisi / Proje çalışanı / Görüntüleyici) seçip üye ekler ya da mevcut üyenin rol seçicisini değiştirir. 2. Sistem yetkiyi ve rol adını doğrular. 3. Üyelik kaydedilir, `member.added` / `member.role_changed` olayı yayınlanır. 4. Etkilenen kullanıcının yetkileri **bir sonraki isteğinde** değişir (yeniden giriş gerekmez). |
| Alternatif akış 2a | Değiştirilen/çıkarılan kişi projenin tek yöneticisiyse: 400 "Projenin tek yöneticisi rolü değiştirilemez; önce başka bir üyeyi yönetici yapın." |
| Alternatif akış 2b | Kullanıcı yönetici değilse: 403; arayüzde rol seçiciler yerine salt rol etiketi gösterilir. |

**UC19 — Kullanıcıların sistem rolünü yönet**

| Alan | Açıklama |
|---|---|
| Birincil aktör | Sistem Yöneticisi |
| Ana akış | 1. Yönetici üst çubuktaki "Kullanıcı yönetimi" bağlantısıyla `/admin` sayfasını açar. 2. Sistem tüm kullanıcıları (parola özeti olmadan) listeler. 3. Yönetici bir kullanıcının sistem rolünü *Sistem yöneticisi* / *Standart kullanıcı* olarak değiştirir. |
| Alternatif akış 3a | Yönetici kendi rolünü düşüremez; sistemde son yönetici kalıyorsa düşürülemez: 400. |
| Alternatif akış 1a | Standart kullanıcı `/admin` adresine giderse ana sayfaya yönlendirilir; API doğrudan çağrılırsa 403. |

---

## 7. Davranışsal diyagramlar

### 7.1 Sıra diyagramı — Bağımlılık ekleme

Kaynak: [`docs/diagrams/sequence-add-dependency.puml`](diagrams/sequence-add-dependency.puml)

```mermaid
sequenceDiagram
    autonumber
    actor A as Proje Üyesi A
    participant UI as React (A)
    participant MW as Ara katmanlar
    participant S as DependencyService
    participant L as KeyedLock
    participant R as Depolar
    participant V as DependencyValidationChain
    participant BUS as InMemoryEventBus
    participant GW as SocketGateway
    participant ACT as ActivityService
    participant UIB as React (B)

    A->>UI: Bağımlılık seçer
    UI->>MW: POST /projects/7/dependencies
    MW->>MW: JWT + üyelik + Zod doğrulama
    MW->>S: add(actor, 7, input)
    S->>L: runExclusive("project:7")
    L->>S: validateAndCreate()
    S->>R: görevler + bağımlılıklar
    S->>S: DependencyGraphBuilder.from(...)
    S->>V: validate(candidate)
    alt döngü oluşur
        V-->>S: CycleDetectedError(cycle)
        S-->>UI: 409 CYCLE_DETECTED + döngü yolu
    else geçerli
        S->>R: create(dependency)
        S->>BUS: publish(DEPENDENCY_ADDED)
        BUS->>ACT: handle(event) → günlüğe yaz
        BUS->>GW: handle(event)
        GW-->>UIB: emit project:event (yalnızca proje odası)
        UIB->>UIB: bildirim + planı yeniden yükle
        S-->>UI: 201 Created
    end
```

### 7.2 Sıra diyagramı — Analiz (Facade)

Kaynak: [`docs/diagrams/sequence-schedule.puml`](diagrams/sequence-schedule.puml)

```mermaid
sequenceDiagram
    autonumber
    participant C as ScheduleController
    participant F as ScheduleService «Facade»
    participant SF as SchedulingStrategyFactory
    participant CD as CycleDetector
    participant ST as ISchedulingStrategy
    participant PA as ParallelGroupAnalyzer
    participant CP as CriticalPathAnalyzer
    C->>F: analyze(projectId, CRITICAL_PATH)
    F->>SF: create(CRITICAL_PATH)
    SF-->>F: CriticalPathFirstStrategy
    F->>F: depolardan oku, grafı kur (Builder)
    F->>CD: detect(graph)
    alt döngü var
        F-->>C: hasCycle=true, cycle
    else
        F->>ST: createOrder(graph)
        F->>PA: groupByLevel + findReadiness
        F->>CP: analyze (planlanan) + analyze (kalan)
        F-->>C: ScheduleAnalysis
    end
```

### 7.3 Durum diyagramı — Görev yaşam döngüsü

Kaynak: [`docs/diagrams/task-state-diagram.puml`](diagrams/task-state-diagram.puml) — Bölüm 3.5'te gösterilmiştir.

---

## 8. Veritabanı tasarımı

Kaynak: [`database/schema.sql`](../database/schema.sql), ER: [`docs/diagrams/er-diagram.puml`](diagrams/er-diagram.puml)

```mermaid
erDiagram
    users ||--o{ projects : "oluşturur"
    users ||--o{ project_members : "üyedir"
    projects ||--|{ project_members : "üyeleri"
    projects ||--o{ tasks : "içerir"
    projects ||--o{ task_dependencies : "kapsar"
    tasks ||--o{ task_dependencies : "bağımlı görev"
    tasks ||--o{ task_dependencies : "ön koşul"
    projects ||--o{ activity_logs : "günlük"
    users |o--o{ activity_logs : "yapan"

    users {
        INT id PK
        VARCHAR name
        VARCHAR email UK
        VARCHAR password_hash
        ENUM system_role "ADMIN | USER"
        DATETIME created_at
    }
    projects {
        INT id PK
        VARCHAR name
        TEXT description
        INT owner_id FK
        DATETIME updated_at
    }
    project_members {
        INT project_id PK,FK
        INT user_id PK,FK
        ENUM role "MANAGER | MEMBER | VIEWER"
    }
    tasks {
        INT id PK
        INT project_id FK
        VARCHAR title
        ENUM priority
        DECIMAL duration_hours
        ENUM status
        DATETIME completed_at
    }
    task_dependencies {
        INT id PK
        INT project_id FK
        INT task_id FK
        INT depends_on_task_id FK
    }
    activity_logs {
        INT id PK
        INT project_id FK
        INT user_id FK
        VARCHAR type
        VARCHAR message
    }
```

**Tasarım kararları**

- **3NF:** Tekrarlayan veri yoktur; üyelik çoka-çok ilişkisi `project_members`, görevler arası çoka-çok yönlü ilişki `task_dependencies` ara tablosuyla modellenmiştir.
- **Bütünlük kısıtları:** `UNIQUE(task_id, depends_on_task_id)` (tekrar engeli, uygulama kuralına ek güvence), `CHECK(duration_hours > 0)`, tüm yabancı anahtarlarda `ON DELETE CASCADE` (proje/görev silinince bağımlılıklar kendiliğinden silinir), etkinlik günlüğünde kullanıcı silinirse `SET NULL`.
- **Neden döngü kontrolü veritabanında değil?** Döngü, tek satıra bakarak değil tüm grafı inceleyerek anlaşılabilir; SQL `CHECK` bunu ifade edemez. Ayrıca MySQL, `CASCADE` eylemi olan kolonlarda `CHECK` kısıtına izin vermediğinden kendine bağımlılık da uygulama katmanında (`SelfDependencyRule`) denetlenir.
- **İndeksler:** Tüm sorgular `project_id` ile filtrelendiğinden ilgili kolonlar indekslidir; etkinlik akışı için `(project_id, created_at)` bileşik indeksi vardır.
- `task_dependencies.project_id` alanı bilinçli bir **denormalizasyondur**: bir projenin tüm bağımlılıkları tek ve indeksli bir sorguyla okunur (analiz en sık çalışan işlemdir).
- Karakter seti `utf8mb4` (Türkçe karakterler ve emoji).
- **Roller iki kolonda:** sistem rolü kullanıcıya ait olduğundan `users.system_role`, proje rolü kullanıcı-proje ikilisine ait olduğundan `project_members.role` kolonundadır (3NF). Rol → yetki eşlemesi bilinçli olarak tabloya değil koda (`ROLE_PERMISSIONS`) konmuştur: yetkiler kodla birlikte sürümlenir, test edilir ve her istekte veritabanı sorgusu gerektirmez (YAGNI — dinamik rol tanımlama gereksinimi yoktur).
- **Geçiş betiği:** Rolsüz şemayla kurulmuş veritabanları `database/migrations/002_roles.sql` ile yükseltilir (OWNER → MANAGER, `system_role` kolonu).

---

## 9. Yazılım tasarım ilkelerine uygunluk

### 9.1 SOLID

| İlke | Projedeki somut karşılığı |
|---|---|
| **S — Tek Sorumluluk** | `DependencyGraph` yalnızca yapı; `CycleDetector` yalnızca döngü; `CriticalPathAnalyzer` yalnızca CPM; `ParallelGroupAnalyzer` yalnızca paralellik. Her doğrulama kuralı tek bir iş kuralı. `ProjectAccessPolicy` yalnızca yetki kararı; `ROLE_PERMISSIONS` yalnızca rol→yetki eşlemesi; `UserAdminService` yalnızca sistem rolü yönetimi. Controller'lar yalnızca HTTP çevirisi. `ActivityService` yalnızca günlük. |
| **O — Açık/Kapalı** | Yeni sıralama stratejisi: yeni sınıf + `factory.register(...)` — mevcut kod değişmez. Yeni doğrulama kuralı: yeni `DependencyRule` alt sınıfı. Yeni bildirim kanalı (ör. e-posta): yeni `EventSubscriber`. Yeni hata türü: `AppError` alt sınıfı; `errorHandler` değişmez. Yeni proje rolü: yetki matrisine bir satır; yeni sistem rolü: yeni `ProjectAccessStrategy` — rotalar değişmez. CPM, süre seçici parametre ile "kalan süre" için genişletilir. |
| **L — Liskov Yerine Geçme** | `InMemory*` ve `MySql*` depoları aynı sözleşmeyi sağlar; tüm API testleri bellek içi depolarla, üretim MySQL ile aynı servis kodunu çalıştırır. Her strateji `ISchedulingStrategy` sözleşmesine (bağımlılıklara uyan tam sıra) uyar — testte üç strateji için de doğrulanır. `AdminAccessStrategy` ve `MembershipAccessStrategy` aynı `ProjectAccessStrategy` sözleşmesini (erişim yoksa `null`) sağlar. |
| **I — Arayüz Ayrımı** | Servisler geniş `IEventBus` yerine yalnızca `IEventPublisher`'a bağımlı. Depo arayüzleri kaynak başına ayrı; `ScheduleService` kullanıcı/proje depolarını görmez. `IPasswordHasher` ve `ITokenService` ayrı. |
| **D — Bağımlılıkların Tersine Çevrilmesi** | Üst seviye servisler somut sınıflara değil arayüzlere bağımlı (`ITaskRepository`, `ITokenService`, `IPasswordHasher`, `IEventPublisher`). Somut sınıflar yalnızca `container.ts`'te oluşturulur. |

### 9.2 DRY (Don't Repeat Yourself)

- Kahn iskeleti tek yerde (Template Method); topolojik sıra yardımcı fonksiyonu `topology.ts` üç analizci tarafından paylaşılır.
- Graf kurulumu tek yerde (`DependencyGraphBuilder`), iki servis kullanır.
- Yetki kuralları tek yerde (`ProjectAccessPolicy` + `ROLE_PERMISSIONS`), hem HTTP ara katmanı hem Socket.IO kullanır; istemci de aynı yetki adlarıyla (`can(access, 'TASK_DELETE')`) karar verir.
- MySQL satır→varlık eşleyicileri ve dinamik `SET` üreticisi (`buildSet`) tek yerde.
- İstemcide görev oluşturma ve düzenleme aynı `TaskForm`'u; tüm kullanıcı işlemleri aynı `run` sarmalayıcısını (hata bildirimi + yeniden yükleme) kullanır.
- Hata yanıt biçimi tek yerde (`errorHandler`), istemcide tek yerde çözümlenir (`HttpClient`).

### 9.3 KISS (Keep It Simple, Stupid)

- Varlıklar sade veri kayıtlarıdır (ORM veya karmaşık aktif kayıt yok); davranış ilgili alan sınıflarında.
- Graf çizimi için ağır bir kütüphane yerine sunucunun hesapladığı paralel aşamaları sütun olarak kullanan ~100 satırlık SVG bileşeni.
- Gerçek zamanlı akışta istemci, olay içeriğini yamalamak (patch) yerine verileri yeniden yükler: tek doğruluk kaynağı sunucudur, istemci tarafında karmaşık senkronizasyon mantığı yoktur.
- Süreç içi olay yolu; mesaj kuyruğu yok.

### 9.4 YAGNI (You Aren't Gonna Need It)

- Mikroservis, mesaj kuyruğu, önbellek katmanı, ORM eklenmedi.
- Rol/yetki tanımları veritabanında yönetilebilir yapılmadı (dinamik rol editörü yok); dört sabit rol gereksinimi karşılıyor. Matris kodda olduğundan ihtiyaç doğarsa tabloya taşınması tek bir sınıfı etkiler.
- Görev atama, son tarih, bağımlılık türleri (SS/FF/SF), kaynak kısıtlı çizelgeleme kapsam dışı bırakıldı (Bölüm 1.3); ancak tasarım bunların eklenmesine açıktır (yeni strateji, yeni kural).
- Kullanılmayan kod bırakılmadı (TypeScript `noUnusedLocals`, `noUnusedParameters` açık).

### 9.5 Low Coupling (Düşük Bağlılık)

- Servisler Express, Socket.IO, MySQL veya bcrypt'i **import etmez**; yalnızca alan tiplerine ve arayüzlere bağımlıdır.
- Servisler bildirimin kime gideceğini bilmez (Observer).
- `ScheduleService` somut strateji sınıflarını bilmez (Factory).
- Rotalar ve servisler rol adı bilmez; yalnızca yetki adı bilir. `ProjectAccessPolicy` somut erişim stratejilerini değil, bileşim kökünde verilen kaydı kullanır.
- İstemcide sunum bileşenleri API'yi bilmez; yalnızca prop alır.
- İstemci ile sunucu yalnızca JSON sözleşmesi ve olay adlarıyla bağlıdır.

### 9.6 High Cohesion (Yüksek Uyum)

- Klasörler işleve göre gruplanmıştır: `graph/` yalnızca graf algoritmaları, `validation/` yalnızca bağımlılık kuralları, `domain/task-state/` yalnızca yaşam döngüsü.
- `ActivityService` hem günlüğü yazar (gözlemci) hem okur — "etkinlik günlüğü" kavramına ait her şey tek sınıfta.
- `SocketGateway` gerçek zamanlı iletişime ait her şeyi (kimlik doğrulama, oda yönetimi, yayın, üye çıkarılınca odadan atma) içerir.

---

## 10. Çalışabilirlik, kod kalitesi ve hata yönetimi

### 10.1 Hata yönetimi

- **Hata hiyerarşisi:** `AppError` (soyut) → `ValidationError` (400), `UnauthorizedError` (401), `ForbiddenError` (403), `NotFoundError` (404), `ConflictError` (409) → `CycleDetectedError`, `InvalidStateTransitionError` (422). Her hata kendi HTTP kodunu ve makine-okunur kodunu taşır.
- **Merkezi hata yakalayıcı:** Tüm hatalar `{ error: { code, message, details } }` biçimine dönüştürülür; beklenmeyen hatalar günlüğe yazılır ama istemciye iç ayrıntı sızdırılmaz (500).
- **Asenkron hatalar:** Express 4'ün yakalamadığı `async` hatalar `asyncHandler` / `middleware` sarmalayıcıları ile hata yakalayıcıya iletilir.
- **Girdi doğrulama:** Zod şemaları ile API sınırında; alan bazlı hata ayrıntıları döndürülür. Bozuk JSON → 400 `INVALID_JSON`.
- **Yapılandırma doğrulama:** Ortam değişkenleri açılışta doğrulanır; hatalıysa sunucu hiç başlamaz (fail-fast). MySQL'e açılışta `ping` atılır.
- **İstemcide:** `ApiError` sınıfı; ağ hatası, 401 (otomatik çıkış), alan hataları ve döngü hatası (özel görselleştirme) ayrı ele alınır.
- **Gözlemci hataları** isteği bozmaz (Bölüm 3.6).

### 10.2 Güvenlik

- bcrypt (10 tur) ile parola özeti; giriş hatasında kullanıcının var olup olmadığı sızdırılmaz.
- JWT (varsayılan 8 saat); Socket.IO el sıkışmasında da doğrulanır.
- **Rol tabanlı erişim denetimi (RBAC):** her proje rotası gereken yetkiyi bildirir (`requirePermission`), yönetim uç noktaları `requireSystemRole(ADMIN)` ister. Arayüzdeki gizleme yalnızca kullanılabilirlik içindir; asıl denetim her zaman sunucudadır.
- Sistem rolü JWT'ye gömülmez, her istekte veritabanından okunur (yetki geri alma anında geçerli). Kayıt şeması `systemRole` alanını yok sayar; yönetici yalnızca başka bir yönetici tarafından atanabilir.
- Son yönetici korumaları: projede en az bir proje yöneticisi, sistemde en az bir sistem yöneticisi kalır.
- Görev ve bağımlılık kimlikleri her zaman proje kimliğiyle birlikte doğrulanır (başka projenin kaynağına erişim engellenir — IDOR koruması).
- Parametreli SQL; dinamik `SET` ifadesi yalnızca beyaz listedeki kolon adlarıyla kurulur.
- `express.json` boyut sınırı (100 kb), `x-powered-by` kapalı, CORS yalnızca yapılandırılmış kökene açık.

### 10.3 Eşzamanlılık

İki kullanıcı aynı anda A→B ve B→A bağımlılıklarını eklerse ikisi de döngü kontrolünü ayrı ayrı geçip birlikte döngü oluşturabilir (*check-then-act* yarışı). `KeyedLock`, aynı projeye ait bağımlılık ekleme ve durum değişikliklerini sıraya sokar. Tek sunucu süreci için yeterlidir; yatay ölçeklemede `SELECT … FOR UPDATE` ile değiştirilebilir (Bölüm 13).

### 10.4 Kod kalitesi

- Tüm proje TypeScript `strict` modda; `tsc` hatasız derlenir (backend ve frontend).
- Anlamlı, Türkçe açıklama yorumları; her desen kullanılan sınıfın başında belirtilmiştir.
- Belirlenimci algoritmalar (eşitlikte kimliğe göre sıralama) — aynı girdi her zaman aynı planı verir.

---

## 11. REST API ve gerçek zamanlı olaylar

Tüm uç noktalar `/api` altındadır. *Yetki* sütunu, rotanın istediği RBAC yetkisidir; `🔒` yalnızca JWT gerektirir. Hangi rolün o yetkiye sahip olduğu için Bölüm 3.14'teki matrise bakınız (👁 = görüntüleyici dahil tüm roller, 🛠 = çalışan ve üstü, 👑 = proje yöneticisi ve üstü, 🛡 = yalnızca sistem yöneticisi).

| Yöntem | Uç nokta | Yetki | Açıklama |
|---|---|---|---|
| POST | `/auth/register` | — | Kayıt; `{ user, token }` |
| POST | `/auth/login` | — | Giriş; `{ user, token }` |
| GET | `/auth/me` | 🔒 | Oturumdaki kullanıcı |
| GET | `/schedule/strategies` | 🔒 | Kullanılabilir sıralama stratejileri |
| GET | `/projects` | 🔒 | Üyesi olunan projeler (rol + ilerleme); sistem yöneticisi için tüm projeler |
| POST | `/projects` | 🔒 | Proje oluştur |
| GET | `/projects/:id` | 👁 `PROJECT_VIEW` | Proje ayrıntısı + `access: { role, viaAdmin, permissions }` |
| PATCH | `/projects/:id` | 👑 `PROJECT_UPDATE` | Proje düzenle |
| DELETE | `/projects/:id` | 👑 `PROJECT_DELETE` | Proje sil |
| GET | `/projects/:id/members` | 👁 `PROJECT_VIEW` | Üyeler ve rolleri |
| POST | `/projects/:id/members` | 👑 `MEMBER_MANAGE` | `{ email, role? }` — rolüyle üye ekle (varsayılan `MEMBER`) |
| PATCH | `/projects/:id/members/:userId` | 👑 `MEMBER_MANAGE` | `{ role }` — üyenin proje rolünü değiştir |
| DELETE | `/projects/:id/members/:userId` | 👑 `MEMBER_MANAGE` | Üye çıkar |
| GET | `/projects/:id/activity` | 👁 `PROJECT_VIEW` | Son etkinlikler |
| GET | `/projects/:id/tasks` | 👁 `PROJECT_VIEW` | Görevler |
| POST | `/projects/:id/tasks` | 🛠 `TASK_CREATE` | Görev oluştur |
| PATCH | `/projects/:id/tasks/:taskId` | 🛠 `TASK_UPDATE` | Görev düzenle |
| DELETE | `/projects/:id/tasks/:taskId` | 👑 `TASK_DELETE` | Görev sil (bağımlılıklarıyla) |
| POST | `/projects/:id/tasks/:taskId/status` | 🛠 `TASK_STATUS_CHANGE` | `{ action: start \| complete \| pause \| reopen }` |
| GET | `/projects/:id/dependencies` | 👁 `PROJECT_VIEW` | Bağımlılıklar |
| POST | `/projects/:id/dependencies` | 🛠 `DEPENDENCY_MANAGE` | `{ taskId, dependsOnTaskId }` |
| DELETE | `/projects/:id/dependencies/:depId` | 🛠 `DEPENDENCY_MANAGE` | Bağımlılık kaldır |
| GET | `/projects/:id/schedule?strategy=` | 👁 `PROJECT_VIEW` | Akıllı plan: `PRIORITY` \| `SHORTEST_DURATION` \| `CRITICAL_PATH` |
| GET | `/admin/users` | 🛡 `ADMIN` | Tüm kullanıcılar (parola özeti olmadan) |
| PATCH | `/admin/users/:userId` | 🛡 `ADMIN` | `{ systemRole: ADMIN \| USER }` |

**Örnek döngü hatası yanıtı**

```json
{
  "error": {
    "code": "CYCLE_DETECTED",
    "message": "Bu bağımlılık döngü oluşturur: C → A → B → C",
    "details": { "cycle": [ { "id": 3, "title": "C" }, { "id": 1, "title": "A" }, { "id": 2, "title": "B" }, { "id": 3, "title": "C" } ] }
  }
}
```

**Socket.IO olayları**

| Yön | Olay | İçerik |
|---|---|---|
| İstemci → sunucu | `project:join` | `projectId`, onay geri çağrısı `{ ok, error? }` |
| İstemci → sunucu | `project:leave` | `projectId` |
| Sunucu → istemci | `project:event` | `{ type, projectId, actor, message, payload, occurredAt }` — `type`: `task.created`, `task.updated`, `task.deleted`, `task.status_changed`, `dependency.added`, `dependency.removed`, `member.added`, `member.removed`, `member.role_changed`, `project.updated`, `project.deleted` |

---

## 12. Test stratejisi

`npm test` — **9 dosyada 81 test**, tamamı başarılı.

| Dosya | Kapsam | Örnek doğrulamalar |
|---|---|---|
| `graph/DependencyGraph.test.ts` | Graf, Builder, CycleDetector, topolojik sıra | Döngü yolunun yalnızca döngü düğümlerini içermesi; 20 000 düğümde yığın taşması olmaması |
| `graph/scheduling.test.ts` | PriorityQueue, 3 strateji, Factory | Her stratejinin farklı ama bağımlılıklara uyan sıra üretmesi; 30 görevlik rastgele grafta tüm stratejilerin doğruluğu |
| `graph/analysis.test.ts` | Paralel aşamalar, hazırlık, CPM | ES/EF/LS/LF/bolluk değerlerinin elle hesaplanan değerlerle eşleşmesi |
| `validation/DependencyValidationChain.test.ts` | 5 kural | Döngü yolunun `C → A → B → C` olarak raporlanması |
| `domain/domain.test.ts` | State, Observer, KeyedLock | Geçersiz geçişlerin reddi; hatalı gözlemcinin diğerlerini engellememesi; kilidin sıralaması |
| `api/api.test.ts` | Uçtan uca REST (bellek içi depolar) | Yetkilendirme (403/404), 409 döngü, 422 durum, kaskad silme, etkinlik akışı |
| `api/realtime.test.ts` | Gerçek Socket.IO sunucusu + istemcisi | Üye olayı alır, üye olmayan alamaz; geçersiz belirteç reddedilir |
| `domain/access.test.ts` | RBAC matrisi, `AccessGrant`, erişim stratejileri | Rol hiyerarşisinin (VIEWER ⊂ MEMBER ⊂ MANAGER) korunması; yöneticinin üye olmadan tam yetkisi; sistem rolü değişince stratejinin değişmesi |
| `api/roles.test.ts` | Dört rol uçtan uca | Görüntüleyicinin 6 farklı değiştirici isteğe 403 alması; çalışanın görev silememesi; rol değişikliğinin anında etkisi; son yönetici koruması; kayıtla admin olunamaması; admin paneli |

Arayüz ayrıca tarayıcıda elle test edilmiştir: dört örnek hesapla giriş ve role göre gizlenen kontroller, yönetim paneli, plan ekranı, döngü engelleme mesajı, durum geçişleri ve ikinci bir kullanıcının değişikliğinin anlık bildirimi.

---

## 13. Sınırlamalar ve geliştirme önerileri

| Sınırlama | Öneri (mevcut tasarımla nasıl eklenir?) |
|---|---|
| `KeyedLock` ve `InMemoryEventBus` tek süreçte çalışır | Çoklu sunucuda: Socket.IO Redis adapter'ı, `IEventBus`'ın Redis Pub/Sub uygulaması, bağımlılık eklemede MySQL satır kilidi. Arayüzler değişmez. |
| Sınırsız iş gücü varsayımı | `k` kişilik ekip için kaynak kısıtlı liste çizelgeleme: yeni bir `ISchedulingStrategy` + analizci. |
| Yalnızca Finish-to-Start | `Dependency`'ye `type` alanı ve CPM'de tür bazlı kayma hesabı. |
| Görev atama / son tarih yok | `Task`'a `assigneeId`, `dueDate`; son tarih riskini değerlendiren yeni bir strateji. |
| Proje rolleri sabit (4 rol) | Rol/yetki matrisini veritabanına taşıyıp yönetim panelinden düzenlenebilir yapmak; yalnızca `ROLE_PERMISSIONS`'ın kaynağı değişir. |
| Değişiklikte tüm veriler yeniden yüklenir | Büyük projelerde olay yükü ile istemci tarafı yama (patch) veya yalnızca etkilenen kaynakların yeniden yüklenmesi. |

---

*Kurulum ve çalıştırma adımları için kök dizindeki [README.md](../README.md), sunum hazırlığı için [SUNUM_REHBERI.md](SUNUM_REHBERI.md) dosyasına bakınız.*
