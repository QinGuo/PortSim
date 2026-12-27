import * as T from "three";

type XYZ = [number, number, number];
// Surroundings seen from the pedestrian camera. Geometry stays in local metres
// so the small set can be culled and released independently of the whole bay.
export function tangStreet(scene: T.Scene) {
  let seed = 24125;
  function rand() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const pi = Math.PI,
    tau = pi * 2,
    up = new T.Vector3(0, 1, 0);
  const flat = new T.MeshStandardMaterial({ roughness: 0.76 });
  const litGlass = new T.MeshStandardMaterial({ color: 0xffe4a6, emissive: 0xffac3e, emissiveIntensity: 2.4 });
  const leaves = new T.MeshStandardMaterial({ roughness: 0.86, side: T.DoubleSide });
  function batch(geo: T.BufferGeometry, mat: T.Material = flat, shadow = true) {
    const dummy = new T.Object3D();
    const matrices: T.Matrix4[] = [],
      colors: T.Color[] = [];
    return {
      put(p: XYZ, d: XYZ, col: number, rot: XYZ | T.Quaternion = [0, 0, 0], shade = 1) {
        dummy.position.set(...p);
        dummy.scale.set(...d);
        if (rot instanceof T.Quaternion) dummy.quaternion.copy(rot);
        else dummy.rotation.set(...rot);
        dummy.updateMatrix();
        matrices.push(dummy.matrix.clone());
        colors.push(new T.Color(col).multiplyScalar(shade));
      },
      done() {
        const mesh = new T.InstancedMesh(geo, mat, matrices.length);
        matrices.forEach((m, i) => {
          mesh.setMatrixAt(i, m);
          mesh.setColorAt(i, colors[i]);
        });
        mesh.receiveShadow = true;
        mesh.castShadow = shadow;
        mesh.computeBoundingSphere();
        scene.add(mesh);
        return mesh;
      },
    };
  }
  const blocks = batch(new T.BoxGeometry()),
    round = batch(new T.CylinderGeometry(1, 1, 1, 12)),
    glass = batch(new T.SphereGeometry(1, 16, 10), litGlass, false);
  const shrub = batch(new T.SphereGeometry(1, 12, 9), flat, false);
  const twig = batch(new T.SphereGeometry(1, 7, 5), leaves);
  const road = batch(new T.BoxGeometry(), flat, false);
  const leafColors = [0x347560, 0x619543, 0x92af45, 0xb2bf53, 0x467147, 0x749441];
  function rod(a: XYZ, b: XYZ, r: number, col: number) {
    const p = new T.Vector3(...a),
      q = new T.Vector3(...b),
      v = q.clone().sub(p);
    round.put(
      p.lerp(q, 0.5).toArray(),
      [r, v.length(), r],
      col,
      new T.Quaternion().setFromUnitVectors(up, v.normalize()),
    );
  }
  const green = 0x235850,
    ivory = 0xffebc7,
    brass = 0xc38747,
    iron = 0x283f41;
  // Broad joints and alternating slabs on the port promenade.
  road.put([0, -0.147, 0], [74, 0.201, 52], 0x927860);
  for (let i = -14; i < 22; i++)
    for (let j = -6; j < 14; j++) {
      road.put(
        [i * 0.652 + (j % 2) * 0.326, -0.043, j * 0.475],
        [0.643, 0.082, 0.464],
        0xb7a288,
        [0, 0, 0],
        0.88 + 0.22 * rand(),
      );
    }
  for (let i = -10; i <= 16; i++) {
    blocks.put([i * 0.912, -0.04, 6.47], [0.898, 0.17, 0.31], 0xd6cbb3);
    if (i % 3 === 0) road.put([i * 0.912, -0.113, 8.3], [1.12, 0.01, 0.12], 0xffe7aa);
  }
  road.put([0, -0.201, 10], [74, 0.152, 6.78], 0x4c6267);
  // Street trees: branching trunks, leaf clusters and small individual blades.
  function tree(x: number, z: number, h: number, pink = false) {
    const trunk = 0x6b4734;
    rod([x, -0.06, z], [x + 0.17, h * 0.76, z - 0.03], 0.11, trunk);
    round.put([x, 0.175, z], [0.43, 0.41, 0.43], 0x8e795e);
    round.put([x, 0.36, z], [0.467, 0.095, 0.467], 0xb9986e);
    shrub.put([x + 0.14, h * 0.92, z], [1.05, 0.78, 1.02], pink ? 0xd87b7d : leafColors[0], [0, 0.4, 0], 0.78);
    for (let i = 0; i < 12; i++) {
      const angle = i * 2.4,
        rad = 0.23 + rand() * 1.33;
      const a = x + Math.sin(angle) * rad,
        b = z + Math.cos(angle) * rad,
        y = h + 0.59 * rand() - 0.39 * rad;
      rod([x + 0.09, h * (0.43 + rand() * 0.3), z], [a, y, b], 0.045 + rand() * 0.02, trunk);
      const tint = pink ? 0xd57778 : leafColors[i % 6];
      shrub.put([a, y, b], [0.68, 0.55, 0.65], tint, [0, i, 0.2], 0.74);
      shrub.put(
        [a + Math.sin(angle + 0.9) * 0.26, y - 0.12, b + Math.cos(angle + 0.9) * 0.24],
        [0.52, 0.44, 0.5],
        pink ? 0xe89390 : leafColors[(i + 2) % 6],
        [0, i + 1, 0.1],
        0.84,
      );
      for (let k = 0; k < 48; k++) {
        const az = rand() * tau,
          d = Math.acos(2 * rand() - 1),
          r = 0.44 + rand() * 0.26;
        const u = Math.sin(az) * Math.sin(d) * r,
          v = Math.cos(d) * r * 0.75,
          w = Math.cos(az) * Math.sin(d) * r;
        const c = pink ? [0xffaf9c, 0xda4d68, 0xfe9472, 0xffdabe][k % 4] : leafColors[Math.floor(rand() * 6)];
        twig.put(
          [a + u, y + v, b + w],
          [0.056 + rand() * 0.036, 0.038, 0.068 + rand() * 0.042],
          c,
          [rand() * 2, rand() * 6, rand() * 2],
          0.79 + v * 0.24 + rand() * 0.36,
        );
      }
    }
  }
  tree(-5.72, 4.86, 5.03);
  tree(5.15, 4.94, 4.48, true);
  tree(7.9, -1.11, 4.03);
  tree(11.4, 5.72, 4.8);
  tree(14.3, 1.72, 4.05);
  tree(-4.3, -4.7, 5.5, true);
  for (let i = 0; i < 8; i++) tree(-10 + i * 4, -10 - rand() * 5, 6 + rand() * 2.7, i === 4);
  // Fluted lamps, brass collars, finials and milk-glass globes.
  for (const x of [-4.73, 4.3, 9.8, 16.1]) {
    const z = 5.61;
    for (const [y, r, h, c] of [
      [0.16, 0.18, 0.35, iron],
      [0.36, 0.166, 0.055, brass],
      [0.6, 0.112, 0.5, iron],
      [1.67, 0.064, 2.14, iron],
      [2.64, 0.13, 0.07, brass],
      [2.74, 0.19, 0.122, iron],
      [3.24, 0.24, 0.08, iron],
      [3.35, 0.09, 0.15, brass],
    ]) {
      round.put([x, y, z], [r, h, r], c);
    }
    glass.put([x, 3, z], [0.211, 0.32, 0.211], 0xffd695);
    for (const a of [0, 1.57, 3.14, 4.71])
      rod(
        [x + 0.14 * Math.cos(a), 2.76, z + 0.14 * Math.sin(a)],
        [x + 0.224 * Math.cos(a), 3.22, z + 0.224 * Math.sin(a)],
        0.018,
        iron,
      );
  }
  // Sunlit row of neighbouring arcades, receding toward the elevated railway.
  for (const [x, z, front] of [
    [7, -1.15, green],
    [-7.6, -3.9, 0xa4492a],
    [0, -6.63, 0x266955],
    [13, -2.55, 0x9c6436],
    [19, -1.32, green],
  ]) {
    blocks.put([x, 2.28, z], [5.95, 4.63, 5.36], ivory);
    for (const side of [-1, 1])
      blocks.put([x + side * 1.5, 5.01, z], [3.44, 0.21, 5.8], front, [0, 0, -side * 0.35]);
    for (let j = -2; j <= 2; j++) {
      blocks.put([x + j, 1.84, z + 2.71], [0.98, 2.66, 0.14], front);
      blocks.put([x + j, 1.91, z + 2.79], [0.83, 2.37, 0.06], j % 2 ? 0x365e59 : 0x699386);
      blocks.put([x + j, 2.33, z + 2.83], [0.9, 0.095, 0.06], green);
    }
    for (let j = -5; j <= 5; j++)
      blocks.put([x + j * 0.503, 3.29, z + 3.25], [0.51, 0.115, 1.36], j % 2 ? ivory : front, [0.31, 0, 0]);
    for (let j = -2; j < 3; j++) {
      blocks.put([x - 2.989, 1.81, z + j], [0.1, 2.61, 0.89], green);
      blocks.put([x - 3.05, 1.83, z + j], [0.045, 2.36, 0.72], 0x315954);
    }
  }
  for (let j = -3; j < 6; j++) {
    const x = j * 5.5,
      z = -18 + rand() * 2;
    const steps = 3 + Math.floor(rand() * 4);
    for (let i = 0; i < steps; i++) {
      const y = 1.36 + i * 2.63;
      blocks.put([x, y, z], [4.98, 2.62, 4.9], 0x9ab0b1);
      blocks.put([x, y + 0.91, z], [5.34, 0.28, 5.18], 0xfff1d6);
      for (let p = -1; p <= 1; p++)
        blocks.put([x + p * 1.5, y, z + 2.46], [1.29, 1.41, 0.18], p === 1 ? 0xe2bb83 : 0x416578);
    }
    shrub.put([x, steps * 2.62, z + 1.55], [2.53, 0.57, 0.74], green);
    blocks.put([x, 2.39, -8.18], [0.56, 4.85, 0.68], 0xd5c1a5);
  }
  blocks.put([0, 4.89, -8.18], [60, 0.45, 2.6], 0xd7c2ab);
  const trainBatch = batch(new T.BoxGeometry(), flat, false);
  for (let j = 0; j < 4; j++) {
    const x = j * 7.3;
    trainBatch.put([x, 5.94, -8.18], [7.06, 1.52, 1.73], ivory);
    trainBatch.put([x, 5.57, -7.3], [7.07, 0.15, 0.051], 0xd85c32);
    for (let i = -3; i <= 3; i++) trainBatch.put([x + i * 0.96, 6.09, -7.3], [0.78, 0.66, 0.068], 0x395f64);
  }
  // Flower boxes with mixed geraniums and glossy leaves in front of the glazing.
  function planter(x: number, y: number, z: number, w: number, small = false) {
    const s = small ? 0.51 : 1;
    blocks.put([x, y + 0.18 * s, z], [w, 0.36 * s, 0.45 * s], 0x97613d);
    for (const k of [0, 0.31])
      blocks.put([x, y + (k + 0.036) * s, z], [w + 0.044, 0.07 * s, 0.476 * s], 0xd29765);
    for (let j = 0; j < Math.round(w * 28); j++) {
      const px = x + (rand() - 0.5) * w,
        pz = z + (rand() - 0.5) * 0.44 * s,
        py = y + (0.36 + rand() * 0.19) * s;
      shrub.put([px, py, pz], [0.16 * s, 0.145 * s, 0.157 * s], leafColors[j % 6], [0.1, 1, 0.45]);
      for (let k = 0; k < 5; k++) {
        twig.put(
          [px + (rand() - 0.5) * 0.34 * s, py + rand() * 0.18 * s, pz + (rand() - 0.5) * 0.28 * s],
          [0.053 * s, 0.025 * s, 0.126 * s],
          leafColors[k],
          [1.9 * rand(), tau * rand(), tau * rand()],
        );
      }
      if (j % 2) continue;
      const f = [0xff6a58, 0xffae9c, 0xffcf95, 0xffefe4][(j % 7) % 4];
      for (let k = 0; k < 5; k++) {
        const a = (k * tau) / 5;
        shrub.put(
          [px + 0.052 * s * Math.cos(a), py + (0.153 + 0.045 * Math.sin(a)) * s, pz + 0.069 * s],
          [0.043 * s, 0.048 * s, 0.05 * s],
          f,
          [0.1, a, 0.1],
        );
      }
      shrub.put([px, py + 0.153 * s, pz + 0.121 * s], [0.029 * s, 0.029 * s, 0.035 * s], 0xf8b54c);
    }
  }
  for (const p of [
    [6.2, 0, 2.05, 1.75],
    [8.96, 0, 2.05, 1.64],
    [4.02, 0, 1.01, 1.36],
    [-5.9, 0, -0.86, 2.01],
    [10.4, 0, 4.47, 2.3],
  ])
    planter(p[0], p[1], p[2], p[3]);
  planter(2.51, 1.002, 1.73, 0.62, true);
  // A small mint delivery scooter parked outside the adjoining wonton shop.
  const tire = batch(new T.TorusGeometry(0.254, 0.056, 10, 32));
  const rim = batch(new T.TorusGeometry(0.183, 0.018, 6, 24));
  const mint = 0x5fb7a1,
    rubber = 0x272b2a;
  const sx = 5.83,
    sz = 3.24;
  for (const x of [sx - 0.63, sx + 0.63]) {
    tire.put([x, 0.31, sz], [1, 1, 1], rubber);
    rim.put([x, 0.31, sz + 0.051], [1, 1, 1], 0xe6d8b2);
    rod([x, 0.31, sz - 0.06], [x, 0.31, sz + 0.057], 0.154, 0xa9b9b1);
    rod([x, 0.31, sz - 0.07], [x, 0.31, sz + 0.077], 0.071, iron);
  }
  tire.done();
  rim.done();
  rod([sx - 0.64, 0.31, sz + 0.09], [sx - 0.4, 1.11, sz + 0.09], 0.046, brass);
  blocks.put([sx - 0.082, 0.326, sz], [0.89, 0.086, 0.39], mint);
  shrub.put([sx + 0.47, 0.55, sz], [0.61, 0.342, 0.35], mint);
  shrub.put([sx + 0.405, 0.8, sz], [0.521, 0.108, 0.248], 0x663b27);
  shrub.put([sx - 0.481, 0.708, sz], [0.109, 0.43, 0.346], mint, [0, 0, 0.233]);
  shrub.put([sx - 0.428, 1.126, sz], [0.194, 0.136, 0.229], mint);
  glass.put([sx - 0.563, 1.137, sz], [0.08, 0.1, 0.106], 0xffce80);
  rod([sx - 0.392, 1.145, sz - 0.41], [sx - 0.392, 1.145, sz + 0.41], 0.031, rubber);
  for (const sg of [-1, 1]) {
    rod([sx - 0.391, 1.145, sz + 0.24 * sg], [sx - 0.41, 1.41, sz + 0.45 * sg], 0.013, iron);
    shrub.put([sx - 0.412, 1.41, sz + 0.45 * sg], [0.035, 0.088, 0.088], mint);
  }
  // A timber bench and a second row of sunlit trees frame the colonnade.
  for (let i = 0; i < 6; i++) blocks.put([8.31, 0.528, 3.52 + i * 0.093], [2.14, 0.068, 0.078], 0xbc6738);
  for (let i = 0; i < 4; i++) blocks.put([8.31, 0.69 + i * 0.114, 3.52], [2.14, 0.089, 0.071], 0xb95c36);
  for (const x of [7.46, 9.16]) {
    rod([x, 0, 3.52], [x, 1.04, 3.52], 0.045, iron);
    rod([x, 0, 3.99], [x, 0.514, 3.99], 0.042, iron);
  }
  for (const x of [4.24, 6.62, 9.68]) {
    round.put([x, 1.62, 1.82], [0.081, 3.24, 0.081], green);
    for (const y of [0.08, 2.75, 3.09]) round.put([x, y, 1.82], [0.106, 0.072, 0.106], brass);
    round.put([x + 0.33, 2.99, 2.26], [0.023, 0.51, 0.023], iron);
    glass.put([x + 0.33, 2.66, 2.26], [0.166, 0.2, 0.166], 0xffb763);
  }
  blocks.put([7, 3.94, 1.608], [3.81, 0.79, 0.173], 0x9f5f39);
  blocks.put([7, 3.94, 1.711], [3.7, 0.68, 0.06], green);
  const sign = document.createElement("canvas");
  sign.width = 512;
  sign.height = 96;
  const ctx = sign.getContext("2d")!;
  ctx.fillStyle = "#f9e5b4";
  ctx.font = "bold 72px 'Noto Serif CJK SC',serif";
  ctx.textAlign = "center";
  ctx.fillText("临 湾 云 吞", 256, 75);
  const lettering = new T.CanvasTexture(sign);
  lettering.colorSpace = T.SRGBColorSpace;
  const board = new T.Mesh(
    new T.PlaneGeometry(3.46, 0.63),
    new T.MeshBasicMaterial({ map: lettering, transparent: true, depthWrite: false }),
  );
  board.position.set(7, 3.94, 1.75);
  scene.add(board);
  const shade = document.createElement("canvas");
  shade.width = shade.height = 128;
  const c = shade.getContext("2d")!,
    g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "#301807ec");
  g.addColorStop(0.48, "#41261a9e");
  g.addColorStop(1, "#401f0c00");
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
  const shadows = batch(
    new T.PlaneGeometry(),
    new T.MeshBasicMaterial({
      map: new T.CanvasTexture(shade),
      transparent: true,
      depthWrite: false,
      opacity: 0.77,
    }),
    false,
  );
  for (const [x, z, w, d] of [
    [0.19, 3.65, 1, 0.72],
    [0, 2.93, 6.3, 1.39],
    [-2.79, 3.52, 1.4, 1.1],
    [2.76, 3.24, 1.24, 0.99],
    [-4.73, 5.61, 0.99, 0.72],
    [4.3, 5.61, 0.94, 0.75],
    [5.9, 3.24, 2.82, 1.06],
    [8.3, 3.85, 3.28, 1.45],
    [7, 1.55, 7, 2],
  ]) {
    shadows.put([x, 0.002, z], [w, d, 1], 0xffffff, [-pi / 2, 0, 0]);
  }
  shadows.done();

  blocks.done();
  round.done();
  glass.done();
  road.done();
  twig.done();
  shrub.done();
  const train = trainBatch.done();
  // Fine floating pollen and drifting petals use the same deterministic clock as the actors.
  const motes = batch(new T.OctahedronGeometry(1), new T.MeshBasicMaterial({ color: 0xffebb3 }), false);
  for (let i = 0; i < 105; i++)
    motes.put([rand() * 11 - 5.5, rand() * 5.5, rand() * 4.25 + 2.8], [0.0021, 0.0021, 0.0021], 0xfff3a2);
  const dust = motes.done();
  const petal = new T.InstancedMesh(
    new T.SphereGeometry(1, 6, 4),
    new T.MeshStandardMaterial({ color: 0xffb19b, roughness: 0.69 }),
    29,
  );
  scene.add(petal);
  petal.frustumCulled = false;
  const pose = new T.Object3D();
  const vapor = steam(scene);
  return (t: number) => {
    train.position.x = -16 + t * 3.48;
    dust.position.set(0.28 * Math.sin(0.74 * t), 0.13 * Math.sin(t * 0.6), 0.15 * Math.cos(t * 0.72));
    for (let i = 0; i < petal.count; i++) {
      const y = (440 + i * 1.813 - t * (0.32 + (i % 3) * 0.07)) % 5.6;
      pose.position.set(
        1.12 + ((i * 2.448) % 4.38) + 0.31 * (y - 2.8) + 0.39 * Math.sin(1.1 * t + i),
        y,
        4.2 + 0.81 * Math.cos(i * 7.44 + t * 0.28),
      );
      pose.rotation.set(i + t, Math.sin(i + t), t * 2.1 + i);
      pose.scale.set(0.024, 0.005, 0.044).multiplyScalar(Math.min(1, y * 6, (5.6 - y) * 5));
      pose.updateMatrix();
      petal.setMatrixAt(i, pose.matrix);
    }
    petal.instanceMatrix.needsUpdate = true;
    vapor(t);
  };
}

// Layered, curling translucent sheets. The billows drift independently of the camera.
function steam(scene: T.Scene) {
  const clock = { value: 0 };
  const plane = new T.PlaneGeometry(1, 1);
  for (const [x, y, z, w, h, alpha, phase] of [
    [-1.41, 1.39, 3.01, 0.95, 1.05, 0.3, 0],
    [-1.34, 1.4, 2.915, 0.62, 0.84, 0.15, 3.5],
    [1.35, 6.62, 0.855, 1.7, 2.6, 0.48, 5.1],
  ]) {
    const m = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      uniforms: { time: clock, offset: { value: phase }, opacity: { value: alpha } },
      vertexShader: `varying vec2 vUv;void main(){vUv=uv;
        vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);
        p.xy+=position.xy*vec2(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz));
        gl_Position=projectionMatrix*p;}`,
      fragmentShader: `uniform float time,offset,opacity;varying vec2 vUv;
        float hash(vec2 p){return fract(sin(dot(p,vec2(12.93,71.17)))*41723.27);}
        float noise(vec2 p){
          vec2 a=floor(p),b=fract(p);b=b*b*(3.-2.*b);
          return mix(mix(hash(a),hash(a+vec2(1.,0.)),b.x),mix(hash(a+vec2(0.,1.)),hash(a+1.),b.x),b.y);
        }
        void main(){
          vec2 uv=vUv;
          float h=uv.y,t=time*.65+offset;
          vec2 p=vec2(uv.x*5.,h*3.-t);
          float x=uv.x-.5+h*(noise(p*.8)-.54)*.48+.052*sin(7.*h-2.*t);
          float n=noise(p+vec2(t*.24,0.))*.65+noise(p*2.4)*.28+noise(p*5.8)*.12;
          float a=smoothstep(.23,.91,n)*smoothstep(0.,.12,h)*(1.-smoothstep(.16,.96,h));
          a*=1.-smoothstep(.036,.205+h*.28,abs(x));
          gl_FragColor=vec4(1.54,1.39,1.17,a*opacity);
        }`,
    });
    const sheet = new T.Mesh(plane, m);
    sheet.position.set(x, y + h * 0.5, z);
    sheet.scale.set(w, h, 1);
    sheet.renderOrder = 8;
    scene.add(sheet);
  }
  return (t: number) => {
    clock.value = t;
  };
}
