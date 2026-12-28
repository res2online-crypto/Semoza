-- İptal/iade/fiyat düzeltme, işlem kayıtları, teslim denemeleri, personel yetkileri, malzeme reçetesi,
-- fotoğraflı yorum, favori fiyatı, yedek. Yalnızca ekleme yapar; mevcut veriyi silmez.
alter table public.siparisler add column iptal_sebebi text not null default '', add column ilk_toplam int,
  add column duzeltme_sebebi text not null default '', add column malzeme_dusuldu boolean not null default false;
alter table public.favoriler add column fiyat int;
alter table public.yorumlar add column foto text not null default '';
grant select (foto) on public.yorumlar to anon;

create table public.personel (
  kullanici_id uuid primary key references auth.users(id) on delete cascade,
  ad text not null check (char_length(ad) between 1 and 60), eposta text not null default '',
  yetkiler text[] not null default '{}' check (yetkiler <@ array['siparis','urun','musteri','rapor']), aktif boolean not null default true
);
create table public.islem_kayitlari (
  id bigint generated always as identity primary key, tarih timestamptz not null default now(), kullanici_id uuid,
  kim text not null, tablo text not null, kayit text not null default '', siparis_id uuid, islem text not null, degisiklik jsonb
);
create index islem_siparis on public.islem_kayitlari(siparis_id);
create table public.teslim_denemeleri (
  id bigint generated always as identity primary key, siparis_id uuid not null references public.siparisler(id) on delete cascade,
  neden text not null default '', kurye_id uuid, tarih timestamptz not null default now()
);
create table public.malzemeler (
  id bigint generated always as identity primary key, ad text not null unique check (char_length(ad) between 1 and 80),
  birim text not null default 'adet', stok numeric not null default 0, esik numeric not null default 0
);
create table public.recete (
  urun_kodu text not null references public.urunler(kod) on delete cascade,
  malzeme_id bigint not null references public.malzemeler(id) on delete cascade,
  miktar numeric not null check (miktar > 0), primary key (urun_kodu, malzeme_id)
);

create function public.yetkili(p text) returns boolean language sql stable security definer set search_path = '' as $$
  select public.yonetici_mi() or exists (select 1 from public.personel where kullanici_id = auth.uid() and aktif and p = any(yetkiler))
$$;
create function public.benim_yetkilerim() returns text[] language sql stable security definer set search_path = '' as $$
  select case when public.yonetici_mi() then array['sahip']
    else coalesce((select yetkiler from public.personel where kullanici_id = auth.uid() and aktif), '{}') end
$$;

do $$
declare t text;
begin
  foreach t in array array['personel','islem_kayitlari','teslim_denemeleri','malzemeler','recete'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
  -- İşlem kayıtları ve personel listesi yalnızca işletme sahibine; kayıtlar değiştirilemez.
  revoke insert, update, delete on public.islem_kayitlari from authenticated;
end $$;
create policy personel_sahip on public.personel for all to authenticated using ((select public.yonetici_mi())) with check ((select public.yonetici_mi()));
create policy kayit_sahip on public.islem_kayitlari for select to authenticated using ((select public.yonetici_mi()));
create policy deneme_oku on public.teslim_denemeleri for select to authenticated using ((select public.yetkili('siparis')));
create policy malzeme_urun on public.malzemeler for all to authenticated using ((select public.yetkili('urun'))) with check ((select public.yetkili('urun')));
create policy recete_urun on public.recete for all to authenticated using ((select public.yetkili('urun'))) with check ((select public.yetkili('urun')));

-- Personel için ek izinler (mevcut yönetici kuralları aynen kalır)
create policy p_siparis_oku on public.siparisler for select to authenticated using ((select public.yetkili('siparis') or public.yetkili('rapor')));
create policy p_siparis_yaz on public.siparisler for update to authenticated using ((select public.yetkili('siparis'))) with check ((select public.yetkili('siparis')));
create policy p_kalem_oku on public.siparis_kalemleri for select to authenticated using ((select public.yetkili('siparis') or public.yetkili('rapor')));
create policy p_gorev_oku on public.kurye_gorevleri for select to authenticated using ((select public.yetkili('siparis') or public.yetkili('rapor')));
create policy p_gorev_yaz on public.kurye_gorevleri for update to authenticated using ((select public.yetkili('siparis'))) with check ((select public.yetkili('siparis')));
create policy p_onay on public.onaylar for all to authenticated using ((select public.yetkili('siparis'))) with check ((select public.yetkili('siparis')));
create policy p_kurye_oku on public.kuryeler for select to authenticated using ((select public.yetkili('siparis') or public.yetkili('rapor')));
create policy p_urun_oku on public.urunler for select to authenticated using ((select public.yetkili('siparis')));
create policy p_urun on public.urunler for all to authenticated using ((select public.yetkili('urun'))) with check ((select public.yetkili('urun')));
create policy p_kategori on public.kategoriler for all to authenticated using ((select public.yetkili('urun'))) with check ((select public.yetkili('urun')));
create policy p_profil on public.profiller for select to authenticated using ((select public.yetkili('musteri')));
create policy p_yorum on public.yorumlar for all to authenticated using ((select public.yetkili('musteri'))) with check ((select public.yetkili('musteri')));
create policy p_stok_bildirim on public.stok_bildirimleri for all to authenticated using ((select public.yetkili('musteri'))) with check ((select public.yetkili('musteri')));
create policy p_iade_oku on public.iadeler for select to authenticated using ((select public.yetkili('rapor') or public.yetkili('siparis')));
create policy p_maliyet_oku on public.urun_maliyet for select to authenticated using ((select public.yetkili('rapor')));
create policy p_urun_gorsel on storage.objects for all to authenticated
  using (bucket_id = 'urun-gorselleri' and (select public.yetkili('urun'))) with check (bucket_id = 'urun-gorselleri' and (select public.yetkili('urun')));
create policy p_hazirlik_gorsel on storage.objects for insert to authenticated
  with check (bucket_id = 'urun-gorselleri' and name like 'hazirlik/%' and (select public.yetkili('siparis')));
create policy p_siparis_gorsel on storage.objects for select to authenticated
  using (bucket_id in ('musteri-gorselleri','teslim-fotograflari') and (select public.yetkili('siparis')));

create function public.personel_ekle(p_eposta text, p_ad text, p_yetkiler text[]) returns void language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if not public.yonetici_mi() then raise exception 'Yetkiniz yok.'; end if;
  select id into v_id from auth.users where lower(email) = lower(trim(p_eposta));
  if v_id is null then raise exception 'Bu e-postayla üyelik yok. Personel önce mağaza sitesinden üye olmalı.'; end if;
  insert into public.personel (kullanici_id, ad, eposta, yetkiler) values (v_id, trim(p_ad), lower(trim(p_eposta)), p_yetkiler)
  on conflict (kullanici_id) do update set ad = excluded.ad, yetkiler = excluded.yetkiler, aktif = true;
end $$;

-- İşlem kayıtları. Kayıt tutulamazsa asıl işlem yine de yapılır.
create function public.kayit_tut() returns trigger language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_kim text; yeni jsonb; eski jsonb; r jsonb; fark jsonb;
begin
  begin
    if tg_op <> 'DELETE' then yeni := to_jsonb(new) - array['token','lat','lng','zaman']; end if;
    if tg_op <> 'INSERT' then eski := to_jsonb(old) - array['token','lat','lng','zaman']; end if;
    r := coalesce(yeni, eski);
    -- Sipariş oluşturulurken aynı işlem içindeki ara adımlar kaydedilmez.
    if tg_table_name = 'siparisler' and tg_op = 'UPDATE' and old.olusturma = now() then return null; end if;
    if tg_op = 'UPDATE' then
      select jsonb_object_agg(n.key, jsonb_build_array(o.value, n.value)) into fark
        from jsonb_each(yeni) n join jsonb_each(eski) o using (key) where n.value is distinct from o.value;
      if fark is null then return null; end if;
    else fark := r; end if;
    v_kim := case
      when v_uid is null then 'Bağlantı veya sistem'
      when public.yonetici_mi() then 'Yönetici'
      else coalesce((select 'Personel: ' || ad from public.personel where kullanici_id = v_uid and aktif),
                    (select 'Kurye: ' || ad from public.kuryeler where kullanici_id = v_uid), 'Müşteri') end;
    -- Sipariş dışındaki tablolarda yalnızca yönetici ve personel hareketleri tutulur.
    if tg_table_name <> 'siparisler' and v_kim <> 'Yönetici' and v_kim not like 'Personel:%' then return null; end if;
    insert into public.islem_kayitlari (kullanici_id, kim, tablo, kayit, siparis_id, islem, degisiklik)
    values (v_uid, v_kim, tg_table_name, coalesce(r->>'no', r->>'kod', r->>'anahtar', r->>'ad', r->>'id', r->>'urun_kodu', ''),
      case when tg_table_name = 'siparisler' then (r->>'id')::uuid else (r->>'siparis_id')::uuid end,
      case tg_op when 'INSERT' then 'ekledi' when 'UPDATE' then 'değiştirdi' else 'sildi' end, fark);
  exception when others then raise warning 'işlem kaydı tutulamadı: %', sqlerrm;
  end;
  return null;
end $$;
create trigger kayit after update on public.siparisler for each row execute function public.kayit_tut();
do $$
declare t text;
begin
  foreach t in array array['urunler','ayarlar','kuponlar','mahalleler','dilimler','kapali_gunler','kategoriler','sayfalar','iadeler','personel','malzemeler','recete','kurye_gorevleri','kuryeler'] loop
    execute format('create trigger kayit after insert or update or delete on public.%I for each row execute function public.kayit_tut()', t);
  end loop;
end $$;

-- Tutarı yalnızca işletme sahibi değiştirebilir.
create function public.tutar_koru() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.toplam <> old.toplam and auth.uid() is not null and old.olusturma <> now() and not public.yonetici_mi() then
    raise exception 'Tutarı yalnızca yönetici değiştirebilir.';
  end if;
  return new;
end $$;
create trigger tutar_koru before update of toplam on public.siparisler for each row execute function public.tutar_koru();

create function public.siparis_iptal_et(p_id uuid, p_sebep text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.yetkili('siparis') then raise exception 'Yetkiniz yok.'; end if;
  if char_length(trim(coalesce(p_sebep,''))) < 2 then raise exception 'İptal sebebini yazın.'; end if;
  update public.siparisler set durum = 'iptal', iptal_sebebi = left(trim(p_sebep), 200) where id = p_id and durum <> 'iptal';
  if not found then raise exception 'Sipariş zaten iptal.'; end if;
end $$;
create function public.siparis_fiyat_duzelt(p_id uuid, p_toplam int, p_sebep text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.yonetici_mi() then raise exception 'Yetkiniz yok.'; end if;
  if p_toplam is null or p_toplam not between 1 and 10000000 then raise exception 'Geçerli bir tutar yazın.'; end if;
  if char_length(trim(coalesce(p_sebep,''))) < 2 then raise exception 'Düzeltme sebebini yazın.'; end if;
  update public.siparisler set ilk_toplam = coalesce(ilk_toplam, toplam), toplam = p_toplam, duzeltme_sebebi = left(trim(p_sebep), 200)
  where id = p_id and durum <> 'iptal';
  if not found then raise exception 'İptal edilen siparişin tutarı değiştirilemez.'; end if;
end $$;
create function public.siparis_iade(p_id uuid, p_tutar int, p_sebep text) returns void language plpgsql security definer set search_path = '' as $$
declare v_toplam int; v_durum text;
begin
  if not public.yonetici_mi() then raise exception 'Yetkiniz yok.'; end if;
  select toplam, durum into v_toplam, v_durum from public.siparisler where id = p_id;
  if v_toplam is null or v_durum = 'iptal' then raise exception 'İptal edilen siparişe iade girilmez.'; end if;
  if p_tutar is null or p_tutar not between 1 and v_toplam then raise exception 'İade tutarı 1 ile % TL arasında olmalı.', v_toplam; end if;
  insert into public.iadeler (siparis_id, tutar, sebep) values (p_id, p_tutar, left(trim(coalesce(p_sebep,'')), 200))
  on conflict (siparis_id) do update set tutar = excluded.tutar, sebep = excluded.sebep, tarih = now();
end $$;

create function public.deneme_tut() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.durum = 'teslim_edilemedi' and old.durum <> 'teslim_edilemedi' then
    insert into public.teslim_denemeleri (siparis_id, neden, kurye_id)
    values (new.id, new.sorun, (select kurye_id from public.kurye_gorevleri where siparis_id = new.id));
  end if;
  return null;
end $$;
create trigger deneme_tut after update of durum on public.siparisler for each row execute function public.deneme_tut();
create function public.teslim_yeniden(p_id uuid, p_tarih date, p_saat text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.yetkili('siparis') then raise exception 'Yetkiniz yok.'; end if;
  if p_tarih is null or p_tarih < (now() at time zone 'Europe/Istanbul')::date then raise exception 'Bugün veya sonrası bir gün seçin.'; end if;
  if char_length(trim(coalesce(p_saat,''))) not between 1 and 30 then raise exception 'Saat yazın.'; end if;
  if not exists (select 1 from public.siparisler where id = p_id and durum = 'teslim_edilemedi') then raise exception 'Sipariş "teslim edilemedi" durumunda değil.'; end if;
  update public.siparis_kalemleri set tarih = p_tarih, saat_yazi = trim(p_saat) where siparis_id = p_id;
  update public.siparisler set durum = 'hazirlaniyor', sorun = '' where id = p_id;
end $$;

-- Hazırlık başlayınca reçetedeki malzemeler stoktan bir kez düşer (eksiye inebilir: eksik demektir).
create function public.malzeme_dus() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.durum in ('hazirlaniyor','hazir','kuryede','teslim_edildi') and new.durum <> old.durum and not new.malzeme_dusuldu then
    update public.malzemeler m set stok = m.stok - x.toplam from (
      select r.malzeme_id, sum(r.miktar * k.adet) as toplam from public.siparis_kalemleri k
      join public.recete r on r.urun_kodu = k.urun_kodu where k.siparis_id = new.id group by r.malzeme_id) x
    where m.id = x.malzeme_id;
    new.malzeme_dusuldu := true;
  end if;
  return new;
end $$;
create trigger malzeme_dus before update of durum on public.siparisler for each row execute function public.malzeme_dus();

create function public.favori_fiyat() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.fiyat := (select coalesce(indirimli, fiyat) from public.urunler where kod = new.urun_kodu);
  return new;
end $$;
create trigger favori_fiyat before insert on public.favoriler for each row execute function public.favori_fiyat();

-- Fotoğraflı yorum: fotoğraf yalnızca yorum onaylanınca herkese görünür.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('yorum-fotograflari','yorum-fotograflari', false, 8388608, array['image/jpeg','image/png','image/webp']);
create policy yorum_foto_yukle on storage.objects for insert to authenticated
  with check (bucket_id = 'yorum-fotograflari' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy yorum_foto_oku on storage.objects for select to anon, authenticated
  using (bucket_id = 'yorum-fotograflari' and (exists (select 1 from public.yorumlar y where y.foto = storage.objects.name and y.onay) or public.yetkili('musteri')));
create function public.yorum_foto(p_kod text, p_foto text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or p_foto not like auth.uid()::text || '/%'
     or not exists (select 1 from storage.objects where bucket_id = 'yorum-fotograflari' and name = p_foto) then raise exception 'Fotoğraf eklenemedi.'; end if;
  update public.yorumlar set foto = p_foto, onay = false where urun_kodu = p_kod and kullanici_id = auth.uid();
  if not found then raise exception 'Önce yorumunuzu gönderin.'; end if;
end $$;

-- Telefona indirilebilen tam veri yedeği (yalnızca işletme sahibi).
create function public.yedek_al() returns jsonb language plpgsql security definer set search_path = '' as $$
declare t text; j jsonb; sonuc jsonb := '{}';
begin
  if not public.yonetici_mi() then raise exception 'Yetkiniz yok.'; end if;
  for t in select tablename from pg_tables where schemaname = 'public' order by 1 loop
    execute format('select coalesce(jsonb_agg(x), ''[]'') from public.%I x', t) into j;
    sonuc := sonuc || jsonb_build_object(t, j);
  end loop;
  return sonuc;
end $$;

-- Kurye listesine yalnızca sıralama için konum eklenir.
do $$
declare d text := pg_get_functiondef('public.kurye_listem()'::regprocedure);
  eski text := '''bana'', g.kurye_id is not null';
begin
  if position(eski in d) = 0 then raise exception 'kurye_listem beklenenden farklı'; end if;
  execute replace(d, eski, eski || ', ''lat'', s.lat, ''lng'', s.lng');
end $$;

revoke execute on function public.benim_yetkilerim(), public.personel_ekle(text,text,text[]), public.siparis_iptal_et(uuid,text), public.siparis_fiyat_duzelt(uuid,int,text),
  public.siparis_iade(uuid,int,text), public.teslim_yeniden(uuid,date,text), public.yorum_foto(text,text), public.yedek_al() from public, anon;
grant execute on function public.benim_yetkilerim(), public.personel_ekle(text,text,text[]), public.siparis_iptal_et(uuid,text), public.siparis_fiyat_duzelt(uuid,int,text),
  public.siparis_iade(uuid,int,text), public.teslim_yeniden(uuid,date,text), public.yorum_foto(text,text), public.yedek_al() to authenticated;
revoke execute on function public.kayit_tut(), public.tutar_koru(), public.deneme_tut(), public.malzeme_dus(), public.favori_fiyat() from public, anon, authenticated;
revoke execute on function public.yetkili(text) from public;
grant execute on function public.yetkili(text) to anon, authenticated;
