import * as T from 'three'

// Subpixel shutter positions, distributed across a square, in pixels.
// The zero sample gives a useful first frame when the camera cuts.
const offsets=[[0,0],[-.25,.17],[.25,-.38],[-.375,-.054],[.125,.28],
  [-.125,-.26],[.375,.054],[-.32,.37],[.32,-.17]]

// Fraction of inter-frame travel exposed by a roughly 1/78 s shutter.
// The exposure is independent of render rate, with a shorter interval
// at walking pace and no trails on a camera cut or a paused composition.
export function shutterTime(speed,dt,strength=1){
  if(!(dt>0)||dt>.107||!strength)return 0
  const t=T.MathUtils.smoothstep(Math.abs(speed),2.6,15)
  return Math.min(2.4,.0128*strength*t/dt)
}

const rivalCount=5
// The world and cars move in different spaces. Keep each vehicle silhouette
// sharp, including its mirrors, and let road pixels pass beneath the sills.
export const containsCar=/*glsl*/`
  uniform bool activeHistory,seeCar;
  uniform mat4 worldPrevious,bodyPrevious,eyeToBody;
  uniform vec4 bodyBounds;
  uniform int fieldSize;
  uniform vec4 fieldBounds[${rivalCount}],fieldCentre[${rivalCount}];
  uniform mat4 eyeToField[${rivalCount}],fieldPrevious[${rivalCount}];
  bool insideBody(vec3 loc,vec4 bounds){
    return loc.y>.036&&loc.y<bounds.y&&loc.z>bounds.z&&loc.z<bounds.w&&abs(loc.x)<bounds.x;
  }
  bool carAt(vec4 p){
    if(!seeCar||p.z< -85.)return false;
    return insideBody((eyeToBody*p).xyz,bodyBounds);
  }
  // Use eye-space spheres to reject most fragments before testing the
  // oriented body. Neither the tarmac nor gaps between cars should stick.
  int rivalAt(vec4 p){
    if(fieldSize==0||p.z< -130.)return -1;
    for(int i=0;i<${rivalCount};i++){
      if(i>=fieldSize)break;
      vec3 d=p.xyz-fieldCentre[i].xyz;
      if(dot(d,d)>fieldCentre[i].w)continue;
      if(insideBody((eyeToField[i]*p).xyz,fieldBounds[i]))return i;
    }
    return -1;
  }
`

// Project each surface into the prior frame. The bodywork has its own
// transform even while the chase camera follows it. The background keeps
// the scenery transform, including the road through the side windows.
export const temporal=containsCar+/*glsl*/`
  uniform sampler2D history;
  uniform float reconstruction;
  vec3 limitRange(vec3 src){
    return src/(1.+luma(src));
  }
  void main(){
    vec3 current=texture2D(radiance,uv0).rgb;
    float z=metres(uv0);
    // Never carry an invalid half-float across frames or into the next
    // pixel's neighbourhood. These cases are exceptional, even in rain.
    if(any(isnan(current))||any(isinf(current))){
      current=texture2D(radiance,uv0+texel).rgb;
      if(any(isnan(current))||any(isinf(current)))current=vec3(.08);
    }
    if(!activeHistory){
      gl_FragColor=vec4(current,z);return;
    }
    vec4 p=vec4(ray(uv0)*z,1.);
    int rival=rivalAt(p);
    vec4 clip;
    if(rival>=0){
      clip=fieldPrevious[rival]*p;
      if(clip.w<=0.){gl_FragColor=vec4(current,z);return;}
    }else clip=carAt(p)?bodyPrevious*p:worldPrevious*p;
    vec2 st=.5+.5*clip.xy/max(.01,clip.w);
    vec4 prior=texture2D(history,st);
    float gap=abs(prior.a-clip.w);
    float depthTrust=1.-smoothstep(.043+.016*z,.24+.125*z,gap);
    float inFrame=step(0.,min(min(st.x,st.y),min(1.-st.x,1.-st.y)))*step(.01,clip.w);
    vec2 diff=(st-uv0)/texel;
    float velocity=length(diff);
    // At a thin silhouette the old subpixel samples may have landed on
    // the background. Use the local colour envelope for stationary edges.
    depthTrust=max(depthTrust,.78*(1.-smoothstep(.7,5.6,velocity)));
    if(depthTrust*inFrame<=.001){
      gl_FragColor=vec4(current,z);return;
    }
    // Clamp history in a compressed, linear-light space. The relaxed
    // envelope on subpixel edges stabilises distant leaves and chrome. A
    // narrow envelope on flat surfaces keeps drops and brake lights sharp.
    vec3 c=limitRange(current);
    vec3 n=limitRange(texture2D(radiance,uv0+vec2(0.,texel.y)).rgb);
    vec3 s=limitRange(texture2D(radiance,uv0-vec2(0.,texel.y)).rgb);
    vec3 e=limitRange(texture2D(radiance,uv0+vec2(texel.x,0.)).rgb);
    vec3 w=limitRange(texture2D(radiance,uv0-vec2(texel.x,0.)).rgb);
    vec3 lo=min(c,min(min(n,s),min(e,w)));
    vec3 hi=max(c,max(max(n,s),max(e,w)));
    vec3 mean=(n+s+e+w+c)*.2;
    vec3 sigma=sqrt(abs((n*n+s*s+e*e+w*w+c*c)*.2-mean*mean));
    lo=max(lo-.001,mean-1.83*sigma-.002);
    hi=min(hi+.001,mean+1.83*sigma+.002);
    vec3 historyColour=limitRange(prior.rgb);
    vec3 safe=clamp(historyColour,lo,hi);
    float novelty=abs(luma(historyColour-safe));
    float keep=mix(.76,.52,smoothstep(.35,12.,velocity))*depthTrust;
    if(rival>=0)keep*=.81;
    keep*=1.-.84*smoothstep(.013,.18,novelty);
    // At fractional input resolution compensate for the wider bilinear
    // footprint, still bounded by current-frame colours at silhouettes.
    vec3 sharpen=clamp((.142+.88*reconstruction)*(c-mean),vec3(-.032),vec3(.032));
    vec3 result=clamp(mix(c,safe,keep)+sharpen,lo,hi);
    if(any(isnan(result))||any(isinf(result)))result=c;
    gl_FragColor=vec4(result/max(.0001,1.-luma(result)),z);
  }`

const matrix=()=>({value:new T.Matrix4()})
const field=Type=>({value:Array.from({length:rivalCount},()=>new Type())})
const buffer=()=>new T.WebGLRenderTarget(1,1,{depthBuffer:false,type:T.HalfFloatType})
export class FrameHistory {
  constructor(){
    this.uniforms={history:{value:null},worldPrevious:matrix(),bodyPrevious:matrix(),eyeToBody:matrix(),
      fieldSize:{value:0},fieldBounds:field(T.Vector4),fieldCentre:field(T.Vector4),
      fieldPrevious:field(T.Matrix4),eyeToField:field(T.Matrix4),
      shutterJitter:{value:new T.Vector2()},activeHistory:{value:false},seeCar:{value:false},
      bodyBounds:{value:new T.Vector4()},reconstruction:{value:0}}
    this.before=buffer()
    this.after=buffer()
    this.basis=new T.Matrix4()
    this.body=new T.Matrix4()
    this.previousRivals=Array.from({length:rivalCount},()=>({body:new T.Matrix4(),root:null}))
    this.lens=new T.Matrix4()
    this.position=new T.Vector3()
    this.orientation=new T.Quaternion()
    this.index=0
    this.shiftX=0
    this.shiftY=0
    this.mode=-1
    this.temporal=true
  }
  reset(enabled=this.temporal){
    this.temporal=enabled
    this.mode=-1
    this.uniforms.history.value=null
    this.before.setSize(1,1)
    this.after.setSize(1,1)
  }
  trackRivals(camera,rivals){
    const u=this.uniforms
    let count=0
    for(let i=0;i<rivalCount;i++){
      const old=this.previousRivals[i],root=rivals?.[i]?.root
      if(!root?.visible||root.position.distanceToSquared(camera.position)>130*130){
        old.root=null
        continue
      }
      root.updateWorldMatrix(true,false)
      const box=u.fieldBounds.value[count]
      if(root.userData.shutterBounds)box.copy(root.userData.shutterBounds)
      else box.set(.98,1.63,-2.36,2.43)
      const eye=u.eyeToField.value[count].copy(root.matrixWorld).invert().multiply(camera.matrixWorld)
      const center=u.fieldCentre.value[count].set(0,.5*box.y,.5*(box.z+box.w),1)
      center.applyMatrix4(root.matrixWorld).applyMatrix4(camera.matrixWorldInverse)
      center.w=box.x**2+.25*box.y**2+.25*(box.w-box.z)**2
      const previous=u.fieldPrevious.value[count++]
      if(old.root===root&&u.activeHistory.value){
        previous.multiplyMatrices(this.basis,old.body).multiply(eye)
      }else previous.makeScale(0,0,0).elements[15]=0
      old.root=root
      old.body.copy(root.matrixWorld)
    }
    u.fieldSize.value=count
  }
  start(camera,mode,width,height,car,reset=false,sourceWidth=width,sourceHeight=height,motion=1,rivals=null){
    const u=this.uniforms
    camera.updateMatrixWorld()
    // Motion blur still needs the old transforms in MSAA mode, but never
    // samples the old colour or moves the projection off the pixel centre.
    const continuous=!reset&&car===this.lastCar&&mode===this.mode&&this.width===width&&this.height===height&&
      camera.position.distanceToSquared(this.position)<12&&Math.abs(camera.quaternion.dot(this.orientation))>.993
    this.width=width
    this.height=height
    u.activeHistory.value=continuous
    this.trackRivals(camera,rivals)
    u.seeCar.value=!!car
    if(car?.userData.shutterBounds)u.bodyBounds.value.copy(car.userData.shutterBounds)
    else u.bodyBounds.value.set(.926,1.53,-2.21,2.31)
    // The sample radius and render resolution can both change on a single
    // frame. Remove the actual lens displacement from the motion vectors.
    this.index=this.temporal&&continuous&&motion>0?(this.index+1)%offsets.length:0
    const [x,y]=offsets[this.index]
    const dx=motion*x/sourceWidth,dy=motion*y/sourceHeight
    u.shutterJitter.value.set(continuous?this.shiftX-dx:0,continuous?this.shiftY-dy:0)
    this.shiftX=dx
    this.shiftY=dy
    u.reconstruction.value=1-sourceWidth/width
    this.lens.copy(camera.projectionMatrix)
    camera.projectionMatrix.elements[8]+=2*dx
    camera.projectionMatrix.elements[9]+=2*dy
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
    if(this.temporal){
      this.before.setSize(width,height)
      this.after.setSize(width,height)
      u.history.value=this.before.texture
    }
    if(continuous){
      u.worldPrevious.value.multiplyMatrices(this.basis,camera.matrixWorld)
      if(car){
        car.updateMatrixWorld()
        u.eyeToBody.value.copy(car.matrixWorld).invert().multiply(camera.matrixWorld)
        u.bodyPrevious.value.multiplyMatrices(this.basis,this.body).multiply(u.eyeToBody.value)
      }
    }
  }
  complete(camera,mode,car){
    this.basis.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    if(car)this.body.copy(car.matrixWorld)
    this.position.copy(camera.position)
    this.orientation.copy(camera.quaternion)
    camera.projectionMatrix.copy(this.lens)
    camera.projectionMatrixInverse.copy(this.lens).invert()
    this.lastCar=car
    this.mode=mode
    if(!this.temporal)return
    const tmp=this.before
    this.before=this.after
    this.after=tmp
  }
  dispose(){
    this.before.dispose()
    this.after.dispose()
  }
}
