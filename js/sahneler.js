// Her sahne aynı tahtayı kendi projesine çevirir.
// kamera: gen/der = görünmesi gereken küp alanı, boyu = en yüksek nokta, sap/egim = açı (radyan)
// gun: o sahnedeki gökyüzü, güneş ve yazı rengi. Sabahtan geceye, sonra yeniden sabaha.
import * as T from "../kutuphane/three.js";
import { EN, BOY, UST, dx, dz, Yuzey, kutular, kopyalar } from "./tahta.js";
import { harf, yaziYerlestir } from "./harfler.js";
import * as A from "./algoritma.js";
import { BELGELER, BOZUK_KOD } from "./asistan.js";
import beyin from "../veri/yilan-beyni.js";

const { sin, cos, abs, max, min, floor, hypot, PI } = Math;
const yer = new T.Matrix4(), konum = new T.Vector3(), donus = new T.Quaternion(), boyut = new T.Vector3(), Y = new T.Vector3(0, 1, 0);
function yerlestir(ag, n, x, y, z, aci, s) {
  yer.compose(konum.set(x, y, z), donus.setFromAxisAngle(Y, aci), boyut.setScalar(max(s, 1e-4)));
  ag.setMatrixAt(n, yer);
}
const dama = (i, j, a, b) => ((i + j) % 2 ? a : b);
const gurultu = (i, j) => { const s = sin(i * 12.9898 + j * 78.233) * 43758.5453; return s - floor(s); };

// Birden çok sahnede geçen modeller: [x, y, z, en, boy, derinlik, renk]
const AGAC = [[0, 0.35, 0, 0.3, 0.7, 0.3, "#7A4E2D"], [0, 1.1, 0, 1.3, 1, 1.3, "#2F8A5B"], [0, 1.85, 0, 0.8, 0.7, 0.8, "#3BA06B"]];
const arabaYap = (r) => [[0, 0.3, 0, 1.25, 0.3, 0.68, r], [-0.08, 0.55, 0, 0.62, 0.26, 0.56, "#DCEBFF"],
  [0.38, 0.14, 0.34, 0.26, 0.26, 0.12, "#1C1C26"], [0.38, 0.14, -0.34, 0.26, 0.26, 0.12, "#1C1C26"], [-0.38, 0.14, 0.34, 0.26, 0.26, 0.12, "#1C1C26"], [-0.38, 0.14, -0.34, 0.26, 0.26, 0.12, "#1C1C26"]];

export class Sahne {
  constructor(durum) { this.yuzey = new Yuzey(); this.grup = new T.Group(); this.durum = durum; this.sure = 0; }
  adim() {}
  tikla() {}
  imlec = 0;
}

/* ---------- giriş: Şehir ---------- */
// 4 x 3 arsa. Sekizi proje binası, üçü ileride gelecek projeler için boş, biri Morpik'in parkı.
// Yeni proje eklemek: boş arsanın satırını bina satırına çevir, index.html'deki tabelasını bağlantı yap.
const ARSA_X = [0, 12, 24, 36], ARSA_Y = [0, 10, 20], ARSA_EN = 9, ARSA_BOY = 7;
const cizim = (s) => { const r = s.split(" "); return (x, y) => r[y - 1]?.[x - 1] === "1"; };
const TAC = cizim("1001001 1101011 1111111 1111111 0000000"), BUYUTEC = cizim("0111000 1000100 1000100 0111010 0000001"), KOMUT = cizim("1000000 0100000 0010000 0100000 1000111");
const CATI_X = cizim("0000000 1010000 0100000 1010000 0000000"), CATI_O = cizim("0000000 0000111 0000101 0000111 0000000");
const CATI_YILAN = [[1, 1], [2, 1], [3, 1], [4, 1], [5, 1], [6, 1], [7, 1], [7, 2], [7, 3], [6, 3], [5, 3], [4, 3], [3, 3], [2, 3], [1, 3], [1, 4], [1, 5], [2, 5], [3, 5], [4, 5], [5, 5], [6, 5], [7, 5]];
// boy: bina yüksekliği, duvar: bina rengi
// cati(x, y, t, sahne): 9 x 7 çatının küpü, boşsa duvar rengi. Kenar sırası hep duvar rengi kalır ki göz yorulmasın.
const ic = (x, y) => x > 0 && x < 8 && y > 0 && y < 6;
const ARSALAR = [
  { bos: "temel" },
  { id: "labirent", boy: 4.4, duvar: "#4B9480", cati(x, y, t, b) { const k = y * 9 + x, n = b.yolSira.get(k); return b.lab[k] ? null : [-0.5, n < (t * 4) % (b.yolSira.size + 16) ? "#E6B562" : "#DCEDE4"]; } },
  { id: "xox", boy: 5.6, duvar: "#9C6B49", cati: (x, y) => (!ic(x, y) ? null : CATI_X(x, y) ? [0.6, "#F2E6D2"] : CATI_O(x, y) ? [0.6, "#4A3038"] : [0, "#B98A60"]) },
  { id: "araba", boy: 4.8, duvar: "#AD555C", cati(x, y, t) {
    if (!ic(x, y)) return null;
    if (y > 1 && y < 5 && x > 1 && x < 7) return [0.2, "#76A366"];
    const a = Math.atan2((y - 3) * 1.5, x - 4);
    return abs(Math.atan2(sin(a - t * 0.9), cos(a - t * 0.9))) < 0.24 ? [0.7, "#E9C274"] : [0, "#55566B"];
  } },
  { id: "yilan", boy: 3.4, duvar: "#A9648A", cati(x, y, t) {
    if (!ic(x, y)) return null;
    const n = CATI_YILAN.findIndex(([a, b]) => a === x && b === y), bas = min(floor((t * 3) % 32), 22);
    return n >= 0 && n <= bas && n > bas - 9 ? [0.6, "#559C82"] : n === 22 ? [0.6, "#CB5D64"] : [-0.2, "#E8D5BC"];
  } },
  { bos: "vinc" },
  { id: "kapan", boy: 4.2, duvar: "#5D4299", cati: (x, y) => (!ic(x, y) ? null : TAC(x, y) ? [0.8, "#E6C26C"] : [0, "#6C4CA6"]) },
  { id: "soguk", boy: 3.2, duvar: "#6B5145", cati: (x, y) => (!ic(x, y) ? null : x === 3 && (y === 2 || y === 3) ? [0.1, "#BC4F55"] : BUYUTEC(x, y) ? [0.7, "#D8B062"] : [0, "#D9CDB8"]) },
  { id: "dil-sahne", boy: 2.6, duvar: "#3F4F9E", cati: (x, y, t) => (!ic(x, y) ? null : KOMUT(x, y) && (y < 5 || x < 3 || t % 1.6 < 1) ? [0.6, "#E6C26C"] : [0, "#4C5EB0"]) },
  { park: true },
  { id: "yapay", boy: 2.8, duvar: "#8157CC", cati(x, y, t) { // Morpik'in yüzü: arkada kulaklar, önde gözler
    if (y === 0) return x < 2 || x > 6 ? [1.4, "#8F66DA"] : null;
    if (!ic(x, y)) return null;
    const goz = y > 1 && y < 5 && ((x > 1 && x < 4) || (x > 4 && x < 7));
    return goz && t % 4.5 > 0.16 ? [0.2, y === 2 && (x === 2 || x === 5) ? "#F3EAFF" : "#22123A"] : [0.3, "#A27BE6"];
  } },
  { bos: "arsa" },
].map((a, n) => ({ ...a, x: ARSA_X[n % 4], y: ARSA_Y[floor(n / 4)] }));
const PARK = ARSALAR.find((a) => a.park);
// Boş arsadaki bina iskeleti: kolon ve kirişler; üstü açık. Üç arsa inşaatın üç ayrı aşamasında.
const BETON = "#ADA7B0", KALIP = "#A8906F", TUGLA = "#8C6864";
function iskelet({ x, y, bos }) {
  const kat = { temel: 0, vinc: 2, arsa: 2 }[bos], X = dx(x + 4), Z = dz(y + 3), A = UST + 0.1, K = 1.9, kutu = [];
  const AX = [-2.7, -0.9, 0.9, 2.7], AZ = [-1.8, 0, 1.8], koy = (a, b, c, ...r) => kutu.push([X + a, A + b, Z + c, ...r]);
  const kolon = (k, boy) => AX.forEach((a) => AZ.forEach((b) => koy(a, k * K + boy / 2, b, 0.32, boy, 0.32, BETON)));
  const kiris = (h, r) => { AZ.forEach((b) => koy(0, h, b, 5.7, 0.26, 0.26, r)); AX.forEach((a) => koy(a, h, 0, 0.26, 0.26, 3.9, r)); };
  koy(0, 0.05, 0, 6.2, 0.3, 4.4, "#7E7782");
  for (let k = 0; k < kat; k++) { kolon(k, K); kiris((k + 1) * K, k ? KALIP : BETON); }
  if (bos === "temel") { kolon(0, 1.1); koy(-1.8, 1.1, 1.8, 2.1, 0.24, 0.24, KALIP); koy(-2.7, 1.1, 0.9, 0.24, 0.24, 2.1, KALIP); }
  if (bos === "vinc") { kolon(2, 0.7); koy(-1.8, K + 0.1, 0, 1.7, 0.2, 3.7, BETON); }
  if (bos === "arsa") { // zemin katın tuğlası örülmüş, üst katın yarısı döşenmiş
    AX.slice(0, 3).forEach((a, n) => koy(a + 0.9, [1.55, 1.1, 0.7][n] / 2 + 0.2, 1.8, 1.48, [1.55, 1.1, 0.7][n], 0.2, TUGLA));
    koy(-2.7, 0.95, 0.9, 0.2, 1.5, 1.48, TUGLA); koy(-2.7, 0.95, -0.9, 0.2, 1.5, 1.48, TUGLA);
    koy(-0.9, K + 0.1, 0, 3.5, 0.2, 3.7, BETON); koy(-1.8, 2 * K + 0.1, 0, 1.7, 0.2, 3.7, BETON);
  }
  return kutu;
}
export class Sehir extends Sahne {
  giris = "yagmur";
  yuksek = true; // ana.js fareyi binanın duvarında ve çatısında arar
  kamera = { gen: 45, der: 27, boyu: 6, sap: -0.36, egim: 0.86, hedef: [0, -0.5], yer: "giris" };
  gun = { zemin: "#3B2A6B", yazi: "#F3EAFF", gok: "#D9C8FF", alt: "#5A3F9A", gunes: "#FFD6BC", guc: 2.2, hemi: 1.95, yon: [0.6, 0.85, 0.6] };
  secili = -1; dur = 0;
  constructor(d) {
    super(d);
    this.lab = A.labirentUret(9, 7);
    this.yolSira = new Map(A.yolBul(this.lab, 9, 7, 10, 52, "bfs").yol.map((k, n) => [k, n]));
    this.kalk = new Float32Array(ARSALAR.length);
    // Sönük pencereler: duvarın dümdüz durmaması için yeter
    const cam = [];
    for (const a of ARSALAR) if (a.id) for (let k = 0; k * 1.7 + 1.3 < a.boy - 0.4; k++) {
      for (let i = 0; i < 3; i++) cam.push([dx(a.x) + 1.6 + i * 2.4, k * 1.7 + 1.3, dz(a.y + 6) + 0.48, 1, 0.7, 0.06, "#B3A2D4"]);
      for (let i = 0; i < 2; i++) cam.push([dx(a.x) - 0.48, k * 1.7 + 1.3, dz(a.y) + 1.6 + i * 2.8, 0.06, 0.7, 1, "#9C8BC2"]);
    }
    this.grup.add(kutular(cam), kutular(ARSALAR.filter((a) => a.bos).flatMap(iskelet)));
    this.harita = Int8Array.from({ length: EN * BOY }, (_, k) => this.arsa(k % EN, floor(k / EN)));
    const agac = [[0.6, 0.6], [4, 0.4], [7.6, 0.8], [0.5, 5.4], [7.6, 5.2]].map(([a, b]) => [PARK.x + a, PARK.y + b]).concat([[10, 3], [22, 3], [34, 3], [10, 13], [22, 13], [34, 13], [22, 23], [34, 23]]);
    const ag = kopyalar(AGAC, agac.length);
    agac.forEach(([i, j], n) => yerlestir(ag, n, dx(i), UST + 0.2, dz(j), 0, 0.85 + gurultu(j, i) * 0.35));
    this.arabalar = ["#C9767E", "#D3B570", "#8FB2CF"].map((r) => kopyalar(arabaYap(r), 2));
    const v = ARSALAR.find((a) => a.bos === "vinc"), S = "#AE9870";
    this.vinc = kutular([[0, 3.8, 0, 0.5, 7.6, 0.5, S], [1.6, 7.7, 0, 6.6, 0.4, 0.4, S], [-1.4, 7.3, 0, 0.9, 0.8, 0.8, "#8A8397"], [0, 8.2, 0, 0.6, 0.8, 0.6, "#F3EAFF"], [4.2, 6.7, 0, 0.1, 1.8, 0.1, "#2A1240"], [4.2, 5.6, 0, 1.3, 0.5, 0.9, KALIP]]);
    this.vinc.position.set(dx(v.x + 0.6), UST, dz(v.y + 0.6));
    this.grup.add(ag, ...this.arabalar, this.vinc);
    // Adın çıkacağı yer: çatının üstü. Yalnız üstüne gelinen ya da klavyeyle seçilen görünür.
    this.tabelalar = ARSALAR.map((a, n) => ({ n, x: dx(a.x + 4), y: (a.boy || { temel: 0, vinc: 5, arsa: 3.4 }[a.bos] || 0) + 3, z: dz(a.y + 1) })).filter(({ n }) => !ARSALAR[n].park);
    this.adim(0, 0); this.yuzey.otur();
  }
  arsa(i, j) { return ARSALAR.findIndex((a) => i >= a.x && i < a.x + ARSA_EN && j >= a.y && j < a.y + ARSA_BOY); }
  ustunde(i, j) { const n = this.arsa(i, j), v = n >= 0 && !!ARSALAR[n].id; if (n >= 0) { this.secili = n; this.dur = 0.2; } return v ? n : -1; }
  sec(id) { this.secili = ARSALAR.findIndex((a) => a.id === id); this.dur = id ? 1e9 : 0; }
  zemin(i, j) {
    if ((j > 6 && j < 10) || (j > 16 && j < 20)) return [0, (j === 8 || j === 18) && i % 6 < 2 ? "#A9A7B4" : "#3C3D4E"];
    return [0.15, "#7F8093"];
  }
  // Boş arsa: toprak ve alçak çit. İçinde iskelet durur.
  bosArsa(x, y) { return ic(x, y) || (y === 6 && x > 2 && x < 6) ? [0.1, "#6C6470"] : [0.4, "#94897F"]; }
  ciz(t) {
    this.yuzey.her((i, j) => {
      const n = this.harita[j * EN + i]; if (n < 0) return this.zemin(i, j);
      const a = ARSALAR[n], x = i - a.x, y = j - a.y;
      if (a.bos) return this.bosArsa(x, y);
      if (a.park) return hypot(x - 4, y - 3) < 2.2 ? [0.45, "#D6CBB4"] : x === 4 && y > 4 ? [0.2, "#C2B596"] : [0.25, "#5EA37E"];
      const c = a.cati(x, y, t + n * 1.7, this);
      return c ? [a.boy + c[0] + this.kalk[n], c[1]] : [a.boy + this.kalk[n], a.duvar];
    });
  }
  adim(dt, t) {
    if ((this.dur -= dt) < 0) this.secili = -1;
    for (let n = 0; n < 12; n++) this.kalk[n] += ((n === this.secili ? 0.8 : 0) - this.kalk[n]) * min(1, dt * 10);
    this.ciz(t);
    // Dört şerit, altı araba; tahtanın kenarında küçülüp öbür uçtan girer
    for (let n = 0; n < 6; n++) {
      const s = n % 4, sag = s % 2, u = (((n >> 2) * 24 + s * 11 + t * (1.9 + s * 0.2)) % 49.5) - 24.75, x = sag ? u : -u;
      yerlestir(this.arabalar[n % 3], floor(n / 3), x, UST, dz((s < 2 ? 8 : 18) + (sag ? 1 : -1)), sag ? 0 : PI, 1.45 * max(0, min(1, (22.3 - abs(x)) * 0.8)));
    }
    this.arabalar.forEach((m) => (m.instanceMatrix.needsUpdate = true));
    this.vinc.rotation.y = sin(t * 0.35) * 0.35 - 0.45;
  }
  get seciliId() { return ARSALAR[this.secili].id; }
  // Morpik parkın ortasında durur, gelene bakar, arada yerinde zıplar.
  morpik(t) { const z = t % 5; return { x: dx(PARK.x + 4), y: UST + 0.45 + (z < 1 ? abs(sin(z * 2 * PI)) * 0.8 : 0), z: dz(PARK.y + 3), yon: -0.3 + sin(t * 0.6) * 0.25, olcek: 1.45 }; }
}

/* ---------- labirent ---------- */
const LE = 31, LB = 21, LX = 7, LY = 3;
export class Labirent extends Sahne {
  giris = "burgac";
  kamera = { gen: 32, der: 22, boyu: 1, sap: 0.34, egim: 0.92, hedef: [0, 0] };
  gun = { zemin: "#BFE6D2", yazi: "#0F352D", gok: "#F1FFF8", alt: "#6FB39A", gunes: "#FFF0CF", guc: 2.7, hemi: 1.7, yon: [-0.7, 0.95, 0.35] };
  yontem = "astar";
  constructor(d) { super(d); this.yeni(); this.yuzey.otur(); }
  yeni() {
    this.m = A.labirentUret(LE, LB);
    this.bas = LE + 1;
    this.son = (LB - 2) * LE + LE - 2;
    this.coz();
  }
  coz() {
    this.sonuc = A.yolBul(this.m, LE, LB, this.bas, this.son, this.yontem);
    this.t = 0; this.bakilan = 0; this.yuru = 0;
    this.yuzey.her((i, j) => {
      const x = i - LX, y = j - LY;
      if (x < 0 || y < 0 || x >= LE || y >= LB) return null;
      return this.m[y * LE + x] ? [0.75, dama(x, y, "#7FC4AC", "#76BCA4")] : [0, "#F4FCF7"];
    });
    this.boya(this.son, "#EF6A5A");
    this.durum("labirentAriyor", { n: 0 });
  }
  boya(k, r) { this.yuzey.koy(LX + (k % LE), LY + floor(k / LE), 0.04, r); }
  adim(dt) {
    this.t += dt;
    const { bakilan, yol } = this.sonuc;
    const hedef = min(bakilan.length, floor(this.t * 70));
    if (this.bakilan < hedef) {
      while (this.bakilan < hedef) { const k = bakilan[this.bakilan++]; if (k !== this.son) this.boya(k, "#FFE2A6"); }
      this.durum("labirentAriyor", { n: this.bakilan });
      if (this.bakilan === bakilan.length) {
        yol.forEach((k) => k !== this.son && this.boya(k, "#FFB01F"));
        this.durum("labirentBuldu", { n: bakilan.length, adim: yol.length - 1 });
      }
    } else if (this.bakilan === bakilan.length) { // arama bitmeden yürüme sayılmaz (hızlı ekranlarda Morpik ileri atlıyordu)
      this.yuru += dt * 8.5;
      if (this.yuru > yol.length + 14) this.yeni();
    }
  }
  morpik() {
    const { yol, bakilan } = this.sonuc, u = this.bakilan < bakilan.length ? 0 : min(this.yuru, yol.length - 1), n = floor(u), f = u - n;
    const a = yol[n], b = yol[min(n + 1, yol.length - 1)];
    const x = (k) => dx(LX + (k % LE)), z = (k) => dz(LY + floor(k / LE)), yatay = x(b) - x(a);
    return { x: x(a) + yatay * f, y: UST + 0.85, z: z(a) + (z(b) - z(a)) * f, yon: 0.3 + yatay * 0.35, olcek: 1.05, yuruyor: u > 0 && u < yol.length - 1 };
  }
}

/* ---------- XOX ---------- */
const XX = 11, XY = 2; // tahtanın sol üst küpü; 23 x 23
const SEKIL = { X: ["10001", "01010", "00100", "01010", "10001"], O: ["01110", "10001", "10001", "10001", "01110"] };
export class Xox extends Sahne {
  giris = "domino";
  kamera = { gen: 33, der: 25, boyu: 1.5, sap: -0.36, egim: 0.95, hedef: [2.5, 0] };
  gun = { zemin: "#8FD0F2", yazi: "#0B2A43", gok: "#F2FBFF", alt: "#7FAFC9", gunes: "#FFF7E6", guc: 2.9, hemi: 1.65, yon: [0.25, 1.1, 0.35] };
  constructor(d) { super(d); this.sifirla(); this.yuzey.otur(); }
  sifirla() { this.t = Array(9).fill(null); this.bekle = 0; this.zipla = 0; this.bitti = false; this.ciz(); this.durum("xoxSira"); }
  ciz(kazanan) {
    this.yuzey.her((i, j) => {
      const x = i - XX, y = j - XY;
      if (x < 0 || y < 0 || x > 22 || y > 22) return null;
      if (x % 8 === 7 || y % 8 === 7) return [0.5, "#8A5730"];
      const k = floor(y / 8) * 3 + floor(x / 8), a = (x % 8) - 1, b = (y % 8) - 1, tas = this.t[k];
      if (tas && a >= 0 && b >= 0 && a < 5 && b < 5 && SEKIL[tas][b][a] === "1")
        return [1.1, kazanan && kazanan.includes(k) ? "#E5484D" : tas === "X" ? "#FFF6E3" : "#7A3FCB"];
      return [0, gurultu(i >> 2, j) > 0.5 ? "#DDA467" : "#D59A5C"];
    });
  }
  oyna(k) {
    if (this.bitti || this.bekle || this.t[k]) return;
    this.t[k] = "X";
    this.ciz();
    if (A.doluMu(this.t)) { this.bitti = true; this.durum("xoxBerabere"); return; }
    this.bekle = 0.75;
    this.durum("xoxDusunuyor");
  }
  tikla(i, j) {
    const x = i - XX, y = j - XY;
    if (x >= 0 && y >= 0 && x < 23 && y < 23 && x % 8 !== 7 && y % 8 !== 7) this.oyna(floor(y / 8) * 3 + floor(x / 8));
  }
  adim(dt) {
    this.zipla = max(0, this.zipla - dt * 1.9);
    if (!this.bekle) return;
    this.bekle = max(0, this.bekle - dt);
    if (this.bekle) return;
    const { hamle, sayac } = A.enIyiHamle(this.t);
    this.t[hamle] = "O";
    this.zipla = 1;
    const k = A.kazananSira(this.t);
    this.ciz(k);
    this.bitti = !!k || A.doluMu(this.t);
    this.durum(k ? "xoxKaybettin" : this.bitti ? "xoxBerabere" : "xoxOynadi", { n: sayac });
  }
  morpik() { return { x: 15.6, y: UST - 0.95 + sin(this.zipla * PI) * 2.4, z: 2, yon: -0.5, olcek: 1.75 }; }
}

/* ---------- öğrenen araba ---------- */
export class Araba extends Sahne {
  giris = "tezgah";
  kamera = { gen: 45, der: 27, boyu: 1.5, sap: 0.16, egim: 0.98, hedef: [0, 0] };
  gun = { zemin: "#EDE0B4", yazi: "#352500", gok: "#FFFAEC", alt: "#A39E6C", gunes: "#FFF0CC", guc: 2.8, hemi: 1.55, yon: [0.6, 0.85, 0.35] };
  hiz = 2;
  constructor(d) {
    super(d);
    const duz = (i, j) => A.pisteUzaklik(A.PIST, i, j);
    const agac = [];
    this.yuzey.her((i, j) => {
      const u = duz(i, j);
      if (u < 2.15) return [0, hypot(i - A.PIST[2][0], (j - A.PIST[2][1]) * 0.35) < 0.75 && u < 2.1 ? dama(i, j, "#FFFFFF", "#22222E") : dama(i, j, "#474A5C", "#434657")];
      if (u < 2.95) return [0.22, (floor(i / 2) + floor(j / 2)) % 2 ? "#F7F3EA" : "#E5484D"];
      if (u > 4.1 && gurultu(i, j) > 0.86) agac.push([i, j]);
      return [0.2, gurultu(i, j) > 0.5 ? "#7FBF5B" : "#77B654"];
    });
    this.yuzey.otur();
    const ag = kopyalar(AGAC, agac.length);
    agac.forEach(([i, j], n) => yerlestir(ag, n, dx(i), UST + 0.2, dz(j), 0, 0.75 + gurultu(j, i) * 0.45));
    this.grup.add(ag);
    this.okul = new A.Okul(A.PIST, A.PIST_YARI);
    this.arabalar = kopyalar(arabaYap("#F4F1FF"), 40);
    this.onde = kopyalar(arabaYap("#FFB020"), 1);
    this.grup.add(this.arabalar, this.onde);
    this.birikim = 0;
    this.yaz();
  }
  bastan() { this.okul.bastan(); this.yaz(); }
  yaz() {
    const o = this.okul;
    this.durum("araba", { nesil: o.nesil, canli: o.canli ?? o.sayi, sayi: o.sayi, rekor: o.rekor.toFixed(1) });
  }
  adim(dt) {
    this.birikim = min(this.birikim + dt * this.hiz, 0.2);
    const bitis = performance.now() + 7; // yavaş bilgisayarda kareyi bekletme
    while (this.birikim > 1 / 60 && performance.now() < bitis) { this.okul.adim(1 / 60); this.birikim -= 1 / 60; }
    this.okul.arabalar.forEach((a, n) => {
      const lider = a === this.okul.lider;
      yerlestir(this.arabalar, n, dx(a.x), UST + (a.canli ? 0 : -0.12), dz(a.y), -a.aci, lider ? 0 : a.canli ? 1 : 0.8);
      if (lider) yerlestir(this.onde, 0, dx(a.x), UST, dz(a.y), -a.aci, 1.08);
    });
    this.arabalar.instanceMatrix.needsUpdate = this.onde.instanceMatrix.needsUpdate = true;
    if ((this.yazT = (this.yazT || 0) + dt) > 0.25) { this.yazT = 0; this.yaz(); }
  }
  morpik(t, dt) {
    // Projedeki gibi öndeki arabanın üstünde gider; önder değişince yumuşakça atlar.
    const l = this.okul.lider || this.okul.arabalar[0], a = 1 - Math.exp(-dt * 9);
    this.mx = (this.mx ?? dx(l.x)) + (dx(l.x) - (this.mx ?? dx(l.x))) * a;
    this.mz = (this.mz ?? dz(l.y)) + (dz(l.y) - (this.mz ?? dz(l.y))) * a;
    return { x: this.mx, y: UST + 0.75 + abs(sin(t * 9)) * 0.06, z: this.mz, yon: 0.16 + cos(l.aci) * 0.5, olcek: 0.62 };
  }
}

/* ---------- öğrenen yılan ---------- */
const YB = 20, YX = 12, YY = 3;
export class YilanSahne extends Sahne {
  giris = "yagmur";
  kamera = { gen: 33, der: 24, boyu: 1.5, sap: 0.42, egim: 0.88, hedef: [-1.5, 0] };
  gun = { zemin: "#F7A97B", yazi: "#3D1406", gok: "#FFF0E2", alt: "#B9744E", gunes: "#FFD5A0", guc: 2.9, hemi: 1.45, yon: [0.85, 0.7, 0.3] };
  hiz = 1;
  enIyi = 0;
  constructor(d) {
    super(d);
    this.elma = kutular([[0, 0.45, 0, 0.8, 0.75, 0.8, "#E5383B"], [0, 0.95, 0, 0.14, 0.3, 0.14, "#5A3A1E"], [0.2, 1, 0, 0.36, 0.12, 0.22, "#4FA55A"]]);
    this.goz = kutular([[-0.24, 0, 0.3, 0.2, 0.26, 0.2, "#10231D"], [0.24, 0, 0.3, 0.2, 0.26, 0.2, "#10231D"]]);
    this.grup.add(this.elma, this.goz);
    this.yeni();
    this.yuzey.otur();
  }
  yeni() { this.o = new A.Yilan(YB); this.sayac = 0; this.son = 0; this.ciz(); }
  ciz() {
    this.yuzey.her((i, j) => {
      const x = i - YX, y = j - YY;
      if (x < -1 || y < -1 || x > YB || y > YB) return null;
      if (x < 0 || y < 0 || x === YB || y === YB) return [0.42, "#8E3B2B"];
      return [0, dama(x, y, "#FFE3BE", "#FBD8AC")];
    });
    const g = this.o.govde;
    g.forEach(([x, y], n) => {
      const f = n / max(1, g.length - 1), r = (a, b) => floor(a + (b - a) * f).toString(16).padStart(2, "0");
      this.yuzey.koy(YX + x, YY + y, n ? 0.62 : 0.95, `#${r(0x2f, 0x7a)}${r(0x9e, 0x5c)}${r(0x7e, 0xc8)}`);
    });
    this.durum("yilan", { skor: this.o.skor, rekor: (this.enIyi = max(this.enIyi, this.o.skor)) });
  }
  adim(dt, t) {
    if (this.o.bitti) { if ((this.son += dt) > 1.4) this.yeni(); }
    else {
      this.sayac += dt * this.hiz;
      let degisti = false;
      while (this.sayac > 0.11 && !this.o.bitti) { this.sayac -= 0.11; this.o.hamle(A.yilanKarari(beyin, this.o.gorus())); degisti = true; }
      if (degisti) this.ciz();
    }
    const y = this.o.yem, [bx, by] = this.o.govde[0], a = 1 - Math.exp(-dt * 16 * this.hiz);
    if (y) this.elma.position.set(dx(YX + y[0]), UST + 0.1 + abs(sin(t * 3)) * 0.22, dz(YY + y[1]));
    this.elma.rotation.y = t;
    this.goz.position.x += (dx(YX + bx) - this.goz.position.x) * a;
    this.goz.position.z += (dz(YY + by) - this.goz.position.z) * a;
    this.goz.position.y = UST + 0.72;
    this.goz.rotation.y = Math.atan2(this.o.yon[0], this.o.yon[1]);
  }
  morpik() { return { x: -14.6, y: UST - 0.95, z: 3.5, yon: 0.75, olcek: 1.6 }; }
}

/* ---------- KAPAN ---------- */
// Dokuz mod, dokuz karo. Karolar sırayla kalkar; karoya dokununca adı ve kuralı yanda yazar.
const KARO = [
  { ad: "klasik", zemin: "#FFF0D9", renk: "#FF3F8E", s: "1111111 1000001 1011101 1011101 1000001 1111111" },
  { ad: "kral", zemin: "#6B3FA8", renk: "#FFD25E", s: "1001001 1101011 1111111 1111111 1111111" },
  { ad: "salgin", zemin: "#23503A", renk: "#8BE36B", s: "0111110 1101011 1111111 0111110 0101010 0101010" },
  { ad: "patates", zemin: "#FFD98A", renk: "#2A2433", s: "0000110 0001000 0111100 1111110 1111110 0111100" },
  { ad: "bayrak", zemin: "#BBD5FF", renk: "#D8323C", s: "1100000 1111100 1111111 1111100 1000000 1000000" },
  { ad: "dalga", zemin: "#3A3F5C", renk: "#8FE3FF", s: "0001000 0111110 1101011 1111111 0111110 0100010" },
  { ad: "kale", zemin: "#8FD0A0", renk: "#5A4A6B", s: "1010101 1111111 0111110 0111110 0110110 0110110" },
  { ad: "sniperTakim", zemin: "#2F6FE0", zemin2: "#D8323C", renk: "#FFFFFF", s: "0011100 0101010 1111111 0101010 0011100" },
  { ad: "sniperTek", zemin: "#2A2140", renk: "#FFC845", s: "0011100 0101010 1111111 0101010 0011100" },
].map((k) => ({ ...k, s: k.s.split(" ") }));
export class Kapan extends Sahne {
  giris = "patlama";
  kamera = { gen: 46, der: 28, boyu: 3, sap: -0.2, egim: 1.02, hedef: [0, 0] };
  gun = { zemin: "#F08070", yazi: "#2E0610", gok: "#FFF0E6", alt: "#A8606A", gunes: "#FFE2C0", guc: 2.9, hemi: 1.75, yon: [0.8, 0.75, 0.4] };
  secili = 0; saat = 0; elle = false;
  constructor(d) { super(d); this.kaldir(0); this.yuzey.otur(); }
  karo(i, j) { const a = floor(i / 13), b = floor(j / 9); return a < 3 && i % 13 < 12 && j % 9 < 8 ? b * 3 + a : -1; }
  ustunde(i, j) { const n = this.karo(i, j); if (n >= 0) { this.saat = -3; if (n !== this.secili) this.kaldir(n); } return -1; }
  sira() { this.elle = true; this.kaldir((this.secili + 1) % 9); } // düğmeye basınca karolar kendiliğinden dönmez
  kaldir(n) {
    this.secili = n;
    this.yuzey.her((i, j) => {
      if (i > 39 && j > 17 && j < 26) return [0.1, "#8E3A4C"]; // Morpik'in yeri
      const k = this.karo(i, j); if (k < 0) return null;
      const { zemin, zemin2, renk, s } = KARO[k], x = (i % 13) - 2, h = k === n ? 1.8 : 0;
      return s[(j % 9) - 1]?.[x] === "1" ? [h + 0.9, renk] : [h, zemin2 && x > 3 ? zemin2 : zemin];
    });
    this.durum("kapan_kare", { m: KARO[n].ad });
  }
  adim(dt) { if (!this.elle && (this.saat += dt) > 3.2) { this.saat = 0; this.kaldir((this.secili + 1) % 9); } }
  morpik() { return { x: dx(42), y: UST + 0.1, z: dz(22), yon: -0.35, olcek: 1.35, tac: KARO[this.secili].ad === "kral" }; }
}

/* ---------- Soğuk Okuma ---------- */
// [sol, üst, en, boy, tür]
const KAGIT = [[4, 4, 10, 12, "tutanak"], [18, 3, 11, 8, "kroki"], [32, 4, 9, 11, "foto"], [17, 15, 14, 8, "ifade"]];
const IGNE = [[9, 4], [23, 3], [36, 4], [24, 15]];
const IP = [[0, 1], [1, 2], [2, 3], [3, 0]];
export class Soguk extends Sahne {
  giris = "perde";
  kamera = { gen: 45, der: 27, boyu: 2, sap: 0.24, egim: 0.98, hedef: [0, 0] };
  gun = { zemin: "#1D2E31", yazi: "#F0E6CF", gok: "#8FA9B8", alt: "#2B2A33", gunes: "#FFC27A", guc: 3.3, hemi: 0.85, yon: [-0.6, 0.75, 0.6] };
  constructor(d) {
    super(d);
    this.yuzey.her((i, j) => {
      if (!i || !j || i === EN - 1 || j === BOY - 1) return [0.7, "#5A3420"];
      const g = gurultu(i, j);
      return [0, g > 0.7 ? "#B07A44" : g > 0.35 ? "#A7723E" : "#9E6B39"];
    });
    const K = "#F4EBD6", koyu = "#A79E8C";
    for (const [x0, y0, en, boy, tur] of KAGIT) for (let y = 0; y < boy; y++) for (let x = 0; x < en; x++) {
      let r = K;
      const ic = x > 0 && x < en - 1 && y > 0 && y < boy - 1;
      if (tur === "tutanak" && ic && y % 2 === 0) r = y === 6 ? "#EE9C8C" : x < en - 2 - (y % 3) ? koyu : K;
      if (tur === "ifade" && ic && y % 2 === 0) r = y === 4 ? "#F5CE5A" : x < en - 2 - (y % 4) ? koyu : K;
      if (tur === "kroki" && ic) r = x === 1 || y === 1 || x === en - 2 || y === boy - 2 || (x === 5 && y < 4) ? "#4A4540" : (x === 7 && y === 4) ? "#C8202F" : K;
      if (tur === "foto" && ic) {
        const a = x - 4, b = y - 3;
        r = y > boy - 3 ? K : abs(a) + abs(b) < 3 && b < 2 ? (abs(a) + abs(b) < 1 ? "#8F1220" : "#D3283A") : a === 0 && b < 6 ? "#3F7A45" : abs(a) === 1 && b === 4 ? "#3F7A45" : "#D9CBA8";
      }
      this.yuzey.koy(x0 + x, y0 + y, 0.32, r);
    }
    this.yuzey.otur();
    const kirmizi = new T.MeshStandardMaterial({ color: "#D4202F", roughness: 0.35 });
    this.igneler = IGNE.map(([i, j]) => { const m = new T.Mesh(new T.SphereGeometry(0.55, 20, 14), kirmizi); m.position.set(dx(i), 1.35, dz(j)); m.castShadow = true; return m; });
    this.ipler = IP.map(([a, b]) => {
      const p = this.igneler[a].position, q = this.igneler[b].position, u = p.distanceTo(q);
      const m = new T.Mesh(new T.CylinderGeometry(0.11, 0.11, u, 8).translate(0, u / 2, 0), kirmizi);
      m.position.copy(p); m.quaternion.setFromUnitVectors(Y, q.clone().sub(p).normalize()); m.castShadow = true;
      return m;
    });
    const altin = new T.MeshStandardMaterial({ color: "#D9A441", roughness: 0.3, metalness: 0.35 });
    this.mercek = new T.Group();
    const cember = new T.Mesh(new T.TorusGeometry(2.7, 0.3, 14, 48).rotateX(PI / 2), altin);
    const sap = new T.Mesh(new T.CylinderGeometry(0.32, 0.42, 4.4, 14).rotateX(PI / 2).translate(0, 0, 5.1), altin);
    const cam = new T.Mesh(new T.CylinderGeometry(2.6, 2.6, 0.08, 40), new T.MeshStandardMaterial({ color: "#DFF3FF", transparent: true, opacity: 0.22, roughness: 0.1 }));
    cember.castShadow = sap.castShadow = true;
    this.mercek.add(cember, sap, cam);
    this.mercek.rotation.y = 0.7;
    this.grup.add(...this.igneler, ...this.ipler, this.mercek);
  }
  gir() { this.sure = 0; }
  adim(dt, t) {
    this.sure += dt;
    this.ipler.forEach((m, n) => { const u = max(0.001, min(1, (this.sure - 0.25 - n * 0.55) / 0.55)); m.scale.set(1, u * (2 - u), 1); });
    // Mercek kâğıtların üstünde sırayla durur.
    const D = [[8, 10], [23, 7], [36, 8], [24, 19]], u = t / 3.2, n = floor(u), f = min(1, (u - n) * 2.6), g = f * f * (3 - 2 * f), a = D[n % 4], b = D[(n + 1) % 4];
    this.mercek.position.set(dx(a[0] + (b[0] - a[0]) * g), 2.5 + sin(g * PI) * 1.2, dz(a[1] + (b[1] - a[1]) * g));
  }
  morpik() { return { x: 14.6, y: UST, z: 8.3, yon: -0.35, olcek: 1.6 }; }
}

/* ---------- Morpik dili ---------- */
export class Dil extends Sahne {
  kamera = { gen: 45, der: 27, boyu: 1, sap: -0.12, egim: 1.02, hedef: [0, 0] };
  gun = { zemin: "#17123A", yazi: "#ECE6FF", gok: "#E4DFFF", alt: "#4A3C9A", gunes: "#FFF4DC", guc: 2.9, hemi: 1.9, yon: [-0.5, 0.95, 0.4] };
  giris = "daktilo";
  kuyruk = [];
  constructor(d) { super(d); this.goster("Merhaba"); this.yuzey.otur(); }
  // tur: "cikti", "soru" ya da "hata". Satırlar sırayla yazılır, sonuncusu tahtada kalır.
  temizle() { this.kuyruk = []; this.goster(""); }
  ekle(yazi, tur) { this.kuyruk.push([yazi, tur]); if (this.kuyruk.length > 40) this.kuyruk.shift(); }
  goster(yazi, tur = "cikti") { this.liste = yaziYerlestir(yazi, EN, BOY); this.tur = tur; this.t = 0; this.cizilen = -1; this.harfSay = this.liste.length ? this.liste.at(-1)[2] + 1 : 0; }
  gir() { this.t = 0; this.cizilen = -1; }
  adim(dt) {
    this.t += dt;
    if (this.kuyruk.length && this.t > (this.harfSay ? this.harfSay / 26 + 0.55 : 0)) this.goster(...this.kuyruk.shift());
    const n = floor(this.t * 26);
    if (n === this.cizilen || n > 60) return;
    this.cizilen = n;
    const renk = { cikti: "#FFD25E", soru: "#8FE3FF", hata: "#FF7A7A" }[this.tur];
    this.yuzey.her((i, j) => [0, dama(i, j, "#2A2166", "#261E5E")]);
    for (const [x, y, s] of this.liste) if (s <= n) this.yuzey.koy(x, y, 0.7, s === n ? "#FFFFFF" : renk);
  }
  morpik() { return { x: 18.5, y: UST, z: 10.6, yon: -0.3, olcek: 1.05, yuruyor: this.t * 26 < this.harfSay }; }
}

/* ---------- Morpik AI: dosyada arama ve kod tamiri ---------- */
const SAYFA_X = [1, 10, 19, 28, 37], SAYFA_EN = 7, SAYFA_Y = 2, SAYFA_BOY = 13;
// Her sayfada, belgedeki parça sayısı kadar blok var; parçanın uzunluğu bloğun satır sayısı olur.
const BLOKLAR = BELGELER.map((b) => {
  const satir = Array(SAYFA_BOY).fill(-1), pay = floor((SAYFA_BOY - 1) / b.parca.length);
  b.parca.forEach((p, n) => { const boy = min(pay - 1, max(1, Math.round(p.length / 60))); for (let y = 0; y < boy; y++) satir[1 + n * pay + y] = n; });
  return satir;
});
export class Yapay extends Sahne {
  kamera = { gen: 45, der: 27, boyu: 3, sap: 0.2, egim: 0.92, hedef: [0, 0] };
  gun = { zemin: "#2B1048", yazi: "#F3EAFF", gok: "#D6BFFF", alt: "#33124F", gunes: "#FFE9D0", guc: 2.8, hemi: 1.6, yon: [0.45, 0.9, 0.5] };
  giris = "dalga";
  constructor(d) {
    super(d);
    this.mod = "ara"; this.sonuc = null; this.t = 9; this.adimNo = -1; this.duzeldi = false;
    this.mx = 0; this.mz = 8; this.bittiginde = null;
    this.ciz(); this.yuzey.otur();
  }
  /* --- arama --- */
  sor(sonuc, bittiginde) { this.mod = "ara"; this.sonuc = sonuc; this.t = 0; this.bittiginde = bittiginde; }
  /* --- kod tamiri: adım 0 klasöre bakar, 1 okur, 2 test eder, 3 onay bekler, 4 düzeltir ve yeniden test eder --- */
  tamir(adim) { this.mod = "tamir"; if (adim === 0) this.duzeldi = false; if (adim === 4) this.duzeldi = true; this.adimNo = adim; this.t = 0; }
  arayaDon() { this.mod = "ara"; this.sonuc = null; this.t = 9; }
  ciz() { this.mod === "ara" ? this.aramaCiz() : this.kodCiz(); }
  aramaCiz() {
    const isin = -3 + this.t * 34, buldu = this.t > 1.6 && this.sonuc, en = buldu && this.sonuc[0];
    const yazi = !buldu ? [] : [...(en ? "BULDUM" : "YOK")].flatMap((h, n, l) => harf(h).map(([x, y]) => [Math.round((EN - l.length * 6 + 1) / 2) + n * 6 + x, 18 + y]));
    this.yuzey.her((i, j) => {
      const s = SAYFA_X.findIndex((x) => i >= x && i < x + SAYFA_EN), y = j - SAYFA_Y;
      const dalga = this.t < 1.6 ? Math.exp(-((i - isin) ** 2) / 4) : 0;
      if (s < 0 || y < 0 || y >= SAYFA_BOY) return [dalga * 0.6, dama(i, j, "#4A2478", "#452070")];
      const x = i - SAYFA_X[s], parca = BLOKLAR[s][y], kose = x + (SAYFA_BOY - y) < 2, dolu = x > 0 && x < SAYFA_EN - 1 && parca >= 0;
      if (kose) return [0, "#4A2478"];
      const derece = buldu ? this.sonuc.findIndex((r) => r.belge === s && r.no === parca) : -1;
      if (dolu && derece === 0) return [2.1, "#FFC845"];
      if (dolu && derece > 0 && derece < 3) return [1, "#E8A9FF"];
      const kapak = buldu && en && en.belge === s ? 0.5 : 0;
      return [0.35 + kapak + dalga * 1.6, dolu ? (dalga > 0.3 ? "#8FE3FF" : "#A58FC4") : "#F4EEFF"];
    });
    yazi.forEach(([x, y]) => this.yuzey.koy(x, y, 1, en ? "#FFC845" : "#FF8A8A"));
  }
  kodCiz() {
    const { kod, satir, yeni } = BOZUK_KOD, a = this.adimNo, okunan = a === 0 ? this.t * 6 : 99;
    const test = a === 2 || (a === 4 && this.t > 0.9), sonuc = test && this.t > (a === 4 ? 2.1 : 1.2), yesil = sonuc && this.duzeldi;
    const kenar = yesil ? "#4FCB8D" : a === 3 || (sonuc && !yesil) ? "#FF5C66" : "#8A5AD0";
    this.yuzey.her((i, j) => {
      if (i < 32) { // ekran: çerçeve, başlık çubuğu, içi
        if (!i || i === 31 || !j || j === BOY - 1) return [0.95, kenar];
        if (j < 4) return [0.7, "#4A2C78"];
        const tara = a === 1 && abs(j - 4 - this.t * 11) < 1;
        return [0, tara ? "#3E5C86" : "#1C0C30"];
      }
      if (i > 33 && j < 11) return i === 34 || i === 44 || !j || j === 10 ? [0.6, kenar] : [0.35, "#1C0C30"]; // sonuç levhası
      return i > 33 && j > 12 && !((i === 34 || i === 44) && (j === 13 || j === 26)) ? [0, dama(i, j, "#C9B0F2", "#BFA4EC")] : null;
    });
    ["#FF5C66", "#FFC845", "#4FCB8D"].forEach((r, n) => this.yuzey.koy(2 + n * 2, 2, 1.1, r));
    // Her sözcük bir çubuk; satırlar arasında iki küp boşluk var ki kod gibi okunsun.
    kod.slice(0, 7).forEach((s, n) => {
      if (n > okunan) return;
      const hatali = n + 1 === satir, m = hatali && this.duzeldi ? yeni : s.trim(), y = 5 + n * 3;
      let x = 2 + (s.search(/\S/) / 4) * 3;
      m.split(" ").forEach((w, q) => {
        const uz = max(1, Math.round(w.length * 0.72)), islec = hatali && /^[<=]+$/.test(w), dikkat = hatali && a >= 2 && (a > 2 || sonuc);
        const r = dikkat ? (this.duzeldi ? "#4FCB8D" : "#FF5C66") : !q && /^(def|while|if|return)$/.test(w) ? "#D9A6FF" : /[0-9]/.test(w) ? "#FFC845" : "#CFC2E6";
        for (let e = 0; e < uz && x < 30; e++, x++) this.yuzey.koy(x, y, dikkat ? (islec ? 2.4 : 1.3) : 0.6, r);
        x++;
      });
    });
    const sekil = yesil ? "0000001 0000011 1000110 1101100 0111000 0010000" : sonuc ? "1100011 0110110 0011100 0011100 0110110 1100011" : null;
    if (sekil) sekil.split(" ").forEach((s, y) => [...s].forEach((c, x) => c === "1" && this.yuzey.koy(36 + x, 2 + y, 1.5, yesil ? "#4FCB8D" : "#FF5C66")));
    else if (a === 3) harf("?").forEach(([x, y]) => this.yuzey.koy(37 + x, 2 + y, 1.5, "#FFC845"));
    else { const n = floor(this.t * 5) % 3; for (let q = 0; q < 3; q++) for (let e = 0; e < 4; e++) this.yuzey.koy(36 + q * 3 + (e & 1), 4 + (e >> 1), q === n ? 1.5 : 0.5, q === n ? "#8FE3FF" : "#6B4F96"); }
    this.sevinc = yesil;
  }
  adim(dt) {
    const once = this.t;
    this.t += dt;
    if (this.mod === "ara" && once < 1.7 && this.t >= 1.7) this.bittiginde?.();
    this.ciz();
    let x = 0, z = 10.6;
    if (this.mod === "ara") {
      if (this.t < 1.6) x = max(-20, min(20, dx(-3 + this.t * 34)));
      else if (this.sonuc?.[0]) x = dx(SAYFA_X[this.sonuc[0].belge] + 3) + 0;
      z = this.sonuc?.[0] && this.t > 1.6 ? 3.6 : 10.8;
      if (!this.sonuc) { x = 0; z = 7; }
    } else { x = dx(39); z = dz(20); }
    const a = min(1, dt * 7);
    this.hareket = hypot(x - this.mx, z - this.mz) > 0.6;
    this.mx += (x - this.mx) * a; this.mz += (z - this.mz) * a;
  }
  morpik() { return { x: this.mx, y: UST + (this.mod === "ara" ? this.yuzey.yukseklik(this.mx, this.mz) * 0.6 : this.sevinc ? abs(sin(this.t * 6)) * 1.6 : 0), z: this.mz, yon: this.mod === "ara" ? 0.1 : -0.12, olcek: this.mod === "ara" && this.sonuc ? 1.25 : 1.7, yuruyor: this.hareket }; }
}

/* ---------- iletişim ---------- */
export class Iletisim extends Sahne {
  giris = "burgac";
  kamera = { gen: 34, der: 24, boyu: 1, sap: -0.2, egim: 0.95, hedef: [0, 0] };
  gun = { zemin: "#F6C9BF", yazi: "#3B1240", gok: "#FFF3EE", alt: "#C48AA8", gunes: "#FFD9B8", guc: 2.7, hemi: 1.6, yon: [-0.9, 0.6, 0.4] };
  imlec = 1;
  constructor(d) { super(d); this.yaz("tr"); this.yuzey.otur(); }
  yaz(dil) {
    this.yuzey.her((i, j) => (abs(dx(i)) > 16 || abs(dz(j)) > 11 ? null : [0, dama(i, j, "#FFE6DD", "#FBDCD2")]));
    const koy = (s, x0, y0) => [...s].forEach((h, n) => harf(h).forEach(([x, y]) => this.yuzey.koy(x0 + n * 6 + x, y0 + y, 1.1, "#C2386B")));
    if (dil === "tr") { koy("YAZ", 9, 5); koy("BANA", 9, 14); } else { koy("SAY", 9, 5); koy("HELLO", 8, 14); }
  }
  tikla(i, j, tahta) { tahta.vur(dx(i), dz(j), 1.5); }
  morpik() { return { x: 11.5, y: UST, z: -3.4, yon: -0.25, olcek: 1.55 }; }
}
