import * as T from "three";
export const illumination = { value: 0.05 };
export function finish(kind: "stone" | "glass" | "metal" | "leaf") {
  const mat = new T.MeshStandardMaterial({
    roughness: { stone: 0.85, glass: 0.18, metal: 0.38, leaf: 0.94 }[kind],
    metalness: kind === "metal" ? 0.42 : kind === "glass" ? 0.18 : 0,
  });
  mat.customProgramCacheKey = () => kind;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.lamps = illumination;
    Object.assign(shader.uniforms, weather);

    shader.vertexShader =
      "varying vec3 world; uniform float breeze,rain;\n" +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        `
 ${
   kind === "leaf"
     ? `
 vec3 root=(modelMatrix*instanceMatrix[3]).xyz;
 float gust=.58+.42*sin(root.x*.23-root.z*.38-breeze*.92+.6*sin(root.x*.11+breeze*.34));
 float windAmp=1.+rain*.45;
 transformed.x+=.062*gust*windAmp*sin(root.x*1.17+root.z*.7+breeze*1.94)*(.72+position.y);
 transformed.z+=.038*gust*windAmp*cos(root.z*1.71+breeze*2.4)*(.72+position.y);`
     : ""
 }
 world=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
 #include <project_vertex>`,
      );
    shader.fragmentShader =
      `uniform float shopCount,lamps,breeze,dusk,gold,rain,heat,cool; uniform vec3 sunVector; uniform sampler2D harborBounce;
 varying vec3 world;
 float grain(vec3 p){
 p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
 ` +
      shader.fragmentShader
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
 float pxSize=max(fwidth(world.x),fwidth(world.z));
 float microFade=1.-smoothstep(.018,.075,pxSize);
 float tileFade=1.-smoothstep(.12,.38,pxSize);
 float freckle=grain(floor(world*32.));
 diffuseColor.rgb*=1.+(freckle-.5)*.12*microFade;
 ${
   kind === "stone"
     ? `
 float tile=grain(floor(world*vec3(2.,2.,2.)));
 diffuseColor.rgb*=1.+(tile-.5)*.09*tileFade;
 vec3 face=cross(dFdx(world),dFdy(world));
 float wall=1.-smoothstep(.1,.65,abs(face.y)/max(length(face),.0000001));
 float brick=step(.21,diffuseColor.r)*step(diffuseColor.g,diffuseColor.r*.51)*step(diffuseColor.b,diffuseColor.r*.32);
 vec2 course=vec2((world.x+world.z)/.245,world.y/.107);
 course.x+=.5*mod(floor(course.y),2.);
 vec2 joint=abs(fract(course)-.5);
 float mortar=smoothstep(.405,.5,max(joint.y,joint.x*.94));
 float clay=grain(vec3(floor(course),7.));
 float masonry=wall*microFade*brick*smoothstep(.08,.18,world.y);
 diffuseColor.rgb*=1.+(clay-.5)*.24*masonry;
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.73,.54,.38),.43*mortar*masonry);
 float wetness=(1.-smoothstep(-.58,-.12,world.y))*step(-.85,world.y);
 diffuseColor.rgb*=mix(1.,.74,wetness);
 if(world.y<.14&&rain>.01){
 diffuseColor.rgb*=1.-.15*rain;
 }
 if(world.y>-.05&&world.y<.07&&world.z>5.95&&diffuseColor.r>diffuseColor.b){
 float seam=1.-smoothstep(0.,.06,abs(fract((world.x+8.)/.51)-.5)-.44);
 diffuseColor.rgb*=1.-.14*seam*microFade;
 }
 if(world.y<.085&&world.y>0.0&&diffuseColor.g>diffuseColor.r){
 float grassFade=1.-smoothstep(.02,.09,pxSize);
 float grassBlade=sin(world.x*48.+world.z*11.+sin(breeze*2.+world.z*6.));
 diffuseColor.rgb*=.957+.07*sin(world.x*3.+world.z*4.+.56*sin(breeze))+.074*(tile-.5)*tileFade+.053*grassBlade*grassFade;
 }`
     : ""
 }
 ${kind === "leaf" ? `diffuseColor.rgb*=.9+.21*max(0.,vNormal.y);` : ""}
 `,
        )
        .replace(
          "#include <roughnessmap_fragment>",
          `#include <roughnessmap_fragment>
 ${
   kind === "stone"
     ? `
 float rNoise=grain(floor(world*18.));
 float rFade=1.-smoothstep(.03,.14,pxSize);
 roughnessFactor=mix(roughnessFactor,clamp(.68+.24*rNoise,0.,1.),.48*rFade);
 if(world.y>-.12&&world.y<.0&&abs(world.x)<8.35&&abs(world.z)<6.35&&diffuseColor.b>=diffuseColor.r){
 roughnessFactor=mix(roughnessFactor,.46+.18*rNoise,.55*(.55+.45*dusk));
 }
 if(world.y>-.05&&world.y<.07&&world.z>5.95&&diffuseColor.r>diffuseColor.b){
 float grainX=sin(world.z*26.+world.x*3.5)*.5+.5;
 roughnessFactor=mix(roughnessFactor,.56+.22*grainX,.45*rFade);
 }
 roughnessFactor=mix(roughnessFactor,.26,wetness*.82);
 if(world.y<.14&&rain>.01){
 roughnessFactor=mix(roughnessFactor,.22+.1*rNoise,rain*.72);
 }`
     : kind === "metal"
       ? `
 float brush=grain(vec3(floor(world.x*22.),floor(world.y*12.),floor(world.z*22.)));
 roughnessFactor=clamp(roughnessFactor+(brush-.5)*.14*microFade,.22,.64);`
       : ""
 }`,
        )
        .replace(
          "#include <opaque_fragment>",
          `
 ${
   kind === "glass"
     ? `
 vec3 r=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
 float glint=pow(max(dot(r,sunVector),0.),12.);
 vec3 daySky=mix(vec3(.038,.092,.13),vec3(.38,.63,.73),smoothstep(-.75,.85,r.y+.35*sin(world.y*.96+world.x*.5)));
 vec3 duskSky=mix(vec3(.12,.06,.11),vec3(.78,.42,.24),smoothstep(-.4,.55,r.y));
 vec3 nightSky=mix(vec3(.018,.03,.065),vec3(.09,.17,.32),smoothstep(-.6,.85,r.y));
 vec3 sky=mix(mix(daySky,duskSky,gold*.78),nightSky,dusk);
 float pane=grain(vec3(floor((world.x+world.z)*2.5),floor(world.y*2.),4.));
 sky*=1.+(pane-.5)*.16*tileFade;
 sky+=vec3(.12,.16,.17)*smoothstep(.76,.99,cos(r.y*14.+r.x*3.))*(1.-dusk)*tileFade;
 outgoingLight=mix(outgoingLight,sky*(1.-lamps*.72),.53)+mix(vec3(.7,.44,.24),vec3(1.,.55,.2),gold)*glint*(1.-dusk*.85);`
     : ""
 }
 vec3 nWorld=inverseTransformDirection(normal,viewMatrix);
 vec4 spill=texture2D(harborBounce,world.xz/32.+.5);
 float ground=exp(-.85*max(world.y,0.));
 outgoingLight*=mix(1.,spill.a,ground);
 outgoingLight+=spill.rgb*diffuseColor.rgb*ground*(.19-.15*dusk);
 float cloud=sin(world.x*.39+world.z*.12-breeze*.18)+sin(world.z*.47-breeze*.12)+.39*sin(world.x*.76+world.z*.9+breeze*.15);
 outgoingLight*=1.-.24*smoothstep(.3,1.9,cloud)*(1.-dusk);
 ${
   kind === "leaf"
     ? `
 float edge=pow(max(dot(-nWorld,sunVector),0.),2.);
 outgoingLight+=diffuseColor.rgb*vec3(.96,1.,.56)*(.052+.38*edge)*(1.-dusk);`
     : ""
 }
 vec2 lamp=mod(world.xz+vec2(2.32,4.31),4.)-2.;
 float street=exp(-2.15*dot(lamp,lamp))*step(abs(world.x),5.6)*step(abs(world.z),3.6);
 float quay=exp(-4.2*pow(abs(world.z-6.24),2.))*step(abs(world.x),7.86);
 float cafe=exp(-1.7*pow(abs(world.z+2.42),2.))*step(abs(world.x+2.),1.71);
 cafe*=.08+.92*step(2.5+step(-2.,world.x),shopCount);
 cafe*=1.+.20*max(0.,shopCount-4.);
 float porch=exp(-2.1*pow(abs(world.x+4.46),2.))*step(abs(world.z-4.),1.59);
 outgoingLight+=mix(vec3(1.,.45,.105),vec3(.6,.86,1.),cool*.47)*lamps*(street*.82+quay*.19+cafe*.72+porch*.53)*exp(-1.22*abs(world.y))*(diffuseColor.rgb+.18);
 #include <opaque_fragment>`,
        );
  };
  return mat;
}

import { bounce } from "./bounce";
export const weather = {
  sunVector: { value: new T.Vector3() },
  breeze: { value: 0 },
  dusk: { value: 0 },
  gold: { value: 0 },
  rain: { value: 0 },
  heat: { value: 0 },
  occupancy: { value: 0 },
  shopCount: {value:4},
  cool: { value: 0 },
  harborBounce: { value: bounce },
};
export function windows() {
  const mat = new T.MeshBasicMaterial();
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, weather);
    shader.vertexShader =
      "varying float unitId;\n" +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        `
 vec3 apartment=(modelMatrix*instanceMatrix[3]).xyz;
 unitId=fract(sin(dot(apartment,vec3(41.3,7.37,9.19)))*1542.37);
 #include <project_vertex>`,
      );
    shader.fragmentShader =
      "varying float unitId; uniform float occupancy, cool;\n" +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
 float activeLight=smoothstep(unitId*.85+.015,unitId*.85+.115,occupancy);
 vec3 warm=outgoingLight*mix(1.05,2.38,fract(unitId*12.));
 outgoingLight=mix(vec3(.064,.152,.18)*(.9-.79*occupancy),mix(warm,vec3(.7,1.,1.26),cool*.55),activeLight);
 #include <opaque_fragment>`,
      );
  };
  return mat;
}
