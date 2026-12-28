"use client";
import { useEffect, useState } from "react";
import { sb } from "../lib/supabase";

// Yorum fotoğrafı gizli alanda durur; yalnızca onaylı yorumunki herkese açılır.
export default function YorumFotografi({ yol }: { yol: string }) {
  const [url, setUrl] = useState("");
  useEffect(() => { sb().storage.from("yorum-fotograflari").createSignedUrl(yol, 3600).then(({ data }) => setUrl(data?.signedUrl ?? "")); }, [yol]);
  return url ? <img className="yorum-foto" src={url} alt="Müşterinin fotoğrafı" loading="lazy" /> : null;
}
