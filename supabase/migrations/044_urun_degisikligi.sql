-- Üründe çiçek/renk değişikliği: müşteri görseli onaylamadan sipariş yola çıkamaz. Otomatik onay yoktur.
create table public.degisiklik_onerileri (
  id uuid primary key default gen_random_uuid(),
  siparis_id uuid not null references public.siparisler(id) on delete cascade,
  token uuid not null unique default gen_random_uuid(),
  foto text not null check (foto like 'https://%'),
  aciklama text not null check (char_length(aciklama) between 3 and 300),
  durum text not null default 'bekliyor' check (durum in ('bekliyor','onaylandi','reddedildi','iptal')),
  cevap_notu text not null default '',
  telefonla boolean not null default false,
  olusturma timestamptz not null default now(),
  cevap_zamani timestamptz
);
create index degisiklik_siparis on public.degisiklik_onerileri (siparis_id, olusturma desc);
alter table public.degisiklik_onerileri enable row level security;
revoke all on public.degisiklik_onerileri from anon, authenticated;
grant select, insert, update on public.degisiklik_onerileri to authenticated;
create policy degisiklik_personel on public.degisiklik_onerileri for all to authenticated
  using ((select public.yetkili('siparis'))) with check ((select public.yetkili('siparis')));

insert into public.bildirim_sablonlari (anahtar, ad) values ('Onayınız gerekiyor 💐', 'Ürün değişikliği onayı') on conflict (anahtar) do nothing;

create function public.degisiklik_hazirla() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if not exists (select 1 from public.siparisler where id = new.siparis_id and durum in ('yeni','odeme_onaylandi','hazirlaniyor','hazir')) then
      raise exception 'Bu sipariş için artık değişiklik önerilemez.';
    end if;
    new.durum := 'bekliyor'; new.olusturma := clock_timestamp(); new.cevap_zamani := null; new.cevap_notu := ''; new.telefonla := false;
    update public.degisiklik_onerileri set durum = 'iptal' where siparis_id = new.siparis_id and durum in ('bekliyor','reddedildi');
  else
    -- Müşterinin gördüğü görsel ve açıklama sonradan değiştirilemez.
    new.foto := old.foto; new.aciklama := old.aciklama; new.siparis_id := old.siparis_id; new.token := old.token; new.olusturma := old.olusturma;
    if new.durum is distinct from old.durum then new.cevap_zamani := now(); end if;
  end if;
  return new;
end $$;
create trigger degisiklik_hazirla before insert or update on public.degisiklik_onerileri for each row execute function public.degisiklik_hazirla();

create function public.degisiklik_bildir() returns trigger language plpgsql security definer set search_path = '' as $$
declare s public.siparisler;
begin
  begin
    select * into s from public.siparisler where id = new.siparis_id;
    if tg_op = 'INSERT' and s.kullanici_id is not null then
      perform public.bildirim_ekle(s.kullanici_id, 'magaza', 'Onayınız gerekiyor 💐', 'Siparişinizde bir değişiklik gerekiyor. Yeni tasarıma bakıp onaylayın.', '/#degisiklik-' || new.token, 'degisiklik:' || new.id);
    elsif tg_op = 'UPDATE' and new.durum is distinct from old.durum and new.durum in ('onaylandi','reddedildi') and not new.telefonla then
      perform public.bildirim_panele(case when new.durum = 'onaylandi' then 'Değişiklik onaylandı' else 'Değişiklik reddedildi' end, s.no);
    end if;
  exception when others then null;
  end;
  return new;
end $$;
create trigger degisiklik_bildir after insert or update of durum on public.degisiklik_onerileri for each row execute function public.degisiklik_bildir();

-- Bekleyen veya reddedilen değişiklik varken sipariş arabaya verilemez, teslim edildi yapılamaz.
create function public.degisiklik_kontrol() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.durum in ('kuryede','teslim_edildi') and old.durum not in ('kuryede','teslim_edildi','teslim_edilemedi')
     and exists (select 1 from public.degisiklik_onerileri where siparis_id = new.id and durum in ('bekliyor','reddedildi')) then
    raise exception 'Müşteri ürün değişikliğini onaylamadan sipariş yola çıkamaz.';
  end if;
  return new;
end $$;
create trigger degisiklik_kontrol before update of durum on public.siparisler for each row execute function public.degisiklik_kontrol();

create function public.degisiklik_getir(p_token uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('no', s.no, 'foto', d.foto, 'aciklama', d.aciklama, 'durum', d.durum,
    'kapali', s.durum not in ('yeni','odeme_onaylandi','hazirlaniyor','hazir'),
    'urunler', (select jsonb_agg(jsonb_build_object('ad', k.ad, 'gorsel', coalesce((select u.fotograflar[1] from public.urunler u where u.kod = k.urun_kodu), '')) order by k.id)
                from public.siparis_kalemleri k where k.siparis_id = s.id))
  from public.degisiklik_onerileri d join public.siparisler s on s.id = d.siparis_id where d.token = p_token
$$;

create function public.degisiklik_cevapla(p_token uuid, p_onay boolean, p_not text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_onay is null then raise exception 'Cevap seçin.'; end if;
  update public.degisiklik_onerileri d set durum = case when p_onay then 'onaylandi' else 'reddedildi' end,
      cevap_notu = left(trim(coalesce(p_not,'')), 200)
    from public.siparisler s
    where d.token = p_token and s.id = d.siparis_id and d.durum = 'bekliyor' and s.durum in ('yeni','odeme_onaylandi','hazirlaniyor','hazir');
  if not found then raise exception 'Bu öneri daha önce cevaplanmış veya geçerliliğini yitirmiş.'; end if;
end $$;

-- Takip sayfasında bekleyen öneriyi göstermek için (sipariş numarası + telefon veya kendi hesabı).
create function public.degisiklik_bekleyen(p_no text, p_telefon text) returns uuid language sql stable security definer set search_path = '' as $$
  select d.token from public.degisiklik_onerileri d join public.siparisler s on s.id = d.siparis_id
  where s.no = upper(trim(p_no)) and d.durum = 'bekliyor' and s.durum in ('yeni','odeme_onaylandi','hazirlaniyor','hazir')
    and (s.gonderen_telefon = regexp_replace(coalesce(p_telefon,''), '[^0-9+]', '', 'g') or s.kullanici_id = auth.uid())
  order by d.olusturma desc limit 1
$$;

revoke execute on function public.degisiklik_hazirla(), public.degisiklik_bildir(), public.degisiklik_kontrol() from public, anon, authenticated;
revoke execute on function public.degisiklik_getir(uuid), public.degisiklik_cevapla(uuid,boolean,text), public.degisiklik_bekleyen(text,text) from public;
grant execute on function public.degisiklik_getir(uuid), public.degisiklik_cevapla(uuid,boolean,text), public.degisiklik_bekleyen(text,text) to anon, authenticated;
