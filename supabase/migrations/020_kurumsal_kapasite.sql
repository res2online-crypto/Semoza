-- Kurumsal siparişler günlük sipariş kapasitesine sayılmaz.
do $$
declare d text := pg_get_functiondef('public.siparis_olustur(jsonb)'::regprocedure);
  eski text := 'y.durum <> ''iptal'' and y.id <> v_id';
begin
  if position(eski in d) = 0 then raise exception 'siparis_olustur beklenenden farklı'; end if;
  execute replace(d, eski, eski || ' and not y.kurumsal');
end $$;
