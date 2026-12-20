import * as T from "three";
import { read, type State } from "./game";
import { Model, vessel, ink, amber, cream, mint, coral } from "./models";
import { weather } from "./finishes";
import { ease, lift, shipMotion } from "./motion.ts";

function container(c: number) {
  const m = new Model();
  m.part(0, 0.176, 0, 0.596, 0.343, 0.451, c);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 7; i++)
      m.part(-0.253 + i * 0.084, 0.177, side * 0.227, 0.019, 0.313, 0.014, c);
    for (const y of [0.025, 0.323])
      m.part(0, y, side * 0.227, 0.61, 0.024, 0.024, ink);
    for (const z of [-0.12, 0.12])
      m.part(side * 0.299, 0.179, z, 0.013, 0.297, 0.02, cream);
  }
  return m.finish();
}
function gantry(scene: T.Scene, index: number) {
  const x = 1.32 + index * 1.32;
  const spreader = new Model(),
    trolley = new Model();
  trolley.part(0, 0, 0, 0.43, 0.17, 0.31, ink);
  trolley.part(0, -0.072, 0, 0.45, 0.055, 0.33, amber);
  spreader.part(0, 0.044, 0, 0.6, 0.083, 0.423, amber);
  for (const side of [-1, 1]) {
    spreader.part(side * 0.272, 0.017, 0, 0.052, 0.08, 0.468, ink);
    spreader.part(side * 0.212, 0.093, 0, 0.049, 0.058, 0.34, cream);
  }
  const hoist = spreader.finish(),
    cart = trolley.finish(),
    inbound = container(index ? mint : coral),
    outbound = container(index ? coral : amber);
  const cable = new Model();
  for (const dx of [-1, 1])
    for (const dz of [-1, 1])
      cable.part(dx * 0.163, 0.5, dz * 0.109, 0.016, 1, 0.016, ink);
  const carrier = new Model();
  carrier.part(0, 0.148, 0, 0.71, 0.052, 0.5, ink);
  for (const dx of [-0.28, 0.28])
    carrier.part(dx, 0.16, 0, 0.083, 0.066, 0.52, amber);
  const shuttle = carrier.finish();
  const rollers = new Model();
  for (let j = 0; j < 12; j++)
    rollers.part(
      x,
      0.137,
      4.33 + j * 0.1,
      0.064,
      0.73,
      0.064,
      ink,
      2,
      0,
      0,
      Math.PI / 2,
    );
  const track = rollers.finish();
  scene.add(track);
  const lines = cable.finish();
  scene.add(shuttle);
  scene.add(hoist, cart, lines, inbound, outbound);
  return (
    ship: ReturnType<typeof shipMotion>,
    installed: boolean,
    running: boolean,
    odd: boolean,
  ) => {
    const arriving = odd ? outbound : inbound,
      departing = odd ? inbound : outbound;
    const p = ship.phase;
    const transfer = 5.21 - 0.64 * ease(p, 26, 31);
    track.visible = running;
    shuttle.visible = running;
    shuttle.position.set(x, 0, p < 26 ? 4.57 + 0.64 * ease(p, 1, 7) : transfer);
    const job = lift(p, ship.y);
    for (const obj of [hoist, cart, lines]) obj.visible = installed;
    const z = running ? job.z : 4.98,
      y = running ? job.bottom + 0.352 : 1.42;
    hoist.position.set(x, y, z);
    cart.position.set(x, 1.894, z);
    lines.position.set(x, y + 0.073, z);
    lines.scale.y = 1.82 - y - 0.073;
    const deckX = ship.x + x - 1.84;
    arriving.visible = true;
    arriving.position.set(deckX, ship.y + 0.93, ship.z - 0.255);
    departing.position.set(x, 0.185, 4.57);
    if (!running) {
      departing.visible = false;
      return;
    }
    departing.visible = true;
    if (job.load || job.landed) arriving.position.set(x, 0.185, transfer);
    if (job.load && job.landed)
      departing.position.set(deckX, ship.y + 0.93, ship.z - 0.255);
    if (job.attached)
      (job.load ? departing : arriving).position.set(x, job.bottom, job.z);
  };
}

// Billboards expand, drift and billow as vapour rises above each open roof.
function steam(scene: T.Scene) {
  const geo = new T.PlaneGeometry(1, 1);
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      clock: { value: 0 },
      count: { value: 4 },
      volume:{value:1},
      dusk: weather.dusk,
      gold: weather.gold,
    },
    vertexShader: `uniform float clock,count,volume;varying vec2 v;varying float alpha,seed,age;
 void main(){
 float id=float(gl_InstanceID),shop=floor(id/12.);
 bool basket=shop>=4.;
 if(basket)shop-=2.;
 float a=fract(id/12.+clock*(.39+.037*shop)+shop*.171);
 float k=mod(shop,2.);
 vec3 at=vec3(-2.+(k-.5)*1.45+.3,1.54,-4.+(floor(shop/2.)-.5)*1.52+.19);
 if(basket)at+=vec3(0.,-1.205,.505);
 at.y+=(basket?.45:1.34)*a;
 at.x+=(basket?.27:1.08)*a*(.38+.22*sin(id*5.+a*4.2+clock*.9));
 at.z+=(basket?.06:.21)*a*cos(id*7.+a*7.4);
 float rot=id*1.7+a*(mod(id,2.)>.5?1.4:-1.4);
 vec2 p=vec2(position.x*cos(rot)-position.y*sin(rot),position.x*sin(rot)+position.y*cos(rot));
 vec4 mv=modelViewMatrix*vec4(at,1.);
 mv.xy+=p*(.2+.86*a)*(basket?.42:1.06);
 gl_Position=projectionMatrix*mv;
 v=uv;seed=id;age=a;
 alpha=volume*step(shop+.5,count)*.33*smoothstep(0.,.18,a)*(1.-smoothstep(.26,1.,a));
 }`,
    fragmentShader: `varying vec2 v;varying float alpha,seed,age;uniform float dusk,gold;
 float h(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
 float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
 void main(){
 vec2 c=v-.5;
 float w=n(c*5.2+vec2(seed*1.3,age*2.1))*.55+n(c*10.7-vec2(age*2.8,seed*.9))*.45;
 float d=length(c)+(w-.5)*.22;
 float puff=(1.-smoothstep(.04,.46,d))*mix(.72,1.12,w);
 vec3 dayCol=vec3(1.,.96,.9);
 vec3 sunsetCol=vec3(1.,.82,.68);
 vec3 nightCol=vec3(.78,.72,.64);
 vec3 col=mix(mix(dayCol,sunsetCol,gold*.75),nightCol,dusk*.72);
 gl_FragColor=vec4(col,alpha*puff);}`,
  });
  const mesh = new T.InstancedMesh(geo, mat, 72);
  mesh.frustumCulled = false;
  scene.add(mesh);
  return (t: number, count: number, volume:number) => {
    mat.uniforms.volume.value=volume;
    mat.uniforms.clock.value = t;
    mat.uniforms.count.value = count;
  };
}

function gulls(scene: T.Scene) {
  // Two tapered, articulated panels per wing. The outer feathers trail the wrist.
  const body = new Model();
  body.part(0, 0, 0, 0.325, 0.112, 0.12, cream, 3);
  body.part(0.117, 0.05, 0, 0.113, 0.102, 0.107, cream, 3);
  body.part(0.202, 0.043, 0, 0.097, 0.031, 0.037, amber);
  body.part(-0.151, 0.006, 0, 0.143, 0.034, 0.177, cream);
  const template = body.finish();
  const wings = new T.BufferGeometry();
  const positions = new T.BufferAttribute(new Float32Array(5 * 2 * 8 * 3), 3);
  const colors = [],
    indices = [];
  for (let i = 0; i < 10; i++) {
    for (let j = 0; j < 8; j++)
      colors.push(...new T.Color(j > 5 ? ink : 0xfffdf1).toArray());
    for (let j = 0; j < 6; j += 2) {
      const a = i * 8 + j;
      indices.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
    }
  }
  wings.setAttribute("position", positions);
  wings.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  wings.setIndex(indices);
  const flock = new T.Mesh(
    wings,
    new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: true }),
  );
  flock.castShadow = true;
  flock.frustumCulled = false;
  scene.add(flock);
  const birds = Array.from({ length: 5 }, () => {
    const b = template.clone();
    scene.add(b);
    return b;
  });
  const v = new T.Vector3();
  return (t: number, shipX: number) => {
    birds.forEach((b, i) => {
      const a = t * 0.31 + i * 0.167;
      const x = 8.27 * Math.sin(a) + 0.2,
        z = 8.8 + Math.cos(a) * 0.61 + (i % 3) * 0.17;
      const bank = 0.47 * Math.sin(a) ** 7,
        flap = (1 + Math.sin(t * 2.3 + i)) * 0.5;
      const phase = t * 10 + i * 1.67;
      const lift = 1 - ease(Math.abs(x - shipX), 1.8, 3.7);
      b.position.set(
        x,
        -0.23 +
          0.93 * (1 + Math.sin(a * 2.3 + i * 0.7)) * 0.5 +
          lift * 1.43 +
          Math.abs(bank) * 2,
        z,
      );
      b.rotation.set(
        bank,
        Math.atan2(0.61 * Math.sin(a), 8.27 * Math.cos(a)),
        0.083 * Math.sin(phase) * flap,
        "YXZ",
      );
      b.scale.setScalar(0.82 + (i % 3) * 0.1);
      b.updateMatrix();
      for (let k = 0; k < 2; k++) {
        const side = 2 * k - 1,
          angle = 0.22 + Math.sin(phase) * flap * 0.7,
          tip = flap * Math.sin(phase - 0.8) * 0.71 - 0.13;
        const wristY = Math.sin(angle) * 0.255,
          wristZ = Math.cos(angle) * 0.255;
        for (let j = 0; j < 4; j++) {
          const ext = Math.max(0, j - 1) * 0.145;
          const y = j ? wristY + ext * Math.sin(tip) : 0;
          const z = j ? wristZ + ext * Math.cos(tip) : 0.027;
          for (let edge = 0; edge < 2; edge++) {
            v.set(
              [0.085, 0.132, 0.036, -0.12][j] -
                edge * [0.164, 0.153, 0.124, 0.015][j],
              y,
              side * z,
            ).applyMatrix4(b.matrix);
            positions.setXYZ(i * 16 + k * 8 + j * 2 + edge, v.x, v.y, v.z);
          }
        }
      }
    });
    positions.needsUpdate = true;
    wings.computeVertexNormals();
  };
}
export function waterfront(scene: T.Scene) {
  const ship = vessel(),
    birds = gulls(scene),
    puffs = steam(scene);
  const cranes = [gantry(scene, 0), gantry(scene, 1)];
  const wakeMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      clock: { value: 0 },
      speed: { value: 0 },
      dusk: weather.dusk,
      gold: weather.gold,
    },
    vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 v;uniform float clock,speed,dusk,gold;
 float h(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
 float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
 void main(){
 float u=1.-v.x;
 float y=(v.y-.5)*2.;
 float spread=.17+u*.58;
 float arm=exp(-pow((abs(y)-spread)/(.075+.11*u),2.));
 float wash=exp(-pow(y/(.14+.17*u),2.))*(1.-smoothstep(.05,.92,u));
 float tex=n(vec2(u*14.-clock*2.2,y*9.5))*.65+n(vec2(u*28.-clock*3.1,y*19.))*.35;
 float fade=smoothstep(0.,.09,u)*(1.-smoothstep(.28,1.,u));
 float alpha=clamp((arm*.72+wash*.48)*fade*smoothstep(.2,.82,tex)*speed*1.15,0.,.62);
 vec3 dayCol=vec3(.88,.98,1.);
 vec3 sunsetCol=vec3(1.,.86,.72);
 vec3 nightCol=vec3(.52,.72,.92);
 vec3 col=mix(mix(dayCol,sunsetCol,gold*.72),nightCol,dusk*.76);
 gl_FragColor=vec4(col,alpha);}`,
  });
  const wake = new T.Mesh(new T.PlaneGeometry(4.4, 2.2), wakeMat);
  wake.rotation.x = -Math.PI / 2;
  scene.add(ship, wake);
  return (t: number, s: State,volume:number) => {
    const motion = shipMotion(t);
    ship.position.set(motion.x, motion.y, motion.z);
    wake.visible = motion.speed > 0.03;
    wakeMat.uniforms.clock.value = t;
    wakeMat.uniforms.speed.value = Math.min(1, motion.speed);
    wake.position.set(motion.x - 4.05, -0.618, motion.z);
    const odd = Math.floor(t / 38) % 2 === 1;
    cranes[0](motion, true, true, odd);
    cranes[1](motion, s.sites[2] >= 0, s.sites[2] >= 0 && !s.off[2], odd);
    birds(t, motion.x);
    puffs(t, read(s).stores,volume);
  };
}
