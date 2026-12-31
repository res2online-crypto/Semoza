insert into public.bildirim_sablonlari (anahtar, ad) values
  ('Siparişiniz alındı', 'Sipariş alındı'), ('Siparişiniz güncellendi', 'Teslimat bilgisi yönetimce değişti'),
  ('Teslimat iptal edildi', 'Kurye: iptal'), ('Teslimat bilgisi değişti', 'Kurye: adres veya saat değişti'),
  ('Yeni kurumsal başvuru', 'Panel: kurumsal başvuru'), ('Yeni teklif isteği', 'Panel: teklif isteği'), ('Yeni kurumsal mesaj', 'Panel: kurumsal mesaj'),
  ('Teklifiniz hazır', 'Kurumsal teklif'), ('Stok azaldı', 'Panel: stok azaldı'), ('Ürün tükendi', 'Panel: ürün tükendi'),
  ('Hediyeniz açıldı 🎁', 'QR hediye açıldı'), ('Kurye yaklaştı 🛵', 'Kurye yaklaştı')
on conflict (anahtar) do nothing;

-- İşlem bitince çalışır: sipariş oluşturulurken geçici durum değişiklikleri karışmaz.
create function public.bildirim_alindi() returns trigger language plpgsql security definer set search_path = '' as $$
declare s public.siparisler;
begin
  begin
    select * into s from public.siparisler where id = new.id;
    if s.kullanici_id is not null and s.durum <> 'iptal' then
      perform public.bildirim_ekle(s.kullanici_id, 'magaza', 'Siparişiniz alındı', s.no, '/#takip', 'alindi:' || s.id);
    end if;
  exception when others then null;
  end;
  return null;
end $$;
create constraint trigger bildirim_alindi after insert on public.siparisler deferrable initially deferred for each row execute function public.bildirim_alindi();

-- Gün, saat veya adres değişince müşteriye (yalnızca personel değiştirdiyse) ve atanmış kuryeye.
create function public.teslimat_degisti(p_siparis uuid) returns void language plpgsql security definer set search_path = '' as $$
declare s public.siparisler; k uuid;
begin
  select * into s from public.siparisler where id = p_siparis;
  if not found or s.durum in ('iptal','teslim_edildi') then return; end if;
  if s.kullanici_id is not null and s.kullanici_id is distinct from auth.uid() and coalesce(public.yetkili('siparis'), false) then
    perform public.bildirim_ekle(s.kullanici_id, 'magaza', 'Siparişiniz güncellendi', s.no || ' · teslimat bilgisi değişti', '/#takip', 'degisti:' || s.id || ':' || txid_current());
  end if;
  select kurye_id into k from public.kurye_gorevleri where siparis_id = s.id;
  if k is not null then
    perform public.bildirim_ekle(k, 'kurye', 'Teslimat bilgisi değişti', s.no || ' · ' || s.mahalle || ' · listeyi kontrol edin', '/', 'kdegisti:' || s.id || ':' || txid_current());
  end if;
end $$;
create function public.bildirim_adres() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  begin perform public.teslimat_degisti(new.id); exception when others then null; end;
  return new;
end $$;
create trigger bildirim_adres after update of acik_adres, mahalle, ilce on public.siparisler for each row
  when (old.acik_adres is distinct from new.acik_adres or old.mahalle is distinct from new.mahalle or old.ilce is distinct from new.ilce)
  execute function public.bildirim_adres();
create function public.bildirim_zaman() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  begin perform public.teslimat_degisti(new.siparis_id); exception when others then null; end;
  return new;
end $$;
create trigger bildirim_zaman after update of tarih, saat_yazi on public.siparis_kalemleri for each row
  when (old.tarih is distinct from new.tarih or old.saat_yazi is distinct from new.saat_yazi) execute function public.bildirim_zaman();

create function public.bildirim_kurye_iptal() returns trigger language plpgsql security definer set search_path = '' as $$
declare k uuid;
begin
  begin
    select kurye_id into k from public.kurye_gorevleri where siparis_id = new.id;
    if k is not null then
      perform public.bildirim_ekle(k, 'kurye', 'Teslimat iptal edildi', new.no || ' · ' || new.mahalle, '/');
    end if;
  exception when others then null;
  end;
  return new;
end $$;
create trigger bildirim_kurye_iptal after update of durum on public.siparisler for each row
  when (new.durum = 'iptal' and old.durum is distinct from new.durum) execute function public.bildirim_kurye_iptal();

create function public.bildirim_kurumsal_panel() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  begin
    if tg_table_name = 'kurumsal_firmalar' then
      if new.durum = 'beklemede' then perform public.bildirim_panele('Yeni kurumsal başvuru', new.firma); end if;
    elsif tg_table_name = 'kurumsal_talepler' then
      perform public.bildirim_panele('Yeni teklif isteği', 'Kurumsal bölümünden bakın.');
    else
      perform public.bildirim_panele('Yeni kurumsal mesaj', new.ad);
    end if;
  exception when others then null;
  end;
  return new;
end $$;
create trigger bildirim_kurumsal_panel after insert or update of durum on public.kurumsal_firmalar for each row execute function public.bildirim_kurumsal_panel();
create trigger bildirim_talep_panel after insert on public.kurumsal_talepler for each row execute function public.bildirim_kurumsal_panel();
create trigger bildirim_mesaj_panel after insert on public.kurumsal_mesajlar for each row execute function public.bildirim_kurumsal_panel();

create function public.bildirim_teklif() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  begin
    perform public.bildirim_ekle(new.kullanici_id, 'magaza', 'Teklifiniz hazır', 'Kurumsal sayfanızdan inceleyip onaylayabilirsiniz.', '/#kurumsal');
  exception when others then null;
  end;
  return new;
end $$;
create trigger bildirim_teklif after update of durum, teklif on public.kurumsal_talepler for each row
  when (new.durum = 'teklif' and (old.durum is distinct from new.durum or old.teklif is distinct from new.teklif)) execute function public.bildirim_teklif();

create function public.bildirim_stok_azaldi() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  begin
    if new.stok = 0 then perform public.bildirim_panele('Ürün tükendi', new.ad);
    elsif old.stok > 3 and new.stok <= 3 then perform public.bildirim_panele('Stok azaldı', new.ad || ' · ' || new.stok || ' adet kaldı');
    end if;
  exception when others then null;
  end;
  return new;
end $$;
create trigger bildirim_stok_azaldi after update of stok on public.urunler for each row
  when (new.aktif and new.stok < old.stok) execute function public.bildirim_stok_azaldi();

-- Kart üzerindeki QR ilk kez açılınca gönderene bir kez haber verilir.
alter table public.hediye_medya add column acildi timestamptz;
create function public.hediye_acildi(p_token text) returns void language plpgsql security definer set search_path = '' as $$
declare s public.siparisler;
begin
  select x.* into s from public.siparisler x join public.hediye_medya h on h.siparis_id = x.id
    where h.token = p_token and h.acildi is null and x.durum in ('kuryede','teslim_edildi');
  if not found or s.kullanici_id = auth.uid() or coalesce(public.yetkili('siparis'), false) then return; end if;
  update public.hediye_medya set acildi = now() where token = p_token;
  if s.kullanici_id is not null then
    perform public.bildirim_ekle(s.kullanici_id, 'magaza', 'Hediyeniz açıldı 🎁', s.no || ' · sürpriziniz görüntülendi', '/#takip', 'hediye:' || s.id);
  end if;
end $$;

-- Kurye adrese yaklaşık 1 km kalınca (adres haritada işaretliyse ve kurye konumu açıksa).
create function public.bildirim_yaklasti() returns trigger language plpgsql security definer set search_path = '' as $$
declare s public.siparisler; km double precision;
begin
  begin
    select * into s from public.siparisler where id = new.siparis_id;
    if s.durum = 'kuryede' and s.kullanici_id is not null and s.lat is not null and s.lng is not null then
      km := 111.2 * sqrt(power(new.lat - s.lat, 2) + power((new.lng - s.lng) * cos(radians(s.lat)), 2));
      if km <= 1 then
        perform public.bildirim_ekle(s.kullanici_id, 'magaza', 'Kurye yaklaştı 🛵', s.no || ' · çiçeğiniz teslim edilmek üzere', '/#takip', 'yaklasti:' || s.id);
      end if;
    end if;
  exception when others then null;
  end;
  return new;
end $$;
create trigger bildirim_yaklasti after update of lat, lng on public.kurye_gorevleri for each row
  when (new.lat is not null and new.lng is not null) execute function public.bildirim_yaklasti();

revoke execute on function public.bildirim_alindi(), public.teslimat_degisti(uuid), public.bildirim_adres(), public.bildirim_zaman(), public.bildirim_kurye_iptal(),
  public.bildirim_kurumsal_panel(), public.bildirim_teklif(), public.bildirim_stok_azaldi(), public.bildirim_yaklasti() from public, anon, authenticated;
revoke execute on function public.hediye_acildi(text) from public;
grant execute on function public.hediye_acildi(text) to anon, authenticated;
