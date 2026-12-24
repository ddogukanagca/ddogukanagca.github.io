// Morpik'in küpten hali. Çizimi projelerdeki 16x13 piksel Morpik ile aynıdır.
import * as T from "../kutuphane/three.js";
import { TEMEL } from "./morpik-piksel.js";
import { kutuGeo, kutular } from "./tahta.js";

const degis = (o) => TEMEL.map((s, k) => o[k] || s);
const KARELER = {
  dur: TEMEL,
  adim: degis({ 11: ".ODODO....ODODO.", 12: ".OOOOO....OOOOO." }),
  kirp: degis({ 5: "..O##########O..", 6: ".O##########" + "##O.", 7: "O#O#PPP##PPP#O#O" }),
};
const RENK = { O: "#2A1240", "#": "#8A4FD6", H: "#B98AF0", D: "#6A35A8", W: "#FFFFFF", P: "#1A0E2B", M: "#1A0E2B" };
const P = 0.25; // bir pikselin küp boyu

function model(satirlar) {
  const l = [];
  satirlar.forEach((s, y) => [...s].forEach((c, x) => {
    if (c === ".") return;
    const kulak = y < 3, bacak = y > 10, kol = x < 3 || x > 12;
    let d = c === "O" ? (kulak ? 1.6 : 3) : kulak ? 2.4 : bacak ? 3.6 : kol ? 3 : 5.4;
    if ("WPM".includes(c)) d = 5.7;
    l.push([(x - 7.5) * P, (12.5 - y) * P, 0, P, P, d * P, RENK[c]]);
  }));
  return kutuGeo(l);
}

export class Morpik {
  constructor() {
    this.grup = new T.Group();
    this.govde = new T.Group();
    this.grup.add(this.govde);
    const mal = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 });
    this.kareler = {};
    for (const ad in KARELER) {
      const m = new T.Mesh(model(KARELER[ad]), mal);
      m.castShadow = true;
      this.kareler[ad] = m;
      this.govde.add(m);
    }
    const S = "#F2B632";
    this.tac = kutular([[0, 0, 0, 2, 0.3, 1.2, S], [-0.85, 0.35, 0, 0.3, 0.45, 1.2, S], [0, 0.4, 0, 0.3, 0.6, 1.2, S], [0.85, 0.35, 0, 0.3, 0.45, 1.2, S], [0, 0.05, 0.62, 0.3, 0.25, 0.1, "#D83A4A"]]);
    this.tac.position.y = 2.72;
    this.govde.add(this.tac);
    this.basik = 0;
  }
  // d: {x, y, z, yon, olcek, yuruyor, tac}
  koy(d, t, dt) {
    this.grup.position.set(d.x, d.y, d.z);
    // Kamera yukarıdan baktığı için hafifçe arkaya yaslanır, yüzü ve ayakları görünür.
    this.grup.rotation.set(-0.5, d.yon || 0, 0, "YXZ");
    this.grup.scale.setScalar(d.olcek);
    const kare = d.yuruyor && Math.floor(t * 7) % 2 ? "adim" : t % 3.6 < 0.14 ? "kirp" : "dur";
    for (const ad in this.kareler) this.kareler[ad].visible = ad === kare;
    this.tac.visible = !!d.tac;
    this.basik *= Math.exp(-dt * 7);
    const nefes = Math.sin(t * 2.4) * 0.012 - this.basik * 0.35 * Math.cos((1 - this.basik) * 9);
    this.govde.scale.set(1 - nefes * 0.6, 1 + nefes, 1 - nefes * 0.6);
  }
}
