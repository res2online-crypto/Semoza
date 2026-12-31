"use client";
import { useEffect, useState } from "react";
import { sb } from "../lib/supabase";
import { magazaKoku } from "../lib/adres";

type Davet = { token: string; gonderildi: string | null };

// Panel: teslim edilen siparişin puanı; puan yoksa soruyu WhatsApp'tan elle gönderme.
export default function PuanSor({ id, telefon }: { id: string; telefon: string }) {
  const [davet, setDavet] = useState<Davet | null>(null);
  const [puan, setPuan] = useState<{ puan: number; yorum: string } | null>(null);
  useEffect(() => {
    sb().from("puan_davetleri").select("token,gonderildi").eq("siparis_id", id).maybeSingle().then(({ data }) => setDavet(data));
    sb().from("teslimat_puanlari").select("puan,yorum").eq("siparis_id", id).maybeSingle().then(({ data }) => setPuan(data));
  }, [id]);
  if (puan) return <p>⭐ Teslimat puanı: <b>{puan.puan} / 5</b>{puan.yorum && ` — ${puan.yorum}`}</p>;
  if (!davet) return null;
  const mesaj = `Gönderdiğimiz çiçekten ve teslimat deneyiminden memnun kaldınız mı? Bizi puanlayın: ${magazaKoku()}/#puan-${davet.token}`;
  return (
    <p>
      {davet.gonderildi ? "Memnuniyet bildirimi gönderildi, henüz puan yok. " : ""}
      <a className="ince" href={`https://wa.me/${telefon.replace(/\D/g, "").replace(/^0/, "90")}?text=${encodeURIComponent(mesaj)}`} target="_blank" rel="noreferrer">Puan sorusunu WhatsApp'tan gönder</a>
    </p>
  );
}
