-- Kurumsal hesap: firma başvurur, yönetici onaylar; toplu talep → teklif → onay → normal siparişler.
create table public.kurumsal_firmalar (
  kullanici_id uuid primary key references auth.users(id) on delete cascade,
  firma text not null check (char_length(firma) between 2 and 120),
  tur text not null check (char_length(tur) between 2 and 30),
  yetkili text not null check (char_length(yetkili) between 2 and 80),
  telefon text not null check (char_length(telefon) between 10 and 20),
  vergi_no text not null default '' check (char_length(vergi_no) <= 20),
  eposta text not null default '',
  durum text not null default 'beklemede' check (durum in ('beklemede','onayli','reddedildi')),
  olusturma timestamptz not null default now()
);
create table public.kurumsal_talepler (
  id uuid primary key default gen_random_uuid(),
  kullanici_id uuid not null references public.kurumsal_firmalar(kullanici_id) on delete cascade,
  mod text not null check (mod in ('tek','liste')),
  tarih date not null,
  saat text not null check (char_length(saat) between 1 and 30),
  kalemler jsonb not null,
  alicilar jsonb not null,
  aciklama text not null default '' check (char_length(aciklama) <= 300),
  durum text not null default 'bekliyor' check (durum in ('bekliyor','teklif','onaylandi','reddedildi','siparis','iptal')),
  teklif int check (teklif > 0),
  teklif_notu text not null default '' check (char_length(teklif_notu) <= 500),
  siparis_nolar text[] not null default '{}',
  olusturma timestamptz not null default now()
);
do $$
declare t text;
begin
  foreach t in array array['kurumsal_firmalar','kurumsal_talepler'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, update, delete on public.%I to authenticated', t);
    execute format('create policy %I on public.%I for select to authenticated using (kullanici_id = (select auth.uid()))', t || '_kendi', t);
    execute format('create policy %I on public.%I for all to authenticated using ((select public.yonetici_mi())) with check ((select public.yonetici_mi()))', t || '_yonetici', t);
  end loop;
end $$;
-- Toplu siparişte adet yüksek olabilir (mağaza siparişinde sınır yine 10).
alter table public.siparis_kalemleri drop constraint siparis_kalemleri_adet_check;
alter table public.siparis_kalemleri add constraint siparis_kalemleri_adet_check check (adet between 1 and 1000);

create function public.kurumsal_basvur(p jsonb) returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Önce giriş yapın.'; end if;
  insert into public.kurumsal_firmalar (kullanici_id, firma, tur, yetkili, telefon, vergi_no, eposta)
  values (auth.uid(), trim(p->>'firma'), trim(p->>'tur'), trim(p->>'yetkili'), regexp_replace(coalesce(p->>'telefon',''), '[^0-9+]', '', 'g'),
    trim(coalesce(p->>'vergi_no','')), lower(coalesce(auth.jwt()->>'email','')));
exception
  when unique_violation then raise exception 'Başvurunuz zaten var.';
  when check_violation then raise exception 'Bilgileri kontrol edin (telefon en az 10 rakam).';
end $$;

create function public.kurumsal_talep(p jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare v_mod text := p->>'mod'; v_tarih date := (p->>'tarih')::date; k jsonb; a jsonb; u public.urunler;
  v_kalem jsonb := '[]'; v_alici jsonb := '[]'; v_adet int; v_tel text; m public.mahalleler;
  v_bugun date := (now() at time zone 'Europe/Istanbul')::date;
begin
  if not exists (select 1 from public.kurumsal_firmalar where kullanici_id = auth.uid() and durum = 'onayli') then
    raise exception 'Toplu sipariş yalnızca onaylı kurumsal hesaplara açıktır.';
  end if;
  if (select count(*) from public.kurumsal_talepler where kullanici_id = auth.uid() and olusturma > now() - interval '1 day') >= 10 then
    raise exception 'Bugün çok fazla talep gönderdiniz.';
  end if;
  if v_mod not in ('tek','liste') then raise exception 'Teslimat türünü seçin.'; end if;
  if v_tarih is null or v_tarih < v_bugun or v_tarih > v_bugun + 365 then raise exception 'Geçerli bir teslimat günü seçin.'; end if;
  if coalesce(jsonb_typeof(p->'kalemler'),'') <> 'array' or jsonb_array_length(p->'kalemler') not between 1 and 10 then raise exception 'En az bir, en fazla 10 ürün seçin.'; end if;
  if coalesce(jsonb_typeof(p->'alicilar'),'') <> 'array' or jsonb_array_length(p->'alicilar') not between 1 and (case when v_mod = 'tek' then 1 else 200 end) then
    raise exception 'Alıcı listesi boş veya çok uzun (en fazla 200 kişi).';
  end if;
  for k in select * from jsonb_array_elements(p->'kalemler') loop
    select * into u from public.urunler where kod = k->>'urun' and aktif;
    v_adet := coalesce((k->>'adet')::int, 0);
    if u.kod is null then raise exception 'Seçtiğiniz bir ürün satışta değil.'; end if;
    if v_adet not between 1 and (case when v_mod = 'tek' then 1000 else 10 end) then raise exception 'Ürün adedini kontrol edin.'; end if;
    v_kalem := v_kalem || jsonb_build_object('urun', u.kod, 'ad', u.ad, 'adet', v_adet);
  end loop;
  for a in select * from jsonb_array_elements(p->'alicilar') loop
    v_tel := regexp_replace(coalesce(a->>'telefon',''), '[^0-9+]', '', 'g');
    select * into m from public.mahalleler where aktif and lower(ad) = lower(trim(a->>'mahalle'))
      and (coalesce(a->>'ilce','') = '' or ilce = a->>'ilce') limit 1;
    if m.id is null then raise exception 'Teslimat yapılmayan veya yanlış yazılan mahalle: %', coalesce(a->>'mahalle','(boş)'); end if;
    if char_length(trim(coalesce(a->>'ad',''))) not between 2 and 80 or char_length(v_tel) not between 10 and 20
       or char_length(trim(coalesce(a->>'adres',''))) not between 5 and 300 or char_length(coalesce(a->>'not','')) > 250 then
      raise exception 'Alıcı bilgisi eksik veya hatalı: %', coalesce(a->>'ad','(isimsiz)');
    end if;
    v_alici := v_alici || jsonb_build_object('ad', trim(a->>'ad'), 'telefon', v_tel, 'mahalle', m.ad, 'ilce', m.ilce, 'adres', trim(a->>'adres'), 'not', trim(coalesce(a->>'not','')));
  end loop;
  insert into public.kurumsal_talepler (kullanici_id, mod, tarih, saat, kalemler, alicilar, aciklama)
  values (auth.uid(), v_mod, v_tarih, trim(p->>'saat'), v_kalem, v_alici, trim(coalesce(p->>'aciklama','')));
end $$;

create function public.kurumsal_cevap(p_id uuid, p_kabul boolean) returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.kurumsal_talepler set durum = case when p_kabul then 'onaylandi' else 'reddedildi' end
  where id = p_id and kullanici_id = auth.uid() and durum = 'teklif'
    and exists (select 1 from public.kurumsal_firmalar where kullanici_id = auth.uid() and durum = 'onayli');
  if not found then raise exception 'Bu teklif artık yanıtlanamıyor.'; end if;
end $$;

-- Onaylanan talep her alıcı için normal bir siparişe dönüşür (kurye, kare kod, not yazdırma aynen çalışır).
create function public.kurumsal_siparise_cevir(p_id uuid) returns text[] language plpgsql security definer set search_path = '' as $$
declare t public.kurumsal_talepler; f public.kurumsal_firmalar; a jsonb; k jsonb; u public.urunler; v_id uuid; v_no text; v_nolar text[] := '{}';
  v_kisi int; v_sira int := 0; v_pay int; v_liste int; v_birim int;
  harf constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
begin
  if not public.yonetici_mi() then raise exception 'Yetkiniz yok.'; end if;
  select * into t from public.kurumsal_talepler where id = p_id for update;
  if t.id is null or t.durum <> 'onaylandi' then raise exception 'Yalnızca firmanın onayladığı talep siparişe dönüştürülür.'; end if;
  select * into f from public.kurumsal_firmalar where kullanici_id = t.kullanici_id;
  v_kisi := jsonb_array_length(t.alicilar);
  if t.teklif < v_kisi then raise exception 'Teklif tutarı çok düşük.'; end if;
  -- Stok yetmiyorsa hiçbir sipariş açılmaz.
  for k in select * from jsonb_array_elements(t.kalemler) loop
    select * into u from public.urunler where kod = k->>'urun' for update;
    if u.kod is null or u.stok < (k->>'adet')::int * v_kisi then
      raise exception 'Stok yetersiz: % için % adet gerekli. Ürünler ekranından stoğu artırın.', k->>'ad', (k->>'adet')::int * v_kisi;
    end if;
    update public.urunler set stok = stok - (k->>'adet')::int * v_kisi where kod = u.kod;
  end loop;
  select sum(coalesce(x.indirimli, x.fiyat) * (y->>'adet')::int) into v_liste
    from jsonb_array_elements(t.kalemler) y join public.urunler x on x.kod = y->>'urun';
  for a in select * from jsonb_array_elements(t.alicilar) loop
    v_sira := v_sira + 1;
    v_pay := t.teklif / v_kisi + case when v_sira = 1 then t.teklif % v_kisi else 0 end;
    loop
      v_no := 'SMZ-' || to_char(now() at time zone 'Europe/Istanbul', 'YYMMDD') || '-';
      for j in 1..5 loop v_no := v_no || substr(harf, 1 + floor(random() * 32)::int, 1); end loop;
      exit when not exists (select 1 from public.siparisler where no = v_no);
    end loop;
    insert into public.siparisler (no, istek_id, alici_adi, alici_telefon, ilce, mahalle, acik_adres, gonderen_adi, gonderen_telefon, siparis_notu, ara_toplam, toplam, kurumsal)
    values (v_no, gen_random_uuid(), a->>'ad', a->>'telefon', a->>'ilce', a->>'mahalle', a->>'adres', left(f.firma, 80), f.telefon,
      left('Kurumsal sipariş. ' || t.aciklama, 300), v_pay, v_pay, true)
    returning id into v_id;
    for k in select * from jsonb_array_elements(t.kalemler) loop
      select * into u from public.urunler where kod = k->>'urun';
      -- Teklif tutarı ürünlere liste fiyatı oranında dağıtılır.
      v_birim := greatest(1, round(coalesce(u.indirimli, u.fiyat)::numeric * v_pay / v_liste)::int);
      insert into public.siparis_kalemleri (siparis_id, urun_kodu, ad, varyasyon_kodu, secim, tarih, saat, adet, birim_fiyat, saat_yazi)
      values (v_id, u.kod, u.ad, u.kod, jsonb_build_object('hediyeMesaji', coalesce(a->>'not','')), t.tarih, 'KURUMSAL', (k->>'adet')::int, v_birim, t.saat);
    end loop;
    insert into public.kurye_gorevleri (siparis_id) values (v_id);
    v_nolar := v_nolar || v_no;
  end loop;
  update public.kurumsal_talepler set durum = 'siparis', siparis_nolar = v_nolar where id = p_id;
  return v_nolar;
end $$;
revoke execute on function public.kurumsal_basvur(jsonb), public.kurumsal_talep(jsonb), public.kurumsal_cevap(uuid,boolean), public.kurumsal_siparise_cevir(uuid) from public, anon;
grant execute on function public.kurumsal_basvur(jsonb), public.kurumsal_talep(jsonb), public.kurumsal_cevap(uuid,boolean), public.kurumsal_siparise_cevir(uuid) to authenticated;

-- Kurumsal siparişler, mağazanın günlük deneme sınırını (100) doldurmasın.
alter table public.siparisler add column kurumsal boolean not null default false;
do $$
declare d text := pg_get_functiondef('public.siparis_olustur(jsonb)'::regprocedure);
  eski text := 'where olusturma > now() - interval ''1 day'') >= 100';
begin
  if position(eski in d) = 0 then raise exception 'siparis_olustur beklenenden farklı'; end if;
  execute replace(d, eski, 'where not kurumsal and olusturma > now() - interval ''1 day'') >= 100');
end $$;
