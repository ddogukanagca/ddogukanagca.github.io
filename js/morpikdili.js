// Morpik dilinin tarayıcıdaki hali: morpik-dili deposundaki lexer, parser ve yorumlayıcının JavaScript'e çevrilmişi.
// Kurallar ve hata mesajları aynıdır. Fark: sayılar JavaScript sayısıdır (16 basamağa kadar).
// Program bir üreteçtir: { yaz } satır yazar, { sor } cevap bekler.
const ADIM_SINIRI = 100000, CAGRI_SINIRI = 100;
const ANAHTAR = new Set(["yaz", "sor", "eger", "degilse", "tekrarla", "surece", "fonksiyon", "dondur", "cagir", "ve", "veya", "degil", "dogru", "yanlis"]);
const KOMUTLAR = ["yaz", "sor", "eger", "degilse", "tekrarla", "surece", "fonksiyon", "dondur", "cagir"];
const YANLISLAR = {
  "'": 'Yazılar çift tırnakla yazılır: "selam"', "!": "Eşit değil için != , tersini almak için degil yaz.",
  "&": "Morpik'te & yerine ve yazılır.", "|": "Morpik'te | yerine veya yazılır.",
  ";": "Satır sonuna ; konmaz; her komut kendi satırında biter.", ".": "Ondalık sayılar 0.5 gibi, başta rakamla yazılır.",
  "[": "Listeler Morpik'te henüz yok.", "]": "Listeler Morpik'te henüz yok.",
};
const YABANCI = {
  print: "yaz", printf: "yaz", cout: "yaz", console: "yaz", input: "sor", scanf: "sor", cin: "sor", if: "eger", else: "degilse", elif: "degilse eger",
  while: "surece", for: "tekrarla", def: "fonksiyon", function: "fonksiyon", return: "dondur", true: "dogru", false: "yanlis",
  and: "ve", or: "veya", not: "degil", random: "rastgele", randint: "rastgele",
};
export class MorpikHatasi extends Error { constructor(satir, mesaj) { super(mesaj); this.satir = satir; } }
const hata = (satir, mesaj) => { throw new MorpikHatasi(satir, mesaj); };
const duz = (s) => s.replace(/[çğıöşüÇĞİÖŞÜ]/g, (h) => "cgiosuCGIOSU"["çğıöşüÇĞİÖŞÜ".indexOf(h)]);

/* ---------- öneri: Python'daki difflib oranı ---------- */
function eslesen(a, b) {
  let en = 0, x = 0, y = 0;
  for (let i = 0; i < a.length; i++) for (let j = 0; j < b.length; j++) {
    let n = 0;
    while (i + n < a.length && j + n < b.length && a[i + n] === b[j + n]) n++;
    if (n > en) { en = n; x = i; y = j; }
  }
  return en ? en + eslesen(a.slice(0, x), b.slice(0, y)) + eslesen(a.slice(x + en), b.slice(y + en)) : 0;
}
function oneri(ad, bilinen) {
  const k = ad.toLowerCase();
  if (Object.hasOwn(YABANCI, k)) return ` Morpik'te ${ad} yerine ${YABANCI[k]} yazılır.`;
  let iyi = null, oran = 0.6;
  for (const b of bilinen) {
    const s = duz(b).toLowerCase(), w = duz(ad).toLowerCase(), o = (2 * eslesen(s, w)) / (s.length + w.length);
    if (o > oran || (o === oran && !iyi)) { iyi = b; oran = o; }
  }
  return iyi ? ` '${iyi}' mı demek istedin?` : "";
}

/* ---------- lexer: kod -> jetonlar ---------- */
function parcala(kod) {
  const j = [], harfMi = /[\p{L}_]/u, devam = /[\p{L}\p{N}_]/u;
  let satir = 1, i = 0;
  const koy = (tur, deger) => j.push({ tur, deger, satir });
  while (i < kod.length) {
    const h = kod[i];
    if (h === "\n") { koy("SATIR", "\n"); satir++; i++; }
    else if (" \t\r".includes(h)) i++;
    else if (h === "#") while (i < kod.length && kod[i] !== "\n") i++;
    else if (/[0-9]/.test(h)) {
      const b = i;
      while (i < kod.length && /[0-9.]/.test(kod[i])) i++;
      const m = kod.slice(b, i);
      if (m.split(".").length > 2 || m.endsWith(".")) hata(satir, `'${m}' geçerli bir sayı değil.`);
      if (i < kod.length && harfMi.test(kod[i])) {
        while (i < kod.length && devam.test(kod[i])) i++;
        hata(satir, `'${kod.slice(b, i)}': değişken adları rakamla başlayamaz.`);
      }
      koy("SAYI", denetle(Number(m), satir));
    } else if (h === '"') {
      const s = kod.indexOf('"', i + 1), n = kod.indexOf("\n", i + 1);
      if (s === -1 || (n !== -1 && n < s)) hata(satir, 'Yazının sonundaki " işareti eksik.');
      koy("YAZI", kod.slice(i + 1, s));
      i = s + 1;
    } else if (harfMi.test(h)) {
      const b = i;
      while (i < kod.length && devam.test(kod[i])) i++;
      const k = kod.slice(b, i);
      if (ANAHTAR.has(duz(k))) koy("ANAHTAR", duz(k)); else koy("KELIME", k);
    } else if (["==", "!=", "<=", ">="].includes(kod.slice(i, i + 2))) { koy("ISARET", kod.slice(i, i + 2)); i += 2; }
    else if ("+-*/%()<>={},".includes(h)) { koy("ISARET", h); i++; }
    else hata(satir, `'${h}' işaretini tanımıyorum. ${YANLISLAR[h] || ""}`.trim());
  }
  koy("SON", null);
  return j;
}

/* ---------- parser: jetonlar -> ağaç ---------- */
function agacKur(jet) {
  let k = 0, derin = 0, fonkta = false;
  const bak = (n = 0) => jet[Math.min(k + n, jet.length - 1)], al = () => { const j = bak(); k++; return j; };
  const uy = (tur, d, n = 0) => bak(n).tur === tur && (d === undefined || bak(n).deger === d);
  const is = (d, n = 0) => uy("ISARET", d, n), an = (d) => uy("ANAHTAR", d);
  const bitti = () => uy("SATIR") || uy("SON"), komutBitti = () => bitti() || is("}");
  const atla = () => { while (uy("SATIR")) k++; };
  const metni = (j) => (j.tur === "YAZI" ? `"${j.deger}"` : j.tur === "SATIR" || j.tur === "SON" ? "satır sonu" : String(j.deger));

  function liste(acilis) {
    const l = [];
    for (;;) {
      if (uy("SATIR")) { k++; continue; }
      if (uy("SON")) { if (acilis) hata(acilis.satir, "Bu satırda açılan { kapanmamış; bloğun sonuna } ekle."); return l; }
      if (is("}")) { if (acilis) return l; hata(bak().satir, "Fazladan } var; bunu açan { yok."); }
      l.push(komut());
      if (komutBitti()) continue;
      const f = bak();
      if (f.deger === "," && jet[k - 1].tur === "SAYI" && uy("SAYI", undefined, 1)) hata(f.satir, "Ondalık sayılarda virgül değil nokta kullanılır: 3.5");
      hata(f.satir, `'${metni(f)}' fazladan gelmiş; bir satıra tek komut yazılır.` + (["SAYI", "YAZI", "KELIME"].includes(f.tur) || f.deger === "," ? " Birden çok şeyi yan yana yazdırmak için araya + koy." : ""));
    }
  }
  function blok(sahip, nereden) {
    const kayit = k;
    atla();
    if (!is("{")) { k = kayit; hata(sahip.satir, `${nereden} sonra { gelmeli.`); }
    const a = al();
    derin++;
    const l = liste(a);
    derin--; k++;
    return l;
  }
  const baslik = (j, ornek) => { if (komutBitti() || is("{")) hata(j.satir, `${j.deger} kelimesinden sonra bir şey eksik. Örnek: ${ornek}`); return ifade(); };
  function eger() {
    const j = al(), kosul = baslik(j, "eger x > 3 { ... }"), govde = blok(j, "eger koşulundan"), kayit = k;
    let degilse = null;
    atla();
    if (an("degilse")) { const d = al(); degilse = an("eger") ? [eger()] : blok(d, "degilse kelimesinden"); } else k = kayit;
    return { t: "eger", kosul, govde, degilse, satir: j.satir };
  }
  const KOMUT = {
    yaz() { const j = al(); if (komutBitti()) hata(j.satir, "yaz komutundan sonra ne yazılacağı eksik."); return { t: "yaz", ifade: ifade(), satir: j.satir }; },
    eger,
    tekrarla() { const j = al(), sayi = baslik(j, "tekrarla 3 { ... }"); return { t: "tekrarla", sayi, govde: blok(j, "tekrar sayısından"), satir: j.satir }; },
    surece() { const j = al(), kosul = baslik(j, "surece i <= 5 { ... }"); return { t: "surece", kosul, govde: blok(j, "surece koşulundan"), satir: j.satir }; },
    fonksiyon() {
      const j = al();
      if (derin > 0) hata(j.satir, "fonksiyon yalnız en dışta tanımlanır; bir bloğun içinde tanımlanamaz.");
      if (uy("ANAHTAR")) hata(j.satir, `'${bak().deger}' Morpik'in kendi kelimesi; fonksiyon adı olamaz.`);
      if (!uy("KELIME")) hata(j.satir, "fonksiyon kelimesinden sonra bir ad gelmeli: fonksiyon topla(a, b) { ... }");
      const ad = al().deger, par = [];
      if (!is("(")) hata(j.satir, `Fonksiyon adından sonra parantez gelmeli: fonksiyon ${ad}(a, b)`);
      k++;
      if (is(")")) k++;
      else for (;;) {
        if (!uy("KELIME")) hata(j.satir, "Fonksiyonun parantezine yalnız değişken adları yazılır: fonksiyon topla(a, b)");
        const p = al().deger;
        if (par.includes(p)) hata(j.satir, `'${p}' parantezde iki kez yazılmış.`);
        par.push(p);
        if (is(",")) k++;
        else if (is(")")) { k++; break; }
        else hata(j.satir, "Adların arasına virgül koy ya da parantezi ) ile kapat.");
      }
      fonkta = true;
      const govde = blok(j, "fonksiyon parantezinden");
      fonkta = false;
      return { t: "tanim", ad, par, govde, satir: j.satir };
    },
    dondur() {
      const j = al();
      if (!fonkta) hata(j.satir, "dondur yalnız bir fonksiyonun içinde kullanılır.");
      return { t: "dondur", ifade: komutBitti() ? null : ifade(), satir: j.satir };
    },
    cagir() { const satir = bak().satir; return { t: "cagriKomutu", cagri: cagirIfadesi(), satir }; },
  };
  function komut() {
    const j = bak();
    if (j.tur === "ANAHTAR") {
      if (is("=", 1)) hata(j.satir, `'${j.deger}' Morpik'in kendi kelimesi; değişken adı olarak kullanılamaz.`);
      if (KOMUT[j.deger]) return KOMUT[j.deger]();
      if (j.deger === "degilse") hata(j.satir, "degilse tek başına kullanılmaz; eger bloğunun } işaretinden sonra gelir.");
      if (j.deger === "sor") hata(j.satir, 'sor\'un cevabını bir değişkene koy: ad = sor "Adın ne?"');
    }
    if (j.tur === "KELIME") {
      if (is("=", 1)) {
        k += 2;
        if (komutBitti()) hata(j.satir, `'=' işaretinden sonra bir değer gelmeli: ${j.deger} = 5`);
        return { t: "ata", ad: j.deger, ifade: ifade(), satir: j.satir };
      }
      if (is("(", 1)) return { t: "cagriKomutu", cagri: cagri(false), satir: j.satir };
      const ip = oneri(j.deger, KOMUTLAR);
      if (ip) hata(j.satir, `'${j.deger}' diye bir komut yok.${ip}`);
      hata(j.satir, `'${j.deger}' tek başına bir komut değil. Değer vermek için: ${j.deger} = 5   Yazdırmak için: yaz ${j.deger}`);
    }
    if (["SAYI", "YAZI", "ANAHTAR"].includes(j.tur) || j.deger === "(" || j.deger === "-") hata(j.satir, "Bu satırda komut yok; sonucu görmek için başına yaz koy.");
    hata(j.satir, `Satır '${metni(j)}' ile başlayamaz.`);
  }
  function cagirIfadesi() {
    const j = al();
    if (!uy("KELIME")) hata(j.satir, "cagir kelimesinden sonra fonksiyon adı gelmeli: cagir topla(3, 4)");
    if (!is("(", 1)) hata(j.satir, `Fonksiyon adından sonra parantez gelmeli: cagir ${bak().deger}()`);
    return cagri(true);
  }
  function cagri(ile) {
    const ad = al(), arg = [];
    k++;
    if (is(")")) k++;
    else for (;;) {
      arg.push(ifade());
      if (is(",")) k++;
      else if (is(")")) { k++; break; }
      else hata(ad.satir, "Değerlerin arasına virgül koy ya da parantezi ) ile kapat.");
    }
    return { t: "cagri", ad: ad.deger, arg, ile, satir: ad.satir };
  }
  const ikili = (alt, isler) => () => { let sol = alt(); while (isler.some((d) => is(d))) { const j = al(); sol = { t: "islem", isaret: j.deger, sol, sag: alt(), satir: j.satir }; } return sol; };
  const mantik = (alt, soz) => () => { let sol = alt(); while (an(soz)) { const j = al(); sol = { t: "mantik", isaret: soz, sol, sag: alt(), satir: j.satir }; } return sol; };
  const KARS = ["==", "!=", "<", ">", "<=", ">="], karsMi = () => uy("ISARET") && KARS.includes(bak().deger);
  function asil() {
    const j = bak();
    if (j.tur === "SAYI" || j.tur === "YAZI") { k++; return { t: "deger", deger: j.deger, satir: j.satir }; }
    if (an("dogru") || an("yanlis")) { k++; return { t: "deger", deger: j.deger === "dogru", satir: j.satir }; }
    if (an("sor")) { k++; return { t: "sor", soru: komutBitti() || is("{") ? null : toplama(), satir: j.satir }; }
    if (an("cagir")) return cagirIfadesi();
    if (j.tur === "KELIME") { if (is("(", 1)) return cagri(false); k++; return { t: "degisken", ad: j.deger, satir: j.satir }; }
    if (is("(")) { k++; const ic = ifade(); if (!is(")")) hata(j.satir, "Kapanan parantez ) eksik."); k++; return ic; }
    if (bitti()) hata(j.satir, "İşlemin devamı eksik.");
    if (j.tur === "ANAHTAR") hata(j.satir, `'${j.deger}' bir işlemin içinde kullanılamaz.`);
    hata(j.satir, `Burada '${metni(j)}' beklemiyordum.`);
  }
  const birli = () => { if (is("-")) { const j = al(); return { t: "eksi", ifade: birli(), satir: j.satir }; } return asil(); };
  const terim = ikili(birli, ["*", "/", "%"]), toplama = ikili(terim, ["+", "-"]);
  function karsilastirma() {
    const sol = toplama();
    if (is("=")) hata(bak().satir, "Karşılaştırmak için == yaz; tek = değer vermek içindir.");
    if (!karsMi()) return sol;
    const j = al(), sag = toplama();
    if (karsMi()) hata(j.satir, "İki karşılaştırma yan yana olmaz; 1 < x < 5 yerine 1 < x ve x < 5 yaz.");
    return { t: "islem", isaret: j.deger, sol, sag, satir: j.satir };
  }
  const degil = () => { if (an("degil")) { const j = al(); return { t: "degil", ifade: degil(), satir: j.satir }; } return karsilastirma(); };
  const ifade = mantik(mantik(degil, "ve"), "veya");
  return liste(null);
}

/* ---------- yorumlayıcı ---------- */
function denetle(v, satir) {
  if (typeof v === "number" && Math.abs(v) > Number.MAX_SAFE_INTEGER) hata(satir, "Sayı çok büyüdü; bu sayfada en çok 16 basamak olur.");
  return v;
}
const tur = (v) => (typeof v === "boolean" ? "doğru/yanlış" : typeof v === "string" ? "yazı" : "sayı");
const metin = (v) => (typeof v === "string" ? v : typeof v === "boolean" ? (v ? "doğru" : "yanlış") : String(+v.toFixed(10)));
const goster = (v) => (typeof v === "string" ? `"${v}"` : metin(v));
const coz = (s) => { s = (s || "").trim(); return /^-?\d{1,15}([.,]\d{1,15})?$/.test(s) ? Number(s.replace(",", ".")) : s; };
function islem(o, a, b, satir) {
  if (o === "==") return a === b;
  if (o === "!=") return a !== b;
  if ("<>".includes(o[0])) {
    if (tur(a) !== tur(b) || typeof a === "boolean") { const t = tur(a); hata(satir, `${t[0].toUpperCase() + t.slice(1)} ile ${tur(b)} '${o}' ile karşılaştırılamaz.`); }
    return { "<": a < b, ">": a > b, "<=": a <= b, ">=": a >= b }[o];
  }
  if (o === "+" && (typeof a === "string" || typeof b === "string")) return metin(a) + metin(b);
  if (typeof a !== "number" || typeof b !== "number") hata(satir, typeof a === "string" || typeof b === "string" ? `Yazılarla '${o}' yapılamaz; yazılarda yalnız + ile birleştirme var.` : `Doğru/yanlış değerlerle '${o}' yapılamaz.`);
  if (o === "+") return a + b;
  if (o === "-") return a - b;
  if (o === "*") return a * b;
  if (b === 0) hata(satir, o === "/" ? "Sıfıra bölünemez." : "Sıfıra bölümden kalan bulunamaz.");
  return o === "/" ? a / b : ((a % b) + b) % b;
}
class Donus { constructor(deger) { this.deger = deger; } }

export function* calistir(kod) {
  const program = agacKur(parcala(kod)), genel = new Map(), yerel = [], fonk = new Map();
  let adim = 0;
  const kutu = () => yerel.at(-1) || genel;
  const say = (satir) => { if (++adim > ADIM_SINIRI) hata(satir, `Program çok uzun sürdü (${ADIM_SINIRI} adımı geçti) ve durduruldu. Sonsuz döngü olabilir ya da döngü çok fazla dönüyor.`); };
  for (const f of program) if (f.t === "tanim") {
    if (fonk.has(f.ad)) hata(f.satir, `'${f.ad}' adında iki fonksiyon var; birinin adını değiştir.`);
    if (f.ad === "rastgele") hata(f.satir, `'${f.ad}' Morpik'in hazır komutu; fonksiyonuna başka ad ver.`);
    fonk.set(f.ad, f);
  }
  function* kosul(d, soz) {
    const v = yield* hesapla(d);
    if (typeof v !== "boolean") hata(d.satir, `${soz} doğru ya da yanlış bekliyor, ama ${goster(v)} geldi. Örnek: ${soz} x > 3`);
    return v;
  }
  function* cagriYap(c) {
    const v = [];
    for (const a of c.arg) v.push(yield* hesapla(a));
    const f = fonk.get(c.ad);
    if (f) {
      if (!c.ile) hata(c.satir, `Kendi fonksiyonların cagir ile çalıştırılır: cagir ${c.ad}(...)`);
      if (v.length !== f.par.length) hata(c.satir, `'${f.ad}' ${f.par.length} değer bekliyor, ${v.length} verildi.`);
      if (yerel.length >= CAGRI_SINIRI) hata(c.satir, `Fonksiyonlar iç içe çok fazla çağrıldı (${CAGRI_SINIRI} kat). Bir fonksiyon kendini durmadan çağırıyor olabilir.`);
      yerel.push(new Map(f.par.map((p, n) => [p, v[n]])));
      try { yield* blok(f.govde); } catch (d) { if (d instanceof Donus) return d.deger; throw d; } finally { yerel.pop(); }
      return null;
    }
    if (c.ad === "rastgele") {
      if (v.length !== 2) hata(c.satir, "rastgele iki sayı ister: rastgele(1, 10)");
      const [a, b] = v;
      if (!Number.isInteger(a) || !Number.isInteger(b)) hata(c.satir, "rastgele'ye tam sayılar verilmeli: rastgele(1, 10)");
      if (a > b) hata(c.satir, `rastgele'de ilk sayı küçük olmalı: rastgele(${b}, ${a}) yaz.`);
      return a + Math.floor(Math.random() * (b - a + 1));
    }
    hata(c.satir, `'${c.ad}' diye bir fonksiyon yok.${oneri(c.ad, [...fonk.keys(), "rastgele"])}`);
  }
  function* hesapla(d) {
    switch (d.t) {
      case "deger": return d.deger;
      case "degisken": {
        const k = kutu();
        if (k.has(d.ad)) return k.get(d.ad);
        if (genel.has(d.ad)) return genel.get(d.ad);
        return hata(d.satir, `'${d.ad}' diye bir değişken yok.${oneri(d.ad, [...k.keys(), ...genel.keys(), "dogru", "yanlis"]) || ` Önce değer ver: ${d.ad} = 5`}`);
      }
      case "eksi": { const v = yield* hesapla(d.ifade); if (typeof v !== "number") hata(d.satir, `Eksi yalnız sayıların başına konur; ${goster(v)} sayı değil.`); return -v; }
      case "degil": return !(yield* kosul(d.ifade, "degil"));
      case "mantik": { const s = yield* kosul(d.sol, d.isaret); return d.isaret === "ve" ? s && (yield* kosul(d.sag, "ve")) : s || (yield* kosul(d.sag, "veya")); }
      case "islem": { const a = yield* hesapla(d.sol), b = yield* hesapla(d.sag); return denetle(islem(d.isaret, a, b, d.satir), d.satir); }
      case "sor": { const s = d.soru ? metin(yield* hesapla(d.soru)) : "", c = yield { sor: s }; if (c === null) hata(d.satir, "Soru iptal edildi; program durduruldu."); return coz(c); }
      case "cagri": { const v = yield* cagriYap(d); if (v === null) hata(d.satir, `'${d.ad}' bir değer döndürmedi; fonksiyonda dondur unutulmuş olabilir.`); return v; }
    }
  }
  function* blok(l) {
    for (const c of l) {
      say(c.satir);
      if (c.t === "yaz") yield { yaz: metin(yield* hesapla(c.ifade)) };
      else if (c.t === "ata") { const v = yield* hesapla(c.ifade); kutu().set(c.ad, v); }
      else if (c.t === "eger") { if (yield* kosul(c.kosul, "eger")) yield* blok(c.govde); else if (c.degilse) yield* blok(c.degilse); }
      else if (c.t === "tekrarla") {
        const n = yield* hesapla(c.sayi);
        if (!Number.isInteger(n) || n < 0) hata(c.satir, `tekrarla'dan sonra 0 ya da daha büyük bir tam sayı gelmeli; ${goster(n)} olmaz.`);
        for (let k = 0; k < n; k++) { say(c.satir); yield* blok(c.govde); }
      } else if (c.t === "surece") while (yield* kosul(c.kosul, "surece")) { say(c.satir); yield* blok(c.govde); }
      else if (c.t === "dondur") throw new Donus(c.ifade ? yield* hesapla(c.ifade) : null);
      else if (c.t === "cagriKomutu") yield* cagriYap(c.cagri);
    }
  }
  yield* blok(program);
}

// Hepsini bir kerede çalıştırır (testler için). cevaplar: sor'a sırayla verilecek yazılar.
export function hepsi(kod, cevaplar = []) {
  const cikti = [], c = [...cevaplar];
  try {
    const p = calistir(kod);
    let r = p.next();
    while (!r.done) { if ("yaz" in r.value) { cikti.push(r.value.yaz); r = p.next(); } else r = p.next(c.shift() ?? ""); }
    return { cikti, hata: null };
  } catch (h) {
    if (!(h instanceof MorpikHatasi)) throw h;
    return { cikti, hata: { satir: h.satir, mesaj: h.message } };
  }
}

// Sayfadaki hazır örnekler. sayi-tahmin, carpim ve faktoriyel depodaki örneklerin kısa halidir.
export const ORNEKLER = {
  merhaba: 'yaz "Merhaba dünya"\nyaz 2 + 3 * 4\nyaz "Sonuç: " + 42',
  sayim: 'i = 5\nsürece i > 0 {\n    yaz i\n    i = i - 1\n}\nyaz "Kalkış!"',
  tahmin: 'gizli = rastgele(1, 20)\ntahmin = 0\nsürece tahmin != gizli {\n    tahmin = sor "1-20 arası?"\n    eğer tahmin < gizli { yaz "Daha büyük" }\n    eğer tahmin > gizli { yaz "Daha küçük" }\n}\nyaz "Bildin!"',
  carpim: 'sayi = sor "Hangi sayı?"\ni = 1\nsürece i <= 10 {\n    yaz sayi + " x " + i + " = " + sayi * i\n    i = i + 1\n}',
  faktoriyel: 'fonksiyon faktoriyel(n) {\n    eğer n <= 1 { döndür 1 }\n    döndür n * çağır faktoriyel(n - 1)\n}\nyaz "5! = " + çağır faktoriyel(5)',
  hata: 'ad = "Morpik"\nyaz "Selam " + ad\nyz "Bu satır bozuk"',
};

// Sitedeki üç kolay örnek.
export const KOLAY = {
  selam: 'yaz "Merhaba"',
  topla: 'elma = 3\nyaz elma + 2',
  tekrar: 'tekrarla 3 {\n    yaz "Morpik"\n}',
};
