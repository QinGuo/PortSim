import * as T from "three";

// Procedural zoom>=3 closeup overlays for the three neighboring breakfast-street shops
// (j=0 海风粥铺 west, j=1 潮音豆浆 east, j=3 临湾云吞 south), matching tang-shop metre scale.
const cache = new Map<0 | 1 | 3, T.Group>();

interface NeighborSpec {
  name: string;
  label: string;
  signBg: string;
  signBg2: string;
  signBorder: string;
  signInk: string;
  tileHex: number;
  ridgeHex: number;
  rotY: number;
}

const SPECS: Record<0 | 1 | 3, NeighborSpec> = {
  0: {
    name: "HaifengCongeeDetail",
    label: "海风粥铺",
    signBg: "#173c4a",
    signBg2: "#245768",
    signBorder: "#e8cfa0",
    signInk: "#fff4d6",
    tileHex: 0x355c6e,
    ridgeHex: 0x264454,
    rotY: -Math.PI / 2,
  },
  1: {
    name: "ChaoyinSoyDetail",
    label: "潮音豆浆",
    signBg: "#6a4221",
    signBg2: "#8f5c2d",
    signBorder: "#f5d79b",
    signInk: "#fff6dc",
    tileHex: 0xc27b35,
    ridgeHex: 0x995d24,
    rotY: Math.PI / 2,
  },
  3: {
    name: "LinwanWontonDetail",
    label: "临湾云吞",
    signBg: "#15463b",
    signBg2: "#226352",
    signBorder: "#e6c478",
    signInk: "#ffefc0",
    tileHex: 0x2b6d5a,
    ridgeHex: 0x1d4f41,
    rotY: 0,
  },
};

function makeSignTexture(spec: NeighborSpec): T.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 224;
  const ctx = c.getContext("2d")!;
  const grad = ctx.createLinearGradient(0, 0, 0, c.height);
  grad.addColorStop(0, spec.signBg);
  grad.addColorStop(0.5, spec.signBg2);
  grad.addColorStop(1, spec.signBg);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.strokeStyle = spec.signBorder;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.roundRect(12, 12, c.width - 24, c.height - 24, 10);
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(22, 22, c.width - 44, c.height - 44, 7);
  ctx.stroke();
  ctx.fillStyle = spec.signInk;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = '900 132px "Noto Serif CJK SC","Songti SC","SimSun",serif';
  ctx.shadowOffsetY = 4;
  ctx.shadowBlur = 2;
  ctx.shadowColor = "rgba(8,22,20,0.65)";
  for (let i = 0; i < spec.label.length; i++) {
    ctx.fillText(spec.label[i], 512 + (i - 1.5) * 198, 114);
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.userData.sharedAsset = true;
  return tex;
}

function addBox(
  parent: T.Group,
  w: number,
  h: number,
  d: number,
  mat: T.Material,
  x: number,
  y: number,
  z: number,
  rx = 0,
  rz = 0,
) {
  const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, 0, rz);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

export function neighborDetailOverlay(j: 0 | 1 | 3): T.Group {
  const existing = cache.get(j);
  if (existing) return existing.clone(true);

  const spec = SPECS[j];
  const root = new T.Group();
  root.name = spec.name;
  root.rotation.y = spec.rotY;

  const brassMat = new T.MeshStandardMaterial({
    name: `NeighborBrass_${j}`,
    color: 0xdba54d,
    roughness: 0.36,
    metalness: 0.65,
  });
  const woodMat = new T.MeshStandardMaterial({
    name: `NeighborWood_${j}`,
    color: 0x6f3e24,
    roughness: 0.44,
    metalness: 0.04,
  });
  const tileMat = new T.MeshStandardMaterial({
    name: `NeighborTile_${j}`,
    color: spec.tileHex,
    roughness: 0.48,
    metalness: 0.02,
  });
  const ridgeMat = new T.MeshStandardMaterial({
    name: `NeighborRidge_${j}`,
    color: spec.ridgeHex,
    roughness: 0.42,
    metalness: 0.05,
  });
  const steelMat = new T.MeshStandardMaterial({
    name: `NeighborSteel_${j}`,
    color: 0xc9d2d4,
    roughness: 0.34,
    metalness: 0.72,
  });
  const ceramicMat = new T.MeshStandardMaterial({
    name: `NeighborCeramic_${j}`,
    color: 0xf4ead4,
    roughness: 0.28,
    metalness: 0.02,
  });
  const copperMat = new T.MeshStandardMaterial({
    name: `NeighborCopper_${j}`,
    color: 0xbd6e3f,
    roughness: 0.38,
    metalness: 0.62,
  });
  const lampMat = new T.MeshStandardMaterial({
    name: "Warm opaline light",
    color: 0xffdf9e,
    emissive: 0xffb454,
    emissiveIntensity: 0.65,
    roughness: 0.32,
  });
  const signMat = new T.MeshStandardMaterial({
    name: `NeighborSign_${j}`,
    map: makeSignTexture(spec),
    roughness: 0.42,
    metalness: 0.06,
  });

  // Crisp framed fascia plaque sitting slightly proud of the shop signboard bay.
  addBox(root, 4.02, 0.88, 0.14, woodMat, 0, 3.92, 2.86);
  addBox(root, 3.92, 0.8, 0.05, brassMat, 0, 3.92, 2.92);
  const signPlane = new T.Mesh(new T.PlaneGeometry(3.84, 0.74), signMat);
  signPlane.position.set(0, 3.92, 2.952);
  signPlane.receiveShadow = true;
  root.add(signPlane);

  // Glazed pantile front eave drip caps to unify sharpness with 阿棠早点 at zoom>=3.
  const eaveY = 4.46;
  addBox(root, 6.08, 0.12, 0.26, ridgeMat, 0, eaveY, 2.94);
  const dripGeo = new T.CylinderGeometry(0.115, 0.115, 0.18, 10);
  dripGeo.rotateX(Math.PI / 2);
  for (let i = -9; i <= 9; i++) {
    const cap = new T.Mesh(dripGeo, i % 2 === 0 ? tileMat : ridgeMat);
    cap.position.set(i * 0.31, eaveY + 0.08, 2.98);
    cap.castShadow = true;
    cap.receiveShadow = true;
    root.add(cap);
  }

  // Twin brass-rimmed warm opaline pendant shades beneath the front lintel.
  for (const x of [-1.42, 1.42]) {
    const z = 3.05;
    const cord = new T.Mesh(new T.CylinderGeometry(0.02, 0.02, 0.34, 8), brassMat);
    cord.position.set(x, 3.12, z);
    root.add(cord);
    const shade = new T.Mesh(
      new T.CylinderGeometry(0.09, 0.23, 0.18, 14, 1, false),
      ceramicMat,
    );
    shade.position.set(x, 2.9, z);
    shade.castShadow = true;
    root.add(shade);
    const rim = new T.Mesh(new T.TorusGeometry(0.23, 0.014, 6, 18), brassMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(x, 2.81, z);
    root.add(rim);
    const bulb = new T.Mesh(new T.SphereGeometry(0.13, 10, 8), lampMat);
    bulb.scale.set(1.2, 0.55, 1.2);
    bulb.position.set(x, 2.79, z);
    root.add(bulb);
  }

  // Shop-specific counter hardware visible clearly in overhead zoom>=3.
  if (j === 3) {
    // Copper wonton broth pot + ladle + ceramic bowl stack on the south counter ledge.
    const pot = new T.Mesh(new T.CylinderGeometry(0.32, 0.3, 0.34, 16), copperMat);
    pot.position.set(0.95, 1.22, 3.08);
    pot.castShadow = true;
    pot.receiveShadow = true;
    root.add(pot);
    const lid = new T.Mesh(new T.TorusGeometry(0.3, 0.025, 6, 16), brassMat);
    lid.rotation.x = Math.PI / 2;
    lid.position.set(0.95, 1.38, 3.08);
    root.add(lid);
    addBox(root, 0.05, 0.42, 0.04, woodMat, 1.06, 1.5, 3.08, -0.25, -0.35);
    for (let b = 0; b < 3; b++) {
      const bowl = new T.Mesh(new T.CylinderGeometry(0.12, 0.08, 0.08, 12), ceramicMat);
      bowl.position.set(-0.92, 1.08 + b * 0.075, 3.06);
      bowl.castShadow = true;
      root.add(bowl);
    }
  } else if (j === 1) {
    // Twin brushed-steel soy-milk vats + wooden ladles along the east counter.
    for (const vx of [-0.72, 0.72]) {
      const vat = new T.Mesh(new T.CylinderGeometry(0.27, 0.25, 0.46, 16), steelMat);
      vat.position.set(vx, 1.26, 3.05);
      vat.castShadow = true;
      vat.receiveShadow = true;
      root.add(vat);
      const band = new T.Mesh(new T.TorusGeometry(0.272, 0.02, 6, 16), brassMat);
      band.rotation.x = Math.PI / 2;
      band.position.set(vx, 1.44, 3.05);
      root.add(band);
      addBox(root, 0.045, 0.38, 0.04, woodMat, vx + 0.08, 1.58, 3.05, 0.2, 0.32);
    }
  } else {
    // Ceramic congee casseroles + wooden lids along the west counter.
    for (const [cx, r] of [
      [-0.78, 0.28],
      [0.62, 0.24],
    ] as const) {
      const casserole = new T.Mesh(new T.CylinderGeometry(r, r * 0.88, 0.24, 16), copperMat);
      casserole.position.set(cx, 1.18, 3.05);
      casserole.castShadow = true;
      casserole.receiveShadow = true;
      root.add(casserole);
      const lid = new T.Mesh(new T.CylinderGeometry(r * 0.96, r * 1.02, 0.06, 16), woodMat);
      lid.position.set(cx, 1.32, 3.05);
      lid.castShadow = true;
      root.add(lid);
      const knob = new T.Mesh(new T.SphereGeometry(0.048, 8, 6), brassMat);
      knob.position.set(cx, 1.38, 3.05);
      root.add(knob);
    }
  }

  root.traverse((o) => {
    if (o instanceof T.Mesh) {
      o.userData.sharedAsset = true;
      o.geometry.userData.sharedAsset = true;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        m.userData.sharedAsset = true;
        for (const v of Object.values(m)) {
          if (v instanceof T.Texture) v.userData.sharedAsset = true;
        }
      }
    }
  });

  cache.set(j, root);
  return root.clone(true);
}
