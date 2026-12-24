// Sitenin tek tahtası: 45 x 27 küp. Her sahne bu küplere yükseklik ve renk verir;
// sahneler arasında küpler dalga dalga takla atıp yeni sahneye dönüşür.
import * as T from "../kutuphane/three.js";

export const EN = 45, BOY = 27, N = EN * BOY, UST = 0.47;
export const dx = (i) => i - (EN - 1) / 2, dz = (j) => j - (BOY - 1) / 2;

const onbellek = new Map();
export function renk(hex) {
  let r = onbellek.get(hex);
  if (!r) { const c = new T.Color(hex); onbellek.set(hex, (r = [c.r, c.g, c.b])); }
  return r;
}

// Bir sahnenin tahtadaki hali. koy() hedefi verir, yaklas() ona doğru yumuşakça gider.
export class Yuzey {
  constructor() {
    this.h = new Float32Array(N); this.g = new Float32Array(N); this.c = new Float32Array(N * 3);
    this.hh = new Float32Array(N); this.hg = new Float32Array(N); this.hc = new Float32Array(N * 3);
  }
  koy(i, j, h, hex) {
    if (i < 0 || j < 0 || i >= EN || j >= BOY) return;
    const k = j * EN + i, r = renk(hex);
    this.hh[k] = h; this.hg[k] = 1;
    this.hc[k * 3] = r[0]; this.hc[k * 3 + 1] = r[1]; this.hc[k * 3 + 2] = r[2];
  }
  her(f) { for (let j = 0; j < BOY; j++) for (let i = 0; i < EN; i++) { const s = f(i, j); if (s) this.koy(i, j, s[0], s[1]); else this.hg[j * EN + i] = 0; } }
  otur() { this.h.set(this.hh); this.g.set(this.hg); this.c.set(this.hc); }
  yaklas(dt, hiz = 13) {
    const a = 1 - Math.exp(-dt * hiz);
    for (let k = 0; k < N; k++) { this.h[k] += (this.hh[k] - this.h[k]) * a; this.g[k] += (this.hg[k] - this.g[k]) * a; }
    for (let k = 0; k < N * 3; k++) this.c[k] += (this.hc[k] - this.c[k]) * a;
  }
  yukseklik(x, z) {
    const i = Math.round(x + (EN - 1) / 2), j = Math.round(z + (BOY - 1) / 2);
    return i < 0 || j < 0 || i >= EN || j >= BOY ? 0 : this.h[j * EN + i];
  }
}

export class Tahta {
  constructor(incelik) {
    const geo = new T.RoundedBoxGeometry(0.95, 0.95, 0.95, incelik, 0.09);
    this.ah = new T.InstancedBufferAttribute(new Float32Array(N), 1).setUsage(T.DynamicDrawUsage);
    geo.setAttribute("ah", this.ah);
    // Küpün yalnız üst yarısı yükselir; kenar yuvarlağı bozulmaz.
    const uzat = (s) => {
      s.vertexShader = "attribute float ah;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nif (position.y > 0.0) transformed.y += ah;");
    };
    const mal = new T.MeshStandardMaterial({ roughness: 0.62 });
    mal.onBeforeCompile = uzat;
    const golge = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
    golge.onBeforeCompile = uzat;
    this.ag = new T.InstancedMesh(geo, mal, N);
    this.ag.customDepthMaterial = golge;
    this.ag.castShadow = this.ag.receiveShadow = true;
    this.ag.frustumCulled = false;
    this.ag.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.ag.instanceColor = new T.InstancedBufferAttribute(new Float32Array(N * 3), 3).setUsage(T.DynamicDrawUsage);
    this.ton = Float32Array.from({ length: N }, (_, k) => 0.965 + (((k * 7919) % 97) / 97) * 0.07);
    this.dalgalar = [];
  }
  vur(x, z, guc = 1) { this.dalgalar.push({ x, z, guc, t: 0 }); if (this.dalgalar.length > 5) this.dalgalar.shift(); }

  // a'dan b'ye g (0-1) kadar geçilmiş hali çizer. tur: GECISLER'deki geçişlerden biri.
  ciz(a, b, g, kaynak, imlec, dt, tur = "dalga") {
    const m = this.ag.instanceMatrix.array, c = this.ag.instanceColor.array, ah = this.ah.array, { yay, gec, hal } = GECISLER[tur];
    this.dalgalar = this.dalgalar.filter((d) => (d.t += dt) < 1.6);
    for (let k = 0; k < N; k++) {
      const i = k % EN, j = (k / EN) | 0, x = dx(i), z = dz(j);
      const t = g <= 0 ? 0 : g >= 1 ? 1 : Math.max(0, Math.min(1, g * (1 + yay) - gec(x, z, k, kaynak) * yay));
      P.x = P.y = P.z = P.rx = P.rz = 0; P.s = 1;
      // orta: geçişin tam ortasında 1. Küp o an düzdür; renk ve yükseklik orada değişir.
      const e = t * t * (3 - 2 * t), orta = 1 - Math.abs(1 - 2 * e), w = Math.max(0, Math.min(1, (e - 0.42) / 0.16));
      if (t > 0 && t < 1) hal(P, e, orta, x, z, k, kaynak);
      const s = Math.max((a.g[k] + (b.g[k] - a.g[k]) * w) * P.s, 1e-4);
      let h = (a.h[k] + (b.h[k] - a.h[k]) * w) * (1 - orta), kalk = P.y;
      if (imlec.guc > 0.01) h += imlec.guc * Math.exp(-((x - imlec.x) ** 2 + (z - imlec.z) ** 2) / 5);
      for (const d of this.dalgalar) {
        const u = Math.hypot(x - d.x, z - d.z) - d.t * 21;
        kalk += d.guc * Math.exp(-u * u / 3) * (1 - d.t / 1.6);
      }
      const ca = Math.cos(P.rx) * s, sa = Math.sin(P.rx) * s, cc = Math.cos(P.rz), sc = Math.sin(P.rz), o = k * 16;
      m[o] = cc * s; m[o + 1] = sc * s; m[o + 2] = 0;
      m[o + 4] = -ca * sc; m[o + 5] = ca * cc; m[o + 6] = sa;
      m[o + 8] = sa * sc; m[o + 9] = -sa * cc; m[o + 10] = ca;
      m[o + 3] = m[o + 7] = m[o + 11] = 0;
      m[o + 12] = x + P.x; m[o + 13] = kalk - (1 - s) * 0.5; m[o + 14] = z + P.z; m[o + 15] = 1;
      ah[k] = Math.max(-0.8, h);
      const n = this.ton[k], q = k * 3;
      for (let r = 0; r < 3; r++) c[q + r] = (a.c[q + r] + (b.c[q + r] - a.c[q + r]) * w) * n;
    }
    this.ag.instanceMatrix.needsUpdate = this.ag.instanceColor.needsUpdate = this.ah.needsUpdate = true;
  }
}

/* ---------- geçişler ----------
   Her sahneye kendi geçişiyle girilir (sahneler.js'te "gecis").
   yay: dalganın yayılma payı. gec: küpün sırası (0 ilk, 1 son). hal: küpün o anki duruşu;
   e = 0'dan 1'e ilerleme, orta = ortada 1. Dönüşler ortada çeyrek tur olur, sonra kalan çeyrek döner. */
const P = { x: 0, y: 0, z: 0, rx: 0, rz: 0, s: 1 };
const { sin, cos, hypot, min, abs, PI } = Math;
const zar = Float32Array.from({ length: N }, (_, k) => { const v = sin(k * 78.233 + 4.1) * 43758.5453; return v - Math.floor(v); });
const ceyrek = (e) => (e < 0.5 ? e : e - 1) * PI;
export const GECISLER = {
  // Morpik'in durduğu yerden halka halka takla
  dalga: { yay: 1.5, gec: (x, z, k, m) => min(1, hypot(x - m.x, z - m.z) / 36), hal(p, e, o) { p.rx = ceyrek(e); p.y = sin(PI * e) * 2.6; p.s = 1 - o * 0.18; } },
  // Soldan sağa devrilen domino sırası
  domino: { yay: 2.4, gec: (x, z) => (x + 22) / 44 * 0.9 + (z + 13) / 26 * 0.1, hal(p, e, o) { p.rz = -ceyrek(e); p.y = sin(PI * e) * 1.7; p.x = sin(PI * e) * 0.9; } },
  // Eski sahne aşağı dökülür, yenisi gökten yağar
  yagmur: { yay: 1.1, gec: (x, z, k) => zar[k] * 0.75 + (z + 13) / 104, hal(p, e, o, x, z, k) {
    const f = 1 - o;
    if (e < 0.5) { p.y = -(1 - f) * (1 - f) * 15; } else p.y = (1 - f) * (1 - f) * (17 + zar[k] * 8);
    p.s = min(1, f * 3.2); p.rx = (1 - f) * (zar[k] - 0.5) * 3;
  } },
  // Bütün tahta ortasından burularak yükselir ve geri sarılır
  burgac: { yay: 0.8, gec: (x, z) => 1 - min(1, hypot(x, z) / 26), hal(p, e, o, x, z) {
    const a = o * o * 2.1, ca = cos(a) * (1 - o * 0.35), sa = sin(a) * (1 - o * 0.35);
    p.x = x * ca - z * sa - x; p.z = x * sa + z * ca - z;
    p.y = o * (9 - hypot(x, z) * 0.28); p.rx = ceyrek(e); p.s = 1 - o * 0.35;
  } },
  // Şeritler dokuma tezgâhı gibi ters yönlere kayar
  tezgah: { yay: 0.9, gec: (x, z) => abs(z) / 14, hal(p, e, o, x, z, k) {
    const yon = ((k / EN) | 0) % 2 ? 1 : -1, f = o * o;
    p.x = yon * f * 30 * (e < 0.5 ? 1 : -1); p.y = yon > 0 ? sin(PI * e) * 1.6 : 0; p.s = min(1, (1 - o) * 4);
  } },
  // Morpik'in yanından dışarı saçılır, havada dönüp yerine iner
  patlama: { yay: 0.7, gec: (x, z, k, m) => min(1, hypot(x - m.x, z - m.z) / 40), hal(p, e, o, x, z, k, m) {
    const u = hypot(x - m.x, z - m.z) + 1, f = sin(PI * e);
    p.x = ((x - m.x) / u) * f * (3 + zar[k] * 5); p.z = ((z - m.z) / u) * f * (3 + zar[k] * 5);
    p.y = f * (2 + zar[k] * 9); p.rx = ceyrek(e) * (zar[k] > 0.5 ? 1 : 3); p.rz = f * (zar[k] - 0.5) * 2; p.s = 1 - o * 0.3;
  } },
  // Satır satır yazar gibi: soldan sağa, yukarıdan aşağıya
  daktilo: { yay: 5, gec: (x, z) => ((z + 13) * 45 + x + 22) / N, hal(p, e, o) { p.rx = -ceyrek(e); p.y = sin(PI * e) * 3.4; p.s = 1 - o * 0.25; } },
  // Kenarlardan ortaya kapanan, ortadan açılan perde
  perde: { yay: 1.8, gec: (x) => 1 - abs(x) / 22, hal(p, e, o, x) { p.rz = ceyrek(e) * (x < 0 ? 1 : -1); p.y = sin(PI * e) * 4.5; p.s = 1 - o * 0.2; } },
};

// [x, y, z, en, yükseklik, derinlik, renk] kutularından tek parça model.
const kutuMal = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 });
export function kutuGeo(liste) {
  return T.mergeGeometries(liste.map(([x, y, z, e, yk, d, r]) => {
    const g = new T.BoxGeometry(e, yk, d).translate(x, y, z), n = g.attributes.position.count, k = renk(r), c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.set(k, i * 3);
    g.setAttribute("color", new T.BufferAttribute(c, 3));
    return g;
  }));
}
export function kutular(liste) {
  const m = new T.Mesh(kutuGeo(liste), kutuMal);
  m.castShadow = m.receiveShadow = true;
  return m;
}
export function kopyalar(liste, sayi) {
  const m = new T.InstancedMesh(kutuGeo(liste), kutuMal, sayi);
  m.castShadow = true;
  m.frustumCulled = false;
  return m;
}
