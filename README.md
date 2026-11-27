# MASİF DEKORASYON – İş Takip

Çok projeli gelir-gider, müşteri tahsilatı, taşeron ve kasa takip uygulaması.
Telefon, tablet ve bilgisayarda çalışır; ana ekrana uygulama olarak eklenebilir (PWA).

- **Arayüz:** GitHub Pages (ücretsiz), saf HTML/CSS/JavaScript, derleme gerektirmez
- **Veritabanı, giriş ve canlı güncelleme:** Supabase (ücretsiz paket)
- **Güvenlik:** Her tabloda satır düzeyinde güvenlik (RLS). Giriş yapmayan hiçbir veriyi göremez.

## Dosyalar

| Dosya | Görevi |
|---|---|
| `index.html` | Uygulamanın giriş sayfası |
| `css/app.css` | Tasarım (lacivert, antrasit, beyaz, altın) |
| `js/app.js` | Ekranlar, formlar, raporlar, kullanıcı yönetimi |
| `js/hesap.js` | Finansal hesaplamalar (Excel mantığıyla aynı) |
| `js/config.js` | Supabase adresi ve herkese açık (publishable) anahtar |
| `manifest.webmanifest`, `sw.js`, `icons/` | Telefona uygulama olarak ekleme |
| `supabase/01_kurulum.sql` | Veritabanı tabloları, yetkiler, işlem günlüğü |
| `supabase/functions/kullanici-yonet/index.ts` | Yöneticinin uygulamadan kullanıcı eklemesi için sunucu fonksiyonu |

> Finansal kayıt içeren veri aktarım dosyaları bu depoya **konmaz**. Depo herkese açık olsa bile veriler yalnızca Supabase'de, giriş yapmış yetkili kullanıcılara açıktır.

## Hesaplama kuralları

- **Toplam alınan** = Gelir + Tahsilat
- **Toplam gider** = Tüm giderler (proje kasası + şahsi)
- **Proje kasasından ödenen** = Ödeme kaynağı "Proje Kasası" olan giderler
- **Kasada elde kalan** = Toplam alınan − Proje kasasından ödenen − Şahsi ödeme iadeleri
- **Kalan müşteri alacağı** = Sözleşme bedeli − Toplam alınan
- **Şahsi ödemelerden kalan alacak** = Şahsi ödemeler − Şahsi ödeme iadeleri (kişi bazında da izlenir)
- **Taşeron ödenen** = Taşerona bağlı tüm giderler (ödeme kaynağı fark etmez)
- **Taşeron kalan borcu** = Anlaşılan fiyat − Ödenen
- **Gerçekleşen kâr/zarar** = Toplam alınan − Toplam gider
- **Tahmini kâr/zarar** = Sözleşme bedeli − Toplam gider − Kalan taşeron borcu
- Şahsi ödeme iadesi gider değildir; gider ikinci kez yazılmaz.

## Kullanıcı yetkileri

| Yetki | Yapabilecekleri |
|---|---|
| Yönetici | Her şey; kullanıcı ekleme, yetki verme, proje silme, işlem günlüğü, yedekleme |
| Kayıt ekleme ve düzenleme | Proje, taşeron ve kayıt ekleme/düzenleme/silme (proje silemez) |
| Sadece görüntüleme | Yalnızca görüntüleme ve rapor alma |

Supabase'de oluşturulan ilk kullanıcı otomatik olarak yönetici olur.

## Güncelleme

Bir dosyayı değiştirdikten sonra GitHub'a yüklemek yeterlidir; GitHub Pages 1–2 dakika içinde yeni sürümü yayınlar.
Telefonlarda yeni sürümün hemen görünmesi için `sw.js` içindeki `SURUM` değerini artırın.
