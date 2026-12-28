-- Hazırlanan ürün fotoğrafı ve müşteri onayı (15 dakika; cevap yoksa otomatik onay)
insert into public.ayarlar (anahtar, deger) values ('foto_onay', 'acik') on conflict (anahtar) do nothing;

create table public.onaylar (
  siparis_id uuid primary key references public.siparisler(id) on delete cascade,
  token uuid not null unique default gen_random_uuid(),
  foto text not null,
  durum text not null default 'hazir' check (durum in ('hazir','bekliyor','onaylandi','reddedildi')),
  gonderim timestamptz,
  sebep text not null default '',
  otomatik boolean not null default false
);
alter table public.onaylar enable row level security;
revoke all on public.onaylar from anon;
create policy onay_yonetici on public.onaylar for all to authenticated
  using ((select public.yonetici_mi())) with check ((select public.yonetici_mi()));

-- Süre, sunucu saatine göre gönderim anında başlar.
create function public.onay_zamani() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.durum = 'bekliyor' and (tg_op = 'INSERT' or old.durum <> 'bekliyor') then new.gonderim := now(); end if;
  return new;
end $$;
create trigger onay_zamani before insert or update on public.onaylar for each row execute function public.onay_zamani();

create function public.onay_suresi_dolanlar() returns void language sql security definer set search_path = '' as $$
  update public.onaylar set durum = 'onaylandi', otomatik = true where durum = 'bekliyor' and gonderim <= now() - interval '15 minutes'
$$;

create function public.onay_getir(p_token uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform public.onay_suresi_dolanlar();
  return (select jsonb_build_object('no', s.no, 'foto', o.foto, 'durum', o.durum, 'otomatik', o.otomatik,
      'kalan', case when o.durum = 'bekliyor' then greatest(0, extract(epoch from o.gonderim + interval '15 minutes' - now())::int) end,
      'kapali', s.durum <> 'hazirlaniyor',
      'urunler', (select jsonb_agg(k.ad || ' × ' || k.adet order by k.id) from public.siparis_kalemleri k where k.siparis_id = s.id))
    from public.onaylar o join public.siparisler s on s.id = o.siparis_id where o.token = p_token and o.durum <> 'hazir');
end $$;

create function public.onay_cevapla(p_token uuid, p_onay boolean, p_sebep text) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.onay_suresi_dolanlar();
  update public.onaylar o set durum = case when p_onay then 'onaylandi' else 'reddedildi' end,
      sebep = case when p_onay then '' else left(coalesce(p_sebep,''), 200) end
    from public.siparisler s
    where o.token = p_token and s.id = o.siparis_id and o.durum = 'bekliyor' and s.durum = 'hazirlaniyor';
  if not found then raise exception 'Onay süresi dolmuş veya daha önce cevaplanmış.'; end if;
end $$;

-- Onay açıkken, onaylanmayan sipariş arabaya verilemez (kurye sayfası dahil).
create function public.onay_kontrol() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.durum = 'kuryede' and old.durum not in ('kuryede','teslim_edilemedi')
     and coalesce((select deger from public.ayarlar where anahtar = 'foto_onay'), 'acik') <> 'kapali' then
    perform public.onay_suresi_dolanlar();
    if not exists (select 1 from public.onaylar where siparis_id = new.id and durum = 'onaylandi') then
      raise exception 'Fotoğraf onayı tamamlanmadan arabaya verilemez.';
    end if;
  end if;
  return new;
end $$;
create trigger siparis_onay_kontrol before update of durum on public.siparisler for each row execute function public.onay_kontrol();

-- Takip sayfasında onay bekleyen siparişin bağlantısı da görünür.
create or replace function public.siparis_sorgula(p_no text, p_telefon text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('no', s.no, 'durum', s.durum, 'toplam', s.toplam, 'sorun', s.sorun, 'lat', s.lat, 'lng', s.lng,
    'onay', (select o.token from public.onaylar o where o.siparis_id = s.id and s.durum = 'hazirlaniyor' and o.durum = 'bekliyor' and o.gonderim > now() - interval '15 minutes'),
    'kurye', case when s.durum = 'kuryede' and g.lat is not null then jsonb_build_object('lat', g.lat, 'lng', g.lng, 'zaman', g.zaman) end,
    'kalemler', (select jsonb_agg(jsonb_build_object('ad', k.ad, 'adet', k.adet, 'tarih', k.tarih, 'saat_yazi', k.saat_yazi) order by k.id)
                 from public.siparis_kalemleri k where k.siparis_id = s.id))
  from public.siparisler s left join public.kurye_gorevleri g on g.siparis_id = s.id
  where s.no = upper(trim(p_no))
    and (s.gonderen_telefon = regexp_replace(coalesce(p_telefon,''), '[^0-9+]', '', 'g') or s.kullanici_id = auth.uid())
$$;

revoke execute on function public.onay_zamani(), public.onay_kontrol(), public.onay_suresi_dolanlar(), public.onay_getir(uuid), public.onay_cevapla(uuid,boolean,text) from public, anon, authenticated;
grant execute on function public.onay_suresi_dolanlar() to authenticated;
grant execute on function public.onay_getir(uuid), public.onay_cevapla(uuid,boolean,text) to anon, authenticated;
