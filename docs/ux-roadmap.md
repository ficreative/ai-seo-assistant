# AI SEO Assistant UX Backlog

Bu dosya proje genelindeki ve SEO Tools ekranındaki UX geliştirmeleri için tek ve bağlayıcı backlog'dur.

## Uygulama kuralları

- Geliştirmeler listedeki sırayla uygulanır.
- Her aşamada yalnızca ilk `Bekliyor` maddesi ele alınır.
- Liste dışında yeni geliştirme uygulanmaz; yeni fikirler bu dosyanın sonuna eklenir.
- Bir madde, testleri tamamlanmadan `Tamamlandı` olarak işaretlenmez.
- Canlıya aktarım ayrıca onaylanır; başarılı deploy sonrası durum `Canlıya aktarıldı` olur.

## Geliştirmeler

### 1. SEO Tools seçim özeti ve tek tek hariç tutma

**Açıklama:** Toplu üretim modalında seçilen ürünler küçük bir liste halinde gösterilmeli. Kullanıcı üretimden önce her ürünü tek tek çıkarabilmeli ve seçim sayısı anında güncellenmeli.

**Kabul kriterleri:**

- Modal seçilen ürünlerin adını ve mevcut SEO durumunu gösterir.
- Her satırda hariç bırakma aksiyonu bulunur.
- Hariç bırakılan ürün üretim payload'ına gönderilmez.
- Kalan seçim sayısı ve tahmini maliyet anında güncellenir.
- Liste uzun olduğunda modal içinde kaydırma kullanılabilir.

**Durum:** Canlıya aktarıldı

### 2. SEO Tools gerçek katalog skoru filtresi

**Açıklama:** SEO skorları yalnızca mevcut sayfadan değil, audit kapsamındaki tam katalog verisinden hesaplanmalı ve skor aralıklarına göre filtrelenebilmelidir.

**Kabul kriterleri:**

- Skor hesabı SEO Audit ile aynı veri kapsamını kullanır.
- 0–59, 60–84 ve 85–100 aralıkları filtrelenebilir.
- Filtre sonucu ve toplam eşleşme sayısı görünür.
- Sayfalama filtreyle birlikte doğru çalışır.

**Durum:** Canlıya aktarıldı

### 4. SEO Tools üretim sonucu özet ve değişiklik günlüğü

**Açıklama:** Üretim tamamlandığında hangi öğelerin hangi alanlarının değiştiği özetlenmeli.

**Kabul kriterleri:**

- Başarılı, başarısız ve atlanan öğe sayıları gösterilir.
- Değişen alanlar ürün bazında görüntülenebilir.
- Generation History'ye doğrudan bağlantı bulunur.
- Başarısız öğeler tekrar seçilebilir.

**Durum:** Canlıya aktarıldı

### 5. SEO Tools geri alma ve değişiklikleri karşılaştırma

**Açıklama:** Son başarılı SEO üretiminden sonra değişiklikleri geri alma veya önceki değerlerle karşılaştırma imkânı sağlanmalı.

**Kabul kriterleri:**

- Geri alma aksiyonu yalnızca geri alınabilir bir işlem varsa görünür.
- Geri alma öncesi etkilenecek öğe sayısı onaylanır.
- Başarılı ve başarısız geri alma sonuçları ayrı raporlanır.
- Geri alma işlemi Generation History'de kayıt altına alınır.

**Durum:** Tamamlandı

## SEO Tools görsel ve etkileşimsel kalite dalgası

Bu maddeler 44–62 arasındaki temel liste, filtre ve erişilebilirlik çalışmalarının üzerine; sayfanın görsel hiyerarşisini, taranabilirliğini ve güven hissini iyileştirmek için eklenmiştir.

### 63. İçerik türüne göre zengin sayfa üst bilgisi

**Açıklama:** Mevcut üst bilgi sekme adını ve kısa açıklamayı gösteriyor, ancak kullanıcıya bu sekmede ne yapabileceğini ve en önemli aksiyonu yeterince hızlı anlatmıyor.

**Kabul kriterleri:**

- Her sekmede başlık, amaç cümlesi ve tek birincil üretim aksiyonu görsel olarak gruplanır.
- Son veri yenileme zamanı ve veri kapsamı ikincil bilgi olarak gösterilir.
- Ürün, görsel ve blog sekmeleri farklı yardımcı metin ve ikonografiye sahip olur.
- Üst bilgi dar ekranlarda eylemleri alt satıra düzenli biçimde taşır.
- Başlık ile filtre araç çubuğu arasında belirgin fakat Polaris uyumlu boşluk hiyerarşisi bulunur.

**Durum:** Tamamlandı

### 64. Sekme bazlı SEO özet metrikleri

**Açıklama:** Listeye girmeden önce kullanıcı hangi içerik türünde ne kadar sorun olduğunu görebilmeli. Küçük bir metrik şeridi sayfanın karar verme süresini azaltır.

**Kabul kriterleri:**

- Ürünlerde toplam, tamamlanan ve iyileştirme bekleyen sayıları gösterilir.
- Görsellerde toplam, ALT eksik ve inceleme gerekli sayıları gösterilir.
- Bloglarda toplam, yayınlanmış ve metadata eksik sayıları gösterilir.
- Metriklerden biri tıklanınca ilgili filtre uygulanır.
- Metrik renkleri yalnızca anlam taşıyan Badge tonlarıyla ve tutarlı eşiklerle kullanılır.

**Durum:** Tamamlandı

### 65. Liste yoğunluğu ve satır taranabilirliği revizyonu

**Açıklama:** Satırlarda çok sayıda ikincil bilgi aynı hizada bulunduğunda ana karar noktaları kayboluyor. Bilgi önceliğine göre daha net bir satır kompozisyonu gerekli.

**Kabul kriterleri:**

- Birincil başlık, durum ve ana aksiyon ilk bakışta ayrışır.
- İkincil bilgiler subdued metin ve kontrollü satır kırılımıyla gösterilir.
- Satır yüksekliği comfortable/compact tercihlerinde dengeli kalır.
- Uzun metinler taşma yerine erişilebilir kısaltma ve tooltip kullanır.
- Üç içerik türünde aynı görsel ritim korunur.

**Durum:** Tamamlandı

### 66. Seçili, hover ve klavye odak durumlarının görsel standardı

**Açıklama:** Toplu operasyonlarda hangi satırların seçildiği ve hangi elemana odaklanıldığı güçlü biçimde anlaşılmalı.

**Kabul kriterleri:**

- Seçili satır arka planı Polaris seçim rengiyle net görünür.
- Hover durumu seçili durumla çakışmaz.
- Klavye focus halkası tüm satır aksiyonlarında görünür kalır.
- Seçim değişiminde üst aksiyon alanı titreşim veya layout sıçraması oluşturmaz.
- Renk bilgisi metin/ikon ile desteklenir; yalnızca renge bağlı kalınmaz.

**Durum:** Tamamlandı

### 67. Üretim aksiyonlarının görsel önceliklendirmesi

**Açıklama:** Üretim, önizleme, hariç bırakma ve temizleme aksiyonları aynı ağırlıkta algılanmamalı. Kullanıcı yanlışlıkla pahalı bir işlemi başlatmamalı.

**Kabul kriterleri:**

- Birincil üretim aksiyonu sekme başına tek ve tutarlı konumda bulunur.
- Önizleme ikincil, hariç bırakma ise düşük vurgu aksiyonu olarak görünür.
- Free plan limitine yaklaşınca aksiyon yanında açıklayıcı uyarı görünür.
- Devre dışı aksiyonlarda neden disabled olduğu tooltip veya yardımcı metinle açıklanır.
- Modal ve liste aksiyonlarının etiketleri aynı terminolojiyi kullanır.

**Durum:** Tamamlandı

### 68. Güvenli işlem sonrası geri alma ve Toast deneyimi

**Açıklama:** Üretim veya ALT kaydı tamamlandığında kullanıcı sonucu görmeli ve yanlış işlemi geri alabileceğini bilmelidir.

**Kabul kriterleri:**

- Başarılı işlemler kısa, kapatılabilir Polaris Toast ile bildirilir.
- Geri alınabilir değişikliklerde Toast içinde geri al aksiyonu bulunur.
- Kısmi başarıda başarılı ve başarısız sayıları ayrı görsel tonlarla gösterilir.
- Toast mesajları aynı işlem için tekrarlı şekilde üst üste yığılmaz.
- Geri alma sonrası liste, metrikler ve seçim state’i tutarlı yenilenir.

**Durum:** Tamamlandı

### 69. Görsel dil ve durum renkleri için ortak tasarım sözleşmesi

**Açıklama:** Filled, Missing, Review, Draft ve skor tonları farklı alanlarda aynı anlamı taşımalı; kullanıcı renkleri yeniden öğrenmek zorunda kalmamalı.

**Kabul kriterleri:**

- Her durum için tek bir Badge tonu ve açıklayıcı Türkçe/İngilizce etiket tanımlanır.
- Skor eşikleri ürün, görsel ve blog özetlerinde tutarlı kullanılır.
- Critical/warning/success kullanımı yalnızca eylem gerektiren durumlarda tercih edilir.
- Durum sözleşmesi merkezi bir yardımcı veya çeviri anahtarından beslenir.
- Yeni bir durum eklendiğinde renk ve metin eşlemesi tek noktadan güncellenir.

**Durum:** Tamamlandı

### 70. Görsel boş, yükleniyor ve hata durumlarının marka uyumlu tasarımı

**Açıklama:** Boş ve yükleniyor durumları işlevsel olsa da sayfanın geri kalan görsel diliyle aynı güven hissini vermeli.

**Kabul kriterleri:**

- Her sekme için içerik türüne uygun ikon/illustration ve kısa açıklama kullanılır.
- Skeleton görünümü gerçek satır yoğunluğunu taklit eder.
- Hata durumunda teknik ayrıntı yerine açıklama, tekrar dene ve destek aksiyonu sunulur.
- Boş durum ile filtre sonucu bulunamadı durumu görsel olarak ayrıştırılır.
- Görsel varlıklar erişilebilir alternatif metne sahip olur.

**Durum:** Tamamlandı

### 71. Filtre çipleri ve aktif kapsam özeti

**Açıklama:** Birden fazla filtre etkin olduğunda kullanıcı listenin neden daraldığını ve hangi kapsamda üretim yapacağını tek bakışta anlamalı.

**Kabul kriterleri:**

- Aktif filtreler araç çubuğunun altında Polaris chip/badge biçiminde listelenir.
- Her çip tek başına kaldırılabilir.
- “Tüm filtreleri temizle” aksiyonu yalnızca en az bir filtre varken görünür.
- Üretim modalı aktif filtre kapsamını ve sonuç sayısını özetler.
- URL’den açılan filtreli sayfa aynı çipleri üretir.

**Durum:** Tamamlandı

### 72. Sekmeler arası geçiş ve veri tazeliği geri bildirimi

**Açıklama:** Sekme değişiminde verinin yeniden yüklenip yüklenmediği ve mevcut seçimin korunup korunmadığı açıkça anlaşılmalı.

**Kabul kriterleri:**

- Sekme geçişinde kısa ve layout sıçraması yaratmayan bir loading durumu bulunur.
- Her sekmenin son yenilenme zamanı ayrı tutulur.
- Başka sekmede yapılan üretim sonrası ilgili sekmede yenileme gerektiği bildirilir.
- Kullanıcı yenilemeden önce düzenlenmemiş taslaklarını kaybetmez.
- Geri/ileri navigasyonda aktif sekme, filtreler ve seçim kapsamı tutarlı geri yüklenir.

**Durum:** Tamamlandı

### 6. Dashboard kişiselleştirilebilir özet kartları

**Açıklama:** Dashboard kartları kullanıcı tarafından gösterilip gizlenebilmeli ve önemli SEO metrikleri öne alınabilmeli.

**Kabul kriterleri:**

- Kart görünürlüğü ayarlardan değiştirilebilir.
- Tercihler mağaza bazında kalıcıdır.
- Varsayılan görünüm yeni kullanıcı için anlaşılır kalır.
- Kartlar mobil genişlikte taşmaz.

**Durum:** Tamamlandı

### 7. Dashboard metriklerinden doğrudan filtreli sayfalara geçiş

**Açıklama:** Dashboard'daki kritik, eksik ALT veya düşük skor metrikleri tıklandığında ilgili filtreler SEO Audit/SEO Tools ekranına aktarılmalı.

**Kabul kriterleri:**

- Kart ve metrikler tıklanabilir olur.
- Hedef ekran filtreleri URL üzerinden taşır.
- Geri dönüşte filtre durumu korunur.
- Sonuç yoksa açıklayıcı boş durum gösterilir.

**Durum:** Tamamlandı

### 8. Proje genelinde birleşik arama ve hızlı aksiyonlar

**Açıklama:** Ürün, görsel, blog ve üretim geçmişi arasında tek arama alanından hızlıca gezinme sağlanmalı.

**Kabul kriterleri:**

- Arama sonuçları kaynak türüyle gruplanır.
- Ürün adı, blog başlığı ve job ID aranabilir.
- Sonuç seçildiğinde doğru detay ekranı açılır.
- Boş ve hata durumları eyleme dönüştürülür.

**Durum:** Tamamlandı

### 9. Proje genelinde yükleme, boş ve hata durumları standardı

**Açıklama:** Tüm ekranlarda aynı skeleton, hata banner'ı, tekrar dene ve yardım aksiyonları kullanılmalı.

**Kabul kriterleri:**

- Her ana ekran yükleme sırasında skeleton gösterir.
- API hatalarında teknik hata yerine açıklayıcı mesaj görünür.
- En az bir kurtarma aksiyonu bulunur.
- Boş durumlarda ilgili sonraki adım önerilir.

**Durum:** Tamamlandı

### 10. Proje genelinde erişilebilirlik ve klavye akışı

**Açıklama:** Formlar, tablolar, modallar ve aksiyonlar klavye ve ekran okuyucu kullanımına uygun hale getirilmeli.

**Kabul kriterleri:**

- Tüm ikon butonlarında erişilebilir etiket bulunur.
- Modal açıldığında odak doğru alana taşınır ve kapanınca geri döner.
- Tablo satırları klavye ile erişilebilir olur.
- Renk tek başına durum göstergesi olarak kullanılmaz.

**Durum:** Tamamlandı

### 11. Proje genelinde mobil ve dar ekran düzeni

**Açıklama:** Dashboard, SEO Audit, SEO Tools ve Generation History dar ekranlarda kart/tablo dönüşümüyle kullanılabilir olmalı.

**Kabul kriterleri:**

- Yatay kaydırma gerektirmeyen mobil görünüm sağlanır.
- Sticky aksiyonlar dar ekranlarda taşmaz.
- Tablo satırları gerektiğinde kart düzenine geçer.
- Birincil aksiyonlar görünür ve erişilebilir kalır.

**Durum:** Tamamlandı

### 12. Merkezi çeviri kapsamının tamamlanması

**Açıklama:** Tüm kullanıcıya görünen metinler merkezi çeviri sistemine taşınmalı ve Shopify admin diliyle uyumlu olmalı.

**Kabul kriterleri:**

- Ekranlarda sabit kullanıcı metni kalmaz.
- Türkçe ve İngilizce ana akışlar eksiksizdir.
- Hata, boş durum ve modal metinleri de çevrilir.
- Dil değişiminde URL ve form durumu korunur.

**Durum:** Tamamlandı

### 13. Generation History gelişmiş filtreleri

**Açıklama:** Job geçmişi tarih, işlem türü, durum, plan ve hata türüne göre filtrelenebilmeli.

**Kabul kriterleri:**

- Filtreler URL'de kalıcıdır.
- Başarısız job'lar tek tıkla listelenebilir.
- Filtrelenmiş sonuç sayısı görünür.
- Filtreler temizlenebilir.

**Durum:** Tamamlandı

### 14. Ayarlar için güvenli değişiklik önizlemesi

**Açıklama:** Dil, hedef kitle, ton ve üretim ayarları kaydedilmeden önce değişiklik özeti gösterilmeli.

**Kabul kriterleri:**

- Kaydedilmemiş değişiklikler açıkça belirtilir.
- Sayfadan ayrılma öncesi uyarı gösterilir.
- Kaydetme sonrası başarı mesajı görünür.
- Hata durumunda girilen değerler korunur.

**Durum:** Tamamlandı

### 15. İlk kullanım rehberinin davranışa göre kişiselleştirilmesi

**Açıklama:** Get Started ekranı mağazanın katalog durumuna göre en anlamlı ilk adımı önermeli.

**Kabul kriterleri:**

- Eksik metadata, ALT veya blog verisine göre öneri değişir.
- Kullanıcı tamamladığı adımı tekrar görmek zorunda kalmaz.
- İlerleme yüzdesi gerçek durumu yansıtır.
- Rehber istenirse yeniden açılabilir.

**Durum:** Tamamlandı

## Yeni UX sprint backlog'u

### 16. Dashboard birleşik arama alanının kullanılabilir hale getirilmesi

**Açıklama:** Dashboard'daki arama alanı üst kenara sıkışık görünmemeli ve kullanıcı alana tıklayarak doğrudan yazabilmeli. Mevcut modal açma davranışı korunurken, görünür arama alanı gerçek bir metin girişi veya açıkça odaklanabilir bir arama tetikleyicisi olarak çalışmalı.

**Kabul kriterleri:**

- Arama alanı üst çerçeveden yeterli dikey boşlukla ayrılır.
- Kullanıcı alanın kendisine tıklayıp klavye ile metin girebilir.
- Arama açıldığında odak ilk giriş alanına taşınır ve Escape ile geri dönülür.
- Cmd/Ctrl+K ve `/` kısayolları mevcut davranışı bozmadan çalışır.
- Türkçe ve İngilizce placeholder, erişilebilir etiket ve boş durum metinleri çevrilidir.

**Durum:** Tamamlandı

### 17. Dashboard hızlı aksiyonlar alanının dengeli yerleşimi

**Açıklama:** Hızlı aksiyonlar kartının sağındaki boş alan, bağlama göre önerilen işlem veya son işlem özetiyle değerlendirilmeli; kart tek sütunda gereksiz geniş görünmemeli.

**Kabul kriterleri:**

- Geniş ekranda hızlı aksiyonlar ve bağlamsal özet dengeli iki bölüme yerleşir.
- Sağ bölüm, işlem yoksa yarım boş kart gibi görünmek yerine açıklayıcı boş durum gösterir.
- Dar ekranlarda bölümler tek sütuna düzenli şekilde düşer.
- Birincil aksiyon yalnızca bir kez ve net öncelikle sunulur.
- Kart görünürlüğü özelleştirme tercihleriyle uyumlu kalır.

**Durum:** Tamamlandı

### 18. Başlangıç menü rotasının güvenilir navigasyonu

**Açıklama:** Menüdeki Başlangıç bağlantısı bazı bağlamlarda route error üretiyor. Link, mevcut Shopify host/shop/locale parametrelerini koruyarak geçerli onboarding rotasına yönlendirmeli; hata halinde kullanıcıya kurtarma seçenekleri sunulmalı.

**Kabul kriterleri:**

- Başlangıç bağlantısı embedded ve doğrudan uygulama açılışlarında çalışır.
- `shop`, `host`, `embedded` ve `locale` parametreleri kaybolmaz.
- Onboarding loader hatasında teknik stack trace yerine açıklayıcı hata durumu gösterilir.
- Dashboard'a dön ve tekrar dene aksiyonları bulunur.
- Rota, geçersiz veya eksik parametrelerde güvenli bir uygulama içi hedefe düşer.

**Durum:** Tamamlandı

### 19. SEO Tools ekranının merkezi çeviri kapsamına alınması

**Açıklama:** SEO Tools ekranındaki başlıklar, sekmeler, filtreler, hızlı seçimler, aksiyonlar, modal ve hata/boş durum metinleri admin diline uymalı. Ürün ve makale içeriğinin kendisi (meta title/description dahil) çevrilmemeli; yalnızca uygulama arayüzü çevrilmeli.

**Kabul kriterleri:**

- SEO Tools içinde kullanıcıya görünen sabit İngilizce metin kalmaz.
- Türkçe ve İngilizce çeviri anahtarları merkezi `i18n` sözlüğünden gelir.
- Ürün, blog ve meta içerik değerleri olduğu gibi gösterilir.
- Dil değişiminde aktif sekme, filtreler ve seçim durumu korunur.
- Hata mesajları ve üretim önizleme metinleri de çevrilidir.

**Durum:** Tamamlandı

### 20. SEO Tools seçim alanının bağlamsal aksiyon çubuğuna dönüştürülmesi

**Açıklama:** Seçim yapıldığında sayfanın üstünde kalıcı ve ağır görünen ayrı bir panel açmak yerine, IndexTable ile görsel olarak bütünleşen kompakt bir bağlamsal aksiyon çubuğu kullanılmalı.

**Kabul kriterleri:**

- Seçim yokken aksiyon çubuğu yer kaplamaz.
- Seçim olduğunda sayaç, temizle, hariç tut ve üret aksiyonları tek satırda görünür.
- Çubuk tablo başlığıyla hizalıdır; geniş ekranda gereksiz boşluk oluşturmaz.
- Dar ekranda aksiyonlar taşmadan gruplanır veya menüye alınır.
- Çubuk ekran okuyucuya seçili öğe sayısını duyurur.

**Durum:** Tamamlandı

### 21. SEO Tools filtrelerinin katmanlı ve keşfedilebilir hale getirilmesi

**Açıklama:** Ürün, görsel ve blog filtreleri aynı anda çok fazla alan açarak içerik yoğunluğunu artırıyor. Sık kullanılan filtreler görünür kalırken ileri filtreler tek bir Filters popover/drawer içinde gruplanmalı.

**Kabul kriterleri:**

- Her sekmede en fazla birkaç birincil filtre doğrudan görünür.
- İleri filtreler tek bir erişilebilir popover/drawer içinden yönetilir.
- Aktif filtreler chip olarak gösterilir ve tek tek kaldırılabilir.
- Filtreler URL ile senkron kalır ve geri/ileri navigasyonda korunur.
- Filtre paneli açıldığında ilk kontrol odaklanır.

**Durum:** Tamamlandı

### 22. SEO Tools sayfalar arası seçim sürekliliği

**Açıklama:** Kullanıcı birden fazla sayfaya yayılan ürünleri toplu seçebilmeli; sayfa değiştirince seçimlerin kaybolup kaybolmadığı açıkça anlaşılmalı.

**Kabul kriterleri:**

- Seçim durumu sayfa değişiminde korunur.
- “Bu sayfadakileri seç” ve “tüm filtrelenmiş sonuçları seç” ayrımı net görünür.
- Seçili toplam öğe sayısı ve mevcut sayfadaki sayı ayrı gösterilir.
- Üretim öncesi seçim kapsamı, sayfalama nedeniyle eksik kalmaz.
- Filtre değiştiğinde artık kapsamda olmayan öğeler için açıklayıcı uyarı ve temizleme seçeneği sunulur.

**Durum:** Tamamlandı

### 23. SEO Tools sekmelerinde bağlam ve ilerleme özeti

**Açıklama:** Ürünler, görseller ve blog sekmeleri arasında geçişte kullanıcının hangi işlem türünde ve hangi kapsamda olduğunu anlaması kolaylaştırılmalı.

**Kabul kriterleri:**

- Her sekme işlem türünü kısa açıklamayla belirtir.
- Sekme başlığında seçili öğe sayısı ve uygun olduğunda toplam sonuç sayısı görünür.
- Aktif sekme ve alt filtreler klavye/ekran okuyucu tarafından duyurulur.
- Sekmeye geçişte önceki sekmenin seçimleri yanlışlıkla üretime dahil edilmez.
- Sekme değişiminde kullanıcı konumu ve filtre durumu korunur.

**Durum:** Tamamlandı

### 24. SEO Tools boş ve hata durumlarında yönlendirilmiş kurtarma

**Açıklama:** Sonuç bulunmadığında veya veri kaynağı hata verdiğinde yalnızca metin göstermek yerine, kullanıcının bir sonraki adımı seçebilmesi sağlanmalı.

**Kabul kriterleri:**

- Görsel, blog ve ürün sekmelerinin her biri kendi bağlamına uygun boş durum gösterir.
- Filtreleri temizle, yeniden dene ve ilgili SEO ekranına git aksiyonları gerektiğinde görünür.
- Blog yetki/scope hataları teknik GraphQL ayrıntılarını kullanıcıya sızdırmaz.
- Hata durumunda mevcut arama ve filtre değerleri korunur.
- Kurtarma sonrası başarı veya yeni sonuç bilgisi duyurulur.

**Durum:** Tamamlandı

### 25. Dashboard tarama kapsamı ve yenileme geri bildirimi

**Açıklama:** Dashboard yalnızca son 100 ürünü taradığında bu kapsam daha görünür anlatılmalı; kullanıcı veriyi yenilemek veya tam denetime geçmek için net aksiyon görmeli.

**Kabul kriterleri:**

- Tarama kapsamı, son tarama zamanı ve kontrol edilen ürün sayısı ayrı ve okunabilir gösterilir.
- Kapsam sınırlıysa tam SEO Audit'e yönlendiren birincil aksiyon bulunur.
- Yenileme/yeniden tarama başladı, sürüyor ve tamamlandı durumları görünürdür.
- Yenileme sırasında çift gönderim engellenir.
- Sonuç güncellendiğinde ilgili metrikler ve son tarama zamanı birlikte yenilenir.

**Durum:** Tamamlandı

### 26. Dashboard hızlı aksiyonlarında görev ve plan bağlamı

**Açıklama:** Hızlı aksiyonlar mağazanın kurulum ve plan durumuna göre ilgili görevi öne çıkarmalı; erişilemeyen üretim aksiyonları kullanıcıyı hataya götürmemeli.

**Kabul kriterleri:**

- Kurulum tamamlanmadıysa Setup guide aksiyonu önceliklendirilir.
- Free plan kısıtlı üretim aksiyonlarında limit ve yükseltme açıklaması gösterilir.
- Pro özellikleri devre dışıysa buton tıklanınca hata sayfası yerine açıklayıcı yükseltme akışı açılır.
- Her aksiyon hedef ekrana doğru sekme ve locale parametreleriyle gider.
- Aksiyon kartı durum değişikliğinde otomatik olarak güncellenir.

**Durum:** Tamamlandı

### 27. SEO Tools üretim öncesi erişilebilir kapsam özeti

**Açıklama:** Üretim başlamadan önce seçimin kapsamı, hariç tutulan öğeler ve üretilecek alanlar daha okunabilir bir özet olarak sunulmalı; bu özet seçim aksiyon çubuğunu tekrar etmemeli.

**Kabul kriterleri:**

- Ürün/görsel/blog sayısı ve hariç tutulan öğe sayısı ayrı gösterilir.
- Üretilecek alanlar (ör. meta title, description veya ALT) açıkça listelenir.
- Free plan kalan hak ve tahmini süre mevcutsa özet içinde görünür.
- Kullanıcı özetten doğrudan seçim düzenlemeye dönebilir.
- Özet modal klavye odağı, kapatma ve hata duyuruları açısından erişilebilirdir.

**Durum:** Tamamlandı

## SEO Tools tablo UX backlog'u

### 28. Tablo sütun hiyerarşisinin sadeleştirilmesi

**Açıklama:** Ürün tablosunda ürün bilgisi, Shopify durumu, SEO durumu, skor ve metadata alanları aynı görsel ağırlıkta durmamalı. Birincil bilgi ürün adı ve SEO skoruna, ikincil bilgi ise durum ve metadata önizlemesine ayrılmalı.

**Kabul kriterleri:**

- Ürün adı ve SEO skoru ilk bakışta ayırt edilir.
- Shopify durumu ile SEO durumu görsel olarak birbirinden ayrılır.
- Meta title ve description sütunları ikincil hiyerarşide gösterilir.
- Sütun başlıkları kısa, tutarlı ve merkezi çeviri sisteminden gelir.
- Aynı satırda gereksiz tekrar eden bilgiler kaldırılır.

**Durum:** Tamamlandı

### 29. Tablo satır yoğunluğu ve dikey hizalama standardı

**Açıklama:** SEO Tools tablolarında satırlar farklı içerik uzunlukları nedeniyle düzensiz yüksekliklere ulaşıyor. Ürün, görsel ve blog tabloları ortak bir satır ritmine sahip olmalı.

**Kabul kriterleri:**

- Satır içi içerikler üst/orta hizalama kuralına göre tutarlı görünür.
- Uzun metadata metinleri satır yüksekliğini sınırsız büyütmez.
- Thumbnail, badge ve aksiyonlar aynı dikey eksende hizalanır.
- Ürün, görsel ve blog tablolarında benzer içerik yoğunluğu korunur.
- Hover ve seçili satır durumları satır sınırlarını net biçimde gösterir.

**Durum:** Tamamlandı

### 30. Responsive tablo görünümünün kart düzenine dönüşmesi

**Açıklama:** Geniş tablo yapısı dar ekranlarda yatay kaydırmaya bağımlı kalmamalı. Dar alanlarda her satır, kritik bilgileri koruyan okunabilir bir kart/stack düzenine dönüşmeli.

**Kabul kriterleri:**

- Ürün, görsel ve blog tabloları dar ekranda kullanılabilir kalır.
- Ürün adı, SEO skoru/durumu ve ana aksiyon ilk görünür alanda kalır.
- Metadata detayları ikincil açılır bölüm veya alt satırda gösterilir.
- Seçim kutusu ve satır aksiyonları erişilebilirliğini kaybetmez.
- Yatay kaydırma yalnızca ikincil içerik için gerektiğinde kullanılır.

**Durum:** Tamamlandı

### 31. Tablo başlığının ve seçim başlığının sabitlenmesi

**Açıklama:** Uzun listelerde kullanıcı aşağı kaydırdığında hangi sütunun ne anlama geldiğini ve kaç öğe seçtiğini kaybediyor. Tablo başlığı ile seçim bağlamı birlikte ve kontrollü şekilde görünür kalmalı.

**Kabul kriterleri:**

- Dikey kaydırmada tablo sütun başlıkları görünür kalır.
- Seçim çubuğu tablo başlığını kapatmaz veya içerikle çakışmaz.
- Sabit alan dar ekranlarda içerik yüksekliğini gereksiz artırmaz.
- Sticky davranış klavye ve ekran okuyucu akışını bozmaz.
- Seçim temizlendiğinde sabit seçim alanı tamamen kapanır.

**Durum:** Tamamlandı

### 32. Ürün satırlarında metadata önizleme ve karakter sayaçlarının düzenlenmesi

**Açıklama:** Meta title ve description alanları şu an uzun metin blokları olarak okunuyor. Önizleme, karakter sayısı ve eksiklik durumu tek bakışta anlaşılacak şekilde gruplanmalı.

**Kabul kriterleri:**

- Her metadata alanında değer, karakter sayısı ve durum birlikte gösterilir.
- 60/160 karakter sınırına yaklaşan değerler anlaşılır bir tonla belirtilir.
- Eksik değerler boşluk bırakmak yerine açıklayıcı placeholder/badge kullanır.
- Uzun metinler satır düzenini bozmadan kısaltılır.
- Satırdan önizleme/düzenleme aksiyonu kolayca bulunur.

**Durum:** Tamamlandı

### 33. Görsel tablosunda thumbnail ve ALT bilgisinin dengelenmesi

**Açıklama:** Görsel tablosunda thumbnail, ürün adı, mevcut ALT metni ve kalite durumu arasında daha belirgin bir görsel sıra kurulmalı.

**Kabul kriterleri:**

- Thumbnail sabit ölçüde ve kırpılmadan gösterilir.
- ALT metni yoksa durum badge’i ve açıklaması görünür.
- Uzun ALT metinleri kontrollü kısaltılır; tam metin önizleme ile erişilebilir olur.
- Görsel aksiyonu satırın en sağında tutarlı hizalanır.
- Kırık veya yüklenemeyen görsel için fallback görünümü bulunur.

**Durum:** Tamamlandı

### 34. Blog tablosunda içerik bağlamının satır hiyerarşisi

**Açıklama:** Blog makalesi satırlarında başlık, blog adı, yazar, yayın tarihi ve kelime sayısı birbirine karışıyor. Birincil başlık ve ikincil içerik bağlamı ayrıştırılmalı.

**Kabul kriterleri:**

- Makale başlığı satırın birincil metnidir.
- Blog adı, yazar ve yayın tarihi ikincil metin olarak gruplanır.
- Yayınlandı/taslak badge’i sabit bir sütunda görünür.
- Kelime sayısı, SEO durumunu gölgelemeyecek ölçekte gösterilir.
- Uzun başlıklar tablo genişliğini bozmaz.

**Durum:** Tamamlandı

### 35. Tablo aksiyonlarının görünürlük ve hedef alan standardı

**Açıklama:** Improve/preview, Preview ve üretim aksiyonları farklı satırlarda farklı konumlarda görünüyor. Aksiyonların hedef alanı, metni ve önceliği standartlaştırılmalı.

**Kabul kriterleri:**

- Her satırda tek bir birincil aksiyon bulunur.
- İkincil aksiyonlar aynı konumda veya overflow menüsünde gruplanır.
- Aksiyon butonlarının tıklanabilir alanı erişilebilir minimumdadır.
- Hover, focus ve disabled durumları görünürdür.
- Aksiyon metinleri aktif sekmenin içerik türünü açıkça belirtir.

**Durum:** Tamamlandı

### 36. Tablo seçili, odaklanmış ve hata alanı görsel standardı

**Açıklama:** Seçili satır, klavye odağı ve satır bazlı hata durumu birbirinden ayırt edilebilir olmalı; yalnızca arka plan rengiyle anlam verilmemeli.

**Kabul kriterleri:**

- Seçili satırda checkbox, sınır ve metin durumları birlikte görünür.
- Klavye odağı belirgin bir outline ile gösterilir.
- Hatalı satırda ikon veya açıklayıcı metin bulunur.
- Renk körlüğünde durum ayrımı korunur.
- Satır durumu ekran okuyucuya anlamlı bir label ile aktarılır.

**Durum:** Tamamlandı

### 37. Tablo yükleme iskeletinin gerçek satır yapısına uyarlanması

**Açıklama:** Veri yüklenirken tablo alanı boş kalmamalı veya sonradan sıçramamalı. Ürün, görsel ve blog tablolarının gerçek sütun yapısını taklit eden skeleton satırları kullanılmalı.

**Kabul kriterleri:**

- Her sekmede en az üç gerçekçi skeleton satırı gösterilir.
- Skeleton sütun genişlikleri gerçek tabloyla uyumludur.
- Yükleme sırasında başlık, filtre ve sayfalama alanları yerini korur.
- Yenileme sırasında mevcut seçim ve tablo yüksekliği gereksiz yere sıfırlanmaz.
- Yükleme durumu ekran okuyucuya duyurulur.

**Durum:** Tamamlandı

### 38. Tablo boş durumunun yerleşim ve eylem standardı

**Açıklama:** Sonuç olmadığında boş alanın ortasında yalnızca bir mesaj görünmemeli; tablo bağlamı korunmalı ve eylemler tablo başlığıyla uyumlu sunulmalı.

**Kabul kriterleri:**

- Ürün, görsel ve blog sekmeleri farklı boş durum açıklamalarına sahiptir.
- Boş durum tablo genişliğini ve başlık yapısını bozmaz.
- Filtreleri temizle, yeni arama ve ilgili ekrana git aksiyonları uygun sıradadır.
- Boş durum ile veri hatası görsel olarak karıştırılmaz.
- Boş durum metinleri merkezi çeviri sisteminden gelir.

**Durum:** Tamamlandı

### 39. Sayfalama altbilgisinin tabloyla bütünleştirilmesi

**Açıklama:** Sonuç aralığı, satır sayısı seçimi ve ileri/geri düğmeleri şu an ayrı bir alt blok gibi duruyor. Sayfalama, tablonun doğal altbilgisi olarak hizalanmalı.

**Kabul kriterleri:**

- Sonuç aralığı ve sayfa başına satır seçimi aynı bilgi grubunda görünür.
- İleri/geri aksiyonları tablo genişliğiyle hizalanır.
- İlk/son sayfa durumları açıkça disabled olur.
- Filtre veya sıralama değişiminde sayfa numarası güvenli biçimde sıfırlanır.
- Seçim sayısı ile sayfalama sonucu birbirine karıştırılmaz.

**Durum:** Tamamlandı

### 40. Tablo görünüm tercihlerinin mağaza bazında saklanması

**Açıklama:** Kullanıcı kendi çalışma biçimine göre satır yoğunluğu, sütun görünürlüğü ve varsayılan sekme tercihini ayarlayabilmeli.

**Kabul kriterleri:**

- Görünüm ayarları tek bir tablo tercihleri menüsünden yönetilir.
- Tercihler mağaza bazında kalıcı olarak saklanır.
- Varsayılan görünümü geri yükleme seçeneği bulunur.
- Tercihler ürün, görsel ve blog tablolarında birbirini bozmaz.
- Mobil görünüm, masaüstü tercihleriyle çakıştığında güvenli varsayılanı kullanır.

**Durum:** Tamamlandı

## SEO Tools sıfırdan Polaris yeniden yapım yol haritası

Bu plan, mevcut SEO Tools tablo ekranını kaldırıp ürünler, görseller ve blog yazıları için baştan tasarlanmış, yalnızca Shopify Polaris bileşenleriyle çalışan tek bir üretim çalışma alanı oluşturur.

### 42. Eski tablo ekranının güvenli şekilde kaldırılması

**Açıklama:** Mevcut tablo, seçim ve üretim arayüzü kaldırılacak; yeni ekran için boş bir Polaris sayfa iskeleti hazırlanacak.

**Kabul kriterleri:**

- Eski ürün, görsel ve blog tablo markup'ı yeni çalışma alanında kullanılmaz.
- Eski tabloya ait seçim, filtre ve sticky toolbar state'leri yeni ekrana taşınmaz.
- Sayfa Page, Layout, Card, BlockStack ve InlineStack ile boş ama çalışır bir iskelet sunar.
- Mevcut route, locale, billing ve yetkilendirme bağlamı korunur.
- Kullanıcı veri kaybı yaşamadan yeni ekrana geçebilir.

**Durum:** Tamamlandı

### 43. İçerik türü sekme mimarisi

**Açıklama:** Ürünler, görseller ve blog yazıları üç ayrı Polaris sekmesinde bağımsız çalışma alanları olarak listelenecek.

**Kabul kriterleri:**

- Ürünler, Görseller ve Blog yazıları sekmeleri Tabs ile gösterilir.
- Aktif sekme URL/state ile tek kaynaktan yönetilir.
- Sekme değişiminde önceki sekmenin seçimi ve üretim formu yanlışlıkla diğer türe taşınmaz.
- Her sekmenin başlığı, kısa açıklaması ve öğe sayısı görünür.
- Sekme etiketleri merkezi çeviri sisteminden gelir.

**Durum:** Tamamlandı

### 44. Polaris kaynak listesi ve satır bileşenleri

**Açıklama:** Her sekmenin verisi tablo yerine Polaris ResourceList/ResourceItem veya uygun Polaris liste bileşimiyle yeniden sunulacak.

**Kabul kriterleri:**

- Ürün satırı ürün adı, thumbnail, SEO durumu ve skorunu gösterir.
- Görsel satırı thumbnail, ürün bağlamı ve ALT durumunu gösterir.
- Blog satırı başlık, blog adı, yayın durumu ve SEO durumunu gösterir.
- Her satırda sabit kimlik, erişilebilir etiket ve tek bir birincil aksiyon bulunur.
- Ham tablo, özel grid CSS'i ve sekmeye özel satır markup'ı kullanılmaz.

**Durum:** Tamamlandı

### 45. İçerik türüne göre seçim modeli

**Açıklama:** Seçimler veri türüne göre tamamen ayrıştırılacak; ürün, görsel ve blog seçimleri birbirini etkilemeyecek.

**Kabul kriterleri:**

- Ürün seçimi yalnızca ürün ID'lerini tutar.
- Görsel seçimi yalnızca medya ID'lerini tutar.
- Blog seçimi yalnızca makale ID'lerini tutar.
- Sekme değişiminde yanlış türün toplu aksiyonları görünmez.
- Seçim sayısı ve seçim temizleme aksiyonu her sekmede doğru çalışır.
- Sayfalama veya yenileme sırasında seçili ID'ler güvenli biçimde korunur.

**Durum:** Tamamlandı

### 46. Ürün SEO üretim akışı

**Açıklama:** Ürün seçildiğinde yalnızca ürün SEO alanlarına odaklanan Polaris üretim formu açılacak.

**Kabul kriterleri:**

- Kullanıcı title, description veya ikisini seçebilir.
- Seçili ürün sayısı ve üretilecek alanlar form içinde açıkça görünür.
- Üretim öncesi Free plan limiti, tahmini süre ve kapsam gösterilir.
- Üretim tamamlanınca ilerleme ve Generation History bağlantısı görünür.
- Geçersiz veya boş seçimde üretim aksiyonu devre dışıdır.

**Durum:** Tamamlandı

### 47. Görsel ALT üretim akışı

**Açıklama:** Görsel seçildiğinde yalnızca ALT text üretimine ait Polaris önizleme ve onay akışı açılacak.

**Kabul kriterleri:**

- Seçili görseller thumbnail ve mevcut ALT ile listelenir.
- Üretilecek ALT metinlerinin önizlemesi üretim öncesi gösterilir.
- Ürün SEO title/description alanları bu akışta görünmez.
- ALT eksikliği, kalite uyarısı ve üretim durumu ayrı gösterilir.
- Başarılı/başarısız medya sonuçları işlem özetinde ayrıştırılır.

**Durum:** Tamamlandı

### 48. Blog SEO üretim akışı

**Açıklama:** Blog yazısı seçildiğinde title ve description üretimi için içerik bağlamını koruyan Polaris formu açılacak.

**Kabul kriterleri:**

- Seçili yazılar başlık, blog, yazar ve yayın durumu ile listelenir.
- Title ve description alanları ayrı ayrı veya birlikte seçilebilir.
- Blog içeriği bağlamı önizleme ve üretim kapsamına dahil edilir.
- Pro/Free plan kısıtları üretim öncesi açıklanır.
- Üretim sonuçları yazı bazında Generation History'de izlenebilir.

**Durum:** Tamamlandı

### 49. Ortak üretim önizleme ve onay modalı

**Açıklama:** Üç içerik türü için aynı Polaris Modal sözleşmesi kullanılacak; yalnızca içerik türüne özgü alanlar değişecek.

**Kabul kriterleri:**

- Modal başlığı ve kapsam özeti aktif içerik türünü belirtir.
- Seçili öğeler, üretilecek alanlar, limit tüketimi ve tahmini süre görünür.
- Kullanıcı üretimden önce seçimi düzenleyebilir veya vazgeçebilir.
- Modal klavye odağı, kapatma ve hata duyuruları açısından erişilebilirdir.
- Aynı anda yalnızca bir üretim modalı açık olabilir.

**Durum:** Tamamlandı

### 50. Polaris işlem durumu, sonuç ve geçmiş bağlantısı

**Açıklama:** Uzun üretimler redirect yerine Polaris ilerleme ve sonuç durumlarıyla takip edilecek.

**Kabul kriterleri:**

- İşlenen, başarılı, başarısız ve atlanan öğe sayıları gösterilir.
- İlerleme çubuğu ve işlem durumu canlı güncellenir.
- Başarısız öğeler için tekrar dene veya ayrıntıları gör aksiyonu bulunur.
- Generation History'ye açık birincil bağlantı vardır.
- İşlem bittiğinde ilgili sekmenin seçim state'i güvenli biçimde temizlenir.

**Durum:** Tamamlandı

### 51. Boş, hata, yükleme ve erişilebilirlik standardı

**Açıklama:** Yeni çalışma alanının tüm sekmeleri Polaris durum bileşenleriyle aynı kullanıcı geri bildirim sözleşmesini kullanacak.

**Kabul kriterleri:**

- Her sekmede Polaris EmptyState, skeleton/loading ve error görünümü bulunur.
- Boş durumda filtreleri temizle, yenile ve ilgili aksiyonlar sunulur.
- Hata mesajları teknik detay yerine anlaşılır açıklama ve tekrar dene aksiyonu içerir.
- Klavye odağı, checkbox etiketleri ve ekran okuyucu duyuruları tamamlanır.
- Lint, typecheck, test, build ve responsive kontrol başarıyla tamamlanır.

**Durum:** Tamamlandı

### 52. Eski ekranla davranış eşdeğerliği ve geçiş doğrulaması

**Açıklama:** Yeni ekran canlıya alınmadan önce mevcut üretim backend'i ve billing kurallarıyla davranış eşdeğerliği doğrulanacak.

**Kabul kriterleri:**

- Ürün title/description, görsel ALT ve blog title/description üretimleri doğru job türlerine gider.
- Free/Pro limit ve yetkilendirme kuralları korunur.
- Generation History kayıtları yeni akıştan eksiksiz oluşur.
- Shopify Admin locale ve embedded parametreleri korunur.
- Production smoke testleri tamamlanmadan eski akış kaldırılmaz.

**Durum:** Tamamlandı

## SEO Tools ikinci UX iyileştirme dalgası

Bu maddeler, Polaris çalışma alanının temel yeniden yapımından sonra keşfedilen keşif, liste yönetimi, içerik bağlamı ve mobil kullanım iyileştirmelerini kapsar. 44–52 arasındaki temel bileşen ve üretim akışlarını tekrar etmez.

### 53. Sekmeye özel arama ve filtre araç çubuğu

**Açıklama:** SEO Tools ekranında arama ve filtreler şu an kullanıcıya yeterince görünür ve bağlama duyarlı bir keşif alanı sunmuyor. Her sekmenin içerik türüne göre sade bir Polaris filtre araç çubuğu olmalı.

**Kabul kriterleri:**

- Ürünlerde ürün adı, durum, SEO skoru ve metadata eksikliği filtrelenebilir.
- Görsellerde ürün adı, ALT durumu ve kalite durumu filtrelenebilir.
- Blog yazılarında başlık, blog, yayın durumu ve SEO durumu filtrelenebilir.
- Aktif filtre sayısı, filtreleri temizle aksiyonu ve sonuç sayısı birlikte görünür.
- Filtre ve arama state'i URL ile senkronize edilir; yenileme ve geri/ileri navigasyonda korunur.

**Durum:** Tamamlandı

### 54. Liste sayfalaması ve seçim kapsamı göstergesi

**Açıklama:** Büyük kataloglarda kullanıcı hangi aralıkta olduğunu ve seçimin yalnızca mevcut sayfayı mı yoksa tüm sonucu mu kapsadığını açıkça görebilmeli.

**Kabul kriterleri:**

- Her sekmede toplam sonuç, mevcut aralık ve sayfa kontrolleri görünür.
- “Bu sayfadakileri seç” ve “tüm sonuçları seç” ayrımı net biçimde sunulur.
- Sayfa değişiminde seçili ID’ler kaybolmaz ve seçimin kapsamı görünür kalır.
- Filtre değişiminde sayfa güvenli şekilde ilk sayfaya döner.
- Sonuç yoksa sayfalama alanı gereksiz yere gösterilmez.

**Durum:** Tamamlandı

### 55. Ürün satırında SEO kalite özeti ve önizleme

**Açıklama:** Ürün satırı yalnızca başlık ve tek bir meta alanı gösteriyor. Kullanıcı üretim yapmadan önce title/description kalitesini, karakter sınırlarını ve arama sonucu görünümünü hızlıca anlayabilmeli.

**Kabul kriterleri:**

- Meta title ve description karakter sayıları ayrı ayrı gösterilir.
- Eksik, kısa, uzun ve tamamlanmış durumları Polaris Badge ile ayrıştırılır.
- Satırdan açılan önizleme Polaris Popover veya Modal içinde Google snippet benzeri görünüm sunar.
- Önizleme, gerçek mevcut değerleri gösterir; üretilecek değerlerle karıştırılmaz.
- Satır aksiyonu seçimi kaybetmeden çalışır.

**Durum:** Tamamlandı

### 56. Görsel listesinde hızlı görsel inceleme

**Açıklama:** Görsellerde thumbnail ve ALT durumu var, ancak görselin kendisini doğrulamak ve sorunlu görselleri ayırt etmek için yeterli bağlam yok.

**Kabul kriterleri:**

- Thumbnail tıklanınca Polaris Modal içinde daha büyük önizleme açılır.
- Ürün adı, dosya/medya kimliği, ölçüler ve mevcut ALT metni birlikte gösterilir.
- ALT durumu eksik, inceleme gerekli ve iyi olarak açıklanır.
- Kırık veya yüklenemeyen görsel için tekrar dene ve ürünü aç aksiyonları bulunur.
- Büyük görseller lazy-load edilir ve liste performansı korunur.

**Durum:** Tamamlandı

### 57. Blog satırında içerik bağlamı ve SEO skoru

**Açıklama:** Blog satırları başlık ve yazarla sınırlı kaldığında üretim kapsamını değerlendirmek zorlaşıyor. İçeriğin yayın ve SEO bağlamı aynı satırda taranabilir olmalı.

**Kabul kriterleri:**

- Blog adı, yazar, yayın tarihi ve kelime sayısı görünür.
- Title/description doluluk durumu ve SEO skoru ayrı Badge’lerle gösterilir.
- Taslak ve yayınlanmış içerik görsel olarak net ayrılır.
- Uzun başlıklar taşma yapmadan kısaltılır ve tam metin erişilebilir kalır.
- Satırdan blog yazısını Shopify Admin’de açma aksiyonu bulunur.

**Durum:** Tamamlandı

### 58. Üretim öncesi tek tek hariç bırakma ve seçim özeti

**Açıklama:** Toplu üretim modalı seçili öğe sayısını gösteriyor ancak kapsamı düzenlemek için seçilen öğeleri tek tek hariç bırakma deneyimi güçlendirilmeli.

**Kabul kriterleri:**

- Modal seçili öğeleri içerik türüne uygun kısa satırlar halinde listeler.
- Her satırda “hariç bırak” aksiyonu bulunur ve toplam anında güncellenir.
- Hariç bırakılan öğe geri eklenebilir.
- Üretim butonu kalan kapsam ve limit durumuna göre yeniden değerlendirilir.
- Modal kapanıp açıldığında geçici hariç bırakma state’i güvenli biçimde korunur.

**Durum:** Tamamlandı

### 59. Kaydedilebilir filtre görünümleri ve varsayılan çalışma alanı

**Açıklama:** Tekrarlanan SEO operasyonlarında kullanıcı aynı filtreleri yeniden kurmak zorunda kalmamalı. Sekme bazında kaydedilmiş görünümler sunulmalı.

**Kabul kriterleri:**

- Kullanıcı aktif arama, filtre, sıralama ve sayfa boyutunu görünüm olarak kaydedebilir.
- Görünümler mağaza bazında saklanır ve yalnızca ilgili sekmede görünür.
- Varsayılan görünüm seçilebilir, yeniden adlandırılabilir ve silinebilir.
- Kaydedilmiş görünüm URL ile paylaşılabilir veya geri yüklenebilir.
- Kayıt başarısızlığında mevcut liste state’i kaybolmaz.

**Durum:** Tamamlandı

### 60. Mobil ve dar ekran liste düzeni

**Açıklama:** Ürün, görsel ve blog satırları geniş ekran bilgisine göre yoğun. Dar ekranlarda öncelikli bilgi korunmalı ve ikincil alanlar açılır ayrıntıya taşınmalı.

**Kabul kriterleri:**

- 768px altındaki genişliklerde satırlar yatay taşma oluşturmaz.
- Birincil bilgi başlık/thumbnail/durum olarak korunur.
- İkincil metadata “ayrıntıları göster” ile açılır.
- Seçim ve toplu aksiyonlar dokunmatik hedef ölçülerini korur.
- Modal ve filtre araç çubuğu dar ekranlarda tam kullanılabilir olur.

**Durum:** Tamamlandı

### 61. Üretim sonuçlarının sekme içi geri bildirimi

**Açıklama:** Üretim tamamlandığında kullanıcı yalnızca geçmiş sayfasına gitmeye yönlendirilmemeli; hangi sekmede neyin değiştiğini mevcut çalışma alanında da anlamalı.

**Kabul kriterleri:**

- Başarı, kısmi başarı ve hata durumları Polaris Banner/Toast ile ayrıştırılır.
- Sonuç özeti içerik türüne göre güncellenen alanları gösterir.
- Başarısız öğeler filtrelenmiş bir liste görünümünde açılabilir.
- “Tekrar dene” yalnızca başarısız öğeleri hedefler.
- Kullanıcı sekmede kalmaya veya Generation History’ye gitmeye açıkça karar verebilir.

**Durum:** Tamamlandı

### 62. Klavye, ekran okuyucu ve odak akışı iyileştirmesi

**Açıklama:** Büyük listelerde yalnızca fareyle kullanım verimli değil. Seçim, filtreleme, modal ve üretim sonuçları klavye ile izlenebilir bir akış sunmalı.

**Kabul kriterleri:**

- Sekmeler, filtreler, seçim kutuları ve toplu aksiyonlar mantıklı tab sırasına sahiptir.
- Seçim değişikliği ekran okuyucuya öğe ve toplam sayı ile duyurulur.
- Modal açıldığında odak modal içine alınır ve kapandığında tetikleyiciye döner.
- Hata, başarı ve ilerleme mesajları uygun ARIA canlı bölgeleriyle duyurulur.
- WCAG AA kontrast ve görünür focus göstergeleri korunur.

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
