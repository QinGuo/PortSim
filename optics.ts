import * as T from "three";
import { quality } from "./daylight";
import { weather } from "./finishes";
import { shoreline, shorelineCity } from "./coast";
import { WARD_POSES } from "./relief.ts";
import { initArchTrimTexture } from "./trim-atlas";

const noise = `
float hash(vec2 p){vec3 a=fract(p.xyx*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
`;
export function optics(
  renderer: T.WebGLRenderer,
  scene: T.Scene,
  camera: T.OrthographicCamera,
  isMobile = false,
) {
  const { texture: trimTex, format: trimFormat } = initArchTrimTexture(renderer, isMobile);
  weather.archTrim.value.dispose();
  weather.archTrim.value = trimTex;
  let coast = shoreline();
  scene.add(coast.land);
  const mirror = camera.clone(),
    reflected = new T.WebGLRenderTarget(1, 1);
  const hdr = renderer.extensions.has("EXT_color_buffer_float");
  const glCtx = renderer.getContext();
  const dbgExt = glCtx.getExtension("WEBGL_debug_renderer_info");
  const unmaskedRenderer = dbgExt
    ? String(glCtx.getParameter(dbgExt.UNMASKED_RENDERER_WEBGL) || "")
    : "";
  // Avoid Mesa radeonsi OpenGL ES 3.2 HalfFloat MSAA resolve ellipse artifacts on steep cliffs.
  const maxSafeSamples = /radeonsi/i.test(unmaskedRenderer)
    ? 0
    : isMobile
      ? Math.min(2, renderer.capabilities.maxSamples || 0)
      : renderer.capabilities.maxSamples || 0;
  renderer.toneMapping = T.AgXToneMapping;
  renderer.toneMappingExposure = 1.6;
  const target = new T.WebGLRenderTarget(1, 1, {
    samples: 0,
    type: hdr ? T.HalfFloatType : T.UnsignedByteType,
    depthTexture: new T.DepthTexture(1, 1),
  });
  target.resolveDepthBuffer = true;
  if (!hdr) target.texture.colorSpace = T.SRGBColorSpace;
  const mist = { value: 0 },
    detail = { value: 1 },
    focusDepth = { value: 50.6 },
    depthNear = { value: camera.near },
    depthSpan = { value: camera.far - camera.near };
  const night = { value: 0 },
    gold = { value: 0 },
    tint = { value: new T.Color() },
    time = { value: 0 },
    shipPose = { value: new T.Vector4(1.84, -0.58, 7.28, 0) };
  const water = new T.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    uniforms: {
      time,
      tint,
      mist,
      sunVector: weather.sunVector,
      night,
      gold,
      shore: { value: coast.mask },
      shoreExtent: { value: new T.Vector2(44, 44) },
      cityMap: weather.cityMap,
      shipYaw: { value: 0 },
      wardPoses: {
        value: WARD_POSES.map(
          (p) => new T.Vector4(p.x, p.z, Math.cos(p.yaw), Math.sin(p.yaw)),
        ),
      },
      area: { value: -1 },
      reflection: { value: reflected.texture },
      mirrorVP: { value: new T.Matrix4() },
      rain: weather.rain,
      heat: weather.heat,
      shipPose,
    },
    vertexShader: `varying vec3 pos;uniform mat4 mirrorVP; varying vec2 uvMirror;
 void main(){pos=(modelMatrix*vec4(position,1.)).xyz;uvMirror=(mirrorVP*vec4(pos,1.)).xy*.5+.5;gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);}`,
    fragmentShader: `varying vec3 pos;varying vec2 uvMirror;
 uniform float time,night,gold,rain,heat,area,cityMap,shipYaw;uniform vec3 tint,sunVector;uniform vec4 shipPose,wardPoses[4];uniform vec2 shoreExtent;uniform float mist;uniform sampler2D shore,reflection;
 ${noise}
 float shipHullSDF(vec2 p, vec2 c){
 vec2 d0=p-c;
 float sc=cos(shipYaw), ss=sin(shipYaw);
 vec2 q=vec2(d0.x*sc-d0.y*ss, d0.x*ss+d0.y*sc);
 // Curved-bow harbor cargo vessel footprint (~4.36 x 1.22).
 float bowTaper=mix(1.,0.22,smoothstep(0.65,2.18,q.x));
 float sternTaper=mix(1.,0.52,smoothstep(-1.45,-2.16,q.x));
 float halfB=0.61*bowTaper*sternTaper;
 vec2 d=vec2(abs(q.x)-2.16,abs(q.y)-halfB);
 return length(max(d,0.))+min(max(d.x,d.y),0.);
 }
 float waveH(vec2 p,float t,float micro){
 vec2 q1=vec2(p.x*.86-p.y*.50,p.x*.50+p.y*.86);
 float w=sin(q1.y*1.32+t*.82+sin(q1.x*.55)*.6)*.028;
 w+=(noise(q1*vec2(1.05,1.65)-t*.42)-.5)*.054;
 w+=micro*(noise(vec2(p.x*1.8+p.y*1.5,-p.x*1.5+p.y*1.8)+t*.46)-.5)*.032;
 return w;
 }
 float caustics(vec2 p,float t){
 vec2 a=p*2.15+vec2(t*.21,-t*.16);
 vec2 b=p*3.05-vec2(t*.17,t*.23);
 float c1=abs(sin(a.x+sin(a.y*1.25+t*.45))*cos(a.y+cos(a.x*1.12-t*.35)));
 float c2=abs(sin(b.x*1.18-cos(b.y+t*.38))*cos(b.y*1.08+sin(b.x-t*.29)));
 return pow(clamp(1.-min(c1,c2),0.,1.),4.2);
 }
 vec2 toLocal(vec2 wp, vec4 wpPose){
   vec2 d=wp-wpPose.xy;
   return vec2(d.x*wpPose.z-d.y*wpPose.w, d.x*wpPose.w+d.y*wpPose.z);
 }
 void main(){
 float px=max(fwidth(pos.x),fwidth(pos.z));
 float micro=1.-smoothstep(.045,.22,px);
 float eps=.055;
 float hC=waveH(pos.xz,time,micro);
 float hR=waveH(pos.xz+vec2(eps,0.),time,micro);
 float hU=waveH(pos.xz+vec2(0.,eps),time,micro);
 vec3 N=normalize(vec3(hC-hR,eps*2.55,hC-hU));
 vec3 V=normalize(vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]));
 vec3 L=normalize(sunVector);
 vec3 H=normalize(V+L);
 float NoV=clamp(dot(N,V),0.,1.);
 float fresnel=.06+.64*pow(1.-NoV,3.0);
 // Isotropic cross-rotated swells with organic domain warp (zero distant stripes).
 vec2 q1=vec2(pos.x*.84-pos.z*.54,pos.x*.54+pos.z*.84);
 vec2 q2=vec2(pos.x*.48+pos.z*.88,-pos.x*.88+pos.z*.48);
 float swell=noise(pos.xz*.42+time*.15);
 float n=noise(q1*vec2(1.18,1.58)+vec2(time*.34+(swell-.5)*.55,time*.40));
 float ripple=noise(q2*vec2(1.12,1.62)-vec2(time*.30,time*.26-(swell-.5)*.45));
 float coast=length(max(abs(pos.xz)-vec2(8.22,6.21),0.));
 if(cityMap>.5){
   coast=99.;
   for(int i=0;i<4;i++){
     vec2 lp=toLocal(pos.xz,wardPoses[i]);
     coast=min(coast,length(max(abs(lp)-vec2(8.22,6.21),0.)));
   }
 }
 vec4 rawShore=cityMap>.5?texture2D(shore,vec2(pos.x/shoreExtent.x+.5,pos.z/shoreExtent.y+.5)):texture2D(shore,pos.xz/44.+.5);
 float rawDepth=1.5-rawShore.r*2.;
 // Wave-refracted seabed coordinates for crisp underwater reef contours & caustics.
 vec2 refrXZ=pos.xz+N.xz*clamp(rawDepth*0.32,0.0,0.15);
 vec4 refrShore=cityMap>.5?texture2D(shore,vec2(refrXZ.x/shoreExtent.x+.5,refrXZ.y/shoreExtent.y+.5)):texture2D(shore,refrXZ/44.+.5);
 float depth=1.5-refrShore.r*2.;
 float obstProx=rawShore.b;
 float shelf=1.-smoothstep(.01,1.48,depth);
 float reefN=noise(refrXZ*.58+vec2(2.4,-1.7))*.6+noise(refrXZ*1.45-vec2(4.1,3.2))*.4+refrShore.g*.18;
 float headland=exp(-dot(refrXZ-vec2(-2.6,10.65),refrXZ-vec2(-2.6,10.65))/12.5)+exp(-dot(refrXZ-vec2(10.8,6.8),refrXZ-vec2(10.8,6.8))/16.);
 if(cityMap>.5){
   headland=0.;
   for(int i=0;i<4;i++){
     vec2 rl=toLocal(refrXZ,wardPoses[i]);
     headland+=exp(-dot(rl-vec2(-2.6,10.65),rl-vec2(-2.6,10.65))/12.5)+exp(-dot(rl-vec2(10.8,6.8),rl-vec2(10.8,6.8))/16.);
   }
 }
 float reefMask=smoothstep(.46,.76,reefN+headland*.26)*smoothstep(.04,.22,depth)*(1.-smoothstep(.45,1.25,depth));
 float foamNoise=noise(pos.xz*2.6+time*vec2(.19,-.14))*.6+noise(pos.xz*5.8-time*.22)*.4;
 float waveFront1=1.-smoothstep(.005,.07,abs(depth-.045-.052*sin(2.1*time+swell*8.5)+.044*(foamNoise-.5)));
 float waveFront2=(1.-smoothstep(.004,.058,abs(depth-.18-.04*sin(1.7*time+swell*7.+1.8)+.036*(foamNoise-.5))))*.42;
 float reefSurf=smoothstep(.58,.80,reefN+headland*.24)*(1.-smoothstep(.03,.12,abs(depth-.28-.045*sin(1.85*time+reefN*9.))))*smoothstep(.24,.82,foamNoise+.12)*.46;
 // Dynamic 3D geometry-intersection foam collar around rocks, reefs, piers, buoys, skiff & moving cargo ship.
 float rockCollar=smoothstep(0.18,0.88,obstProx)*smoothstep(0.24,0.82,foamNoise+0.16)*(0.55+0.45*sin(obstProx*14.-time*2.8));
 float hullD=shipHullSDF(pos.xz,shipPose.xz);
 float hullCollar=(1.-smoothstep(-0.04,0.34,hullD))*smoothstep(0.18,0.78,foamNoise+0.20)*(0.68+0.32*sin(hullD*18.-time*3.2));
 float hullAO=1.-smoothstep(-0.06,0.58,hullD);
 float foam=(waveFront1+waveFront2)*smoothstep(.22,.82,foamNoise+.12)+reefSurf+rockCollar*.62+hullCollar*.82;
 float wash=exp(-coast*2.9);
 float beach=step(1.5,area)*step(area,2.5)*smoothstep(8.,9.,pos.x);
 float river=step(.5,area)*step(area,1.5)*smoothstep(8.,9.,-pos.x);
 if(cityMap>.5){
   vec2 lp1=toLocal(pos.xz,wardPoses[1]);
   vec2 lp2=toLocal(pos.xz,wardPoses[2]);
   beach=smoothstep(7.8,9.2,lp2.x)*(1.-smoothstep(13.5,16.5,lp2.x))*(1.-smoothstep(5.5,8.2,abs(lp2.y-0.5)));
   river=smoothstep(-7.8,-9.2,lp1.x)*(1.-smoothstep(12.,16.,abs(lp1.x+11.4)))*(1.-smoothstep(12.,18.,abs(lp1.y+2.)));
 }
 foam+=beach*.66*(1.-smoothstep(.0,.058,abs(depth-.27-.055*sin(time*1.3+pos.z*1.7))))*foamNoise;
 // Shallow-water jewel turquoise absorption with deep sapphire outer bay & seabed caustics.
 vec3 deep=vec3(.004,.078,.168);
 vec3 mid=vec3(.024,.36,.38);
 vec3 sandTint=vec3(.18,.65,.52);
 vec3 reefCol=mix(vec3(.035,.11,.13),vec3(.10,.21,.16),smoothstep(.52,.84,reefN));
 vec3 waterCol=mix(deep,mid,.10+.34*swell+.44*shelf+.12*ripple);
 waterCol=mix(waterCol,sandTint,shelf*shelf*.90);
 waterCol=mix(waterCol,reefCol,reefMask*.68);
 float caus=caustics(pos.xz-L.xz*max(depth,0.)*.55,time)*(shelf*shelf*shelf+reefMask*.48)*(.4+.6*micro)*(1.-night*.9);
 waterCol+=vec3(.46,.92,.78)*caus*.30;
 waterCol+=.12*wash;
 // Calmer reflection distortion near quays/piers for crisp architectural mirror reflections.
 float openCalm=mix(.36,1.,smoothstep(.08,.95,depth));
 vec2 offset=vec2(N.x*.018+.003*(ripple-.5),N.z*.036+.010*(n-.5)+.007*(ripple-.5))*openCalm;
 vec2 reflUV=clamp(uvMirror+offset,vec2(.002),vec2(.998));
 vec4 mirror=texture2D(reflection,reflUV);
 vec3 daySky=vec3(.08,.22,.42);
 vec3 sunsetSky=vec3(.56,.24,.12);
 vec3 nightSky=vec3(.012,.030,.082);
 vec3 skyRefl=mix(mix(daySky,sunsetSky,gold*.85),nightSky,night);
 float reflWeight=clamp(mix(.46,.82,fresnel)+.12*ripple+.14*night,0.,.93);
 waterCol=mix(waterCol,vec3(.19,.76,.62),beach*shelf*.54);
 waterCol=mix(waterCol,vec3(.055,.39,.34),river*.58);
 vec3 wardTint=vec3(1.);
 if(cityMap>.5){
   float w0=exp(-dot(pos.xz-wardPoses[0].xy,pos.xz-wardPoses[0].xy)/520.);
   float w1=exp(-dot(pos.xz-wardPoses[1].xy,pos.xz-wardPoses[1].xy)/520.);
   float w2=exp(-dot(pos.xz-wardPoses[2].xy,pos.xz-wardPoses[2].xy)/520.);
   float w3=exp(-dot(pos.xz-wardPoses[3].xy,pos.xz-wardPoses[3].xy)/520.);
   float wSum=max(w0+w1+w2+w3,1e-4);
   wardTint=(w0*vec3(.93,.97,.99)+w1*vec3(.87,1.05,.97)+w2*vec3(.85,1.06,1.09)+w3*vec3(.90,.98,1.08))/wSum;
 }
 vec3 base=waterCol*tint*wardTint*(1.-hullAO*0.30);
 vec3 color=mix(base,skyRefl,clamp(fresnel*.48,.03,.30)*(1.-mirror.a));
 color=mix(color,mirror.rgb,mirror.a*reflWeight*(1.-hullAO*0.35));
 // Cellular breaking surf lace + subtle capillary diamond micro-normal facets.
 float cap1=noise(q1*vec2(3.6,5.2)+time*vec2(.9,1.1));
 float cap2=noise(q2*vec2(4.8,6.4)-time*vec2(1.0,.75));
 vec3 Ncap=normalize(N+vec3((cap1-.5)*.18*micro,0.,(cap2-.5)*.20*micro));
 vec2 across=normalize(vec2(viewMatrix[0][0],viewMatrix[2][0]));
 float ray=dot(pos.xz,across);
 float sunBand=exp(-abs(ray-dot(L.xz,across)*6.8+(swell-.5)*1.95)*.54);
 float glint=smoothstep(.68,.96,n*.52+.48*ripple)*mix(.45,1.,1.-smoothstep(18.,38.,coast));
 float sparkle=smoothstep(.76,.97,cap1*.52+cap2*.48)*micro;
 float specBroad=pow(max(dot(Ncap,H),0.),40.);
 float specSharp=pow(max(dot(Ncap,H),0.),175.);
 float specDiamond=pow(max(dot(Ncap,H),0.),360.)+sparkle*pow(max(dot(Ncap,H),0.),105.)*.80;
 vec3 sunCol=mix(vec3(1.,.86,.56),vec3(1.,.44,.14),gold);
 vec3 glintCol=mix(sunCol,vec3(.38,.62,.95),night*.88);
 float sunPower=(1.-night*.84);
 color+=sunCol*sunBand*(.08+1.10*gold+3.0*glint)*(.16+ripple*.82+specBroad*1.1)*sunPower;
 color+=glintCol*(specBroad*.22+specSharp*1.90*micro)*(.48+1.06*gold+.14*night);
 color+=sunCol*specDiamond*1.80*(1.-night*.92)*(.42+1.10*gold);
 // Soft sunlit ripple crests + delicate Gaussian rain dimples + lacy cellular breaking surf foam.
 float dropRing=0.;
 if(rain>.01){
 vec2 rCoord=pos.xz*1.45;
 vec2 cell=floor(rCoord);
 vec2 local=fract(rCoord)-.5;
 float seed=hash(cell);
 float age=fract(time*.92+seed);
 float d=length(local-(vec2(hash(cell+3.1),hash(cell+7.7))-.5)*.48);
 float r1d=(d-age*.32)/.028;
 float r2d=(d-max(0.,age-.14)*.28)/.022;
 float ring1=exp(-r1d*r1d);
 float ring2=exp(-r2d*r2d)*.55;
 dropRing=(ring1+ring2)*(1.-age)*(1.-age)*smoothstep(.45,.72,seed)*micro*rain;
 }
 float foamLace=smoothstep(.26,.78,foamNoise)*(.68+.32*sin(depth*42.-time*3.2));
 vec3 foamCol=mix(mix(vec3(.96,1.,.91),vec3(1.,.85,.66),gold*.68),vec3(.18,.40,.68),night);
 float foamTotal=foam*foamLace*.66+wash*.16*foamNoise;
 color+=foamCol*(foamTotal+.20*glint*(.45+.55*micro)+dropRing*.22);
 float veil=noise(pos.xz*.25+time*vec2(.041,-.018))+.34*noise(pos.xz*.78-time*.025);
 color=mix(color,mix(vec3(.88,.82,.695),vec3(.10,.18,.36),night),mist*.12*smoothstep(.58,1.18,veil));
 // Physical Beer-Lambert shallow shoreline transparency revealing submerged 3D reefs & caustics.
 float dEff=max(rawDepth,depth);
 float shallowAlpha=smoothstep(0.0,0.026,dEff)*(0.22+0.78*(1.0-exp(-max(rawDepth,0.0)*4.4)));
 float deepOpaque=smoothstep(0.42,0.68,dEff);
 float outerSea=cityMap>.5?max(smoothstep(52.,55.5,abs(pos.x)),smoothstep(44.,47.5,abs(pos.z))):smoothstep(20.2,21.8,max(abs(pos.x),abs(pos.z)));
 float alpha=clamp(max(shallowAlpha+foamTotal*0.82+fresnel*0.34*smoothstep(0.0,0.04,max(rawDepth,0.0)),max(deepOpaque,outerSea)),0.0,1.0);
 gl_FragColor=vec4(color,alpha);
 }`,
  });
  const sea = new T.Mesh(new T.PlaneGeometry(200, 200), water);
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = -0.63;
  sea.renderOrder = -10;
  scene.add(sea);
  // Multi-level Dual-Filter Kawase Bloom (up to 4 mip levels in HDR linear space).
  const post = new T.Scene(),
    screen = new T.OrthographicCamera(-1, 1, 1, -1, 0, 2);
  const quadGeo = new T.PlaneGeometry(2, 2);
  const bloomType = hdr ? T.HalfFloatType : T.UnsignedByteType;
  const makeBloomRT = () => {
    const rt = new T.WebGLRenderTarget(1, 1, {
      type: bloomType,
      depthBuffer: false,
      stencilBuffer: false,
      minFilter: T.LinearFilter,
      magFilter: T.LinearFilter,
    });
    return rt;
  };
  const downTargets = [
    makeBloomRT(),
    makeBloomRT(),
    makeBloomRT(),
    makeBloomRT(),
  ];
  const upTargets = [makeBloomRT(), makeBloomRT(), makeBloomRT()];
  const prefilterMat = new T.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      source: { value: target.texture },
      pixel: { value: new T.Vector2() },
      threshold: { value: 0.65 },
    },
    vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `varying vec2 v;uniform sampler2D source;uniform vec2 pixel;uniform float threshold;
 vec3 pick(vec2 uv){
 vec3 c=clamp(texture2D(source,clamp(uv,vec2(.001),vec2(.999))).rgb,vec3(0.),vec3(3.6));
 float br=max(c.r,max(c.g,c.b));
 float knee=.38;
 float soft=clamp(br-threshold+knee,0.,2.*knee);
 soft=soft*soft/(4.*knee+.0001);
 float w=max(soft,br-threshold)/max(br,.0001);
 return c*w;
 }
 void main(){
 vec2 o=pixel*.5;
 vec3 c=(pick(v+vec2(-o.x,-o.y))+pick(v+vec2(o.x,-o.y))+pick(v+vec2(-o.x,o.y))+pick(v+vec2(o.x,o.y)))*.25;
 gl_FragColor=vec4(c,1.);}`,
  });
  const downMat = new T.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      source: { value: downTargets[0].texture },
      pixel: { value: new T.Vector2() },
    },
    vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `varying vec2 v;uniform sampler2D source;uniform vec2 pixel;
 void main(){
 vec2 o=pixel*.5;
 vec3 c=texture2D(source,v).rgb*4.;
 c+=texture2D(source,clamp(v+vec2(-o.x,-o.y),vec2(.001),vec2(.999))).rgb;
 c+=texture2D(source,clamp(v+vec2(o.x,-o.y),vec2(.001),vec2(.999))).rgb;
 c+=texture2D(source,clamp(v+vec2(-o.x,o.y),vec2(.001),vec2(.999))).rgb;
 c+=texture2D(source,clamp(v+vec2(o.x,o.y),vec2(.001),vec2(.999))).rgb;
 gl_FragColor=vec4(c/8.,1.);}`,
  });
  const upMat = new T.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      highTex: { value: downTargets[0].texture },
      lowTex: { value: downTargets[1].texture },
      pixel: { value: new T.Vector2() },
      weight: { value: 0.68 },
    },
    vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `varying vec2 v;uniform sampler2D highTex,lowTex;uniform vec2 pixel;uniform float weight;
 void main(){
 vec2 o=pixel;
 vec3 lo=texture2D(lowTex,clamp(v+vec2(-o.x*2.,0.),vec2(.001),vec2(.999))).rgb;
 lo+=texture2D(lowTex,clamp(v+vec2(-o.x,o.y),vec2(.001),vec2(.999))).rgb*2.;
 lo+=texture2D(lowTex,clamp(v+vec2(0.,o.y*2.),vec2(.001),vec2(.999))).rgb;
 lo+=texture2D(lowTex,clamp(v+vec2(o.x,o.y),vec2(.001),vec2(.999))).rgb*2.;
 lo+=texture2D(lowTex,clamp(v+vec2(o.x*2.,0.),vec2(.001),vec2(.999))).rgb;
 lo+=texture2D(lowTex,clamp(v+vec2(o.x,-o.y),vec2(.001),vec2(.999))).rgb*2.;
 lo+=texture2D(lowTex,clamp(v+vec2(0.,-o.y*2.),vec2(.001),vec2(.999))).rgb;
 lo+=texture2D(lowTex,clamp(v+vec2(-o.x,-o.y),vec2(.001),vec2(.999))).rgb*2.;
 lo/=12.;
 vec3 hi=texture2D(highTex,v).rgb;
 gl_FragColor=vec4(hi*.52+lo*weight,1.);}`,
  });
  const bloomScene = new T.Scene();
  const bloomQuad = new T.Mesh(quadGeo, prefilterMat);
  bloomScene.add(bloomQuad);

  // Tier-3 (极致) Half-Resolution Bilateral GTAO + 10-Step View-Space Sun Contact Shadows.
  // Sized to 1x1 whenever detail < 3 so lower tiers pay 0 MB VRAM and 0 GPU time.
  const makeAoRT = () =>
    new T.WebGLRenderTarget(1, 1, {
      type: T.UnsignedByteType,
      format: T.RGBAFormat,
      depthBuffer: false,
      stencilBuffer: false,
      minFilter: T.LinearFilter,
      magFilter: T.LinearFilter,
    });
  const aoRawRT = makeAoRT();
  const aoBlurRT = makeAoRT();
  const orthoHalf = { value: new T.Vector2(11, 11) };
  const sunViewDir = { value: new T.Vector3(0, 0.7, 0.7) };
  const aoPixel = { value: new T.Vector2(1, 1) };

  const gtaoMat = new T.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      depthMap: { value: target.depthTexture },
      aoPixel,
      orthoHalf,
      sunViewDir,
      depthNear,
      depthSpan,
    },
    vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `varying vec2 v;
 uniform sampler2D depthMap;
 uniform vec2 aoPixel, orthoHalf;
 uniform vec3 sunViewDir;
 uniform float depthNear, depthSpan;
 float linZ(vec2 uv){return depthNear+texture2D(depthMap,clamp(uv,vec2(.001),vec2(.999))).x*depthSpan;}
 vec3 viewPos(vec2 uv, float z){return vec3((uv*2.-1.)*orthoHalf,-z);}
 float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(0.06711056,0.00583715))));}
 void main(){
   float z=linZ(v);
   vec3 P=viewPos(v,z);
   float zL=linZ(v-vec2(aoPixel.x,0.)), zR=linZ(v+vec2(aoPixel.x,0.));
   float zD=linZ(v-vec2(0.,aoPixel.y)), zU=linZ(v+vec2(0.,aoPixel.y));
   vec3 dX = abs(zR-z)<abs(z-zL) ? viewPos(v+vec2(aoPixel.x,0.),zR)-P : P-viewPos(v-vec2(aoPixel.x,0.),zL);
   vec3 dY = abs(zU-z)<abs(z-zD) ? viewPos(v+vec2(0.,aoPixel.y),zU)-P : P-viewPos(v-vec2(0.,aoPixel.y),zD);
   vec3 N = normalize(cross(dX,dY)+vec3(0.,0.,1e-5));
   if(N.z<0.) N=-N;
   // 4-direction x 3-step Horizon-Based GTAO jittered with Interleaved Gradient Noise.
   float j = ign(gl_FragCoord.xy);
   float aoSum = 0.;
   for(int d=0; d<4; d++){
     float ang = (float(d) + j) * 0.78539816;
     vec2 dir = vec2(cos(ang), sin(ang));
     float maxCosH = 0.08;
     for(int s=1; s<=3; s++){
       float frac = float(s) / 3.0;
       float rad = 0.14 + frac * 0.62;
       vec2 suv = clamp(v + dir * (rad * 0.5 / max(orthoHalf, vec2(0.5))), vec2(.001), vec2(.999));
       float sz = linZ(suv);
       vec3 dV = viewPos(suv, sz) - P;
       float dist = length(dV);
       if(dist > 0.018 && dist < 1.35){
         float h = dot(N, dV / dist) - 0.10;
         float atten = 1. - smoothstep(0.32, 1.35, dist);
         maxCosH = max(maxCosH, h * atten);
       }
     }
     aoSum += clamp(maxCosH, 0., 1.);
   }
   float ao = clamp(aoSum * 0.25 * 1.18, 0., 0.72);
   // 10-step View-Space Sun Contact Shadow ray-march catching _Detail rails, tires & eaves.
   vec3 sDir = normalize(sunViewDir);
   vec2 sStepUV = sDir.xy / max(orthoHalf * 2.0, vec2(1.0));
   float cs = 0.;
   for(int k=1; k<=10; k++){
     float dist = 0.025 + float(k) * 0.049;
     vec2 suv = v + sStepUV * dist;
     if(suv.x<0.002||suv.x>0.998||suv.y<0.002||suv.y>0.998) break;
     float rayZ = -(P.z + sDir.z * dist);
     float sceneZ = linZ(suv);
     float dz = rayZ - sceneZ;
     if(dz > 0.018 && dz < 0.36){
       cs = max(cs, (1. - float(k) / 11.0) * smoothstep(0.018, 0.065, dz) * (1. - smoothstep(0.20, 0.36, dz)));
     }
   }
   float zn = clamp((z - depthNear) / max(depthSpan, 1.), 0., 1.);
   gl_FragColor = vec4(ao, cs, zn, 1.);
 }`,
  });

  const aoBlurMat = new T.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      aoTex: { value: aoRawRT.texture },
      aoPixel,
    },
    vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `varying vec2 v;
 uniform sampler2D aoTex;
 uniform vec2 aoPixel;
 void main(){
   vec4 c = texture2D(aoTex, v);
   float cz = c.b;
   vec2 sum = c.rg * 2.0;
   float wSum = 2.0;
   for(int iy=-1; iy<=1; iy++){
     for(int ix=-1; ix<=1; ix++){
       if(ix==0 && iy==0) continue;
       vec4 s = texture2D(aoTex, clamp(v + vec2(float(ix), float(iy)) * aoPixel * 1.35, vec2(.001), vec2(.999)));
       float dz = abs(s.b - cz);
       float w = exp(-dz * dz * 18000.0);
       sum += s.rg * w;
       wSum += w;
     }
   }
   gl_FragColor = vec4(sum / max(wSum, 1e-4), cz, 1.);
 }`,
  });
  const aoScene = new T.Scene();
  const aoQuad = new T.Mesh(quadGeo, gtaoMat);
  aoScene.add(aoQuad);

  // Apply lens softness, contact AO/GTAO, contact shadows, coastal height fog and HDR bloom.
  const pixel = { value: new T.Vector2() };
  const invVP = new T.Matrix4();
  const grade = new T.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      source: { value: target.texture },
      depthMap: { value: target.depthTexture },
      bloomTex: { value: upTargets[0].texture },
      aoMap: { value: aoBlurRT.texture },
      invVP: { value: invVP },
      orthoHalf,
      sunViewDir,
      pixel,
      mist,
      detail,
      focusDepth,
      depthNear,
      depthSpan,
      time,
      night,
      gold,
      rain: weather.rain,
      heat: weather.heat,
      sunVector: weather.sunVector,
    },
    vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `varying vec2 v; uniform vec2 pixel, orthoHalf;uniform sampler2D source,depthMap,bloomTex,aoMap;uniform mat4 invVP;uniform vec3 sunVector, sunViewDir;uniform float gold,night,rain,heat,detail,mist,time,focusDepth,depthNear,depthSpan;
 ${noise}
 void main(){
 // Subtle heatwave air refraction on Day 4 heatwave.
 vec2 uv=v;
 if(heat>.01){
 uv.x+=sin(v.y*64.-time*5.2)*.0011*heat*smoothstep(.1,.85,1.-v.y);
 uv=clamp(uv,vec2(.001),vec2(.999));
 }
 vec3 col=texture2D(source,uv).rgb;
 float rawDepth=texture2D(depthMap,uv).x;
 float z=depthNear+rawDepth*depthSpan;
 float viewScale=orthoHalf.x>14.5?orthoHalf.x/13.5:1.0;
 float blur=smoothstep(6.1*viewScale,14.*viewScale,abs(z-focusDepth));
 // Bokeh-weighted DOF + dual-scale contact occlusion using compact Vogel disk (4/6/8 taps).
 vec3 soft=vec3(0.);
 float softW=0.,contactNear=0.,contactFar=0.;
 float taps=detail<.5?4.:(detail>1.5?8.:6.);
 for(int i=0;i<8;i++){
 if(float(i)>=taps)break;
 float a=float(i)*2.39996;
 float rad=sqrt((float(i)+.5)/taps);
 vec2 d=vec2(cos(a),sin(a))*pixel;
 float r1=.75+rad*3.2;
 float r2=3.6+rad*9.6;
 vec2 sv1=clamp(uv+d*r1,vec2(.001),vec2(.999));
 vec2 sv2=clamp(uv+d*r2,vec2(.001),vec2(.999));
 float dz1=z-(depthNear+texture2D(depthMap,sv1).x*depthSpan);
 float dz2=z-(depthNear+texture2D(depthMap,sv2).x*depthSpan);
 contactNear+=smoothstep(.022,.18,dz1)*(1.-smoothstep(.26,1.05,dz1));
 contactFar+=smoothstep(.16,.65,dz2)*(1.-smoothstep(.75,2.4,dz2));
 if(blur>.001){
 vec3 sc=texture2D(source,clamp(uv+d*r1*blur*1.55,vec2(.001),vec2(.999))).rgb;
 float w=1.+1.9*smoothstep(.55,1.4,max(sc.r,max(sc.g,sc.b)));
 soft+=sc*w;
 softW+=w;
 }
 }
 float aoMask=clamp((contactNear*.62+contactFar*.34)/taps,0.,.44);
 vec3 aoTint=mix(vec3(.85,.91,.98),vec3(1.),1.-aoMask);
 float contactSh=0.;
 if(detail>2.5){
   // 极致 (Tier 3): combine half-resolution bilateral GTAO + 10-step sun contact shadow
   vec2 gTap=texture2D(aoMap,uv).rg;
   aoMask=clamp(max(aoMask*0.65,gTap.r*0.72),0.,0.52);
   aoTint=mix(vec3(.78,.87,.97),vec3(1.),1.-aoMask);
   contactSh=gTap.g*0.38*(1.-night*0.78)*(1.-rain*0.45);
 }else if(detail>1.5){
   // 高画质 (Tier 2): fast 6-step screen-space sun contact shadow
   vec3 sDir=normalize(sunViewDir);
   vec2 sStep=sDir.xy/max(orthoHalf*2.,vec2(1.));
   float cs=0.;
   for(int k=1;k<=6;k++){
     float dist=0.035+float(k)*0.068;
     vec2 suv=uv+sStep*dist;
     if(suv.x<.002||suv.x>.998||suv.y<.002||suv.y>.998)break;
     float rayZ=z-sDir.z*dist;
     float sZ=depthNear+texture2D(depthMap,suv).x*depthSpan;
     float dz=rayZ-sZ;
     if(dz>.022&&dz<.34)cs=max(cs,(1.-float(k)/7.)*smoothstep(.022,.07,dz)*(1.-smoothstep(.20,.34,dz)));
   }
   contactSh=cs*0.30*(1.-night*0.80)*(1.-rain*0.45);
 }
 col=mix(col,soft/max(softW,.0001),blur*.81)*(1.-aoMask*.92)*aoTint*(1.-contactSh);
 // Calibrated linear HDR Bloom before AgX tone mapping (restrained night halos).
 col+=texture2D(bloomTex,uv).rgb*(.18+.16*night+.11*gold+.12*rain);
 // Exact world-space height fog hugging low-lying bay, coves and distant valleys.
 vec4 wp=invVP*vec4(uv*2.-1.,rawDepth*2.-1.,1.);
 vec3 worldPos=wp.xyz/wp.w;
 float heightMask=exp(-max(0.,worldPos.y+.28)*1.24);
 float veil=noise(worldPos.xz*.15+time*vec2(.032,-.016))+.45*noise(worldPos.xz*.38-time*.022);
 float dist=smoothstep(focusDepth+2.2*viewScale,focusDepth+20.5*viewScale,z);
 float farFog=dist*(.072+gold*.082+mist*.12+rain*.14+heat*.07);
 float lowFog=heightMask*smoothstep(focusDepth+2.8*viewScale,focusDepth+16.5*viewScale,z)*smoothstep(.48,1.30,veil)*(.16*mist+.09*gold+.06*night+.13*rain);
 vec3 fogCol=mix(mix(vec3(.78,.86,.93),vec3(.98,.70,.44),gold*.86),vec3(.055,.098,.22),night);
 fogCol=mix(fogCol,vec3(1.,.90,.74),heat*.42);
 fogCol=mix(fogCol,mix(vec3(.48,.58,.72),vec3(.075,.12,.24),night),rain*.58);
 col=mix(col,fogCol,clamp(farFog+lowFog,0.,.58));
 // Morning & Sunset volumetric Tyndall God-Ray sun-shafts (fade completely before bluehour/night & soften at birdseye).
 float lowSun=smoothstep(.52,.16,night)*smoothstep(.64,.14,sunVector.y)*(.36+.64*gold);
 if(lowSun>.005){
 vec2 sunPerp=normalize(vec2(-sunVector.z,sunVector.x)+vec2(1e-4));
 float shaftScale=1./(.65+.35*viewScale);
 float shaftCoord=(dot(worldPos.xz,sunPerp)-worldPos.y*.55)*shaftScale;
 float shaftBand=noise(vec2(shaftCoord*.34+time*.015,worldPos.y*.16))*.62+noise(vec2(shaftCoord*.78-time*.02,z*.06))*.38;
 float birdFade=1.-smoothstep(1.35,2.35,viewScale)*.58;
 float shaft=smoothstep(.48,.92,shaftBand)*smoothstep(focusDepth-3.,focusDepth+15.,z)*(1.-rain*.65)*birdFade;
 vec3 shaftCol=mix(vec3(1.,.89,.66),vec3(1.,.60,.28),gold);
 col+=shaftCol*shaft*lowSun*.18;
 }
 if(heat>.01){
 float lum=dot(col,vec3(.2126,.7152,.0722));
 col=mix(col,col*vec3(1.09,.98,.86)+vec3(.03,.015,0.)*lum,heat*.28);
 }
 if(rain>.01){
 col=mix(col,col*vec3(.82,.90,1.05),rain*.38);
 // Two parallax ultra-fine tapered movie drizzle layers (zero chunky stripes!).
 vec2 aspect=vec2(1.,max(pixel.x/max(pixel.y,1e-5),0.5));
 vec2 rv=v*aspect;
 vec2 rp1=rv*vec2(128.,17.)+vec2(time*2.6,time*16.5);
 rp1.x+=rv.y*16.5;
 float id1=hash(floor(rp1));
 float fx1=abs(fract(rp1.x)-.5);
 float fy1=fract(rp1.y);
 float s1=(1.-smoothstep(.018,.075,fx1))*smoothstep(.05,.32,fy1)*(1.-smoothstep(.60,.96,fy1))*step(.68,id1);
 vec2 rp2=rv*vec2(84.,12.)+vec2(time*1.7,time*11.0);
 rp2.x+=rv.y*11.0;
 float id2=hash(floor(rp2)+17.3);
 float fx2=abs(fract(rp2.x)-.5);
 float fy2=fract(rp2.y);
 float s2=(1.-smoothstep(.016,.068,fx2))*smoothstep(.06,.34,fy2)*(1.-smoothstep(.58,.95,fy2))*step(.76,id2);
 vec3 dropCol=mix(vec3(.82,.90,1.),vec3(.32,.46,.68),night);
 col+=dropCol*(s1*.105+s2*.072)*rain;
 }
 col*=1.06-.42*dot(v-.5,v-.5);
 col+=vec3(.002,.006,.014)*(1.-smoothstep(.0,.28,col.g));
 col*=mix(vec3(1.02,1.,.966),vec3(.82,.91,1.12),night);
 col=mix(vec3(dot(col,vec3(.2126,.7152,.0722))),col,1.18);
 col=max(col,vec3(0.));
 gl_FragColor=vec4(col,1.);
 #include <tonemapping_fragment>
 col=gl_FragColor.rgb;
 col=mix(col, smoothstep(vec3(.012),vec3(.965),col),.34-.10*night);
 gl_FragColor.rgb=clamp(mix(vec3(dot(col,vec3(.2126,.7152,.0722))),col,1.20),0.,1.);
 #include <colorspace_fragment>
 gl_FragColor.rgb+=(hash(gl_FragCoord.xy)-.5)*.014;
 }`,
  });
  post.add(new T.Mesh(quadGeo, grade));
  const size = new T.Vector2(),
    forward = new T.Vector3();
  const renderStats = {
    mainCalls: 0,
    mainTriangles: 0,
    mirrorCalls: 0,
    mirrorTriangles: 0,
    geometries: 0,
    textures: 0,
  };
  let last = -1,
    dirty = true,
    lastNoCull = false;
  renderer.shadowMap.autoUpdate = false;
  let previous = -1;
  function draw(force = false) {
    const noCull = Boolean((window as unknown as { __PORTSIM_DISABLE_CULL__?: boolean }).__PORTSIM_DISABLE_CULL__);
    if (noCull !== lastNoCull) {
      lastNoCull = noCull;
      dirty = true;
      coast.land.traverse((o) => {
        if (o instanceof T.InstancedMesh) o.frustumCulled = !noCull;
      });
    }
    const settings = quality[detail.value];
    if (previous !== detail.value) {
      previous = detail.value;
      target.dispose();
      target.samples = Math.min(settings.samples, maxSafeSamples);
      target.resolveDepthBuffer = true;
      dirty = true;
    }
    depthNear.value = camera.near;
    depthSpan.value = camera.far - camera.near;
    orthoHalf.value.set(
      (camera.right - camera.left) * 0.5,
      (camera.top - camera.bottom) * 0.5,
    );
    sunViewDir.value
      .copy(weather.sunVector.value)
      .transformDirection(camera.matrixWorldInverse)
      .normalize();

    renderer.getDrawingBufferSize(size);
    if (dirty || target.width !== size.x || target.height !== size.y) {
      target.setSize(size.x, size.y);
      reflected.setSize(
        Math.ceil(size.x * settings.mirror),
        Math.ceil(size.y * settings.mirror),
      );
      if (detail.value >= 3) {
        const aw = Math.max(1, Math.floor(size.x / 2));
        const ah = Math.max(1, Math.floor(size.y / 2));
        aoRawRT.setSize(aw, ah);
        aoBlurRT.setSize(aw, ah);
        aoPixel.value.set(1 / aw, 1 / ah);
      } else {
        aoRawRT.setSize(1, 1);
        aoBlurRT.setSize(1, 1);
        aoPixel.value.set(1, 1);
      }
      downTargets.forEach((rt, idx) => {
        const div = 1 << (idx + 1);
        rt.setSize(
          Math.max(1, Math.floor(size.x / div)),
          Math.max(1, Math.floor(size.y / div)),
        );
      });
      upTargets.forEach((rt, idx) => {
        const div = 1 << (idx + 1);
        rt.setSize(
          Math.max(1, Math.floor(size.x / div)),
          Math.max(1, Math.floor(size.y / div)),
        );
      });
      pixel.value.set(1 / size.x, 1 / size.y);
      dirty = true;
    }
    const birdseyeOverview =
      water.uniforms.area.value === 99 && camera.right - camera.left > 48;
    const refreshGap = birdseyeOverview
      ? settings.interval * 1.45
      : settings.interval;
    if (force || dirty || Math.abs(time.value - last) > refreshGap) {
      mirror.copy(camera);
      mirror.position.y = 2 * sea.position.y - camera.position.y;
      camera.getWorldDirection(forward);
      forward.y *= -1;
      mirror.lookAt(forward.add(mirror.position));
      mirror.updateMatrixWorld();
      water.uniforms.mirrorVP.value.multiplyMatrices(
        mirror.projectionMatrix,
        mirror.matrixWorldInverse,
      );
      sea.visible = false;
      renderer.shadowMap.needsUpdate = true;
      renderer.setRenderTarget(reflected);
      renderer.render(scene, mirror);
      renderStats.mirrorCalls = renderer.info.render.calls;
      renderStats.mirrorTriangles = renderer.info.render.triangles;
      sea.visible = true;
      last = time.value;
      dirty = false;
    }
    invVP
      .multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      .invert();
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    renderStats.mainCalls = renderer.info.render.calls;
    renderStats.mainTriangles = renderer.info.render.triangles;
    renderStats.geometries = renderer.info.memory.geometries;
    renderStats.textures = renderer.info.memory.textures;

    // Run Half-Resolution Bilateral GTAO + 10-step Contact Shadow pass strictly on Tier 3 (极致).
    if (detail.value >= 3) {
      aoQuad.material = gtaoMat;
      renderer.setRenderTarget(aoRawRT);
      renderer.render(aoScene, screen);
      aoQuad.material = aoBlurMat;
      renderer.setRenderTarget(aoBlurRT);
      renderer.render(aoScene, screen);
    }

    // Run Dual-Filter Kawase Bloom mip pyramid.
    const levels = detail.value === 0 ? 2 : detail.value === 1 ? 3 : 4;
    prefilterMat.uniforms.threshold.value =
      0.88 - 0.20 * Math.min(1, night.value * 0.85 + gold.value * 0.45);
    prefilterMat.uniforms.pixel.value.set(1 / size.x, 1 / size.y);
    bloomQuad.material = prefilterMat;
    renderer.setRenderTarget(downTargets[0]);
    renderer.render(bloomScene, screen);
    bloomQuad.material = downMat;
    for (let i = 1; i < levels; i++) {
      downMat.uniforms.source.value = downTargets[i - 1].texture;
      downMat.uniforms.pixel.value.set(
        1 / downTargets[i - 1].width,
        1 / downTargets[i - 1].height,
      );
      renderer.setRenderTarget(downTargets[i]);
      renderer.render(bloomScene, screen);
    }
    bloomQuad.material = upMat;
    for (let i = levels - 2; i >= 0; i--) {
      const low = i === levels - 2 ? downTargets[i + 1] : upTargets[i + 1];
      upMat.uniforms.highTex.value = downTargets[i].texture;
      upMat.uniforms.lowTex.value = low.texture;
      upMat.uniforms.pixel.value.set(1 / low.width, 1 / low.height);
      upMat.uniforms.weight.value = i === 0 ? 0.62 : 0.72;
      renderer.setRenderTarget(upTargets[i]);
      renderer.render(bloomScene, screen);
    }

    renderer.setRenderTarget(null);
    renderer.render(post, screen);
  }
  function terrain(area: number) {
    const targetArea = area >= 0 ? 99 : -1;
    if (water.uniforms.area.value === targetArea) return;
    const next = targetArea === 99 ? shorelineCity() : shoreline(targetArea);
    scene.remove(coast.land);
    coast.dispose();
    coast = next;
    water.uniforms.shore.value = next.mask;
    water.uniforms.shoreExtent.value.set(
      targetArea === 99 ? 112 : 44,
      targetArea === 99 ? 96 : 44,
    );
    sea.scale.setScalar(targetArea === 99 ? 1.8 : 1);
    water.uniforms.area.value = targetArea;
    next.land.traverse((o) => {
      if (o instanceof T.InstancedMesh) o.frustumCulled = !lastNoCull;
    });
    scene.add(next.land);
    dirty = true;
  }
  return {
    terrain,
    animateCoast: (t: number, closed=false) => coast.tick(t,closed),
    draw,
    invalidate() {
      previous = -1;
      dirty = true;
      last = -1;
      renderer.shadowMap.needsUpdate = true;
    },
    time,
    tint,
    night,
    gold,
    detail,
    mist,
    focusDepth,
    shipPose,
    shipYaw: water.uniforms.shipYaw,
    trimFormat,
    maxSafeSamples,
    renderStats,
  };
}
