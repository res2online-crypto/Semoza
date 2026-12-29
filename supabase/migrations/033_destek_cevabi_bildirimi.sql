-- Destek talebine cevap yazılınca üye müşteriye bildirim.
create schema if not exists yedek_20261229_destek;
create table yedek_20261229_destek.destek_talepleri as select * from public.destek_talepleri;
create table yedek_20261229_destek.bildirim_sablonlari as select * from public.bildirim_sablonlari;

insert into public.bildirim_sablonlari (anahtar, ad) values ('Destek talebiniz yanıtlandı', 'Destek talebine cevap') on conflict (anahtar) do nothing;

create function public.bildirim_destek() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.kullanici_id is not null and coalesce(new.cevap, '') <> '' and new.cevap is distinct from old.cevap then
    begin perform public.bildirim_ekle(new.kullanici_id, 'magaza', 'Destek talebiniz yanıtlandı', left(new.cevap, 140), '/#hesap');
    exception when others then null; end;
  end if;
  return new;
end $$;
revoke execute on function public.bildirim_destek() from public, anon, authenticated;
create trigger bildirim_destek after update of cevap on public.destek_talepleri for each row execute function public.bildirim_destek();
