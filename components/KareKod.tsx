"use client";
import { useEffect, useState } from "react";
import QRCode from "qrcode";

export default function KareKod({ metin }: { metin: string }) {
  const [adres, setAdres] = useState("");
  useEffect(() => { QRCode.toDataURL(metin, { margin: 1, width: 300 }).then(setAdres); }, [metin]);
  return adres ? <img className="kare-kod" src={adres} alt={metin.startsWith("http") ? "Hediye kare kodu" : `Kare kod ${metin}`} /> : null;
}
