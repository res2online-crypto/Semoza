-- Üye, yalnızca kendi e-postasına tanımlanmış, hâlâ kullanılabilir kuponları görür.
create or replace function public.kuponlarim() returns table (kod text, ad text, tip text, deger int, min_tutar int, bitis date)
language sql stable security definer set search_path = '' as $$
  select k.kod, k.ad, k.tip, k.deger, k.min_tutar, k.bitis from public.kuponlar k
  where auth.uid() is not null and k.aktif and k.eposta <> '' and lower(k.eposta) = lower(coalesce(auth.jwt()->>'email',''))
    and (k.bitis is null or k.bitis >= (now() at time zone 'Europe/Istanbul')::date)
    and (k.limit_sayi is null or k.kullanim < k.limit_sayi)
  order by k.bitis nulls last
$$;
revoke execute on function public.kuponlarim() from public, anon;
grant execute on function public.kuponlarim() to authenticated;
