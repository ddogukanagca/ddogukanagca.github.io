// Çalıştır: node --test testler/test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import * as A from "../js/algoritma.js";
import { yaziYerlestir } from "../js/harfler.js";
import { hepsi, ORNEKLER } from "../js/morpikdili.js";
import { ara, alinti, BELGELER } from "../js/asistan.js";
import { GECISLER } from "../js/tahta.js";
import beyin from "../veri/yilan-beyni.js";

const zar = (a) => () => {
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

test("labirent her zaman çözülür; A* en kısa yolu BFS'ten az kareyle bulur", () => {
  for (let t = 1; t <= 60; t++) {
    const m = A.labirentUret(31, 21, zar(t)), bas = 32, son = 19 * 31 + 29;
    const [a, b, d] = ["astar", "bfs", "dfs"].map((y) => A.yolBul(m, 31, 21, bas, son, y));
    assert.ok(a.yol.length > 1 && d.yol.length >= b.yol.length);
    assert.equal(a.yol.length, b.yol.length);
    assert.ok(a.bakilan.length <= b.bakilan.length);
    a.yol.forEach((k, i) => { assert.equal(m[k], 0); if (i) assert.ok([1, 31].includes(Math.abs(k - a.yol[i - 1]))); });
  }
});

test("XOX: ziyaretçi ne oynarsa oynasın kazanamaz", () => {
  let oyun = 0;
  const gez = (t) => {
    for (let i = 0; i < 9; i++) {
      if (t[i]) continue;
      const y = [...t];
      y[i] = "X";
      assert.equal(A.kazananSira(y), null);
      if (A.doluMu(y)) { oyun++; continue; }
      y[A.enIyiHamle(y).hamle] = "O";
      if (A.kazananSira(y)) { oyun++; continue; }
      gez(y);
    }
  };
  gez(Array(9).fill(null));
  assert.ok(oyun > 50);
});

test("yılan depodaki beyinle depodaki gibi oynar (ortalama ~27)", () => {
  let toplam = 0;
  for (let t = 1; t <= 100; t++) {
    const o = new A.Yilan(20, zar(t));
    for (let s = 0; s < 5000 && !o.bitti; s++) o.hamle(A.yilanKarari(beyin, o.gorus()));
    toplam += o.skor;
  }
  assert.ok(toplam / 100 > 20 && toplam / 100 < 34, `ortalama ${toplam / 100}`);
});

test("arabalar sürmeyi öğrenir: 25 nesil içinde tam tur", () => {
  const nesiller = [];
  for (let t = 1; t <= 6; t++) {
    const o = new A.Okul(A.PIST, A.PIST_YARI, 40, zar(t * 77));
    while (o.nesil < 26 && o.rekor < 1) o.adim(1 / 60);
    nesiller.push(o.rekor >= 1 ? o.nesil : `olmadı (${o.rekor.toFixed(2)})`);
  }
  console.log("ilk tam tur, nesil:", nesiller.join(", "));
  assert.ok(nesiller.filter(Number.isInteger).length >= 5);
});

test("Morpik dili: örnekler çalışır, hatalar satırıyla gelir", () => {
  const c = (s) => hepsi(ORNEKLER[s], ["7"]);
  assert.deepEqual(c("merhaba").cikti, ["Merhaba dünya", "14", "Sonuç: 42"]);
  assert.deepEqual(c("sayim").cikti, ["5", "4", "3", "2", "1", "Kalkış!"]);
  assert.equal(c("carpim").cikti[9], "7 x 10 = 70");
  assert.deepEqual(c("faktoriyel").cikti, ["5! = 120"]);
  assert.equal(c("hata").hata.satir, 3);
  assert.match(c("hata").hata.mesaj, /'yaz' mı demek istedin/);
  assert.equal(hepsi(ORNEKLER.tahmin, Array.from({ length: 20 }, (_, n) => String(n + 1))).cikti.at(-1), "Bildin!");
  assert.match(hepsi("surece dogru { }").hata.mesaj, /çok uzun sürdü/);
  assert.equal(hepsi("yaz 5 / 0").hata.mesaj, "Sıfıra bölünemez.");
});

test("Morpik AI araması: doğru dosyayı bulur, olmayanı uydurmaz", () => {
  const ad = (s) => { const r = ara(s)[0]; return r && BELGELER[r.belge].ad; };
  assert.equal(ad("deadlock nedir"), "isletim_sistemleri.md");
  assert.equal(ad("mercimek çorbası kaç dakika pişer"), "yemek_tarifi.txt");
  assert.equal(ad("projenin teslim tarihi ne zaman"), "proje_toplantisi.txt");
  assert.equal(ad("bitcoin fiyatı kaç"), undefined);
  assert.equal(ad(""), undefined);
  assert.match(alinti(ara("projenin teslim tarihi ne zaman")[0].metin, "projenin teslim tarihi ne zaman"), /20 Ocak/);
});

test("geçişler: başta ve sonda her küp yerinde, arada sıçrama yok", () => {
  const p = { x: 0, y: 0, z: 0, rx: 0, rz: 0, s: 1 }, m = { x: 3, z: 2 };
  for (const [ad, g] of Object.entries(GECISLER)) for (let k = 0; k < 45 * 27; k += 7) {
    const x = (k % 45) - 22, z = Math.floor(k / 45) - 13, s = g.gec(x, z, k, m);
    assert.ok(s >= 0 && s <= 1, `${ad} sıra ${s}`);
    for (const e of [1e-4, 1 - 1e-4]) {
      Object.assign(p, { x: 0, y: 0, z: 0, rx: 0, rz: 0, s: 1 });
      g.hal(p, e, 1 - Math.abs(1 - 2 * e), x, z, k, m);
      assert.ok(Math.hypot(p.x, p.y, p.z) < 0.05 && Math.abs(p.s - 1) < 0.01, `${ad} ${e}`);
    }
  }
});

test("tahta yazısı: Türkçe harfler sığar ve taşmaz", () => {
  for (const s of ["DOĞUKAN", "Çığ İşi Öyküsü", "a".repeat(80), "", "?!.,:-+"]) {
    const n = yaziYerlestir(s, 45, 27);
    n.forEach(([x, y]) => assert.ok(x >= 0 && x < 45 && y >= 0 && y < 27));
  }
  assert.ok(yaziYerlestir("Ğ", 45, 27).length > yaziYerlestir("G", 45, 27).length);
});
