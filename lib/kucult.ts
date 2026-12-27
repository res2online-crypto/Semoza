// Ürün fotoğrafını yüklemeden önce telefonda küçültür: uzun kenar en fazla 1600 piksel, JPEG.
export async function fotografKucult(dosya: File, enBuyuk = 1600, kalite = 0.82): Promise<File> {
  const adres = URL.createObjectURL(dosya);
  try {
    const img = new Image();
    img.src = adres;
    await img.decode(); // telefonun döndürme bilgisi burada uygulanır
    const oran = Math.min(1, enBuyuk / Math.max(img.naturalWidth, img.naturalHeight));
    const tuval = document.createElement("canvas");
    tuval.width = Math.round(img.naturalWidth * oran);
    tuval.height = Math.round(img.naturalHeight * oran);
    const c = tuval.getContext("2d")!;
    c.fillStyle = "#fff"; // saydam alanlar siyah olmasın
    c.fillRect(0, 0, tuval.width, tuval.height);
    c.drawImage(img, 0, 0, tuval.width, tuval.height);
    const veri = await new Promise<Blob | null>((ok) => tuval.toBlob(ok, "image/jpeg", kalite));
    // Zaten küçük olan dosya büyütülmez.
    if (!veri || (oran === 1 && veri.size >= dosya.size)) return dosya;
    return new File([veri], dosya.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch {
    return dosya; // okunamazsa olduğu gibi gönderilir
  } finally {
    URL.revokeObjectURL(adres);
  }
}
