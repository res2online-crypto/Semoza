-- Ürüne / kategoriye özel kampanya, müşteri seviyeleri ve reklam takibi ayarları. Mevcut veriler değişmez.
alter table public.kuponlar add column if not exists hedef_urun text not null default '';
alter table public.kuponlar add column if not exists hedef_kategori text not null default '';

insert into public.ayarlar (anahtar, deger) values
  ('seviye_acik','0'), ('gumus_siparis','3'), ('gumus_yuzde','3'), ('altin_siparis','10'), ('altin_yuzde','5'),
  ('ga4_id',''), ('meta_pixel_id',''), ('tiktok_pixel_id','')
on conflict (anahtar) do nothing;

create or replace function public.ayar_sayi(p text) returns int language sql stable security definer set search_path = '' as $$
  select coalesce((select case when deger ~ '^\d{1,6}$' then deger::int end from public.ayarlar where anahtar = p), 0)
$$;

-- Teslim edilen sipariş sayısına göre üyenin seviyesi
create or replace function public.musteri_seviyesi() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); n int; a int := public.ayar_sayi('altin_siparis'); g int := public.ayar_sayi('gumus_siparis');
begin
  if v_uid is null or public.ayar_sayi('seviye_acik') <> 1 then return null; end if;
  select count(*) into n from public.siparisler where kullanici_id = v_uid and durum = 'teslim_edildi';
  if a > 0 and n >= a then return jsonb_build_object('ad','Altın üye','yuzde',least(public.ayar_sayi('altin_yuzde'),90),'siparis',n,'kalan',0,'sonraki',''); end if;
  if g > 0 and n >= g then return jsonb_build_object('ad','Gümüş üye','yuzde',least(public.ayar_sayi('gumus_yuzde'),90),'siparis',n,'kalan',greatest(a-n,0),'sonraki','Altın üye'); end if;
  return jsonb_build_object('ad','Bronz üye','yuzde',0,'siparis',n,'kalan',greatest(g-n,0),'sonraki','Gümüş üye');
end $$;

drop function if exists public.indirim_hesapla(int,text,int,text);
create or replace function public.indirim_hesapla(p_ara int, p_kupon text, p_puan int, p_telefon text, p_kalemler jsonb default '[]') returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  c public.kuponlar; v_uid uuid := auth.uid(); v_bugun date := (now() at time zone 'Europe/Istanbul')::date;
  v_kod text := upper(trim(coalesce(p_kupon,''))); v_tel text := regexp_replace(coalesce(p_telefon,''), '[^0-9+]', '', 'g');
  v_eposta text := lower(coalesce(auth.jwt()->>'email','')); v_ilk boolean; v_taban int; v_sev jsonb;
  v_ind int := 0; v_secilen text := ''; v_tutar int; v_uyari text := ''; v_puan int := 0; v_bakiye int := 0; v_bulundu boolean := false;
begin
  v_ilk := not exists (select 1 from public.siparisler where durum <> 'iptal' and ((v_uid is not null and kullanici_id = v_uid) or (v_tel <> '' and gonderen_telefon = v_tel)));
  for c in select * from public.kuponlar where aktif and (otomatik or kod = v_kod) loop
    if (c.baslangic is not null and v_bugun < c.baslangic) or (c.bitis is not null and v_bugun > c.bitis)
       or p_ara < c.min_tutar or (c.ilk_siparis and not v_ilk) or (c.eposta <> '' and lower(c.eposta) <> v_eposta)
       or (c.limit_sayi is not null and c.kullanim >= c.limit_sayi) then continue; end if;
    v_taban := p_ara;
    if c.hedef_urun <> '' or c.hedef_kategori <> '' then
      -- Yalnızca hedeflenen ürünlerin tutarı üzerinden
      select coalesce(sum(coalesce(u.indirimli, u.fiyat) * least(greatest(coalesce((k->>'adet')::int,0),0),10)),0) into v_taban
      from jsonb_array_elements(case when jsonb_typeof(p_kalemler) = 'array' then p_kalemler else '[]'::jsonb end) k
      join public.urunler u on u.kod = k->>'urun'
      where (c.hedef_urun = '' or u.kod = c.hedef_urun) and (c.hedef_kategori = '' or c.hedef_kategori = any(u.etiketler));
      v_taban := least(v_taban, p_ara);
      if v_taban = 0 then continue; end if;
    end if;
    if c.kod = v_kod then v_bulundu := true; end if;
    v_tutar := least(case c.tip when 'yuzde' then v_taban * c.deger / 100 else c.deger end, v_taban, p_ara - 1);
    if v_tutar > v_ind then v_ind := v_tutar; v_secilen := c.kod; end if;
  end loop;
  v_sev := public.musteri_seviyesi();
  if coalesce((v_sev->>'yuzde')::int,0) > 0 then
    v_tutar := least(p_ara * (v_sev->>'yuzde')::int / 100, p_ara - 1);
    if v_tutar > v_ind then v_ind := v_tutar; v_secilen := v_sev->>'ad'; end if;
  end if;
  if v_kod <> '' and not v_bulundu then v_uyari := 'Bu kupon geçerli değil veya koşulları sağlanmıyor.'; end if;
  if v_uid is not null then
    select coalesce(sum(puan),0) into v_bakiye from public.puan_hareketleri where kullanici_id = v_uid;
    v_puan := greatest(0, least(coalesce(p_puan,0), v_bakiye, p_ara - v_ind - 1));
  end if;
  return jsonb_build_object('indirim', v_ind, 'kupon', v_secilen, 'puan', v_puan, 'bakiye', v_bakiye, 'uyari', v_uyari);
end $$;

do $$
declare f text := pg_get_functiondef('public.siparis_olustur(jsonb)'::regprocedure);
  eski text := $a$coalesce((s->>'puan')::int,0), v_tel);$a$;
  yeni text := $a$coalesce((s->>'puan')::int,0), v_tel, s->'kalemler');$a$;
begin
  if position(yeni in f) = 0 then
    if position(eski in f) = 0 then raise exception 'siparis_olustur beklenen satırı içermiyor'; end if;
    execute replace(f, eski, yeni);
  end if;
end $$;

revoke execute on function public.ayar_sayi(text), public.musteri_seviyesi(), public.indirim_hesapla(int,text,int,text,jsonb) from public;
grant execute on function public.musteri_seviyesi(), public.indirim_hesapla(int,text,int,text,jsonb) to anon, authenticated;
