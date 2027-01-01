-- 90 dakikada teslimat kaldırıldı. Sütunlar ve eski siparişler korunur; seçenek kapatılır, metinler temizlenir.
create schema if not exists yedek_20270101_doksan;
create table if not exists yedek_20270101_doksan.sayfalar as select * from public.sayfalar;
create table if not exists yedek_20270101_doksan.dilimler as select * from public.dilimler;

update public.dilimler set aktif = false where grup = 'doksan';

-- Yasal sayfalardaki madde satırı
update public.sayfalar set icerik = regexp_replace(icerik, '\n\* Uygun[^\n]*90 dakika teslimat,\r?', '', 'g')
  where icerik ~ '90 dakika teslimat,';

-- Numaralı başlıklar (sss ve teslimat): bölümü çıkar, sonraki numaraları bir azalt
do $$
declare r record; v text; n int;
begin
  for r in select slug, icerik from public.sayfalar where icerik ~* '\n4\. 90 ' loop
    v := regexp_replace(r.icerik, '\n4\. 90 [^\n]*\n.*?(\n5\. )', E'\\1', 'i');
    for n in 5..40 loop
      v := regexp_replace(v, E'\n' || n || E'\\. ', E'\n' || (n - 1) || '. ', 'g');
    end loop;
    update public.sayfalar set icerik = v where slug = r.slug;
  end loop;
end $$;
