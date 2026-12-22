// Товары в 3D. По этим моделям сняты картинки, их же крутит покупатель на странице товара.
// Всё в сантиметрах, предмет стоит на y = 0, лицом к +z.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { COLORS } from "./data.js";

const v2 = (x, y) => new THREE.Vector2(x, y);
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;

/* ---------- формы ---------- */

// Ломаная [x, y, радиус скругления] → точки с настоящими дугами на углах.
function rounded(points, steps = 8) {
  const out = [];
  points.forEach((point, i) => {
    const corner = v2(point[0], point[1]);
    const radius = point[2] ?? 0;
    if (!radius || i === 0 || i === points.length - 1) return out.push(corner);
    const a = v2(points[i - 1][0], points[i - 1][1]).sub(corner);
    const b = v2(points[i + 1][0], points[i + 1][1]).sub(corner);
    const room = Math.min(a.length(), b.length()) * 0.499;
    a.normalize();
    b.normalize();
    const half = Math.acos(THREE.MathUtils.clamp(a.dot(b), -1, 1)) / 2;
    if (Math.PI / 2 - half < 1e-3) return out.push(corner);
    const cut = Math.min(radius / Math.tan(half), room);
    const r = cut * Math.tan(half);
    const centre = corner.clone().addScaledVector(a.clone().add(b).normalize(), r / Math.sin(half));
    const from = corner.clone().addScaledVector(a, cut).sub(centre).angle();
    let turn = corner.clone().addScaledVector(b, cut).sub(centre).angle() - from;
    if (turn > Math.PI) turn -= TAU;
    if (turn < -Math.PI) turn += TAU;
    const n = Math.max(3, Math.ceil((Math.abs(turn) / (Math.PI / 2)) * steps));
    for (let k = 0; k <= n; k++) out.push(v2(centre.x + r * Math.cos(from + (turn * k) / n), centre.y + r * Math.sin(from + (turn * k) / n)));
  });
  return out;
}

const mesh = (geometry, material) => new THREE.Mesh(geometry, material);
const lathe = (points, material, turns = 112) => mesh(new THREE.LatheGeometry(rounded(points), turns), material);
const latheRaw = (points, material, turns = 112) => mesh(new THREE.LatheGeometry(points, turns), material);
const arc = (cx, cy, rx, ry, from, to, n = 40) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = from + ((to - from) * i) / n;
    return v2(Math.max(0, cx + rx * Math.cos(a)), cy + ry * Math.sin(a));
  });
const spline = (points, n = 90) => new THREE.SplineCurve(points.map((p) => v2(...p))).getPoints(n);
const ball = (r, material) => mesh(new THREE.SphereGeometry(r, 64, 40), material);

// end — радиус на другом конце, shape(t) — множитель толщины вдоль трубки.
function tube(points, radius, material, { end = radius, shape = null, steps = 120, sides = 24, caps = true } = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => v3(...p)), false, "centripetal");
  const geometry = new THREE.TubeGeometry(curve, steps, radius, sides);
  if (end !== radius || shape) {
    const pos = geometry.attributes.position;
    const p = v3();
    for (let i = 0; i <= steps; i++) {
      const c = curve.getPointAt(i / steps);
      const k = shape ? shape(i / steps) : (radius + (end - radius) * (i / steps)) / radius;
      for (let j = 0; j <= sides; j++) {
        const at = i * (sides + 1) + j;
        p.fromBufferAttribute(pos, at).sub(c).multiplyScalar(k).add(c);
        pos.setXYZ(at, p.x, p.y, p.z);
      }
    }
  }
  const group = new THREE.Group();
  group.add(mesh(geometry, material));
  if (caps) {
    const a = ball(radius * (shape?.(0) ?? 1), material);
    const b = ball(shape ? radius * shape(1) : end, material);
    a.position.copy(curve.getPointAt(0));
    b.position.copy(curve.getPointAt(1));
    group.add(a, b);
  }
  return group;
}

// Плита со скруглённым контуром: лежит в плоскости xy, толщина по z.
function slab(w, h, d, r, bevel, material) {
  const x = w / 2 - bevel, y = h / 2 - bevel, q = Math.max(0.01, r - bevel);
  const s = new THREE.Shape();
  s.moveTo(-x + q, -y);
  s.lineTo(x - q, -y);
  s.absarc(x - q, -y + q, q, -Math.PI / 2, 0);
  s.lineTo(x, y - q);
  s.absarc(x - q, y - q, q, 0, Math.PI / 2);
  s.lineTo(-x + q, y);
  s.absarc(-x + q, y - q, q, Math.PI / 2, Math.PI);
  s.lineTo(-x, -y + q);
  s.absarc(-x + q, -y + q, q, Math.PI, Math.PI * 1.5);
  const geometry = new THREE.ExtrudeGeometry(s, { depth: d - bevel * 2, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 6, curveSegments: 20 });
  geometry.translate(0, 0, bevel - d / 2);
  return mesh(geometry, material);
}

// Тело вращения с вертикальными рёбрами.
function ribbed(points, { count, depth, from = 0, to = 1 }, material) {
  const rows = 140, turns = count * 14;
  const line = new THREE.SplineCurve(points.map((p) => v2(...p)));
  const pos = [], uv = [], index = [];
  for (let j = 0; j <= rows; j++) {
    const t = j / rows;
    const p = line.getPoint(t);
    const fade = THREE.MathUtils.smoothstep(t, from, from + 0.07) * (1 - THREE.MathUtils.smoothstep(t, to - 0.07, to));
    for (let i = 0; i <= turns; i++) {
      const a = (i / turns) * TAU;
      const r = p.x * (1 + depth * fade * (Math.abs(Math.cos((count * a) / 2)) - 0.64));
      pos.push(r * Math.cos(a), p.y, r * Math.sin(a));
      uv.push(i / turns, t);
      if (i < turns && j < rows) {
        const q = j * (turns + 1) + i;
        index.push(q, q + turns + 1, q + 1, q + 1, q + turns + 1, q + turns + 2);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const normal = geometry.attributes.normal;
  for (let j = 0; j <= rows; j++) {
    const a = j * (turns + 1), b = a + turns;
    const n = v3().fromBufferAttribute(normal, a).add(v3().fromBufferAttribute(normal, b)).normalize();
    normal.setXYZ(a, n.x, n.y, n.z);
    normal.setXYZ(b, n.x, n.y, n.z);
  }
  return mesh(geometry, material);
}

/* ---------- рисунок материалов ---------- */

const hash = (x, y) => {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
};
function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const top = hash(xi, yi) * (1 - u) + hash(xi + 1, yi) * u;
  const low = hash(xi, yi + 1) * (1 - u) + hash(xi + 1, yi + 1) * u;
  return top * (1 - v) + low * v;
}
const cloud = (x, y) => noise(x, y) * 0.55 + noise(x * 2.1, y * 2.1) * 0.3 + noise(x * 4.3, y * 4.3) * 0.15;

function paintTexture(w, h, pixel, srgb = true) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  const image = ctx.createImageData(w, h);
  for (let y = 0, i = 0; y < h; y++) {
    for (let x = 0; x < w; x++, i += 4) {
      const c = pixel(x, y);
      image.data[i] = c[0];
      image.data[i + 1] = c[1];
      image.data[i + 2] = c[2];
      image.data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  if (srgb) texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

const rgb = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
};
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

const cache = new Map();
const once = (key, make) => {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key);
};

// Дуб: волокна тянутся вдоль y, поперёк идут годовые кольца.
const oakMap = () =>
  once("oak", () => {
    const light = rgb("#ddb685"), dark = rgb("#a8743f");
    return paintTexture(768, 1024, (x, y) => {
      const drift = cloud(x * 0.008, y * 0.0022) * 7;
      const rings = 0.5 + 0.5 * Math.sin(x * 0.085 + drift * 3.2);
      const fibre = noise(x * 0.9, y * 0.018) * 0.5 + noise(x * 0.35, y * 0.006) * 0.5;
      const pore = noise(x * 1.7, y * 0.05) > 0.83 ? 0.3 : 0;
      return mix(light, dark, THREE.MathUtils.clamp(rings * rings * 0.42 + fibre * 0.34 + pore - 0.06, 0, 1));
    });
  });

// Ткань полотняного плетения: цвет с меланжем и карта нормалей по высоте нитей.
const THREAD = 16;
const weaveHeight = (x, y) => {
  const cx = Math.floor(x / THREAD), cy = Math.floor(y / THREAD);
  const fx = (x / THREAD) % 1, fy = (y / THREAD) % 1;
  const over = (cx + cy) % 2 === 0;
  const along = over ? fx : fy, across = over ? fy : fx;
  return Math.sin(Math.PI * across) * (0.55 + 0.45 * Math.sin(Math.PI * along));
};
const weaveMap = (hex) =>
  once(`weave${hex}`, () => {
    const base = rgb(hex);
    return paintTexture(512, 512, (x, y) => {
      const cx = Math.floor(x / THREAD), cy = Math.floor(y / THREAD);
      const fleck = hash(cx + 3, cy + 11);
      const k = 0.62 + 0.42 * weaveHeight(x, y) + (fleck - 0.5) * 0.3;
      return base.map((c) => Math.min(255, c * k + (fleck > 0.86 ? 16 : 0)));
    });
  });
const weaveNormal = () =>
  once("weaveNormal", () =>
    paintTexture(512, 512, (x, y) => {
      const w = 512, s = 1.5;
      const dx = weaveHeight((x + w - 1) % w, y) - weaveHeight((x + 1) % w, y);
      const dy = weaveHeight(x, (y + 1) % w) - weaveHeight(x, (y + w - 1) % w);
      const n = v3(dx * s, dy * s, 0.55).normalize();
      return [n.x * 127 + 128, n.y * 127 + 128, n.z * 127 + 128];
    }, false),
  );

/* ---------- материалы ---------- */

const physical = (o) => new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide, ...o });
const enamel = (hex, o) => physical({ color: hex, roughness: 0.34, clearcoat: 0.55, clearcoatRoughness: 0.16, ...o });
const matte = (hex, o) => physical({ color: hex, roughness: 0.72, ...o });
const glaze = (hex, o) => physical({ color: hex, roughness: 0.24, clearcoat: 1, clearcoatRoughness: 0.05, ...o });
const metal = (hex, roughness = 0.28) => physical({ color: hex, metalness: 1, roughness });
// У трубок волокна идут вдоль первой координаты, поэтому рисунок поворачивается (turn).
const oak = (rx = 1, ry = 1, turn = false) => {
  const map = oakMap().clone();
  map.repeat.set(rx, ry);
  if (turn) map.rotation = Math.PI / 2;
  map.needsUpdate = true;
  return physical({ map, roughness: 0.56, clearcoat: 0.12, clearcoatRoughness: 0.5 });
};
const fabric = (hex, scale) => {
  const map = weaveMap(hex).clone();
  const normalMap = weaveNormal().clone();
  for (const t of [map, normalMap]) {
    t.repeat.set(scale, scale);
    t.needsUpdate = true;
  }
  return physical({ map, normalMap, normalScale: v2(0.9, 0.9), roughness: 0.92 });
};
const tinted = (hex, distance) =>
  new THREE.MeshPhysicalMaterial({
    color: "#ffffff", roughness: 0.02, transmission: 1, ior: 1.5, thickness: 0.6,
    attenuationColor: hex, attenuationDistance: distance, side: THREE.DoubleSide, specularIntensity: 1,
  });
const opal = (lit) => physical({ color: "#fdfaf2", roughness: 0.3, clearcoat: 0.4, clearcoatRoughness: 0.12, emissive: "#ffd7a1", emissiveIntensity: lit === true ? 0.85 : lit || 0 });

const hexOf = (id) => COLORS[id].hex;

/* ---------- товары ---------- */

function domeShade(hex) {
  const g = new THREE.Group();
  g.add(latheRaw([v2(15.1, 0), v2(15.32, 0.04), v2(15.46, 0.2), ...arc(0, 0.4, 15.5, 12.2, 0, Math.PI / 2, 60)], enamel(hex)));
  g.add(latheRaw(arc(0, 0.2, 15.1, 11.8, 0, Math.PI / 2, 48), matte("#fbf8f0", { roughness: 0.6 })));
  return g;
}

const MODELS = {
  kupol(color, { lit = false, cord = true, lamp = true } = {}) {
    const g = new THREE.Group();
    const paint = enamel(hexOf(color));
    g.add(lathe([[0, 0], [9, 0, 0.5], [9, 1.7, 0.8], [0, 1.7]], paint));
    g.add(lathe([[0, 1.7], [1.75, 1.7], [1.75, 25], [0, 25]], oak(0.45, 0.9)));
    const shade = domeShade(hexOf(color));
    shade.position.y = 23.6;
    g.add(shade);
    g.add(lathe([[0, 36.1], [1.5, 36.1, 0.1], [1.5, 38, 0.6], [0, 38]], oak(0.12, 0.05)));
    const bulb = ball(3.1, opal(lit));
    bulb.position.y = 27.4;
    if (lamp) g.add(bulb);
    if (cord) g.add(tube([[0, 0.8, -8.6], [1, 0.5, -11], [6, 0.32, -14.5], [15, 0.32, -14], [24, 0.32, -18], [40, 0.32, -30], [70, 0.32, -44]], 0.3, fabric(hexOf(color), 8), { steps: 260, sides: 12 }));
    return g;
  },

  kolokol(color, { lit = false, drop = 200, lamp = true } = {}) {
    const g = new THREE.Group();
    const outer = spline([[14, 0], [13.7, 2.6], [12.3, 6.6], [9.2, 10.8], [5.6, 14.4], [3.5, 17.8], [2.9, 20.4]], 90);
    g.add(latheRaw([v2(13.6, 0), v2(13.82, -0.12), ...outer], enamel(hexOf(color))));
    g.add(latheRaw(outer.map((p) => v2(Math.max(0.1, p.x - 0.4), p.y)), matte("#fcfaf3", { roughness: 0.6 })));
    g.add(lathe([[0, 20.2], [2.95, 20.2], [2.6, 24, 0.5], [0, 24]], oak(0.5, 0.2)));
    const bulb = ball(3.2, opal(lit));
    bulb.position.y = 5.4;
    if (lamp) g.add(bulb);
    const cable = mesh(new THREE.CylinderGeometry(0.28, 0.28, drop, 16), matte("#2a2a2c"));
    cable.position.y = 24 + drop / 2;
    g.add(cable);
    return g;
  },

  luna(color, { lit = false } = {}) {
    const g = new THREE.Group();
    g.add(lathe([[0, 0], [5.6, 0, 0.4], [5.2, 4.4, 0.5], [0, 4.4]], oak(0.42, 0.16)));
    const globe = ball(8.4, opal(lit));
    globe.position.y = 11.6;
    g.add(globe);
    return g;
  },

  brusok(color) {
    const hex = hexOf(color);
    const cloth = { grafit: "#4a4d54", tomat: "#d9492f", moloko: "#d9d2c1" }[color];
    const g = new THREE.Group();
    const body = mesh(new RoundedBoxGeometry(34, 17, 13, 10, 3), matte(hex, { roughness: 0.5, clearcoat: 0.15, clearcoatRoughness: 0.4 }));
    body.position.y = 9.3;
    g.add(body);
    const front = slab(30.4, 13.4, 1.4, 2.4, 0.35, fabric(cloth, 0.34));
    front.position.set(0, 9.3, 6.25);
    g.add(front);
    const knob = lathe([[0, 0], [2.5, 0], [2.5, 1.5, 0.35], [0, 1.5]], metal("#d9d6cf", 0.3));
    knob.position.set(9.6, 17.7, 0);
    const mark = mesh(new THREE.BoxGeometry(0.24, 0.12, 1.5), matte(hex));
    mark.position.set(9.6, 19.22, 1.3);
    g.add(knob, mark);
    for (const x of [-9.6, -6.4, -3.2]) {
      const key = lathe([[0, 0], [0.95, 0], [0.95, 0.5, 0.22], [0, 0.5]], matte(color === "moloko" ? "#cfc8b7" : "#f3efe4"));
      key.position.set(x, 17.68, 0);
      g.add(key);
    }
    for (const x of [-11, 11]) {
      const foot = mesh(new RoundedBoxGeometry(4, 1.2, 9, 4, 0.4), matte("#1d1e20"));
      foot.position.set(x, 0.55, 0);
      g.add(foot);
    }
    return g;
  },

  shaiba(color) {
    const hex = hexOf(color);
    const rubber = matte(hex, { roughness: 0.62 });
    const g = new THREE.Group();
    g.add(ribbed([[5.6, 0], [6.35, 0.8], [6.5, 3], [6.5, 6.6], [6.35, 9], [5.5, 9.9]], { count: 56, depth: 0.055, from: 0.1, to: 0.9 }, rubber));
    g.add(lathe([[0, 9.5], [5.55, 9.5], [5.55, 10, 0.12], [4.9, 10], [4.7, 9.72], [0, 9.72]], rubber));
    g.add(lathe([[0, 0], [5.6, 0], [5.6, 0.1], [0, 0.1]], rubber));
    const mark = matte("#f6f2e8", { roughness: 0.5 });
    const add = (w, d, x, z) => {
      const m = mesh(new RoundedBoxGeometry(w, 0.16, d, 3, 0.07), mark);
      m.position.set(x, 9.78, z);
      g.add(m);
    };
    add(1.7, 0.34, 2.6, 0);
    add(0.34, 1.7, 2.6, 0);
    add(1.7, 0.34, -2.6, 0);
    const ring = mesh(new THREE.TorusGeometry(0.62, 0.13, 16, 48), mark);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, 9.76, 0);
    g.add(ring);
    const strap = tube([[-6.2, 7.4, 1.4], [-8.6, 7.8, 2.8], [-11.4, 4.2, 4.6], [-12.4, 0.5, 5.4], [-10.4, 0.4, 7.4], [-8.4, 3.4, 6], [-6.1, 6.3, 2]], 0.34, fabric(color === "grafit" ? "#e0402a" : "#f0ebdf", 5), { steps: 160, sides: 14 });
    g.add(strap);
    return g;
  },

  nosik(color) {
    const g = new THREE.Group();
    const body = color === "stal" ? metal("#c9cbce", 0.24) : enamel(hexOf(color), { roughness: 0.42, clearcoat: 0.4 });
    const dark = matte("#1f2023", { roughness: 0.55 });
    g.add(lathe([[0, 0], [9.4, 0, 0.5], [9.4, 1.7, 0.5], [0, 1.7]], dark));
    g.add(lathe([[0, 2], [8.9, 2, 1.1], [7, 15, 0.7], [0, 15]], body));
    g.add(lathe([[0, 15], [6.1, 15, 0.2], [5.9, 15.9, 0.5], [1.4, 16.5], [0, 16.5]], body));
    g.add(lathe([[0, 16.4], [0.75, 16.4], [0.75, 17.2], [1.7, 17.6, 0.3], [1.7, 19.2, 0.6], [0, 19.2]], oak(0.12, 0.06)));
    g.add(tube([[7.6, 5.2, 0], [10.4, 5.6, 0], [12.4, 8.4, 0], [13.2, 12.6, 0], [14.6, 16.4, 0], [17.6, 18.2, 0], [19.4, 18, 0]], 1.35, body, { end: 0.62, steps: 180, sides: 32 }));
    const bend = new THREE.CubicBezierCurve3(v3(-6.5, 13.4, 0), v3(-11.5, 19.4, 0), v3(-20.6, 17.2, 0), v3(-15.4, 4.2, 0));
    const part = (a, b) => Array.from({ length: 24 }, (_, i) => bend.getPointAt(a + ((b - a) * i) / 23).toArray());
    g.add(tube(part(0, 0.5), 0.6, body, { steps: 90 }));
    g.add(tube(part(0.42, 1), 1.12, oak(0.16, 0.5, true), { steps: 140, sides: 32, shape: (t) => 0.66 + 0.34 * Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.07)) ** 0.7 }));
    return g;
  },

  para(color) {
    const g = new THREE.Group();
    const cup = (hex) => {
      const c = new THREE.Group();
      const skin = glaze(hex);
      c.add(lathe([[0, 0.5], [3.2, 0.5], [3.3, 0], [3.7, 0, 0.1], [4.3, 1.5, 1.4], [4.35, 9.1, 0.18], [3.95, 9.1, 0.18], [3.85, 1.5, 1.2], [0, 1]], skin));
      c.add(tube([[4.1, 7.6, 0], [5.8, 7.9, 0], [7.2, 6.8, 0], [7.4, 4.9, 0], [6.3, 3.1, 0], [4.1, 2.7, 0]], 0.56, skin, { steps: 90 }));
      return c;
    };
    const a = cup(hexOf(color));
    a.position.set(3.6, 0, 1.8);
    a.rotation.y = 0.35;
    const b = cup("#f6f1e6");
    b.position.set(-5.2, 0, -4.4);
    b.rotation.y = 2.75;
    g.add(a, b);
    return g;
  },

  rosa(color) {
    const g = new THREE.Group();
    const thick = tinted(hexOf(color), 0.1);
    g.add(lathe([[0, 0], [5.3, 0, 1.4], [5.5, 9.5, 5], [2.5, 16, 4], [2.5, 19, 3], [3.3, 23, 0.12], [3, 23, 0.12], [2.15, 19, 3], [2.15, 16, 4], [5.1, 9.6, 5], [4.9, 0.9, 1.2], [0, 0.9]], thick, 144));
    const glass = () => lathe([[0, 0], [3.1, 0, 0.6], [3.7, 8.2, 0.12], [3.42, 8.2, 0.12], [2.85, 1, 0.5], [0, 1]], tinted(hexOf(color), 0.085), 128);
    const a = glass();
    a.position.set(9.4, 0, 3.2);
    const b = glass();
    b.position.set(-8.8, 0, 5.4);
    g.add(a, b);
    return g;
  },

  stopka() {
    const g = new THREE.Group();
    const bowl = (r, h, hex, y) => {
      const b = lathe([[0, 0.5], [r * 0.4, 0.5], [r * 0.42, 0, 0.1], [r * 0.5, 0, 0.15], [r * 0.54, 0.8, 0.5], [r * 0.93, h * 0.52, r * 0.7], [r, h, 0.16], [r - 0.45, h, 0.16], [r * 0.88, h * 0.56, r * 0.7], [r * 0.46, 1.2, 0.8], [0, 1.1]], glaze(hex, { roughness: 0.3, clearcoat: 0.8 }));
      b.position.y = y;
      return b;
    };
    g.add(bowl(10, 6.6, "#2442c9", 0), bowl(8.5, 5.8, "#f3efe4", 3.2), bowl(7, 5, "#e3a21a", 6.1));
    return g;
  },

  rebro(color) {
    const g = new THREE.Group();
    const clay = matte(hexOf(color), { roughness: 0.66 });
    g.add(ribbed([[4.6, 0], [6.8, 2.6], [8.4, 8], [8, 13.4], [5.2, 18.6], [3.4, 21.8], [3.3, 23.8], [4, 26]], { count: 30, depth: 0.13, from: 0.02, to: 0.84 }, clay));
    g.add(latheRaw([v2(4, 26), ...arc(3.78, 26, 0.22, 0.2, 0, Math.PI, 10), ...spline([[3.56, 25.8], [2.9, 23.4], [2.95, 21.4], [4.4, 18]], 30)], glaze(hexOf(color))));
    g.add(lathe([[0, 0.02], [4.6, 0.02]], clay));
    return g;
  },

  polden(color) {
    const g = new THREE.Group();
    const disc = new THREE.Group();
    const hex = hexOf(color);
    const face = color === "moloko" ? "#f7f3e9" : hex;
    const ink = color === "moloko" ? "#1f2126" : "#f7f3e9";
    disc.add(lathe([[0, 0], [14.6, 0, 0.3], [15, 3.6, 0.5], [14.2, 3.6, 0.3], [14, 2.7], [0, 2.7]], enamel(hex)));
    disc.add(lathe([[0, 2.74], [14, 2.74]], matte(face, { roughness: 0.6 })));
    disc.rotation.x = Math.PI / 2;
    g.add(disc);
    const dark = matte(ink, { roughness: 0.5 });
    const hand = (len, tail, w, z, angle, material) => {
      const pivot = new THREE.Group();
      const m = slab(w, len + tail, 0.16, w / 2, 0.03, material);
      m.position.set(0, (len - tail) / 2, z);
      pivot.add(m);
      pivot.rotation.z = -angle;
      g.add(pivot);
    };
    for (let i = 0; i < 12; i++) {
      const big = i % 3 === 0;
      const a = (i / 12) * TAU;
      const tick = slab(big ? 0.72 : 0.36, big ? 2.6 : 1.5, 0.12, 0.14, 0.03, dark);
      const r = big ? 11.6 : 12.15;
      tick.position.set(Math.sin(a) * r, Math.cos(a) * r, 2.8);
      tick.rotation.z = -a;
      g.add(tick);
    }
    hand(7, 1.6, 0.82, 2.95, TAU * (10 / 12 + 9 / 720), dark);
    hand(10.6, 1.8, 0.56, 3.15, TAU * (9 / 60), dark);
    const red = matte(color === "tomat" ? "#f3c653" : "#e0402a", { roughness: 0.45 });
    hand(11.4, 3, 0.2, 3.32, TAU * (36 / 60), red);
    const cap = lathe([[0, 0], [0.8, 0], [0.8, 0.5, 0.15], [0, 0.5]], red);
    cap.rotation.x = Math.PI / 2;
    cap.position.z = 3.2;
    g.add(cap);
    g.children.forEach((c) => (c.position.y += 15));
    return g;
  },

  trojka(color) {
    const g = new THREE.Group();
    const wood = oak(0.5, 1.1);
    const seat = color === "dub" ? oak(1.6, 1.6) : enamel(hexOf(color), { roughness: 0.42 });
    const top = slab(34, 34, 3.2, 17, 1.1, seat);
    top.rotation.x = -Math.PI / 2;
    top.position.y = 44.4;
    if (color === "dub") top.material.map.repeat.set(0.03, 0.03);
    g.add(top);
    const feet = [];
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU + 0.52;
      const hi = v3(Math.cos(a) * 10.4, 43, Math.sin(a) * 10.4);
      const lo = v3(Math.cos(a) * 17.6, 0, Math.sin(a) * 17.6);
      const len = hi.distanceTo(lo);
      const leg = lathe([[0, 0], [1.35, 0, 0.2], [1.95, len, 0.1], [0, len]], wood, 48);
      leg.position.copy(lo);
      leg.quaternion.setFromUnitVectors(v3(0, 1, 0), hi.clone().sub(lo).normalize());
      g.add(leg);
      feet.push(lo.clone().lerp(hi, 0.36));
    }
    for (let i = 0; i < 3; i++) {
      const a = feet[i], b = feet[(i + 1) % 3];
      const rail = mesh(new THREE.CylinderGeometry(0.72, 0.72, a.distanceTo(b), 28), wood);
      rail.position.copy(a).lerp(b, 0.5);
      rail.quaternion.setFromUnitVectors(v3(0, 1, 0), b.clone().sub(a).normalize());
      g.add(rail);
    }
    return g;
  },

  bashnya(color, { lit = false } = {}) {
    const g = new THREE.Group();
    const one = (parts, hex) => {
      const s = new THREE.Group();
      let y = 0;
      for (const [shape, r, h] of parts) {
        const m = shape === "ball" ? ball(r, enamel(hex)) : lathe([[0, 0], [r, 0, h * 0.42], [r, h, h * 0.42], [0, h]], enamel(hex));
        m.position.y = shape === "ball" ? y + h / 2 : y;
        y += h;
        s.add(m);
      }
      const wax = lathe([[0, y - 0.6], [1.08, y - 0.6], [1.08, y + 14.4, 0.4], [0, y + 14.2]], physical({ color: "#fdf8ea", roughness: 0.5 }), 48);
      const wick = mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.2, 10), matte("#33302b"));
      wick.position.y = y + 14.8;
      s.add(wax, wick);
      if (lit) {
        const flame = mesh(new THREE.SphereGeometry(0.5, 24, 24), physical({ color: "#ffd38a", emissive: "#ff9a3c", emissiveIntensity: 60 }));
        flame.scale.y = 2;
        flame.position.y = y + 16.2;
        s.add(flame);
      }
      return s;
    };
    const tall = one([["disc", 5, 1.6], ["ball", 2.9, 5.2], ["disc", 4.2, 1.6], ["ball", 2.3, 4.2], ["disc", 3.3, 1.6], ["disc", 1.9, 2.2]], hexOf(color));
    const low = one([["disc", 5, 1.6], ["ball", 3.2, 5.6], ["disc", 3.3, 1.6], ["disc", 1.9, 2]], color === "gorchica" ? "#2442c9" : "#f3efe4");
    tall.position.set(-4.6, 0, -2.4);
    low.position.set(6, 0, 3);
    g.add(tall, low);
    return g;
  },

  etazhi() {
    const g = new THREE.Group();
    const box = (w, h, d, hex, lid, y, turn) => {
      const b = new THREE.Group();
      const body = mesh(new RoundedBoxGeometry(w, h, d, 6, 0.9), matte(hex, { roughness: 0.82 }));
      body.position.y = h / 2;
      const top = mesh(new RoundedBoxGeometry(w + 0.9, 2.8, d + 0.9, 6, 0.9), matte(lid, { roughness: 0.82 }));
      top.position.y = h;
      const tab = slab(3.6, 1.9, 0.3, 0.95, 0.06, metal("#d8c39a", 0.32));
      tab.position.set(0, h * 0.46, d / 2 + 0.12);
      const hole = slab(2, 0.5, 0.36, 0.25, 0.04, matte("#2b2a28"));
      hole.position.copy(tab.position).setZ(d / 2 + 0.14);
      b.add(body, top, tab, hole);
      b.position.y = y;
      b.rotation.y = turn;
      return b;
    };
    g.add(box(32, 12.6, 24, "#2442c9", "#2442c9", 0, 0.05));
    g.add(box(27, 9.6, 20, "#f3c653", "#f3c653", 14, -0.08));
    g.add(box(21.5, 7, 16, "#e0402a", "#e0402a", 25, 0.13));
    return g;
  },

  "d-abazhur"(color) {
    const g = new THREE.Group();
    const s = domeShade(hexOf(color));
    s.add(lathe([[0, 12.4], [1.5, 12.4, 0.1], [1.5, 14.2, 0.6], [0, 14.2]], oak(0.12, 0.05)));
    s.rotation.set(-0.42, 0, 0.62);
    s.position.y = 10.2;
    g.add(s);
    return g;
  },

  "d-lampa"(color, { lit = false } = {}) {
    const g = new THREE.Group();
    const b = new THREE.Group();
    b.add(latheRaw(spline([[1.35, 2.7], [1.6, 3.9], [2.7, 5.9], [3.05, 7.8], [2.5, 9.9], [1.2, 10.9], [0, 11.1]], 70), opal(lit)));
    const steel = metal("#c4c4c2", 0.26);
    const thread = [v2(0, 0.2), v2(0.5, 0.2), v2(0.7, 0.5)];
    for (let i = 0; i <= 60; i++) thread.push(v2(1.28 + 0.09 * Math.sin((i / 60) * TAU * 5), 0.6 + (i / 60) * 2.1));
    b.add(latheRaw(thread, steel));
    b.rotation.z = -1.28;
    b.position.set(-4, 2.3, 0);
    g.add(b);
    return g;
  },

  "d-shnur"(color) {
    const g = new THREE.Group();
    const cloth = fabric(hexOf(color), 9);
    const points = [];
    for (let i = 0; i <= 150; i++) {
      const a = (i / 150) * TAU * 4.5;
      const r = 8 + Math.sin(i * 0.31) * 0.35 + (i % 7) * 0.05;
      points.push([Math.cos(a) * r, 0.4 + (i / 150) * 2.3 + Math.sin(i * 0.17) * 0.12, Math.sin(a) * r * 0.94]);
    }
    const [x, y, z] = points.at(-1);
    points.push([x - 3.4, y - 0.5, z + 2.6], [x - 5, 0.8, z + 7.4], [x - 1, 0.7, z + 11]);
    g.add(tube(points, 0.36, cloth, { steps: 900, sides: 12 }));
    const dark = matte("#232427", { roughness: 0.5 });
    const plug = new THREE.Group();
    plug.add(lathe([[0, 0], [0.7, 0], [1.9, 2.4, 0.5], [1.9, 4.6, 0.3], [0, 4.6]], dark));
    for (const dx of [-0.95, 0.95]) {
      const pin = lathe([[0, 4.6], [0.24, 4.6], [0.24, 6.5, 0.12], [0, 6.5]], metal("#d2cfc6", 0.25), 32);
      pin.position.x = dx;
      plug.add(pin);
    }
    plug.rotation.set(Math.PI / 2, 0, 0);
    plug.position.set(x - 0.9, 1.9, z + 10.6);
    plug.rotation.z = -0.55;
    g.add(plug);
    return g;
  },

  "d-kryshka"(color) {
    const g = new THREE.Group();
    const lid = new THREE.Group();
    const body = color === "stal" ? metal("#c9cbce", 0.24) : enamel(hexOf(color), { roughness: 0.42, clearcoat: 0.4 });
    lid.add(lathe([[0, -1.4], [5.2, -1.4, 0.2], [5.3, 0], [6.1, 0, 0.15], [5.9, 0.9, 0.5], [1.4, 1.5], [0, 1.5]], body));
    lid.add(lathe([[4.9, -1.1], [5.5, -1.1, 0.2], [5.5, -0.5, 0.2], [4.9, -0.5]], matte("#d9573f")));
    lid.add(lathe([[0, 1.4], [0.75, 1.4], [0.75, 2.2], [1.7, 2.6, 0.3], [1.7, 4.2, 0.6], [0, 4.2]], oak(0.12, 0.06)));
    lid.rotation.set(0.5, 0, 0.2);
    lid.position.y = 3.6;
    g.add(lid);
    return g;
  },

  "d-akkum"() {
    const g = new THREE.Group();
    const pack = mesh(new RoundedBoxGeometry(7, 1.9, 4.6, 6, 0.42), matte("#2f3238", { roughness: 0.5 }));
    pack.position.y = 0.96;
    const label = slab(5.4, 3.2, 0.06, 0.3, 0.02, matte("#2442c9", { roughness: 0.45 }));
    label.rotation.x = -Math.PI / 2;
    label.position.y = 1.93;
    const bar = slab(3, 0.4, 0.06, 0.1, 0.02, matte("#f3efe4"));
    bar.rotation.x = -Math.PI / 2;
    bar.position.set(-0.8, 1.97, -0.7);
    const bar2 = slab(1.9, 0.26, 0.06, 0.08, 0.02, matte("#f3efe4"));
    bar2.rotation.x = -Math.PI / 2;
    bar2.position.set(-1.35, 1.97, 0.1);
    g.add(pack, label, bar, bar2);
    [["#e0402a", 0.5], ["#1d1e20", 0], ["#f3c653", -0.5]].forEach(([hex, z], i) =>
      g.add(tube([[3.3, 1, z], [4.6, 1.3, z * 1.3], [6.2, 0.8, z * 1.6 + 0.6], [7.4, 0.35, z + 1.5]], 0.14, matte(hex), { steps: 50, sides: 10 })),
    );
    const jack = mesh(new RoundedBoxGeometry(1.1, 0.7, 1.7, 4, 0.12), matte("#f3efe4"));
    jack.position.set(7.8, 0.36, 1.5);
    g.add(jack);
    return g;
  },

  "d-nozhka"() {
    const g = new THREE.Group();
    const leg = new THREE.Group();
    leg.add(lathe([[0, 0], [1.35, 0, 0.2], [1.95, 42, 0.15], [0, 42]], oak(0.5, 1.1), 64));
    const thread = [v2(0, 42), v2(0.7, 42)];
    for (let i = 0; i <= 70; i++) thread.push(v2(0.62 + 0.07 * Math.sin((i / 70) * TAU * 8), 42 + (i / 70) * 3));
    thread.push(v2(0, 45));
    leg.add(latheRaw(thread, metal("#cfcac0", 0.3), 48));
    leg.add(lathe([[0, -0.4], [1.3, -0.4, 0.1], [1.3, 0], [0, 0]], matte("#4a4d54")));
    leg.rotation.z = -1.36;
    leg.position.set(-22, 1.6, 0);
    leg.rotation.y = 0;
    g.add(leg);
    return g;
  },
};

export const hasModel = (id) => id in MODELS;
export function build(id, color, options) {
  const group = MODELS[id](color, options);
  group.name = id;
  return group;
}
