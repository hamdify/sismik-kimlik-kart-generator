# Sismik Kimlik — Veri Seti ve Denetim

İTÜ Mimari Tasarımda Bilişim YL · Özel Konular dersi final projesi
Tek kişilik proje · İstanbul, 2026

---

## Araştırma Sorusu

> **Düşük maliyetli ve açık veriyle, bir yapının sismik davranışı bina ölçeğinde — şehir/bölge genellemesi yapmadan — karakterize edilebilir mi?**

Mevcut deprem risk haritaları şehir veya ilçe ölçeğinde çalışır; aynı mahalledeki iki bina aynı renge boyanır. Bu proje, açık kaynaklardan toplanan deprem kataloğunu (AFAD + Kandilli), zemin verisini (USGS Vs30) ve düşük maliyetli bir sensörle (Arduino + MPU6050) ölçülen bina doğal periyodunu birleştirerek *tek bir yapıya* özgü bir **sismik kimlik kartı** üretir.

Bu depo, o pipeline'ın **veri ekseni**ne odaklanır: birleşik deprem kataloğunun üretilmesi, temizlenmesi ve denetlenmesi.

---

## Veri Seti — Kısa Tanım

`dataset.pkl` — AFAD ve Kandilli kaynaklarından derlenmiş, birleştirilmiş ve denetlenmiş deprem kataloğu.

| Özellik | Değer |
|---|---|
| Toplam kayıt | **3.437** |
| Sütun sayısı | 7 |
| Tarih aralığı | 2025-04-29 — 2026-04-29 (≈1 yıl) |
| Kaynak dağılımı | AFAD 2.937 · Kandilli 500 |
| Coğrafi kapsam | Türkiye geneli + Ege/Girit/Yunanistan (enlem 34.67–41.61, boylam 22.92–43.87) |

**Sütunlar:** `tarih_saat`, `enlem`, `boylam`, `derinlik_km`, `buyukluk`, `yer`, `kaynak`
(Tam tanımlar için `dataDictionary.json`.)

---

## Veri Toplama Süreci

İki bağımsız açık kaynak ayrı notebook'larda toplandı, sonra tek formata getirilip birleştirildi:

1. **AFAD** — `apiv2/event/filter` uç noktası üzerinden JSON katalog çekildi (`01_scraping.ipynb`).
2. **Kandilli (BÜ KRDAE)** — `sondepremler.asp` sayfası `windows-1254` kodlamasıyla çekilip BeautifulSoup ile `<pre>` bloğundan regex tabanlı sabit-genişlik ayrıştırma yapıldı. Sayfa yalnızca son ~500 olayı verdiği için kayıt sayısı 500'de sınırlıdır.
3. **Birleştirme** — Her iki kaynak ortak sütunlara (`tarih_saat, enlem, boylam, derinlik_km, buyukluk, yer`) indirgendi, `kaynak` etiketi eklendi. Birincil `buyukluk` sütunu **Mw > ML > MD** önceliğiyle türetildi.

---

## Veri Temizleme Adımları

- Tarih/saat alanı tek `tarih_saat` (datetime) sütununa dönüştürüldü.
- Magnitüd ölçekleri Mw > ML > MD önceliğiyle tek sütuna birleştirildi.
- `(tarih_saat + enlem + boylam)` üçlüsü üzerinden tekilleştirme uygulandı (birleştirme adımında).
- Kayıtlar tarihe göre (en yeni üstte) sıralandı.

> **İlke:** Asıl temizleme/küratörlük toplama notebook'larında yapıldı. Bu denetim, veri setinin bu işlemleri geçtiğini **doğrular** ve kalan veri-kalitesi sınırlarını **belgeler**. Denetim bozucu bir silme/değiştirme yapmaz.

---

## Denetim Sonuçları

Tüm analizler `04_audit.ipynb` ile üretildi. Çıktı: `dataset.pkl` + aşağıdaki bulgular.

### 1. Tutarlılık (Consistency)
- Tüm 3.437 tarih başarıyla parse edildi; **parse hatası yok**, gelecek tarihli kayıt yok.
- `kaynak` yalnızca iki geçerli değer içeriyor: `afad` (2.937), `kandilli` (500).
- Negatif derinlik **yok**, negatif/sıfır büyüklük **yok**.
- **Soft uyarı 1:** 12 kayıtta `derinlik_km = 0` — ölçülmüş değil, bildirilmemiş/varsayılan değer. Korundu, sözlükte işaretlendi.
- **Soft uyarı 2:** 98 kayıt Türkiye bbox'unun dışında (Girit, Yunanistan, Ege). Bunlar hata değil, gerçek bölgesel olaylar; projenin İstanbul kapsamı için downstream'de filtrelenebilir.

### 2. Eksik Veri (Missing Data)
- **Tüm sütunlarda %0 eksik.** 3.437/3.437 satır tam dolu.
- Sebep: birleştirme adımı yalnızca tüm temel alanları olan kayıtları tuttuğu için katalog eksiksiz.

### 3. Aykırı Değer (Outlier · IQR)
| Sütun | IQR sınırı | Aykırı sayısı |
|---|---|---|
| `buyukluk` | [0.40, 2.80] | 142 (%4.1) |
| `derinlik_km` | [3.93, 12.09] | 439 (%12.8) |

- **Kritik yorum:** Büyüklükte aykırı işaretlenen 142 kayıt, aslında ilgilendiğimiz **büyük/nadir depremler** (M2.8–5.0). Standart "aykırıları sil" yaklaşımı burada tam olarak yanlış olurdu — bu yüzden hiçbiri silinmedi.
- En büyük 5 olay: 2026-04-24 Girit (M5.0), 2025-10-02 Marmara (M5.0), 2026-04-28 Yunanistan (M4.9), 2026-04-27 Girit (M4.8), 2026-04-28 Yunanistan (M4.7).

### 4. Dağılım + İstatistik Özet

|  | enlem | boylam | derinlik_km | buyukluk |
|---|---|---|---|---|
| ortalama | 40.00 | 29.32 | 8.47 | 1.67 |
| std | 1.15 | 2.91 | 5.08 | 0.57 |
| min | 34.67 | 22.92 | 0.00 | 0.60 |
| %25 | 39.65 | 27.77 | 6.99 | 1.30 |
| medyan | 40.22 | 28.40 | 7.01 | 1.60 |
| %75 | 40.80 | 30.55 | 9.03 | 1.90 |
| max | 41.61 | 43.87 | 139.30 | 5.00 |

![Dağılımlar](figures/audit_distributions.png)
![Mekânsal dağılım](figures/audit_spatial.png)

### 5. Tekrar Eden Veri (Repeated)
- Tam satır duplicate: **0**
- Aynı (tarih_saat + enlem + boylam) duplicate: **0** (birleştirme tekilleştirmesi başarılı)
- Kaynaklar-arası olası aynı olay (≤60 sn & ≤10 km, farklı kaynak): **0**
- **Yorum:** İki kaynak birbirini *çakıştırmıyor* — birleşim bir **union**, çift kayıtlı bir reconciliation değil. AFAD geniş zaman aralığını, Kandilli yalnızca son ~500 olayı kapsıyor.

### 6. Yanlılık (Bias)
- **Kaynak yanlılığı:** AFAD ortalama büyüklük **1.61** (n=2.937), Kandilli **1.99** (n=500). Kandilli'nin 500-kayıt sınırı en güncel/dikkat çeken olayları öne çıkardığından dağılım yukarı kayık.
- **Magnitüd bütünlüğü (Mc):** Histogram M≈1.5'te tepe yapıp altında düşüyor. Bu, **Mc ≈ 1.5** anlamına gelir — bu büyüklüğün altındaki küçük depremler sistematik olarak eksik kaydedilmiş (klasik Gutenberg-Richter işareti). Katalog mikro-sismisite için güvenilir değil.
- **Zamansal yanlılık:** Aylık olay sayısı 35–753 arasında dalgalanıyor. Nisan 2026'daki **753** olaylık sıçrama olası bir artçı şok dizisini yansıtıyor — yani olaylar bağımsız örnekler değil, kümelenmiş.
- **Magnitüd tipi heterojenliği:** `buyukluk` sütunu Mw/ML/MD karışımıdır (kendi pipeline'ımızın yarattığı yanlılık). Farklı ölçekler arasında sistematik kayma olabilir.

---

## Anlatı, Hedef Kitle ve Tasarım

**Anlatı (narrative).** "Açık ve ucuz veriyle, şehir ölçeğinde değil bina ölçeğinde sismik karakterizasyon mümkün" — toplama → birleştirme → ürün (kimlik kartı) hattı boyunca anlatılır.

**Ana mesaj.** Risk tek bir renk değildir; her yapının kendine özgü bir "sismik kimliği" vardır ve bu, düşük maliyetli açık veriyle üretilebilir.

**Hedef kitle.** Mimarlar, şehir plancıları ve teknik okuryazarlığı orta düzey karar vericiler. Sismolog değil — bu yüzden görsel dil mühendislik denklemlerinden çok **mekânsal/sezgisel kodlamaya** dayanır (mimari arka plana uygun).

**Tasarım kararları.**
- Üç katmanlı broşür: (1) veri toplama + birleştirme pipeline'ı, (2) Vs30 + deprem coğrafyası, (3) sismik kimlik kartı.
- Statik broşürde arayüzün bir görüntüsü de yer alır — interaktif platformun varlığını basılı ortamda da göstermek için.
- Renk ve halka kodlaması okunabilirlik için sınırlı tutulur; jüri 4 dakikada hikâyeyi takip edebilmeli.

---

## Eleştirel Değerlendirme — Anlatının Ötesinde Ne Ortaya Çıktı

Denetim, orijinal anlatının dışında üç beklenmedik şey gösterdi:

1. **Girdi kataloğunun kendisi de çözünürlük sınırlıdır.** Derinlikteki ~7 km yığılması (medyan 7.01, Q1 6.99) AFAD'ın iyi kısıtlanamayan olaylarda derinliği varsayılan bir değere sabitlediğini gösteriyor. Bina ölçeğinde "kesinlik" iddia eden bir proje, beslendiği verinin bu yumuşaklığını dürüstçe kabul etmeli.
2. **"Aykırı değer" kavramı bu veri için terstir.** Standart temizleme, ilgilendiğimiz tam da o nadir büyük depremleri silerdi. Bu, alan bilgisinin istatistiksel otomasyonu ne zaman geçersiz kıldığının net bir örneği.
3. **İki kaynak birleşince zenginleşmiyor, yan yana duruyor.** Sıfır çakışma, birleştirmenin bir doğrulama (cross-validation) değil kapsam genişletme olduğunu ortaya koydu. Bu, gelecekte iki kaynağı *aynı olay* üzerinden eşleştirip magnitüd tutarlılığını ölçmek için bir açık kapı.

---

## Dosyalar

| Dosya | İçerik |
|---|---|
| `dataset.pkl` | Denetlenmiş birleşik katalog (3.437 kayıt) |
| `dataDictionary.json` | Tüm değişkenlerin tanımı ve tipi |
| `metadata.json` | Kaynak, kayıt sayısı, araştırma sorusu |
| `requirements.txt` | Python bağımlılıkları |
| `04_audit.ipynb` | Tüm denetimleri üreten Colab notebook'u |
| `figures/` | Dağılım ve mekânsal grafikler |
