-- Blog yazılarına konu başlığı. Mevcut yazılar değişmez, yeni sütun boş gelir.
alter table public.yazilar add column if not exists konu text not null default '' check (char_length(konu) <= 60);
