# AI SEO Assistant UX Roadmap

Bu dosya SEO Tools sayfası için eklenen yeni UX backlog maddelerini içerir. Uygulama kurallarına göre maddeler sırayla ele alınır ve tamamlanan maddelerin durumu güncellenir. Ayrıntılı geçmiş backlog [`docs/ux-roadmap.md`](docs/ux-roadmap.md) dosyasındadır.

## SEO Tools — yeni görsel ve etkileşimsel geliştirmeler

### 63. İçerik türüne göre zengin sayfa üst bilgisi

**Açıklama:** Her sekmede kullanıcının ne yapabileceğini ve ana üretim aksiyonunu hızlıca anlatan, içerik türüne özel bir üst bilgi alanı oluşturulacak.

**Kabul kriterleri:**

- Her sekmede başlık, amaç cümlesi ve tek birincil üretim aksiyonu gruplanır.
- Son veri yenileme zamanı ve veri kapsamı ikincil bilgi olarak gösterilir.
- Ürün, görsel ve blog sekmeleri farklı yardımcı metin ve ikonografiye sahip olur.
- Dar ekranlarda eylemler düzenli biçimde alt satıra taşınır.

**Durum:** Tamamlandı

### 64. Sekme bazlı SEO özet metrikleri

**Açıklama:** Kullanıcı listeye girmeden önce ilgili içerik türündeki toplam ve sorunlu öğe sayılarını görebilecek.

**Kabul kriterleri:**

- Ürünlerde toplam, tamamlanan ve iyileştirme bekleyen sayıları gösterilir.
- Görsellerde toplam, ALT eksik ve inceleme gerekli sayıları gösterilir.
- Bloglarda toplam, yayınlanmış ve metadata eksik sayıları gösterilir.
- Metrik tıklanınca ilgili filtre uygulanır.

**Durum:** Tamamlandı

### 65. Liste yoğunluğu ve satır taranabilirliği revizyonu

**Açıklama:** Satırlardaki bilgi önceliği yeniden düzenlenerek başlık, durum ve ana aksiyonun ilk bakışta ayrışması sağlanacak.

**Kabul kriterleri:**

- Birincil ve ikincil bilgiler görsel olarak ayrılır.
- Uzun metinler taşma yerine erişilebilir kısaltma ve tooltip kullanır.
- Satır yüksekliği dengeli ve taranabilir olur.
- Ürün, görsel ve blog listelerinde aynı görsel ritim korunur.

**Durum:** Tamamlandı

### 66. Seçili, hover ve klavye odak durumlarının görsel standardı

**Açıklama:** Seçim ve odak durumları Polaris uyumlu, net ve birbirinden ayırt edilebilir hale getirilecek.

**Kabul kriterleri:**

- Seçili satır Polaris seçim rengiyle net görünür.
- Hover ve seçili durumlar birbiriyle karışmaz.
- Tüm satır aksiyonlarında görünür klavye focus göstergesi bulunur.
- Seçim değişimi layout sıçraması oluşturmaz.

**Durum:** Tamamlandı

### 67. Üretim aksiyonlarının görsel önceliklendirmesi

**Açıklama:** Üretim, önizleme, hariç bırakma ve temizleme aksiyonları önem ve risk seviyelerine göre ayrıştırılacak.

**Kabul kriterleri:**

- Sekme başına tek ve tutarlı birincil üretim aksiyonu bulunur.
- Önizleme ikincil, hariç bırakma düşük vurgu aksiyonu olarak görünür.
- Free plan limiti yaklaşınca açıklayıcı uyarı gösterilir.
- Disabled aksiyonların nedeni yardımcı metin veya tooltip ile açıklanır.

**Durum:** Tamamlandı

### 68. Güvenli işlem sonrası geri alma ve Toast deneyimi

**Açıklama:** Üretim veya ALT kaydı sonrasında sonuç ve geri alma imkânı kısa, anlaşılır bir Polaris Toast ile sunulacak.

**Kabul kriterleri:**

- Başarılı işlemler kapatılabilir Toast ile bildirilir.
- Geri alınabilir işlemlerde Toast içinde geri al aksiyonu bulunur.
- Kısmi başarıda başarılı ve başarısız sayıları ayrıştırılır.
- Geri alma sonrası liste, metrikler ve seçim durumu tutarlı yenilenir.

**Durum:** Tamamlandı

### 69. Görsel dil ve durum renkleri için ortak tasarım sözleşmesi

**Açıklama:** Filled, Missing, Review, Draft ve skor durumlarının metin ve renk anlamları tüm sekmelerde standartlaştırılacak.

**Kabul kriterleri:**

- Her durum için tek Badge tonu ve açıklayıcı etiket tanımlanır.
- Skor eşikleri ürün, görsel ve blog özetlerinde tutarlı kullanılır.
- Durum sözleşmesi merkezi bir yardımcı veya çeviri anahtarından beslenir.
- Yeni durumlar tek noktadan güncellenebilir.

**Durum:** Tamamlandı

### 70. Görsel boş, yükleniyor ve hata durumlarının marka uyumlu tasarımı

**Açıklama:** Boş, yükleniyor ve hata ekranları SEO Tools sayfasının marka ve Polaris görsel diliyle uyumlu hale getirilecek.

**Kabul kriterleri:**

- Her sekmede içerik türüne uygun ikon ve kısa açıklama kullanılır.
- Skeleton görünümü gerçek satır yoğunluğunu taklit eder.
- Hata durumunda tekrar dene ve destek aksiyonları sunulur.
- Boş durum ile filtre sonucu bulunamadı durumu ayrıştırılır.

**Durum:** Tamamlandı

### 71. Filtre çipleri ve aktif kapsam özeti

**Açıklama:** Aktif filtrelerin ve üretim kapsamının kullanıcı tarafından tek bakışta anlaşılması sağlanacak.

**Kabul kriterleri:**

- Aktif filtreler araç çubuğu altında Polaris chip/badge olarak listelenir.
- Her filtre tek başına kaldırılabilir.
- Tüm filtreleri temizle aksiyonu yalnızca filtre varken görünür.
- Üretim modalı aktif filtre kapsamını ve sonuç sayısını özetler.

**Durum:** Tamamlandı

### 72. Sekmeler arası geçiş ve veri tazeliği geri bildirimi

**Açıklama:** Sekme değişiminde yükleme, son yenileme ve başka sekmede oluşan değişiklikler açıkça bildirilecek.

**Kabul kriterleri:**

- Sekme geçişinde layout sıçraması yaratmayan kısa bir loading durumu bulunur.
- Her sekmenin son yenilenme zamanı ayrı tutulur.
- Başka sekmede üretim sonrası yenileme gerektiği bildirilir.
- Geri/ileri navigasyonda sekme, filtre ve seçim kapsamı korunur.

**Durum:** Tamamlandı

## Sayfa Bazlı UX İnceleme Backlog'u

### 74. Dashboard bilgi hiyerarşisi ve ilk ekran özeti
**Açıklama:** Dashboard'un ilk ekranında mağazanın SEO sağlığı, son tarama zamanı ve önerilen sonraki adım tek bir hiyerarşide sunulacak.
**Kabul kriterleri:**
- En önemli KPI ve önerilen aksiyon ilk viewport'ta görünür.
- Son tarama zamanı, kapsamı ve veri tazeliği açıkça gösterilir.
- Birincil CTA tek ve bağlama uygun olur.
**Durum:** Tamamlandı

### 75. Dashboard metrik kartlarının etkileşimli hale getirilmesi
**Açıklama:** Sağlık, incelenen, sağlıklı ve dikkat gereken metrikleri ilgili filtreli sayfalara götüren kartlar olacak.
**Kabul kriterleri:**
- Her kart tıklanabilir veya klavye ile açılabilir.
- Hedef sayfa aynı filtre kapsamını korur.
- Kartlarda eşiklerin anlamı yardımcı metinle açıklanır.
**Durum:** Tamamlandı

### 76. Dashboard trend ve öneri alanının veri odaklı yenilenmesi
**Açıklama:** SEO trendi karşılaştırmalı dönem, tooltip ve veri yok durumuyla güçlendirilecek; önerilen aksiyon sayısal bağlam taşıyacak.
**Kabul kriterleri:**
- 7/30/90 gün seçimi gerçek karşılaştırma sunar.
- Grafik noktaları tarih ve skorla erişilebilir biçimde okunur.
- Yeterli veri yoksa açıklayıcı boş durum gösterilir.
**Durum:** Tamamlandı

### 77. Dashboard bildirimleri, hızlı aksiyonları ve kişiselleştirmeyi toparlama
**Açıklama:** Bildirimler gruplanacak, hızlı aksiyonlar boş alanı dengeli kullanacak ve kart özelleştirme önizlemeli hale gelecek.
**Kabul kriterleri:**
- Okunmamış bildirim sayısı ve toplu okundu aksiyonu görünür.
- Hızlı aksiyonlarda ilgili öğe sayısı ve ön koşullar gösterilir.
- Kart sırası, varsayılana dön ve mobil önizleme desteklenir.
**Durum:** Tamamlandı

### 78. Get Started adım ilerlemesi ve devam et akışı
**Açıklama:** Onboarding görevleri tamamlandı, devam ediyor ve sıradaki olarak gruplanacak; kullanıcı kaldığı adıma dönebilecek.
**Kabul kriterleri:**
- İlerleme yüzdesi gerçek görev durumundan hesaplanır.
- Her görevde tek bir birincil CTA bulunur.
- Sayfaya dönüşte son açık görev korunur.
**Durum:** Tamamlandı

### 79. Get Started hızlı aksiyonlarında kapsam ve ön koşul özeti
**Açıklama:** Ürün, ALT ve blog üretim aksiyonları mevcut veri sayısını, kredi etkisini ve gerekli ayarları gösterecek.
**Kabul kriterleri:**
- Her aksiyon seçilebilir öğe sayısını gösterir.
- Eksik yetki/plan/ayar varsa işlem öncesi açıklanır.
- Başlatma sonrası ilerleme aynı ekranda izlenebilir.
**Durum:** Tamamlandı

### 80. Get Started plan ve kullanım anlatımının sadeleştirilmesi
**Açıklama:** Free/Pro farkı ve aylık kullanım, karar vermeyi kolaylaştıran karşılaştırmalı bir blokta sunulacak.
**Kabul kriterleri:**
- Limit, kullanılan ve kalan haklar tek bakışta okunur.
- Yükseltme CTA'sı mevcut planı ve etkisini açıklar.
- Yükseltme/başarısızlık sonrası kullanıcı geri dönüş noktası korunur.
**Durum:** Tamamlandı

### 81. Get Started tamamlanma, boş ve hata durumları
**Açıklama:** Onboarding tamamlandığında başarı özeti ve sonraki öneriler; veri veya ağ hatasında yeniden deneme akışı gösterilecek.
**Kabul kriterleri:**
- Tamamlanan kurulum için tekrar başlat yerine devam aksiyonu görünür.
- Hata mesajları teknik metin yerine çözüm adımı içerir.
- Mobil ve Türkçe/İngilizce metinler taşma oluşturmaz.
**Durum:** Tamamlandı

### 82. SEO Audit tarama özeti ve kapsam kontrolü
**Açıklama:** Audit başlığında son tarama, taranan ürün kapsamı ve yeniden tarama aksiyonu belirginleştirilecek.
**Kabul kriterleri:**
- Son tarama zamanı ve kapsamı gösterilir.
- Yenileme sırasında mevcut sonuçlar kaybolmaz.
- Kapsam değişince metriklerin hangi veri setine ait olduğu belirtilir.
**Durum:** Tamamlandı

### 83. SEO Audit KPI ve filtre ilişkisinin görünürleştirilmesi
**Açıklama:** Ortalama skor, sağlıklı ve dikkat gereken KPI kartları filtre tetikleyicisi ve eşik açıklaması olarak çalışacak.
**Kabul kriterleri:**
- KPI tıklaması aynı sonuç listesine filtre uygular.
- Skor aralıkları ve durum etiketleri ortak sözleşmeyi kullanır.
- Aktif KPI filtiri chip olarak kaldırılabilir.
**Durum:** Tamamlandı

### 84. SEO Audit seçim kapsamı ve satır içi iyileştirme akışı
**Açıklama:** Sayfa seçimi ile tüm sonuç seçimi ayrıştırılacak; satırdaki Improve eylemi ürün bağlamını kaybetmeden çalışacak.
**Kabul kriterleri:**
- Kullanıcı sayfa/tüm sonuç kapsamını açıkça görür.
- Seçim değişince seçili, hariç ve işlenecek sayılar güncellenir.
- Satır Improve işlemi yalnızca o ürünü hedefler ve sonucu satırda bildirir.
**Durum:** Tamamlandı

### 85. SEO Audit hata, limit ve üretim ilerleme deneyimi
**Açıklama:** Limit, başarısız tarama ve uzun üretim durumları eyleme dönük banner ve ilerleme alanlarıyla ele alınacak.
**Kabul kriterleri:**
- Disabled üretim butonunun nedeni her zaman açıklanır.
- Başarılı/başarısız/işlenen sayıları ve ilerleme çubuğu görünür.
- Yeniden dene yalnızca başarısız kapsamı hedefleyebilir.
**Durum:** Tamamlandı

### 86. SEO Audit duyarlı tablo ve erişilebilirlik düzeni
**Açıklama:** Ürün satırlarında öncelikli bilgiler korunacak, ikincil ayrıntılar dar ekranda açılır hale gelecek.
**Kabul kriterleri:**
- 768px altında yatay taşma olmaz.
- Checkbox, satır aksiyonu ve skor rozetleri klavye ile erişilir.
- Ekran okuyucu seçim ve durum değişikliklerini duyar.
**Durum:** Tamamlandı

### 87. SEO Tools sekme bağlamı ve veri sayısı
**Açıklama:** Ürünler, görseller ve blog sekmeleri işlem türü, sonuç sayısı ve seçili kapsamı aynı görsel kalıpla gösterecek.
**Kabul kriterleri:**
- Aktif sekme ve seçili öğe sayısı belirgindir.
- Sekme değişiminde yanlış seçim kapsamı taşınmaz.
- Sonuç sayısı yüklenirken ve boşken doğru durum metni gösterir.
**Durum:** Tamamlandı

### 88. SEO Tools ürün, görsel ve blog satır ayrıntı paneli
**Açıklama:** Satırdan ayrılmadan mevcut metadata, ALT veya blog bağlamını karşılaştırmalı ayrıntı panelinde gösterme imkânı eklenecek.
**Kabul kriterleri:**
- Panel ilgili satırın bağlamıyla açılır ve kapanınca liste konumu korunur.
- Mevcut ve önerilen alanlar ayrı etiketlenir.
- Panel içindeki üretim aksiyonu yalnızca ilgili kaydı hedefler.
**Durum:** Tamamlandı

### 89. SEO Tools filtre, URL ve yenileme tutarlılığı
**Açıklama:** Filtreler paylaşılabilir URL durumuna, açık sıfırlama davranışına ve sekme bazlı yenileme bilgisine kavuşacak.
**Kabul kriterleri:**
- Yenileme ve geri/ileri navigasyonda filtreler korunur.
- Filtre sonucu sayısı ve sıfırlama aksiyonu tek yerde görünür.
- Sekme verisinin son güncellenme zamanı gösterilir.
**Durum:** Tamamlandı

### 90. SEO Tools üretim öncesi güvenlik ve maliyet özeti
**Açıklama:** Toplu üretim modalı kapsam, alanlar, tahmini süre, limit etkisi ve hariç tutulan kayıtları açıkça sunacak.
**Kabul kriterleri:**
- Ürün, görsel ve blog için üretilen alanlar ayrı listelenir.
- Free plan kullanım etkisi işlem onayından önce görünür.
- Hariç bırakılan kayıtlar geri eklenebilir.
**Durum:** Tamamlandı

### 91. SEO Tools sekme bazlı boş, hata ve kısmi yükleme durumları
**Açıklama:** Bir sekmedeki veri hatası diğer sekmeleri kilitlemeyecek; boş sonuçlar doğrudan çözüme yönlendirecek.
**Kabul kriterleri:**
- Her sekmede ayrı skeleton ve retry bulunur.
- Filtre sonucu yok ile mağazada veri yok ayrıştırılır.
- SEO Audit, filtre temizleme veya destek aksiyonları bağlama göre sunulur.
**Durum:** Tamamlandı

### 92. Generation History durum özeti ve filtre mimarisi
**Açıklama:** Geçmiş sayfasında çalışan, tamamlanan ve başarısız işler üst özet şeridinde gruplanacak; filtreler okunabilir chip'lere dönüşecek.
**Kabul kriterleri:**
- Özet sayıları tablo ile tutarlıdır.
- Her özet tıklaması ilgili duruma filtre uygular.
- Tüm filtreleri temizleme tek ve erişilebilir bir aksiyondur.
**Durum:** Tamamlandı

### 93. Generation History tablo kolonları ve satır önceliği
**Açıklama:** İş türü, kapsam, ilerleme, sonuç ve son durum kolonları mağaza yöneticisinin karar sırasına göre düzenlenecek.
**Kabul kriterleri:**
- Kritik durum ilk bakışta anlaşılır.
- Uzun başlıklar taşmadan kısaltılıp ayrıntıda açılır.
- Tarih/saat mağaza yerel dil ve saat diliminde gösterilir.
**Durum:** Tamamlandı

### 94. Generation History canlı durum, retry ve sayfalama
**Açıklama:** Çalışan işlerde otomatik güncelleme, başarısız işlerde retry ve büyük geçmişte erişilebilir sayfalama sağlanacak.
**Kabul kriterleri:**
- Aktif işlerde polling kullanıcıyı rahatsız etmeden güncellenir.
- Retry yalnızca başarısız kapsamı yeniden kuyruğa alır.
- Sayfa değişimi seçim ve filtre state'ini bozmaz.
**Durum:** Tamamlandı

### 95. Generation History boş, hata ve View akışı
**Açıklama:** View aksiyonu tutarlı route/loading davranışına sahip olacak; boş ve hata ekranları sonraki adımı gösterecek.
**Kabul kriterleri:**
- View her satırda doğru job detail route'una gider.
- Yükleme sırasında kullanıcıya geri dönüş sunulur.
- Hiç iş yoksa ilk üretim aksiyonu ve destek bağlantısı görünür.
**Durum:** Tamamlandı

### 96. Generation Details sabit iş başlığı ve geri dönüş
**Açıklama:** Detay ekranında job kimliği, durum, son güncelleme ve History'ye dönüş sabit başlıkta tutulacak.
**Kabul kriterleri:**
- Uzun listede iş durumu görünür kalır.
- Geri dönüş aynı filtre/sayfa bağlamını korur.
- Job kimliği kopyalanabilir.
**Durum:** Tamamlandı

### 97. Generation Details ilerleme ve sonuç hunisi
**Açıklama:** Toplam, işlenen, başarılı, başarısız ve yayınlanan kayıtlar tek bir ilerleme görselinde ayrıştırılacak.
**Kabul kriterleri:**
- Sayılar backend sonucu ile tutarlıdır.
- Kısmi başarı ayrı bir durum olarak görünür.
- Başarısız sayıya tıklayınca filtreli öğe listesi açılır.
**Durum:** Tamamlandı

### 98. Generation Details önce/sonra karşılaştırması
**Açıklama:** Ürün, görsel ve blog alanları mevcut/önerilen değerleri alan bazında diff görünümünde sunacak.
**Kabul kriterleri:**
- Değişen, değişmeyen ve boş bırakılan alanlar ayrıştırılır.
- Uzun metinlerde karakter sayısı ve taşma kontrolü vardır.
- Ekran okuyucu önce/sonra ilişkisini anlayabilir.
**Durum:** Tamamlandı

### 99. Generation Details toplu yayınlama güvenliği
**Açıklama:** Kaydet, yayınla, yeniden üret ve geri al eylemleri risk sırasına göre gruplanıp onaylanacak.
**Kabul kriterleri:**
- Yayınlama öncesi kapsam ve değişiklik sayısı gösterilir.
- Geri alınamaz işlemler açıkça işaretlenir.
- İşlem sırasında çift tıklama ve çakışma engellenir.
**Durum:** Tamamlandı

### 100. Generation Details hata kurtarma ve büyük iş performansı
**Açıklama:** Takılan/başarısız işler için teknik ayrıntı, retry ve destek yolu; büyük işlerde sanallaştırma veya sayfalama sağlanacak.
**Kabul kriterleri:**
- Hata kartında kullanıcıya uygulanabilir çözüm bulunur.
- Retry sonucu aynı detay ekranında izlenir.
- Büyük listelerde ilk içerik ve kaydırma performansı korunur.
**Durum:** Tamamlandı

### 101. Settings bölüm mimarisi ve gezinme
**Açıklama:** Ayarlar dil, üretim varsayılanları, bildirimler, plan ve mağaza entegrasyonu bölümlerine ayrılacak.
**Kabul kriterleri:**
- Her bölümün başlığı ve açıklaması vardır.
- Uzun formda bölüm içi anchor navigasyonu bulunur.
- İlgisiz alanlar aynı kartta karışmaz.
**Durum:** Tamamlandı

### 102. Settings dil seçimi ve merkezi çeviri geri bildirimi
**Açıklama:** Dil ayarının uygulama UI'sını etkilediği açıkça anlatılacak; değişiklik sonrası önizleme ve yeniden yükleme durumu gösterilecek.
**Kabul kriterleri:**
- Admin dili ile uygulama dili ayrımı açıklanır.
- Türkçe ve İngilizce etiketler merkezi sözlükten gelir.
- Dil değişikliği kaydedilince tüm sayfalarda uygulanır.
**Durum:** Tamamlandı

### 103. Settings form doğrulama, kirli durum ve geri alma
**Açıklama:** Alan bazlı doğrulama, kaydedilmemiş değişiklik uyarısı ve varsayılana dön akışı eklenecek.
**Kabul kriterleri:**
- Hatalı alanın yanında çözüm metni görünür.
- Sayfadan ayrılırken kirli form için koruma vardır.
- Başarılı kayıt sonrası değişen alan özeti gösterilir.
**Durum:** Tamamlandı

### 104. Settings erişilebilirlik ve duyarlı form düzeni
**Açıklama:** Form grupları dar ekranda tek sütuna düşecek ve yardım metinleri erişilebilir olacaktır.
**Kabul kriterleri:**
- Mobilde yatay taşma olmaz.
- Her input görünür label ve hata ilişkisine sahiptir.
- Tab sırası ve focus göstergeleri tutarlıdır.
**Durum:** Tamamlandı

### 105. Billing mevcut plan ve yenileme özeti
**Açıklama:** Mevcut plan, kullanım, yenileme tarihi ve faturalandırma durumu sayfanın üst özetinde gösterilecek.
**Kabul kriterleri:**
- Aktif plan rozetle belirgindir.
- Kullanım ilerlemesi SEO Tools ve Dashboard ile aynıdır.
- Yenileme veya iptal durumları açık metinle belirtilir.
**Durum:** Tamamlandı

### 106. Billing plan karşılaştırma ve karar desteği
**Açıklama:** Plan kartları özellik, limit, üretim kapsamı ve mevcut plan karşılaştırmasını aynı tabloda sunacak.
**Kabul kriterleri:**
- Her özellik için Free/Pro farkı okunur.
- Fiyat, para birimi ve faturalama periyodu yerelleştirilir.
- Mevcut plan için tekrar satın alma CTA'sı gösterilmez.
**Durum:** Tamamlandı

### 107. Billing yükseltme, iptal ve sonuç akışı
**Açıklama:** Kritik faturalandırma eylemleri onay modalı ve dönüş durumuyla güvenli hale getirilecek.
**Kabul kriterleri:**
- Kullanıcı seçtiği plan ve etkisini onaylar.
- Başarı/iptal/başarısızlık durumları aynı sayfada açıklanır.
- Shopify ödeme akışından dönüşte durum yeniden doğrulanır.
**Durum:** Tamamlandı

### 108. Billing limit uyarıları ve destek yönlendirmesi
**Açıklama:** Limit yaklaşınca ilgili üretim alanlarına ve destek kanalına bağlanan erken uyarılar gösterilecek.
**Kabul kriterleri:**
- Yüzde eşikleri tutarlı ve açıklayıcıdır.
- Limit dolduğunda neden ve seçenekler görünür.
- Faturalandırma hatasında retry ve destek bağlantısı bulunur.
**Durum:** Tamamlandı

### 109. Support uygulama içi yardım merkezi
**Açıklama:** Harici belirsiz yönlendirme yerine sık sorulan sorular, arama ve destek talebi seçenekleri sunulacak.
**Kabul kriterleri:**
- Destek URL'si yapılandırılmamışsa kullanıcı boş sayfaya gitmez.
- Konuya göre filtrelenebilir yardım içerikleri vardır.
- Talep gönderme veya iletişim yöntemi açıkça görünür.
**Durum:** Tamamlandı

### 110. Support hata bağlamı ve tanılama paylaşımı
**Açıklama:** Kullanıcı destek isterken mağaza, job ve hata kimliğini güvenli biçimde paylaşabilecek.
**Kabul kriterleri:**
- Hassas token ve müşteri verisi paylaşılmaz.
- Hata kimliği tek tıkla kopyalanır.
- Destek talebi ilgili ekran bağlamını taşır.
**Durum:** Tamamlandı

### 111. Support erişilebilir iletişim ve SLA beklentisi
**Açıklama:** İletişim kanalları, yanıt beklentisi ve acil durum yolu erişilebilir bir düzenle gösterilecek.
**Kabul kriterleri:**
- İletişim seçenekleri mobilde kullanılabilir.
- Yanıt süresi ve çalışma saatleri belirtilir.
- Klavye ve ekran okuyucu desteği sağlanır.
**Durum:** Tamamlandı

### 112. Privacy uygulama içi gizlilik özeti
**Açıklama:** Harici gizlilik bağlantısına ek olarak hangi mağaza verilerinin neden işlendiği uygulama içinde özetlenecek.
**Kabul kriterleri:**
- Veri türleri, amaç ve saklama süresi açıklanır.
- Güncel gizlilik belgesine güvenilir bağlantı bulunur.
- Bağlantı hatasında okunabilir geri dönüş ekranı gösterilir.
**Durum:** Tamamlandı

### 113. Privacy izin ve veri silme talepleri
**Açıklama:** Kullanıcı veri silme, erişim ve izin soruları için uygulanabilir yönlendirme görecek.
**Kabul kriterleri:**
- Talep kanalı ve gerekli bilgiler belirtilir.
- Shopify uninstall/webhook yaşam döngüsü açıklanır.
- Hassas veriler log veya UI'da maskelenir.
**Durum:** Tamamlandı

### 114. Privacy yerelleştirme ve erişilebilir belge sunumu
**Açıklama:** Gizlilik metni admin diline göre sunulacak ve belge okunabilirliği artırılacak.
**Kabul kriterleri:**
- Türkçe ve İngilizce sürümler açıkça etiketlenir.
- Başlıklar, içerik özeti ve güncelleme tarihi görünür.
- Mobil ve ekran okuyucu uyumu sağlanır.
**Durum:** Tamamlandı

### 115. Terms uygulama içi şartlar özeti
**Açıklama:** Kullanıcıyı belirsiz harici sayfaya göndermeden hizmet kapsamı, üretim sorumluluğu ve plan şartları özetlenecek.
**Kabul kriterleri:**
- Güncel şartlar sürümü ve tarih gösterilir.
- Üretim çıktılarının kullanım sorumluluğu sade dille anlatılır.
- Tam belgeye güvenilir bağlantı bulunur.
**Durum:** Tamamlandı

### 116. Terms plan ve iptal koşullarının görünürleştirilmesi
**Açıklama:** Ücret, yenileme, iptal ve limit koşulları Billing ile tutarlı bir bölümde sunulacak.
**Kabul kriterleri:**
- Plan koşulları Billing ekranındaki değerlerle eşleşir.
- İptal ve geri ödeme beklentileri açıkça yazılır.
- Dil değişiminde terimler tutarlı kalır.
**Durum:** Tamamlandı

### 117. Terms onay, sürüm ve erişilebilirlik akışı
**Açıklama:** Yeni şartlar gerektiğinde sürüm değişikliği ve kullanıcı bilgilendirmesi gösterilecek.
**Kabul kriterleri:**
- Yeni sürüm tarihi ve değişiklik özeti görünür.
- Gerekli onay alınmadan kritik işlemler net biçimde belirtilir.
- Belge klavye, mobil ve ekran okuyucu ile okunur.
**Durum:** Tamamlandı

### 118. Additional sayfasının ürün bilgi mimarisine alınması
**Açıklama:** Örnek amaçlı Additional route'u kaldırılacak veya yardım, entegrasyon ve uygulama bilgilerini taşıyan gerçek bir sayfaya dönüştürülecek.
**Kabul kriterleri:**
- Menüde kullanıcıya değersiz örnek içerik bulunmaz.
- Sayfa amacı ve birincil aksiyonu nettir.
- Kullanılmayan route'lar güvenli şekilde yönlendirilir.
**Durum:** Tamamlandı

### 119. Additional uygulama bilgisi ve entegrasyon rehberi
**Açıklama:** App Bridge, veri akışı ve mağaza bağlantısı hakkında kısa, bağlama duyarlı açıklamalar sunulacak.
**Kabul kriterleri:**
- Teknik bağlantılar yeni sekmede erişilebilir ve açıklamalıdır.
- Mağaza ve uygulama kimliği hassas bilgi sızdırmadan gösterilir.
- Destek ve dokümantasyon CTA'ları bulunur.
**Durum:** Tamamlandı

### 120. Additional boş ve yapılandırma hatası davranışı
**Açıklama:** Eksik çevre değişkenleri veya yapılandırma olduğunda örnek metin yerine yöneticiye çözüm yolu gösterilecek.
**Kabul kriterleri:**
- Eksik URL/ayar kullanıcı dostu uyarı verir.
- Yeniden dene ve destek aksiyonları bulunur.
- Hata ayrıntıları güvenli biçimde ayrıştırılır.
**Durum:** Tamamlandı

### 121. Uygulama kabuğu navigasyon ve aktif sayfa durumu
**Açıklama:** Global NavMenu, sayfa başlıkları ve aktif route davranışı tüm ekranlarda tutarlı hale getirilecek.
**Kabul kriterleri:**
- Başlangıç dahil her menü bağlantısı doğru route ve query bağlamını taşır.
- Aktif sayfa ve alt sayfa ilişkisi görünürdür.
- Mobil/dar admin görünümünde menü kullanılabilir kalır.
**Durum:** Tamamlandı

### 122. Uygulama kabuğu global plan banner'ı ve bağlamı
**Açıklama:** Free plan banner'ı her sayfada içeriği itmeden, tekrar etmeyen ve ilgili aksiyona bağlanan bir desenle sunulacak.
**Kabul kriterleri:**
- Banner aynı kullanım verisini kullanır.
- Kullanıcı kapatınca sayfa içeriği kaybolmaz.
- Limit dolu/Pro durumunda uygun varyant gösterilir.
**Durum:** Tamamlandı

### 123. Global loading, error ve yeniden deneme sözleşmesi
**Açıklama:** Sayfa yükleniyor, route error ve ağ hataları tek tip Polaris geri bildirimleriyle ve güvenli retry ile yönetilecek.
**Kabul kriterleri:**
- Tam sayfa spinner yerine bağlama uygun skeleton kullanılır.
- Hata mesajı kullanıcı aksiyonuyla birlikte gösterilir.
- Retry mevcut URL, filtre ve form bağlamını korur.
**Durum:** Tamamlandı

### 124. Global çeviri, erişilebilirlik ve gözlemlenebilirlik
**Açıklama:** Tüm sayfalar merkezi çeviri sözlüğü, ortak erişilebilirlik standartları ve kullanıcıya görünmeyen hata telemetrisiyle hizalanacak.
**Kabul kriterleri:**
- Kullanıcıya görünen sabit metinler çeviri anahtarlarından gelir.
- Focus, canlı bölge, kontrast ve dil etiketi kuralları tüm route'larda geçerlidir.
- Hatalar mağaza verisini sızdırmadan izlenebilir kimlik taşır.
**Durum:** Tamamlandı
