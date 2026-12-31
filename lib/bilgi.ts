// Bilgi sayfaları. Yasal metinler panelden düzenlenir (Sayfalar).
export type BilgiSayfasi = { baslik: string; taslak?: boolean; bolumler: [string, string][] };

export const sorular: [string, string][] = [
  ["Aynı gün teslimat var mı?", "Evet. Son sipariş saatine kadar verilen siparişlerde, mahallenize uygun saat aralıkları gösterilir."],
  ["Teslimat ücretli mi?", "Hayır. Gaziantep içinde teslimat ücretsizdir."],
  ["90 dakikada teslimat nedir?", "Uygun ürün ve mahallelerde, gün içinde 90 dakika içinde teslimat seçeneği çıkar. Uygun değilse gösterilmez."],
  ["Nerelere teslimat yapıyorsunuz?", "Yalnızca Gaziantep içine. İlçe ve mahalle seçince teslimat yapılan yerleri görürsünüz."],
  ["İleri tarihe sipariş verebilir miyim?", "Evet. Ürün sayfasında günü ve saat aralığını seçebilirsiniz; doğum günü ve yıldönümü için önceden planlayabilirsiniz."],
  ["Adımı gizleyebilir miyim?", "Evet. Sipariş ekranında 'Adım alıcıdan gizlensin' kutusunu işaretleyin."],
  ["Siparişimi nasıl takip ederim?", "Sepetim > Sipariş takibi bölümünde sipariş numaranızı ve telefonunuzu yazın."],
  ["Üye olmadan sipariş verebilir miyim?", "Evet. Üye olursanız adres kaydı, sipariş geçmişi ve sadakat puanı da kullanırsınız."],
  ["Hediye mesajı ücretli mi?", "Hayır, ücretsizdir ve karta basılır."],
  ["Çelenk siparişi nasıl verilir?", "Çelenk ve ferforje ürünlerinde tek bir teslimat saati vardır; çelenk yazısını ürün sayfasında girersiniz."],
  ["İptal edebilir miyim?", "Hazırlık başlamadan bizimle iletişime geçin. Ayrıntılar İptal ve iade sayfasındadır."],
  ["Ödeme nasıl yapılır?", "Kartla ödeme henüz açık değildir."],
];

export const bilgiSayfalari: Record<string, BilgiSayfasi> = {
  sss: { baslik: "Sıkça sorulan sorular", bolumler: sorular },
  teslimat: { baslik: "Teslimat koşulları", bolumler: [
    ["Bölge", "Teslimat yalnızca Gaziantep içinde, sitede listelenen ilçe ve mahallelere kendi kuryemizle yapılır."],
    ["Ücret", "Teslimat ücretsizdir."],
    ["Zaman", "Teslimat, seçilen gün ve saat aralığında yapılır. Trafik ve hava koşulları gecikmeye yol açabilir; bu durumda bilgi verilir."],
    ["Alıcı bulunamazsa", "Alıcı aranır. Ulaşılamazsa gönderenle görüşülerek yeni bir teslimat zamanı veya teslim noktası belirlenir."],
  ] },
  iade: { baslik: "İptal ve iade koşulları", bolumler: [
    ["İptal", "Ürün hazırlanmaya başlamadan yapılan iptallerde ödemenin tamamı iade edilir."],
    ["Cayma hakkı", "Çiçek gibi çabuk bozulan ve kişiye özel hazırlanan ürünlerde, ilgili mevzuat uyarınca cayma hakkı kullanılamayabilir."],
    ["Kusurlu teslimat", "Hasarlı veya yanlış teslimatta aynı gün fotoğrafla birlikte bize ulaşın; yenisi gönderilir veya bedeli iade edilir."],
  ] },
  gizlilik: { baslik: "Gizlilik ve KVKK aydınlatma metni", bolumler: [
    ["Veri sorumlusu", "[ŞİRKET UNVANI], [ADRES], [VERGİ NUMARASI], [E-POSTA]."],
    ["İşlenen veriler", "Ad soyad, telefon, e-posta, teslimat adresi ve işaretlenen konum, hediye mesajı, yüklenen görsel, sipariş geçmişi; teslimat sırasında kurye konumu."],
    ["Amaç ve hukuki sebep", "Siparişin hazırlanması ve teslimi (sözleşmenin ifası), yasal kayıt yükümlülükleri ve açık rıza verilmişse kampanya bildirimleri."],
    ["Alıcı bilgileri", "Sipariş veren, alıcının bilgilerini teslimat amacıyla paylaştığını kabul eder."],
    ["QR kodlu hediye", "Eklediğiniz fotoğraf, ses ve video yalnızca karttaki kodu (bağlantıyı) bilenlerce görülür; teslimattan 90 gün sonra, sipariş iptal edilirse kısa süre içinde silinir."],
    ["Aktarım", "Veriler barındırma hizmeti sağlayıcılarında (yurt dışı sunucular) saklanır. Yurt dışı aktarım için gereken dayanak [AVUKAT BELİRLEYECEK]."],
    ["Haklarınız", "6698 sayılı Kanunun 11. maddesindeki haklarınız için [E-POSTA] adresine başvurabilirsiniz."],
  ] },
  cerez: { baslik: "Çerez politikası", bolumler: [
    ["Kullanılanlar", "Yalnızca sitenin çalışması için gerekli tarayıcı kayıtları kullanılır: oturum, sepet, seçilen mahalle ve son görüntülenen ürünler."],
    ["Reklam ve izleme", "Onay verirseniz reklamların etkisini ölçmek için Google Analytics, Meta ve TikTok çerezleri kullanılır; görüntülenen ürün ve sipariş tutarı bu şirketlere (yurt dışı dahil) iletilebilir. Ad, telefon ve adres gönderilmez. Onay vermezseniz çalışmaz; tercihinizi sayfa altındaki bağlantıdan değiştirebilirsiniz."],
    ["Harita", "Harita açtığınızda görüntüler OpenStreetMap sunucularından yüklenir."],
  ] },
  satis: { baslik: "Mesafeli satış sözleşmesi", bolumler: [
    ["Taraflar", "Satıcı: [ŞİRKET UNVANI], [ADRES], [TELEFON], [MERSİS]. Alıcı: siparişte bilgileri yazılı kişi."],
    ["Konu", "Siparişte belirtilen ürünlerin, belirtilen bedelle, seçilen gün ve saat aralığında Gaziantep içindeki adrese teslimi."],
    ["Bedel ve ödeme", "Vergiler dahil toplam bedel sipariş özetinde gösterilir."],
    ["Cayma hakkı", "Çabuk bozulabilen veya kişiye özel hazırlanan mallarda cayma hakkı istisnaları uygulanır."],
    ["Uyuşmazlık", "Tüketici hakem heyetleri ve tüketici mahkemeleri yetkilidir."],
  ] },
  onbilgi: { baslik: "Ön bilgilendirme formu", bolumler: [
    ["Satıcı", "[ŞİRKET UNVANI], [ADRES], [TELEFON], [E-POSTA]."],
    ["Ürün ve bedel", "Ürün özellikleri ürün sayfasında, vergiler dahil toplam bedel sipariş özetinde yer alır."],
    ["Teslimat", "Seçilen gün ve saat aralığında kendi kuryemizle."],
    ["Cayma ve şikâyet", "İptal ve iade koşulları sayfası geçerlidir; şikâyetler için satıcıya veya tüketici hakem heyetine başvurulabilir."],
  ] },
  kosullar: { baslik: "Kullanım şartları", bolumler: [
    ["Kullanım", "Siteyi hukuka uygun amaçlarla kullanmayı kabul edersiniz."],
    ["Yüklenen içerik", "Yüklediğiniz görsel ve yazdığınız mesajların haklarına sahip olduğunuzu beyan edersiniz. Uygunsuz içerikli siparişler reddedilebilir."],
    ["Görseller", "Çiçekler doğal ürün olduğu için renk, boy ve düzenlemede küçük farklar olabilir."],
  ] },
};
