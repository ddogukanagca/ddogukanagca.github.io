// Morpik AI'ın arama kısmı: morpik-ai deposundaki kelime ayırma ve BM25'in JavaScript'e çevrilmişi.
// Gerçek uygulamada buna anlam araması ve yerel model de eklenir; burada yalnız kelime araması var.
// Belgeler depodaki eval/ornek klasöründen, sözcüğü sözcüğüne.
export const BELGELER = [
  { ad: "isletim_sistemleri.md", parca: [
    "Süreç\nSüreç (process), çalışmakta olan programdır. Her sürecin kendine ait bellek alanı vardır. İşletim sistemi süreç bilgilerini süreç denetim bloğunda (PCB) tutar.",
    "Ölümcül kilitlenme (deadlock)\nİki ya da daha çok süreç, birbirinin elindeki kaynağı beklerse hiçbiri ilerleyemez; buna deadlock denir. Oluşması için dört koşul birlikte gerekir: karşılıklı dışlama, tut ve bekle, kesintiye uğratamama, döngüsel bekleme.",
    "Zamanlama\nRound Robin algoritmasında her süreç sırayla sabit bir zaman dilimi (quantum) kadar çalışır. FCFS algoritmasında süreçler geliş sırasıyla çalışır; uzun bir iş arkadakileri bekletir (konvoy etkisi).",
    "Sanal bellek\nSanal bellek, diskteki alanı kullanarak programlara fiziksel bellekten daha büyük bir adres alanı sunar. Gereken sayfa bellekte yoksa sayfa hatası (page fault) oluşur ve sayfa diskten getirilir."] },
  { ad: "linux_komutlari.md", parca: [
    "Dosya izinleri\nchmod komutu dosya ve klasör izinlerini değiştirir. Örnek: chmod 640 rapor.txt Sahibine okuma ve yazma, gruba yalnız okuma izni verir; diğerlerine izin vermez. chown komutu dosyanın sahibini değiştirir.",
    "Süreç yönetimi\nps komutu çalışan süreçleri listeler. kill komutu bir sürece sinyal gönderir; kill -9 süreci zorla bitirir.",
    "Zamanlanmış görevler\ncrontab -e ile belirli saatlerde kendiliğinden çalışacak görevler tanımlanır.",
    "Paket yönetimi\nDebian tabanlı sistemlerde apt install komutu yazılım kurar, apt update paket listesini yeniler."] },
  { ad: "fizik_enerji.md", parca: [
    "Kinetik enerji\nHareket eden bir cismin sahip olduğu enerjiye kinetik enerji denir: KE = 1/2 m v^2. Hız iki katına çıkarsa kinetik enerji dört katına çıkar.",
    "Potansiyel enerji\nYükseğe kaldırılan bir cisim yerçekimi potansiyel enerjisi kazanır: PE = m g h.",
    "Enerjinin korunumu\nSürtünmesiz ortamda kinetik ve potansiyel enerjinin toplamı değişmez.",
    "Termodinamiğin birinci yasası\nBir sisteme verilen ısı, sistemin iç enerji artışı ile yaptığı işin toplamına eşittir."] },
  { ad: "proje_toplantisi.txt", parca: [
    "Proje toplantısı notu\nTeslim tarihi 20 Ocak Cuma günü olarak belirlendi. Arayüzü Deniz, veritabanını Umut üstlenecek. Sunum on dakikayı geçmeyecek. Bir sonraki toplantı salı günü saat 14.00'te kütüphanede yapılacak."] },
  { ad: "yemek_tarifi.txt", parca: [
    "Mercimek çorbası tarifi\nBir su bardağı kırmızı mercimek yıkanır. Bir soğan ve bir havuç doğranıp yağda kavrulur. Mercimek ve altı su bardağı sıcak su eklenir, yumuşayana kadar yaklaşık yirmi beş dakika pişirilir. Blenderdan geçirilir, tuz ve pul biber ile servis edilir."] },
];

const DURAK = new Set("ve bir bu şu o de da ki mi mı mu mü için ile ama gibi çok daha en ne nedir nasıl neden hangi veya ya the a an of and is to in or for".split(" ").map((k) => k.replaceAll("ı", "i")));
export function kelimeler(metin) {
  const m = metin.normalize("NFC").replace(/([a-zçğıöşü0-9])(?=[A-ZÇĞİÖŞÜ])/g, "$1 ").replaceAll("İ", "i").replaceAll("I", "ı").toLowerCase()
    .replace(/(?<=[\p{L}\p{N}])['’][a-zçğıöşü]{1,6}(?![\p{L}\p{N}'’])/gu, "");
  return (m.match(/[\p{L}\p{N}]+/gu) || []).map((k) => k.replaceAll("ı", "i")).filter((k) => !DURAK.has(k) && k.length > 1).map((k) => k.slice(0, 5));
}
const BOS = new Set(kelimeler("nedir nerede nerde nasıl neden niçin kimdir hangi hangileri kaç anlat anlatır açıkla açıklar özetle listele yazdır misin musun söyle bana benim dosya dosyası dosyam klasör klasörü içinde geçen geçiyor bul göster var yok ne mi mu arasındaki farkı fark hakkında ile ilgili olan işe yarar yapılır oluşur oluşturulur olur demek"));

const PARCALAR = BELGELER.flatMap((b, belge) => b.parca.map((metin, no) => ({ belge, no, metin, k: kelimeler(metin) })));
const ORT = PARCALAR.reduce((t, p) => t + p.k.length, 0) / PARCALAR.length;

// Soruya en uygun parçaları verir: [{ belge, no, metin, skor }]. İlgili bir şey yoksa boş liste.
export function ara(soru) {
  const konu = new Set(kelimeler(soru).filter((k) => !BOS.has(k)));
  if (!konu.size) return [];
  const N = PARCALAR.length, k1 = 1.5, b = 0.75, cik = [];
  for (const p of PARCALAR) {
    let skor = 0, tutan = 0;
    for (const t of konu) {
      const tf = p.k.filter((x) => x === t).length;
      if (!tf) continue;
      tutan++;
      const n = PARCALAR.filter((q) => q.k.includes(t)).length;
      skor += (Math.log(1 + (N - n + 0.5) / (n + 0.5)) * tf * (k1 + 1)) / (tf + k1 * (1 - b + (b * p.k.length) / ORT));
    }
    if (tutan * 2 > konu.size) cik.push({ ...p, skor });
  }
  return cik.sort((x, y) => y.skor - x.skor);
}
// Parçanın içinden, soruyla en çok örtüşen cümle.
export function alinti(metin, soru) {
  const konu = new Set(kelimeler(soru).filter((k) => !BOS.has(k)));
  const c = metin.slice(metin.indexOf("\n") + 1).match(/.+?\.(?=\s|$)|.+$/g).map((s) => s.trim());
  const say = (s) => new Set(kelimeler(s).filter((k) => konu.has(k))).size;
  return c.reduce((e, s) => (say(s) > say(e) ? s : e), c[0]);
}

// Kod tamiri canlandırması: depodaki eval/tamir_ornekleri/02_ikili_arama örneği (açıklama satırı çıkarıldı).
export const BOZUK_KOD = {
  dosya: "arama.py", satir: 3, eski: "while sol < sag:", yeni: "while sol <= sag:",
  kod: ["def ikili_ara(liste, aranan):", "    sol, sag = 0, len(liste) - 1", "    while sol < sag:", "        orta = (sol + sag) // 2",
    "        if liste[orta] == aranan:", "            return orta", "        if liste[orta] < aranan:", "            sol = orta + 1", "        else:", "            sag = orta - 1", "    return -1"],
};
