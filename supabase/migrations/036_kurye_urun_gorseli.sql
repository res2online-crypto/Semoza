-- Kurye kartlarında çiçeğin görseli: paketler karışmasın.
do $$
declare d text := pg_get_functiondef('public.kurye_listem()'::regprocedure);
  eski text := '''lng'', s.lng) as j';
begin
  if position(eski in d) = 0 then raise exception 'kurye_listem beklenenden farklı'; end if;
  execute replace(d, eski, '''lng'', s.lng) || coalesce((select jsonb_build_object(''gorsel'', coalesce((select o.foto from public.onaylar o where o.siparis_id = s.id and o.durum <> ''reddedildi'' and (select count(*) from public.siparis_kalemleri where siparis_id = s.id) = 1), to_jsonb(u.fotograflar)->>0), ''kap'', u.kap, ''renk'', u.renk, ''urun'', c.ad, ''cesit'', (select count(*) from public.siparis_kalemleri where siparis_id = s.id)) from public.siparis_kalemleri c join public.urunler u on u.kod = c.urun_kodu where c.siparis_id = s.id order by c.tarih, c.id limit 1), ''{}''::jsonb) as j');
end $$;
