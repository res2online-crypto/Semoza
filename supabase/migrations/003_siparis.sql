-- Sipariş tabloları. Tarayıcı tablolara YAZAMAZ; sipariş yalnızca siparis_olustur ile açılır
-- ve fiyat burada, veritabanında yeniden hesaplanır.
create table public.katalog_urunler (
  kod text primary key, ad text not null, fiyat int not null check (fiyat > 0),
  kaplar text[] not null, varsayilan text not null, renk_sayisi int not null, kurdele boolean not null
);
create table public.katalog_bilesenler (
  kod text primary key, tur text not null, ad text not null, fark int not null, stokta boolean not null
);
create table public.siparisler (
  id uuid primary key default gen_random_uuid(),
  no text not null unique,
  istek_id uuid not null unique,
  kullanici_id uuid references auth.users(id) on delete set null,
  durum text not null default 'yeni' check (durum in ('yeni','odeme_onaylandi','hazirlaniyor','hazir','kuryede','teslim_edildi','iptal')),
  deneme boolean not null default true,
  alici_adi text not null check (char_length(alici_adi) between 2 and 80),
  alici_telefon text not null check (char_length(alici_telefon) between 10 and 20),
  ilce text not null check (ilce in ('Şahinbey','Şehitkamil')),
  mahalle text not null check (char_length(mahalle) between 2 and 80),
  acik_adres text not null check (char_length(acik_adres) between 5 and 300),
  gonderen_adi text not null check (char_length(gonderen_adi) between 2 and 80),
  gonderen_telefon text not null check (char_length(gonderen_telefon) between 10 and 20),
  siparis_notu text not null default '' check (char_length(siparis_notu) <= 300),
  toplam int not null default 0,
  olusturma timestamptz not null default now()
);
create index siparisler_kullanici on public.siparisler(kullanici_id);
create index siparisler_telefon on public.siparisler(gonderen_telefon, olusturma);
create table public.siparis_kalemleri (
  id bigint generated always as identity primary key,
  siparis_id uuid not null references public.siparisler(id) on delete cascade,
  urun_kodu text not null, ad text not null, varyasyon_kodu text not null,
  secim jsonb not null,
  tarih date not null, saat text not null check (saat in ('S1','S2','S3')),
  adet int not null check (adet between 1 and 10),
  birim_fiyat int not null check (birim_fiyat > 0)
);
create index siparis_kalemleri_siparis on public.siparis_kalemleri(siparis_id);

alter table public.katalog_urunler enable row level security;
alter table public.katalog_bilesenler enable row level security;
alter table public.siparisler enable row level security;
alter table public.siparis_kalemleri enable row level security;
revoke all on public.katalog_urunler, public.katalog_bilesenler, public.siparisler, public.siparis_kalemleri from anon, authenticated;
grant select on public.siparisler, public.siparis_kalemleri to authenticated;
create policy siparis_oku on public.siparisler for select to authenticated using (kullanici_id = (select auth.uid()));
create policy kalem_oku on public.siparis_kalemleri for select to authenticated
  using (exists (select 1 from public.siparisler s where s.id = siparis_id and s.kullanici_id = (select auth.uid())));

create function public.siparis_olustur(s jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  simdi timestamp := now() at time zone 'Europe/Istanbul';
  saat_simdi numeric;
  v_istek uuid := (s->>'istek_id')::uuid;
  v_tel text := regexp_replace(coalesce(s->>'gonderen_telefon',''), '[^0-9+]', '', 'g');
  v_id uuid; v_no text; v_toplam int := 0;
  k jsonb; u public.katalog_urunler; b public.katalog_bilesenler; vb public.katalog_bilesenler;
  v_tarih date; v_bit int; v_renk int; v_adet int; v_fiyat int; v_kurdele boolean; v_not boolean;
  harf constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
begin
  saat_simdi := extract(hour from simdi) + extract(minute from simdi) / 60;

  select no, toplam into v_no, v_toplam from public.siparisler where istek_id = v_istek;
  if found then return jsonb_build_object('no', v_no, 'toplam', v_toplam); end if;
  v_toplam := 0;

  if coalesce(jsonb_typeof(s->'kalemler'), '') <> 'array' or jsonb_array_length(s->'kalemler') not between 1 and 10 then
    raise exception 'Sepet boş veya çok kalabalık.';
  end if;
  if (select count(*) from public.siparisler where gonderen_telefon = v_tel and olusturma > now() - interval '1 hour') >= 5
     or (select count(*) from public.siparisler where olusturma > now() - interval '1 day') >= 100 then
    raise exception 'Çok fazla sipariş denemesi yapıldı. Biraz sonra tekrar deneyin.';
  end if;

  for i in 1..6 loop
    v_no := 'SMZ-' || to_char(simdi, 'YYMMDD') || '-';
    for j in 1..5 loop v_no := v_no || substr(harf, 1 + floor(random() * 32)::int, 1); end loop;
    exit when not exists (select 1 from public.siparisler where no = v_no);
  end loop;

  begin
    insert into public.siparisler (no, istek_id, kullanici_id, alici_adi, alici_telefon, ilce, mahalle, acik_adres, gonderen_adi, gonderen_telefon, siparis_notu)
    values (v_no, v_istek, auth.uid(), trim(s->>'alici_adi'), regexp_replace(coalesce(s->>'alici_telefon',''), '[^0-9+]', '', 'g'),
      s->>'ilce', trim(s->>'mahalle'), trim(s->>'acik_adres'), trim(s->>'gonderen_adi'), v_tel, trim(coalesce(s->>'siparis_notu','')))
    returning id into v_id;
  exception when check_violation or not_null_violation then
    raise exception 'Alıcı ve gönderen bilgilerini kontrol edin (telefon en az 10 rakam).';
  end;

  for k in select * from jsonb_array_elements(s->'kalemler') loop
    select * into u from public.katalog_urunler where kod = k->>'urun';
    if not found then raise exception 'Sepetteki bir ürün artık satışta değil.'; end if;
    select * into b from public.katalog_bilesenler where kod = k->>'bilesen';
    if not found or not (b.tur = any(u.kaplar)) then raise exception '% için seçilen sunum geçersiz.', u.ad; end if;
    if not b.stokta then raise exception '% tükendi.', b.ad; end if;
    select * into vb from public.katalog_bilesenler where kod = u.varsayilan;

    v_renk := coalesce((k->>'renk')::int, 0);
    v_adet := coalesce((k->>'adet')::int, 0);
    if v_renk < 0 or v_renk >= u.renk_sayisi or v_adet not between 1 and 10 then raise exception 'Sepetinizi yeniden oluşturun.'; end if;
    v_kurdele := u.kurdele and coalesce((k->>'kurdele')::boolean, false);
    v_not := coalesce((k->>'notKarti')::boolean, false);
    if (v_kurdele and char_length(trim(coalesce(k->>'kurdeleIsim',''))) not between 1 and 30)
       or (v_not and char_length(trim(coalesce(k->>'notMetni',''))) not between 1 and 200)
       or char_length(coalesce(k->>'hediyeMesaji','')) > 250 then
      raise exception 'Kurdele, not kartı veya hediye mesajı metnini kontrol edin.';
    end if;

    v_tarih := (k->>'tarih')::date;
    v_bit := case k->>'saat' when 'S1' then 13 when 'S2' then 17 when 'S3' then 20 end;
    if v_bit is null or v_tarih is null or v_tarih < simdi::date or v_tarih > simdi::date + 13
       or (v_tarih = simdi::date and (saat_simdi >= 16 or saat_simdi > v_bit - 2)) then
      raise exception 'Seçilen teslimat zamanı artık uygun değil. Ürünü yeniden seçin.';
    end if;

    v_fiyat := u.fiyat + b.fark - vb.fark + case when v_kurdele then 100 else 0 end + case when v_not then 50 else 0 end;
    v_toplam := v_toplam + v_fiyat * v_adet;

    insert into public.siparis_kalemleri (siparis_id, urun_kodu, ad, varyasyon_kodu, secim, tarih, saat, adet, birim_fiyat)
    values (v_id, u.kod, u.ad, u.kod || '-' || b.kod || '-R' || (v_renk + 1),
      jsonb_build_object('bilesen', b.kod, 'bilesenAdi', b.ad, 'renk', v_renk,
        'kurdeleIsim', case when v_kurdele then trim(k->>'kurdeleIsim') else '' end,
        'notMetni', case when v_not then trim(k->>'notMetni') else '' end,
        'hediyeMesaji', coalesce(k->>'hediyeMesaji','')),
      v_tarih, k->>'saat', v_adet, v_fiyat);
  end loop;

  if v_toplam <> coalesce((s->>'toplam')::int, -1) then
    raise exception 'Fiyatlar değişti. Sayfayı yenileyip tekrar deneyin.';
  end if;
  update public.siparisler set toplam = v_toplam where id = v_id;
  return jsonb_build_object('no', v_no, 'toplam', v_toplam);
end $$;

-- Üye olmayan müşteri, sipariş numarası + gönderen telefonu ile durumu görür (adres/isim döndürülmez).
create function public.siparis_sorgula(p_no text, p_telefon text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('no', s.no, 'durum', s.durum, 'toplam', s.toplam,
    'kalemler', (select jsonb_agg(jsonb_build_object('ad', k.ad, 'adet', k.adet, 'tarih', k.tarih, 'saat', k.saat) order by k.id)
                 from public.siparis_kalemleri k where k.siparis_id = s.id))
  from public.siparisler s
  where s.no = upper(trim(p_no)) and s.gonderen_telefon = regexp_replace(coalesce(p_telefon,''), '[^0-9+]', '', 'g')
$$;

revoke execute on function public.siparis_olustur(jsonb), public.siparis_sorgula(text, text) from public;
grant execute on function public.siparis_olustur(jsonb), public.siparis_sorgula(text, text) to anon, authenticated;

-- KATALOG (scripts/katalog-sql.mjs çıktısı)
insert into public.katalog_urunler (kod,ad,fiyat,kaplar,varsayilan,renk_sayisi,kurdele) values
('SMZ-0001','Kırmızı Gül Buketi',1090,array['buket','cam','plastik','beton','kutu'],'KG01',3,true),
('SMZ-0002','Pembe Gül Buketi',1150,array['buket','cam','plastik','beton','kutu'],'KG01',3,true),
('SMZ-0003','Beyaz Gül Buketi',1150,array['buket','cam','plastik','beton','kutu'],'KG01',3,true),
('SMZ-0004','Çift Dallı Beyaz Orkide',1850,array['beton'],'BS01',1,false),
('SMZ-0005','Mor Orkide',1490,array['beton'],'BS01',1,false),
('SMZ-0006','Cam Vazoda Lilyum',1350,array['buket','cam','plastik','beton','kutu'],'CV01',1,true),
('SMZ-0007','Cam Vazoda Papatya',890,array['buket','cam','plastik','beton','kutu'],'CV01',1,true),
('SMZ-0008','Kutuda Kırmızı Güller',1390,array['buket','cam','plastik','beton','kutu'],'KT01',4,true),
('SMZ-0009','Kutuda Pastel Çiçekler',1290,array['buket','cam','plastik','beton','kutu'],'KT01',1,true),
('SMZ-0010','Beton Saksıda Aranjman',1450,array['buket','cam','plastik','beton','kutu'],'BS01',1,true),
('SMZ-0011','Semoza İmza Aranjmanı',1950,array['buket','cam','plastik','beton','kutu'],'BS01',1,true),
('SMZ-0012','Kış Mevsimi Buketi',890,array['buket','cam','plastik','beton','kutu'],'KG01',1,true);
insert into public.katalog_bilesenler (kod,tur,ad,fark,stokta) values
('KG01','buket','Kraft kâğıt',0,true),
('KG02','buket','Beyaz kâğıt',0,true),
('KG03','buket','Yeşil kâğıt',40,true),
('KG04','buket','Pudra kâğıt',40,false),
('CV01','cam','Klasik cam vazo',200,true),
('CV02','cam','Silindir cam vazo',220,true),
('CV03','cam','Fanus cam vazo',280,true),
('CV04','cam','Füme cam vazo',320,true),
('PV01','plastik','Beyaz plastik vazo',80,true),
('PV02','plastik','Yeşil plastik vazo',80,true),
('PV03','plastik','Siyah plastik vazo',90,true),
('BS01','beton','Gri silindir',250,true),
('BS02','beton','Gri kare',260,true),
('BS03','beton','Beyaz yuvarlak',260,true),
('BS04','beton','Antrasit konik',280,true),
('BS05','beton','Kum rengi',280,true),
('BS06','beton','Toprak rengi',290,true),
('BS07','beton','Yivli gri',320,true),
('BS08','beton','Mermer desenli',350,true),
('BS09','beton','Büyük oval',420,false),
('KT01','kutu','Yuvarlak kutu',180,true),
('KT02','kutu','Kare kutu',180,true),
('KT03','kutu','Kalp kutu',260,true);
