import * as T from "../kutuphane/three.js";
import { animate, stagger } from "../kutuphane/motion.js";
import { Tahta, Yuzey, EN, BOY, dx, dz } from "./tahta.js";
import { Morpik } from "./morpik.js";
import * as Sahneler from "./sahneler.js";
import { calistir, MorpikHatasi, KOLAY } from "./morpikdili.js";
import { ara, alinti, BELGELER, BOZUK_KOD } from "./asistan.js";
import { EN as INGILIZCE, DURUM } from "./ceviri.js";

const $ = (s, k = document) => k.querySelector(s), $$ = (s, k = document) => [...k.querySelectorAll(s)];
const kok = document.documentElement;
const azalt = matchMedia("(prefers-reduced-motion: reduce)").matches;
const bolumler = $$("section[data-sahne]");
const kis = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const kar = (a, b, g) => a + (b - a) * g;

/* ---------- dil ---------- */
const TURKCE = {};
$$("[data-i]").forEach((e) => (TURKCE[e.dataset.i] ??= e.innerHTML));
$$("[data-ia]").forEach((e) => (TURKCE[e.dataset.ia] ??= e.getAttribute("aria-label")));
let dil = "tr";
try { dil = localStorage.getItem("dil") || "tr"; } catch { /* gizli pencere */ }
const sonDurum = new Map();
function durumYaz(bolum, ad, v = {}) {
  sonDurum.set(bolum, [ad, v]);
  const e = $(".durum", bolum), f = DURUM[dil][ad];
  if (e && f) { const s = f(v); if (e.textContent !== s) e.textContent = s; }
}
function dilKur() {
  const s = dil === "tr" ? TURKCE : INGILIZCE;
  kok.lang = dil;
  $$("[data-i]").forEach((e) => (e.innerHTML = s[e.dataset.i]));
  $$("[data-ia]").forEach((e) => e.setAttribute("aria-label", s[e.dataset.ia]));
  const d = $("#dil");
  d.textContent = dil === "tr" ? "EN" : "TR";
  d.lang = dil === "tr" ? "en" : "tr";
  d.setAttribute("aria-label", dil === "tr" ? "EN, switch to English" : "TR, Türkçeye geç");
  sonDurum.forEach(([ad, v], b) => durumYaz(b, ad, v));
}
$("#dil").addEventListener("click", () => {
  dil = dil === "tr" ? "en" : "tr";
  try { localStorage.setItem("dil", dil); } catch { /* gizli pencere */ }
  dilKur();
  adimlariYaz();
  if (sahneler) { sahneler.at(-1).yaz(dil); klavyeYaz(); }
});

/* ---------- menü ---------- */
const menu = $("#menu"), menuDugme = $("#menu-dugme");
function menuAc(ac) {
  menu.hidden = !ac;
  menuDugme.setAttribute("aria-expanded", ac);
  if (ac && !azalt) {
    animate(menu, { opacity: [0, 1], scale: [0.92, 1] }, { type: "spring", stiffness: 520, damping: 32 });
    animate($$("a", menu), { opacity: [0, 1], x: [14, 0] }, { delay: stagger(0.025), duration: 0.25 });
  }
}
menuDugme.addEventListener("click", () => menuAc(menu.hidden));
menu.addEventListener("click", () => menuAc(false));
addEventListener("keydown", (e) => { if (e.key === "Escape" && !menu.hidden) { menuAc(false); menuDugme.focus(); } });
addEventListener("pointerdown", (e) => { if (!menu.hidden && !e.target.closest("header")) menuAc(false); });

const adimlar = $(".adimlar");
adimlar.innerHTML = bolumler.map((b) => `<a href="#${b.id}"></a>`).join("");
function adimlariYaz() { $$("a", adimlar).forEach((a, n) => a.setAttribute("aria-label", $("h1, h2", bolumler[n]).textContent)); }

/* ---------- bölümler arası atlama ----------
   Menüden uzak bir bölüme gidince aradaki sahneler gösterilmez; tahta doğrudan o sahneye dönüşür. */
let atlama = null; // { a, b, t, kaydir }
function git(id) {
  const n = bolumler.findIndex((b) => b.id === id);
  if (n < 0) return;
  history.pushState(null, "", "#" + id);
  if (!sahneler || azalt) { bolumler[n].scrollIntoView(); suanki = -1; }
  else if (atlama || n !== Math.round(yer)) atlama = { a: atlama ? atlama.b : Math.round(yer), b: n, t: 0, kaydir: true };
  if (!atlama) odakla(n);
}
// Klavye ve ekran okuyucu da yeni bölümden devam etsin.
function odakla(n) { bolumler[n].tabIndex = -1; bolumler[n].focus({ preventScroll: true }); }
document.addEventListener("click", (e) => {
  const l = e.target.closest('a[href^="#"]');
  if (l && !e.ctrlKey && !e.metaKey && !e.shiftKey) { e.preventDefault(); git(l.hash.slice(1)); }
});

/* ---------- 3B ---------- */
let cizer, sahneler = null;
try {
  cizer = new T.WebGLRenderer({ canvas: $("#tuval"), antialias: true, powerPreference: "high-performance" });
} catch { kok.classList.add("duz"); }

const dunya = new T.Scene();
dunya.background = new T.Color("#CDBDF5");
const goz = new T.PerspectiveCamera(24, 1, 1, 400);
const gunes = new T.DirectionalLight("#fff", 2.5), gok = new T.HemisphereLight("#fff", "#888", 1.6);
const morpik = new Morpik();
const imlec = { x: 0, z: 0, guc: 0, hedef: 0, ex: 0, ey: 0, px: 0, py: 0 };
let yer = 0; // tahtanın durduğu yer: 2,4 = üçüncü sahneden dördüncüye %40 geçilmiş. Kaydırmayı yumuşak izler.
let tahta, bos, golgeZemin, en = 1, boy = 1, dar = false, sinirlar = [], suanki = -1;

function kur() {
  const guclu = innerWidth > 900 && (navigator.hardwareConcurrency || 4) > 4;
  // Büyük ekranda çizilecek nokta sayısı sınırlı: zayıf ekran kartında da takılmasın.
  cizer.setPixelRatio(Math.min(devicePixelRatio, 2, Math.max(1, Math.sqrt(2.6e6 / (innerWidth * innerHeight)))));
  cizer.shadowMap.enabled = true;
  cizer.shadowMap.type = T.PCFShadowMap;
  gunes.castShadow = true;
  gunes.shadow.mapSize.setScalar(guclu ? 1536 : 1024);
  Object.assign(gunes.shadow.camera, { left: -29, right: 29, top: 29, bottom: -29, near: 1, far: 110 });
  gunes.shadow.bias = -0.0006;
  gunes.shadow.normalBias = 0.04;
  gunes.shadow.radius = 4;
  tahta = new Tahta(1);
  bos = new Yuzey();
  golgeZemin = new T.Mesh(new T.PlaneGeometry(260, 260).rotateX(-Math.PI / 2), new T.ShadowMaterial({ opacity: 0.2 }));
  golgeZemin.position.y = -0.49;
  golgeZemin.receiveShadow = true;
  dunya.add(gunes, gunes.target, gok, tahta.ag, golgeZemin, morpik.grup);
  sahneler = bolumler.map((b) => {
    const s = new Sahneler[b.dataset.sahne]((ad, v) => durumYaz(b, ad, v));
    s.bolum = b;
    s.vur = (x, z, guc) => tahta.vur(x, z, guc);
    b.style.setProperty("--yazi", s.gun.yazi);
    b.style.setProperty("--zemin", s.gun.zemin);
    b.style.color = s.gun.yazi;
    s.renkler = Object.fromEntries(["zemin", "gok", "alt", "gunes"].map((k) => [k, new T.Color(s.gun[k])]));
    dunya.add(s.grup);
    // Hareketi azalt açıkken sahneler durur; dolu bir an göstersin diye biraz ileri sarılır.
    if (azalt) for (let k = 0; k < 400; k++) { s.adim(1 / 60, k / 60); s.yuzey.yaklas(1 / 60); }
    return s;
  });
  if (dil === "en") sahneler.at(-1).yaz("en");
}
// Bütün sahneleri görünmeden bir kez çizer. Yoksa her sahne ilk göründüğü anda ekran kartına yüklenir ve geçiş takılır.
function isit() {
  const acilan = [];
  sahneler.forEach((s) => { s.grup.visible = true; s.grup.traverse((o) => { if (o.frustumCulled) { o.frustumCulled = false; acilan.push(o); } if (!o.visible) { o.visible = true; o.gizliydi = true; } }); });
  cizer.render(dunya, goz);
  acilan.forEach((o) => (o.frustumCulled = true));
  sahneler.forEach((s) => s.grup.traverse((o) => { if (o.gizliydi) { o.visible = false; delete o.gizliydi; } }));
}

function olc() {
  en = innerWidth; boy = innerHeight;
  dar = matchMedia("(max-width: 900px), (max-aspect-ratio: 1/1)").matches;
  cizer.setSize(en, boy, false);
  goz.aspect = en / boy;
  sinirlar = bolumler.map((b) => b.offsetTop);
}

// Sahnenin sığması için gereken uzaklık ve ekrandaki yeri.
function bakis(k) {
  const kisa = boy <= 740;
  const y = k.yer === "giris" ? (dar && boy <= 500 && en > boy ? [0.46, 0.12, 0.53, 0.86] : dar ? [0, 0.065, 1, kisa ? 0.38 : 0.42] : en < 1150 ? [0.345, 0.13, 0.62, 0.86] : [0.3, 0.13, 0.665, 0.86]) : dar ? [0, 0.07, 1, kisa ? 0.36 : 0.43] : [0.415, 0.04, 0.535, 0.92];
  const tv = Math.tan((goz.fov * Math.PI) / 360), c = Math.abs(Math.cos(k.sap)), s = Math.abs(Math.sin(k.sap));
  const g = k.gen * c + k.der * s, d = k.der * c + k.gen * s, yk = d * Math.sin(k.egim) + k.boyu * Math.cos(k.egim) + 2;
  const u = (dar ? 0.99 : 0.93) * Math.max((g + 1) / 2 / (tv * goz.aspect * y[2]), yk / 2 / (tv * y[3])) + (d / 2) * Math.cos(k.egim) * 0.9;
  return { u, ox: y[0] + y[2] / 2 - 0.5, oy: y[1] + y[3] / 2 - 0.5, sap: k.sap, egim: k.egim, hx: k.hedef[0], hz: k.hedef[1] };
}

// Kaydırma konumu: kaçıncı sahne (a) ve sonrakine ne kadar geçildi (g).
function konum() {
  const y = scrollY;
  let a = 0;
  while (a < sinirlar.length - 1 && y >= sinirlar[a + 1]) a++;
  const g = a < sinirlar.length - 1 ? kis((y - (sinirlar[a + 1] - boy * 0.95)) / (boy * 0.9)) : 0;
  return g >= 1 ? [a + 1, 0] : [a, g];
}

// Bu karede hangi iki sahne arasında, ne kadar ilerideyiz.
function an(dt) {
  if (atlama) {
    const j = atlama;
    j.t += dt / 1.5;
    if (j.kaydir && j.t > 0.14) { j.kaydir = false; scrollTo({ top: sinirlar[j.b], behavior: "instant" }); }
    if (j.t >= 1) { yer = j.b; atlama = null; if ("kaydir" in j) odakla(j.b); return [yer, yer, 0]; }
    return [j.a, j.b, j.t];
  }
  const [a, g] = konum(), hedef = a + g;
  if (azalt) { yer = Math.round(hedef); return [yer, yer, 0]; }
  if (Math.abs(hedef - yer) > 1.6) { atlama = { a: Math.round(yer), b: Math.round(hedef), t: 0 }; return [atlama.a, atlama.b, 0]; }
  yer += (hedef - yer) * (1 - Math.exp(-dt * 8));
  if (Math.abs(hedef - yer) < 0.0015) yer = hedef;
  const n = Math.floor(yer);
  return [n, Math.min(n + 1, sahneler.length - 1), yer - n];
}

const isin = new T.Raycaster(), duzlem = new T.Plane(new T.Vector3(0, 1, 0), -0.6), nokta = new T.Vector3(), fare = new T.Vector2();
function kareBul(cx, cy, s = sahneler[Math.round(yer)]) {
  fare.set((cx / en) * 2 - 1, 1 - (cy / boy) * 2);
  isin.setFromCamera(fare, goz);
  if (s.yuksek) { // yüksek sahnede ışını yukarıdan aşağı izle, ilk değdiği küpü bul
    const { origin: o, direction: d } = isin.ray;
    for (let u = (9 - o.y) / d.y; o.y + d.y * u > 0.6; u += 0.25) if (isin.ray.at(u, nokta).y < 0.47 + s.yuzey.yukseklik(nokta.x, nokta.z)) return nokta;
  }
  return isin.ray.intersectPlane(duzlem, nokta);
}
const bosluk = (e) => !e.target.closest?.("a, button, input, header, .icerik > *");
addEventListener("pointermove", (e) => {
  imlec.ex = e.clientX; imlec.ey = e.clientY;
  imlec.px = e.clientX / en - 0.5; imlec.py = e.clientY / boy - 0.5;
  imlec.hedef = e.pointerType === "mouse" && bosluk(e) ? 1 : 0;
}, { passive: true });
document.addEventListener("pointerleave", () => (imlec.hedef = 0));
addEventListener("click", (e) => {
  if (!sahneler || !bosluk(e) || e.detail === 0) return;
  const p = kareBul(e.clientX, e.clientY);
  if (!p || atlama) return;
  const s = sahneler[Math.round(yer)], m = morpik.grup.position;
  s.serbest = true;
  if (Math.hypot(p.x - m.x, p.z - m.z + 1) < 2.2 * morpik.grup.scale.x) { morpik.basik = 1; tahta.vur(m.x, m.z, 1); return; }
  const i = Math.round(p.x + (EN - 1) / 2), j = Math.round(p.z + (BOY - 1) / 2);
  if (s.ustunde) { if (s.ustunde(i, j) >= 0) { // parmakla gelme olmaz: dokununca önce ad görünür, sonra gidilir
    const id = s.seciliId;
    if (e.pointerType !== "touch") return git(id);
    s.sec(id); setTimeout(() => { s.sec(""); git(id); }, 700);
  } else tahta.vur(p.x, p.z, 1.5); }
  else s.tikla(i, j, tahta);
});

let havada = false, once = 0, zaman = 0, acilis = azalt ? 1 : 0, agir = 0, elSahne = null;
const bk = {}, sonSap = { x: 0, y: 0 };
function kare(simdi) {
  requestAnimationFrame(kare);
  const ham = (simdi - once) / 1000, dt = Math.min(ham, 0.05);
  once = simdi; zaman += dt;
  const [a, b, g] = an(dt), A = sahneler[a], B = sahneler[b];
  const yumus = g * g * (3 - 2 * g), yakin = g > 0.5 ? B : A, kavis = Math.sin(g * Math.PI);

  sahneler.forEach((s) => {
    const v = s === A ? kis(1 - g * 2.6) : s === B ? kis(g * 2.6 - 1.6) : 0;
    const acik = s === A || (s === B && g > 0);
    s.grup.visible = v > 0.001;
    if (v > 0) s.grup.scale.set(1, Math.max(v, 0.001), 1);
    if (!acik) { s.acik = false; return; }
    if (!s.acik) { s.acik = true; s.gir?.(); }
    if (!azalt || s.serbest) s.adim(dt, zaman);
    s.yuzey.yaklas(dt);
  });

  // Morpik: sahnedeki yeri, geçişte zıplayarak bir sonrakine.
  const pa = A.morpik(zaman, dt), pb = g > 0 ? B.morpik(zaman, dt) : pa;
  const poz = g > 0 ? {
    x: kar(pa.x, pb.x, yumus), z: kar(pa.z, pb.z, yumus), y: kar(pa.y, pb.y, yumus) + kavis * 9,
    yon: kar(pa.yon, pb.yon, yumus) + yumus * Math.PI * 2 * (b % 2 ? 1 : -1), olcek: kar(pa.olcek, pb.olcek, yumus), yuruyor: true, tac: g > 0.5 ? pb.tac : pa.tac,
  } : pa;
  // Açılış: Morpik düşer, düştüğü yerden isim fışkırır.
  if (acilis < 1) {
    acilis = Math.min(1, acilis + dt / 2.5);
    const d = kis(acilis / 0.24);
    poz.y += (1 - d * d) * 26;
    if (d === 1 && !kur.dustu) { kur.dustu = true; morpik.basik = 1; }
  }
  // Yeni sahneye inince tahtayı sarsar.
  if (havada && g === 0 && !azalt) { morpik.basik = 0.8; tahta.vur(poz.x, poz.z, 0.9); }
  havada = g > 0.6;
  morpik.koy(poz, zaman, dt);

  imlec.guc += ((azalt || g > 0.05 ? 0 : imlec.hedef * yakin.imlec) - imlec.guc) * Math.min(1, dt * 7);
  if (imlec.guc > 0.01) { const p = kareBul(imlec.ex, imlec.ey); if (p) { imlec.x = p.x; imlec.z = p.z; } }
  if (g === 0 && A.ustunde && imlec.hedef) { const p = kareBul(imlec.ex, imlec.ey); if (p) A.ustunde(Math.round(p.x + (EN - 1) / 2), Math.round(p.z + (BOY - 1) / 2)); }
  if (acilis < 1) tahta.ciz(bos, A.yuzey, kis((acilis - 0.22) / 0.78), poz, imlec, dt);
  else tahta.ciz(A.yuzey, B.yuzey, g, poz, imlec, dt, B.giris);

  // ışık ve gökyüzü
  const r = (k, hedef) => hedef.copy(A.renkler[k]).lerp(B.renkler[k], yumus);
  r("zemin", dunya.background); r("gok", gok.color); r("alt", gok.groundColor); r("gunes", gunes.color);
  gok.intensity = kar(A.gun.hemi, B.gun.hemi, yumus);
  gunes.intensity = kar(A.gun.guc, B.gun.guc, yumus);
  gunes.position.set(...A.gun.yon.map((v, n) => kar(v, B.gun.yon[n], yumus))).normalize().multiplyScalar(52);
  golgeZemin.material.opacity = 0.2;

  // kamera
  const ka = bakis(A.kamera), kb = bakis(B.kamera);
  for (const k in ka) bk[k] = kar(ka[k], kb[k], yumus);
  // Geçişte yazılar yokken tahta ekranın ortasına gelip büyür, kamera yana savrulur; sonra yeni sahneye oturur.
  const savrul = kavis * kavis;
  bk.ox *= 1 - savrul * 0.92;
  bk.oy *= 1 - savrul * 0.8;
  bk.u *= dar ? 1 + savrul * 0.1 : 1 - savrul * 0.14;
  bk.sap += savrul * 0.42 * (b % 2 ? 1 : -1);
  bk.egim -= savrul * 0.2;
  const par = azalt || dar ? 0 : 1;
  sonSap.x += (imlec.px * par - sonSap.x) * Math.min(1, dt * 4);
  sonSap.y += (imlec.py * par - sonSap.y) * Math.min(1, dt * 4);
  const sap = bk.sap + sonSap.x * 0.14, egim = bk.egim + sonSap.y * 0.09;
  goz.position.set(bk.hx + Math.sin(sap) * Math.cos(egim) * bk.u, Math.sin(egim) * bk.u, bk.hz + Math.cos(sap) * Math.cos(egim) * bk.u);
  goz.lookAt(bk.hx, 0, bk.hz);
  goz.setViewOffset(en, boy, -bk.ox * en, -bk.oy * boy, en, boy);
  cizer.render(dunya, goz);

  // Yazılar geçişte söner; üst çubukla ve tahtayla üst üste binmez.
  sahneler.forEach((s) => {
    const st = s.bolum.style, v = s === A ? kis(1 - g * (atlama ? 8 : 4)) : s === B ? (g > 0 ? kis(g * 3.6 - 2.6) : 1) : 0;
    if (s.gor === v) return;
    s.gor = v;
    st.setProperty("--gor", v);
    st.setProperty("--yonu", s === B && s !== A ? 1 : -1);
    st.visibility = v === 0 ? "hidden" : "";
  });
  const simdiki = sahneler.indexOf(yakin);
  if (simdiki !== suanki) {
    suanki = simdiki;
    kok.classList.toggle("basta", simdiki === 0);
    kok.style.setProperty("--yazi", yakin.gun.yazi);
    kok.style.setProperty("--zemin", yakin.gun.zemin);
    $("meta[name=theme-color]").content = yakin.gun.zemin;
    $$("a", adimlar).forEach((e, n) => (n === suanki ? e.setAttribute("aria-current", "true") : e.removeAttribute("aria-current")));
  }
  tabelaKoy(g === 0 && A.tabelalar ? A : null);
  const el = (yakin instanceof Sahneler.Xox || yakin.ustunde) && imlec.hedef > 0;
  if (el !== elSahne) document.body.classList.toggle("imlec-el", (elSahne = el));

  // Kare hızı düşük kalırsa çözünürlüğü kıs.
  agir = ham > 0.022 && ham < 0.2 ? agir + 1 : Math.max(0, agir - 0.5);
  if (agir > 50 && g === 0 && cizer.getPixelRatio() > 1) { cizer.setPixelRatio(Math.max(1, cizer.getPixelRatio() - 0.4)); olc(); agir = 0; }
}

/* ---------- girişte üstüne gelinen binanın adı ---------- */
const tabela = $("#tabelalar"), tabelalar = $$("a, span", tabela), ey = new T.Vector3();
function tabelaKoy(s) {
  // hidden değil: baştan yerleşmiş dursun, ilk göründüğü anda sayfa takılmasın
  if (tabela.inert !== !s) tabela.inert = !s;
  if (!s) return;
  s.tabelalar.forEach((k, n) => {
    ey.set(k.x, k.y, k.z).project(goz);
    const y = `translate(${(((ey.x + 1) / 2) * en).toFixed(1)}px, ${(((1 - ey.y) / 2) * boy).toFixed(1)}px) translate(-50%, -50%)`, e = tabelalar[n];
    if (e.dataset.y !== y) e.style.transform = e.dataset.y = y;
    e.classList.toggle("acik", s.secili === k.n);
  });
}
// Klavyeyle gezince de bina yükselir, adı çıkar.
for (const [olay, ac] of [["focusin", 1], ["focusout", 0]])
  tabela.addEventListener(olay, (e) => { const l = e.target.closest("a"); if (sahneler && l) sahneler[0].sec(ac ? l.hash.slice(1) : ""); });

/* ---------- düğmeler ---------- */
const bul = (ad) => sahneler.find((s) => s instanceof Sahneler[ad]);
const sec = (d) => $$("button", d.parentElement).forEach((b) => b.setAttribute("aria-pressed", b === d));
const degistir = (d) => { const v = d.getAttribute("aria-pressed") !== "true"; d.setAttribute("aria-pressed", v); return v; };
const ISLER = {
  yontem(d) { sec(d); const s = bul("Labirent"); s.yontem = d.dataset.d; s.coz(); return s; },
  labirentYeni() { const s = bul("Labirent"); s.yeni(); return s; },
  xoxYeni() { const s = bul("Xox"); s.sifirla(); return s; },
  arabaHiz(d) { const s = bul("Araba"); s.hiz = degistir(d) ? 8 : 2; return s; },
  arabaBastan() { const s = bul("Araba"); s.bastan(); return s; },
  yilanHiz(d) { const s = bul("YilanSahne"); s.hiz = degistir(d) ? 5 : 1; return s; },
  kapanSira() { const s = bul("Kapan"); $(".durum", s.bolum).ariaLive = "polite"; s.sira(); return s; },
  mod(d) { sec(d); $("#sor-formu").hidden = d.dataset.d !== "ara"; $("#tamir").hidden = d.dataset.d === "ara"; return d.dataset.d === "ara" ? aramayaDon() : tamirBaslat(); },
  soruSor(d) { $("#soru").value = d.textContent; return soruSor(d.textContent); },
  tamirBaslat, izinVer: () => tamirBitir(true), reddet: () => tamirBitir(false),
  ornek(d) { sec(d); $("#kod").value = KOLAY[d.dataset.d]; return kodCalistir(d.dataset.d); },
  kodDurdur() { kodBitir("durdu"); return bul("Dil"); },
};
document.addEventListener("click", (e) => {
  const d = e.target.closest("[data-is]");
  if (d && sahneler) ISLER[d.dataset.is](d).serbest = true;
});

/* ---------- Morpik dili ---------- */
let program = null; // çalışan program; sor komutunda cevap bekler
const cikti = $("#cikti"), cevapFormu = $("#cevap-formu"), kodFormu = $("#kod-formu");
function ciktiYaz(yazi, sinif) {
  const p = document.createElement("div");
  p.textContent = yazi;
  if (sinif) p.className = sinif;
  cikti.append(p);
  while (cikti.childElementCount > 200) cikti.firstChild.remove();
  cikti.scrollTop = cikti.scrollHeight;
}
function kodBitir(ad, v) {
  program = null;
  cevapFormu.hidden = true; kodFormu.hidden = false;
  durumYaz(bul("Dil").bolum, ad, v);
}
function kodYurut(cevap) {
  const s = bul("Dil"), p = program;
  try {
    for (let r = p.next(cevap); ; r = p.next()) {
      if (r.done) return kodBitir(kolay ? "kolay_" + kolay : "tamam");
      if ("yaz" in r.value) { ciktiYaz(r.value.yaz); s.ekle(r.value.yaz, "cikti"); continue; }
      const soru = r.value.sor || "?";
      ciktiYaz(soru, "soru"); s.ekle(soru, "soru");
      $("#cevap-soru").textContent = soru;
      cevapFormu.hidden = false; kodFormu.hidden = true;
      $("#cevap").value = "";
      $("#cevap").focus({ preventScroll: true });
      return durumYaz(s.bolum, "cevapBekliyor");
    }
  } catch (h) {
    if (!(h instanceof MorpikHatasi)) throw h;
    s.ekle(dil === "tr" ? "Hata!" : "Error!", "hata");
    kodBitir("kodHatasi", { satir: h.satir, mesaj: h.message });
  }
}
let kolay = null; // çalışan hazır örnek; bitince ne yaptığı bir cümleyle anlatılır
function kodCalistir(ornek = null) {
  const s = bul("Dil");
  kolay = ornek;
  s.serbest = true;
  s.temizle();
  cikti.textContent = "";
  program = calistir($("#kod").value);
  kodYurut();
  return s;
}
kodFormu.addEventListener("submit", (e) => { e.preventDefault(); if (sahneler) kodCalistir(); });
$("#kod").addEventListener("keydown", (e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); kodFormu.requestSubmit(); } });
$("#kod").addEventListener("input", () => $$("[data-is=ornek]").forEach((b) => b.setAttribute("aria-pressed", false)));
cevapFormu.addEventListener("submit", (e) => { e.preventDefault(); if (!program) return; const c = $("#cevap").value; ciktiYaz(c, "cevap"); kodYurut(c); });

/* ---------- Morpik AI ---------- */
function soruSor(soru) {
  const s = bul("Yapay"), r = ara(soru);
  s.serbest = true;
  durumYaz(s.bolum, "bakiyor");
  s.sor(r, () => r[0] ? durumYaz(s.bolum, "buldu", { dosya: BELGELER[r[0].belge].ad, alinti: alinti(r[0].metin, soru) }) : durumYaz(s.bolum, "bulamadi"));
  return s;
}
$("#sor-formu").addEventListener("submit", (e) => { e.preventDefault(); const v = $("#soru").value.trim(); if (sahneler && v) soruSor(v); });
let tamirSaat = 0;
function tamirAdim(n) { bul("Yapay").tamir(n); durumYaz(bul("Yapay").bolum, "tamir" + n, BOZUK_KOD); }
const onayAc = (ac) => { $("#onay").hidden = !ac; $("[data-is=tamirBaslat]").hidden = ac; };
function aramayaDon() { clearTimeout(tamirSaat); const s = bul("Yapay"); s.arayaDon(); durumYaz(s.bolum, "bosta"); return s; }
function tamirBaslat() {
  clearTimeout(tamirSaat);
  onayAc(false);
  const sure = [1300, 1900, 2300];
  const sonraki = (n) => { tamirAdim(n); if (n < 3) tamirSaat = setTimeout(() => sonraki(n + 1), sure[n]); else onayAc(true); };
  sonraki(0);
  return bul("Yapay");
}
function tamirBitir(izin) {
  onayAc(false);
  if (izin) { tamirAdim(4); tamirSaat = setTimeout(() => durumYaz(bul("Yapay").bolum, "tamirGecti", BOZUK_KOD), 2200); }
  else durumYaz(bul("Yapay").bolum, "tamirRet");
  return bul("Yapay");
}

const klavye = $(".klavye");
klavye.innerHTML = Array.from({ length: 9 }, (_, n) => `<button type="button" data-kare="${n}"></button>`).join("");
function klavyeYaz() {
  const t = bul("Xox").t;
  $$("button", klavye).forEach((b, n) => { b.textContent = t[n] || ""; b.setAttribute("aria-label", DURUM[dil].kare({ satir: Math.floor(n / 3) + 1, sutun: (n % 3) + 1, tas: t[n] })); });
}
klavye.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) { const s = bul("Xox"); s.serbest = true; s.oyna(+b.dataset.kare); } });
new MutationObserver(() => sahneler && klavyeYaz()).observe($("#xox .durum"), { childList: true });

if (cizer) {
  kur();
  olc();
  addEventListener("resize", olc);
  document.fonts?.ready.then(olc);
  klavyeYaz();
  // Önce programlar arka planda hazırlanır (sayfa bu sırada donmaz), sonra açılış başlar.
  cizer.setClearColor(sahneler[0].renkler.zemin); cizer.clear();
  cizer.compileAsync(dunya, goz).catch(() => {}).then(() => { isit(); requestAnimationFrame((t) => { once = t; kare(t); }); });
}
$("#kod").value = KOLAY.selam;
dilKur();
durumYaz($("#dil-sahne"), "kolay_selam");
adimlariYaz();
if (sahneler && location.hash) { const n = bolumler.findIndex((b) => "#" + b.id === location.hash); if (n > 0) { bolumler[n].scrollIntoView({ behavior: "instant" }); yer = n; acilis = 1; } }
