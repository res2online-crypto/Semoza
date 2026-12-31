-- Teslimattan bir süre sonra müşteriye memnuniyet sorusu. Puan, bağlantıdaki tek kullanımlık koda bağlanır.
create table public.puan_davetleri (
  siparis_id uuid primary key references public.siparisler(id) on delete cascade,
  token uuid not null unique default gen_random_uuid(),
  teslim timestamptz not null default now(),
  gonderildi timestamptz
);
alter table public.puan_davetleri enable row level security;
revoke all on public.puan_davetleri from anon, authenticated;
grant select on public.puan_davetleri to authenticated;
create policy puan_davet_oku on public.puan_davetleri for select to authenticated using ((select public.yetkili('siparis')));

insert into public.ayarlar (anahtar, deger) values ('puan_sor_saat', '3') on conflict (anahtar) do nothing;
insert into public.bildirim_sablonlari (anahtar, ad) values ('Memnun kaldınız mı? 🌸', 'Teslimat sonrası puan sorusu') on conflict (anahtar) do nothing;

create function public.puan_davet_ac() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  begin
    insert into public.puan_davetleri (siparis_id) values (new.id) on conflict (siparis_id) do nothing;
  exception when others then null;
  end;
  return new;
end $$;
create trigger puan_davet_ac after update of durum on public.siparisler
  for each row when (new.durum = 'teslim_edildi' and old.durum is distinct from new.durum) execute function public.puan_davet_ac();

-- Süresi dolanlara bildirim gönderir. Gece gönderilmez (09:00–21:00). İki günden eski teslimatlar atlanır.
create function public.puan_davet_gonder(p_an timestamptz default now()) returns int
language plpgsql security definer set search_path = '' as $$
declare r record; v_saat int; n int := 0;
begin
  select case when deger ~ '^\d{1,2}$' then deger::int else 0 end into v_saat from public.ayarlar where anahtar = 'puan_sor_saat';
  if coalesce(v_saat, 0) = 0 or (p_an at time zone 'Europe/Istanbul')::time not between time '09:00' and time '21:00' then return 0; end if;
  for r in select d.siparis_id, d.token, s.kullanici_id from public.puan_davetleri d join public.siparisler s on s.id = d.siparis_id
    where d.gonderildi is null and s.durum = 'teslim_edildi' and s.kullanici_id is not null
      and d.teslim <= p_an - make_interval(hours => v_saat) and d.teslim > p_an - interval '2 days'
      and not exists (select 1 from public.teslimat_puanlari t where t.siparis_id = d.siparis_id)
  loop
    if public.bildirim_ekle(r.kullanici_id, 'magaza', 'Memnun kaldınız mı? 🌸',
        'Gönderdiğimiz çiçekten ve teslimat deneyiminden memnun kaldınız mı? Dokunup puanlayın.', '/#puan-' || r.token, 'puan:' || r.siparis_id) then
      update public.puan_davetleri set gonderildi = p_an where siparis_id = r.siparis_id;
      n := n + 1;
    end if;
  end loop;
  return n;
end $$;

create function public.puan_bilgi(p_token uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('no', s.no,
    'urunler', (select string_agg(k.ad, ', ') from public.siparis_kalemleri k where k.siparis_id = s.id),
    'puanlandi', exists (select 1 from public.teslimat_puanlari t where t.siparis_id = s.id))
  from public.puan_davetleri d join public.siparisler s on s.id = d.siparis_id
  where d.token = p_token and s.durum = 'teslim_edildi' and d.teslim > now() - interval '60 days'
$$;

create function public.puan_ver(p_token uuid, p_puan int, p_yorum text) returns void language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_no text;
begin
  select s.id, s.no into v_id, v_no from public.puan_davetleri d join public.siparisler s on s.id = d.siparis_id
    where d.token = p_token and s.durum = 'teslim_edildi' and d.teslim > now() - interval '60 days';
  if v_id is null then raise exception 'Bu bağlantının süresi dolmuş.'; end if;
  if p_puan is null or p_puan not between 1 and 5 then raise exception 'Önce yıldız seçin.'; end if;
  insert into public.teslimat_puanlari (siparis_id, puan, yorum) values (v_id, p_puan, left(trim(coalesce(p_yorum,'')), 300)) on conflict (siparis_id) do nothing;
  if found and p_puan <= 3 then
    begin perform public.bildirim_panele('Düşük teslimat puanı', v_no || ' · ' || p_puan || ' yıldız');
    exception when others then null; end;
  end if;
end $$;

revoke execute on function public.puan_davet_ac(), public.puan_davet_gonder(timestamptz) from public, anon, authenticated;
revoke execute on function public.puan_bilgi(uuid), public.puan_ver(uuid,int,text) from public;
grant execute on function public.puan_bilgi(uuid), public.puan_ver(uuid,int,text) to anon, authenticated;

select cron.schedule('semoza-puan-daveti', '*/10 * * * *', 'select public.puan_davet_gonder()');
