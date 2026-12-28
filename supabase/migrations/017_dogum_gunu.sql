-- Doğum günü kuponu: müşteri gün ve ayı bir kez yazar; günü gelince siteye girdiğinde kupon tanımlanır.
alter table public.profiller add column dogum_gun int, add column dogum_ay int, add column dogum_kayit timestamptz;

create function public.dogum_gunu_kaydet(p_gun int, p_ay int) returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Önce giriş yapın.'; end if;
  begin perform make_date(2000, p_ay, p_gun); exception when others then raise exception 'Geçerli bir tarih seçin.'; end;
  update public.profiller set dogum_gun = p_gun, dogum_ay = p_ay, dogum_kayit = now() where id = auth.uid() and dogum_gun is null;
  if not found then raise exception 'Doğum gününüz zaten kayıtlı. Değiştirmek için bize ulaşın.'; end if;
end $$;

create function public.dogum_kuponu() returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  p public.profiller; v_eposta text := lower(coalesce(auth.jwt()->>'email',''));
  v_bugun date := (now() at time zone 'Europe/Istanbul')::date;
  v_yuzde int := coalesce((select deger from public.ayarlar where anahtar = 'dogum_yuzde'), '0')::int;
  v_sure int := coalesce((select deger from public.ayarlar where anahtar = 'dogum_gecerlilik_gun'), '7')::int;
  v_bekle int := coalesce((select deger from public.ayarlar where anahtar = 'dogum_bekleme_gun'), '30')::int;
  v_yil int; v_gun date; v_kod text; c public.kuponlar;
begin
  select * into p from public.profiller where id = auth.uid();
  if p.dogum_gun is null or v_eposta = '' or v_yuzde not between 1 and 90 then return null; end if;
  -- Aralık sonu doğum günleri ocakta da geçerli; 29 Şubat artık olmayan yıllarda 28'ine alınır.
  foreach v_yil in array array[extract(year from v_bugun)::int, extract(year from v_bugun)::int - 1] loop
    v_gun := (make_date(v_yil, p.dogum_ay, 1) + interval '1 month - 1 day')::date;
    v_gun := make_date(v_yil, p.dogum_ay, least(p.dogum_gun, extract(day from v_gun)::int));
    if v_bugun between v_gun and v_gun + v_sure then
      -- Kayıttan hemen sonra indirim alınmasın diye bekleme süresi.
      if (p.dogum_kayit at time zone 'Europe/Istanbul')::date > v_gun - v_bekle then return null; end if;
      v_kod := 'DG' || v_yil || upper(substr(md5(p.id::text), 1, 8));
      insert into public.kuponlar (kod, ad, tip, deger, baslangic, bitis, otomatik, eposta, limit_sayi)
      values (v_kod, 'Doğum günü indirimi', 'yuzde', v_yuzde, v_gun, v_gun + v_sure, true, v_eposta, 1)
      on conflict (kod) do nothing;
      select * into c from public.kuponlar where kod = v_kod;
      if not c.aktif or c.kullanim >= 1 then return null; end if;
      return jsonb_build_object('kod', c.kod, 'yuzde', c.deger, 'bitis', c.bitis);
    end if;
  end loop;
  return null;
end $$;
revoke execute on function public.dogum_gunu_kaydet(int,int), public.dogum_kuponu() from public, anon;
grant execute on function public.dogum_gunu_kaydet(int,int), public.dogum_kuponu() to authenticated;
insert into public.ayarlar (anahtar, deger) values ('dogum_yuzde','10'),('dogum_gecerlilik_gun','7'),('dogum_bekleme_gun','30') on conflict (anahtar) do nothing;
