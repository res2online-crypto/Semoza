// Telefonun takvimine eklenecek dosya (.ics) ve paylaşım yardımcıları.
const kacis = (x: string) => x.replace(/[\\;,]/g, "\\$&").replace(/\r?\n/g, "\\n");

export function takvimDosyasi({ ad, tarih, aciklama = "", yillik = false }: { ad: string; tarih: string; aciklama?: string; yillik?: boolean }) {
  const gun = tarih.replace(/-/g, "");
  const ertesi = new Date(Date.parse(`${tarih}T12:00:00Z`) + 86400000).toISOString().slice(0, 10).replace(/-/g, "");
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Dizayn Cicek//TR", "BEGIN:VEVENT",
    `UID:${gun}-${encodeURIComponent(ad)}@dizayncicek.com`, `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, "")}`,
    `DTSTART;VALUE=DATE:${gun}`, `DTEND;VALUE=DATE:${ertesi}`, ...(yillik ? ["RRULE:FREQ=YEARLY"] : []),
    `SUMMARY:${kacis(ad)}`, `DESCRIPTION:${kacis(aciklama)}`,
    "BEGIN:VALARM", "TRIGGER:-P1D", "ACTION:DISPLAY", `DESCRIPTION:${kacis(ad)}`, "END:VALARM",
    "END:VEVENT", "END:VCALENDAR"].join("\r\n");
}

export function takvimeEkle(olay: Parameters<typeof takvimDosyasi>[0]) {
  const url = URL.createObjectURL(new Blob([takvimDosyasi(olay)], { type: "text/calendar;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url; a.download = "dizayn-cicek.ics";
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export async function paylas(metin: string) {
  try {
    if (navigator.share) await navigator.share({ text: metin });
    else window.open(`https://wa.me/?text=${encodeURIComponent(metin)}`, "_blank");
  } catch { /* müşteri vazgeçti */ }
}
