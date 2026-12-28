-- Kare kod okutma: kod yalnızca sipariş numarasını taşır; işlem için kurye girişi gerekir.
create function public.kurye_bul(p_no text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare r record;
begin
  if not public.kurye_mi() then raise exception 'Kurye yetkiniz yok.'; end if;
  select g.token, g.kurye_id, s.no, s.durum, s.alici_adi, s.mahalle, s.ilce into r
    from public.siparisler s join public.kurye_gorevleri g on g.siparis_id = s.id where s.no = upper(trim(p_no));
  if r.token is null then raise exception 'Bu kodla sipariş bulunamadı.'; end if;
  if r.kurye_id is not null and r.kurye_id <> auth.uid() then raise exception 'Bu sipariş başka bir kuryede.'; end if;
  if r.durum in ('teslim_edildi','iptal') then
    raise exception '%', r.no || case when r.durum = 'iptal' then ' iptal edilmiş.' else ' zaten teslim edilmiş.' end;
  end if;
  return jsonb_build_object('token', r.token, 'no', r.no, 'durum', r.durum, 'alici', r.alici_adi, 'mahalle', r.mahalle, 'ilce', r.ilce);
end $$;

-- Yalnızca özel gün modunda: okutulan sipariş tek dokunuşla teslim edilir.
create function public.kurye_hizli_teslim(p_no text) returns void language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if coalesce((select deger from public.ayarlar where anahtar = 'ozel_gun'), 'kapali') <> 'acik' then
    raise exception 'Özel gün modu kapalı. Teslim için fotoğraf çekin.';
  end if;
  perform public.kurye_bul(p_no);
  select id into v_id from public.siparisler where no = upper(trim(p_no)) for update;
  update public.kurye_gorevleri set kurye_id = auth.uid(), teslim_zamani = now() where siparis_id = v_id;
  update public.siparisler set durum = 'teslim_edildi', sorun = '' where id = v_id and durum not in ('teslim_edildi','iptal');
end $$;
revoke execute on function public.kurye_bul(text), public.kurye_hizli_teslim(text) from public, anon;
grant execute on function public.kurye_bul(text), public.kurye_hizli_teslim(text) to authenticated;
