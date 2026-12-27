const yollar = {
  ev: "M3 11 12 3l9 8v10h-6v-6H9v6H3z",
  liste: "M3 6h16M3 11h7M3 16h7M19.5 14.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0zM18.5 17l3 3",
  sepet: "M4 8h16v12H4zM8 8V6a4 4 0 0 1 8 0v5",
  kalp: "M12 20S3 14.5 3 8.8A4.8 4.8 0 0 1 12 6.5a4.8 4.8 0 0 1 9 2.3C21 14.500 12 20 12 20z",
  kisi: "M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0zM4 21c1-5 4-7 8-7s7 2 8 7",
  ara: "M17 10.500a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0zM15.500 15.500 21 21",
};
export default function Ikon({ ad }: { ad: keyof typeof yollar }) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={yollar[ad]} />
    </svg>
  );
}
