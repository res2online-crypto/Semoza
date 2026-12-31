-- Sipariş dışı müşteri bildirimleri: kurumsal sonuç, yorum, kupon, puan/seviye, sepet hatırlatması.
insert into public.bildirim_sablonlari (anahtar, ad) values
  ('Kurumsal hesabınız onaylandı', 'Kurumsal başvuru onayı'), ('Kurumsal başvurunuz onaylanmadı', 'Kurumsal başvuru reddi'),
  ('Yorumunuz yayınlandı', 'Yorum yayınlandı'), ('Size özel kupon 🎁', 'Kişiye özel kupon'), ('Kuponunuzun süresi bitiyor', 'Kupon bitiş hatırlatması'),
  ('Puan kazandınız', 'Puan yüklendi'), ('Üyelik seviyeniz yükseldi', 'Seviye atlama'), ('Sepetinizde ürün kaldı', 'Sepet hatırlatması')
on conflict (anahtar) do nothing;

-- Kampanya niteliğindeki mesajlar yalnızca izin veren üyelere gider.
create function public.kampanya_izni(p_kisi uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.bildirim_abonelikleri where kullanici_id = p_kisi and uygulama = 'magaza' and aktif and kampanya)
$$;

create function public.bildirim_kurumsal() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  begin
    if new.durum = 'onayli' then
      perform public.bildirim_ekle(new.kullanici_id, 'magaza', 'Kurumsal hesabınız onaylandı', 'Artık çelenk ve ferforje siparişi verebilirsiniz.', '/#hesap');
    elsif new.durum = 'reddedildi' then
      perform public.bildirim_ekle(new.kullanici_id, 'magaza', 'Kurumsal başvurunuz onaylanmadı', 'Bilgilerinizi düzeltip yeniden başvurabilirsiniz.', '/#hesap');
    end if;
  exception when others then null;
  end;
  return new;
end $$;
create trigger bildirim_kurumsal after update of durum on public.kurumsal_firmalar
  for each row when (new.durum is distinct from old.durum) execute function public.bildirim_kurumsal();

create function public.bildirim_yorum_yayin() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  begin
    perform public.bildirim_ekle(new.kullanici_id, 'magaza', 'Yorumunuz yayınlandı', 'Değerlendirmeniz için teşekkür ederiz.',
      coalesce((select '/urun/' || slug from public.urunler where kod = new.urun_kodu), '/'), 'yorum:' || new.id);
  exception when others then null;
  end;
  return new;
end $$;
create trigger bildirim_yorum_yayin after update of onay on public.yorumlar
  for each row when (new.onay and not old.onay) execute function public.bildirim_yorum_yayin();

create function public.bildirim_kupon() returns trigger language plpgsql security definer set search_path = '' as $$
declare k uuid;
begin
  begin
    select id into k from auth.users where lower(email) = lower(new.eposta) limit 1;
    if k is not null and public.kampanya_izni(k) then
      perform public.bildirim_ekle(k, 'magaza', 'Size özel kupon 🎁', new.kod || ' koduyla ' ||
        case new.tip when 'yuzde' then '%' || new.deger else new.deger || ' TL' end || ' indirim.', '/#hesap', 'kupon:' || new.kod);
    end if;
  exception when others then null;
  end;
  return new;
end $$;
create trigger bildirim_kupon after insert on public.kuponlar
  for each row when (new.eposta <> '' and new.aktif) execute function public.bildirim_kupon();

create function public.kupon_bitis_hatirlat(p_bugun date default (now() at time zone 'Europe/Istanbul')::date) returns int
language plpgsql security definer set search_path = '' as $$
declare r record; n int := 0;
begin
  for r in select c.kod, u.id from public.kuponlar c join auth.users u on lower(u.email) = lower(c.eposta)
    where c.aktif and c.eposta <> '' and c.bitis = p_bugun + 1 and (c.limit_sayi is null or c.kullanim < c.limit_sayi) loop
    if public.kampanya_izni(r.id) and public.bildirim_ekle(r.id, 'magaza', 'Kuponunuzun süresi bitiyor', r.kod || ' kuponunuz yarın sona eriyor.', '/#hesap', 'kupon-bitis:' || r.kod) then
      n := n + 1;
    end if;
  end loop;
  return n;
end $$;

create function public.bildirim_puan() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  begin
    perform public.bildirim_ekle(new.kullanici_id, 'magaza', 'Puan kazandınız', 'Hesabınıza ' || new.puan || ' puan eklendi.', '/#hesap', 'puan-h:' || new.id);
  exception when others then null;
  end;
  return new;
end $$;
create trigger bildirim_puan after insert on public.puan_hareketleri for each row when (new.puan > 0) execute function public.bildirim_puan();

create function public.bildirim_seviye() returns trigger language plpgsql security definer set search_path = '' as $$
declare n int; a int; g int; v_ad text;
begin
  begin
    if public.ayar_sayi('seviye_acik') = 1 then
      a := public.ayar_sayi('altin_siparis'); g := public.ayar_sayi('gumus_siparis');
      select count(*) into n from public.siparisler where kullanici_id = new.kullanici_id and durum = 'teslim_edildi';
      v_ad := case when a > 0 and n = a then 'Altın üye' when g > 0 and n = g then 'Gümüş üye' end;
      if v_ad is not null then
        perform public.bildirim_ekle(new.kullanici_id, 'magaza', 'Üyelik seviyeniz yükseldi', 'Tebrikler, artık ' || v_ad || ' oldunuz.', '/#hesap', 'seviye:' || new.kullanici_id || ':' || v_ad);
      end if;
    end if;
  exception when others then null;
  end;
  return new;
end $$;
create trigger bildirim_seviye after update of durum on public.siparisler
  for each row when (new.durum = 'teslim_edildi' and old.durum is distinct from new.durum and new.kullanici_id is not null) execute function public.bildirim_seviye();

-- Sepet hatırlatması: yalnızca üyenin sepetindeki ürün sayısı ve zamanı tutulur.
create table public.sepet_kayitlari (
  kullanici_id uuid primary key references auth.users(id) on delete cascade,
  adet int not null, guncelleme timestamptz not null default now(), gonderildi timestamptz
);
alter table public.sepet_kayitlari enable row level security;
revoke all on public.sepet_kayitlari from anon, authenticated;

create function public.sepet_bildir(p_adet int) returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then return; end if;
  insert into public.sepet_kayitlari (kullanici_id, adet) values (auth.uid(), greatest(0, least(coalesce(p_adet, 0), 10)))
  on conflict (kullanici_id) do update set adet = excluded.adet, guncelleme = now();
end $$;

-- Sepet 3 saat bekleyince, 10:00–20:00 arasında, en sık haftada bir.
create function public.sepet_hatirlat(p_an timestamptz default now()) returns int language plpgsql security definer set search_path = '' as $$
declare r record; n int := 0;
begin
  if (p_an at time zone 'Europe/Istanbul')::time not between time '10:00' and time '20:00' then return 0; end if;
  for r in select k.kullanici_id from public.sepet_kayitlari k
    where k.adet > 0 and k.guncelleme <= p_an - interval '3 hours' and k.guncelleme > p_an - interval '3 days'
      and (k.gonderildi is null or (k.gonderildi < k.guncelleme and k.gonderildi < p_an - interval '7 days'))
      and not exists (select 1 from public.siparisler s where s.kullanici_id = k.kullanici_id and s.olusturma >= k.guncelleme - interval '5 minutes' and s.durum <> 'iptal') loop
    if public.kampanya_izni(r.kullanici_id) and public.bildirim_ekle(r.kullanici_id, 'magaza', 'Sepetinizde ürün kaldı', 'Seçtiğiniz çiçek sizi bekliyor.', '/#sepet') then
      update public.sepet_kayitlari set gonderildi = p_an where kullanici_id = r.kullanici_id;
      n := n + 1;
    end if;
  end loop;
  return n;
end $$;

revoke execute on function public.kampanya_izni(uuid), public.bildirim_kurumsal(), public.bildirim_yorum_yayin(), public.bildirim_kupon(), public.kupon_bitis_hatirlat(date),
  public.bildirim_puan(), public.bildirim_seviye(), public.sepet_hatirlat(timestamptz) from public, anon, authenticated;
revoke execute on function public.sepet_bildir(int) from public, anon;
grant execute on function public.sepet_bildir(int) to authenticated;
select cron.schedule('semoza-kupon-bitis', '15 8 * * *', 'select public.kupon_bitis_hatirlat()');
select cron.schedule('semoza-sepet', '*/30 * * * *', 'select public.sepet_hatirlat()');

update public.otomatik_mesajlar set acik = true where anahtar in ('tesekkur', 'ozledik');
