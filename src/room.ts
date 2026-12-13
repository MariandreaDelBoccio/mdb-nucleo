import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { sunAt, type Sun } from "./sun";

export type Spot = "free" | "taken" | "mine";

export type RoomOpts = {
  reduced: boolean;
  compact: () => boolean;
  tip: HTMLElement;
  pin: HTMLElement;
  onPick: (i: number) => void;
  onHover: (i: number | null) => void;
};

export type RoomApi = {
  /** Light the room as it will be at this Barcelona date and time. */
  setTime: (when: Date, instant?: boolean) => void;
  setSpots: (s: Spot[]) => void;
  setSelected: (i: number | null) => void;
  destroy: () => void;
};

/* ---------- layout (metres) ---------- */
const COLS = [-3.2, -1.6, 0, 1.6, 3.2];
const ROWS = [-2.0, 0.8];
const POS = ROWS.flatMap((z) => COLS.map((x) => new THREE.Vector3(x, 0, z)));
const L = 2.4; // reformer length
const W = 0.7; // reformer width
const ROOM = { x0: -6.2, x1: 6.2, z0: -4.2, z1: 4.6, h: 3 };
const WALL_Z = -4.0; // inner face of the window wall
const WINDOWS = [-3.6, 0, 3.6];
/** Compass bearing the windows look out to (WSW): afternoon and summer-evening sun comes in. */
const FACING = (235 * Math.PI) / 180;

const hex = (h: string) => new THREE.Color(h);
const UPH = { free: hex("#e9dfd0"), taken: hex("#d3c7b6"), pick: hex("#ec9358"), coach: hex("#46563c") };

function place(geo: THREE.BufferGeometry, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) {
  geo.applyMatrix4(
    new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
      new THREE.Vector3(1, 1, 1),
    ),
  );
  return geo;
}

function paint(geo: THREE.BufferGeometry, c: THREE.Color) {
  const n = geo.attributes.position.count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    a[i * 3] = c.r;
    a[i * 3 + 1] = c.g;
    a[i * 3 + 2] = c.b;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(a, 3));
  return geo;
}

/** A reformer, merged into one geometry per material. Head end at -z, footbar at +z. */
function reformerGeometry() {
  const parts: Record<string, THREE.BufferGeometry[]> = { oak: [], metal: [], pad: [], uph: [], spring: [], rope: [] };
  const box = (k: string, w: number, h: number, d: number, x: number, y: number, z: number, rx = 0) =>
    parts[k].push(place(new THREE.BoxGeometry(w, h, d), x, y, z, rx));
  const cyl = (k: string, r: number, h: number, x: number, y: number, z: number, rx = 0, rz = 0) =>
    parts[k].push(place(new THREE.CylinderGeometry(r, r, h, 16), x, y, z, rx, 0, rz));

  // oak frame on short legs
  for (const s of [-1, 1]) box("oak", 0.07, 0.12, L, s * (W / 2 - 0.035), 0.28, 0);
  for (const s of [-1, 1]) box("oak", W, 0.16, 0.08, 0, 0.29, s * (L / 2 - 0.04));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box("oak", 0.07, 0.22, 0.07, sx * (W / 2 - 0.035), 0.11, sz * (L / 2 - 0.1));
  // carriage, headrest, shoulder rests
  box("metal", 0.62, 0.03, 0.97, 0, 0.34, -0.35);
  box("uph", 0.6, 0.07, 0.95, 0, 0.39, -0.35);
  box("uph", 0.3, 0.05, 0.22, 0, 0.44, -0.93, -0.28);
  for (const s of [-1, 1]) box("uph", 0.09, 0.13, 0.1, s * 0.13, 0.49, -0.72);
  // springs: the coloured row every reformer has
  ["#c4483a", "#5f8f4e", "#5f8f4e", "#4a6fa5", "#e0b84a"].forEach((c, i) =>
    parts.spring.push(paint(place(new THREE.CylinderGeometry(0.014, 0.014, 0.44, 10), -0.16 + i * 0.08, 0.33, 0.36, Math.PI / 2), hex(c))),
  );
  box("metal", 0.6, 0.05, 0.05, 0, 0.31, 0.6);
  // footbar
  for (const s of [-1, 1]) cyl("metal", 0.018, 0.36, s * 0.31, 0.5, 0.86);
  cyl("pad", 0.03, 0.68, 0, 0.68, 0.86, 0, Math.PI / 2);
  // standing platform
  box("pad", 0.62, 0.04, 0.3, 0, 0.4, 1.03);
  // risers, pulleys, ropes and loops
  for (const s of [-1, 1]) {
    cyl("metal", 0.02, 0.46, s * 0.31, 0.56, -1.16);
    parts.metal.push(place(new THREE.TorusGeometry(0.035, 0.01, 8, 16), s * 0.31, 0.8, -1.16, 0, Math.PI / 2));
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * 0.31, 0.8, -1.16),
      new THREE.Vector3(s * 0.3, 0.6, -0.95),
      new THREE.Vector3(s * 0.25, 0.48, -0.6),
    ]);
    parts.rope.push(new THREE.TubeGeometry(curve, 16, 0.007, 6, false));
    parts.pad.push(place(new THREE.TorusGeometry(0.05, 0.013, 8, 18), s * 0.25, 0.47, -0.54, Math.PI / 2));
  }
  const out: Record<string, THREE.BufferGeometry> = {};
  for (const k of Object.keys(parts)) out[k] = mergeGeometries(parts[k])!;
  return out;
}

/** Soft rounded-rectangle mask for the glow under a chosen reformer. */
function haloTexture() {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 300;
  const g = c.getContext("2d")!;
  g.fillStyle = "#000";
  g.fillRect(0, 0, c.width, c.height);
  g.filter = "blur(14px)";
  g.fillStyle = "#fff";
  g.beginPath();
  g.roundRect(22, 22, c.width - 44, c.height - 44, 26);
  g.fill();
  return new THREE.CanvasTexture(c);
}

function numberTexture(n: number) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  g.fillStyle = "#46563c";
  g.font = "600 76px 'Bricolage Grotesque', system-ui, sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(String(n), 64, 70);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** A wall of mirror panels: cool silver with the diagonal glints that read as glass. */
function mirrorTexture() {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 320;
  const g = c.getContext("2d")!;
  const grad = g.createLinearGradient(0, 0, 0, c.height);
  grad.addColorStop(0, "#eef3f4");
  grad.addColorStop(1, "#c3ced3");
  g.fillStyle = grad;
  g.fillRect(0, 0, c.width, c.height);
  const panels = 3;
  const pw = c.width / panels;
  const glint = (x: number, a: number, b: number, lean: number, alpha: number) => {
    g.fillStyle = `rgba(255,255,255,${alpha})`;
    g.beginPath();
    g.moveTo(x + a, 0);
    g.lineTo(x + b, 0);
    g.lineTo(x + b - lean, c.height);
    g.lineTo(x + a - lean, c.height);
    g.fill();
  };
  for (let p = 0; p < panels; p++) {
    const x = p * pw;
    glint(x, pw * 0.3, pw * 0.48, pw * 0.2, 0.5);
    glint(x, pw * 0.55, pw * 0.59, pw * 0.2, 0.34);
    if (p) {
      g.fillStyle = "rgba(70,80,86,0.35)";
      g.fillRect(x - 1.5, 0, 3, c.height);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function floorTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 1024;
  const g = c.getContext("2d")!;
  let seed = 11;
  const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const rows = 16;
  const h = 1024 / rows;
  for (let j = 0; j < rows; j++) {
    let x = -r() * 420;
    while (x < 1024) {
      const w = 320 + r() * 420;
      const l = 0.9 + r() * 0.1;
      g.fillStyle = `rgb(${Math.round(226 * l)},${Math.round(205 * l)},${Math.round(174 * l)})`;
      g.fillRect(x, j * h, w, h);
      g.strokeStyle = "rgba(120,84,48,0.07)";
      g.lineWidth = 1;
      for (let k = 0; k < 6; k++) {
        const yy = j * h + 4 + r() * (h - 8);
        g.beginPath();
        g.moveTo(x, yy);
        g.bezierCurveTo(x + w * 0.3, yy + (r() - 0.5) * 6, x + w * 0.65, yy + (r() - 0.5) * 6, x + w, yy);
        g.stroke();
      }
      g.fillStyle = "rgba(90,60,35,0.2)";
      g.fillRect(x + w - 1.5, j * h, 1.5, h);
      x += w;
    }
    g.fillStyle = "rgba(90,60,35,0.17)";
    g.fillRect(0, j * h + h - 1.5, 1024, 1.5);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3.1, 2.2);
  t.anisotropy = 8;
  return t;
}

/* ---------- light from the real sun ---------- */
type Light = {
  dir: THREE.Vector3;
  sun: THREE.Color;
  sunI: number;
  hemi: number;
  hemiSky: THREE.Color;
  env: number;
  lamp: number;
  top: THREE.Color;
  bot: THREE.Color;
};

// the sky seen through the windows, keyed by the sun's elevation in degrees
const SKY: [number, string, string][] = [
  [-14, "#141b2b", "#26314b"],
  [-7, "#243150", "#45547c"],
  [-2.5, "#4b5584", "#d49a86"],
  [2, "#d99a7c", "#f0c3a0"],
  [9, "#ebc4a0", "#f6e0c9"],
  [22, "#c8dbe9", "#f3eee4"],
  [45, "#b5cfe6", "#eef2f4"],
];

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function lightAt(s: Sun): Light {
  const deg = THREE.MathUtils.radToDeg(s.el);
  const day = smooth(-8, 4, deg);
  const up = smooth(-1, 5, deg);
  const high = smooth(3, 40, deg);
  let i = 0;
  while (i < SKY.length - 2 && deg > SKY[i + 1][0]) i++;
  const k = smooth(SKY[i][0], SKY[i + 1][0], deg);
  // looking out of the windows is -z; a sun further clockwise sits to the right (+x)
  const el = Math.max(s.el, 0.05);
  const rel = s.az - FACING;
  return {
    dir: new THREE.Vector3(Math.sin(rel) * Math.cos(el), Math.sin(el), -Math.cos(rel) * Math.cos(el)),
    sun: hex("#ffad72").lerp(hex("#fff3e2"), high),
    // a low sun grazes the floor; lift it so the window patches still read at 9:00 in December
    sunI: 5.4 * up * (0.7 + 0.3 * high) * Math.min(2.2, Math.max(1, 0.42 / Math.max(0.01, Math.sin(el)))),
    hemi: 0.24 + 0.36 * day,
    hemiSky: hex("#8d9bc0").lerp(hex("#fff7ea"), day),
    env: 0.12 + 0.24 * day,
    lamp: 3.2 * (1 - smooth(-3, 8, deg)),
    top: hex(SKY[i][1]).lerp(hex(SKY[i + 1][1]), k),
    bot: hex(SKY[i][2]).lerp(hex(SKY[i + 1][2]), k),
  };
}

export function startRoom(canvas: HTMLCanvasElement, host: HTMLElement, opts: RoomOpts): RoomApi {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 200);
  const target = new THREE.Vector3(0, 0.6, -0.1);

  /* lights */
  const sun = new THREE.DirectionalLight("#fff", 3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  const sc = sun.shadow.camera as THREE.OrthographicCamera;
  sc.left = -9;
  sc.right = 9;
  sc.top = 9;
  sc.bottom = -9;
  sc.near = 1;
  sc.far = 60;
  sun.target.position.set(0, 0, 0);
  scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight("#fff7ea", "#c9b99f", 0.8);
  scene.add(hemi);

  /* materials */
  const mats = {
    oak: new THREE.MeshStandardMaterial({ color: "#c49a6c", roughness: 0.5 }),
    metal: new THREE.MeshStandardMaterial({ color: "#c8cbcc", metalness: 0.85, roughness: 0.3 }),
    pad: new THREE.MeshStandardMaterial({ color: "#2c2724", roughness: 0.65 }),
    spring: new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.35, roughness: 0.4 }),
    rope: new THREE.MeshStandardMaterial({ color: "#3a332e", roughness: 0.9 }),
    wall: new THREE.MeshStandardMaterial({ color: "#f1eadf", roughness: 0.95 }),
    plinth: new THREE.MeshStandardMaterial({ color: "#d8ccba", roughness: 0.9 }),
    frame: new THREE.MeshStandardMaterial({ color: "#2f2a26", roughness: 0.5, metalness: 0.2 }),
    ceramic: new THREE.MeshStandardMaterial({ color: "#ebe3d7", roughness: 0.55 }),
    leaf: new THREE.MeshStandardMaterial({ color: "#7b8d67", roughness: 0.8 }),
    bark: new THREE.MeshStandardMaterial({ color: "#6d5340", roughness: 0.9 }),
    towel: new THREE.MeshStandardMaterial({ color: "#f5f1e9", roughness: 1 }),
    bottle: new THREE.MeshStandardMaterial({ color: "#8fa081", metalness: 0.6, roughness: 0.3 }),
    mirror: new THREE.MeshStandardMaterial({ map: mirrorTexture(), roughness: 0.22 }),
    ghost: new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide }),
    bulb: new THREE.MeshStandardMaterial({ color: "#fff3df", emissive: "#ffd29a", emissiveIntensity: 0 }),
  };
  const disposables: { dispose(): void }[] = [...Object.values(mats), mats.mirror.map!, envTex, pmrem];
  const add = <T extends THREE.Object3D>(o: T, cast = true, receive = true) => {
    o.traverse((c) => {
      c.castShadow = cast;
      c.receiveShadow = receive;
    });
    scene.add(o);
    return o;
  };
  const box = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, cast = true) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    mesh.position.set(x, y, z);
    return add(mesh, cast);
  };

  /* floor and plinth: the room reads as a diorama on the page */
  const floorTex = floorTexture();
  disposables.push(floorTex);
  const floorW = ROOM.x1 - ROOM.x0;
  const floorD = ROOM.z1 - ROOM.z0;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(floorW, floorD), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.62 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set((ROOM.x0 + ROOM.x1) / 2, 0, (ROOM.z0 + ROOM.z1) / 2);
  add(floor, false, true);
  box(floorW + 0.2, 0.3, floorD + 0.2, mats.plinth, floor.position.x, -0.151, floor.position.z, false);

  /* window wall with three openings */
  const wz = WALL_Z - 0.1;
  box(floorW, 0.7, 0.2, mats.wall, 0, 0.35, wz);
  box(floorW, 0.5, 0.2, mats.wall, 0, 2.75, wz);
  const piers: [number, number][] = [[ROOM.x0, -4.6], [-2.6, -1], [1, 2.6], [4.6, ROOM.x1]];
  for (const [a, b] of piers) box(b - a, 1.8, 0.2, mats.wall, (a + b) / 2, 1.6, wz);
  for (const cx of WINDOWS) {
    for (const s of [-1, 1]) box(0.06, 1.8, 0.14, mats.frame, cx + s * 0.97, 1.6, WALL_Z - 0.02);
    box(2.0, 0.06, 0.14, mats.frame, cx, 2.47, WALL_Z - 0.02);
    box(2.1, 0.05, 0.26, mats.frame, cx, 0.72, WALL_Z + 0.02);
    box(0.04, 1.8, 0.08, mats.frame, cx, 1.6, WALL_Z - 0.08);
    box(1.94, 0.04, 0.08, mats.frame, cx, 2.02, WALL_Z - 0.08);
  }
  // what you see through the windows
  const skyGeo = new THREE.PlaneGeometry(floorW, 2.2);
  skyGeo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(12), 3));
  const sky = new THREE.Mesh(skyGeo, new THREE.MeshBasicMaterial({ vertexColors: true }));
  sky.position.set(0, 1.6, WALL_Z - 0.45);
  scene.add(sky);

  /* mirror wall */
  box(0.2, ROOM.h, floorD, mats.wall, ROOM.x0 + 0.1, ROOM.h / 2, floor.position.z);
  box(0.03, 2.12, 6.52, mats.frame, ROOM.x0 + 0.215, 1.25, -0.2, false);
  const mirror = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 2.0), mats.mirror);
  mirror.rotation.y = Math.PI / 2;
  mirror.position.set(ROOM.x0 + 0.232, 1.25, -0.2);
  add(mirror, false, true);

  /* the cut-away sides and ceiling still stop the sun: light only comes in through the windows */
  const ghost = (w: number, h: number, d: number, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats.ghost);
    m.position.set(x, y, z);
    m.castShadow = true;
    scene.add(m);
  };
  ghost(floorW + 0.4, 0.1, floorD + 0.4, floor.position.x, ROOM.h + 0.05, floor.position.z);
  ghost(0.1, ROOM.h, floorD + 0.4, ROOM.x1 + 0.05, ROOM.h / 2, floor.position.z);
  ghost(floorW + 0.4, ROOM.h, 0.1, floor.position.x, ROOM.h / 2, ROOM.z1 + 0.05);

  /* wall lamps on the piers, lit for evening classes */
  const lamps: THREE.PointLight[] = [];
  const shadeGeo = new THREE.CylinderGeometry(0.08, 0.15, 0.16, 24, 1, true);
  const bulbGeo = new THREE.SphereGeometry(0.05, 16, 12);
  for (const x of [-5.4, -1.8, 1.8, 5.4]) {
    const shade = new THREE.Mesh(shadeGeo, mats.ceramic);
    shade.material.side = THREE.DoubleSide;
    shade.position.set(x, 2.2, WALL_Z + 0.14);
    add(shade, false, false);
    const bulb = new THREE.Mesh(bulbGeo, mats.bulb);
    bulb.position.set(x, 2.16, WALL_Z + 0.14);
    scene.add(bulb);
    const l = new THREE.PointLight("#ffc68a", 0, 9, 1.6);
    l.position.set(x, 2.05, WALL_Z + 0.3);
    scene.add(l);
    lamps.push(l);
  }

  /* an olive tree in the corner, a bench with rolled mats */
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.22, 0.55, 28), mats.ceramic);
  pot.position.set(5.45, 0.275, -3.35);
  add(pot);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.045, 1.3, 10), mats.bark);
  trunk.position.set(5.45, 1.15, -3.35);
  trunk.rotation.z = 0.06;
  add(trunk);
  const leafGeo = new THREE.IcosahedronGeometry(1, 2);
  [
    [5.3, 1.85, -3.3, 0.38],
    [5.65, 1.7, -3.4, 0.3],
    [5.45, 2.1, -3.45, 0.3],
    [5.2, 1.6, -3.2, 0.24],
    [5.6, 2.0, -3.15, 0.26],
  ].forEach(([x, y, z, r]) => {
    const f = new THREE.Mesh(leafGeo, mats.leaf);
    f.position.set(x, y, z);
    f.scale.set(r, r * 0.8, r);
    add(f);
  });
  box(0.45, 0.42, 2.6, mats.oak, 5.6, 0.21, 1.6);
  const matGeo = new THREE.CylinderGeometry(0.075, 0.075, 0.44, 20);
  ["#8fa081", "#d9c6ad", "#46563c", "#e7a37a"].forEach((c, i) => {
    const m = new THREE.Mesh(matGeo, new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 }));
    m.rotation.z = Math.PI / 2;
    m.position.set(5.6, 0.5, 0.75 + i * 0.17);
    add(m);
  });

  /* reformers */
  const geos = reformerGeometry();
  Object.values(geos).forEach((g) => disposables.push(g));
  const haloTex = haloTexture();
  const haloGeo = new THREE.PlaneGeometry(1.25, 2.95);
  const towelGeo = new THREE.CylinderGeometry(0.065, 0.065, 0.5, 18);
  const bottleGeo = new THREE.CylinderGeometry(0.034, 0.034, 0.22, 16);
  const hitGeo = new THREE.BoxGeometry(0.95, 1.0, 2.7);
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  disposables.push(haloTex, haloGeo, towelGeo, bottleGeo, hitGeo, hitMat, shadeGeo, bulbGeo, leafGeo, matGeo);

  const build = (uph: THREE.Color) => {
    const g = new THREE.Group();
    for (const k of ["oak", "metal", "pad", "spring", "rope"] as const) g.add(new THREE.Mesh(geos[k], mats[k]));
    const um = new THREE.MeshStandardMaterial({ color: uph.clone(), roughness: 0.6 });
    disposables.push(um);
    g.add(new THREE.Mesh(geos.uph, um));
    return { g, um };
  };

  type R = {
    g: THREE.Group;
    um: THREE.MeshStandardMaterial;
    props: THREE.Group;
    halo: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
    hit: THREE.Mesh;
    state: Spot;
    glow: number;
  };
  const reformers: R[] = POS.map((p, i) => {
    const { g, um } = build(UPH.free);
    g.position.copy(p);
    add(g);
    const props = new THREE.Group();
    const towel = new THREE.Mesh(towelGeo, mats.towel);
    towel.rotation.z = Math.PI / 2;
    towel.position.set(0, 0.49, -0.12);
    const bottle = new THREE.Mesh(bottleGeo, mats.bottle);
    bottle.position.set(0.18, 0.53, 1.03);
    props.add(towel, bottle);
    props.visible = false;
    g.add(props);
    props.traverse((c) => (c.castShadow = c.receiveShadow = true));
    const haloMat = new THREE.MeshBasicMaterial({
      color: "#ec9358",
      alphaMap: haloTex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    disposables.push(haloMat);
    const halo = new THREE.Mesh(haloGeo, haloMat);
    halo.rotation.x = -Math.PI / 2;
    halo.position.set(p.x, 0.006, p.z);
    scene.add(halo);
    const hit = new THREE.Mesh(hitGeo, hitMat);
    hit.position.set(p.x, 0.5, p.z);
    hit.userData.index = i;
    scene.add(hit);
    const numTex = numberTexture(i + 1);
    const numMat = new THREE.MeshBasicMaterial({ map: numTex, transparent: true, opacity: 0.75, depthWrite: false });
    disposables.push(numTex, numMat);
    const num = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.34), numMat);
    num.rotation.x = -Math.PI / 2;
    num.position.set(p.x, 0.005, p.z + L / 2 + 0.24);
    scene.add(num);
    return { g, um, props, halo, hit, state: "free", glow: 0 };
  });

  // the instructor's reformer faces the class
  const coach = build(UPH.coach);
  coach.g.rotation.y = -Math.PI / 2;
  coach.g.position.set(0, 0, 3.3);
  add(coach.g);

  /* camera framing */
  const corners: THREE.Vector3[] = [];
  for (const x of [ROOM.x0, ROOM.x1]) for (const y of [0, ROOM.h]) for (const z of [ROOM.z0, ROOM.z1]) corners.push(new THREE.Vector3(x, y, z));
  const tmp = new THREE.Vector3();
  let baseTheta = 0;
  let basePhi = 0;
  let dist = 20;
  const sph = new THREE.Spherical();
  const placeCamera = (theta: number, phi: number, d: number) => {
    sph.set(d, phi, theta);
    camera.position.setFromSpherical(sph).add(target);
    camera.lookAt(target);
    camera.updateMatrixWorld();
  };
  const fit = () => {
    const r = host.getBoundingClientRect();
    if (!r.width || !r.height) return;
    renderer.setSize(r.width, r.height, false);
    camera.aspect = r.width / r.height;
    camera.fov = opts.compact() ? 34 : 26;
    const top = opts.compact() ? 0.66 : 0.84; // keep clear of the hour badge
    camera.updateProjectionMatrix();
    const dir = opts.compact() ? new THREE.Vector3(0.16, 1.05, 0.62) : new THREE.Vector3(0.56, 0.66, 1);
    sph.setFromVector3(dir.normalize());
    baseTheta = sph.theta;
    basePhi = sph.phi;
    let lo = 4;
    let hi = 80;
    for (let it = 0; it < 26; it++) {
      const mid = (lo + hi) / 2;
      placeCamera(baseTheta, basePhi, mid);
      const ok = corners.every((c) => {
        tmp.copy(c).project(camera);
        return Math.abs(tmp.x) < 0.975 && tmp.y < top && tmp.y > -0.9;
      });
      if (ok) hi = mid;
      else lo = mid;
    }
    dist = hi;
    placeCamera(baseTheta, basePhi, dist);
  };
  fit();
  const ro = new ResizeObserver(fit);
  ro.observe(host);

  /* light state */
  const cur = lightAt({ el: 0.6, az: Math.PI });
  let tgt = lightAt({ el: 0.6, az: Math.PI });
  const applyLight = () => {
    sun.position.copy(cur.dir).multiplyScalar(30);
    sun.color.copy(cur.sun);
    sun.intensity = cur.sunI;
    hemi.intensity = cur.hemi;
    hemi.color.copy(cur.hemiSky);
    scene.environmentIntensity = cur.env;
    for (const l of lamps) l.intensity = cur.lamp;
    mats.bulb.emissiveIntensity = cur.lamp * 1.6;
    const col = skyGeo.attributes.color as THREE.BufferAttribute;
    for (const i of [0, 1]) col.setXYZ(i, cur.top.r, cur.top.g, cur.top.b);
    for (const i of [2, 3]) col.setXYZ(i, cur.bot.r, cur.bot.g, cur.bot.b);
    col.needsUpdate = true;
  };
  const snap = () => {
    cur.dir.copy(tgt.dir);
    cur.sun.copy(tgt.sun);
    cur.top.copy(tgt.top);
    cur.bot.copy(tgt.bot);
    cur.sunI = tgt.sunI;
    cur.hemi = tgt.hemi;
    cur.hemiSky.copy(tgt.hemiSky);
    cur.env = tgt.env;
    cur.lamp = tgt.lamp;
  };
  snap();
  applyLight();

  /* picking */
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const hits = reformers.map((r) => r.hit);
  let hovered: number | null = null;
  let selected: number | null = null;
  const pick = (e: PointerEvent | MouseEvent) => {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const h = ray.intersectObjects(hits, false)[0];
    return h ? (h.object.userData.index as number) : null;
  };
  let pointer = { x: 0, y: 0, inside: false };
  const onMove = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    pointer = { x: ((e.clientX - r.left) / r.width) * 2 - 1, y: ((e.clientY - r.top) / r.height) * 2 - 1, inside: true };
    if (e.pointerType === "touch") return;
    const i = pick(e);
    if (i !== hovered) {
      hovered = i;
      opts.onHover(i);
    }
    canvas.style.cursor = i === null ? "" : reformers[i].state === "free" ? "pointer" : "not-allowed";
  };
  const onLeave = () => {
    pointer.inside = false;
    if (hovered !== null) {
      hovered = null;
      opts.onHover(null);
    }
  };
  const onClick = (e: MouseEvent) => {
    const i = pick(e);
    if (i !== null) opts.onPick(i);
  };
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerleave", onLeave);
  canvas.addEventListener("click", onClick);

  let visible = true;
  const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
  io.observe(host);

  /* overlays follow their reformer on screen */
  const placeLabel = (el: HTMLElement, i: number | null, y: number) => {
    if (i === null) return;
    tmp.copy(POS[i]).setY(y).project(camera);
    const r = host.getBoundingClientRect();
    const x = (tmp.x * 0.5 + 0.5) * r.width;
    const yy = (-tmp.y * 0.5 + 0.5) * r.height;
    el.style.transform = `translate(${x.toFixed(1)}px, ${yy.toFixed(1)}px) translate(-50%, -100%)`;
  };

  let raf = 0;
  let prev = performance.now();
  let time = 0;
  let ox = 0;
  let oy = 0;
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - prev) / 1000);
    prev = now;
    if (!visible || document.hidden) return;
    time += dt;
    const k = opts.reduced ? 1 : 1 - Math.exp(-dt * 2.4);
    cur.dir.lerp(tgt.dir, k).normalize();
    cur.sun.lerp(tgt.sun, k);
    cur.top.lerp(tgt.top, k);
    cur.bot.lerp(tgt.bot, k);
    cur.sunI += (tgt.sunI - cur.sunI) * k;
    cur.hemi += (tgt.hemi - cur.hemi) * k;
    cur.hemiSky.lerp(tgt.hemiSky, k);
    cur.env += (tgt.env - cur.env) * k;
    cur.lamp += (tgt.lamp - cur.lamp) * k;
    applyLight();

    // a little parallax so the room feels like a place, not a picture
    if (!opts.reduced) {
      const tx = pointer.inside ? pointer.x * 0.07 : Math.sin(time * 0.25) * 0.02;
      const ty = pointer.inside ? pointer.y * 0.035 : 0;
      ox += (tx - ox) * Math.min(1, dt * 3);
      oy += (ty - oy) * Math.min(1, dt * 3);
      placeCamera(baseTheta + ox, basePhi + oy, dist);
    }

    const pulse = 0.5 + 0.5 * Math.sin(time * 3.2);
    reformers.forEach((r, i) => {
      const isPick = selected === i;
      const want = isPick || r.state === "mine" ? UPH.pick : r.state === "taken" ? UPH.taken : UPH.free;
      r.um.color.lerp(want, opts.reduced ? 1 : Math.min(1, dt * 8));
      const glow = isPick ? 0.38 + pulse * 0.22 : hovered === i && r.state === "free" ? 0.2 : r.state === "mine" ? 0.22 : 0;
      r.glow += (glow - r.glow) * Math.min(1, dt * 10);
      r.halo.material.opacity = r.glow;
      r.um.emissive.copy(UPH.pick).multiplyScalar(isPick ? 0.08 + pulse * 0.05 : 0);
    });

    placeLabel(opts.tip, hovered, 1.0);
    placeLabel(opts.pin, selected, 1.05);
    renderer.render(scene, camera);
  };
  raf = requestAnimationFrame(frame);

  return {
    setTime(when, instant) {
      tgt = lightAt(sunAt(when));
      if (instant || opts.reduced) {
        snap();
        applyLight();
      }
    },
    setSpots(s) {
      s.forEach((state, i) => {
        reformers[i].state = state;
        reformers[i].props.visible = state !== "free";
      });
    },
    setSelected(i) {
      selected = i;
    },
    destroy() {
      cancelAnimationFrame(raf);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerleave", onLeave);
      canvas.removeEventListener("click", onClick);
      ro.disconnect();
      io.disconnect();
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh && m.geometry) m.geometry.dispose();
      });
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
    },
  };
}
