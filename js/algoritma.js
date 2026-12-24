// Ekrandan bağımsız hesaplar: labirent, yol bulma, XOX, yılan, öğrenen arabalar.
// Hiçbiri çizim bilmez; testler/test.mjs bunları tek başına dener.

/* ---------- labirent ---------- */

// Yığınla derinlik öncelikli üretim. 1 = duvar, 0 = yol. en ve boy tek sayı olmalı.
export function labirentUret(en, boy, r = Math.random) {
  const m = new Uint8Array(en * boy).fill(1);
  const yigin = [[1, 1]];
  m[en + 1] = 0;
  while (yigin.length) {
    const [x, y] = yigin[yigin.length - 1];
    const komsu = [[2, 0], [-2, 0], [0, 2], [0, -2]].filter(([a, b]) => {
      const nx = x + a, ny = y + b;
      return nx > 0 && ny > 0 && nx < en - 1 && ny < boy - 1 && m[ny * en + nx];
    });
    if (!komsu.length) { yigin.pop(); continue; }
    const [a, b] = komsu[Math.floor(r() * komsu.length)];
    m[(y + b / 2) * en + x + a / 2] = 0;
    m[(y + b) * en + x + a] = 0;
    yigin.push([x + a, y + b]);
  }
  // Birkaç duvarı açınca birden çok yol oluşur; algoritmalar arasındaki fark görünür.
  for (let k = 0; k < (en * boy) / 28; k++) {
    const x = 1 + Math.floor(r() * (en - 2)), y = 1 + Math.floor(r() * (boy - 2));
    if ((x + y) % 2) m[y * en + x] = 0;
  }
  return m;
}

// yontem: "astar" | "bfs" | "dfs". Bakılan kareleri sırasıyla ve bulunan yolu döndürür.
export function yolBul(m, en, boy, bas, son, yontem) {
  const g = new Map([[bas, 0]]), once = new Map(), kapali = new Set(), bakilan = [];
  let acik = [bas];
  const h = (k) => Math.abs((k % en) - (son % en)) + Math.abs(Math.floor(k / en) - Math.floor(son / en));
  while (acik.length) {
    let s = 0;
    if (yontem === "dfs") s = acik.length - 1;
    if (yontem === "astar") {
      for (let i = 1; i < acik.length; i++) {
        const f = g.get(acik[i]) + h(acik[i]), e = g.get(acik[s]) + h(acik[s]);
        if (f < e || (f === e && h(acik[i]) < h(acik[s]))) s = i;
      }
    }
    const k = acik.splice(s, 1)[0];
    if (kapali.has(k)) continue;
    kapali.add(k);
    bakilan.push(k);
    if (k === son) {
      const yol = [k];
      while (once.has(yol[0])) yol.unshift(once.get(yol[0]));
      return { bakilan, yol };
    }
    const x = k % en;
    for (const n of [x < en - 1 ? k + 1 : -1, x > 0 ? k - 1 : -1, k + en, k - en]) {
      if (n < 0 || n >= en * boy || m[n] || kapali.has(n)) continue;
      const yeni = g.get(k) + 1;
      if (yontem === "bfs" ? g.has(n) : yontem === "astar" && g.has(n) && g.get(n) <= yeni) continue;
      g.set(n, yeni);
      once.set(n, k);
      acik.push(n);
    }
  }
  return { bakilan, yol: [] };
}

/* ---------- XOX ---------- */

const SIRALAR = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
export const kazananSira = (t) => SIRALAR.find(([a, b, c]) => t[a] && t[a] === t[b] && t[a] === t[c]) || null;
export const doluMu = (t) => t.every(Boolean);

// Bilgisayar O, ziyaretçi X. Alfa-beta budamalı minimax; bakılan durum sayısını da verir.
export function enIyiHamle(t) {
  let sayac = 0;
  const ara = (oyuncu, derinlik, alfa, beta) => {
    sayac++;
    const k = kazananSira(t);
    if (k) return t[k[0]] === "O" ? 10 - derinlik : derinlik - 10;
    if (doluMu(t)) return 0;
    let en = oyuncu === "O" ? -99 : 99;
    for (let i = 0; i < 9; i++) {
      if (t[i]) continue;
      t[i] = oyuncu;
      const p = ara(oyuncu === "O" ? "X" : "O", derinlik + 1, alfa, beta);
      t[i] = null;
      if (oyuncu === "O") { en = Math.max(en, p); alfa = Math.max(alfa, p); }
      else { en = Math.min(en, p); beta = Math.min(beta, p); }
      if (beta <= alfa) break;
    }
    return en;
  };
  let hamle = -1, en = -99;
  for (let i = 0; i < 9; i++) {
    if (t[i]) continue;
    t[i] = "O";
    const p = ara("X", 1, en, 99);
    t[i] = null;
    if (p > en) { en = p; hamle = i; }
  }
  return { hamle, sayac };
}

/* ---------- yılan (oyun.py ile aynı kurallar) ---------- */

export class Yilan {
  constructor(boyut = 20, r = Math.random) {
    this.boyut = boyut;
    this.r = r;
    const o = boyut >> 1;
    this.govde = [[o, o], [o - 1, o], [o - 2, o]];
    this.yon = [1, 0];
    this.skor = 0;
    this.bitti = false;
    this.yemKoy();
  }
  uzerinde(x, y, kuyruksuz) {
    const n = this.govde.length - (kuyruksuz ? 1 : 0);
    for (let i = 0; i < n; i++) if (this.govde[i][0] === x && this.govde[i][1] === y) return true;
    return false;
  }
  yemKoy() {
    const bos = [];
    for (let y = 0; y < this.boyut; y++) for (let x = 0; x < this.boyut; x++) if (!this.uzerinde(x, y)) bos.push([x, y]);
    this.yem = bos.length ? bos[Math.floor(this.r() * bos.length)] : null;
    if (!this.yem) this.bitti = true;
  }
  tehlike([x, y]) {
    return x < 0 || y < 0 || x >= this.boyut || y >= this.boyut || this.uzerinde(x, y, true);
  }
  // Yılanın gördüğü 11 bilgi; Q tablosunun anahtarı.
  gorus() {
    const [bx, by] = this.govde[0], [x, y] = this.yon, [fx, fy] = this.yem || [bx, by];
    return [
      this.tehlike([bx + x, by + y]), this.tehlike([bx - y, by + x]), this.tehlike([bx + y, by - x]),
      y === -1, y === 1, x === -1, x === 1,
      fy < by, fy > by, fx < bx, fx > bx,
    ].map(Number).join("");
  }
  // karar: 0 sola dön, 1 düz git, 2 sağa dön
  hamle(karar) {
    const [x, y] = this.yon;
    if (karar === 0) this.yon = [y, -x];
    if (karar === 2) this.yon = [-y, x];
    const bas = [this.govde[0][0] + this.yon[0], this.govde[0][1] + this.yon[1]];
    const yedi = this.yem && bas[0] === this.yem[0] && bas[1] === this.yem[1];
    if (bas[0] < 0 || bas[1] < 0 || bas[0] >= this.boyut || bas[1] >= this.boyut || this.uzerinde(bas[0], bas[1], !yedi)) {
      this.bitti = true;
      return;
    }
    this.govde.unshift(bas);
    if (yedi) { this.skor++; this.yemKoy(); } else this.govde.pop();
  }
}

export function yilanKarari(beyin, durum) {
  const p = beyin[durum] || [0, 0, 0];
  return p.indexOf(Math.max(...p));
}

/* ---------- öğrenen arabalar ---------- */

// Kapalı pist: köşe noktalarından geçen yumuşak bir eğri.
export function pistKur(koseler, parca = 16) {
  const orta = [], n = koseler.length;
  for (let i = 0; i < n; i++) {
    const [a, b, c, d] = [-1, 0, 1, 2].map((k) => koseler[(i + k + n) % n]);
    for (let s = 0; s < parca; s++) {
      const t = s / parca;
      orta.push([0, 1].map((e) => 0.5 * (2 * b[e] + (c[e] - a[e]) * t + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * t * t
        + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * t * t * t)));
    }
  }
  return orta;
}
export function pisteUzaklik(orta, x, y) {
  let en = 1e9;
  for (const [a, b] of orta) en = Math.min(en, (a - x) ** 2 + (b - y) ** 2);
  return Math.sqrt(en);
}

const ACILAR = [-1.25, -0.6, 0, 0.6, 1.25];
const GEN = 70; // 6 giriş -> 6 ara -> 4 çıkış: (6+1)*6 + (6+1)*4

export class Okul {
  constructor(orta, yari, sayi = 40, r = Math.random) {
    Object.assign(this, { orta, yari, sayi, r });
    this.bastan();
  }
  bastan() {
    this.nesil = 1;
    this.rekor = 0;
    this.baslat(Array.from({ length: this.sayi }, () => this.rastgeleBeyin()));
  }
  gauss() { return Math.sqrt(-2 * Math.log(1 - this.r())) * Math.cos(2 * Math.PI * this.r()); }
  rastgeleBeyin() { return Float32Array.from({ length: GEN }, () => this.gauss()); }
  baslat(beyinler) {
    const [x, y] = this.orta[0], [x2, y2] = this.orta[2];
    this.sure = 0;
    this.arabalar = beyinler.map((beyin) => ({
      beyin, x, y, aci: Math.atan2(y2 - y, x2 - x), hiz: 0, sira: 0, yol: 0, enYol: 0, durgun: 0, canli: true,
    }));
  }
  yolda(x, y, sira) {
    let en = 1e9;
    const n = this.orta.length;
    for (let k = -14; k <= 14; k++) {
      const [a, b] = this.orta[(sira + k + n) % n];
      en = Math.min(en, (a - x) ** 2 + (b - y) ** 2);
    }
    return en < this.yari * this.yari;
  }
  dusun(a) {
    const g = [];
    for (const f of ACILAR) {
      let u = 0;
      const c = Math.cos(a.aci + f), s = Math.sin(a.aci + f);
      while (u < 7 && this.yolda(a.x + c * u, a.y + s * u, a.sira)) u += 0.35;
      g.push(u / 7);
    }
    g.push(a.hiz / 10);
    const b = a.beyin, ara = [], cikis = [];
    let k = 0;
    for (let i = 0; i < 6; i++) { let t = b[k++]; for (let j = 0; j < 6; j++) t += b[k++] * g[j]; ara.push(Math.tanh(t)); }
    for (let i = 0; i < 4; i++) { let t = b[k++]; for (let j = 0; j < 6; j++) t += b[k++] * ara[j]; cikis.push(t > 0); }
    return cikis; // sol, sağ, gaz, fren
  }
  adim(dt) {
    this.sure += dt;
    let canli = 0;
    const n = this.orta.length;
    for (const a of this.arabalar) {
      if (!a.canli) continue;
      const [sol, sag, gaz, fren] = this.dusun(a);
      a.hiz = Math.max(0, Math.min(10, a.hiz + ((gaz ? 9 : 0) - (fren ? 14 : 0) - 1.5) * dt));
      a.aci += ((sag ? 1 : 0) - (sol ? 1 : 0)) * 2.9 * dt * Math.min(1, a.hiz / 2.5);
      a.x += Math.cos(a.aci) * a.hiz * dt;
      a.y += Math.sin(a.aci) * a.hiz * dt;
      let en = 1e9, fark = 0;
      for (let k = -5; k <= 5; k++) {
        const [p, q] = this.orta[(a.sira + k + n) % n], u = (p - a.x) ** 2 + (q - a.y) ** 2;
        if (u < en) { en = u; fark = k; }
      }
      a.sira = (a.sira + fark + n) % n;
      a.yol += fark;
      if (a.yol > a.enYol) { a.enYol = a.yol; a.durgun = 0; } else a.durgun += dt;
      if (en > this.yari * this.yari || a.durgun > 1.6) a.canli = false; else canli++;
    }
    this.canli = canli;
    this.lider = this.arabalar.reduce((e, a) => (a.canli && (!e || !e.canli || a.yol > e.yol) ? a : e), this.lider && this.arabalar.includes(this.lider) ? this.lider : this.arabalar[0]);
    this.rekor = Math.max(this.rekor, this.lider.enYol / n);
    if (!canli || this.sure > 40) this.yeniNesil();
  }
  yeniNesil() {
    const s = [...this.arabalar].sort((a, b) => b.enYol - a.enYol);
    const sec = () => s[Math.min(...Array.from({ length: 4 }, () => Math.floor(this.r() * s.length)))].beyin;
    const yeni = [s[0].beyin, s[1].beyin, this.rastgeleBeyin(), this.rastgeleBeyin()];
    while (yeni.length < this.sayi) {
      const a = sec(), b = sec();
      yeni.push(a.map((v, i) => (this.r() < 0.5 ? v : b[i]) + (this.r() < 0.1 ? this.gauss() * 0.5 : 0)));
    }
    this.nesil++;
    this.baslat(yeni);
  }
}

export const PIST = pistKur([[6, 13], [8, 5.5], [16, 4], [22.5, 9], [29, 5], [37, 4.5], [40.5, 11], [35, 15.5], [38, 21.5], [30.5, 22.5], [24, 16.5], [17, 22], [9, 21.5]]);
export const PIST_YARI = 1.9;
