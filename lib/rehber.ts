"use client";
// İçerik ve Rehberler. Panelde: Site Düzenleme → İçerik ve Rehberler.
import { useCallback, useEffect, useState } from "react";
import { sb, onizlemeMi } from "./supabase";
import type { Kap } from "./veri";

export type Yazi = { slug: string; baslik: string; ozet: string; icerik: string; gorsel: string; kategori: string; sira: number; aktif: boolean; tur: "rehber" | "blog"; konu?: string };
type Hazir = Yazi & { kap: Kap; renk: string };

const y = (sira: number, slug: string, baslik: string, ozet: string, kategori: string, kap: Kap, renk: string, icerik: string): Hazir =>
  ({ sira, slug, baslik, ozet, kategori, kap, renk, icerik, gorsel: "", aktif: true, tur: "rehber" });

export const hazirYazilar: Hazir[] = [
  y(10, "cicek-bakimi", "Kesme çiçek bakımı", "Buketiniz daha uzun süre canlı kalsın diye yapmanız gerekenler.", "gul", "vazo", "#b81f36",
    `İlk yapılacaklar
Buketi eve gelir gelmez açın. Sap uçlarını yaklaşık iki parmak, verev şekilde kesin ve temiz suyla dolu bir vazoya koyun.

Su ve vazo
Suyu iki günde bir yenileyin. Her seferinde vazoyu yıkayın ve suyun içinde kalan yaprakları ayıklayın.

Nereye koymalı
Doğrudan güneşten, kaloriferden ve klimadan uzak, serin bir köşe seçin. Meyve tabağının yanına koymayın; olgunlaşan meyveler çiçeği çabuk soldurur.

Solanları ayırın
Solmaya başlayan dalı çıkarın. Böylece diğer çiçekler daha uzun dayanır.`),
  y(20, "saksi-cicekleri-bakimi", "Saksı çiçekleri bakımı", "Sulama, ışık ve toprak için kısa bir rehber.", "mevsim", "seramik", "#d96b8a",
    `Sulama
Toprağın üstüne parmağınızla dokunun. Kuruysa sulayın, nemliyse bekleyin. Saksı altında biriken suyu dökün.

Işık
Çoğu saksı çiçeği aydınlık ama öğle güneşini doğrudan almayan yerleri sever.

Saksı ve toprak
Saksının altında delik olmalı. Kökler delikten çıkmaya başladıysa bir boy büyük saksıya geçin.

Mevsime göre
Kışın bitkiler yavaşlar; suyu azaltın. İlkbahar ve yazda düzenli aralıklarla çiçek besini verebilirsiniz.`),
  y(30, "orkide-bakimi", "Orkide bakımı", "Orkidenizin yeniden çiçek açması için püf noktaları.", "orkide", "orkide", "#9b4f9e",
    `Sulama
Haftada bir, saksıyı oda sıcaklığında suya 10 dakika kadar oturtun ve suyunu iyice süzün. Kökler yeşil görünüyorsa bekleyin, gümüş grisine döndüyse sulama zamanı gelmiştir.

Işık ve ısı
Aydınlık bir pencere kenarı idealdir. Sert güneşten ve soğuk hava akımından koruyun.

Çiçekler döküldüğünde
Dal yeşilse alttan ikinci boğumun biraz üstünden kesin; yeni dal verebilir. Kuruyan dalı dipten alın.`),
  y(40, "cicek-anlamlari", "Çiçek çeşitleri ve anlamları", "Hangi çiçek ne söyler? Seçim yaparken işinize yarar.", "coksatan", "buket", "#c2185b",
    `Gül
Kırmızı gül aşkı, pembe gül zarafeti ve teşekkürü, beyaz gül temiz duyguları, sarı gül dostluğu anlatır.

Orkide
Saygı ve beğeni ifade eder; açılış, terfi ve yeni ev için sık tercih edilir.

Lilyum
Saflığı ve iyi dilekleri simgeler.

Papatya
Samimiyet ve neşe demektir; içten bir “seni düşündüm” hediyesidir.`),
  y(50, "ev-bitkileri", "Ev bitkileri", "Evde kolay bakılan bitkiler ve onlara uygun köşeler.", "mevsim", "beton", "#3f8f5a",
    `Az ilgi isteyenler
Paşa kılıcı ve zamia seyrek sulamayla yaşayabilir; yoğun çalışanlar için uygundur.

Az ışıklı odalar
Barış çiçeği ve salon sarmaşığı parlak güneş istemez.

Küçük bir uyarı
Bazı ev bitkileri yutulduğunda çocuklar ve evcil hayvanlar için zararlı olabilir. Onların ulaşamayacağı yere koyun ve emin değilseniz bize sorun.`),
  y(60, "dogum-gunu-mesajlari", "Doğum günü mesajları", "Çiçeğinizin kartına yazabileceğiniz kısa notlar.", "tasarim", "kutu", "#e0723c",
    `Sevdiğinize
İyi ki doğdun. Hayatımın en güzel yanı sensin.

Arkadaşınıza
Yeni yaşın kahkahası bol, derdi az olsun. İyi ki varsın!

Aile büyüğünüze
Nice sağlıklı yıllara. Varlığınız bize güç veriyor.

İş arkadaşınıza
Doğum gününüz kutlu olsun; yeni yaşınız başarı ve huzur getirsin.`),
  y(70, "sevgiliye-guzel-sozler", "Sevgiliye güzel sözler", "Kartınıza içten birkaç cümle arıyorsanız.", "gul", "buket", "#a8193a",
    `Kısa ve net
Seninle her gün biraz daha güzel.

Özlediğinizde
Uzakta olsan da aklım hep yanında.

Yıl dönümünde
Birlikte geçen her yıl için teşekkür ederim. Daha nicelerine.

Gönül almak için
Seni üzdüğüm için özür dilerim. Gülüşünü özledim.`),
  y(80, "ogretmenler-gunu", "Öğretmenler Günü mesajları ve hediye fikirleri", "Öğretmeninize teşekkür etmenin zarif yolları.", "orkide", "orkide", "#6c5fb0",
    `Mesaj örnekleri
Emeğiniz ve sabrınız için teşekkür ederim. Öğretmenler Gününüz kutlu olsun.
Bize yalnız ders değil, güvenmeyi de öğrettiniz. İyi ki öğretmenimsiniz.

Hediye fikirleri
Masasında uzun süre kalacak bir orkide, küçük bir saksı bitkisi ya da sade bir buket güzel bir seçimdir. Yanına el yazınız kadar içten bir not ekleyin.`),
  y(90, "kokina-nedir", "Yılbaşı çiçeği kokina nedir?", "Kırmızı meyveli yeşil dalların yılbaşı geleneği.", "mevsim", "vazo", "#c62828",
    `Kokina nasıl yapılır
Kokina, sivri yapraklı yeşil dallara küçük kırmızı meyvelerin elde tek tek bağlanmasıyla hazırlanan bir yılbaşı süsüdür.

Neden alınır
Yeni yılda bereket ve uğur dileğiyle eve konur veya sevilenlere hediye edilir.

Bakımı
Serin yerde uzun süre görünümünü korur. Meyveleri yenmez; çocukların ve evcil hayvanların uzağında tutun.`),
];

// Blog, rehberlerden ayrı konular işler.
const b = (sira: number, slug: string, baslik: string, ozet: string, kategori: string, kap: Kap, renk: string, icerik: string): Hazir =>
  ({ ...y(sira, slug, baslik, ozet, kategori, kap, renk, icerik), tur: "blog" });

hazirYazilar.push(
  b(10, "ayni-gun-teslimat", "Aynı gün teslimat nasıl işliyor?", "Siparişinizin hazırlıktan kapıya kadar izlediği yol.", "coksatan", "kutu", "#13854b",
    `Sipariş
Ürünü seçin, teslimat mahallesini, günü ve saat aralığını belirleyin. Seçebildiğiniz saatler mahalleye ve hazırlık süresine göre gösterilir.

Hazırlık
Çiçeğiniz seçtiğiniz saat için hazırlanır. Kart notunuz pakete eklenir.

Teslimat
Kendi kuryemiz Gaziantep içinde adrese götürür. Sipariş numaranızla durumu takip edebilirsiniz.`),
  b(20, "dogru-adres", "Sürpriziniz aksamasın: adres ipuçları", "Kuryenin alıcıya kolayca ulaşması için küçük öneriler.", "gul", "buket", "#c2185b",
    `Açık adres
Sokak, bina adı, kat ve daire numarasını eksiksiz yazın. Yakındaki bilinen bir yeri eklemek de işe yarar.

Telefon
Alıcının numarasını kontrol edin. Tek hanelik bir hata teslimatı geciktirebilir.

Sürpriz olsun istiyorsanız
Alıcının o saatte adreste olacağından emin olun.`),
  b(30, "is-yerine-cicek", "İş yerine çiçek gönderirken", "Ofise gönderilecek çiçekte nelere dikkat edilmeli?", "orkide", "orkide", "#9b4f9e",
    `Saat seçimi
Alıcının mesaide olduğu bir aralık seçin; öğle arasından kaçının.

Ürün seçimi
Masada yer kaplamayan vazo ve saksı çiçekleri ofis için rahattır.

Not
Kartta adınızı ve kısa bir kutlama cümlesi yazmayı unutmayın.`),
  b(40, "kisin-cicek", "Kış aylarında çiçek göndermek", "Soğuk havada çiçeğinizin canlı kalması için.", "mevsim", "vazo", "#a8283f",
    `Teslim alınca
Çiçeği kapı önünde bekletmeyin, hemen içeri alın.

Isı farkı
Vazoyu kaloriferin veya sobanın yanına koymayın. Serin bir oda çiçeğin ömrünü uzatır.`),
);

// Hazır blog yazılarının konuları
export const blogKonulari = ["Çiçek Bakımı", "Çiçek Çeşitleri ve Anlamları", "Hediye Fikirleri"];
for (const [slug, konu] of [["kisin-cicek", blogKonulari[0]], ["dogru-adres", blogKonulari[2]], ["is-yerine-cicek", blogKonulari[2]]]) {
  const h = hazirYazilar.find((x) => x.slug === slug);
  if (h) h.konu = konu;
}

// Panel kayıtları hazır yazıların üzerine biner.
export function birlestir(kayitlar: Yazi[]): Yazi[] {
  const harita = new Map<string, Yazi>(hazirYazilar.map((h) => [h.slug, h]));
  for (const k of kayitlar) harita.set(k.slug, { ...harita.get(k.slug), ...k });
  return [...harita.values()].sort((a, b) => a.sira - b.sira || a.baslik.localeCompare(b.baslik, "tr"));
}

export function useYazilar() {
  const [kayitlar, setKayitlar] = useState<Yazi[] | null>(null);
  const yukle = useCallback(async () => {
    if (onizlemeMi()) return setKayitlar([]);
    const { data } = await sb().from("yazilar").select("slug,baslik,ozet,icerik,gorsel,kategori,sira,aktif,tur,konu");
    setKayitlar((data as Yazi[]) ?? []);
  }, []);
  useEffect(() => { yukle(); }, [yukle]);
  return [birlestir(kayitlar ?? []), kayitlar !== null, yukle] as const;
}
