-- Çok satanlar (son 90 günde teslim edilenlerden) ve sepette önerilen "Ek ürün" kategorisi.
create function public.cok_satanlar() returns setof text language sql stable security definer set search_path = '' as $$
  select k.urun_kodu from public.siparis_kalemleri k join public.siparisler s on s.id = k.siparis_id
  where s.durum = 'teslim_edildi' and s.olusturma > now() - interval '90 days'
  group by k.urun_kodu order by sum(k.adet) desc, k.urun_kodu limit 12
$$;
revoke execute on function public.cok_satanlar() from public;
grant execute on function public.cok_satanlar() to anon, authenticated;
insert into public.kategoriler (etiket, ad, baslik, sira, ust, menude) values ('ek','Ek ürün (sepette önerilir)','Ek ürünler',90,false,false)
on conflict (etiket) do nothing;
