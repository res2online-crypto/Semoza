-- Kurye hesaplarını yönetici açar: e-posta yerine kullanıcı adı.
alter table public.kuryeler add column kullanici_adi text unique;
drop function public.kurye_ekle(text, text, text);
