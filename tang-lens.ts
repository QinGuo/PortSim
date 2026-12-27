import * as T from "three";

// Camera-local HDR pass: half-resolution Vogel-disc bokeh pre-pass blended with
// razor-sharp full-res in-focus counter pixels, paired depth AO, and AgX grade.
export function tangLens(renderer: T.WebGLRenderer) {
  const gl = renderer.getContext() as WebGL2RenderingContext;
  const hdr = renderer.extensions.has("EXT_color_buffer_float");
  const dbgExt = gl.getExtension("WEBGL_debug_renderer_info");
  const unmaskedRenderer = dbgExt
    ? String(gl.getParameter(dbgExt.UNMASKED_RENDERER_WEBGL) || "")
    : "";
  const size = new T.Vector2();
  const samples = /radeonsi/i.test(unmaskedRenderer)
    ? null
    : (gl.getInternalformatParameter(
        gl.RENDERBUFFER,
        hdr ? gl.RGBA16F : gl.RGBA8,
        gl.SAMPLES,
      ) as Int32Array);
  const rt = new T.WebGLRenderTarget(1, 1, {
    type: hdr ? T.HalfFloatType : T.UnsignedByteType,
    depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
    samples: Math.min(samples?.[0] ?? 0, 4),
  });
  const bokehRt = new T.WebGLRenderTarget(1, 1, {
    type: hdr ? T.HalfFloatType : T.UnsignedByteType,
    minFilter: T.LinearFilter,
    magFilter: T.LinearFilter,
    depthBuffer: false,
  });
  const uniforms = {
    col: { value: rt.texture },
    depthMap: { value: rt.depthTexture },
    bokehMap: { value: bokehRt.texture },
    px: { value: new T.Vector2() },
    focus: { value: 3 },
    aperture: { value: 1 },
    nf: { value: new T.Vector2() },
  };
  const sharedHeader = `
    uniform sampler2D col, depthMap;
    uniform vec2 px, nf;
    uniform float focus, aperture;
    varying vec2 vUv;
    float zmetres(vec2 uv){
      float d=texture2D(depthMap,uv).x;
      return nf.x*nf.y / max(.0001,nf.y-d*(nf.y-nf.x));
    }
    float hash(vec2 p) {
      return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));
    }
    float coc(float z){
      return min(12.5,max(0.,abs(1.-focus/z)-.078)*18.0*aperture);
    }
  `;
  const bokehMat = new T.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms,
    vertexShader: `varying vec2 vUv;
      void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader: `
      ${sharedHeader}
      void main(){
        const mat2 turn=mat2(-.73737,.67549,-.67549,-.73737);
        float zz=zmetres(vUv);
        float grain=hash(gl_FragCoord.xy);
        vec2 dir=vec2(cos(grain*6.2832),sin(grain*6.2832));
        float rad=coc(zz);
        for(int n=0;n<4;n++){
          vec2 noff=(n==0?vec2(5.5,0.):n==1?vec2(-5.5,0.):n==2?vec2(0.,5.5):vec2(0.,-5.5))*px;
          float zn=zmetres(vUv+noff);
          if(zn<zz) rad=max(rad,coc(zn)*.85);
        }
        float radius=rad / (900.*px.y);
        vec3 sum=texture2D(col,vUv).rgb;
        float norm=1.;
        if(radius>.45){
          for(int i=0;i<20;i++){
            float frac=sqrt((float(i)+.5)/20.);
            vec2 v=vUv+dir*px*radius*frac;
            float zt=zmetres(v);
            float k=max(smoothstep(-.2,.02,(zt-zz)/zz),smoothstep(.8,3.2,coc(zt)));
            vec3 c=texture2D(col,v).rgb;
            k*=(1.05-.35*frac)*(1.+.28*min(1.8,max(c.r,max(c.g,c.b))));
            sum+=c*k; norm+=k; dir=turn*dir;
          }
        }
        gl_FragColor=vec4(sum/norm,clamp(radius/12.,0.,1.));
      }`,
  });
  const mat = new T.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms,
    vertexShader: `varying vec2 vUv;
      void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader: `
      ${sharedHeader}
      uniform sampler2D bokehMap;
      void main(){
        const mat2 turn=mat2(-.73737,.67549,-.67549,-.73737);
        float zz=zmetres(vUv);
        float grain=hash(gl_FragCoord.xy);
        vec2 dir=vec2(cos(grain*6.2832),sin(grain*6.2832));
        vec3 raw=texture2D(col,vUv).rgb;
        vec4 bk=texture2D(bokehMap,vUv);
        float radius=bk.a*12.;
        vec3 c=mix(raw,bk.rgb,smoothstep(.35,1.45,radius));
        // Paired depth samples suppress the gradient on a planar wall.
        float ao=0.;
        vec3 glow=vec3(0.);
        for(int i=0;i<6;i++){
          vec2 off=dir*(float(i)+1.)/850.*vec2(px.x/px.y,1.);
          float a=(zz-zmetres(vUv+off))/zz;
          float b=(zz-zmetres(vUv-off))/zz;
          float pair=max(a+b-.0015,0.);
          ao+=smoothstep(0.,.023,pair)*(1.-smoothstep(.035,.12,max(abs(a),abs(b))));
          glow+=max(vec3(0.),texture2D(col,vUv+off*2.5).rgb-1.12);
          dir=turn*dir;
        }
        c*=1.-.12*ao*(1.-smoothstep(1.,6.,radius));
        c+=min(glow/6.,vec3(1.5))*.12;
        vec2 edge=vUv*2.-1.;
        c*=1.07-.172*dot(edge,edge);
        c*=vec3(1.026,1.0,.985);
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        vec3 graded=gl_FragColor.rgb;
        float l=dot(graded,vec3(.2126,.7152,.0722));
        graded=mix(vec3(l),graded,1.19);
        graded=graded*1.19-.103;
        graded+=vec3(.006,.011,.018)*(1.-l);
        gl_FragColor.rgb=clamp(graded+(grain-.5)*.006,0.,1.);
      }`,
  });
  const geo = new T.PlaneGeometry(2, 2);
  const bokehQuad = new T.Mesh(geo, bokehMat);
  const post = new T.Mesh(geo, mat);
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 2);
  bokehQuad.frustumCulled = false;
  post.frustumCulled = false;
  return {
    draw(scene: T.Scene, c: T.PerspectiveCamera, focus: number, aperture: number) {
      renderer.getDrawingBufferSize(size);
      rt.setSize(size.x, size.y);
      bokehRt.setSize(Math.max(1, size.x >> 1), Math.max(1, size.y >> 1));
      uniforms.px.value.set(1 / size.x, 1 / size.y);
      uniforms.nf.value.set(c.near, c.far);
      uniforms.focus.value = focus;
      uniforms.aperture.value = aperture;
      renderer.setRenderTarget(rt);
      renderer.render(scene, c);
      renderer.setRenderTarget(bokehRt);
      renderer.render(bokehQuad, camera);
      renderer.setRenderTarget(null);
      renderer.render(post, camera);
    },
    dispose() {
      geo.dispose();
      bokehMat.dispose();
      mat.dispose();
      bokehRt.dispose();
      rt.dispose();
    },
  };
}
