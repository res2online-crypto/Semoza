-- Çelenkte tek saat: başlangıç ve bitiş aynı olabilir. Uzak bölge 09:00–16:00.
alter table public.dilimler drop constraint dilimler_check;
alter table public.dilimler add constraint dilimler_check check (bit >= bas);
delete from public.dilimler where kod = 'C1';
insert into public.dilimler (kod,grup,bas,bit) select 'C' || h, 'celenk', make_time(h,0,0), make_time(h,0,0) from generate_series(10,18) h;
update public.dilimler set bas = '09:00', bit = '16:00' where kod = 'U1';
create function public.saat_yazisi_duzelt() returns trigger language plpgsql set search_path = '' as $$
begin
  if split_part(new.saat_yazi,'–',1) = split_part(new.saat_yazi,'–',2) then new.saat_yazi := split_part(new.saat_yazi,'–',1); end if;
  return new;
end $$;
revoke execute on function public.saat_yazisi_duzelt() from public, anon, authenticated;
create trigger saat_yazisi before insert on public.siparis_kalemleri for each row execute function public.saat_yazisi_duzelt();
