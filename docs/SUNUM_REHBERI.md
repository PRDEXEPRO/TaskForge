# Sunum ve Savunma Rehberi

Bu rehber, değerlendirmenin "Proje sunumu ve savunması" (%10) bölümü için hazırlanmıştır: önerilen slayt akışı, canlı demo senaryosu ve jürinin sorabileceği sorulara kısa, savunulabilir cevaplar.

---

## 1. Önerilen slayt akışı (10–12 dakika)

| # | Slayt | Söylenecek ana fikir | Süre |
|---|---|---|---|
| 1 | Başlık | TaskForge — Görev Bağımlılığı ve Akıllı İş Sıralama Sistemi | 0:20 |
| 2 | Problem | Yanlış sıra, fark edilmeyen döngüler, kaçırılan paralellik, eşgüdüm eksikliği | 1:00 |
| 3 | Gereksinimler | 24 fonksiyonel, 8 fonksiyonel olmayan gereksinim; 4 rol; kapsam dışı bırakılanlar (YAGNI) | 1:00 |
| 4 | Mimari | Katmanlı + istemci-sunucu + olay güdümlü; neden mikroservis değil | 1:30 |
| 5 | Desenler (1) | **Strategy + Template Method + Factory**: sıralama stratejileri | 1:30 |
| 6 | Desenler (2) | **Chain of Responsibility** (doğrulama) + **State** (yaşam döngüsü) | 1:30 |
| 7 | Desenler (3) | **Observer** (Socket.IO + günlük), **Facade**, **Builder**, **Repository + Abstract Factory + Singleton**, **DI** | 1:30 |
| 7b | Roller | **RBAC yetki matrisi + Strategy (erişim)**: dört rol, rotalar yalnızca yetki ister | 1:00 |
| 8 | Algoritmalar | Kahn + öncelik kuyruğu, DFS/BFS döngü tespiti, paralel aşamalar, CPM | 1:00 |
| 9 | UML | Sınıf diyagramı (çokluklar), use case (include/extend, 6 aktörlü rol hiyerarşisi) | 1:00 |
| 10 | İlkeler | SOLID'in her harfi için bir somut örnek; DRY, KISS, YAGNI, düşük bağlılık, yüksek uyum | 1:00 |
| 11 | Canlı demo | Aşağıdaki senaryo | 2:00 |
| 12 | Test ve kapanış | 81 test; sınırlamalar ve geliştirme önerileri | 0:30 |

---

## 2. Canlı demo senaryosu

Hazırlık: `npm run dev:memory`; iki tarayıcı penceresi (biri gizli pencere). Giriş ekranındaki örnek hesap kartına tıklamak e-posta ve parolayı doldurur (parola: `demo1234`).

1. **Pencere 1:** `demo@taskforge.dev` (**Proje yöneticisi**) ile giriş → *E-Ticaret Sitesi Lansmanı* projesini aç.
2. **Akıllı plan sekmesi:** Grafı göster — sütunlar paralel aşamalar, kırmızı zincir kritik yol (92 sa). Sıralı süre 154 sa → paralellikle 92 sa.
3. **Stratejiyi değiştir:** "Öncelik önce" → "Kritik yol önce" → "En kısa süre önce"; yürütme sırasının değiştiğini ama bağımlılıkların hep korunduğunu göster.
4. **Pencere 2:** `ayse@taskforge.dev` (**Proje çalışanı**) ile giriş → aynı projeyi aç (bağlantı göstergesi "Canlı"). Görev satırlarında *Sil* düğmesinin olmadığını göster: görev silme yalnızca proje yöneticisinde.
5. **Döngü tespiti:** Pencere 1'de *Bağımlılıklar* sekmesi → "Backend API geliştirme", "Canlıya alma"ya bağımlı olsun → **Döngü engellendi** uyarısı ve döngü yolu.
6. **Durum kuralı:** *Görevler* sekmesinde "Backend API geliştirme"nin *Başlat* düğmesi devre dışı (ipucu: önce Veritabanı tasarımı tamamlanmalı). "Veritabanı tasarımı" → *Tamamla*.
7. **Gerçek zamanlı:** Pencere 2'de bildirim belirir ve "Backend API geliştirme" anında "hazır" etiketi alır; kalan süre azalır.
8. **Etkinlik akışı ve roller:** *Ekip & etkinlik* sekmesinde tüm değişiklikler ve "Roller ve yetkiler" tablosu. Pencere 1'de Mehmet'in rolünü değiştirerek rol yönetimini göster.
9. **Görüntüleyici:** Pencere 2'de çıkış yap → `mehmet@taskforge.dev` (**Görüntüleyici**) ile giriş: "Salt okunur erişim" uyarısı; görev formu, durum düğmeleri ve bağımlılık formu yok, ama plan ve graf görünür.
10. **Sistem yöneticisi:** `admin@taskforge.dev` ile giriş: "Tüm projeler" listesi (üyesi olmadığı proje "Sistem yöneticisi" etiketiyle), üst çubukta **Kullanıcı yönetimi** → sistem rolü değiştirme; kendi rolünü değiştiremediğini göster.

---

## 3. Olası sorular ve cevaplar

### Mimari

**S: Neden katmanlı mimari? Mikroservis daha modern değil mi?**
C: Proje tek bir tutarlılık sınırına sahip: görev, bağımlılık ve analiz birlikte değişiyor. Mikroservis bu ölçekte ağ iletişimi, dağıtık işlem ve dağıtım maliyeti getirir; kazanımı yoktur (KISS, YAGNI). Katmanlı yapı yine de algoritmaları çerçeveden bağımsız tutuyor ve veri kaynağını değiştirilebilir kılıyor; ihtiyaç olursa "analiz" kısmı ayrı servise çıkarılabilir çünkü `ScheduleService` yalnızca iki depo arayüzüne bağımlı.

**S: Bağımlılık yönü nasıl korunuyor?**
C: Servisler Express, MySQL, Socket.IO veya bcrypt'i import etmiyor; yalnızca alan tiplerine ve arayüzlere bağımlı. Somut sınıflar yalnızca `container.ts`'te oluşturuluyor. Kanıtı: tüm API testleri aynı servis kodunu MySQL yerine bellek içi depolarla çalıştırıyor.

**S: Gerçek zamanlılık nasıl çalışıyor? Başka projenin verisi sızabilir mi?**
C: Soket bağlantısında JWT doğrulanıyor; projeye katılma isteğinde HTTP'deki aynı `ProjectAccessPolicy` ile `PROJECT_VIEW` yetkisi denetleniyor ve soket `project:{id}` odasına alınıyor. Olaylar yalnızca o odaya yayılıyor. Üye çıkarıldığında soketleri odadan atılıyor. Testte üye olmayan kullanıcının olay almadığı doğrulanıyor.

### Tasarım desenleri

**S: Strategy ile Template Method'u neden birlikte kullandınız?**
C: Strategy, algoritmanın çalışma zamanında değiştirilebilmesini sağlıyor (kullanıcı seçiyor). Üç stratejinin Kahn iskeleti aynı olduğundan bu ortaklığı Template Method ile tek yerde topladım; stratejiler yalnızca `compare` adımını yazıyor. Arayüz korunduğu için Kahn tabanlı olmayan bir strateji de doğrudan `ISchedulingStrategy`'yi uygulayabilir.

**S: Factory neden her seferinde yeni strateji üretiyor?**
C: `CriticalPathFirstStrategy` `prepare` adımında rank hesaplayıp alanında saklıyor. Tek örnek paylaşılsaydı eşzamanlı iki istek birbirinin rank tablosunu ezebilirdi.

**S: Chain of Responsibility yerine kuralları bir dizide dolaşsaydınız?**
C: İşlevsel olarak benzer olurdu; ancak CoR, sıralamayı ve ilk ihlalde durmayı nesnelere yüklüyor, her kural bağımsız test edilebiliyor ve zincir yapıcıya özel kural listesi verilerek farklı biçimde kurulabiliyor. Kuralların sırası bilinçli: ucuz kontroller önce, graf taraması gerektiren döngü kontrolü en sonda.

**S: State deseni burada gerçekten gerekli mi? Üç durum var.**
C: Durum sayısı az ama geçişlerin koşulları var: başlatma için ön koşullar bitmiş olmalı, yeniden açma için ardıllar başlamamış olmalı. State ile her durum kendi kurallarını taşıyor, geçersiz eylemler temel sınıfta tek yerde reddediliyor ve yeni bir durum (ör. `BLOCKED`, `CANCELLED`) servis koduna dokunmadan eklenebiliyor.

**S: Singleton bir anti-desen değil mi?**
C: Küresel erişim ve gizli bağımlılık yarattığında evet. Burada yalnızca "tek bağlantı havuzu" garantisi için kullanıldı; depolar `Database`'i `getInstance` ile çekmiyor, yapıcı enjeksiyonuyla alıyor. Testler `Database`'i hiç kullanmıyor.

**S: Repository ile Abstract Factory'nin farkı ne?**
C: Repository, *bir kaynağa* veri erişimini soyutlar (`ITaskRepository`). Abstract Factory ise birbirine uyumlu *depo ailesini* üretir: hepsi MySQL ya da hepsi bellek içi. Yapılandırma tek noktada (`DB_DRIVER`) değişir.

**S: Observer'da bir abone hata verirse ne olur?**
C: Olay yolu her aboneyi ayrı ayrı çağırıyor, senkron ve asenkron hataları yakalayıp raporluyor. Günlük yazılamasa bile Socket.IO bildirimi gider ve kullanıcının isteği başarıyla döner — testle doğrulandı.

### Algoritmalar

**S: Döngüyü nasıl tespit ediyorsunuz? Karmaşıklık nedir?**
C: İki durum var. Yeni kenar `u → v` eklenirken `v`'den `u`'ya yol varsa döngü oluşur; bunu BFS ile O(V+E)'de buluyorum ve en kısa döngüyü raporluyorum. Mevcut graftaki döngüyü ise üç renkli DFS ile buluyorum: gri düğüme giden kenar geri kenardır. DFS özyinelemesiz yazıldı; 20 000 düğümlü zincirde test edildi.

**S: Paralel görevleri nasıl belirliyorsunuz?**
C: Her görevin aşaması, öncüllerinin en büyük aşamasının bir fazlası. Aynı aşamadaki iki görev arasında yol olamaz; olsaydı aşamaları farklı olurdu. Bu yüzden aynı anda yapılabilirler. Ayrıca mevcut ilerlemeye göre "şu an başlatılabilir" görevler (TODO ve tüm öncülleri DONE) listeleniyor.

**S: Kritik yol nedir, nasıl hesaplanıyor?**
C: Proje süresini belirleyen en uzun bağımlılık zinciri. İleri geçişte en erken başlangıç/bitiş, geri geçişte en geç başlangıç/bitiş hesaplanıyor; bolluğu sıfır olan görevler kritik. Kalan süre için aynı analiz, tamamlanan görevlerin süresi sıfır alınarak tekrar çalıştırılıyor.

**S: Topolojik sıra tek değil; sizin sıranız neden doğru?**
C: Her strateji Kahn algoritmasıyla yalnızca tüm öncülleri sıralanmış görevleri seçiyor; bu, bağımlılıklara uyan bir sıranın tanımıdır. Stratejiler yalnızca *eşit derecede hazır* görevler arasındaki tercihi değiştiriyor. Testte 30 görevlik bir grafta üç stratejinin de tüm bağımlılıklara uyduğu doğrulanıyor.

### İlkeler ve kalite

**S: Open/Closed ilkesine bir örnek verin.**
C: Yeni bir sıralama stratejisi için yeni bir sınıf yazıp `factory.register(...)` çağırmak yeterli; `ScheduleService`, controller ve arayüz değişmiyor. Aynı şekilde yeni doğrulama kuralı, yeni bildirim kanalı (yeni gözlemci) veya yeni hata türü eklemek mevcut kodu değiştirmiyor.

**S: Liskov ilkesini nerede görüyoruz?**
C: `InMemoryTaskRepository` ve `MySqlTaskRepository` birbirinin yerine geçebiliyor; servisler farkı anlamıyor. Bellek içi depolar CASCADE silme davranışını da taklit ediyor ki sözleşme birebir aynı olsun.

**S: İki kullanıcı aynı anda A→B ve B→A eklerse?**
C: İkisi de ayrı ayrı döngü kontrolünü geçebilirdi (check-then-act yarışı). `KeyedLock` aynı projenin bağımlılık ekleme ve durum değişikliklerini sıraya sokuyor; ikinci istek birinci kaydedildikten sonra kontrol ediliyor ve döngü nedeniyle reddediliyor. Çok sunuculu ortamda bunun yerini veritabanı satır kilidi almalı.

**S: Döngü kontrolünü neden veritabanında yapmadınız?**
C: Döngü tek satırdan anlaşılamaz, tüm grafa bakmak gerekir; SQL `CHECK` bunu ifade edemez. Tetikleyici (trigger) ile özyinelemeli sorgu yazmak mümkün ama iş kuralını veritabanına gömmek test edilebilirliği ve taşınabilirliği düşürür. Veritabanında ise tekrar (UNIQUE) ve süre (CHECK) gibi tek satırlık kısıtlar var.

**S: Hata yönetimi nasıl?**
C: `AppError` hiyerarşisi; her hata kendi HTTP kodunu ve makine-okunur kodunu taşıyor. Merkezi hata yakalayıcı tek biçimde JSON üretiyor; beklenmeyen hatalarda iç ayrıntı sızdırılmıyor. Girdiler Zod ile API sınırında doğrulanıyor, ortam değişkenleri açılışta doğrulanıyor.

**S: Projeyi geliştirmeye devam etseniz ilk ne eklerdiniz?**
C: Kaynak kısıtlı çizelgeleme (k kişilik ekiple en kısa süre) yeni bir strateji olarak; görev atama ve son tarihe göre risk analizi. Mevcut tasarımda ikisi de mevcut kodu değiştirmeden eklenebilir.

### Roller ve yetkilendirme

**S: Rolleri nasıl tasarladınız? Neden her rotada `if (rol === ...)` yok?**
C: İki eksen var: sistem rolü (ADMIN/USER, kullanıcıya bağlı) ve proje rolü (MANAGER/MEMBER/VIEWER, kullanıcı-proje ikilisine bağlı). "Hangi rol ne yapabilir" bilgisi tek bir RBAC matrisinde (`ROLE_PERMISSIONS`) duruyor; rotalar yalnızca gereken yetkiyi bildiriyor: `can(Permission.TASK_DELETE)`. Yeni bir rol eklemek matrise bir satır eklemek demek, hiçbir rota değişmiyor (OCP).

**S: Burada hangi desen var?**
C: **Strategy.** Kullanıcının bir projeye erişimi sistem rolüne göre farklı algoritmayla çözülüyor: `MembershipAccessStrategy` üyelik rolü kadar yetki verir, üye değilse erişim yoktur; `AdminAccessStrategy` üyelik olmadan tüm yetkileri verir. `ProjectAccessPolicy` kullanıcının güncel sistem rolüne göre stratejiyi bir kayıttan seçiyor. Sonuç değişmez bir **Value Object** (`AccessGrant`): `can`, `require` ve istemciye giden yetki listesi.

**S: Arayüzde düğmeleri gizlemek güvenlik sağlar mı?**
C: Hayır, yalnızca kullanılabilirlik içindir. Asıl denetim her istekte sunucuda yapılıyor. Testte görüntüleyicinin altı farklı değiştirici isteğe doğrudan API ile 403 aldığı doğrulanıyor.

**S: Bir yöneticinin yetkisi alınırsa JWT süresi dolana kadar yönetici kalır mı?**
C: Hayır. Sistem rolü belirtece gömülmüyor; her istekte veritabanından okunuyor. Testte, yükseltilen kullanıcının yeniden giriş yapmadan yönetim paneline erişebildiği doğrulanıyor; düşürme de aynı şekilde anında geçerli.

**S: Kayıt olurken `systemRole: "ADMIN"` gönderilirse ne olur?**
C: Zod şeması bu alanı tanımadığı için atar; yeni hesaplar her zaman standart kullanıcıdır. Bunun için ayrı bir test var. Yönetici yalnızca başka bir yönetici tarafından atanabilir. Son yönetici ve projenin son proje yöneticisi düşürülemez.

