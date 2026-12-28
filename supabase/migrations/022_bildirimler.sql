-- Telefon bildirimleri (web push). Gizli anahtar kodda durmaz; "bildirim" sunucu işlevi ilk çağrıda üretip burada saklar.
create extension if not exists pg_net;
create extension if not exists pg_cron;

create table public.bildirim_abonelikleri (
  endpoint text primary key, p256dh text not null, auth text not null,
  kullanici_id uuid not null references auth.users(id) on delete cascade,
  uygulama text not null check (uygulama in ('magaza','panel','kurye')),
  kampanya boolean not null default false, aktif boolean not null default true,
  olusturma timestamptz not null default now()
);
create table public.bildirimler (
  id bigint generated always as identity primary key,
  kullanici_id uuid not null references auth.users(id) on delete cascade,
  uygulama text not null, baslik text not null, govde text not null default '', url text not null default '/',
  tekil text unique, olusturma timestamptz not null default now(), gonderildi timestamptz
);
create table public.bildirim_sistemi (id int primary key check (id = 1), adres text not null default '', acik text, gizli text);
alter table public.bildirim_abonelikleri enable row level security;
alter table public.bildirimler enable row level security;
alter table public.bildirim_sistemi enable row level security;
revoke all on public.bildirim_abonelikleri, public.bildirimler, public.bildirim_sistemi from anon, authenticated;

create function public.bildirim_ekle(p_kisi uuid, p_app text, p_baslik text, p_govde text, p_url text, p_tekil text default null)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.bildirim_abonelikleri where kullanici_id = p_kisi and uygulama = p_app and aktif) then return false; end if;
  insert into public.bildirimler (kullanici_id, uygulama, baslik, govde, url, tekil)
  values (p_kisi, p_app, p_baslik, p_govde, p_url, p_tekil) on conflict (tekil) do nothing;
  return found;
end $$;

create function public.bildirim_panele(p_baslik text, p_govde text) returns void language plpgsql security definer set search_path = '' as $$
declare k uuid;
begin
  for k in select kullanici_id from public.yoneticiler
    union select kullanici_id from public.personel where aktif and 'siparis' = any(yetkiler) loop
    perform public.bildirim_ekle(k, 'panel', p_baslik, p_govde, '/');
  end loop;
end $$;

-- Bildirimdeki bir hata sipariş kaydını asla engellemez: her tetikleyici hatayı yutar.
create function public.bildirim_siparis() returns trigger language plpgsql security definer set search_path = '' as $$
declare baslik text;
begin
  begin
    if tg_op = 'INSERT' then
      perform public.bildirim_panele('Yeni sipariş', new.no || ' · ' || new.mahalle);
    -- siparis_olustur indirim hesabı için yeni siparişi bir anlığına 'iptal' yapar; o bildirilmez.
    elsif new.durum is distinct from old.durum and not (new.durum = 'iptal' and old.olusturma = now()) then
      if new.durum = 'teslim_edilemedi' then perform public.bildirim_panele('Teslim edilemedi', new.no || ' · ' || new.mahalle); end if;
      baslik := case new.durum when 'hazirlaniyor' then 'Siparişiniz hazırlanıyor' when 'kuryede' then 'Siparişiniz yola çıkıyor'
        when 'teslim_edildi' then 'Siparişiniz teslim edildi' when 'teslim_edilemedi' then 'Siparişiniz teslim edilemedi'
        when 'iptal' then 'Siparişiniz iptal edildi' end;
      if baslik is not null and new.kullanici_id is not null then
        perform public.bildirim_ekle(new.kullanici_id, 'magaza', baslik, new.no, '/#takip');
      end if;
    end if;
  exception when others then null;
  end;
  return new;
end $$;
create trigger bildirim_siparis after insert or update of durum on public.siparisler for each row execute function public.bildirim_siparis();

create function public.bildirim_kurye() returns trigger language plpgsql security definer set search_path = '' as $$
declare s public.siparisler;
begin
  begin
    if new.kurye_id is not null and new.kurye_id is distinct from old.kurye_id then
      select * into s from public.siparisler where id = new.siparis_id;
      perform public.bildirim_ekle(new.kurye_id, 'kurye', 'Size yeni teslimat', s.no || ' · ' || s.mahalle || ', ' || s.ilce, '/');
    end if;
  exception when others then null;
  end;
  return new;
end $$;
create trigger bildirim_kurye after update of kurye_id on public.kurye_gorevleri for each row execute function public.bildirim_kurye();

create function public.bildirim_onay() returns trigger language plpgsql security definer set search_path = '' as $$
declare s public.siparisler;
begin
  begin
    if tg_op = 'INSERT' or new.durum is distinct from old.durum then
      select * into s from public.siparisler where id = new.siparis_id;
      if new.durum = 'bekliyor' and s.kullanici_id is not null then
        perform public.bildirim_ekle(s.kullanici_id, 'magaza', 'Çiçeğinizin fotoğrafı hazır', '15 dakika içinde onaylayabilir veya reddedebilirsiniz.', '/#onay-' || new.token);
      elsif new.durum = 'reddedildi' then
        perform public.bildirim_panele('Müşteri fotoğrafı reddetti', s.no);
      end if;
    end if;
  exception when others then null;
  end;
  return new;
end $$;
create trigger bildirim_onay after insert or update of durum on public.onaylar for each row execute function public.bildirim_onay();

create function public.bildirim_indirim() returns trigger language plpgsql security definer set search_path = '' as $$
declare k uuid; yeni int := coalesce(new.indirimli, new.fiyat);
begin
  begin
    if new.aktif and yeni < coalesce(old.indirimli, old.fiyat) then
      for k in select f.kullanici_id from public.favoriler f join public.bildirim_abonelikleri a
        on a.kullanici_id = f.kullanici_id and a.uygulama = 'magaza' and a.aktif and a.kampanya where f.urun_kodu = new.kod loop
        perform public.bildirim_ekle(k, 'magaza', 'Favoriniz indirime girdi', new.ad || ': ' || yeni || ' TL', '/urun/' || new.slug,
          'indirim:' || k || ':' || new.kod || ':' || yeni || ':' || current_date);
      end loop;
    end if;
  exception when others then null;
  end;
  return new;
end $$;
create trigger bildirim_indirim after update of fiyat, indirimli on public.urunler for each row execute function public.bildirim_indirim();

create function public.bildirim_yorum() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  begin perform public.bildirim_panele('Onay bekleyen yorum', new.ad || ' · ' || new.puan || ' yıldız');
  exception when others then null; end;
  return new;
end $$;
create trigger bildirim_yorum after insert on public.yorumlar for each row execute function public.bildirim_yorum();

-- Kayıtlı özel günlere 7 gün ve 1 gün kala, bir de gününde hatırlatma.
create function public.bildirim_ozel_gunler(p_bugun date default (now() at time zone 'Europe/Istanbul')::date) returns int
language plpgsql security definer set search_path = '' as $$
declare r record; n int := 0;
begin
  for r in select o.id, o.kullanici_id, o.ad, k.kala, p_bugun + k.kala as tarih from public.ozel_gunler o
    join (values (7), (1), (0)) k(kala) on o.ay = extract(month from p_bugun + k.kala) and o.gun = extract(day from p_bugun + k.kala) loop
    if public.bildirim_ekle(r.kullanici_id, 'magaza', r.ad || case r.kala when 0 then ' bugün' when 1 then ' yarın' else ': 7 gün kaldı' end,
      'Çiçeğinizi şimdiden ayarlayabilirsiniz.', '/', 'gun:' || r.id || ':' || r.tarih || ':' || r.kala) then n := n + 1; end if;
  end loop;
  return n;
end $$;

create function public.kampanya_bildirimi(p_baslik text, p_govde text) returns int language plpgsql security definer set search_path = '' as $$
declare k uuid; n int := 0;
begin
  if not public.yonetici_mi() then raise exception 'Yetkiniz yok.'; end if;
  if char_length(trim(p_baslik)) not between 3 and 60 or char_length(trim(p_govde)) not between 3 and 160 then
    raise exception 'Başlık 3-60, mesaj 3-160 karakter olmalı.';
  end if;
  for k in select distinct kullanici_id from public.bildirim_abonelikleri where uygulama = 'magaza' and aktif and kampanya loop
    if public.bildirim_ekle(k, 'magaza', trim(p_baslik), trim(p_govde), '/') then n := n + 1; end if;
  end loop;
  return n;
end $$;

create function public.bildirim_kaydet(p_endpoint text, p_p256dh text, p_auth text, p_uygulama text, p_kampanya boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Bildirim için giriş yapın.'; end if;
  -- Yalnızca bilinen telefon bildirim sunucuları kabul edilir.
  if coalesce(p_endpoint, '') !~ '^https://([a-z0-9-]+\.)*(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)/'
     or char_length(p_endpoint) > 1000 or char_length(coalesce(p_p256dh,'')) not between 20 and 200 or char_length(coalesce(p_auth,'')) not between 8 and 100 then
    raise exception 'Bu telefon için bildirim açılamadı.';
  end if;
  if (p_uygulama = 'panel' and not public.yetkili('siparis'))
     or (p_uygulama = 'kurye' and not exists (select 1 from public.kuryeler where kullanici_id = auth.uid() and aktif)) then
    raise exception 'Yetkiniz yok.';
  end if;
  insert into public.bildirim_abonelikleri (endpoint, p256dh, auth, kullanici_id, uygulama, kampanya)
  values (p_endpoint, p_p256dh, p_auth, auth.uid(), p_uygulama, coalesce(p_kampanya, false) and p_uygulama = 'magaza')
  on conflict (endpoint) do update set p256dh = excluded.p256dh, auth = excluded.auth, kullanici_id = excluded.kullanici_id,
    uygulama = excluded.uygulama, kampanya = excluded.kampanya, aktif = true;
end $$;
create function public.bildirim_kapat(p_endpoint text) returns void language sql security definer set search_path = '' as $$
  update public.bildirim_abonelikleri set aktif = false, kampanya = false where endpoint = p_endpoint and kullanici_id = auth.uid();
$$;
create function public.bildirim_durumu(p_endpoint text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('aktif', aktif, 'kampanya', kampanya) from public.bildirim_abonelikleri where endpoint = p_endpoint and kullanici_id = auth.uid();
$$;

-- Kuyruğa bir şey düşünce gönderici işlev hemen dürtülür.
create function public.bildirim_durt() returns trigger language plpgsql security definer set search_path = '' as $$
declare a text;
begin
  begin
    select adres into a from public.bildirim_sistemi where id = 1;
    if a <> '' then perform net.http_post(url := a, body := '{}'::jsonb); end if;
  exception when others then null;
  end;
  return null;
end $$;
create trigger bildirim_durt after insert on public.bildirimler for each statement execute function public.bildirim_durt();

revoke execute on function public.bildirim_ekle(uuid,text,text,text,text,text), public.bildirim_panele(text,text), public.bildirim_siparis(),
  public.bildirim_kurye(), public.bildirim_onay(), public.bildirim_indirim(), public.bildirim_yorum(), public.bildirim_ozel_gunler(date),
  public.kampanya_bildirimi(text,text), public.bildirim_kaydet(text,text,text,text,boolean), public.bildirim_kapat(text),
  public.bildirim_durumu(text), public.bildirim_durt() from public, anon, authenticated;
grant execute on function public.kampanya_bildirimi(text,text), public.bildirim_kaydet(text,text,text,text,boolean),
  public.bildirim_kapat(text), public.bildirim_durumu(text) to authenticated;

select cron.schedule('semoza-ozel-gunler', '0 7 * * *', 'select public.bildirim_ozel_gunler()');
