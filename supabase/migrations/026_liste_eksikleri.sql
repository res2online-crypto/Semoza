-- Yalnızca ekleme yapar; var olan veri ve sütunlar değişmez.

-- Ürün: planlı yayın, ön sipariş günü, renk, sıralama
alter table public.urunler
  add column if not exists yayin_tarihi date,
  add column if not exists hazirlik_gun int not null default 0 check (hazirlik_gun between 0 and 60),
  add column if not exists renk_adi text not null default '',
  add column if not exists sira int not null default 0;
alter policy urun_herkes on public.urunler using (aktif and (yayin_tarihi is null or yayin_tarihi <= (now() at time zone 'Europe/Istanbul')::date));

create or replace function public.urun_zamani_kontrol() returns trigger language plpgsql security definer set search_path = '' as $$
declare u public.urunler; bugun date := (now() at time zone 'Europe/Istanbul')::date;
begin
  select * into u from public.urunler where kod = new.urun_kodu;
  if u.yayin_tarihi > bugun then raise exception '% henüz satışa açılmadı.', u.ad; end if;
  if u.hazirlik_gun > 0 and new.tarih < bugun + u.hazirlik_gun then
    raise exception '% en az % gün önceden sipariş edilmelidir.', u.ad, u.hazirlik_gun;
  end if;
  return new;
end $$;
revoke execute on function public.urun_zamani_kontrol() from public, anon, authenticated;
create trigger urun_zamani before insert on public.siparis_kalemleri for each row execute function public.urun_zamani_kontrol();

-- Müşteri talepleri: soru, şikâyet, öneri, iptal, değişiklik, hesap silme
create table public.destek_talepleri (
  id bigint generated always as identity primary key,
  kullanici_id uuid,
  tur text not null check (tur in ('soru','sikayet','oneri','iptal','degisiklik','hesap')),
  siparis_no text not null default '' check (char_length(siparis_no) <= 30),
  ad text not null check (char_length(ad) between 2 and 80),
  telefon text not null check (char_length(telefon) between 10 and 20),
  mesaj text not null check (char_length(mesaj) between 2 and 1000),
  cevap text not null default '' check (char_length(cevap) <= 1000),
  durum text not null default 'yeni' check (durum in ('yeni','inceleniyor','cozuldu')),
  olusturma timestamptz not null default now()
);
alter table public.destek_talepleri enable row level security;
create policy destek_kendi on public.destek_talepleri for select to authenticated using (kullanici_id = (select auth.uid()));
create policy destek_personel on public.destek_talepleri for all to authenticated
  using ((select public.yetkili('siparis') or public.yetkili('musteri'))) with check ((select public.yetkili('siparis') or public.yetkili('musteri')));

create or replace function public.destek_ac(p jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare v_tel text := regexp_replace(coalesce(p->>'telefon',''), '[^0-9+]', '', 'g');
begin
  if (select count(*) from public.destek_talepleri where telefon = v_tel and olusturma > now() - interval '1 hour') >= 3
     or (select count(*) from public.destek_talepleri where olusturma > now() - interval '1 day') >= 100 then
    raise exception 'Çok fazla talep gönderildi. Biraz sonra tekrar deneyin.';
  end if;
  begin
    insert into public.destek_talepleri (kullanici_id, tur, siparis_no, ad, telefon, mesaj)
    values (auth.uid(), p->>'tur', upper(trim(coalesce(p->>'siparis_no',''))), trim(coalesce(p->>'ad','')), v_tel, trim(coalesce(p->>'mesaj','')));
  exception when check_violation or not_null_violation then
    raise exception 'Ad, telefon (en az 10 rakam) ve mesajı kontrol edin.';
  end;
  perform public.bildirim_panele('Yeni müşteri talebi', 'Yönetim panelinde Müşteri talepleri bölümüne bakın.');
end $$;
revoke execute on function public.destek_ac(jsonb) from public;
grant execute on function public.destek_ac(jsonb) to anon, authenticated;

-- Teslimat hizmeti puanı
create table public.teslimat_puanlari (
  siparis_id uuid primary key references public.siparisler(id) on delete cascade,
  puan int not null check (puan between 1 and 5),
  yorum text not null default '' check (char_length(yorum) <= 300),
  olusturma timestamptz not null default now()
);
alter table public.teslimat_puanlari enable row level security;
create policy teslimat_puan_oku on public.teslimat_puanlari for select to authenticated using ((select public.yetkili('siparis') or public.yetkili('rapor')));

create or replace function public.teslimat_puanla(p_no text, p_telefon text, p_puan int, p_yorum text) returns void language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  select id into v_id from public.siparisler where no = upper(trim(p_no)) and durum = 'teslim_edildi'
    and (gonderen_telefon = regexp_replace(coalesce(p_telefon,''), '[^0-9+]', '', 'g') or kullanici_id = auth.uid());
  if v_id is null then raise exception 'Yalnızca teslim edilen kendi siparişinizi puanlayabilirsiniz.'; end if;
  insert into public.teslimat_puanlari (siparis_id, puan, yorum) values (v_id, p_puan, left(trim(coalesce(p_yorum,'')), 300)) on conflict (siparis_id) do nothing;
end $$;
revoke execute on function public.teslimat_puanla(text,text,int,text) from public;
grant execute on function public.teslimat_puanla(text,text,int,text) to anon, authenticated;

-- Siparişe iç not ve hazırlayan (müşteri göremez)
create table public.siparis_ic (
  siparis_id uuid primary key references public.siparisler(id) on delete cascade,
  ic_not text not null default '' check (char_length(ic_not) <= 500),
  hazirlayan text not null default '' check (char_length(hazirlayan) <= 60)
);
alter table public.siparis_ic enable row level security;
create policy siparis_ic_personel on public.siparis_ic for all to authenticated using ((select public.yetkili('siparis'))) with check ((select public.yetkili('siparis')));

-- Tedarikçi, gider, malzeme hareketi
create table public.tedarikciler (
  id bigint generated always as identity primary key,
  ad text not null check (char_length(ad) between 2 and 80),
  telefon text not null default '',
  notlar text not null default ''
);
alter table public.tedarikciler enable row level security;
create policy tedarikci_personel on public.tedarikciler for all to authenticated
  using ((select public.yetkili('urun') or public.yetkili('rapor'))) with check ((select public.yetkili('urun') or public.yetkili('rapor')));

create table public.giderler (
  id bigint generated always as identity primary key,
  tarih date not null default ((now() at time zone 'Europe/Istanbul')::date),
  tur text not null check (tur in ('malzeme','tedarikci','teslimat','personel','kira','diger')),
  tutar int not null check (tutar > 0),
  aciklama text not null default '' check (char_length(aciklama) <= 300),
  tedarikci_id bigint references public.tedarikciler(id) on delete set null
);
alter table public.giderler enable row level security;
create policy gider_rapor on public.giderler for all to authenticated using ((select public.yetkili('rapor'))) with check ((select public.yetkili('rapor')));

alter table public.malzemeler
  add column if not exists alis_fiyati numeric(10,2) not null default 0,
  add column if not exists tedarikci_id bigint references public.tedarikciler(id) on delete set null;

create table public.malzeme_hareketleri (
  id bigint generated always as identity primary key,
  malzeme_id bigint not null references public.malzemeler(id) on delete cascade,
  degisim numeric not null,
  kalan numeric not null,
  tur text not null,
  tarih timestamptz not null default now()
);
alter table public.malzeme_hareketleri enable row level security;
create policy hareket_urun on public.malzeme_hareketleri for select to authenticated using ((select public.yetkili('urun')));

create or replace function public.malzeme_hareket_yaz() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.stok is distinct from old.stok then
    insert into public.malzeme_hareketleri (malzeme_id, degisim, kalan, tur)
    values (new.id, new.stok - old.stok, new.stok,
      coalesce(nullif(current_setting('semoza.hareket', true), ''), case when new.stok < old.stok then 'cikis' else 'giris' end));
  end if;
  return new;
end $$;
revoke execute on function public.malzeme_hareket_yaz() from public, anon, authenticated;
create trigger malzeme_hareket after update of stok on public.malzemeler for each row execute function public.malzeme_hareket_yaz();

create or replace function public.malzeme_hareket(p_id bigint, p_miktar numeric, p_tur text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.yetkili('urun') then raise exception 'Yetkiniz yok.'; end if;
  if p_tur not in ('giris','cikis','fire','sayim') or p_miktar is null or p_miktar < 0 or (p_tur <> 'sayim' and p_miktar = 0) then
    raise exception 'Miktarı kontrol edin.';
  end if;
  perform set_config('semoza.hareket', p_tur, true);
  update public.malzemeler set stok = case p_tur when 'sayim' then p_miktar when 'giris' then stok + p_miktar else stok - p_miktar end where id = p_id;
  perform set_config('semoza.hareket', '', true);
end $$;
revoke execute on function public.malzeme_hareket(bigint,numeric,text) from public, anon;
grant execute on function public.malzeme_hareket(bigint,numeric,text) to authenticated;

-- Kurye: müsaitlik, vardiya, teslim alan ve teslim konumu
create table public.kurye_vardiyalari (
  id bigint generated always as identity primary key,
  kurye_id uuid not null,
  bas timestamptz not null default now(),
  bit timestamptz
);
create table public.kurye_durumlari (kurye_id uuid primary key, musait boolean not null default true);
create table public.teslim_bilgileri (
  siparis_id uuid primary key references public.siparisler(id) on delete cascade,
  teslim_alan text not null default '' check (char_length(teslim_alan) <= 80),
  lat double precision,
  lng double precision
);
alter table public.kurye_vardiyalari enable row level security;
alter table public.kurye_durumlari enable row level security;
alter table public.teslim_bilgileri enable row level security;
create policy vardiya_oku on public.kurye_vardiyalari for select to authenticated using ((select public.yetkili('siparis') or public.yetkili('rapor')));
create policy durum_oku on public.kurye_durumlari for select to authenticated using ((select public.yetkili('siparis') or public.yetkili('rapor')));
create policy teslim_bilgi_oku on public.teslim_bilgileri for select to authenticated using ((select public.yetkili('siparis') or public.yetkili('rapor')));

create or replace function public.kurye_vardiya(p_islem text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v uuid := auth.uid();
begin
  if not public.kurye_mi() then raise exception 'Kurye hesabı gerekli.'; end if;
  if p_islem = 'basla' and not exists (select 1 from public.kurye_vardiyalari where kurye_id = v and bit is null) then
    insert into public.kurye_vardiyalari (kurye_id) values (v);
  elsif p_islem = 'bitir' then
    update public.kurye_vardiyalari set bit = now() where kurye_id = v and bit is null;
  elsif p_islem in ('musait','mesgul') then
    insert into public.kurye_durumlari (kurye_id, musait) values (v, p_islem = 'musait')
    on conflict (kurye_id) do update set musait = excluded.musait;
  end if;
  return jsonb_build_object(
    'bas', (select bas from public.kurye_vardiyalari where kurye_id = v and bit is null order by bas desc limit 1),
    'musait', coalesce((select musait from public.kurye_durumlari where kurye_id = v), true));
end $$;
revoke execute on function public.kurye_vardiya(text) from public, anon;
grant execute on function public.kurye_vardiya(text) to authenticated;

create or replace function public.kurye_teslim_bilgi(p_token uuid, p_ad text, p_lat double precision, p_lng double precision) returns void language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  select s.id into v_id from public.kurye_gorevleri g join public.siparisler s on s.id = g.siparis_id
    where g.token = p_token and (s.durum = 'kuryede' or (s.durum = 'teslim_edildi' and g.teslim_zamani > now() - interval '1 day'));
  if v_id is null then return; end if;
  insert into public.teslim_bilgileri (siparis_id, teslim_alan, lat, lng) values (v_id, left(trim(coalesce(p_ad,'')), 80), p_lat, p_lng)
  on conflict (siparis_id) do update set teslim_alan = case when excluded.teslim_alan = '' then teslim_bilgileri.teslim_alan else excluded.teslim_alan end,
    lat = coalesce(excluded.lat, teslim_bilgileri.lat), lng = coalesce(excluded.lng, teslim_bilgileri.lng);
end $$;
revoke execute on function public.kurye_teslim_bilgi(uuid,text,double precision,double precision) from public;
grant execute on function public.kurye_teslim_bilgi(uuid,text,double precision,double precision) to anon, authenticated;
