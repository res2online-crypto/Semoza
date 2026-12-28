-- Ayrı kurye ekranı: kurye hesapları, sipariş atama ve günlük teslimat listesi.
create table public.kuryeler (
  kullanici_id uuid primary key references auth.users(id) on delete cascade,
  ad text not null check (length(ad) between 1 and 60),
  telefon text not null default '',
  eposta text not null default '',
  aktif boolean not null default true
);
alter table public.kuryeler enable row level security;
revoke all on public.kuryeler from anon, authenticated;
grant select, update, delete on public.kuryeler to authenticated;
create policy kuryeler_yonetici on public.kuryeler for all to authenticated
  using ((select public.yonetici_mi())) with check ((select public.yonetici_mi()));

alter table public.kurye_gorevleri add column kurye_id uuid references public.kuryeler(kullanici_id) on delete set null;

create function public.kurye_mi() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.kuryeler where kullanici_id = auth.uid() and aktif)
$$;

create function public.kurye_ekle(p_eposta text, p_ad text, p_telefon text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if not public.yonetici_mi() then raise exception 'Yetkiniz yok.'; end if;
  select id into v_id from auth.users where lower(email) = lower(trim(p_eposta));
  if v_id is null then raise exception 'Bu e-postayla üyelik yok. Kurye önce mağaza sitesinden üye olmalı.'; end if;
  insert into public.kuryeler (kullanici_id, ad, telefon, eposta) values (v_id, trim(p_ad), coalesce(trim(p_telefon),''), lower(trim(p_eposta)))
  on conflict (kullanici_id) do update set ad = excluded.ad, telefon = excluded.telefon, aktif = true;
end $$;

-- Kuryenin listesi: kendisine atanan ve atanmamış, günü gelmiş açık siparişler + bugün kendisinin teslim ettikleri.
create function public.kurye_listem() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_bugun date := (now() at time zone 'Europe/Istanbul')::date;
begin
  if not public.kurye_mi() then raise exception 'Kurye yetkiniz yok.'; end if;
  return coalesce((select jsonb_agg(x.j order by x.tarih, x.saat) from (
    select k.tarih, k.saat_yazi as saat, jsonb_build_object('token', g.token, 'no', s.no, 'durum', s.durum, 'alici', s.alici_adi, 'mahalle', s.mahalle, 'ilce', s.ilce,
      'tarih', k.tarih, 'saat', k.saat_yazi, 'bana', g.kurye_id is not null) as j
    from public.kurye_gorevleri g
    join public.siparisler s on s.id = g.siparis_id
    join lateral (select tarih, saat_yazi from public.siparis_kalemleri where siparis_id = s.id order by tarih, id limit 1) k on true
    where (s.durum in ('hazirlaniyor','hazir','kuryede','teslim_edilemedi') and k.tarih <= v_bugun and (g.kurye_id is null or g.kurye_id = auth.uid()))
       or (s.durum = 'teslim_edildi' and g.kurye_id = auth.uid() and (g.teslim_zamani at time zone 'Europe/Istanbul')::date = v_bugun)
  ) x), '[]'::jsonb);
end $$;

-- Kurye atanmamış siparişi açıp yola çıkınca sipariş ona yazılır.
create function public.kurye_sahiplen(p_token uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.kurye_mi() then return; end if;
  update public.kurye_gorevleri set kurye_id = auth.uid() where token = p_token and kurye_id is null;
  if not exists (select 1 from public.kurye_gorevleri where token = p_token and kurye_id = auth.uid()) then
    raise exception 'Bu sipariş başka bir kuryede.';
  end if;
end $$;

revoke execute on function public.kurye_mi(), public.kurye_ekle(text,text,text), public.kurye_listem(), public.kurye_sahiplen(uuid) from public, anon;
grant execute on function public.kurye_mi(), public.kurye_ekle(text,text,text), public.kurye_listem(), public.kurye_sahiplen(uuid) to authenticated;
