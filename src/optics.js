import * as T from 'three'
import {clipBuffer,finishBand} from './visibility.js'
import {worldScale} from './graphics.js'
import {rollingMotion} from './drivingViews.js'
import {WheelExposure,wheelLight} from './wheelExposure.js'
import {FrameHistory,temporal,containsCar,shutterTime} from './temporal.js'
import {Mist,scatter,atmosphericLight} from './mist.js'

// The distant road and close cabin use different metric depth ranges. Keep both
// in linear colour through the lighting passes, then composite the glass on top.
const vertexShader=`
  varying vec2 uv0;
  void main(){
    uv0 = uv;
    gl_Position=vec4(position.xy,0.,1.);
  }
`
const shared=`
  varying vec2 uv0;
  uniform vec2 texel, slope, clipPlanes, lensShift;
  uniform vec3 light;
  uniform sampler2D depths, radiance;
  float metres(vec2 uv) {
    float z=texture2D(depths,uv).r;
    return clipPlanes.x / max(1.e-6,1.-z*clipPlanes.y);
  }
  vec3 ray(vec2 uv) {return vec3((2.*uv-1.+lensShift)*slope,-1.);}
  vec3 viewPoint(vec2 uv) {return ray(uv)*metres(uv);}
  float luma(vec3 x){return dot(x,vec3(.2126,.7152,.0722));}
`

// Two spare byte channels on the contact buffer hold logarithmic depth.
// Upsample only from the same surface. This keeps the shadow under a tyre
// from darkening its sidewall, or a distant tree from dirtying the dash.
const contactDepth=`
  float contactKey(float z){return min(1.,.125*log2(1.+2.*z));}
`
const contactFilter=contactDepth+`
  uniform sampler2D contact;
  vec2 lightAtDepth(vec2 uv,float z){
    vec2 grid=vec2(textureSize(contact,0));
    vec2 pixel=uv*grid,base=floor(pixel)+.5;
    float level=contactKey(z);
    vec2 result=vec2(0.);
    float total=.0;
    for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
      vec2 p=base+vec2(float(i),float(j));
      vec2 delta=p-pixel;
      vec4 v=textureLod(contact,p/grid,0.);
      float dz=(v.b+v.a/255.-level)*130.;
      float w=1./(1.+1.1*dot(delta,delta)+dz*dz);
      w*=w;
      // Sun visibility is a line integral along this camera ray, not
      // occlusion on a surface. Keep it continuous across leaf edges.
      vec2 span=abs(delta);
      vec2 edge=1.5-span;
      vec2 blend=mix(.75-span*span,.5*edge*edge,step(vec2(.5),span));
      result+=vec2(w*v.r,blend.x*blend.y*v.g);
      total+=w;
    }
    return vec2(result.r/max(total,.054),result.g);
  }
`

// Half-resolution ambient obscurance. Reconstruct the receiver normal from the
// shallower depth differences and use a spiral kernel in a metric neighbourhood.
const contacts=shared+contactDepth+`
  uniform bool cabin, inspection;
  vec3 tangent(vec2 center,vec3 p,vec2 v){
    vec3 a=p-viewPoint(center-v), b=viewPoint(center+v)-p;
    return abs(a.z)<abs(b.z)?a:b;
  }
  float occlusion(vec2 center,vec3 p,float seed){
    vec3 u=tangent(center,p,vec2(texel.x,0.)),v=tangent(center,p,vec2(0.,texel.y));
    vec3 n=normalize(cross(u,v));
    float radius=cabin?.102:clamp(-p.z*.044,.33,1.52);
    if(inspection)radius=clamp(-p.z*.058,.14,.31);
    float pixels=clamp(-radius/(2.*slope.y*p.z*texel.y),4.,68.);
    vec2 d=vec2(cos(seed),sin(seed));
    float sum=0.;
    for(int i=0;i<12;i++){
      float k=(float(i)+1.)/12.;
      vec2 uv=center+texel*round(d*(1.+pixels*k*k));
      vec3 r=viewPoint(uv)-p;
      float q=dot(r,r);
      float falloff=max(0.,1.-q/(radius*radius));
      sum+=max(0.,dot(n,r)*inversesqrt(q+.00005)-.095)*falloff*falloff;
      d=mat2(-.73737,.67549,-.67549,-.73737)*d;
    }
    if(inspection)return min(.82,sum*.31);
    if(cabin)return min(.65,sum*.23);
    return min(.58,sum*.19)*(1.-smoothstep(42.,95.,-p.z));
  }
  void main(){
    float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
    // Sample the centre of one specific full-resolution depth texel. At
    // half size, unadjusted UVs fall on the boundary of four texels.
    vec2 center=(floor(uv0/texel+.05)+.5)*texel;
    vec3 p=viewPoint(center);
    float o=0.;
    if(-p.z<(inspection?17.:(cabin?3.5:95.)))o=occlusion(center,p,jitter*6.283);
    float air=0.;
    // Sample open sky towards the sun. Branches and rooftops break up the
    // shafts, and close objects on the road receive very little veiling light.
    if(!cabin && light.z<-.28 && dot(normalize(p),light)>.48){
      vec2 stepUV=(.5-.5*(light.xy/(light.z*slope)+lensShift)-uv0)*.051;
      for(int i=0;i<10;i++){
        vec2 st=uv0+stepUV*(jitter+float(i));
        if(min(st.x,st.y)<0.||max(st.x,st.y)>1.)break;
        air+=.1*smoothstep(42.,126.,metres(st));
      }
    }
    float z=contactKey(-p.z)*255.;
    gl_FragColor=vec4(o,air,floor(z)/255.,fract(z));
  }
`

// Resolve lighting against the depth that generated each colour sample.
// Let the temporal pass integrate the lit silhouettes, including the fog
// between leaves. Adding it at display resolution after temporal AA put
// nearest-neighbour depth steps back into the final image on Auto.
const illuminate=shared+atmosphericLight+contactFilter+`
  uniform float shafts,wet;
  void main(){
    float distanceM=metres(uv0);
    vec3 sight=ray(uv0);
    float facing=max(0.,dot(normalize(sight),light));
    vec2 s=lightAtDepth(uv0,distanceM);
    vec3 c=texture2D(radiance,uv0).rgb*(1.-s.r*vec3(1.,.96,.89));
    float glow=pow(facing,7.)*(.25+.75*s.g);
    float dist=1.-exp(-distanceM*.055);
    c+=mix(vec3(1.,.772,.46),vec3(.82,.89,1.),wet)*shafts*glow*dist;
    // With temporal accumulation bypassed this is also the depth source
    // for the shutter, tyre spray, exhaust and windscreen.
    vec3 lit=scatterMist(c,distanceM*length(sight),facing);
    if(any(isnan(lit))||any(isinf(lit)))lit=vec3(.08);
    gl_FragColor=vec4(min(lit,vec3(65504.)),distanceM);
  }
`

const resolve=shared+containsCar+wheelLight+`
  uniform float shutter, wet, focusMetres, iris;
  uniform vec2 shutterJitter;
  // Integrate light along the actual projected path. Depth rejection
  // prevents a fast-moving background from dragging chrome and posts
  // across the road. History alpha already carries camera-space depth.
  vec3 expose(vec3 centre,float z){
    if(!activeHistory)return centre;
    vec4 p=vec4(ray(uv0)*z,1.);
    if(carAt(p))return rimLight(centre,p);
    if(shutter<=.0||rivalAt(p)>=0)return centre;
    vec4 clip=worldPrevious*p;
    vec2 delta=(.5+.5*clip.xy/max(.01,clip.w)-uv0+shutterJitter)*shutter;
    float pixels=length(delta/texel);
    if(pixels<.9)return centre;
    delta*=min(1.,.049/(pixels*texel.y));
    float d=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))-.5;
    // Thin leaves need more samples than distant hills. Use symmetric
    // pairs with the central tap anchored to the current frame.
    bool wide=pixels>8.;
    vec2 step0=delta*(wide?.0769231:.142857);
    vec3 total=centre;
    float sum=1.;
    for(int i=1;i<=6;i++){
      float f=float(i)+d*.74;
      vec4 a=texture2D(radiance,uv0+step0*f);
      vec4 b=texture2D(radiance,uv0-step0*f);
      vec2 distanceGap=abs(vec2(a.a,b.a)-z);
      vec2 weights=1.-smoothstep(vec2(.08*z),vec2(.29*z+.048),distanceGap);
      total+=a.rgb*weights.x+b.rgb*weights.y;
      sum+=weights.x+weights.y;
      if(i==3&&!wide)break;
    }
    return mix(centre,total/sum,smoothstep(.86,2.4,pixels));
  }
  vec3 defocus(vec2 uv,vec3 initial,float depth){
    float blur=smoothstep(.22,.91,abs(focusMetres/max(depth,.3)-1.));
    if(blur<.015)return initial;
    vec3 result=initial;
    float weight=1.;
    vec2 aperture=vec2(1.,.165);
    for(int i=0;i<12;i++){
      float f=sqrt((float(i)+1.)/12.);
      vec2 location=uv+texel*aperture*f*blur*iris*min(4.5,.0036/texel.y);
      float range=metres(location);
      float k=.15+.85*smoothstep(.20,.68,abs(focusMetres/max(range,.3)-1.));
      result+=texture2D(radiance,location).rgb*k;
      weight+=k;
      aperture=mat2(-.73737,.67549,-.67549,-.73737)*aperture;
    }
    return result/weight;
  }
  void main(){
    float distanceM=metres(uv0);
    vec2 rel=uv0-.5;
    vec3 c=expose(texture2D(radiance,uv0).rgb,distanceM);
    if(focusMetres>0.)c=defocus(uv0,c,distanceM);
    // A compact halo centred on bright pixels avoids stamping copies
    // of the sun onto the surrounding leaves.
    vec3 bloom=vec3(0.);
    vec2 offset=vec2(1.34,.42);
    for(int i=0;i<8;i++){
      vec3 bright=texture2D(radiance,uv0+offset*texel).rgb;
      bloom+=clamp(bright-.62,0.,2.);
      offset=mat2(-.801,.734,-.734,-.801)*offset;
    }
    c+=bloom*.012;
    // Neutral highlights, cool open shade, restrained colour in the distance.
    float lum=luma(c);
    c*=mix(vec3(.91,.995,1.11),vec3(1.03,1.,.974),smoothstep(.02,.26,lum));
    c=mix(vec3(lum),c,.92-.09*wet);
    c*=1.04-.67*dot(rel,rel);
    gl_FragColor=vec4(max(c,vec3(.0)),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #ifdef TONE_MAPPING
      float exposureNoise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))-.5;
      gl_FragColor.rgb+=(focusMetres>0.?.024:.009)*exposureNoise;
    #endif
  }
`

const cockpitResolve=shared+contactFilter+`
  uniform bool inspection;
  void main(){
    vec4 raw=texture2D(radiance,uv0);
    if(raw.a<=.001)discard;
    float depth=metres(uv0);
    vec3 c=raw.rgb/raw.a;
    if(inspection||depth<3.5){
      // Short-range contact shade gives trim depth. A slight lens rolloff
      // leaves the instruments crisp at the centre.
      float ao=lightAtDepth(uv0,depth).r;
      vec2 offset=vec2(1.47,.69);
      vec4 filterSum=vec4(0.);
      for(int i=0;i<4;i++){
        filterSum+=texture2D(radiance,uv0+offset*.57*texel);
        offset=vec2(-offset.y,offset.x);
      }
      float peripheral=smoothstep(.15,.55,length(uv0-.5));
      c=mix(c,filterSum.rgb/max(.001,filterSum.a),inspection?.085:.11+.18*peripheral);
      c*=1.08*(1.-ao);
      c+=vec3(.004,.0047,.0056)*(1.-.6*ao);
      c*=1.04-.37*dot(uv0-.5,uv0-.5);
    }
    gl_FragColor=vec4(max(c,vec3(0.)),raw.a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))-.5;
    gl_FragColor.rgb+=grain*.014;
  }
`

function screenPass(quad,uniforms,fragmentShader,toneMapped){
  const material=new T.ShaderMaterial({vertexShader,fragmentShader,uniforms,
    depthWrite:false,depthTest:false,toneMapped})
  const mesh=new T.Mesh(quad,material)
  mesh.frustumCulled=false
  const scene=new T.Scene()
  scene.add(mesh)
  return scene
}

// Three allocates the multisample renderbuffers when the target is bound.
// Changing .samples on an already allocated target alone has no effect.
function setSamples(target,samples){
  if(target.samples===samples)return
  target.dispose()
  target.samples=samples
}

// Low/Medium, the studio and the fallback renderer can draw straight to
// the canvas. Its sample count is fixed at context creation. Only allocate
// a separate target if a manual choice differs from that count.
export class DirectPass{
  constructor(hdr){
    this.hdr=hdr
    this.samples=null
  }
  configure(samples){
    this.samples=samples
    if(!this.buffer)return
    this.buffer.setSize(1,1)
    if(samples!==null)setSamples(this.buffer,samples)
  }
  draw(renderer,scene,camera,overlay=false,buffer=null){
    if(!buffer&&this.samples===null){
      if(overlay)renderer.clearDepth()
      else renderer.clear()
      renderer.render(scene,camera)
      return
    }
    if(!buffer){
      this.buffer??=new T.WebGLRenderTarget(1,1,{samples:this.samples,resolveDepthBuffer:false,
        type:this.hdr?T.HalfFloatType:T.UnsignedByteType})
      buffer=this.buffer
    }
    if(!this.finish){
      this.image={value:null}
      this.overlay={value:false}
      this.finish=screenPass(new T.PlaneGeometry(2,2),{image:this.image,overlay:this.overlay},`
        varying vec2 uv0;
        uniform sampler2D image;
        uniform bool overlay;
        void main(){
          vec4 raw=texture2D(image,uv0);
          // Foliage writes sample coverage to alpha. Only the cockpit
          // needs unpremultiplying and compositing over another layer.
          gl_FragColor=overlay?vec4(raw.rgb/max(.001,raw.a),raw.a):vec4(raw.rgb,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,true)
      this.finish.children[0].material.transparent=true
    }
    this.overlay.value=overlay
    this.image.value=buffer.texture
    buffer.setSize(renderer.domElement.width,renderer.domElement.height)
    renderer.setRenderTarget(buffer)
    renderer.setClearColor(0,0)
    renderer.clear()
    renderer.render(scene,camera)
    renderer.setRenderTarget(null)
    if(!overlay)renderer.clear()
    renderer.render(this.finish,camera)
  }
}

// Keep the inversion on every quality setting. A single scene colour/depth
// pair replaces temporal history, cabin buffers, shutter and AO on this path.
// The same optical depths fit in an RGBA8 target if the GPU lacks HDR.
export class FogLens{
  constructor(renderer,volume){
    const hdr=renderer.extensions.has('EXT_color_buffer_float')
    this.size=new T.Vector2()
    this.mist=volume||new Mist(hdr)
    const depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType)
    this.sceneBuffer=new T.WebGLRenderTarget(1,1,{
      type:hdr?T.HalfFloatType:T.UnsignedByteType,depthTexture
    })
    const u=this.uniforms={
      ...this.mist.uniforms,
      depths:{value:depthTexture},radiance:{value:this.sceneBuffer.texture},
      texel:{value:new T.Vector2()},lensShift:{value:new T.Vector2()},slope:{value:new T.Vector2()},
      clipPlanes:{value:new T.Vector2()},light:{value:new T.Vector3()}
    }
    const quad=new T.PlaneGeometry(2,2)
    this.scatter=screenPass(quad,u,shared+scatter,false)
    this.finish=screenPass(quad,u,shared+atmosphericLight+`
      void main(){
        vec3 c=texture2D(radiance,uv0).rgb;
        vec3 p=viewPoint(uv0);
        float facing=max(0.,dot(normalize(p),light));
        gl_FragColor=vec4(scatterMist(c,length(p),facing),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,true)
  }
  draw(renderer,scene,camera,sun,climate,lamps,level,band,output=null,samples=0){
    const u=this.uniforms
    const {x,y}=output?this.size.set(output.width,output.height):renderer.getDrawingBufferSize(this.size)
    setSamples(this.sceneBuffer,samples)
    this.sceneBuffer.setSize(x,y)
    clipBuffer(this.sceneBuffer,band,.054)
    u.texel.value.set(1/x,1/y)
    u.lensShift.value.set(camera.projectionMatrix.elements[8],camera.projectionMatrix.elements[9])
    u.slope.value.set(1/camera.projectionMatrix.elements[0],1/camera.projectionMatrix.elements[5])
    u.clipPlanes.value.set(camera.near,1-camera.near/camera.far)
    renderer.setRenderTarget(this.sceneBuffer)
    renderer.clear()
    renderer.render(scene,camera)
    u.light.value.subVectors(sun.position,sun.target.position).transformDirection(camera.matrixWorldInverse)
    this.mist.draw(renderer,this.scatter,camera,sun,climate,scene.fog,x,y,band,lamps,level)
    renderer.setRenderTarget(output)
    renderer.clear()
    finishBand(renderer,this.finish,camera,band)
  }
  dispose(){
    this.sceneBuffer.dispose()
    this.scatter.children[0].geometry.dispose()
    this.scatter.children[0].material.dispose()
    this.finish.children[0].material.dispose()
  }
}

export class Optics{
  constructor(plan){
    const depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType)
    this.sceneBuffer=new T.WebGLRenderTarget(1,1,{
      samples:plan.samples,type:T.HalfFloatType,depthTexture
    })
    this.shading=new T.WebGLRenderTarget(1,1,{depthBuffer:false})
    this.lit=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false})
    this.size=new T.Vector2()
    this.frames=new FrameHistory()
    this.wheels=new WheelExposure()
    this.mist=new Mist()
    this.uniforms={
      ...this.mist.uniforms,
      ...this.wheels.uniforms,
      ...this.frames.uniforms,lensShift:{value:new T.Vector2()},
      cabin:{value:false},inspection:{value:false},
      radiance:{value:this.sceneBuffer.texture},contact:{value:this.shading.texture},depths:{value:depthTexture},
      texel:{value:new T.Vector2()},slope:{value:new T.Vector2()},clipPlanes:{value:new T.Vector2()},
      light:{value:new T.Vector3()},shutter:{value:0},shafts:{value:0},wet:{value:0},focusMetres:{value:0},iris:{value:1}
    }
    const quad=new T.PlaneGeometry(2,2)
    const pass=(source,toneMapped)=>screenPass(quad,this.uniforms,source,toneMapped)
    this.ambient=pass(contacts,false)
    this.scatter=pass(shared+scatter,false)
    this.illuminate=pass(illuminate,false)
    this.accumulate=pass(shared+temporal,false)
    this.finish=pass(resolve,true)
    this.interior=pass(cockpitResolve,true)
    this.interior.children[0].material.transparent=true
    this.configure(plan)
  }
  configure(plan){
    if(this.plan?.mode!==plan.mode)this.frames.reset(plan.temporal)
    this.plan=plan
    this.interiorBuffer?.setSize(1,1)
  }
  // A 4× HDR target can use hundreds of MB at 4K. Give it back when
  // driving switches to the simpler path. Mist is shared with FogLens.
  release(){
    this.frames.reset()
    this.sceneBuffer.setSize(1,1)
    this.lit.setSize(1,1)
    this.shading.setSize(1,1)
    this.interiorBuffer?.setSize(1,1)
  }
  get resolved(){
    return this.plan.temporal?this.frames.before:this.lit
  }
  // Orthographic inspection has no perspective depth effects. Give it
  // the existing HDR target, with the full car visible after a cockpit cut.
  prepareStudioBuffer(){
    setSamples(this.sceneBuffer,this.plan.cabin)
    clipBuffer(this.sceneBuffer,null)
    return this.sceneBuffer
  }
  draw(renderer,scene,camera,sun,climate,options){
    const {vehicle=null,mode,focus=0,car=null,reset=false,dt=0,blur=1,band=null,level=0}=options
    // Auto may trade samples for frame time. Never drop a player's
    // explicit MSAA selection when the scenery resolution adapts.
    setSamples(this.sceneBuffer,this.plan.mode==='auto'&&level?0:this.plan.samples)
    const u=this.uniforms
    u.cabin.value=false
    u.inspection.value=false
    u.radiance.value=this.sceneBuffer.texture
    u.depths.value=this.sceneBuffer.depthTexture
    renderer.getDrawingBufferSize(this.size)
    const {x,y}=this.size
    const fraction=worldScale(level,x,y)
    const width=Math.round(x*fraction),height=Math.round(y*fraction)
    // Track transforms for the shutter even when no history is blended.
    this.frames.start(camera,mode,x,y,car,reset,width,height,rollingMotion(vehicle?.speed),options.rivals)
    this.sceneBuffer.setSize(width,height)
    this.lit.setSize(width,height)
    clipBuffer(this.lit,band,.052)
    this.shading.setSize(Math.ceil(x/2),Math.ceil(y/2))
    clipBuffer(this.sceneBuffer,band,.054)
    if(this.plan.temporal)clipBuffer(this.frames.after,band,.048)
    clipBuffer(this.shading,band,.058)
    u.texel.value.set(1/width,1/height)
    u.lensShift.value.set(camera.projectionMatrix.elements[8],camera.projectionMatrix.elements[9])
    u.slope.value.set(1/camera.projectionMatrix.elements[0],1/camera.projectionMatrix.elements[5])
    u.clipPlanes.value.set(camera.near,1-camera.near/camera.far)
    u.shutter.value=shutterTime(vehicle?.u??0,dt,blur)
    this.wheels.update(camera,car,vehicle,dt,blur)
    u.wet.value=climate.wetness
    u.focusMetres.value=focus
    u.iris.value=options.aperture??1
    u.shafts.value=climate.shaft
    renderer.setRenderTarget(this.sceneBuffer)
    renderer.clear()
    renderer.render(scene,camera)
    u.light.value.subVectors(sun.position,sun.target.position).transformDirection(camera.matrixWorldInverse)
    this.mist.draw(renderer,this.scatter,camera,sun,climate,scene.fog,x,y,band,options.lamps,level)
    renderer.setRenderTarget(this.shading)
    renderer.render(this.ambient,camera)
    renderer.setRenderTarget(this.lit)
    renderer.render(this.illuminate,camera)
    if(this.plan.temporal){
      u.radiance.value=this.lit.texture
      renderer.setRenderTarget(this.frames.after)
      renderer.render(this.accumulate,camera)
    }
    this.frames.complete(camera,mode,car)
    u.texel.value.set(1/x,1/y)
    u.radiance.value=this.resolved.texture
    renderer.setRenderTarget(options.film?.frame||null)
    renderer.clear()
    finishBand(renderer,this.finish,camera,band)
  }
  drawInterior(renderer,scene,camera,inspection=false){
    const u=this.uniforms
    const {x,y}=renderer.getDrawingBufferSize(this.size)
    // The resolved road is already in a separate texture. Reuse its
    // geometry buffer instead of keeping two full-size 4x targets.
    let buffer=this.sceneBuffer
    const samples=this.plan.cabin
    if(!inspection&&(buffer.width!==x||buffer.height!==y||buffer.samples!==samples)){
      buffer=this.interiorBuffer??=new T.WebGLRenderTarget(1,1,{
        samples,type:T.HalfFloatType,depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)
      })
    }else this.interiorBuffer?.setSize(1,1)
    setSamples(buffer,samples)
    buffer.setSize(x,y)
    clipBuffer(buffer,null)
    this.shading.setSize(Math.ceil(x/2),Math.ceil(y/2))
    clipBuffer(this.shading,null)
    u.cabin.value=true
    u.inspection.value=inspection
    u.lensShift.value.set(camera.projectionMatrix.elements[8],camera.projectionMatrix.elements[9])
    u.radiance.value=buffer.texture
    u.depths.value=buffer.depthTexture
    u.texel.value.set(1/x,1/y)
    u.slope.value.set(1/camera.projectionMatrix.elements[0],1/camera.projectionMatrix.elements[5])
    u.clipPlanes.value.set(camera.near,1-camera.near/camera.far)
    renderer.setRenderTarget(buffer)
    renderer.setClearColor(0,0)
    renderer.clear();renderer.render(scene,camera)
    renderer.setRenderTarget(this.shading)
    renderer.render(this.ambient,camera)
    renderer.setRenderTarget(null)
    renderer.render(this.interior,camera)
  }
}
