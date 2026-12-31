-- QR kodlu hediye: gönderen fotoğraf, ses veya kısa video ekler; karttaki QR ile açılır.
-- Dosyalar teslimattan 90 gün sonra (iptalde hemen) silinir.
create table public.hediye_medya (
  siparis_id uuid primary key references public.siparisler(id) on delete cascade,
  token text not null unique default replace(gen_random_uuid()::text, '-', ''),
  foto text not null default '', ses text not null default '', video text not null default '',
  olusturma timestamptz not null default now()
);
alter table public.hediye_medya enable row level security;
revoke all on public.hediye_medya from anon, authenticated;
grant select, delete on public.hediye_medya to authenticated;
create policy hediye_yetkili on public.hediye_medya for all to authenticated using ((select public.yetkili('siparis'))) with check ((select public.yetkili('siparis')));

insert into public.ayarlar (anahtar, deger) values ('qr_hediye', 'acik') on conflict (anahtar) do nothing;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
 ('hediye-medya','hediye-medya', true, 15728640, array['image/jpeg','image/png','image/webp','audio/mp4','audio/webm','audio/mpeg','audio/aac','audio/x-m4a','video/mp4','video/quicktime','video/webm'])
 on conflict (id) do nothing;
create policy hediye_medya_yukle on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'hediye-medya' and name ~ '^[0-9a-f-]{36}\.(jpg|png|webp|m4a|webm|mp3|aac|mp4|mov)$');
create policy hediye_medya_yetkili on storage.objects for select to authenticated using (bucket_id = 'hediye-medya' and (select public.yetkili('siparis')));
create policy hediye_medya_sil on storage.objects for delete to authenticated using (bucket_id = 'hediye-medya' and (select public.yetkili('siparis')));

create function public.hediye_kaydet(p_no text, p_telefon text, p_foto text, p_ses text, p_video text) returns void
language plpgsql security definer set search_path = '' as $$
declare s public.siparisler; y text;
begin
  s := public.siparis_musteri_bul(p_no, p_telefon);
  if coalesce((select deger from public.ayarlar where anahtar = 'qr_hediye'), 'acik') = 'kapali' then raise exception 'QR hediye şu an kapalı.'; end if;
  foreach y in array array[coalesce(p_foto,''), coalesce(p_ses,''), coalesce(p_video,'')] loop
    if y <> '' and not exists (select 1 from storage.objects where bucket_id = 'hediye-medya' and name = y) then raise exception 'Dosya bulunamadı. Tekrar yükleyin.'; end if;
  end loop;
  if coalesce(p_foto,'') || coalesce(p_ses,'') || coalesce(p_video,'') = '' then
    delete from public.hediye_medya where siparis_id = s.id; return;
  end if;
  insert into public.hediye_medya (siparis_id, foto, ses, video) values (s.id, coalesce(p_foto,''), coalesce(p_ses,''), coalesce(p_video,''))
  on conflict (siparis_id) do update set foto = excluded.foto, ses = excluded.ses, video = excluded.video;
  begin perform public.bildirim_panele('QR hediye eklendi', s.no || ' · notu yazdırdıysanız yeniden yazdırın');
  exception when others then null; end;
end $$;

-- Gönderen, eklediklerini görür.
create function public.hediye_durum(p_no text, p_telefon text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('foto', h.foto, 'ses', h.ses, 'video', h.video)
  from public.siparisler s join public.hediye_medya h on h.siparis_id = s.id
  where s.no = upper(trim(p_no)) and (s.gonderen_telefon = regexp_replace(coalesce(p_telefon,''), '[^0-9+]', '', 'g') or s.kullanici_id = auth.uid())
$$;

-- Karttaki QR: yalnızca tahmin edilemeyen kodla açılır; gizli gönderenin adı verilmez.
create function public.hediye_ac(p_token text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('foto', h.foto, 'ses', h.ses, 'video', h.video,
    'gonderen', case when s.gonderen_gizli then '' else s.gonderen_adi end,
    'mesaj', coalesce((select k.secim->>'hediyeMesaji' from public.siparis_kalemleri k where k.siparis_id = s.id and coalesce(k.secim->>'hediyeMesaji','') <> '' order by k.id limit 1), ''))
  from public.hediye_medya h join public.siparisler s on s.id = h.siparis_id
  where h.token = p_token and s.durum <> 'iptal'
    and (select max(k.tarih) from public.siparis_kalemleri k where k.siparis_id = s.id) + 90 >= (now() at time zone 'Europe/Istanbul')::date
$$;

-- Silinecek dosyalar: süresi dolan, iptal edilen, değiştirilen veya sahipsiz kalanlar.
create function public.hediye_temizlenecekler() returns setof text language plpgsql security definer set search_path = '' as $$
begin
  delete from public.hediye_medya h using public.siparisler s where s.id = h.siparis_id
    and (s.durum = 'iptal' or (select max(k.tarih) from public.siparis_kalemleri k where k.siparis_id = s.id) + 90 < (now() at time zone 'Europe/Istanbul')::date);
  return query select o.name from storage.objects o where o.bucket_id = 'hediye-medya' and o.created_at < now() - interval '1 day'
    and not exists (select 1 from public.hediye_medya h where o.name in (h.foto, h.ses, h.video)) limit 500;
end $$;

revoke execute on function public.hediye_kaydet(text,text,text,text,text), public.hediye_durum(text,text), public.hediye_ac(text), public.hediye_temizlenecekler() from public, anon, authenticated;
grant execute on function public.hediye_kaydet(text,text,text,text,text), public.hediye_durum(text,text), public.hediye_ac(text) to anon, authenticated;
grant execute on function public.hediye_temizlenecekler() to service_role;

-- Her gece silme işlevi çağrılır (adres, bildirim işlevinin adresinden türetilir).
select cron.schedule('semoza-hediye-temizle', '30 0 * * *', $cron$
  select net.http_post(url := replace(adres, '/bildirim', '/hediye-temizle'), body := '{}'::jsonb) from public.bildirim_sistemi where id = 1 and adres like '%/bildirim'
$cron$);
