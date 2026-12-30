import {projectors} from './world/lamps.js'
import {solarGLSL} from './world/horizon.js'
import * as T from 'three'
import {clipBuffer} from './visibility.js'
import {random} from './noise.js'

// Periodic density field. Bake smooth octaves once, then use hardware
// trilinear filtering to sample the same moving air from every camera.
export function fogField(){
  const n=64,size=n**3,field=new Float32Array(size),rand=random(3541)
  for(const [m,gain] of [[4,.43],[8,.255],[16,.155],[32,.104],[64,.056]]){
    const lattice=Float32Array.from({length:m**3},rand)
    const span=n/m,plane=m*m
    const blend=Array.from({length:n},(_,i)=>{
      const lo=Math.floor(i/span),k=i/span-lo
      return [lo,(lo+1)%m,k*k*(3-2*k)]
    })
    let index=0
    for(const [z,z1,k] of blend)for(const [y,y1,j] of blend){
      const a=z*plane+y*m,b=z*plane+y1*m,c=z1*plane+y*m,d=z1*plane+y1*m
      const aa=(1-j)*(1-k),bb=j*(1-k),cc=(1-j)*k,dd=j*k
      for(const [x,x1,i] of blend){
        const l=lattice[x+a]*aa+lattice[x+b]*bb+lattice[x+c]*cc+lattice[x+d]*dd
        const r=lattice[x1+a]*aa+lattice[x1+b]*bb+lattice[x1+c]*cc+lattice[x1+d]*dd
        field[index++]+=gain*(l+(r-l)*i)
      }
    }
  }
  const bytes=Uint8Array.from(field,x=>Math.min(255,Math.max(0,128+398*(x-.5))))
  const tex=new T.Data3DTexture(bytes,n,n,n)
  tex.format=T.RedFormat
  tex.minFilter=tex.magFilter=T.LinearFilter
  tex.wrapR=tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.unpackAlignment=1
  tex.needsUpdate=true
  return tex
}

// Fog is sampled in angular space. Never compound a reduced world
// resolution with the fog downsample. Bound the total number of rays
// on large screens and keep small mirror buffers inexpensive.
export function fogGrid(x,y,inversion,level){
  const pitch=inversion?(level>=2?4:level?3.5:3):level>=2?4.5:3.75
  const budget=level>=2?135000:level?195000:300000
  const stride=Math.max(pitch,Math.sqrt(x*y/budget))
  return [Math.ceil(x/stride),Math.ceil(y/stride)]
}

// Shafts are correlated along the projected sunlight direction. Filter
// the illuminated *fraction* of the fog along that line. Filtering the
// raw light would put a bright halo around a nearer branch. Extinction,
// headlamp energy and the depth used for upsampling stay on the same ray.
function directPass(raw){
  const projected=new T.Vector3()
  const material=new T.ShaderMaterial({
    uniforms:{rawAir:{value:raw.texture},projected:{value:projected}},
    vertexShader:`void main(){gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:/*glsl*/`
      uniform sampler2D rawAir;
      uniform vec3 projected;
      void main(){
        ivec2 at=ivec2(gl_FragCoord.xy);
        ivec2 last=textureSize(rawAir,0)-1;
        vec4 centre=texelFetch(rawAir,at,0);
        if(centre.r<.003){gl_FragColor=centre;return;}
        vec2 axis=projected.xy-gl_FragCoord.xy*projected.z;
        axis*=inversesqrt(max(.01,dot(axis,axis)));
        float tolerance=max(.009,.17*centre.a*(1.-centre.a));
        vec2 sum=vec2(0.);
        for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){
          ivec2 tap=ivec2(i,j);
          vec4 v=texelFetch(rawAir,clamp(at+tap,ivec2(0),last),0);
          vec2 offset=vec2(tap);
          float d=dot(axis,offset);
          float spatial=exp2(-.61*dot(offset,offset)+.39*d*d);
          float dz=(centre.a-v.a)/tolerance;
          float trust=1./(1.+dz*dz);
          sum+=v.rg*(spatial*trust*trust);
        }
        centre.g=centre.r*sum.y/max(sum.x,.0001);
        gl_FragColor=centre;
      }
    `,depthWrite:false,depthTest:false,toneMapped:false
  })
  const mesh=new T.Mesh(new T.PlaneGeometry(2,2),material)
  mesh.frustumCulled=false
  const scene=new T.Scene()
  scene.add(mesh)
  return {scene,projected,dispose(){mesh.geometry.dispose();material.dispose()}}
}

export class Mist{
  constructor(hdr=true,field=fogField()){
    const buffer=this.buffer=new T.WebGLRenderTarget(1,1,{
      type:hdr?T.HalfFloatType:T.UnsignedByteType,depthBuffer:false,
      minFilter:T.NearestFilter,magFilter:T.NearestFilter
    })
    this.raw=buffer.clone()
    this.direct=directPass(this.raw)
    this.uniforms={
      air:{value:buffer.texture},airSize:{value:new T.Vector2()},
      banks:{value:field},occluder:{value:null},
      sunHills:{value:null},solarFrame:{value:new T.Vector4()},solarRay:{value:new T.Vector4()},
      canopyCover:{value:null},canopyFrame:{value:new T.Vector4()},sunSlope:{value:new T.Vector2()},
      toSun:{value:new T.Matrix4()},eyeToWorld:{value:new T.Matrix4()},
      hazeData:{value:new T.Vector4()},fogTint:{value:new T.Color()},sunTint:{value:new T.Color()},
      marchCount:{value:0},inversion:{value:false},shadowed:{value:false},
      lampFrame:{value:new T.Matrix4()},lampPower:{value:0},bulbsOn:{value:new T.Vector4()},
      headPosition:{value:new T.Vector3()},innerSpot:{value:new T.Vector3()},auxiliary:{value:0}
    }
  }
  dispose(){
    this.buffer.dispose()
    this.raw.dispose()
    this.direct.dispose()
    // The 3D density field is shared with the driving mirrors.
  }
  draw(renderer,scene,camera,sun,climate,fog,x,y,band,lamps,level=0){
    const u=this.uniforms
    if(!climate.mist){
      u.hazeData.value.set(0,0,0,0)
      return
    }
    const pass=!!climate.inversion
    const [w,h]=fogGrid(x,y,pass,level)
    this.buffer.setSize(w,h)
    clipBuffer(this.buffer,band,.052+2/h)
    u.airSize.value.set(w,h)
    const shadows=!!sun.shadow.map&&renderer.shadowMap.enabled
    u.shadowed.value=shadows
    u.occluder.value=shadows?sun.shadow.map.depthTexture:null
    if(shadows)u.toSun.value.multiplyMatrices(sun.shadow.matrix,camera.matrixWorld)
    u.eyeToWorld.value.copy(camera.matrixWorld)
    u.hazeData.value.set(climate.mist,climate.mistSun,climate.mistLift,climate.seconds)
    u.inversion.value=pass
    // A front can cross the same density threshold repeatedly. Varying
    // resolution or segment spacing with density makes the light pop.
    u.marchCount.value=pass?(level>=2?19:level?28:40):level>=2?16:level?20:25
    u.fogTint.value.copy(fog.color)
    u.sunTint.value.copy(sun.color)
    u.sunHills.value=lamps?.sunHills?.value??null
    if(u.sunHills.value){
      u.solarFrame.value.copy(lamps.solarFrame.value)
      u.solarRay.value.copy(lamps.solarRay.value)
    }else u.solarFrame.value.setScalar(0)
    u.canopyCover.value=lamps?.canopyCover?.value??null
    if(u.canopyCover.value){
      u.canopyFrame.value.copy(lamps.canopyFrame.value)
      const {x,y,z}=lamps.shadowSun.value
      u.sunSlope.value.set(x/y,z/y)
    }else u.canopyFrame.value.setScalar(0)
    u.lampPower.value=lamps?.lampPower.value||0
    if(u.lampPower.value){
      u.lampFrame.value.copy(lamps.lampFrame.value)
      u.headPosition.value.copy(lamps.headPosition.value)
      u.innerSpot.value.copy(lamps.innerSpot.value)
      u.bulbsOn.value.copy(lamps.bulbsOn.value)
      u.auxiliary.value=lamps.auxiliary.value
    }
    const filter=climate.mistSun>.015
    if(filter){
      this.raw.setSize(w,h)
      // Two more rows on either side of the windscreen scissor.
      clipBuffer(this.raw,band,.052+4/h)
    }
    renderer.setRenderTarget(filter?this.raw:this.buffer)
    renderer.render(scene,camera)
    if(filter){
      // Homogeneous coordinates avoid a jump when the sun moves behind us.
      const light=this.direct.projected
      light.subVectors(sun.position,sun.target.position).transformDirection(camera.matrixWorldInverse)
      const m=camera.projectionMatrix.elements
      light.set(.5*w*(light.x*m[0]-light.z*(1-m[8])),.5*h*(light.y*m[5]-light.z*(1-m[9])),-light.z)
      renderer.setRenderTarget(this.buffer)
      renderer.render(this.direct.scene,camera)
    }
  }
}

// Store radial distance non-linearly. This also gives useful bilateral
// weights with the byte targets on GPUs without float colour attachments.
const encodeDepth=/*glsl*/`
  float airDepth(float z){return z/(42.+z);}
`

export const scatter=projectors+solarGLSL+encodeDepth+/*glsl*/`
  #include <packing>
  uniform highp sampler3D banks;
  uniform sampler2D occluder,canopyCover;
  uniform vec4 canopyFrame;
  uniform vec2 sunSlope;
  uniform mat4 toSun,eyeToWorld;
  uniform vec4 hazeData;
  uniform int marchCount;
  uniform bool inversion,shadowed;

  float sunlightAt(vec3 sunUV,vec3 p,vec3 secondUV){
    float lift=100.,light=1.;
    if(solarFrame.z>0.)light-=.94*ridgeAt(p,lift).x;
    // Inside the detailed atlas use individual branches. Beyond the
    // atlas, or on Low, project back down along the ray onto the canopy
    // bake. Flat ground is a good approximation near the road. Fade out
    // above crown height so shadows never reach up into open sky.
    vec3 clip=abs(sunUV-.5);
    float edge=shadowed?smoothstep(.342,.444,max(clip.x,max(clip.y,clip.z))):1.;
    float local=1.;
    if(edge<1.){
      // Two stratified shadow comparisons only in the detailed atlas.
      // Keep one density, canopy and terrain sample per segment.
      float a=step(sunUV.z-.00004,textureLod(occluder,sunUV.xy,0.).r);
      float b=step(secondUV.z-.00004,textureLod(occluder,secondUV.xy,0.).r);
      local=.5*(a+b);
    }
    float distant=inversion?.76:.39;
    if(edge>0.&&lift<18.&&canopyFrame.z>0.){
      vec2 uv=(p.xz-sunSlope*max(.0,lift)-canopyFrame.xy)*canopyFrame.zw;
      float cover=textureLod(canopyCover,uv,0.).g;
      distant=mix(distant,1.-.974*cover,1.-smoothstep(5.,18.,lift));
    }
    return light*mix(local,distant,edge);
  }

  // The eastern hollow opens below the last hairpins. Keep the cloud
  // top in world metres, so a ridge seen through either side window and
  // a reverse view from a replay all cut the same holes in the cloud.
  float valleyCloud(vec3 p, out float sunlight){
    sunlight=.76;
    float reach=p.x-.38*(p.z+2400.);
    if(reach<=327.||p.y>=210.)return 0.;
    vec3 advect=p+vec3(-1.07,0.,-.31)*hazeData.w;
    vec3 cell=advect*vec3(.00083,.0026,.00083);
    float ridge=textureLod(banks,cell,0.).r;
    float roll=textureLod(banks,cell.zxy*vec3(3.13,3.13,2.1)+.26*ridge,0.).r;
    float tuft=textureLod(banks,cell*9.67+.12*roll,0.).r;
    float top=131.+74.*(ridge-.47)+45.*(roll-.5)+23.*(tuft-.5);
    float height=p.y-top;
    float swell=smoothstep(.22,.62,.7*ridge+.3*roll);
    float edge=smoothstep(327.,915.,reach)*(1.-smoothstep(-18.,13.,height));
    float illuminated=smoothstep(-36.,8.,height+.41*(top-134.)+21.*(tuft-.5));
    sunlight=.082+.895*illuminated;
    return edge*(.081+.51*swell);
  }

  float cloudBank(vec3 p){
    // Separate scales and wind shear keep the same banks recognisable
    // from opposite sides of a bend. Neither layer follows the camera.
    vec3 drift=vec3(-1.07,.012,-.31)*hazeData.w;
    vec3 q=p+drift;
    float broad=textureLod(banks,q*vec3(.00187,.0083,.00187),0.).r;
    float ripples=textureLod(banks,(q.zxy+.31*drift.zxy)*vec3(.0072,.0072,.045),0.).r;
    float crest=23.+7.8*sin(q.z*.009+.011*q.x)+26.*(broad-.46)+4.*(ripples-.4);
    float pool=1.-smoothstep(crest-9.,crest+10.,p.y);
    float shelf=102.+13.*sin(.0052*q.x+.007*q.z)+25.*(broad-.5);
    float vapor=1.-smoothstep(8.,30.,abs(p.y-shelf+6.*ripples));
    float body=smoothstep(.21,.82,broad*.69+ripples*.43);
    float torn=1.-smoothstep(0.,19.,abs(p.y-crest+1.));
    float veil=.21*smoothstep(.57,.98,broad*.69+.51*ripples);
    float highAir=smoothstep(138.,209.,p.y);
    return (.28+1.17*body)*(pool+.77*vapor)+torn*veil+mix(.012+.16*veil,.005+.066*veil,highAir);
  }
  // Take short steps at headlight range and span the distant valley with
  // longer segments. Keep the segment boundaries fixed as depth changes.
  float along(float u){
    float q=u*u;
    return 32.*u+117.*q+671.*u*q*q;
  }

  // Clip a view ray against a lamp plane in sprung-body space. Seen
  // from above, the entire dipped beam can fall between two fog steps.
  void clipLamp(inout vec2 range,float inside,float slope){
    if(slope>.000001)range.x=max(range.x,-inside/slope);
    else if(slope<-.000001)range.y=min(range.y,-inside/slope);
    else if(inside<0.)range.y=-1.;
  }
  vec2 lampInterval(vec3 origin,vec3 ray,float zFar){
    vec2 range=vec2(0.,zFar);
    if(lampPower<=.001)return vec2(0.);
    float z=headPosition.z-origin.z;
    clipLamp(range,z-.45,-ray.z);
    clipLamp(range,64.-z,ray.z);
    // The highest flood cutoff is +.16, with a minimum .65 m throw.
    clipLamp(range,headPosition.y+.16*z+.032-origin.y,-ray.y-.16*ray.z);
    return range;
  }

  void main(){
    vec2 center=(floor(uv0/texel)+.5)*texel;
    // Depth is discrete, but snapping the ray as well makes it wobble
    // when the world resolution is not an integer multiple of this grid.
    vec3 end=ray(uv0);
    float depth=length(end)*metres(center);
    vec3 direction=normalize(end);
    vec3 worldRay=mat3(eyeToWorld)*direction;
    vec3 shadowRay=mat3(toSun)*direction;
    vec3 eye=eyeToWorld[3].xyz;
    vec3 start=toSun[3].xyz;
    vec3 wind=vec3(-.69,.019,-.23)*hazeData.w;
    vec3 field0=(eye+wind)*vec3(.0097,.055,.0097);
    vec3 rate=worldRay*vec3(.0097,.055,.0097);
    vec3 carEye=(lampFrame*vec4(eye,1.)).xyz;
    vec3 carRay=mat3(lampFrame)*worldRay;
    // Distribute shadow tests independently of the extinction integral.
    // A single repeated offset produces a visible mesh over smooth fog.
    float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    float transmission=1.,lightSum=0.,lampSum=0.;
    float through=min(inversion?820.:88.,depth);
    vec2 lamps=lampInterval(carEye,carRay,through);
    float invCount=1./float(marchCount);
    float last=0.;
    for(int i=0;i<40;i++){
      if(i>=marchCount||last>=through||transmission<.007)break;
      float f=float(i+1)*invCount;
      float nextD=min(through,inversion?along(f):f*88.);
      float d=.5*(last+nextD);
      float vapor;
      float billow=0.,sunlit=.76;
      if(inversion){
        // A long ray down into the valley can cross a whole cloud in
        // one step. Ease into two Gauss samples through those slices.
        float width=nextD-last;
        float height=eye.y+d*worldRay.y;
        float span=abs(worldRay.y)*width;
        float spread=smoothstep(5.,15.,span+.3*width)
                     *(1.-smoothstep(145.,165.,height-.5*span));
        float delta=width*.288675*spread;
        vapor=cloudBank(eye+worldRay*(d-delta));
        if(delta>0.)vapor=.5*(vapor+cloudBank(eye+worldRay*(d+delta)));
        if(d>85.)billow=valleyCloud(eye+worldRay*d,sunlit)*smoothstep(85.,135.,d);
        vapor+=billow;
        vapor*=.24+.76*smoothstep(.22,8.,d);
      }else{
        float y=eye.y+d*worldRay.y-hazeData.z;
        float bank=textureLod(banks,field0+rate*d,0.).r;
        float film=1.-smoothstep(.0,3.8,abs(y-.76));
        vapor=.33+1.6*bank*bank+2.55*film*smoothstep(.48,.98,bank);
        vapor*=.13+.87*(1.-smoothstep(1.,12.,y));
      }
      // Integrate only as far as the nearest opaque surface, including
      // the last partial segment when a branch crosses a shaft of light.
      float nextT=exp(-hazeData.x*vapor*(nextD-last));
      float intercepted=transmission*(1.-nextT);
      float halfStep=.5*(nextD-last)*(1.-smoothstep(42.,97.,d));
      float shift=halfStep*(fract(jitter+.618034*float(i))-.5);
      float probe=d+shift;
      vec3 uv=start+shadowRay*probe;
      vec3 spread=shadowRay*(.5*halfStep);
      float beam=sunlightAt(uv-spread,eye+worldRay*probe,uv+spread);
      beam*=mix(1.,sunlit/.76,billow/max(.001,vapor));
      lightSum+=intercepted*beam;
      float a=max(last,lamps.x),b=min(nextD,lamps.y);
      if(b>a){
        // Two Gauss samples over just the illuminated part of the step.
        float halfSpan=.288675*(b-a);
        vec3 mid=carEye+carRay*(.5*(a+b));
        float emission=headlamp(mid-carRay*halfSpan).r+headlamp(mid+carRay*halfSpan).r;
        lampSum+=intercepted*.5*emission*(b-a)/max(.00001,nextD-last);
      }
      transmission*=nextT;
      last=nextD;
    }
    // At a shallow viewing angle the ray can first reach the cloud
    // several kilometres away. Only empty pixels beyond the main march
    // need the longer steps, and no distant tree or lamp lookups.
    if(inversion&&depth>820.&&transmission>.007&&eye.y+worldRay.y*(worldRay.y<0.?4420.:820.)<210.){
      for(int i=1;i<=16;i++){
        float u=float(i)/16.;
        float farther=min(depth,820.+1024.*u+2550.*u*u);
        float middle=.5*(through+farther);
        vec3 p=eye+worldRay*middle;
        if(p.y>218.&&worldRay.y>=0.)break;
        float sunlit;
        float cloud=valleyCloud(p,sunlit);
        float nextT=exp(-hazeData.x*cloud*(farther-through));
        lightSum+=transmission*(1.-nextT)*sunlit;
        transmission*=nextT;
        through=farther;
        if(through>=depth||transmission<=.007)break;
      }
    }
    gl_FragColor=vec4(1.-transmission,lightSum,lampSum,airDepth(inversion?depth:through));
  }
`

export const atmosphericLight=encodeDepth+/*glsl*/`
  uniform sampler2D air;
  uniform vec2 airSize;
  uniform vec4 hazeData;
  uniform vec3 fogTint,sunTint;
  uniform bool inversion;
  vec3 scatterMist(vec3 c,float depth,float facing){
    if(hazeData.x<=.0)return c;
    vec2 grid=uv0*airSize;
    vec2 cell=floor(grid)+.5;
    float z=airDepth(inversion?depth:min(depth,88.));
    vec4 integrated=vec4(0.);
    float total=.0;
    for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
      vec2 p=cell+vec2(float(i),float(j));
      vec4 v=texture2D(air,p/airSize);
      // Quadratic B-spline. The taps sum to one at every subpixel
      // phase and go smoothly to zero as the footprint changes cells.
      vec2 span=abs(grid-p);
      vec2 edge=1.5-span;
      vec2 spatial=mix(.75-span*span,.5*edge*edge,step(vec2(.5),span));
      float dz=(v.a-z)/max(.006,.138*z*(1.-z));
      float bilateral=1./(1.+dz*dz);
      float weight=spatial.x*spatial.y*bilateral*bilateral;
      total+=weight;
      integrated+=weight*v;
    }
    vec4 average=integrated/max(total,1.e-12);
    vec3 result=average.rgb;
    if(total<.08){
      // Narrow twigs or wire can miss every coarse depth sample. Rescale
      // local optical thickness to the foreground distance, preserving
      // the colour of the bank instead of punching dark holes through it.
      float limit=inversion?152.:88.;
      float reach=42.*average.a/max(.001,1.-average.a);
      float ratio=min(3.,min(limit,depth)/clamp(reach,.01,limit));
      float opacity=1.-pow(max(.0001,1.-average.x),ratio);
      float scale=opacity/max(.0001,average.x);
      vec3 partial=vec3(opacity,average.y*scale,average.z*min(1.,scale));
      result=mix(partial,result,smoothstep(.0,.08,total));
    }
    float phase=.079+.034/pow(1.081-facing,1.42);
    vec3 sky=fogTint*(inversion?vec3(.84,.9,.98):vec3(.64,.73,.85));
    vec3 glow=sunTint*hazeData.y*phase*result.y;
    vec3 beams=vec3(1.,.817,.536)*result.z*1.14;
    return mix(c,sky,result.x)+glow+beams;
  }
`
