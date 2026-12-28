-- Özel gün modu: açıkken ürün fotoğrafı onayı ve teslim fotoğrafı istenmez.
insert into public.ayarlar (anahtar, deger) values ('ozel_gun', 'kapali') on conflict (anahtar) do nothing;

create or replace function public.onay_kontrol() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.durum = 'kuryede' and old.durum not in ('kuryede','teslim_edilemedi')
     and coalesce((select deger from public.ayarlar where anahtar = 'foto_onay'), 'acik') <> 'kapali'
     and coalesce((select deger from public.ayarlar where anahtar = 'ozel_gun'), 'kapali') <> 'acik' then
    perform public.onay_suresi_dolanlar();
    if not exists (select 1 from public.onaylar where siparis_id = new.id and durum = 'onaylandi') then
      raise exception 'Fotoğraf onayı tamamlanmadan arabaya verilemez.';
    end if;
  end if;
  return new;
end $$;

create or replace function public.kurye_teslim(p_token uuid, p_foto text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_durum text; v_fotosuz boolean;
begin
  select s.id, s.durum into v_id, v_durum from public.kurye_gorevleri g join public.siparisler s on s.id = g.siparis_id where g.token = p_token for update of s;
  if v_id is null or v_durum in ('teslim_edildi','iptal') then raise exception 'Bu görev kapalı.'; end if;
  if v_durum not in ('kuryede','teslim_edilemedi') then raise exception 'Önce "Yola çıktım" düğmesine basın.'; end if;
  v_fotosuz := coalesce(p_foto,'') = '' and coalesce((select deger from public.ayarlar where anahtar = 'ozel_gun'), 'kapali') = 'acik';
  if not v_fotosuz and (not exists (select 1 from storage.objects where bucket_id = 'teslim-fotograflari' and name = p_foto)
     or exists (select 1 from public.kurye_gorevleri where teslim_foto = p_foto)) then
    raise exception 'Fotoğraf yüklenemedi. Tekrar çekin.';
  end if;
  update public.kurye_gorevleri set teslim_foto = coalesce(p_foto,''), teslim_zamani = now() where siparis_id = v_id;
  update public.siparisler set durum = 'teslim_edildi', sorun = '' where id = v_id;
end $$;
