# Semoza

Gaziantep içi aynı gün teslimatlı çiçek e-ticaret sitesi. Şu an: ana sayfa, listeleme, ürün detayı ve üyelik (5. aşama).
Ürünler ve fiyatlar örnektir; satış, sepet, üyelik ve ödeme henüz yoktur.

    npm install
    npm run dev        # geliştirme
    npm test           # kontroller
    npm run build      # yayın derlemesi (out klasörü)
    npm run yayin      # Cloudflare'a yayınla
    npm run onizleme   # preview/semoza.html

## Özellikler (28 Aralık 2026)
- Katalog, mahalleler, saat aralıkları, kampanyalar ve ayarlar veritabanından gelir; `/#yonetim` panelinden yönetilir.
- Teslimat kuralları `lib/teslimat.ts` ile `supabase/migrations/004_tum_ozellikler.sql` içinde aynıdır; biri değişirse diğeri de değişmeli.
- Kurye sayfası `/#kurye-<gizli>`, not yazdırma `/#yazdir-<sipariş no>`.
- `lib/veri.ts` yalnızca yedek/örnek listedir.
- Açık olmayanlar: ödeme, SMS/otomatik WhatsApp/e-posta bildirimi, yapay zekâ destek (ücretli servis gerektirir).
