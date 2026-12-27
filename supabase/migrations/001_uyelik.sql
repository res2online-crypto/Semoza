-- Üyelik tabloları. Her üye yalnızca kendi kayıtlarını görebilir (RLS).
create table public.profiller (
  id uuid primary key references auth.users(id) on delete cascade,
  ad_soyad text not null default '' check (char_length(ad_soyad) <= 80),
  telefon text not null default '' check (char_length(telefon) <= 20),
  olusturma timestamptz not null default now()
);
create table public.adresler (
  id uuid primary key default gen_random_uuid(),
  kullanici_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  baslik text not null check (char_length(baslik) between 1 and 40),
  alici_adi text not null check (char_length(alici_adi) between 2 and 80),
  alici_telefon text not null check (char_length(alici_telefon) between 10 and 20),
  ilce text not null check (char_length(ilce) <= 40),
  mahalle text not null check (char_length(mahalle) between 2 and 80),
  acik_adres text not null check (char_length(acik_adres) between 5 and 300),
  olusturma timestamptz not null default now()
);
create index adresler_kullanici on public.adresler(kullanici_id);
create table public.favoriler (
  kullanici_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  urun_kodu text not null check (urun_kodu ~ '^SMZ-[0-9]{4}$'),
  olusturma timestamptz not null default now(),
  primary key (kullanici_id, urun_kodu)
);
alter table public.profiller enable row level security;
alter table public.adresler enable row level security;
alter table public.favoriler enable row level security;
revoke all on public.profiller, public.adresler, public.favoriler from anon, authenticated;
grant select, insert, update on public.profiller to authenticated;
grant select, insert, update, delete on public.adresler to authenticated;
grant select, insert, delete on public.favoriler to authenticated;
create policy profil_oku on public.profiller for select to authenticated using (id = (select auth.uid()));
create policy profil_ekle on public.profiller for insert to authenticated with check (id = (select auth.uid()));
create policy profil_guncelle on public.profiller for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy adres_hepsi on public.adresler for all to authenticated using (kullanici_id = (select auth.uid())) with check (kullanici_id = (select auth.uid()));
create policy favori_hepsi on public.favoriler for all to authenticated using (kullanici_id = (select auth.uid())) with check (kullanici_id = (select auth.uid()));
create function public.yeni_uye_profili() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiller (id, ad_soyad, telefon)
  values (new.id, left(coalesce(new.raw_user_meta_data->>'ad_soyad',''),80), left(coalesce(new.raw_user_meta_data->>'telefon',''),20));
  return new;
end $$;
revoke execute on function public.yeni_uye_profili() from public, anon, authenticated;
create trigger uye_olusunca after insert on auth.users for each row execute function public.yeni_uye_profili();
