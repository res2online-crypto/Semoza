-- Kuryeye atanan ileri tarihli teslimatlar da listede görünsün (atanmamışlar yine yalnızca günü gelince).
do $$
declare d text := pg_get_functiondef('public.kurye_listem()'::regprocedure);
  eski text := 'k.tarih <= v_bugun and (g.kurye_id is null or g.kurye_id = auth.uid())';
begin
  if position(eski in d) = 0 then raise exception 'kurye_listem beklenenden farklı'; end if;
  execute replace(d, eski, '(g.kurye_id = auth.uid() or (g.kurye_id is null and k.tarih <= v_bugun))');
end $$;
