-- Panelden site düzenleme: kategoriler, sayfa metinleri, logo / renk / yazı ayarları.
create table public.kategoriler (
  etiket text primary key check (etiket ~ '^[a-z0-9-]{1,40}$' and etiket <> 'tum'),
  ad text not null check (length(ad) between 1 and 40),
  baslik text not null default '',
  sira int not null default 100,
  ust boolean not null default false,
  menude boolean not null default true,
  anasayfa_sira int,
  gorsel text not null default '',
  kap text not null default 'buket',
  renk text not null default '#c2233b',
  aktif boolean not null default true
);
create table public.sayfalar (
  slug text primary key check (slug ~ '^[a-z0-9-]{1,60}$' and slug <> 'iletisim'),
  baslik text not null check (length(baslik) between 1 and 120),
  icerik text not null default '' check (length(icerik) <= 30000),
  taslak boolean not null default false
);
do $$
declare t text;
begin
  foreach t in array array['kategoriler','sayfalar'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy %I on public.%I for select to anon, authenticated using (true)', t || '_herkes', t);
    execute format('create policy %I on public.%I for all to authenticated using ((select public.yonetici_mi())) with check ((select public.yonetici_mi()))', t || '_yonetici', t);
  end loop;
end $$;
insert into public.kategoriler (etiket, ad, baslik, sira, ust, menude, anasayfa_sira, kap, renk) values
  ('gul','Güller','Gül buketleri',1,true,true,5,'buket','#c2233b'),
  ('orkide','Orkideler','Orkideler',2,true,true,6,'orkide','#9a55a8'),
  ('vazo','Vazoda','Vazoda çiçekler',3,true,true,7,'vazo','#f0a24a'),
  ('kutu','Kutuda','Kutuda çiçekler',4,true,true,8,'kutu','#f2a9b8'),
  ('tasarim','Aranjman','Özel tasarım aranjmanlar',5,true,true,4,'beton','#e8643c'),
  ('celenk','Çelenk','Çelenk ve ferforje',6,true,true,9,'celenk','#c2233b'),
  ('mevsim','Mevsim','Sezonluk ürünler',7,true,true,1,'vazo','#fbfaf3'),
  ('coksatan','Çok satanlar','Çok satanlar',8,false,true,2,'buket','#c2233b'),
  ('yeni','Yeni ürünler','Yeni ürünler',9,false,true,3,'kutu','#f0a24a'),
  ('kampanya','Kampanyalar','Kampanyalar',10,false,true,10,'vazo','#9a55a8');
insert into public.ayarlar (anahtar, deger) values
  ('logo_yazi','semoza'),
  ('logo_gorsel',''),
  ('renk','#163d2b'),
  ('yazi_tipi','klasik'),
  ('afis_baslik','Sevdiklerinize bugün çiçek gönderin'),
  ('afis_metin','Gaziantep içi aynı gün teslimat, kendi kuryemizle.'),
  ('afis_dugme','Hemen İncele'),
  ('afis_kategori','coksatan'),
  ('afis_gorsel',''),
  ('kart1_ust','Yeni'),
  ('kart1_baslik','Vazoda Çiçekler'),
  ('kart1_kategori','vazo'),
  ('kart1_gorsel',''),
  ('kart2_ust','Çok satan'),
  ('kart2_baslik','Zarif Orkideler'),
  ('kart2_kategori','orkide'),
  ('kart2_gorsel',''),
  ('kart3_ust','Kampanya'),
  ('kart3_baslik','İndirimli Seçimler'),
  ('kart3_kategori','kampanya'),
  ('kart3_gorsel',''),
  ('dogum_baslik','Doğum Günü Çiçekleri'),
  ('dogum_dugme','Bugün Gönder'),
  ('dogum_kategori','coksatan'),
  ('hakkinda_baslik','Semoza hakkında'),
  ('hakkinda_metin','Semoza, Gaziantep merkezli bir çiçek işletmesidir. Aranjmanlarımızı kendimiz hazırlar, Şahinbey’den yola çıkarak kendi teslimat ekibimizle ulaştırırız.'),
  ('alt_yazi','Semoza · Yalnızca Gaziantep içine teslimat.')
on conflict (anahtar) do nothing;
