/* =========================================================
   CELESTRA — 3D Studio (Three.js)
   A cut-away room with parametric false-ceiling models.
   ========================================================= */
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

const D = window.CELESTRA, App = window.App;
const $ = (s) => document.querySelector(s);
const $$ = (s) => Array.from(document.querySelectorAll(s));

const view = $("#studioView");
const isMobile = window.matchMedia("(max-width: 720px)").matches;

/* ---------- renderer / scene ---------- */
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobile ? 1.5 : 1.75));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = false;
view.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color("#141417");

const camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 100);
camera.position.set(5.4, 0.55, 6.0);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 2.0, 0);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.enablePan = false;
controls.enableZoom = true;
controls.zoomSpeed = 0.7;
controls.rotateSpeed = 0.7;
controls.minDistance = 0.4;
controls.maxDistance = 13;
controls.minPolarAngle = 0.95;   // camera is also height-clamped in the loop
controls.maxPolarAngle = 2.5;
controls.autoRotate = false;     // the visitor is always in control
controls.update();

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), 0.55, 0.55, 0.88);
composer.addPass(bloom);
composer.addPass(new OutputPass());

/* ---------- rooms ----------
   Six room types, each with its own size, finishes and furniture.
   Built on first use, then kept and shown/hidden. */
const RH = 3.2;
let RW = 8, RD = 6;
const ROOMS = {
  living:     { w: 8,   d: 6,   name: "Living room" },
  bedroom:    { w: 6.4, d: 5.2, name: "Bedroom" },
  dining:     { w: 6.4, d: 5,   name: "Dining" },
  kitchen:    { w: 5.2, d: 4.2, name: "Kitchen" },
  bathroom:   { w: 3.8, d: 3.2, name: "Bathroom" },
  commercial: { w: 9,   d: 7,   name: "Office" },
};

function canvasTex(w, h, draw, repeat) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}
function rnd(seed) { let a = seed; return () => { a = (a * 16807) % 2147483647; return a / 2147483647; }; }
function woodFloorTex(repeat) {
  const r = rnd(9);
  return canvasTex(1024, 1024, (c, w, h) => {
    const pw = w / 8;
    for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++) {
      const y = j * (h / 3) - (i % 2) * (h / 6), tone = 0.85 + r() * 0.25;
      c.fillStyle = `rgb(${Math.round(122 * tone)},${Math.round(88 * tone)},${Math.round(60 * tone)})`;
      c.fillRect(i * pw, y, pw, h / 3 + 2); c.fillRect(i * pw, y + h, pw, h / 3 + 2);
      c.strokeStyle = "rgba(0,0,0,0.25)"; c.lineWidth = 2; c.strokeRect(i * pw, y, pw, h / 3);
      c.strokeStyle = "rgba(60,35,20,0.18)"; c.lineWidth = 1;
      for (let g = 0; g < 6; g++) { c.beginPath(); const gx = i * pw + r() * pw; c.moveTo(gx, y); c.bezierCurveTo(gx + 8, y + 60, gx - 8, y + 140, gx + 4, y + h / 3); c.stroke(); }
    }
  }, repeat);
}
// tiles: colours, grout, cols x rows per texture, optional marble veins
function tileTex(base, grout, cols, rows, repeat, veins) {
  const r = rnd(cols * 31 + rows);
  return canvasTex(1024, 1024, (c, w, h) => {
    const tw = w / cols, th = h / rows;
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const k = 0.975 + r() * 0.035;
      const [R, G, B] = Ceil.color.hexToRgb(base);
      c.fillStyle = `rgb(${R * k | 0},${G * k | 0},${B * k | 0})`;
      c.fillRect(i * tw, j * th, tw, th);
      if (veins) {
        c.strokeStyle = veins; c.lineWidth = 1.2;
        for (let v = 0; v < 3; v++) {
          c.beginPath(); let x = i * tw + r() * tw, y = j * th;
          c.moveTo(x, y);
          for (let s = 0; s < 6; s++) { x += (r() - 0.5) * tw * 0.4; y += th / 6; c.lineTo(x, y); }
          c.stroke();
        }
      }
    }
    c.strokeStyle = grout; c.lineWidth = 4;
    for (let i = 0; i <= cols; i++) { c.beginPath(); c.moveTo(i * tw, 0); c.lineTo(i * tw, h); c.stroke(); }
    for (let j = 0; j <= rows; j++) { c.beginPath(); c.moveTo(0, j * th); c.lineTo(w, j * th); c.stroke(); }
  }, repeat);
}
function stoneTex() {
  const r = rnd(5);
  return canvasTex(1024, 256, (c, w, h) => {
    c.fillStyle = "#eeebe6"; c.fillRect(0, 0, w, h);
    c.strokeStyle = "rgba(120,115,110,0.25)"; c.lineWidth = 1.5;
    for (let v = 0; v < 10; v++) { c.beginPath(); let x = r() * w, y = 0; c.moveTo(x, y); while (y < h) { x += (r() - 0.4) * 40; y += 20; c.lineTo(x, y); } c.stroke(); }
  });
}
function carpetTex(repeat) {
  const r = rnd(3);
  return canvasTex(512, 512, (c, w, h) => {
    c.fillStyle = "#5d6166"; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) { c.fillStyle = r() > 0.5 ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.08)"; c.fillRect(r() * w, r() * h, 2, 2); }
    c.strokeStyle = "rgba(0,0,0,0.25)"; c.lineWidth = 3; c.strokeRect(0, 0, w, h);
  }, repeat);
}
const artTex = canvasTex(512, 340, (c, w, h) => {
  const g = c.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, "#c8a96a"); g.addColorStop(0.5, "#b5654a"); g.addColorStop(1, "#2f5d62");
  c.fillStyle = "#1e2326"; c.fillRect(0, 0, w, h);
  c.fillStyle = g; c.fillRect(24, 24, w - 48, h - 48);
  c.strokeStyle = "rgba(255,255,255,.5)"; c.lineWidth = 3;
  c.beginPath(); c.arc(w * 0.6, h * 0.45, 70, 0, Math.PI * 2); c.stroke();
});

// materials shared across rooms (some are changed by lighting / colours)
const slabMat = new THREE.MeshStandardMaterial({ color: "#f3efe6", roughness: 0.9, side: THREE.BackSide });
const winGlass = new THREE.MeshStandardMaterial({ color: "#000", emissive: new THREE.Color("#dfeaf5"), emissiveIntensity: 1.2 });
const shadeMat = new THREE.MeshStandardMaterial({ color: "#f3e8d6", emissive: new THREE.Color("#ffcf8a"), emissiveIntensity: 0, roughness: 0.8 });
const darkWood = new THREE.MeshStandardMaterial({ color: "#2a2522", roughness: 0.5 });
const mat = (color, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.8 }, o));
const MM = {
  frame: mat("#f6f3ee", { roughness: 0.4 }), skirt: mat("#f4efe6", { roughness: 0.6 }), curtain: mat("#bfae92", { roughness: 1 }),
  sofa: mat("#4f5d63", { roughness: 0.9 }), sofa2: mat("#5c6b72", { roughness: 0.9 }), gold: mat("#c8a96a", { roughness: 0.35, metalness: 0.7 }),
  chrome: mat("#d9dde0", { roughness: 0.15, metalness: 0.95 }), black: mat("#121213", { roughness: 0.3, metalness: 0.3 }),
  white: mat("#f7f6f2", { roughness: 0.25 }), ceramic: mat("#fbfbfa", { roughness: 0.12 }),
  oak: mat("#a77d55", { roughness: 0.6 }), walnut: mat("#6b4a33", { roughness: 0.55 }), linen: mat("#e9e3d8", { roughness: 1 }),
  fabric: mat("#cbb79c", { roughness: 1 }), leaf: mat("#3f5a44", { flatShading: true }), pot: mat("#d4ccbf"),
  rug: mat("#cbbba3", { roughness: 1 }), cabinet: mat("#2f3b3a", { roughness: 0.45 }), screen: mat("#0d1117", { emissive: new THREE.Color("#25425f"), emissiveIntensity: 0.6 }),
  glass: new THREE.MeshStandardMaterial({ color: "#cfe3ea", transparent: true, opacity: 0.2, roughness: 0.05, metalness: 0.2, side: THREE.DoubleSide }),
  mirror: mat("#9fb0ba", { roughness: 0.1, metalness: 0.25, emissive: new THREE.Color("#5d6b74"), emissiveIntensity: 0.35 }), mirrorGlow: new THREE.MeshStandardMaterial({ color: "#000", emissive: new THREE.Color("#fff1d6"), emissiveIntensity: 1.4 }),
  art: new THREE.MeshStandardMaterial({ map: artTex, roughness: 0.6 }),
};
const wallM = (color, map) => new THREE.MeshStandardMaterial({ color, map: map || null, roughness: 0.95, side: THREE.BackSide });

let roomGroup = null;
const roomCache = {};
let roomType = "living";
let lampPos = [3.0, 1.7, -2.4];

function makeRoom(type) {
  const { w: W, d: Dd } = ROOMS[type];
  const g = new THREE.Group();
  const add = (geo, m, x, y, z, parent = g) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); parent.add(o); return o; };
  const box = (w, h, d, m, x, y, z) => add(new THREE.BoxGeometry(w, h, d), m, x, y, z);
  const back = -Dd / 2, left = -W / 2, right = W / 2;
  let walls, floor;
  const F = { lamp: null };

  // ----- finishes -----
  if (type === "bathroom") {
    const wt = tileTex("#e9e6e1", "#d4d0c9", 2, 4, null, "rgba(150,140,130,0.22)");
    const tex = (r) => { const t = wt.clone(); t.needsUpdate = true; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(r, RH / 2.4); return t; };
    walls = [wallM("#ffffff", tex(Dd / 1.2)), wallM("#ffffff", tex(Dd / 1.2)), wallM("#ffffff", tex(W / 1.2)), wallM("#ffffff", tex(W / 1.2))];
    floor = new THREE.MeshStandardMaterial({ map: tileTex("#4b4d50", "#2f3033", 2, 2, [W / 1.2, Dd / 1.2]), roughness: 0.35, side: THREE.BackSide });
  } else if (type === "kitchen") {
    walls = [wallM("#ece8e1"), wallM("#ece8e1"), wallM("#ece8e1"), wallM("#e6e1d8")];
    floor = new THREE.MeshStandardMaterial({ map: tileTex("#d8d4cd", "#bdb8b0", 2, 2, [W / 1.2, Dd / 1.2]), roughness: 0.4, side: THREE.BackSide });
  } else if (type === "commercial") {
    walls = [wallM("#e9e9e6"), wallM("#e9e9e6"), wallM("#e9e9e6"), wallM("#dcdcd8")];
    floor = new THREE.MeshStandardMaterial({ map: carpetTex([W / 1, Dd / 1]), roughness: 1, side: THREE.BackSide });
  } else {
    const accent = { living: "#e4dccd", bedroom: "#c9b9a6", dining: "#6b7a6c" }[type];
    walls = [wallM("#d9cfbe"), wallM("#d9cfbe"), wallM("#e4dccd"), wallM(accent)];
    floor = new THREE.MeshStandardMaterial({ map: woodFloorTex([W / 4, Dd / 4]), roughness: 0.55, side: THREE.BackSide });
  }
  // BoxGeometry faces: +x, -x, +y (ceiling slab), -y (floor), +z (front), -z (back)
  const shell = new THREE.Mesh(new THREE.BoxGeometry(W, RH, Dd), [walls[0], walls[1], slabMat, floor, walls[2], walls[3]]);
  shell.position.y = RH / 2; g.add(shell);
  if (type !== "bathroom") {
    [[0, back + 0.01, W, 0], [left + 0.01, 0, Dd, Math.PI / 2], [right - 0.01, 0, Dd, Math.PI / 2], [0, Dd / 2 - 0.01, W, 0]].forEach(([x, z, len, ry]) => {
      box(len, 0.1, 0.02, MM.skirt, x, 0.05, z).rotation.y = ry;
    });
  }

  // ----- window helper: on the back wall (x = centre) or left wall (z = centre) -----
  function windowAt(wall, c, y, w, h, curtains = true) {
    const pane = add(new THREE.PlaneGeometry(w, h), winGlass, 0, y, 0);
    const holder = new THREE.Group(); g.add(holder); holder.add(pane);
    const bars = [[0, h / 2, w + 0.1, 0.06], [0, -h / 2, w + 0.1, 0.06], [-w / 2, 0, 0.06, h + 0.06], [w / 2, 0, 0.06, h + 0.06], [0, 0, 0.04, h]];
    bars.forEach(([x, yy, bw, bh]) => { const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.05), MM.frame); m.position.set(x, y + yy, 0.01); holder.add(m); });
    if (curtains) [-w / 2 - 0.35, w / 2 + 0.35].forEach((x) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.5, RH - 0.6, 0.08), MM.curtain); m.position.set(x, (RH - 0.6) / 2 + 0.05, 0.08); holder.add(m); });
    if (wall === "back") holder.position.set(c, 0, back + 0.02);
    else { holder.position.set(left + 0.02, 0, c); holder.rotation.y = Math.PI / 2; }
  }
  function plant(x, z, s = 1) {
    add(new THREE.CylinderGeometry(0.22 * s, 0.17 * s, 0.45 * s, 24), MM.pot, x, 0.23 * s, z);
    for (let i = 0; i < 6; i++) add(new THREE.IcosahedronGeometry((0.28 - i * 0.02) * s, 0), MM.leaf, x + Math.sin(i * 2) * 0.12 * s, (0.65 + i * 0.17) * s, z + Math.cos(i * 2) * 0.12 * s).rotation.set(i, i * 2, 0);
  }
  function rug(x, z, w, d, m = MM.rug) { add(new THREE.PlaneGeometry(w, d), m, x, 0.005, z).rotation.x = -Math.PI / 2; }
  function art(wall, c, y, w, h) {
    const a = add(new THREE.PlaneGeometry(w, h), MM.art, 0, y, 0);
    if (wall === "left") { a.position.set(left + 0.02, y, c); a.rotation.y = Math.PI / 2; }
    else if (wall === "right") { a.position.set(right - 0.02, y, c); a.rotation.y = -Math.PI / 2; }
    else a.position.set(c, y, back + 0.02);
  }
  function chair(x, z, ry, m = MM.fabric) {
    const c = new THREE.Group(); g.add(c); c.position.set(x, 0, z); c.rotation.y = ry;
    const p = (geo, mm, a, b, d) => { const o = new THREE.Mesh(geo, mm); o.position.set(a, b, d); c.add(o); };
    p(new THREE.BoxGeometry(0.46, 0.06, 0.46), m, 0, 0.46, 0);
    p(new THREE.BoxGeometry(0.46, 0.5, 0.05), m, 0, 0.74, -0.21);
    [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]].forEach(([a, b]) => p(new THREE.CylinderGeometry(0.018, 0.018, 0.45, 8), darkWood, a, 0.22, b));
  }

  // ----- furniture per room -----
  if (type === "living") {
    windowAt("back", -1.4, 1.6, 2.6, 1.7);
    art("left", 0.6, 1.7, 1.6, 1.05);
    box(3.2, 0.45, 0.95, MM.sofa2, 0.6, 0.32, -2.2); box(3.2, 0.6, 0.25, MM.sofa, 0.6, 0.75, -2.6);
    box(0.25, 0.65, 0.95, MM.sofa, -1.0, 0.42, -2.2); box(0.25, 0.65, 0.95, MM.sofa, 2.2, 0.42, -2.2);
    box(0.45, 0.4, 0.12, mat("#c8a96a"), -0.4, 0.72, -2.4).rotation.z = 0.1;
    box(0.45, 0.4, 0.12, mat("#e5cfc4"), 1.7, 0.72, -2.4).rotation.z = -0.1;
    rug(0.6, -0.6, 3.6, 2.4);
    add(new THREE.CylinderGeometry(0.6, 0.6, 0.05, 48), darkWood, 0.6, 0.42, -0.6);
    add(new THREE.CylinderGeometry(0.05, 0.05, 0.4, 12), MM.gold, 0.6, 0.2, -0.6);
    add(new THREE.CylinderGeometry(0.28, 0.4, 0.04, 32), MM.gold, 0.6, 0.02, -0.6);
    plant(-2.0, -2.4);
    add(new THREE.CylinderGeometry(0.02, 0.02, 1.6, 8), darkWood, 3.0, 0.8, -2.4);
    add(new THREE.CylinderGeometry(0.18, 0.26, 0.32, 24, 1, true), shadeMat, 3.0, 1.65, -2.4);
    F.lamp = [3.0, 1.7, -2.4];
    box(0.45, 0.45, 2.4, darkWood, right - 0.25, 0.25, 0.4);
    box(0.05, 0.9, 1.6, MM.black, right - 0.05, 1.35, 0.4);
  } else if (type === "bedroom") {
    windowAt("left", 0.2, 1.6, 1.8, 1.5);
    box(2.3, 1.25, 0.1, mat("#8c7a68", { roughness: 1 }), 0, 0.62, back + 0.06);       // headboard
    box(2.05, 0.32, 2.15, mat("#6b5545", { roughness: 0.6 }), 0, 0.18, back + 1.2);     // bed base
    box(1.95, 0.24, 2.05, MM.linen, 0, 0.46, back + 1.2);                                // mattress
    box(1.98, 0.07, 1.35, mat("#b9a48c", { roughness: 1 }), 0, 0.61, back + 1.55);       // duvet
    box(0.62, 0.16, 0.36, MM.white, -0.42, 0.66, back + 0.38); box(0.62, 0.16, 0.36, MM.white, 0.42, 0.66, back + 0.38);
    [-1.45, 1.45].forEach((x) => {
      box(0.5, 0.5, 0.45, MM.walnut, x, 0.25, back + 0.3);
      add(new THREE.CylinderGeometry(0.05, 0.08, 0.3, 16), MM.gold, x, 0.65, back + 0.3);
      add(new THREE.CylinderGeometry(0.14, 0.18, 0.22, 24, 1, true), shadeMat, x, 0.9, back + 0.3);
    });
    F.lamp = [1.45, 1.0, back + 0.4];
    rug(0, back + 2.6, 2.8, 1.6, mat("#d9cbb8", { roughness: 1 }));
    box(0.62, 2.4, 2.2, mat("#ddd1bf", { roughness: 0.5 }), right - 0.31, 1.2, 0.6);   // wardrobe
    [-0.55, 0, 0.55].forEach((dz) => box(0.01, 2.3, 0.01, darkWood, right - 0.62, 1.2, 0.6 + dz));
    box(0.02, 0.3, 0.02, MM.gold, right - 0.63, 1.2, 0.5); box(0.02, 0.3, 0.02, MM.gold, right - 0.63, 1.2, 0.7);
    plant(left + 0.45, back + 0.45, 0.8);
  } else if (type === "dining") {
    windowAt("left", 0, 1.6, 2.0, 1.6);
    art("back", 0, 1.75, 1.5, 0.95);
    box(2.2, 0.06, 1.05, MM.walnut, 0, 0.75, 0.2);
    [[-1, -0.42], [1, -0.42], [-1, 0.42], [1, 0.42]].forEach(([x, z]) => box(0.06, 0.72, 0.06, MM.walnut, x, 0.36, 0.2 + z));
    [-0.6, 0.6].forEach((x) => { chair(x, 0.2 - 0.75, 0); chair(x, 0.2 + 0.75, Math.PI); });
    chair(-1.4, 0.2, Math.PI / 2); chair(1.4, 0.2, -Math.PI / 2);
    box(1.9, 0.8, 0.45, darkWood, 0, 0.4, back + 0.25);                                   // sideboard
    add(new THREE.CylinderGeometry(0.08, 0.12, 0.35, 24), MM.ceramic, -0.5, 0.98, back + 0.25);
    box(0.3, 0.05, 0.2, MM.gold, 0.5, 0.83, back + 0.25);
    add(new THREE.CylinderGeometry(0.2, 0.2, 0.03, 32), MM.ceramic, 0, 0.8, 0.2);
    rug(0, 0.2, 3.4, 2.4, mat("#b9ab95", { roughness: 1 }));
    plant(right - 0.45, back + 0.45);
    F.lamp = null;
  } else if (type === "kitchen") {
    const stone = new THREE.MeshStandardMaterial({ map: stoneTex(), roughness: 0.25 });
    windowAt("back", 0.4, 1.65, 1.2, 0.9, false);
    // backsplash
    const bs = tileTex("#f3f1ec", "#d8d4cc", 8, 4, [W / 1.6, 1]);
    add(new THREE.PlaneGeometry(W - 0.02, 0.6), new THREE.MeshStandardMaterial({ map: bs, roughness: 0.2 }), 0, 1.2, back + 0.015);
    const runL = W - 0.95;                                                                  // back run, fridge at right
    box(runL, 0.86, 0.6, MM.cabinet, left + runL / 2, 0.43, back + 0.3);
    box(runL + 0.02, 0.04, 0.63, stone, left + runL / 2, 0.88, back + 0.31);
    for (let x = left + 0.5; x < left + runL; x += 0.6) box(0.005, 0.8, 0.005, MM.black, x, 0.45, back + 0.605);
    box(0.7, 0.05, 0.42, MM.chrome, 0.4, 0.89, back + 0.3);                                // sink
    add(new THREE.CylinderGeometry(0.015, 0.015, 0.35, 8), MM.chrome, 0.4, 1.06, back + 0.1);
    // left run with hob
    const sideL = Dd - 1.6;
    box(0.6, 0.86, sideL, MM.cabinet, left + 0.3, 0.43, back + 0.6 + sideL / 2);
    box(0.63, 0.04, sideL, stone, left + 0.31, 0.88, back + 0.6 + sideL / 2);
    box(0.5, 0.01, 0.6, MM.black, left + 0.3, 0.905, back + 1.3);
    // uppers either side of the window, and a hood over the hob
    const wl = -0.4, wr = 1.2, fr = right - 0.9;                                             // window edges, fridge
    box(wl - left, 0.7, 0.35, MM.white, (left + wl) / 2, 2.05, back + 0.18);
    if (fr - wr > 0.2) box(fr - wr, 0.7, 0.35, MM.white, (wr + fr) / 2, 2.05, back + 0.18);
    box(0.5, 0.5, 0.45, MM.chrome, left + 0.3, 1.9, back + 1.3);
    // fridge
    box(0.82, 1.95, 0.7, MM.chrome, right - 0.45, 0.975, back + 0.36);
    box(0.01, 1.8, 0.02, MM.black, right - 0.45, 0.98, back + 0.72);
    // island + stools
    box(1.7, 0.86, 0.8, MM.oak, 0.5, 0.43, 0.35);
    box(1.8, 0.04, 0.9, stone, 0.5, 0.88, 0.35);
    [0, 0.9].forEach((x) => { add(new THREE.CylinderGeometry(0.18, 0.18, 0.05, 24), MM.black, x, 0.68, 1.15); add(new THREE.CylinderGeometry(0.025, 0.025, 0.66, 8), MM.chrome, x, 0.33, 1.15); });
    add(new THREE.CylinderGeometry(0.1, 0.1, 0.18, 16), mat("#b5654a"), 0.9, 0.99, 0.3);

    F.lamp = null;
  } else if (type === "bathroom") {
    windowAt("back", 1.15, 2.3, 0.7, 0.45, false);
    // vanity + basin + mirror
    box(1.2, 0.5, 0.5, MM.oak, -0.55, 0.6, back + 0.25);
    box(1.24, 0.04, 0.52, MM.white, -0.55, 0.87, back + 0.26);
    add(new THREE.CylinderGeometry(0.22, 0.17, 0.14, 32), MM.ceramic, -0.55, 0.95, back + 0.28);
    add(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 8), MM.chrome, -0.55, 1.0, back + 0.07);
    box(0.95, 0.8, 0.02, MM.mirror, -0.55, 1.6, back + 0.02);
    box(1.0, 0.02, 0.02, MM.mirrorGlow, -0.55, 2.01, back + 0.03); box(1.0, 0.02, 0.02, MM.mirrorGlow, -0.55, 1.19, back + 0.03);
    // WC on the left wall
    box(0.38, 0.4, 0.55, MM.ceramic, left + 0.35, 0.2, 0.15);
    box(0.4, 0.05, 0.5, MM.ceramic, left + 0.38, 0.42, 0.15);
    box(0.18, 0.55, 0.42, MM.ceramic, left + 0.1, 0.65, 0.15);
    // shower zone on the right with glass screen
    const sx = right - 0.55;
    box(1.1, 0.04, 1.2, mat("#9a9c9f", { roughness: 0.4 }), sx, 0.02, back + 0.6);
    const glass = add(new THREE.PlaneGeometry(1.2, 2.0), MM.glass, sx - 0.55, 1.05, back + 0.6); glass.rotation.y = Math.PI / 2;
    box(0.02, 0.02, 0.3, MM.chrome, sx, 2.05, back + 0.17);
    add(new THREE.CylinderGeometry(0.11, 0.11, 0.015, 24), MM.chrome, sx, 2.04, back + 0.32);
    add(new THREE.CylinderGeometry(0.012, 0.012, 1.0, 8), MM.chrome, right - 0.05, 1.5, back + 0.17);
    // towel rail & towel, bath mat, plant
    box(0.6, 0.02, 0.02, MM.chrome, 0.55, 1.2, back + 0.04);
    box(0.4, 0.5, 0.03, mat("#e5cfc4", { roughness: 1 }), 0.55, 0.98, back + 0.06);
    rug(-0.55, back + 0.85, 0.8, 0.5, mat("#d9cbb8", { roughness: 1 }));
    plant(left + 0.3, back + 0.3, 0.55);
    F.lamp = null;
  } else if (type === "commercial") {
    windowAt("back", 0, 1.7, 5.4, 1.6, false);
    const deskM = MM.white;
    [-2.6, 0, 2.6].forEach((x) => [-1.4, 0.9].forEach((z) => {
      box(1.5, 0.04, 0.75, deskM, x, 0.74, z);
      [[-0.7, -0.33], [0.7, -0.33], [-0.7, 0.33], [0.7, 0.33]].forEach(([a, b]) => box(0.04, 0.72, 0.04, MM.black, x + a, 0.36, z + b));
      box(0.6, 0.36, 0.03, MM.screen, x, 1.02, z - 0.25);
      box(0.06, 0.15, 0.06, MM.black, x, 0.83, z - 0.25);
      chair(x, z + 0.6, Math.PI, MM.black);
    }));
    box(0.4, 2.0, 2.4, MM.oak, left + 0.2, 1.0, 0);                                        // shelving
    [0.5, 1.0, 1.5].forEach((y) => box(0.38, 0.03, 2.36, MM.white, left + 0.21, y, 0));
    plant(right - 0.5, back + 0.5); plant(left + 0.5, Dd / 2 - 0.6);
    F.lamp = null;
  }
  g.userData.lamp = F.lamp;
  return g;
}

function setRoom(type) {
  if (!ROOMS[type]) type = "living";
  roomType = type;
  RW = ROOMS[type].w; RD = ROOMS[type].d;
  if (!roomCache[type]) { roomCache[type] = makeRoom(type); scene.add(roomCache[type]); }
  Object.entries(roomCache).forEach(([k, g]) => (g.visible = k === type));
  roomGroup = roomCache[type];
  lampPos = roomGroup.userData.lamp;
}

/* ---------- lights ---------- */
const hemi = new THREE.HemisphereLight("#fff6ea", "#d9cbb5", 1.1);
const amb = new THREE.AmbientLight("#fff4e6", 0.35);
scene.add(amb);
scene.add(hemi);
const sun = new THREE.DirectionalLight("#fff2dc", 1.6);
sun.position.set(-2, 4, -8);
scene.add(sun);
const fill = new THREE.PointLight("#ffe2b8", 0, 6, 2);
fill.position.set(3.0, 1.7, -2.4);
scene.add(fill);
const POOL = 8;          // 5 for LED/strip lights, 3 for spotlights
const pool = [];
for (let i = 0; i < POOL; i++) {
  const l = new THREE.PointLight("#ffc874", 0, 4.5, 2);
  scene.add(l); pool.push(l);
}

/* ---------- materials for the ceiling ---------- */
const M = {
  base: new THREE.MeshStandardMaterial({ color: "#f3efe6", roughness: 0.88 }),
  accent: new THREE.MeshStandardMaterial({ color: "#c8a96a", roughness: 0.55, metalness: 0.1 }),
  inner: new THREE.MeshStandardMaterial({ color: "#e8dcc4", roughness: 0.9, side: THREE.DoubleSide }),
  led: new THREE.MeshStandardMaterial({ color: "#000", emissive: new THREE.Color("#ffc874"), emissiveIntensity: 3 }),
  spot: new THREE.MeshStandardMaterial({ color: "#000", emissive: new THREE.Color("#fff1d6"), emissiveIntensity: 2.4 }),
  trim: new THREE.MeshStandardMaterial({ color: "#c8a96a", roughness: 0.3, metalness: 0.8 }),
  metal: new THREE.MeshStandardMaterial({ color: "#9aa0a6", roughness: 0.3, metalness: 0.85 }),
};

/* ---------- ceiling builders ---------- */
let ceiling = new THREE.Group();
scene.add(ceiling);
let lightSpots = [];     // LED / cove / strip light positions
let spotSpots = [];      // spotlight positions

function box(g, w, h, d, mat, x, y, z) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); g.add(m); return m; }

function frame(g, b, drop, mat = M.base) {
  const y = RH - drop / 2, iw = RW - 2 * b, id = RD - 2 * b;
  box(g, RW, drop, b, mat, 0, y, -RD / 2 + b / 2);
  box(g, RW, drop, b, mat, 0, y, RD / 2 - b / 2);
  box(g, b, drop, id, mat, -RW / 2 + b / 2, y, 0);
  box(g, b, drop, id, mat, RW / 2 - b / 2, y, 0);
  return { iw, id };
}
function ledRect(g, iw, id, y, t = 0.035) {
  box(g, iw, t, t, M.led, 0, y, -id / 2 + t);
  box(g, iw, t, t, M.led, 0, y, id / 2 - t);
  box(g, t, t, id, M.led, -iw / 2 + t, y, 0);
  box(g, t, t, id, M.led, iw / 2 - t, y, 0);
  const k = K(); lightSpots.push([0, y - 0.5, -id / 2 + 0.6 * k], [0, y - 0.5, id / 2 - 0.6 * k], [-iw / 2 + 0.6 * k, y - 0.5, 0], [iw / 2 - 0.6 * k, y - 0.5, 0]);
}
function spot(g, x, y, z) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.02, 20), M.spot);
  m.position.set(x, y, z); g.add(m);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.012, 8, 24), M.trim);
  ring.rotation.x = Math.PI / 2; ring.position.set(x, y - 0.005, z); g.add(ring);
}
// ceiling details are designed for the 8 x 6 m living room; these scale them to other rooms
const K = () => Math.min(1, Math.min(RW, RD) / 6);
const SX = (x) => (x * RW) / 8, SZ = (z) => (z * RD) / 6;
function spotsOnFrame(g, b, drop) {
  const y = RH - drop - 0.006, n = Math.max(2, Math.round(RW / 1.6)), m = Math.max(1, Math.round(RD / 2));
  for (let i = 0; i < n; i++) {
    const x = -RW / 2 + b + ((RW - 2 * b) * (i + 0.5)) / n;
    spot(g, x, y, -RD / 2 + b / 2); spot(g, x, y, RD / 2 - b / 2);
  }
  for (let i = 0; i < m; i++) {
    const z = -RD / 2 + b + ((RD - 2 * b) * (i + 0.5)) / m;
    spot(g, -RW / 2 + b / 2, y, z); spot(g, RW / 2 - b / 2, y, z);
  }
  spotSpots.push([-RW / 4, y - 1.1, -RD / 2 + b / 2 + 0.3], [RW / 4, y - 1.1, -RD / 2 + b / 2 + 0.3], [0, y - 1.1, RD / 2 - b / 2 - 0.3]);
}
function texturedSlab(g, iw, id, design, y = RH - 0.004) {
  const { tex } = Ceil.renderTexture(design, 1024, 768);
  const t = new THREE.CanvasTexture(tex);
  t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(iw, id), new THREE.MeshStandardMaterial({ map: t, roughness: 0.85 }));
  m.rotation.x = Math.PI / 2;
  m.position.y = y; g.add(m);
  return m;
}

const B = {};
B.tray = (g) => { const b = 1.0 * K(); const { iw, id } = frame(g, b, 0.3); ledRect(g, iw, id, RH - 0.06); spotsOnFrame(g, b, 0.3); };
B.double = (g) => {
  const b1 = 0.75 * K();
  const { iw, id } = frame(g, b1, 0.38);
  ledRect(g, iw, id, RH - 0.06);
  const g2 = new THREE.Group();
  const b2 = 0.55 * K(), y = RH - 0.2 / 2;
  box(g2, iw, 0.2, b2, M.base, 0, y, -id / 2 + b2 / 2);
  box(g2, iw, 0.2, b2, M.base, 0, y, id / 2 - b2 / 2);
  box(g2, b2, 0.2, id - 2 * b2, M.base, -iw / 2 + b2 / 2, y, 0);
  box(g2, b2, 0.2, id - 2 * b2, M.base, iw / 2 - b2 / 2, y, 0);
  // gold trim on the inner edge
  const ty = RH - 0.205, iw2 = iw - 2 * b2, id2 = id - 2 * b2;
  box(g2, iw2, 0.02, 0.03, M.trim, 0, ty, -id2 / 2); box(g2, iw2, 0.02, 0.03, M.trim, 0, ty, id2 / 2);
  box(g2, 0.03, 0.02, id2, M.trim, -iw2 / 2, ty, 0); box(g2, 0.03, 0.02, id2, M.trim, iw2 / 2, ty, 0);
  g.add(g2);
  box(g, iw2, 0.03, 0.03, M.led, 0, RH - 0.03, -id2 / 2 + 0.05); box(g, iw2, 0.03, 0.03, M.led, 0, RH - 0.03, id2 / 2 - 0.05);
  spotsOnFrame(g, b1, 0.38);
};
B.coffered = (g) => {
  const b = 0.35 * K(), drop = 0.3;
  frame(g, b, drop);
  const cols = Math.max(2, Math.round(RW / 1.6)), rows = Math.max(2, Math.round(RD / 1.5)), bw = 0.16;
  const iw = RW - 2 * b, id = RD - 2 * b;
  for (let i = 1; i < cols; i++) box(g, bw, drop, id, M.base, -iw / 2 + (iw * i) / cols, RH - drop / 2, 0);
  for (let j = 1; j < rows; j++) box(g, iw, drop, bw, M.base, 0, RH - drop / 2, -id / 2 + (id * j) / rows);
  M.inner.color.copy(M.base.color).lerp(M.accent.color, 0.5);
  const slab = new THREE.Mesh(new THREE.PlaneGeometry(iw, id), M.inner);
  slab.rotation.x = Math.PI / 2; slab.position.y = RH - 0.003; g.add(slab);
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) spot(g, -iw / 2 + (iw * (i + 0.5)) / cols, RH - 0.012, -id / 2 + (id * (j + 0.5)) / rows);
  spotSpots.push([SX(-2), RH - 0.5, SZ(-1)], [SX(2), RH - 0.5, SZ(1)], [0, RH - 0.5, 0]);
};
B.circle = (g) => {
  const R = Math.min(1.75, Math.min(RW, RD) * 0.3), drop = 0.3;
  const shape = new THREE.Shape();
  shape.moveTo(-RW / 2, -RD / 2); shape.lineTo(RW / 2, -RD / 2); shape.lineTo(RW / 2, RD / 2); shape.lineTo(-RW / 2, RD / 2); shape.lineTo(-RW / 2, -RD / 2);
  const hole = new THREE.Path(); hole.absarc(0, 0, R, 0, Math.PI * 2, true); shape.holes.push(hole);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: drop, bevelEnabled: false, curveSegments: 64 });
  geo.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(geo, M.base); m.position.y = RH - drop; g.add(m);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(R - 0.06, 0.03, 10, 96), M.led);
  ring.rotation.x = Math.PI / 2; ring.position.y = RH - 0.06; g.add(ring);
  const trim = new THREE.Mesh(new THREE.TorusGeometry(R, 0.018, 8, 96), M.trim);
  trim.rotation.x = Math.PI / 2; trim.position.y = RH - drop - 0.01; g.add(trim);
  M.inner.color.copy(M.base.color).lerp(M.accent.color, 0.45);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(R, 64), M.inner);
  disc.rotation.x = Math.PI / 2; disc.position.y = RH - 0.003; g.add(disc);
  // pendant
  box(g, 0.01, 0.9, 0.01, M.trim, 0, RH - 0.45, 0);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 32, 16), M.spot); bulb.position.y = RH - 1.0; g.add(bulb);
  const shade = new THREE.Mesh(new THREE.SphereGeometry(0.26, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), M.trim); shade.position.y = RH - 0.88; g.add(shade);
  const ro = R + Math.min(0.45, R * 0.3);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; spot(g, Math.cos(a) * ro, RH - drop - 0.006, Math.sin(a) * ro); }
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + Math.PI / 4; lightSpots.push([Math.cos(a) * (R - 0.4), RH - 0.25, Math.sin(a) * (R - 0.4)]); }
  lightSpots.push([0, RH - 1.15, 0]);
};
B.wave = (g) => {
  const bw = 0.6 * K();
  const { iw, id } = frame(g, bw, 0.25);
  ledRect(g, iw, id, RH - 0.06);
  M.inner.color.copy(M.base.color).lerp(M.accent.color, 0.4);
  const step = 0.24;
  for (let z = -id / 2 + step / 2; z < id / 2; z += step) {
    const s = new THREE.Shape();
    s.moveTo(-iw / 2, 0);
    for (let x = -iw / 2; x <= iw / 2 + 0.001; x += iw / 60) s.lineTo(x, -(0.12 + 0.16 * (1 + Math.sin(x * 1.2 + z * 1.6))));
    s.lineTo(iw / 2, 0); s.lineTo(-iw / 2, 0);
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false });
    const m = new THREE.Mesh(geo, M.inner); m.position.set(0, RH, z - 0.025); g.add(m);
  }
  spotsOnFrame(g, bw, 0.25);
};
function slats(g, mat, w, h, gap, dark) {
  const back = new THREE.Mesh(new THREE.PlaneGeometry(RW, RD), new THREE.MeshStandardMaterial({ color: dark, roughness: 1 }));
  back.rotation.x = Math.PI / 2; back.position.y = RH - 0.004; g.add(back);
  for (let x = -RW / 2 + gap; x < RW / 2 - w; x += w + gap) box(g, w, h, RD, mat, x + w / 2, RH - 0.03 - h / 2, 0);
  for (const z of [SZ(-1.1), SZ(1.1)]) { box(g, RW - 0.6, 0.04, 0.05, M.led, 0, RH - 0.06 - h - 0.06, z); box(g, RW - 0.6, 0.03, 0.08, darkWood, 0, RH - 0.06 - h - 0.03, z); }
  lightSpots.push([SX(-2.5), RH - 0.6, SZ(-1.1)], [SX(2.5), RH - 0.6, SZ(-1.1)], [SX(-2.5), RH - 0.6, SZ(1.1)], [SX(2.5), RH - 0.6, SZ(1.1)], [0, RH - 0.6, 0]);
}
B.slats = (g) => slats(g, M.accent, 0.09, 0.13, 0.08, "#1a1a1a");
B.baffle = (g) => slats(g, M.metal, 0.03, 0.22, 0.2, "#1f1f21");
B.grid = (g) => {
  const y = RH - 0.35, t = 0.6;
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(RW, RD), M.base); plane.rotation.x = Math.PI / 2; plane.position.y = y; g.add(plane);
  for (let x = -RW / 2 + t; x < RW / 2; x += t) box(g, 0.025, 0.02, RD, M.accent, x, y - 0.01, 0);
  for (let z = -RD / 2 + t; z < RD / 2; z += t) box(g, RW, 0.02, 0.025, M.accent, 0, y - 0.01, z);
  const pts = [[-2.4, -1.5], [0, -1.5], [2.4, -1.5], [-2.4, 1.2], [0, 1.2], [2.4, 1.2]];
  pts.map(([x, z]) => [SX(x), SZ(z)]).forEach(([x, z]) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.56), M.led); p.rotation.x = Math.PI / 2; p.position.set(x + 0.3, y - 0.004, z + 0.3); g.add(p); lightSpots.push([x + 0.3, y - 0.4, z + 0.3]); });
};
B.linear = (g) => {
  const y = RH - 0.22;
  box(g, RW, 0.04, RD, M.base, 0, y, 0);
  const seg = [[0.14, 0.28, 0.86, 0.28], [0.14, 0.72, 0.86, 0.72], [0.14, 0.28, 0.14, 0.72], [0.62, 0.28, 0.62, 0.72]];
  seg.forEach(([a, b, c, d]) => {
    const x1 = -RW / 2 + a * RW, z1 = -RD / 2 + b * RD, x2 = -RW / 2 + c * RW, z2 = -RD / 2 + d * RD;
    const len = Math.hypot(x2 - x1, z2 - z1) + 0.04;
    const horiz = Math.abs(z2 - z1) < 1e-3;
    box(g, horiz ? len : 0.05, 0.02, horiz ? 0.05 : len, M.accent, (x1 + x2) / 2, y - 0.021, (z1 + z2) / 2);
    box(g, horiz ? len - 0.02 : 0.025, 0.02, horiz ? 0.025 : len - 0.02, M.led, (x1 + x2) / 2, y - 0.03, (z1 + z2) / 2);
    lightSpots.push([(x1 + x2) / 2, y - 0.4, (z1 + z2) / 2]);
  });
  [[-3.4, -2.3], [-3.4, 0], [-3.4, 2.3], [3.4, -2.3], [3.4, 0], [3.4, 2.3]].forEach(([x, z]) => spot(g, SX(x), y - 0.026, SZ(z)));
};
B.cross = (g) => {
  B.tray(g);
  const yb = RH - 0.25, m = 2 * K(), bl = RD - m, bx = RW - m;
  box(g, 0.4, 0.2, bl, M.accent, 0, yb + 0.1, 0);
  box(g, bx, 0.2, 0.4, M.accent, 0, yb + 0.1, 0);
  box(g, 0.02, 0.02, bl, M.led, -0.21, yb + 0.02, 0); box(g, 0.02, 0.02, bl, M.led, 0.21, yb + 0.02, 0);
  box(g, bx, 0.02, 0.02, M.led, 0, yb + 0.02, -0.21); box(g, bx, 0.02, 0.02, M.led, 0, yb + 0.02, 0.21);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.06, 48), M.trim); disc.position.y = yb - 0.02; g.add(disc);
};
// patterns rendered as a textured recess inside a cove frame
function texturedCove(g, design) {
  const b = 0.7 * K();
  const { iw, id } = frame(g, b, 0.3);
  ledRect(g, iw, id, RH - 0.06);
  texturedSlab(g, iw, id, Object.assign({}, design, { pattern: design.pattern }));
  spotsOnFrame(g, b, 0.3);
}
B.geometric = (g, d) => texturedCove(g, d);
B.hex = (g, d) => texturedCove(g, d);
B.sky = (g, d) => texturedCove(g, d);
B.pvc = (g, d) => { const m = texturedSlab(g, RW, RD, d, RH - 0.25); m.position.y = RH - 0.25; [[-2, -1.2], [0, -1.2], [2, -1.2], [-2, 1.2], [0, 1.2], [2, 1.2]].map(([x, z]) => [SX(x), SZ(z)]).forEach(([x, z]) => { spot(g, x, RH - 0.26, z); spotSpots.push([x, RH - 0.7, z]); }); };

/* ---------- reflections for metal & mirror finishes ---------- */
const envTex = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
const shiny = [MM.chrome, MM.gold, MM.mirror, MM.black, M.trim, M.metal];
shiny.forEach((m) => { m.envMap = envTex; m.needsUpdate = true; });
const setReflections = (k) => shiny.forEach((m) => (m.envMapIntensity = k));

/* ---------- state & build ---------- */
const S = { room: "living", design: null, base: "#f3efe6", accent: "#c8a96a", led: "#ffc874", mode: "day", power: 1, cove: true, spots: true, lamps: true };
setRoom("living");

function disposeGroup(g) {
  g.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material && !Object.values(M).includes(o.material) && o.material !== darkWood) {
      if (o.material.map) o.material.map.dispose();
      o.material.dispose();
    }
  });
}

function makeCeiling(d) {
  const g = new THREE.Group();
  lightSpots = []; spotSpots = [];
  applyColors();
  (B[d.pattern] || B.tray)(g, { pattern: d.pattern, base: S.base, accent: S.accent, led: S.led });
  return g;
}
function build() {
  scene.remove(ceiling); disposeGroup(ceiling);
  ceiling = makeCeiling(S.design);
  ceiling.userData.lights = [lightSpots, spotSpots];
  scene.add(ceiling);
  applyLights();
  $("#studioName").textContent = S.design.name;
}
function applyColors() {
  M.base.color.set(S.base);
  slabMat.color.set(S.base);
  M.accent.color.set(S.accent);
  M.led.emissive.set(S.led);
  M.inner.color.copy(M.base.color).lerp(M.accent.color, 0.45);
}
const MODES = {
  day:     { hemi: 1.25, amb: 0.35, ground: "#d9cbb5", sun: 1.6, sunC: "#fff2dc", win: "#dfeaf5", winI: 1.2, led: 1.6, spot: 1.4, pool: 1.2, bloom: 0.32, bg: "#18181b" },
  evening: { hemi: 0.42, amb: 0.1,  ground: "#7d6450", sun: 0.7, sunC: "#ff9a52", win: "#f2a066", winI: 0.9, led: 2.2, spot: 1.4, pool: 1.6, bloom: 0.4, bg: "#121215" },
  night:   { hemi: 0.05, amb: 0.03, ground: "#2a2018", sun: 0,   sunC: "#000000", win: "#0c1626", winI: 0.6, led: 2.8, spot: 1.5, pool: 2.3, bloom: 0.45, bg: "#0b0b0e" },
};
function applyLights(bloomPass = bloom) {
  const L = MODES[S.mode] || MODES.day, p = S.power;
  hemi.intensity = L.hemi; hemi.groundColor.set(L.ground);
  amb.intensity = L.amb;
  sun.intensity = L.sun; sun.color.set(L.sunC);
  winGlass.emissive.set(L.win); winGlass.emissiveIntensity = L.winI;
  const lampsOn = S.lamps && S.mode !== "day";
  shadeMat.emissiveIntensity = lampsOn ? 1.2 : 0;
  fill.intensity = lampsOn && lampPos ? 3 : 0;
  if (lampPos) fill.position.set(lampPos[0], lampPos[1], lampPos[2]);
  const roomK = THREE.MathUtils.clamp(Math.min(RW, RD) / 6, 0.5, 1);
  M.led.emissiveIntensity = S.cove ? L.led * p : 0;
  M.spot.emissiveIntensity = S.spots ? L.spot * Math.min(1.3, p) : 0.05;
  bloomPass.strength = L.bloom;
  setReflections(S.mode === "day" ? 0.9 : S.mode === "evening" ? 0.4 : 0.15);
  scene.background.set(L.bg);
  const leds = lightSpots.slice(0, 5), spots = spotSpots.slice(0, 3);
  pool.forEach((l, i) => {
    const isLed = i < 5, s = isLed ? leds[i] : spots[i - 5];
    if (s && (isLed ? S.cove : S.spots)) {
      l.position.set(s[0], s[1], s[2]);
      l.color.set(isLed ? S.led : "#fff1d6");
      l.intensity = L.pool * p * roomK * (isLed ? 1 : 0.55);
    } else l.intensity = 0;
  });
}

const suits = (d, room) => d.rooms.includes(room);
function setDesign(id, colors, room) {
  const d = App.designById(id);
  if (!d) return;
  if (room && room !== S.room) applyRoom(room, false);
  else if (!suits(d, S.room)) applyRoom(d.rooms[0], false);
  S.design = d;
  S.base = (colors && colors.base) || d.base;
  S.accent = (colors && colors.accent) || d.accent;
  S.led = (colors && colors.led) || d.led;
  $$("#studioDesigns .chip").forEach((c) => c.classList.toggle("is-active", c.dataset.id === id));
  const active = $(`#studioDesigns .chip[data-id="${id}"]`);
  if (active) tabs.scrollTo({ left: active.offsetLeft - tabs.clientWidth / 2 + active.offsetWidth / 2, behavior: "smooth" });
  syncSwatches();
  build();
  wake();
}
// switch the 3D room; the design list then shows only designs made for that room
function applyRoom(room, pickDesign = true) {
  S.room = ROOMS[room] ? room : "living";
  setRoom(S.room);
  $$("#studioRooms .chip").forEach((c) => c.classList.toggle("is-active", c.dataset.room === S.room));
  $$("#studioDesigns .chip").forEach((c) => (c.hidden = !suits(App.designById(c.dataset.id), S.room)));
  if (pickDesign) {
    const d = S.design && suits(S.design, S.room) ? S.design : D.designs.find((x) => suits(x, S.room));
    setDesign(d.id, d === S.design ? { base: S.base, accent: S.accent, led: S.led } : null);
  }
  placeCamera("overview");
}
function syncSwatches() {
  App.setActiveSwatch($("#studioBase"), S.base);
  App.setActiveSwatch($("#studioAccent"), S.accent);
  App.setActiveSwatch($("#studioLed"), S.led);
}
function setMode(mode) {
  S.mode = MODES[mode] ? mode : "day";
  $$("[data-studio-mode]").forEach((x) => x.classList.toggle("is-active", x.dataset.studioMode === S.mode));
  applyLights(); wake();
}

/* ---------- UI ---------- */
const roomBar = $("#studioRooms");
D.roomTypes.forEach((r) => {
  const b = document.createElement("button");
  b.className = "chip chip--sm"; b.dataset.room = r.id; b.textContent = r.name;
  b.addEventListener("click", () => applyRoom(r.id));
  roomBar.appendChild(b);
});
const tabs = $("#studioDesigns");
D.designs.forEach((d) => {
  const b = document.createElement("button");
  b.className = "chip"; b.dataset.id = d.id; b.textContent = d.name;
  b.addEventListener("click", () => setDesign(d.id));
  tabs.appendChild(b);
});
const needsRebuild = () => ["geometric", "hex", "sky", "pvc"].includes(S.design.pattern);
App.buildSwatches($("#studioBase"), D.baseColors, S.base, (h) => { S.base = h; needsRebuild() ? build() : applyColors(); wake(); });
App.buildSwatches($("#studioAccent"), D.accentColors, S.accent, (h) => { S.accent = h; needsRebuild() ? build() : applyColors(); wake(); });
App.buildSwatches($("#studioLed"), D.ledColors, S.led, (h) => { S.led = h; applyColors(); applyLights(); if (needsRebuild()) build(); wake(); });
$$("[data-studio-mode]").forEach((b) => b.addEventListener("click", () => setMode(b.dataset.studioMode)));
$("#studioLedPower").addEventListener("input", (e) => { S.power = +e.target.value; applyLights(); wake(); });
[["#lightCove", "cove"], ["#lightSpots", "spots"], ["#lightLamps", "lamps"]].forEach(([sel, key]) =>
  $(sel).addEventListener("change", (e) => { S[key] = e.target.checked; applyLights(); wake(); }));
$("#studioToViz").addEventListener("click", () => { App.viz && App.viz.setDesign(S.design.id, { base: S.base, accent: S.accent, led: S.led }); App.scrollTo("#visualizer"); });

/* ---------- camera: viewpoints, zoom, limits ---------- */
// viewpoints are worked out from the current room's size
let narrowView = false;
function views() {
  const far = narrowView ? 1.4 : 1;
  return {
    overview: { pos: [RW * 0.68 * far, 0.55, RD * far], target: [0, 2.0, 0] },
    lookup:   { pos: [RW * 0.05, 0.6, RD * 0.38], target: [0, RH - 0.1, -RD * 0.13] },
    corner:   { pos: [RW * 0.42, 1.45, RD * 0.42], target: [-RW * 0.075, 2.5, -RD * 0.17] },
    eye:      { pos: [0, 1.6, RD * 0.46], target: [0, 2.15, -RD * 0.5] },
  };
}
function placeCamera(name) {
  const v = views()[name];
  fly = null;
  camera.position.set(...v.pos); controls.target.set(...v.target);
  $$("[data-view]").forEach((b) => b.classList.toggle("is-active", b.dataset.view === name));
  wake();
}
let fly = null;
function flyTo(name) {
  const v = views()[name]; if (!v) return;
  $$("[data-view]").forEach((b) => b.classList.toggle("is-active", b.dataset.view === name));
  fly = {
    t0: performance.now(), dur: 1100,
    p0: camera.position.clone(), p1: new THREE.Vector3(...v.pos),
    t0v: controls.target.clone(), t1v: new THREE.Vector3(...v.target),
  };
  wake();
}
$$("[data-view]").forEach((b) => b.addEventListener("click", () => flyTo(b.dataset.view)));
function zoom(f) {
  const off = camera.position.clone().sub(controls.target);
  const len = THREE.MathUtils.clamp(off.length() * f, controls.minDistance, controls.maxDistance);
  camera.position.copy(controls.target).add(off.setLength(len));
  wake();
}
$("#studioZoomIn").addEventListener("click", () => zoom(0.82));
$("#studioZoomOut").addEventListener("click", () => zoom(1.2));
controls.addEventListener("start", () => {
  fly = null;
  $$("[data-view]").forEach((b) => b.classList.remove("is-active"));
  const h = $(".studio__hint"); if (h) h.style.opacity = 0;
  wake();
});
// keep the camera between the floor and the ceiling so the room never looks broken
function clampCamera() {
  const p = camera.position;
  p.y = THREE.MathUtils.clamp(p.y, 0.15, RH - 0.3);
  controls.target.y = THREE.MathUtils.clamp(controls.target.y, 0.6, RH - 0.05);
}

/* ---------- size, host (studio section or design modal) & loop ---------- */
let host = view;
function resize() {
  const w = host.clientWidth, h = host.clientHeight;
  if (!w || !h) return;
  renderer.setSize(w, h, false);
  composer.setSize(w, h);
  bloom.resolution.set(w / 2, h / 2);
  camera.aspect = w / h;
  const narrow = w / h < 1.2;
  camera.fov = narrow ? 60 : 44;
  camera.updateProjectionMatrix();
  narrowView = narrow;
  if (!resize.placed || host !== view) { resize.placed = true; placeCamera("overview"); }
  wake();
}
const ro = new ResizeObserver(resize);
ro.observe(view);

let visible = false, running = false, idleFrames = 0;
function wake() { idleFrames = 0; if ((visible || host !== view) && !running) { running = true; requestAnimationFrame(loop); } }
function loop(t) {
  if (!visible && host === view) { running = false; return; }
  if (fly) {
    const p = Math.min(1, (t - fly.t0) / fly.dur), k = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
    camera.position.lerpVectors(fly.p0, fly.p1, k);
    controls.target.lerpVectors(fly.t0v, fly.t1v, k);
    if (p >= 1) fly = null;
  }
  const moved = controls.update();
  clampCamera();
  composer.render();
  idleFrames = moved || fly ? 0 : idleFrames + 1;
  if (idleFrames > 90) { running = false; return; }
  requestAnimationFrame(loop);
}
renderer.domElement.addEventListener("pointerdown", wake);
renderer.domElement.addEventListener("wheel", wake, { passive: true });
new IntersectionObserver((e) => { visible = e[0].isIntersecting; if (visible) wake(); }, { rootMargin: "100px" }).observe(view);
document.addEventListener("visibilitychange", () => { visible = !document.hidden && view.getBoundingClientRect().top < innerHeight; if (visible) wake(); });

// Show the live 3D room inside another element (the design detail view)
let savedView = null;
function mount(el) {
  savedView = { pos: camera.position.clone(), target: controls.target.clone() };
  host = el;
  el.prepend(renderer.domElement);
  ro.observe(el);
  resize();
}
function unmount() {
  if (host === view) return;
  ro.unobserve(host);
  host = view;
  view.prepend(renderer.domElement);
  if (savedView) { camera.position.copy(savedView.pos); controls.target.copy(savedView.target); }
  syncSwatches();
  resize();
}

/* =========================================================
   STILL RENDERS for the gallery, hero and visualizer.
   A second small renderer shares the scene; each render swaps in
   the requested ceiling, draws it, then restores the studio state.
   ========================================================= */
const snapR = new THREE.WebGLRenderer({ antialias: true });
snapR.setPixelRatio(1);
snapR.outputColorSpace = THREE.SRGBColorSpace;
snapR.toneMapping = THREE.ACESFilmicToneMapping;
snapR.toneMappingExposure = 1.05;
const SNAP_W = 960, SNAP_H = 720;
snapR.setSize(SNAP_W, SNAP_H, false);
const snapCam = new THREE.PerspectiveCamera(46, SNAP_W / SNAP_H, 0.1, 100);
const snapComposer = new EffectComposer(snapR);
snapComposer.addPass(new RenderPass(scene, snapCam));
const snapBloom = new UnrealBloomPass(new THREE.Vector2(SNAP_W / 2, SNAP_H / 2), 0.4, 0.55, 0.88);
snapComposer.addPass(snapBloom);
snapComposer.addPass(new OutputPass());
snapComposer.setSize(SNAP_W, SNAP_H);
// each WebGL renderer needs its own reflection map
const envSnap = new THREE.PMREMGenerator(snapR).fromScene(new RoomEnvironment(), 0.04).texture;
function snapRender() {
  shiny.forEach((m) => (m.envMap = envSnap));
  snapComposer.render();
  shiny.forEach((m) => (m.envMap = envTex));
}

function withTemporaryState(tmp, fn) {
  const keep = { S: Object.assign({}, S), lights: [lightSpots, spotSpots] };
  Object.assign(S, tmp);
  if (S.room !== keep.S.room) setRoom(S.room);
  ceiling.visible = false;
  try { return fn(); }
  finally {
    Object.assign(S, keep.S);
    if (roomType !== S.room) setRoom(S.room);
    [lightSpots, spotSpots] = keep.lights;
    ceiling.visible = true;
    applyColors(); applyLights();
    wake();
  }
}
function renderStill(design, mode, outCanvas, room) {
  withTemporaryState({ room, base: design.base, accent: design.accent, led: design.led, mode, power: 1, cove: true, spots: true, lamps: true }, () => {
    const g = makeCeiling(design);
    scene.add(g);
    applyLights(snapBloom);
    // shot from the front-right corner, inside the room
    const small = Math.min(RW, RD) < 4.6;
    snapCam.fov = small ? 76 : 64; snapCam.updateProjectionMatrix();
    snapCam.position.set(RW / 2 - (small ? 0.3 : 0.45), small ? 1.0 : 0.75, RD / 2 - 0.25);
    snapCam.lookAt(-RW * 0.11, small ? 2.0 : 2.55, -RD * 0.22);
    snapRender();
    const c = outCanvas.getContext("2d");
    c.drawImage(snapR.domElement, 0, 0, outCanvas.width, outCanvas.height);
    scene.remove(g); disposeGroup(g);
  });
}

// queue so many requests don't block a single frame; small cache for hover swaps
const queue = new Map(), cache = new Map();
let pumping = false;
function pump() {
  const it = queue.entries().next();
  if (it.done) { pumping = false; return; }
  const [canvas, job] = it.value;
  queue.delete(canvas);
  const key = [job.room, job.design.pattern, job.design.base, job.design.accent, job.design.led, job.mode, canvas.width].join("|");
  const hit = cache.get(key);
  if (hit) canvas.getContext("2d").drawImage(hit, 0, 0);
  else {
    renderStill(job.design, job.mode, canvas, job.room);
    const copy = document.createElement("canvas");
    copy.width = canvas.width; copy.height = canvas.height;
    copy.getContext("2d").drawImage(canvas, 0, 0);
    cache.set(key, copy);
    if (cache.size > 36) cache.delete(cache.keys().next().value);
  }
  if (job.done) job.done();
  requestAnimationFrame(pump);
}
App.snap = function (canvas, design, mode, done, room) {
  const r = ROOMS[room] ? room : design.rooms && ROOMS[design.rooms[0]] ? design.rooms[0] : "living";
  queue.set(canvas, { design, mode, done, room: r });
  if (!pumping) { pumping = true; requestAnimationFrame(pump); }
};

// empty room seen from inside (looking down its length), for the photo visualizer's sample
function sampleRoom(W, H) {
  const cam = new THREE.PerspectiveCamera(60, W / H, 0.05, 100);
  cam.position.set(3.85, 1.15, 0);
  cam.lookAt(-4, 1.55, 0);
  cam.updateMatrixWorld();
  let out;
  withTemporaryState({ room: "living", base: "#efebe4", mode: "day", cove: false, spots: false, lamps: false }, () => {
    lightSpots = []; spotSpots = [];
    applyColors(); applyLights(snapBloom);
    snapR.setSize(W, H, false); snapComposer.setSize(W, H);
    const rp = snapComposer.passes[0]; rp.camera = cam;
    snapRender();
    out = document.createElement("canvas"); out.width = W; out.height = H;
    out.getContext("2d").drawImage(snapR.domElement, 0, 0);
    rp.camera = snapCam;
    snapR.setSize(SNAP_W, SNAP_H, false); snapComposer.setSize(SNAP_W, SNAP_H);
  });
  // ceiling corners: far wall, and the nearest line that still fits in the frame (living room size)
  const LW = ROOMS.living.w, LD = ROOMS.living.d;
  const px = (x, y, z) => { const v = new THREE.Vector3(x, y, z).project(cam); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; };
  let xf = -LW / 2 + 1;
  for (let x = LW / 2 - 0.1; x > -LW / 2 + 1; x -= 0.05) {
    const [cx, cy] = px(x, RH, LD / 2);
    if (cx >= W * 0.03 && cy >= H * 0.03) { xf = x; break; }
  }
  const quad = [px(xf, RH, LD / 2), px(xf, RH, -LD / 2), px(-LW / 2, RH, -LD / 2), px(-LW / 2, RH, LD / 2)];
  return { canvas: out, quad };
}

App.studio = { setDesign, setMode, mount, unmount, sampleRoom, setRoom: (r) => applyRoom(r), getRoom: () => S.room,
  setColors(c) { Object.assign(S, c); applyColors(); if (needsRebuild()) build(); syncSwatches(); wake(); } };
applyRoom("living");
resize();
$("#studioLoading").classList.add("is-done");
if (App.onStudioReady) App.onStudioReady();
