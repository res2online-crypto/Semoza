-- Üye olmayan müşteri de uygulamadan bildirime izin verebilir (yalnızca mağaza). kullanici_id boş = misafir.
alter table public.bildirim_abonelikleri alter column kullanici_id drop not null;
alter table public.bildirimler alter column kullanici_id drop not null;

create or replace function public.bildirim_kaydet(p_endpoint text, p_p256dh text, p_auth text, p_uygulama text, p_kampanya boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(p_endpoint, '') !~ '^https://([a-z0-9-]+\.)*(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)/'
     or char_length(p_endpoint) > 1000 or char_length(coalesce(p_p256dh,'')) not between 20 and 200 or char_length(coalesce(p_auth,'')) not between 8 and 100 then
    raise exception 'Bu telefon için bildirim açılamadı.';
  end if;
  if p_uygulama is distinct from 'magaza' and auth.uid() is null then raise exception 'Bildirim için giriş yapın.'; end if;
  if (p_uygulama = 'panel' and not public.yetkili('siparis'))
     or (p_uygulama = 'kurye' and not exists (select 1 from public.kuryeler where kullanici_id = auth.uid() and aktif)) then
    raise exception 'Yetkiniz yok.';
  end if;
  -- Girişsiz kayıtlara saatlik sınır (kötüye kullanıma karşı).
  if auth.uid() is null and (select count(*) from public.bildirim_abonelikleri where kullanici_id is null and olusturma > now() - interval '1 hour') >= 300 then
    raise exception 'Şu an bildirim açılamıyor. Sonra tekrar deneyin.';
  end if;
  insert into public.bildirim_abonelikleri (endpoint, p256dh, auth, kullanici_id, uygulama, kampanya)
  values (p_endpoint, p_p256dh, p_auth, auth.uid(), p_uygulama, coalesce(p_kampanya, false) and p_uygulama = 'magaza')
  on conflict (endpoint) do update set p256dh = excluded.p256dh, auth = excluded.auth, kullanici_id = excluded.kullanici_id,
    uygulama = excluded.uygulama, kampanya = excluded.kampanya, aktif = true;
end $$;
-- Telefonun bildirim adresini yalnızca o telefon bilir; misafir kaydı bu adresle yönetilir.
create or replace function public.bildirim_kapat(p_endpoint text) returns void language sql security definer set search_path = '' as $$
  update public.bildirim_abonelikleri set aktif = false, kampanya = false where endpoint = p_endpoint and (kullanici_id is null or kullanici_id = auth.uid());
$$;
create or replace function public.bildirim_durumu(p_endpoint text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('aktif', aktif, 'kampanya', kampanya) from public.bildirim_abonelikleri where endpoint = p_endpoint and (kullanici_id is null or kullanici_id = auth.uid());
$$;
-- Kampanya tek satır olarak kuyruğa girer; gönderici izin veren bütün telefonlara yollar.
create or replace function public.kampanya_bildirimi(p_baslik text, p_govde text) returns int language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  if not public.yonetici_mi() then raise exception 'Yetkiniz yok.'; end if;
  if char_length(trim(p_baslik)) not between 3 and 60 or char_length(trim(p_govde)) not between 3 and 160 then
    raise exception 'Başlık 3-60, mesaj 3-160 karakter olmalı.';
  end if;
  select count(*) into n from public.bildirim_abonelikleri where uygulama = 'magaza' and aktif and kampanya;
  if n > 0 then insert into public.bildirimler (kullanici_id, uygulama, baslik, govde) values (null, 'magaza', trim(p_baslik), trim(p_govde)); end if;
  return n;
end $$;
grant execute on function public.bildirim_kaydet(text,text,text,text,boolean), public.bildirim_kapat(text), public.bildirim_durumu(text) to anon;
