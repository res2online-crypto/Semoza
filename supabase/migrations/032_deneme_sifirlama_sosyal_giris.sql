-- Satış öncesi deneme kayıtlarını temizleme. Önce yedek şemasına kopyalar. Satış başlayınca kilitlenir.
insert into public.ayarlar (anahtar, deger) values ('satis_basladi', '0') on conflict (anahtar) do nothing;

create function public.deneme_sifirla_ic() returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  t text; v_sema text := 'yedek_sifirlama_' || to_char(clock_timestamp(), 'YYYYMMDD_HH24MISS_MS');
  v_siparis int;
  silinecek text[] := array['puan_hareketleri','siparisler','yorumlar','bildirimler','destek_talepleri','stok_bildirimleri',
    'kurumsal_talepler','kurumsal_mesajlar','kurye_vardiyalari','hata_kayitlari','reklam_secimleri'];
begin
  if coalesce((select deger from public.ayarlar where anahtar = 'satis_basladi'), '0') = '1' then
    raise exception 'Gerçek satış başladı olarak işaretlendi; sıfırlama kapalı.';
  end if;
  execute format('create schema %I', v_sema);
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('create table %I.%I as select * from public.%I', v_sema, t, t);
  end loop;
  select count(*) into v_siparis from public.siparisler;
  -- İptal edilmemiş deneme siparişlerinin düştüğü stoğu geri ekle
  update public.urunler u set stok = u.stok + k.adet
    from (select k.urun_kodu, sum(k.adet)::int adet from public.siparis_kalemleri k join public.siparisler s on s.id = k.siparis_id
          where s.durum <> 'iptal' group by k.urun_kodu) k
    where u.kod = k.urun_kodu;
  foreach t in array silinecek loop execute format('delete from public.%I where true', t); end loop;
  update public.kuponlar set kullanim = 0 where kullanim <> 0;
  return jsonb_build_object('siparis', v_siparis, 'yedek', v_sema);
end $$;

create function public.deneme_sifirla(p_onay text) returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not public.yonetici_mi() then raise exception 'Yetkiniz yok.'; end if;
  if upper(trim(coalesce(p_onay, ''))) not in ('SIFIRLA', 'SİFİRLA') then raise exception 'Onaylamak için SIFIRLA yazın.'; end if;
  return public.deneme_sifirla_ic();
end $$;
revoke execute on function public.deneme_sifirla_ic() from public, anon, authenticated;
revoke execute on function public.deneme_sifirla(text) from public, anon;
grant execute on function public.deneme_sifirla(text) to authenticated;

-- Google / Apple ile üye olanların adı hesaptan alınır.
create or replace function public.yeni_uye_profili() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiller (id, ad_soyad, telefon, davet_eden)
  values (new.id, left(coalesce(new.raw_user_meta_data->>'ad_soyad', new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''),80),
    left(coalesce(new.raw_user_meta_data->>'telefon',''),20),
    (select id from public.profiller where davet_kodu = upper(trim(new.raw_user_meta_data->>'davet'))));
  return new;
end $$;
revoke execute on function public.yeni_uye_profili() from public, anon, authenticated;
