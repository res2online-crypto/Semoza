-- Teslim fotoğrafı: kurye fotoğraf çekmeden "teslim edildi" diyemez.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('teslim-fotograflari','teslim-fotograflari', false, 8388608, array['image/jpeg','image/png','image/webp','image/heic']);
-- Yalnızca ekleme: kimse üzerine yazamaz veya silemez; yalnızca yönetici görür.
create policy teslim_foto_yukle on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'teslim-fotograflari' and name ~ '^[0-9a-f-]{36}\.(jpg|png|webp|heic)$');
create policy teslim_foto_yonetici on storage.objects for select to authenticated
  using (bucket_id = 'teslim-fotograflari' and (select public.yonetici_mi()));

alter table public.kurye_gorevleri add column teslim_foto text not null default '', add column teslim_zamani timestamptz;

create or replace function public.kurye_guncelle(p_token uuid, p_islem text, p_lat double precision, p_lng double precision, p_sorun text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_durum text;
begin
  select s.id, s.durum into v_id, v_durum from public.kurye_gorevleri g join public.siparisler s on s.id = g.siparis_id where g.token = p_token;
  if v_id is null or v_durum in ('teslim_edildi','iptal') then raise exception 'Bu görev kapalı.'; end if;
  if p_islem = 'teslim' then raise exception 'Teslim için fotoğraf çekin. Sayfayı yenileyin.'; end if;
  if p_lat is not null then update public.kurye_gorevleri set lat = p_lat, lng = p_lng, zaman = now() where siparis_id = v_id; end if;
  if p_islem = 'yola' then update public.siparisler set durum = 'kuryede', sorun = '' where id = v_id;
  elsif p_islem = 'basarisiz' then update public.siparisler set durum = 'teslim_edilemedi', sorun = left(coalesce(p_sorun,''),200) where id = v_id;
  end if;
end $$;

create function public.kurye_teslim(p_token uuid, p_foto text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_durum text;
begin
  select s.id, s.durum into v_id, v_durum from public.kurye_gorevleri g join public.siparisler s on s.id = g.siparis_id where g.token = p_token for update of s;
  if v_id is null or v_durum in ('teslim_edildi','iptal') then raise exception 'Bu görev kapalı.'; end if;
  if v_durum not in ('kuryede','teslim_edilemedi') then raise exception 'Önce "Yola çıktım" düğmesine basın.'; end if;
  if not exists (select 1 from storage.objects where bucket_id = 'teslim-fotograflari' and name = p_foto)
     or exists (select 1 from public.kurye_gorevleri where teslim_foto = p_foto) then
    raise exception 'Fotoğraf yüklenemedi. Tekrar çekin.';
  end if;
  update public.kurye_gorevleri set teslim_foto = p_foto, teslim_zamani = now() where siparis_id = v_id;
  update public.siparisler set durum = 'teslim_edildi', sorun = '' where id = v_id;
end $$;
revoke execute on function public.kurye_teslim(uuid,text) from public;
grant execute on function public.kurye_teslim(uuid,text) to anon, authenticated;
