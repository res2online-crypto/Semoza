-- Müşteri, sipariş "yeni" veya "hazırlanıyor" iken gün, saat ve notunu değiştirebilir ya da iptal edebilir.
-- Kimlik: sipariş numarası + gönderen telefonu veya üyenin kendi hesabı. Arabaya verildikten sonra kapalıdır.
create or replace function public.siparis_musteri_bul(p_no text, p_telefon text) returns public.siparisler
language plpgsql security definer set search_path = '' as $$
declare s public.siparisler;
begin
  select * into s from public.siparisler where no = upper(trim(p_no))
    and (gonderen_telefon = regexp_replace(coalesce(p_telefon,''), '[^0-9+]', '', 'g') or kullanici_id = auth.uid()) for update;
  if not found then raise exception 'Sipariş bulunamadı.'; end if;
  if s.kurumsal or s.durum not in ('yeni','odeme_onaylandi','hazirlaniyor','hazir') then
    raise exception 'Bu sipariş artık buradan değiştirilemez. Lütfen bize ulaşın.';
  end if;
  return s;
end $$;

create or replace function public.siparis_zaman_degistir(p_no text, p_telefon text, p_kalem bigint, p_tarih date, p_saat text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  simdi timestamp := now() at time zone 'Europe/Istanbul';
  s public.siparisler; c public.siparis_kalemleri; u public.urunler; d public.dilimler; v_bolge text; v_90 boolean;
  v_son time; v_haz int; v_gun int; v_kap int; v_yazi text;
begin
  s := public.siparis_musteri_bul(p_no, p_telefon);
  select * into c from public.siparis_kalemleri where id = p_kalem and siparis_id = s.id;
  if not found then raise exception 'Ürün bulunamadı.'; end if;
  select * into u from public.urunler where kod = c.urun_kodu;
  select bolge, doksan_dk into v_bolge, v_90 from public.mahalleler where ilce = s.ilce and ad = s.mahalle and aktif limit 1;
  if v_bolge is null then raise exception 'Bu sipariş için lütfen bize ulaşın.'; end if;
  v_son := coalesce((select deger from public.ayarlar where anahtar = 'son_siparis'), '16:00')::time;
  v_haz := coalesce((select deger from public.ayarlar where anahtar = 'hazirlik_dk'), '60')::int;
  v_gun := coalesce((select deger from public.ayarlar where anahtar = 'gun_sayisi'), '60')::int;
  v_kap := coalesce((select deger from public.ayarlar where anahtar = 'gunluk_kapasite'), '50')::int;
  select * into d from public.dilimler where kod = p_saat and aktif;
  if not found or p_tarih is null or p_tarih < simdi::date or p_tarih >= simdi::date + v_gun
     or exists (select 1 from public.kapali_gunler where tarih = p_tarih)
     or (u.tip in ('celenk','ferforje') and d.grup <> 'celenk')
     or (u.tip not in ('celenk','ferforje') and d.grup not in (v_bolge, 'doksan'))
     or (u.hazirlik_gun > 0 and p_tarih < simdi::date + u.hazirlik_gun)
     or (d.grup = 'doksan' and not (v_90 and u.doksan_dk and p_tarih = simdi::date
          and simdi::time >= d.bas and simdi::time <= d.bit - interval '90 minutes'))
     or (d.grup <> 'doksan' and p_tarih = simdi::date and (simdi::time >= v_son or simdi::time > d.bit - make_interval(mins => v_haz))) then
    raise exception 'Seçilen teslimat zamanı uygun değil.';
  end if;
  if p_tarih <> c.tarih and (select count(distinct x.siparis_id) from public.siparis_kalemleri x join public.siparisler y on y.id = x.siparis_id
      where x.tarih = p_tarih and y.durum <> 'iptal' and y.id <> s.id and not y.kurumsal)
      >= coalesce((select a.deger::int from public.ayarlar a where a.anahtar = 'kapasite_' || p_tarih::text), v_kap) then
    raise exception 'Seçtiğiniz gün dolu. Başka bir gün seçin.';
  end if;
  v_yazi := case when d.grup = 'doksan' then '90 dakika içinde'
    when d.bas = d.bit then to_char(d.bas,'HH24:MI') else to_char(d.bas,'HH24:MI') || '–' || to_char(d.bit,'HH24:MI') end;
  if p_tarih = c.tarih and d.kod = c.saat then return; end if;
  update public.siparis_kalemleri set tarih = p_tarih, saat = d.kod, saat_yazi = v_yazi where id = c.id;
  insert into public.islem_kayitlari (kullanici_id, kim, tablo, kayit, siparis_id, islem, degisiklik)
  values (auth.uid(), 'Müşteri', 'siparis_kalemleri', s.no, s.id, 'değiştirdi',
    jsonb_build_object('tarih', jsonb_build_array(c.tarih, p_tarih), 'saat_yazi', jsonb_build_array(c.saat_yazi, v_yazi)));
  begin perform public.bildirim_panele('Teslimat zamanı değişti', s.no || ' · ' || to_char(p_tarih,'DD.MM') || ' ' || v_yazi);
  exception when others then null; end;
end $$;

create or replace function public.siparis_not_degistir(p_no text, p_telefon text, p_not text, p_yazilar jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare s public.siparisler; c public.siparis_kalemleri; y jsonb; v_yeni text; v_celenk boolean; v_degisti boolean := false;
begin
  s := public.siparis_musteri_bul(p_no, p_telefon);
  if char_length(coalesce(p_not,'')) > 300 then raise exception 'Not en fazla 300 karakter olabilir.'; end if;
  if coalesce(jsonb_typeof(p_yazilar), '') <> 'array' or jsonb_array_length(p_yazilar) > 10 then raise exception 'Bilgiler okunamadı.'; end if;
  if trim(coalesce(p_not,'')) <> coalesce(s.siparis_notu,'') then
    update public.siparisler set siparis_notu = trim(coalesce(p_not,'')) where id = s.id; v_degisti := true;
  end if;
  for y in select * from jsonb_array_elements(p_yazilar) loop
    select * into c from public.siparis_kalemleri where id = (y->>'id')::bigint and siparis_id = s.id;
    if not found then raise exception 'Ürün bulunamadı.'; end if;
    select u.tip in ('celenk','ferforje') into v_celenk from public.urunler u where u.kod = c.urun_kodu;
    v_yeni := trim(coalesce(y->>'yazi',''));
    if coalesce(v_celenk, false) then
      if char_length(v_yeni) not between 2 and 120 then raise exception 'Çelenk yazısı 2-120 karakter olmalı.'; end if;
      if v_yeni = c.celenk_yazisi then continue; end if;
      update public.siparis_kalemleri set celenk_yazisi = v_yeni where id = c.id;
    else
      if char_length(v_yeni) > 250 then raise exception 'Hediye mesajı en fazla 250 karakter olabilir.'; end if;
      if v_yeni = coalesce(c.secim->>'hediyeMesaji','') then continue; end if;
      update public.siparis_kalemleri set secim = coalesce(secim,'{}'::jsonb) || jsonb_build_object('hediyeMesaji', v_yeni) where id = c.id;
    end if;
    v_degisti := true;
    insert into public.islem_kayitlari (kullanici_id, kim, tablo, kayit, siparis_id, islem, degisiklik)
    values (auth.uid(), 'Müşteri', 'siparis_kalemleri', s.no, s.id, 'değiştirdi',
      jsonb_build_object('yazi', jsonb_build_array(coalesce(nullif(c.celenk_yazisi,''), c.secim->>'hediyeMesaji', ''), v_yeni)));
  end loop;
  if v_degisti then
    begin perform public.bildirim_panele('Sipariş notu değişti', s.no || ' · yazdırdıysanız yeniden yazdırın');
    exception when others then null; end;
  end if;
end $$;

create or replace function public.siparis_musteri_iptal(p_no text, p_telefon text, p_sebep text) returns void
language plpgsql security definer set search_path = '' as $$
declare s public.siparisler;
begin
  s := public.siparis_musteri_bul(p_no, p_telefon);
  -- Stok, puan ve kupon geri alma mevcut iptal tetikleyicileriyle yapılır.
  update public.siparisler set durum = 'iptal', iptal_sebebi = left('Müşteri iptal etti' || coalesce(': ' || nullif(trim(p_sebep),''), ''), 200) where id = s.id;
  begin perform public.bildirim_panele('Müşteri siparişi iptal etti', s.no || ' · ' || s.mahalle);
  exception when others then null; end;
end $$;

-- Yönetim: alıcı, adres, not, kart/çelenk yazısı, gün ve saat. Teslim edilen ve iptal edilen sipariş değiştirilemez.
create or replace function public.siparis_guncelle(p_id uuid, p jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare s public.siparisler; c public.siparis_kalemleri; y jsonb; m public.mahalleler; d public.dilimler; v_tarih date; v_saat text; v_saat_yazi text; v_yazi text; v_celenk boolean;
begin
  if not public.yetkili('siparis') then raise exception 'Yetkiniz yok.'; end if;
  select * into s from public.siparisler where id = p_id for update;
  if not found or s.durum in ('iptal','teslim_edildi') then raise exception 'Teslim edilen veya iptal edilen sipariş değiştirilemez.'; end if;
  select * into m from public.mahalleler where id = (p->>'mahalle_id')::int;
  begin
    update public.siparisler set
      alici_adi = trim(coalesce(p->>'alici_adi', alici_adi)),
      alici_telefon = regexp_replace(coalesce(p->>'alici_telefon', alici_telefon), '[^0-9+]', '', 'g'),
      acik_adres = trim(coalesce(p->>'acik_adres', acik_adres)),
      ilce = coalesce(m.ilce, ilce), mahalle = coalesce(m.ad, mahalle),
      -- Adres değiştiyse eski harita işareti kullanılmaz.
      lat = case when trim(coalesce(p->>'acik_adres', acik_adres)) <> acik_adres or coalesce(m.ad, mahalle) <> mahalle then null else lat end,
      lng = case when trim(coalesce(p->>'acik_adres', acik_adres)) <> acik_adres or coalesce(m.ad, mahalle) <> mahalle then null else lng end,
      siparis_notu = left(trim(coalesce(p->>'siparis_notu', siparis_notu)), 300)
    where id = p_id;
  exception when check_violation or not_null_violation then
    raise exception 'Alıcı adı, telefonu (en az 10 rakam) ve adresi kontrol edin.';
  end;
  for y in select * from jsonb_array_elements(coalesce(p->'kalemler','[]'::jsonb)) loop
    select * into c from public.siparis_kalemleri where id = (y->>'id')::bigint and siparis_id = p_id;
    if not found then raise exception 'Ürün bulunamadı.'; end if;
    select u.tip in ('celenk','ferforje') into v_celenk from public.urunler u where u.kod = c.urun_kodu;
    v_tarih := coalesce((y->>'tarih')::date, c.tarih); v_saat := c.saat; v_saat_yazi := c.saat_yazi;
    if v_tarih <> c.tarih and v_tarih < (now() at time zone 'Europe/Istanbul')::date then raise exception 'Geçmiş bir gün seçilemez.'; end if;
    if coalesce(y->>'saat','') <> '' and y->>'saat' is distinct from c.saat then
      select * into d from public.dilimler where kod = y->>'saat';
      if not found then raise exception 'Saat bulunamadı.'; end if;
      v_saat := d.kod;
      v_saat_yazi := case when d.grup = 'doksan' then '90 dakika içinde'
        when d.bas = d.bit then to_char(d.bas,'HH24:MI') else to_char(d.bas,'HH24:MI') || '–' || to_char(d.bit,'HH24:MI') end;
    end if;
    v_yazi := trim(coalesce(y->>'yazi', case when coalesce(v_celenk,false) then c.celenk_yazisi else c.secim->>'hediyeMesaji' end, ''));
    if char_length(v_yazi) > (case when coalesce(v_celenk,false) then 120 else 250 end) then raise exception 'Yazı çok uzun.'; end if;
    update public.siparis_kalemleri set tarih = v_tarih, saat = v_saat, saat_yazi = v_saat_yazi,
      celenk_yazisi = case when coalesce(v_celenk,false) then v_yazi else celenk_yazisi end,
      secim = case when coalesce(v_celenk,false) then secim else coalesce(secim,'{}'::jsonb) || jsonb_build_object('hediyeMesaji', v_yazi) end
    where id = c.id;
    if v_tarih <> c.tarih or v_saat_yazi <> c.saat_yazi or v_yazi <> coalesce(case when coalesce(v_celenk,false) then c.celenk_yazisi else c.secim->>'hediyeMesaji' end, '') then
      insert into public.islem_kayitlari (kullanici_id, kim, tablo, kayit, siparis_id, islem, degisiklik)
      values (auth.uid(), case when public.yonetici_mi() then 'Yönetici' else 'Personel' end, 'siparis_kalemleri', s.no, s.id, 'değiştirdi',
        jsonb_build_object('tarih', jsonb_build_array(c.tarih, v_tarih), 'saat_yazi', jsonb_build_array(c.saat_yazi, v_saat_yazi),
          'yazi', jsonb_build_array(coalesce(nullif(c.celenk_yazisi,''), c.secim->>'hediyeMesaji', ''), v_yazi)));
    end if;
  end loop;
end $$;

create or replace function public.siparis_sorgula(p_no text, p_telefon text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('no', s.no, 'durum', s.durum, 'toplam', s.toplam, 'sorun', s.sorun, 'lat', s.lat, 'lng', s.lng,
    'onay', (select o.token from public.onaylar o where o.siparis_id = s.id and s.durum = 'hazirlaniyor' and o.durum = 'bekliyor' and o.gonderim > now() - interval '15 minutes'),
    'kurye', case when s.durum = 'kuryede' and g.lat is not null then jsonb_build_object('lat', g.lat, 'lng', g.lng, 'zaman', g.zaman) end,
    'kurumsal', s.kurumsal, 'siparis_notu', s.siparis_notu, 'ilce', s.ilce, 'mahalle', s.mahalle,
    'kalemler', (select jsonb_agg(jsonb_build_object('id', k.id, 'ad', k.ad, 'adet', k.adet, 'tarih', k.tarih, 'saat', k.saat, 'saat_yazi', k.saat_yazi, 'urun_kodu', k.urun_kodu,
                   'celenk_yazisi', k.celenk_yazisi, 'secim', jsonb_build_object('hediyeMesaji', coalesce(k.secim->>'hediyeMesaji',''))) order by k.id)
                 from public.siparis_kalemleri k where k.siparis_id = s.id))
  from public.siparisler s left join public.kurye_gorevleri g on g.siparis_id = s.id
  where s.no = upper(trim(p_no))
    and (s.gonderen_telefon = regexp_replace(coalesce(p_telefon,''), '[^0-9+]', '', 'g') or s.kullanici_id = auth.uid())
$$;

revoke execute on function public.siparis_musteri_bul(text,text) from public, anon, authenticated;
revoke execute on function public.siparis_zaman_degistir(text,text,bigint,date,text), public.siparis_not_degistir(text,text,text,jsonb),
  public.siparis_musteri_iptal(text,text,text), public.siparis_guncelle(uuid,jsonb) from public, anon;
grant execute on function public.siparis_zaman_degistir(text,text,bigint,date,text), public.siparis_not_degistir(text,text,text,jsonb),
  public.siparis_musteri_iptal(text,text,text) to anon, authenticated;
grant execute on function public.siparis_guncelle(uuid,jsonb) to authenticated;
