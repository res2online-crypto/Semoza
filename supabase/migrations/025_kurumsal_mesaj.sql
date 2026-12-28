-- Kurumsal "sizi arayalım" formu: giriş yapmadan bırakılan iletişim talebi.
create table public.kurumsal_mesajlar (
  id uuid primary key default gen_random_uuid(),
  ad text not null check (char_length(ad) between 2 and 80),
  telefon text not null check (char_length(telefon) between 10 and 20),
  eposta text not null check (char_length(eposta) between 5 and 120 and eposta like '%_@_%'),
  mesaj text not null default '' check (char_length(mesaj) <= 500),
  durum text not null default 'yeni' check (durum in ('yeni','arandi')),
  olusturma timestamptz not null default now()
);
alter table public.kurumsal_mesajlar enable row level security;
revoke all on public.kurumsal_mesajlar from anon, authenticated;
grant select, update, delete on public.kurumsal_mesajlar to authenticated;
create policy kurumsal_mesajlar_yonetici on public.kurumsal_mesajlar for all to authenticated
  using ((select public.yonetici_mi())) with check ((select public.yonetici_mi()));

create function public.kurumsal_mesaj_birak(p jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare v_tel text := regexp_replace(coalesce(p->>'telefon',''), '[^0-9+]', '', 'g');
begin
  -- Kötüye kullanıma karşı: aynı numaradan günde 3, toplamda günde 100 kayıt.
  if (select count(*) from public.kurumsal_mesajlar where telefon = v_tel and olusturma > now() - interval '1 day') >= 3
     or (select count(*) from public.kurumsal_mesajlar where olusturma > now() - interval '1 day') >= 100 then
    raise exception 'Talebiniz alındı, lütfen daha sonra tekrar deneyin.';
  end if;
  insert into public.kurumsal_mesajlar (ad, telefon, eposta, mesaj)
  values (trim(coalesce(p->>'ad','')), v_tel, lower(trim(coalesce(p->>'eposta',''))), trim(coalesce(p->>'mesaj','')));
exception when check_violation then raise exception 'Bilgileri kontrol edin (telefon en az 10 rakam, geçerli e-posta).';
end $$;
revoke execute on function public.kurumsal_mesaj_birak(jsonb) from public;
grant execute on function public.kurumsal_mesaj_birak(jsonb) to anon, authenticated;
