import type { Kap } from "./veri";

// Panelden değiştirilebilen site ayarları. Buradakiler, kayıt yoksa gösterilen varsayılanlardır.
export type Kategori = {
  etiket: string; ad: string; baslik: string; sira: number; ust: boolean; menude: boolean;
  anasayfa_sira: number | null; gorsel: string; kap: Kap; renk: string; aktif: boolean;
};
export type Sayfa = { slug: string; baslik: string; icerik: string; taslak: boolean };

export const yedekKategoriler: Kategori[] = [
  { etiket: "gul", ad: "Güller", baslik: "Gül buketleri", sira: 1, ust: true, menude: true, anasayfa_sira: 5, gorsel: "", kap: "buket", renk: "#c2233b", aktif: true },
  { etiket: "orkide", ad: "Orkideler", baslik: "Orkideler", sira: 2, ust: true, menude: true, anasayfa_sira: 6, gorsel: "", kap: "orkide", renk: "#9a55a8", aktif: true },
  { etiket: "vazo", ad: "Vazoda", baslik: "Vazoda çiçekler", sira: 3, ust: true, menude: true, anasayfa_sira: 7, gorsel: "", kap: "vazo", renk: "#f0a24a", aktif: true },
  { etiket: "kutu", ad: "Kutuda", baslik: "Kutuda çiçekler", sira: 4, ust: true, menude: true, anasayfa_sira: 8, gorsel: "", kap: "kutu", renk: "#f2a9b8", aktif: true },
  { etiket: "tasarim", ad: "Aranjman", baslik: "Özel tasarım aranjmanlar", sira: 5, ust: true, menude: true, anasayfa_sira: 4, gorsel: "", kap: "beton", renk: "#e8643c", aktif: true },
  { etiket: "celenk", ad: "Çelenk", baslik: "Çelenk ve ferforje", sira: 6, ust: true, menude: true, anasayfa_sira: 9, gorsel: "", kap: "celenk", renk: "#c2233b", aktif: true },
  { etiket: "mevsim", ad: "Mevsim", baslik: "Sezonluk ürünler", sira: 7, ust: true, menude: true, anasayfa_sira: 1, gorsel: "", kap: "vazo", renk: "#fbfaf3", aktif: true },
  { etiket: "coksatan", ad: "Çok satanlar", baslik: "Çok satanlar", sira: 8, ust: false, menude: true, anasayfa_sira: 2, gorsel: "", kap: "buket", renk: "#c2233b", aktif: true },
  { etiket: "yeni", ad: "Yeni ürünler", baslik: "Yeni ürünler", sira: 9, ust: false, menude: true, anasayfa_sira: 3, gorsel: "", kap: "kutu", renk: "#f0a24a", aktif: true },
  { etiket: "kampanya", ad: "Kampanyalar", baslik: "Kampanyalar", sira: 10, ust: false, menude: true, anasayfa_sira: 10, gorsel: "", kap: "vazo", renk: "#9a55a8", aktif: true },
];

export const siteVarsayilan: Record<string, string> = {
  duyuru_baslik: "", duyuru_metin: "",
  "iletisim_baslik": "İletişim ve destek",
  "iletisim_adres": "Dizayn Çiçek · Şahinbey, Gaziantep",
  "iletisim_metin": "",
  "iletisim_form_baslik": "Bize yazın",
  "ozelgun_baslik": "Özel Günler",
  "ozelgun_liste": "",
  "ozelgun1_ad": "Sevgi ve yıl dönümü",
  "ozelgun1_kategori": "gul",
  "ozelgun2_ad": "Doğum günü",
  "ozelgun2_kategori": "tasarim",
  "ozelgun3_ad": "Açılış ve kutlama",
  "ozelgun3_kategori": "celenk",
  "ozelgun4_ad": "Yeni ev ve tebrik",
  "ozelgun4_kategori": "orkide",
  "ozelgun5_ad": "Geçmiş olsun",
  "ozelgun5_kategori": "mevsim",
  "ozelgun6_ad": "",
  "ozelgun6_kategori": "tum",
  "ozelgun7_ad": "",
  "ozelgun7_kategori": "tum",
  "ozelgun8_ad": "",
  "ozelgun8_kategori": "tum",
  "logo_yazi": "Dizayn Çiçek",
  "logo_gorsel": "",
  "renk": "#13854b",
  "yazi_tipi": "sade",
  "afis_baslik": "Sevdiklerinize bugün çiçek gönderin",
  "afis_metin": "Gaziantep içi aynı gün teslimat, kendi kuryemizle.",
  "afis_dugme": "Hemen İncele",
  "afis_kategori": "coksatan",
  "afis_gorsel": "",
  "hazir_dugme": "Hemen İncele",
  "uclu1_baslik": "Sevdiklerinize Buketler",
  "uclu1_dugme": "Hemen İncele",
  "uclu1_kategori": "buket",
  "uclu2_baslik": "Vazoda Çiçekler",
  "uclu2_dugme": "Hemen İncele",
  "uclu2_kategori": "vazo",
  "uclu3_baslik": "Zarif Orkideler",
  "uclu3_dugme": "Hemen İncele",
  "uclu3_kategori": "orkide",
  "kart1_ust": "Yeni",
  "kart1_baslik": "Vazoda Çiçekler",
  "kart1_kategori": "vazo",
  "kart1_gorsel": "",
  "kart2_ust": "Çok satan",
  "kart2_baslik": "Zarif Orkideler",
  "kart2_kategori": "orkide",
  "kart2_gorsel": "",
  "kart3_ust": "Kampanya",
  "kart3_baslik": "İndirimli Seçimler",
  "kart3_kategori": "kampanya",
  "kart3_gorsel": "",
  "dogum_baslik": "Doğum Günü Çiçekleri",
  "dogum_dugme": "Bugün Gönder",
  "dogum_kategori": "coksatan",
  "dogum_gorsel": "",
  "kurumsal_kutu_baslik": "Kurumsal sipariş",
  "kurumsal_kutu_metin": "",
  "kurumsal_dugme": "Kurumsal giriş / başvuru",
  "kurumsal_baslik": "Kurumsal Müşterilerimiz",
  "kurumsal_alt": "",
  "kurumsal_afis_baslik": "Kurumunuza özel çiçek ve hediye hizmeti",
  "kurumsal_afis_metin": "Açılıştan personel kutlamasına, toplu teslimattan özel tasarıma kadar yanınızdayız. Formu doldurun, sizi arayalım.",
  "kurumsal_kart1_baslik": "Etkinlik ve açılışlar",
  "kurumsal_kart1_metin": "Açılış, toplantı, terfi ve organizasyonlarınız için çelenk, ferforje ve masa aranjmanları hazırlıyoruz.",
  "kurumsal_kart2_baslik": "Müşteri ve iş ortağı hediyeleri",
  "kurumsal_kart2_metin": "İş ortaklarınıza ve müşterilerinize, notunuzla birlikte Gaziantep içinde adresine teslim hediyeler gönderin.",
  "kurumsal_kart3_baslik": "Personel kutlamaları",
  "kurumsal_kart3_metin": "Doğum günü, yeni iş, emeklilik gibi günlerde çalışanlarınızı mutlu edin. Liste verin, tek tek teslim edelim.",
  "hakkinda_baslik": "Dizayn Çiçek hakkında",
  "hakkinda_metin": "Dizayn Çiçek, Gaziantep merkezli bir çiçek işletmesidir. Aranjmanlarımızı kendimiz hazırlar, Şahinbey’den yola çıkarak kendi teslimat ekibimizle ulaştırırız.",
  "yazi1_baslik": "Çiçeklerimiz nasıl hazırlanıyor?",
  "yazi1_metin": "Her sipariş, size özel olarak atölyemizde hazırlanır. Çiçeği, rengi ve sunumu seçtiğiniz tasarıma göre bir araya getiriyoruz.\nÇiçekler doğal olduğu için renk ve boyda küçük farklar olabilir.",
  "yazi2_baslik": "Neden Dizayn Çiçek?",
  "yazi2_metin": "Sevdiklerinize çiçek göndermek kolay olsun diye her ayrıntıyı düşünüyoruz.\n- Aynı gün teslimat: Uygun mahallelerde, son sipariş saatine kadar verilen siparişler aynı gün ulaşır.\n- Kendi kuryemiz: Gaziantep içinde çiçeğinizi kendi ekibimiz teslim eder.\n- Ücretsiz teslimat: Teslimat için ek ücret ödemezsiniz.\n- Kişiye özel not: Kartınıza yazılacak mesaj ücretsizdir.\n- Sipariş takibi: Siparişinizin hangi aşamada olduğunu görebilirsiniz.",
  "yazi3_baslik": "Türe göre çiçeklerimiz",
  "yazi3_metin": "- Gül: Sevgiyi anlatmanın en klasik yolu. Kırmızı tutkuyu, beyaz saflığı, pembe zarafeti çağrıştırır.\n- Orkide: Uzun ömürlü ve şık; ev ve iş yeri hediyesi olarak çok sevilir.\n- Lilyum: Gösterişli çiçekleri ve güzel kokusuyla özel günlere yakışır.\n- Papatya: Sade, neşeli ve samimi bir sürpriz.\n- Mevsim buketleri: Mevsimin taze çiçekleriyle hazırlanan renkli seçenekler.",
  "yazi4_baslik": "Özel günler için çiçek",
  "yazi4_metin": "- Doğum günü: Renkli ve neşeli aranjmanlarla yeni yaşı kutlayın.\n- Yıl dönümü: Güller ve özel tasarımlarla birlikte geçen yılları hatırlatın.\n- Sevgililer günü ve anneler günü: Siparişinizi önceden planlayıp gününü ve saatini seçin.\n- Açılış ve kutlama: Çelenk ve ferforje ile iyi dileklerinizi iletin.\n- Geçmiş olsun: İçinizi ferahlatan sade çiçeklerle yanında olduğunuzu gösterin.",
  "alt_yazi": "Dizayn Çiçek · Yalnızca Gaziantep içine teslimat.",
  "puan_sor_saat": "3",
  "teslimat_talimatlari": "Kapıda teslim edin\nGüvenliğe bırakın\nResepsiyona bırakın\nSekreterliğe bırakın\nZili çalmayın, telefonla arayın",
  "baslik_takip": "Sipariş takibi",
  "baslik_takip_alt": "Çiçeğiniz nerede? Numaranız ve telefonunuzla hemen bakın.",
  "baslik_giris": "Giriş yap",
  "baslik_giris_alt": "Siparişleriniz, adresleriniz ve puanlarınız tek yerde.",
  "baslik_iletisim_alt": "Size yardımcı olmaktan mutluluk duyarız.",
  "baslik_sss": "Sıkça sorulan sorular",
  "baslik_sss_alt": "Merak ettikleriniz burada.",
  "baslik_favori": "Favorilerim",
  "baslik_favori_alt": "Beğendiğiniz çiçekler burada sizi bekliyor.",
  "baslik_hediye": "Size bir sürpriz var",
  "baslik_hediye_alt": "Sizi düşünen biri bunu hazırladı."
};

// Beyaz yazının okunabildiği koyu renkler
export const renkler: [string, string][] = [["#13854b", "Canlı yeşil (mevcut)"], ["#163d2b", "Koyu yeşil"], ["#1f5c46", "Zümrüt yeşili"], ["#3f5a36", "Zeytin yeşili"], ["#12454a", "Petrol"], ["#1f3350", "Lacivert"], ["#5b2333", "Bordo"], ["#2b2b2b", "Siyah"]];

export const yaziTipleri: Record<string, { ad: string; baslik: string; metin: string }> = {
  klasik: { ad: "Klasik", baslik: 'ui-serif,"New York",Georgia,serif', metin: '-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif' },
  sade: { ad: "Sade ve modern (ince)", baslik: '"Semoza Yazi",-apple-system,sans-serif', metin: '"Semoza Yazi",-apple-system,sans-serif' },
  yuvarlak: { ad: "Yuvarlak, yumuşak", baslik: 'ui-rounded,"SF Pro Rounded",-apple-system,sans-serif', metin: 'ui-rounded,"SF Pro Rounded",-apple-system,sans-serif' },
  zarif: { ad: "Zarif (tamamı serifli)", baslik: 'Didot,"Bodoni 72",ui-serif,Georgia,serif', metin: 'ui-serif,"New York",Georgia,serif' },
};

export const metinSayfasi = (bolumler: [string, string][]) => bolumler.map(([b, m]) => `${b}\n${m}`).join("\n\n");

// Boş satırla ayrılan parçalar; parçanın ilk satırı alt başlıktır (tek satırsa düz metindir).
export function sayfaBolumleri(icerik: string): [string, string][] {
  return icerik.replace(/\r/g, "").split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean).map((p) => {
    const i = p.indexOf("\n");
    return i < 0 ? ["", p] : [p.slice(0, i).trim(), p.slice(i + 1).trim()];
  });
}

export type OzelGun = { ad: string; kategori: string };

// Liste panelden sınırsız tutulur. Henüz liste kaydedilmediyse eski numaralı alanlar okunur.
export function ozelGunler(ayar: Record<string, string>): OzelGun[] {
  if (ayar.ozelgun_liste) {
    try {
      const l: unknown = JSON.parse(ayar.ozelgun_liste);
      if (Array.isArray(l)) return l.filter((x): x is OzelGun => typeof x?.ad === "string" && x.ad !== "" && typeof x?.kategori === "string");
    } catch { /* bozuk kayıt yok sayılır */ }
  }
  return Array.from({ length: 8 }, (_, i) => ({ ad: ayar[`ozelgun${i + 1}_ad`] ?? "", kategori: ayar[`ozelgun${i + 1}_kategori`] || "tum" })).filter((x) => x.ad);
}
