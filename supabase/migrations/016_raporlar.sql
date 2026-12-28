-- Raporlar: ürün maliyeti ve iade kaydı yalnızca yöneticiye açık.
create table public.urun_maliyet (
  urun_kodu text primary key,
  maliyet int not null check (maliyet between 0 and 1000000)
);
create table public.iadeler (
  siparis_id uuid primary key references public.siparisler(id) on delete cascade,
  tutar int not null check (tutar > 0),
  sebep text not null default '' check (char_length(sebep) <= 200),
  tarih timestamptz not null default now()
);
do $$
declare t text;
begin
  foreach t in array array['urun_maliyet','iadeler'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy %I on public.%I for all to authenticated using ((select public.yonetici_mi())) with check ((select public.yonetici_mi()))', t || '_yonetici', t);
  end loop;
end $$;
insert into public.ayarlar (anahtar, deger) values ('stok_esik','3') on conflict (anahtar) do nothing;
