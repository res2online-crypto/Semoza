-- "Bizi nereden gördünüz?": her seçenek kendi kuponuna bağlıdır; seçim ve siparişler sayılır.
alter table public.kuponlar add column kaynak text not null default '' check (char_length(kaynak) <= 60);
create table public.reklam_secimleri (id bigint generated always as identity primary key, kod text not null, tarih timestamptz not null default now());
create index reklam_secim_kod on public.reklam_secimleri(kod);
create table public.reklam_siparisleri (siparis_id uuid primary key references public.siparisler(id) on delete cascade, kod text not null);
do $$
declare t text;
begin
  foreach t in array array['reklam_secimleri','reklam_siparisleri'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('create policy %I on public.%I for select to authenticated using ((select public.yonetici_mi()))', t || '_yonetici', t);
  end loop;
end $$;

create function public.reklam_secenekleri() returns setof text language sql stable security definer set search_path = '' as $$
  select kaynak from public.kuponlar where kaynak <> '' and aktif
    and (baslangic is null or baslangic <= (now() at time zone 'Europe/Istanbul')::date)
    and (bitis is null or bitis >= (now() at time zone 'Europe/Istanbul')::date)
    and (limit_sayi is null or kullanim < limit_sayi)
  order by kaynak
$$;

create function public.reklam_sec(p_kaynak text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare c public.kuponlar;
begin
  select * into c from public.kuponlar where kaynak = p_kaynak and kaynak in (select public.reklam_secenekleri()) and aktif limit 1;
  if c.kod is null then raise exception 'Bu seçenek artık geçerli değil.'; end if;
  insert into public.reklam_secimleri (kod) values (c.kod);
  return jsonb_build_object('kod', c.kod, 'tip', c.tip, 'deger', c.deger, 'min_tutar', c.min_tutar);
end $$;

-- Yeni verilen sipariş, müşterinin seçtiği reklama yazılır.
create function public.reklam_siparis(p_kod text, p_no text) returns void language sql security definer set search_path = '' as $$
  insert into public.reklam_siparisleri (siparis_id, kod)
  select s.id, p_kod from public.siparisler s
  where s.no = p_no and s.olusturma > now() - interval '10 minutes'
    and exists (select 1 from public.kuponlar where kod = p_kod and kaynak <> '')
  on conflict do nothing
$$;
revoke execute on function public.reklam_secenekleri(), public.reklam_sec(text), public.reklam_siparis(text,text) from public;
grant execute on function public.reklam_secenekleri(), public.reklam_sec(text), public.reklam_siparis(text,text) to anon, authenticated;
