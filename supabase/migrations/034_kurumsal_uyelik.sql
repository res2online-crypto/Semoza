-- Ayrı kurumsal üyelik: vergi bilgileri + vergi levhası; onaylı firma yalnızca çelenk/ferforjeyi doğrudan sipariş eder.
create schema if not exists yedek_20261229_kurumsal;
create table yedek_20261229_kurumsal.kurumsal_firmalar as select * from public.kurumsal_firmalar;
create table yedek_20261229_kurumsal.siparisler as select * from public.siparisler;

alter table public.kurumsal_firmalar
  add column vergi_dairesi text not null default '' check (char_length(vergi_dairesi) <= 60),
  add column adres text not null default '' check (char_length(adres) <= 300),
  add column levha_yolu text not null default '' check (char_length(levha_yolu) <= 120);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('vergi-levhalari', 'vergi-levhalari', false, 10485760, array['image/jpeg','image/png','image/webp','image/heic','image/heif','application/pdf'])
on conflict (id) do nothing;
create policy vergi_levhasi_yukle on storage.objects for insert to authenticated
  with check (bucket_id = 'vergi-levhalari' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy vergi_levhasi_oku on storage.objects for select to authenticated
  using (bucket_id = 'vergi-levhalari' and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.yonetici_mi())));

create or replace function public.kurumsal_basvur(p jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare v_vergi text := regexp_replace(coalesce(p->>'vergi_no',''), '[^0-9]', '', 'g');
  v_levha text := coalesce(p->>'levha_yolu','');
begin
  if auth.uid() is null then raise exception 'Önce giriş yapın.'; end if;
  if char_length(v_vergi) not between 10 and 11 then raise exception 'Vergi numarası 10 veya 11 rakam olmalı.'; end if;
  if char_length(trim(coalesce(p->>'vergi_dairesi',''))) < 2 then raise exception 'Vergi dairesini yazın.'; end if;
  if char_length(trim(coalesce(p->>'adres',''))) < 10 then raise exception 'İş yeri adresini yazın.'; end if;
  if split_part(v_levha, '/', 1) <> auth.uid()::text
     or not exists (select 1 from storage.objects where bucket_id = 'vergi-levhalari' and name = v_levha) then
    raise exception 'Vergi levhasını yükleyin.';
  end if;
  insert into public.kurumsal_firmalar as f (kullanici_id, firma, tur, yetkili, telefon, vergi_no, vergi_dairesi, adres, levha_yolu, eposta)
  values (auth.uid(), trim(p->>'firma'), trim(p->>'tur'), trim(p->>'yetkili'), regexp_replace(coalesce(p->>'telefon',''), '[^0-9+]', '', 'g'),
    v_vergi, trim(p->>'vergi_dairesi'), trim(p->>'adres'), v_levha, lower(coalesce(auth.jwt()->>'email','')))
  -- Reddedilen firma bilgilerini düzeltip yeniden başvurabilir.
  on conflict (kullanici_id) do update set firma = excluded.firma, tur = excluded.tur, yetkili = excluded.yetkili, telefon = excluded.telefon,
    vergi_no = excluded.vergi_no, vergi_dairesi = excluded.vergi_dairesi, adres = excluded.adres, levha_yolu = excluded.levha_yolu, durum = 'beklemede'
    where f.durum = 'reddedildi';
  if not found then raise exception 'Başvurunuz zaten var.'; end if;
exception
  when check_violation then raise exception 'Bilgileri kontrol edin (telefon en az 10 rakam).';
end $$;

-- Kurumsal hesabın doğrudan siparişi: yalnızca onaylıysa, yalnızca çelenk ve ferforje.
create function public.kurumsal_siparis_kontrol() returns trigger language plpgsql security definer set search_path = '' as $$
declare v_durum text;
begin
  select durum into v_durum from public.kurumsal_firmalar where kullanici_id = auth.uid();
  if v_durum is null or public.yonetici_mi() then return new; end if;
  if v_durum <> 'onayli' then raise exception 'Kurumsal hesabınız henüz onaylanmadı.'; end if;
  if tg_table_name = 'siparisler' then
    new.kurumsal := true;
  elsif not exists (select 1 from public.urunler where kod = new.urun_kodu and tip in ('celenk','ferforje')) then
    raise exception 'Kurumsal hesaptan yalnızca çelenk ve ferforje siparişi verilebilir. Diğer ürünler için teklif isteyin.';
  end if;
  return new;
end $$;
revoke execute on function public.kurumsal_siparis_kontrol() from public, anon, authenticated;
create trigger kurumsal_siparis_kontrol before insert on public.siparisler for each row execute function public.kurumsal_siparis_kontrol();
create trigger kurumsal_kalem_kontrol before insert on public.siparis_kalemleri for each row execute function public.kurumsal_siparis_kontrol();

-- Kurumsal siparişler puan kazandırmaz.
do $$
declare d text := pg_get_functiondef('public.siparis_durum_degisti()'::regprocedure);
  eski text := 'new.durum = ''teslim_edildi'' and new.kullanici_id is not null';
begin
  if position(eski in d) = 0 then raise exception 'siparis_durum_degisti beklenenden farklı'; end if;
  execute replace(d, eski, eski || ' and not new.kurumsal');
end $$;
