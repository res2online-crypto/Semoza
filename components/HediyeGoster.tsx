"use client";
import { useEffect, useState } from "react";
import { sb } from "../lib/supabase";
import Logo from "./Logo";
import { hediyeAdresi } from "./HediyeEkle";

type H = { foto: string; ses: string; video: string; gonderen: string; mesaj: string };

// Karttaki QR kodun açtığı sayfa.
export default function HediyeGoster({ token }: { token: string }) {
  const [h, setH] = useState<H | null>(null);
  const [bilgi, setBilgi] = useState("Hediyeniz açılıyor…");
  useEffect(() => {
    sb().rpc("hediye_ac", { p_token: token }).then(({ data }) => (data ? setH(data as H) : setBilgi("Bu hediye artık görüntülenemiyor.")));
  }, [token]);
  return (
    <main className="kap onay-sayfa hediye-sayfa">
      <div className="onay-marka"><Logo magaza /></div>
      {!h ? <p>{bilgi}</p> : (<>
        <h1>Size bir sürpriz var 🌸</h1>
        {h.foto && <img src={hediyeAdresi(h.foto)} alt="Size gönderilen fotoğraf" />}
        {h.video && <video controls playsInline src={hediyeAdresi(h.video)} />}
        {h.ses && <audio controls src={hediyeAdresi(h.ses)} />}
        {h.mesaj && <p className="satirli">{h.mesaj}</p>}
        {h.gonderen && <p><b>— {h.gonderen}</b></p>}
      </>)}
    </main>
  );
}
