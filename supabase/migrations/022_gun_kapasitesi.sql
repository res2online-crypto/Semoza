-- Belirli bir güne ayrı sipariş kapasitesi: ayarlar tablosunda 'kapasite_YYYY-AA-GG' satırı varsa o gün için geçerlidir.
do $$
declare d text := pg_get_functiondef('public.siparis_olustur(jsonb)'::regprocedure);
  eski text := '>= v_kap then';
begin
  if position(eski in d) = 0 then raise exception 'siparis_olustur beklenenden farklı'; end if;
  execute replace(d, eski, '>= coalesce((select a.deger::int from public.ayarlar a where a.anahtar = ''kapasite_'' || v_tarih::text), v_kap) then');
end $$;
