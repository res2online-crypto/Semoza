const yollar = {
  ev: "M3 11 12 3l9 8v10h-6v-6H9v6H3z",
  liste: "M3 6h16M3 11h7M3 16h7M19.5 14.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0zM18.5 17l3 3",
  sepet: "M4 8h16v12H4zM8 8V6a4 4 0 0 1 8 0v5",
  kalp: "M12 20S3 14.5 3 8.8A4.8 4.8 0 0 1 12 6.5a4.8 4.8 0 0 1 9 2.3C21 14.500 12 20 12 20z",
  kisi: "M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0zM4 21c1-5 4-7 8-7s7 2 8 7",
  geri: "M15 5l-7 7 7 7",
  ileri: "M9 5l7 7-7 7",
  paylas: "M12 15V3M8 7l4-4 4 4M7 11H5v10h14V11h-2",
  kamyon: "M2 6h12v10H2zM14 9h4l3 4v3h-7M7.5 17.5a2 2 0 1 1-4 0 2 2 0 0 1 4 0zM19.5 17.5a2 2 0 1 1-4 0 2 2 0 0 1 4 0z",
  kamera: "M3 8h4l2-3h6l2 3h4v11H3zM15.500 13a3.500 3.500 0 1 1-7 0 3.500 3.500 0 0 1 7 0z",
  takvim: "M4 5h16v15H4zM4 10h16M8 3v4M16 3v4",
  puan: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM15 9h-4.500a1.500 1.500 0 0 0 0 3h3a1.500 1.500 0 0 1 0 3H9M12 7v10",
  yildiz: "M12 3l2.800 5.700 6.200.900-4.500 4.400 1.100 6.200-5.600-2.900-5.600 2.900 1.100-6.200L3 9.600l6.200-.900z",
  adres: "M12 21s7-6.200 7-11.500a7 7 0 0 0-14 0C5 14.800 12 21 12 21zM14.500 9.500a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0z",
  yardim: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.700.300-1 .900-1 1.700M12 17v.100",
  cikis: "M14 4H5v16h9M10 12h11M17 8l4 4-4 4",
  panel: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  ara: "M17 10.500a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0zM15.500 15.500 21 21",
};
export default function Ikon({ ad }: { ad: keyof typeof yollar }) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={yollar[ad]} />
    </svg>
  );
}
