-- Blog yazıları ile İçerik ve Rehberler ayrı listeler. Mevcut kayıtlar rehber olarak kalır.
alter table public.yazilar add column if not exists tur text not null default 'rehber' check (tur in ('rehber','blog'));
