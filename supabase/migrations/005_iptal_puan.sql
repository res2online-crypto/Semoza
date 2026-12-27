-- İptal edilen siparişin kazandırdığı puanlar ve kupon kullanımı geri alınır.
create function public.siparis_iptal_puan() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.durum = 'iptal' and old.durum <> 'iptal' and new.toplam > 0 then
    insert into public.puan_hareketleri (kullanici_id, puan, aciklama, siparis_id)
    select kullanici_id, -sum(puan), 'İptal edilen sipariş puanı', new.id from public.puan_hareketleri
    where siparis_id = new.id and aciklama in ('Alışveriş puanı','Davet ödülü','Davetle üyelik ödülü') group by kullanici_id;
    update public.kuponlar set kullanim = greatest(kullanim - 1, 0) where kod = new.kupon_kodu;
  end if;
  return new;
end $$;
revoke execute on function public.siparis_iptal_puan() from public, anon, authenticated;
create trigger siparis_iptal after update of durum on public.siparisler for each row execute function public.siparis_iptal_puan();
