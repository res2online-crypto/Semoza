# Semoza

Gaziantep içi aynı gün teslimatlı çiçek e-ticaret sitesi. Şu an: ana sayfa, listeleme, ürün detayı ve üyelik (5. aşama).
Ürünler ve fiyatlar örnektir; satış, sepet, üyelik ve ödeme henüz yoktur.

    npm install
    npm run dev        # geliştirme
    npm test           # kontroller
    npm run build      # yayın derlemesi (out klasörü)
    npm run yayin      # Cloudflare'a yayınla
    npm run onizleme   # preview/semoza.html

## 6. aşama: sepet ve sipariş
- Teslimat günü/saati ürün sayfasında seçilir (`lib/teslimat.ts`, saatler örnektir).
- Üyeliksiz sipariş açık. Fiyat veritabanında yeniden hesaplanır (`supabase/migrations/003_siparis.sql`).
- Ürün veya fiyat değişirse `node scripts/katalog-sql.mjs` çıktısı veritabanına da uygulanmalıdır.
- Siparişler deneme olarak kaydedilir; ödeme alınmaz.
