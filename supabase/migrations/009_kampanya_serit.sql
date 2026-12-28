-- Kategori sayfasındaki kampanya şeridi (boşsa görünmez)
insert into public.ayarlar (anahtar, deger) values ('kampanya_yazi',''), ('kampanya_kodu','') on conflict (anahtar) do nothing;
