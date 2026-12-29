-- İçerik ve Rehberler yazıları. Hazır yazılar kodda durur; buradaki kayıt aynı adresli yazının yerine geçer.
create table if not exists public.yazilar (
  slug text primary key check (slug ~ '^[a-z0-9-]{1,80}$'),
  baslik text not null check (char_length(baslik) between 1 and 120),
  ozet text not null default '' check (char_length(ozet) <= 300),
  icerik text not null default '' check (char_length(icerik) <= 30000),
  gorsel text not null default '', kategori text not null default '',
  sira int not null default 100, aktif boolean not null default true,
  olusturma timestamptz not null default now()
);
alter table public.yazilar enable row level security;
-- Gizlenen yazının adresi de okunur ki hazır yazı yeniden görünmesin; yazı metni halka açık içeriktir.
create policy yazilar_herkes on public.yazilar for select using (true);
create policy yazilar_yonetici on public.yazilar for all to authenticated using ((select public.yonetici_mi())) with check ((select public.yonetici_mi()));
