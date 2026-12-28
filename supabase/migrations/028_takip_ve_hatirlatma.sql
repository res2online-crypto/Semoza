-- Müşteri kısıtlama, bildirim metinleri, otomatik hatırlatma, gecikme uyarısı, ürün SEO alanları, hata takibi.
-- Yalnızca ekleme yapar; var olan fonksiyonlar değişmez.

create table public.kisitli_musteriler (
  id bigint generated always as identity primary key,
  telefon text not null default '', kullanici_id uuid,
  ad text not null default '', neden text not null default '' check (char_length(neden) <= 300),
  olusturma timestamptz not null default now(),
  check (char_length(regexp_replace(telefon, '\D', '', 'g')) >= 10 or kullanici_id is not null)
);
alter table public.kisitli_musteriler enable row level security;
create policy kisit_personel on public.kisitli_musteriler for all to authenticated
  using ((select public.yetkili('musteri'))) with check ((select public.yetkili('musteri')));

create function public.kisit_kontrol() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.kisitli_musteriler k where
      (k.kullanici_id is not null and k.kullanici_id = new.kullanici_id)
      or (length(regexp_replace(k.telefon, '\D', '', 'g')) >= 10
          and right(regexp_replace(k.telefon, '\D', '', 'g'), 10) = right(regexp_replace(coalesce(new.gonderen_telefon, ''), '\D', '', 'g'), 10))) then
    raise exception 'Şu an sipariş alamıyoruz. Lütfen bizimle iletişime geçin.';
  end if;
  return new;
end $$;
create trigger kisit_kontrol before insert on public.siparisler for each row execute function public.kisit_kontrol();

create table public.bildirim_sablonlari (
  anahtar text primary key, ad text not null,
  baslik text not null default '' check (char_length(baslik) <= 60),
  govde text not null default '' check (char_length(govde) <= 160)
);
alter table public.bildirim_sablonlari enable row level security;
create policy sablon_sahip on public.bildirim_sablonlari for all to authenticated
  using ((select public.yonetici_mi())) with check ((select public.yonetici_mi()));
insert into public.bildirim_sablonlari (anahtar, ad) values
  ('Siparişiniz hazırlanıyor', 'Sipariş hazırlanıyor'), ('Siparişiniz yola çıkıyor', 'Sipariş yola çıktı'),
  ('Siparişiniz teslim edildi', 'Teslim edildi'), ('Siparişiniz teslim edilemedi', 'Teslim edilemedi'),
  ('Siparişiniz iptal edildi', 'İptal edildi'), ('Çiçeğinizin fotoğrafı hazır', 'Fotoğraf onayı'),
  ('Favoriniz indirime girdi', 'Favori ürün indirimde'), ('ozel_gun', 'Özel gün hatırlatması');

-- Boş bırakılan alan eski yazıyı korur. {ayrinti} eski mesajın yerine geçer (ör. sipariş numarası).
create function public.bildirim_sablonla() returns trigger language plpgsql security definer set search_path = '' as $$
declare s public.bildirim_sablonlari;
begin
  begin
    if new.uygulama = 'magaza' then
      select * into s from public.bildirim_sablonlari where anahtar = case when new.tekil like 'gun:%' then 'ozel_gun' else new.baslik end;
      if found then
        if s.baslik <> '' and s.anahtar <> 'ozel_gun' then new.baslik := s.baslik; end if;
        if s.govde <> '' then new.govde := replace(s.govde, '{ayrinti}', new.govde); end if;
      end if;
    end if;
  exception when others then null;
  end;
  return new;
end $$;
create trigger bildirim_sablonla before insert on public.bildirimler for each row execute function public.bildirim_sablonla();

create table public.otomatik_mesajlar (
  anahtar text primary key check (anahtar in ('tesekkur', 'ozledik')), ad text not null,
  baslik text not null check (char_length(baslik) between 3 and 60),
  govde text not null check (char_length(govde) between 3 and 160),
  gun int not null check (gun between 1 and 365), acik boolean not null default false
);
alter table public.otomatik_mesajlar enable row level security;
create policy oto_sahip on public.otomatik_mesajlar for all to authenticated
  using ((select public.yonetici_mi())) with check ((select public.yonetici_mi()));
insert into public.otomatik_mesajlar (anahtar, ad, baslik, govde, gun) values
  ('tesekkur', 'İlk alışverişten sonra teşekkür', 'Teşekkür ederiz 🌷', 'Bizi tercih ettiğiniz için teşekkürler. Yine bekleriz.', 1),
  ('ozledik', 'Uzun süredir sipariş vermeyene', 'Sizi özledik 🌸', 'Sevdiklerinize çiçek göndermek için güzel bir gün.', 60);

-- Yalnızca kampanya bildirimine izin vermiş üyelere. Aynı sipariş için bir kez.
create function public.otomatik_mesaj_gonder(p_bugun date default (now() at time zone 'Europe/Istanbul')::date) returns int
language plpgsql security definer set search_path = '' as $$
declare r record; n int := 0;
begin
  for r in
    with uye as (
      select distinct a.kullanici_id from public.bildirim_abonelikleri a where a.uygulama = 'magaza' and a.aktif and a.kampanya and a.kullanici_id is not null
    ), ozet as (
      select s.kullanici_id, count(*) filter (where s.durum = 'teslim_edildi') as teslim,
        max((s.olusturma at time zone 'Europe/Istanbul')::date) as son
      from public.siparisler s join uye on uye.kullanici_id = s.kullanici_id where s.durum <> 'iptal' group by 1
    )
    select m.anahtar, m.baslik, m.govde, o.kullanici_id, o.son from public.otomatik_mesajlar m join ozet o on
      (m.anahtar = 'tesekkur' and o.teslim = 1 and p_bugun - o.son between m.gun and m.gun + 3)
      or (m.anahtar = 'ozledik' and p_bugun - o.son >= m.gun)
    where m.acik
  loop
    if public.bildirim_ekle(r.kullanici_id, 'magaza', r.baslik, r.govde, '/', 'oto:' || r.anahtar || ':' || r.kullanici_id || ':' || r.son) then n := n + 1; end if;
  end loop;
  return n;
end $$;
revoke execute on function public.kisit_kontrol(), public.bildirim_sablonla(), public.otomatik_mesaj_gonder(date) from public, anon, authenticated;
select cron.schedule('semoza-otomatik-mesaj', '0 8 * * *', 'select public.otomatik_mesaj_gonder()');

create table public.gecikme_uyarilari (siparis_id uuid primary key references public.siparisler(id) on delete cascade, olusturma timestamptz not null default now());
alter table public.gecikme_uyarilari enable row level security;
create policy gecikme_oku on public.gecikme_uyarilari for select to authenticated using ((select public.yetkili('siparis')));

-- Teslimat saatinin sonu geçtiği halde teslim edilmemiş siparişler.
create function public.geciken_listesi() returns table (id uuid, no text, mahalle text, durum text, bitis timestamptz)
language sql stable security definer set search_path = '' as $$
  select s.id, s.no, s.mahalle, s.durum,
    max(case when d.grup = 'doksan' then s.olusturma + interval '90 minutes'
      else (k.tarih + coalesce(d.bit, time '23:59')) at time zone 'Europe/Istanbul' end) as bitis
  from public.siparisler s join public.siparis_kalemleri k on k.siparis_id = s.id left join public.dilimler d on d.kod = k.saat
  where s.durum in ('yeni', 'odeme_onaylandi', 'hazirlaniyor', 'hazir', 'kuryede')
  group by s.id
  having max(case when d.grup = 'doksan' then s.olusturma + interval '90 minutes'
      else (k.tarih + coalesce(d.bit, time '23:59')) at time zone 'Europe/Istanbul' end) < now()
$$;
create function public.geciken_siparisler() returns table (id uuid, no text, mahalle text, durum text, bitis timestamptz)
language sql stable security definer set search_path = '' as $$
  select * from public.geciken_listesi() where public.yetkili('siparis') order by bitis
$$;
create function public.gecikme_kontrol() returns int language plpgsql security definer set search_path = '' as $$
declare r record; n int := 0;
begin
  for r in select * from public.geciken_listesi() g where not exists (select 1 from public.gecikme_uyarilari u where u.siparis_id = g.id) loop
    insert into public.gecikme_uyarilari (siparis_id) values (r.id);
    perform public.bildirim_panele('Geciken teslimat', r.no || ' · ' || r.mahalle);
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function public.geciken_listesi(), public.gecikme_kontrol() from public, anon, authenticated;
revoke execute on function public.geciken_siparisler() from public, anon;
grant execute on function public.geciken_siparisler() to authenticated;
select cron.schedule('semoza-gecikme', '*/10 * * * *', 'select public.gecikme_kontrol()');

alter table public.urunler
  add column seo_baslik text not null default '' check (char_length(seo_baslik) <= 70),
  add column seo_aciklama text not null default '' check (char_length(seo_aciklama) <= 170);

create table public.hata_kayitlari (
  id bigint generated always as identity primary key,
  uygulama text not null check (uygulama in ('magaza', 'panel', 'kurye')),
  mesaj text not null, kaynak text not null default '', adres text not null default '',
  sayi int not null default 1, ilk timestamptz not null default now(), son timestamptz not null default now(),
  cozuldu boolean not null default false, unique (uygulama, mesaj)
);
alter table public.hata_kayitlari enable row level security;
create policy hata_sahip on public.hata_kayitlari for all to authenticated
  using ((select public.yonetici_mi())) with check ((select public.yonetici_mi()));

create function public.hata_bildir(p_uygulama text, p_mesaj text, p_kaynak text, p_adres text) returns void
language plpgsql security definer set search_path = '' as $$
-- Kişisel bilgi sızmasın diye e-posta ve uzun sayılar silinir.
declare v text := left(regexp_replace(regexp_replace(coalesce(p_mesaj, ''), '[^ ]+@[^ ]+', '…', 'g'), '\d{7,}', '…', 'g'), 300);
begin
  if v = '' or p_uygulama not in ('magaza', 'panel', 'kurye') then return; end if;
  update public.hata_kayitlari set sayi = least(sayi + 1, 1000000), son = now(), cozuldu = false where uygulama = p_uygulama and mesaj = v;
  if found then return; end if;
  if (select count(*) from public.hata_kayitlari) >= 200
     or (select count(*) from public.hata_kayitlari where ilk > now() - interval '1 hour') >= 20 then return; end if;
  insert into public.hata_kayitlari (uygulama, mesaj, kaynak, adres) values (p_uygulama, v, left(coalesce(p_kaynak, ''), 200), left(coalesce(p_adres, ''), 100))
  on conflict (uygulama, mesaj) do nothing;
  if (select count(*) from public.hata_kayitlari where ilk > now() - interval '1 hour') = 1 then
    perform public.bildirim_panele('Sitede bir hata oluştu', 'Yönetim panelinde Hata kayıtları bölümüne bakın.');
  end if;
end $$;
revoke execute on function public.hata_bildir(text, text, text, text) from public;
grant execute on function public.hata_bildir(text, text, text, text) to anon, authenticated;
