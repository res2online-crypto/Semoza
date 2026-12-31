-- Müşteri, sipariş arabaya verilene kadar teslimat adresini değiştirebilir (yönetim zaten siparis_guncelle ile değiştiriyor).
create or replace function public.siparis_adres_degistir(p_no text, p_telefon text, p_mahalle int, p_adres text) returns void
language plpgsql security definer set search_path = '' as $$
declare s public.siparisler; m public.mahalleler; v_adres text := trim(coalesce(p_adres,''));
begin
  s := public.siparis_musteri_bul(p_no, p_telefon);
  select * into m from public.mahalleler where id = p_mahalle and aktif;
  if not found then raise exception 'Bu mahalleye teslimat yapılamıyor.'; end if;
  if char_length(v_adres) not between 5 and 300 then raise exception 'Açık adresi yazın (en az 5, en fazla 300 karakter).'; end if;
  if m.ilce = s.ilce and m.ad = s.mahalle and v_adres = s.acik_adres then return; end if;
  -- Yeni mahalle, siparişteki teslimat saatlerine uymalı.
  if (m.ilce <> s.ilce or m.ad <> s.mahalle) and exists (
      select 1 from public.siparis_kalemleri k join public.urunler u on u.kod = k.urun_kodu join public.dilimler d on d.kod = k.saat
      where k.siparis_id = s.id and u.tip not in ('celenk','ferforje')
        and ((d.grup = 'doksan' and not m.doksan_dk) or (d.grup <> 'doksan' and d.grup <> m.bolge))) then
    raise exception 'Seçtiğiniz mahalle mevcut teslimat saatinize uymuyor. Lütfen bize ulaşın, sizin için düzenleyelim.';
  end if;
  -- Eski harita işareti yeni adres için kullanılmaz.
  update public.siparisler set ilce = m.ilce, mahalle = m.ad, acik_adres = v_adres, lat = null, lng = null where id = s.id;
  insert into public.islem_kayitlari (kullanici_id, kim, tablo, kayit, siparis_id, islem, degisiklik)
  values (auth.uid(), 'Müşteri', 'siparisler', s.no, s.id, 'değiştirdi',
    jsonb_build_object('mahalle', jsonb_build_array(s.mahalle, m.ad), 'acik_adres', jsonb_build_array(s.acik_adres, v_adres)));
  begin perform public.bildirim_panele('Teslimat adresi değişti', s.no || ' · ' || m.ad || ' · yazdırdıysanız yeniden yazdırın');
  exception when others then null; end;
end $$;

revoke execute on function public.siparis_adres_degistir(text,text,int,text) from public;
grant execute on function public.siparis_adres_degistir(text,text,int,text) to anon, authenticated;

create or replace function public.siparis_sorgula(p_no text, p_telefon text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('no', s.no, 'durum', s.durum, 'toplam', s.toplam, 'sorun', s.sorun, 'lat', s.lat, 'lng', s.lng,
    'onay', (select o.token from public.onaylar o where o.siparis_id = s.id and s.durum = 'hazirlaniyor' and o.durum = 'bekliyor' and o.gonderim > now() - interval '15 minutes'),
    'kurye', case when s.durum = 'kuryede' and g.lat is not null then jsonb_build_object('lat', g.lat, 'lng', g.lng, 'zaman', g.zaman) end,
    'kurumsal', s.kurumsal, 'siparis_notu', s.siparis_notu, 'ilce', s.ilce, 'mahalle', s.mahalle, 'acik_adres', s.acik_adres,
    'kalemler', (select jsonb_agg(jsonb_build_object('id', k.id, 'ad', k.ad, 'adet', k.adet, 'tarih', k.tarih, 'saat', k.saat, 'saat_yazi', k.saat_yazi, 'urun_kodu', k.urun_kodu,
                   'celenk_yazisi', k.celenk_yazisi, 'secim', jsonb_build_object('hediyeMesaji', coalesce(k.secim->>'hediyeMesaji',''))) order by k.id)
                 from public.siparis_kalemleri k where k.siparis_id = s.id))
  from public.siparisler s left join public.kurye_gorevleri g on g.siparis_id = s.id
  where s.no = upper(trim(p_no))
    and (s.gonderen_telefon = regexp_replace(coalesce(p_telefon,''), '[^0-9+]', '', 'g') or s.kullanici_id = auth.uid())
$$;
