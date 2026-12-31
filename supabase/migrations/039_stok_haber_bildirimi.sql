-- "Gelince haber ver" diyen üyeye, ürün yeniden stoğa girince bildirim kendiliğinden gider.
-- Üye olmayanlar ve bildirimi kapalı olanlar panelde listede kalır (elle aranır).
alter table public.stok_bildirimleri add column if not exists kullanici_id uuid references auth.users(id) on delete set null;

create or replace function public.stok_haber(p_kod text, p_telefon text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.urunler where kod = p_kod and aktif and stok = 0) then raise exception 'Bu ürün stokta.'; end if;
  if (select count(*) from public.stok_bildirimleri where olusturma > now() - interval '1 day') >= 200 then raise exception 'Şu an kayıt alınamıyor.'; end if;
  insert into public.stok_bildirimleri (urun_kodu, telefon, kullanici_id)
  values (p_kod, regexp_replace(p_telefon, '[^0-9+]', '', 'g'), auth.uid())
  on conflict (urun_kodu, telefon) do update
    set bildirildi = false, kullanici_id = coalesce(public.stok_bildirimleri.kullanici_id, excluded.kullanici_id);
end $$;

create or replace function public.bildirim_stok() returns trigger language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  begin
    for r in select id, kullanici_id from public.stok_bildirimleri
      where urun_kodu = new.kod and not bildirildi and kullanici_id is not null loop
      if public.bildirim_ekle(r.kullanici_id, 'magaza', 'Beklediğiniz ürün geldi', new.ad || ' yeniden satışta.', '/urun/' || new.slug,
           'stok:' || r.id || ':' || current_date) then
        update public.stok_bildirimleri set bildirildi = true where id = r.id;
      end if;
    end loop;
  exception when others then null;
  end;
  return new;
end $$;
revoke execute on function public.bildirim_stok() from public, anon, authenticated;

drop trigger if exists bildirim_stok on public.urunler;
create trigger bildirim_stok after update of stok on public.urunler
  for each row when (old.stok <= 0 and new.stok > 0 and new.aktif) execute function public.bildirim_stok();
