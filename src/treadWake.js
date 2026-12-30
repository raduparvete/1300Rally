import * as T from 'three'
import {clamp} from './stages.js'
import {random} from './noise.js'

// The spray rate follows the contact patch, not the general weather.
// A locked tyre still pushes aside standing water but throws less from
// its tread. A spinning front tyre can fling loose material at a standstill.
export function wakeRate(tyre,film=0){
  const v=Math.abs(tyre.vx||0),spin=Math.abs(tyre.speed)
  const speed=.45*v+.55*spin
  const touch=clamp((tyre.normal-.09)*1.45,0,1.08)
  const sliding=clamp(Math.abs(tyre.vy||0)/6+Math.abs(v-spin)/13,0,1)
  const wash=tyre.wash??0
  const pool=clamp(.65*tyre.water+.52*film+.48*wash,0,1)
  const filmFlow=clamp((tyre.wet-.13)*(.94-.28*tyre.loose),0,1)
  const flux=Math.min(1.52,filmFlow*.78+pool*(.69+.38*sliding)+.34*wash)
  // Snow flies white. Only the mud and gravel in it are thrown as grit.
  const bed=tyre.snow
  const dirt=bed?clamp(bed.mud+(bed.kind==='gravel'?.8*bed.bare:0),0,1):tyre.loose
  // The cutting edge of the tread lifts it, and from about 40 km/h the wake
  // also sweeps up what has just fallen on the hard surface.
  const powder=bed?clamp((bed.loose*(1.3+1.1*sliding)+bed.packed*(.14+.9*sliding)+.1*bed.slush)*
    (.6+clamp(bed.depth*9,0,.75))+.26*(bed.loose+bed.packed)*clamp((speed-7)/15,0,1),0,1.6):0
  const grit=dirt*(.12+.55*sliding+.14*tyre.shoulder)
  const rate=touch*clamp((speed-1.6)/14,0,1)*clamp(speed,2,34)
  const drops=rate*(121+107*pool+41*wash)*flux
  const solids=rate*37*grit,clods=rate*31*powder
  return {drops,solids,clods,powder,pool,speed,touch,sliding,flux,wash}
}

// One instanced draw. Each drop has an initial position, time and velocity.
// Linear drag and gravity have a closed form, so a change of frame rate does
// not change the path or the velocity integrated over the shutter interval.
const vertexShader=/*glsl*/`
  uniform float seconds,shutter;
  uniform vec2 pixels;
  uniform vec3 drift,source,powder;
  attribute vec4 origin;
  attribute vec4 impulse;
  attribute vec4 finish;
  varying vec2 plane;
  varying vec4 tint;
  varying float depth;
  vec3 flight(float age,float drag){
    float a=(1.-exp(-drag*age))/drag;
    return origin.xyz+impulse.xyz*a+vec3(0.,-9.81*(age-a)/drag,0.);
  }
  void main(){
    float age=seconds-origin.w;
    float life=impulse.w;
    if(age<0.||age>=life){
      gl_Position=vec4(0.,0.,2.,1.);return;
    }
    bool stone=finish.x<0.,snow=finish.y>1.5;
    float drag=snow?2.35:stone?.64:1.75+2.2*finish.y;
    float width=abs(finish.x);
    vec3 now=flight(age,drag);
    vec4 p=modelViewMatrix*vec4(now,1.);
    depth=-p.z;
    if(depth<.42||depth>43.){
      gl_Position=vec4(0.,0.,2.,1.);return;
    }
    float elapsed=min(age,shutter*(stone?.56:.69+.75*finish.w));
    vec3 early=flight(age-elapsed,drag)+drift*elapsed;
    vec4 a=projectionMatrix*modelViewMatrix*vec4(early,1.);
    vec4 b=projectionMatrix*p;
    vec2 delta=(a.xy/max(.35,a.w)-b.xy/b.w)*.5*pixels;
    float len=length(delta);
    vec2 along=len>.01?delta/len:vec2(1.,0.);
    vec2 across=vec2(-along.y,along.x);
    float projected=width*pixels.y*.5*projectionMatrix[1].y/depth;
    float thick=clamp(projected,.89,5.);
    float reach=min(len,74.)+thick;
    vec2 offset=along*(position.x*reach+min(len,74.))+across*position.y*thick;
    b.xy+=offset*b.w/pixels;
    gl_Position=b;
    plane=position.xy;
    float intensity=finish.z*(1.-smoothstep(.31,1.,age/life));
    intensity*=smoothstep(.63,2.1,depth)*(1.-smoothstep(27.,43.,depth));
    intensity*=clamp(projected*1.04,.21,1.);
    if(snow){
      tint=vec4(powder*(.86+.3*(finish.y-2.)),intensity);
    }else if(stone){
      tint=vec4(mix(vec3(.038,.027,.02),vec3(.17,.115,.073),finish.y),intensity);
    }else{
      vec3 eye=normalize(cameraPosition-now);
      float back=max(0.,dot(-eye,source));
      float sheen=pow(back,12.);
      vec3 light=mix(vec3(.41,.54,.67),vec3(1.23,1.21,1.16),finish.y);
      light+=vec3(1.1,.81,.41)*sheen;
      tint=vec4(light,intensity*(.77+.47*sheen));
    }
  }
`
const fragmentShader=/*glsl*/`
  uniform sampler2D resolved;
  uniform vec2 pixels;
  uniform bool manualDepth;
  varying vec2 plane;
  varying vec4 tint;
  varying float depth;
  void main(){
    if(manualDepth&&texture2D(resolved,gl_FragCoord.xy/pixels).a+.02<depth)discard;
    float taper=1.-dot(plane,plane)*.68-.28*plane.y*plane.y;
    gl_FragColor=vec4(tint.rgb,tint.a*clamp(taper,0.,1.));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

const batch=12288
const V=T.Vector3
export class TreadWake{
  constructor(scene,spec){
    this.scene=scene
    this.spec=spec
    this.layer=new T.Scene()
    this.previous=new V()
    this.eye=new V()
    this.point=new V()
    this.vector=new V()
    const mesh=new T.InstancedBufferGeometry()
    mesh.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,-1,1,0,1,1,0],3))
    mesh.setIndex([0,1,2,2,1,3])
    const buffer=name=>{
      const a=new T.InstancedBufferAttribute(new Float32Array(batch*4),4).setUsage(T.DynamicDrawUsage)
      mesh.setAttribute(name,a)
      return a
    }
    this.origin=buffer('origin')
    this.impulse=buffer('impulse')
    this.finish=buffer('finish')
    this.uniforms={pixels:{value:new T.Vector2()},seconds:{value:0},shutter:{value:.0128},
      drift:{value:new V()},resolved:{value:null},manualDepth:{value:false},source:{value:new V(0,1,0)},
      powder:{value:new T.Color(0xc3cfe2)}}
    const m=new T.ShaderMaterial({vertexShader,fragmentShader,uniforms:this.uniforms,
      transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true})
    this.mesh=new T.Mesh(mesh,m)
    this.mesh.frustumCulled=false
    this.mesh.renderOrder=10
    this.quota=new Float64Array(4)
    this.clear()
  }
  clear(){
    this.clock=this.written=this.broken=0
    this.random=random(504711)
    this.mesh.geometry.instanceCount=0
    this.quota.fill(0)
    this.fresh=true
    this.dormant=1
    this.mesh.visible=false
  }
  emit(car,v,index,flow,frac,dt){
    const t=v.tyres[index],r=this.random
    const kind=r()*(flow.drops+flow.solids+flow.clods),clod=kind<flow.clods
    const stone=clod||kind<flow.clods+flow.solids
    const q=this.written++%batch
    const sign=Math.sign(t.speed||t.vx||1)
    const s=t.sin||0,c=t.cos??1
    const side=t.side
    const outside=r()<.68?side:-side
    const width=outside*(.031+.064*r())
    const trail=sign*(.081+.136*r())
    const z=(t.front?-.5:.5)*(v.spec??this.spec).wheelbase+(t.setback||0)
    const jump=flow.pool>.19&&r()<flow.pool*.52
    const climb=(.038+.024*r())+(jump?.02:.38*Math.abs(trail))
    const pt=this.point.set(t.arm+width*c-trail*s,v.wheelDrop[index]+climb,z+width*s+trail*c)
    pt.applyQuaternion(car.quaternion).addScaledVector(car.position,frac).addScaledVector(this.previous,1-frac)
    const vel=flow.speed
    const fan=outside*(.12+r()**1.9*(jump?.35:.153)*vel+flow.pool*r()*2.2+flow.wash*2.7*r())
    const chase=(stone?.53:.68)*vel*(.54+.98*r())*sign
    const rise=(.37+Math.min(vel,31)*(.012+.134*r()**1.67))*(jump?1.67:1)*(stone?.74:1)
    const force=this.vector.set(v.v*.56+fan*c-s*chase,rise,-v.u+fan*s+c*chase)
    force.applyQuaternion(car.quaternion)
    const life=clamp(.19*rise+.037,.081,.485)*(.77+.27*r())
    const scale=clod?-(.005+.022*r()**2):stone?-(.006+.012*r()):.0016+.0047*r()**2
    const strength=stone?.51+.33*r():(.21+.4*r())*(.76+.34*flow.pool+.09*flow.wash)
    this.origin.setXYZW(q,pt.x,pt.y,pt.z,this.clock-dt*(1-frac))
    this.impulse.setXYZW(q,force.x,force.y,force.z,life)
    this.finish.setXYZW(q,scale,r()+(clod?2:0),strength,r())
  }
  // Lumps of old, hard snow break out of a bank that the nose runs into.
  burst(car,v,dt,fraction){
    const r=this.random,side=v.ploughSide||1,speed=Math.hypot(v.u,v.v)
    this.broken+=dt*fraction*1700*v.plough*clamp(speed/9,0,1)
    for(;this.broken>=1;this.broken--){
      const q=this.written++%batch,frac=r()
      this.point.set(side*(.92-1.7*r()**1.7),.16+.44*r(),-(1.86+.3*r())).applyQuaternion(car.quaternion)
        .addScaledVector(car.position,frac).addScaledVector(this.previous,1-frac)
      this.vector.set(v.v*.6+side*(.2+3.4*r()**1.5),(.9+4.6*r()**1.4)*clamp(speed/12,.35,1.3),-v.u*(.42+.72*r()))
        .applyQuaternion(car.quaternion)
      this.origin.setXYZW(q,this.point.x,this.point.y,this.point.z,this.clock-dt*(1-frac))
      this.impulse.setXYZW(q,this.vector.x,this.vector.y,this.vector.z,.5+.55*r())
      this.finish.setXYZW(q,-(.008+.05*r()**3.4),2+r(),.62+.38*r(),r())
    }
  }
  update(car,v,dt,camera,width,height,source,post,quality){
    const u=this.uniforms
    if(this.mesh.parent!==(post?this.layer:this.scene)){
      (post?this.layer:this.scene).add(this.mesh)
      this.mesh.material.depthTest=!post
      u.manualDepth.value=post
      if(!post)u.resolved.value=null
    }
    if(this.fresh||this.previous.distanceToSquared(car.position)>64){
      this.clear()
      this.previous.copy(car.position)
      this.eye.copy(camera.position)
      this.fresh=false
    }
    this.clock+=dt
    const start=this.written
    const fraction=quality==='low'?.19:quality==='medium'?.53:1
    if(dt>0&&!v.excursion){
      u.drift.value.subVectors(camera.position,this.eye).multiplyScalar(1/dt).clampLength(0,55)
      for(let j=0;j<4;j++){
        const flow=wakeRate(v.tyres[j],v.film?.water[j])
        const n=(flow.drops+flow.solids+flow.clods)*dt*fraction
        if(!n)continue
        const carry=this.quota[j],total=carry+n
        const count=Math.floor(total)
        this.quota[j]=total-count
        for(let i=1;i<=count;i++)this.emit(car,v,j,flow,(i-carry)/n,dt)
      }
      if(v.plough>.06)this.burst(car,v,dt,fraction)
    }
    if(this.written>start){
      const offset=start%batch,n=this.written-start
      this.dormant=0
      for(const field of [this.origin,this.impulse,this.finish]){
        field.clearUpdateRanges()
        field.addUpdateRange(offset*4,4*Math.min(n,batch-offset))
        if(offset+n>batch)field.addUpdateRange(0,4*Math.min(batch,offset+n-batch))
        field.needsUpdate=true
      }
    }else this.dormant+=dt
    this.mesh.visible=this.dormant<.51
    this.mesh.geometry.instanceCount=Math.min(this.written,batch)
    this.eye.copy(camera.position)
    this.previous.copy(car.position)
    u.seconds.value=this.clock
    u.pixels.value.set(width,height)
    u.source.value.copy(source).normalize()
  }
  dispose(){
    this.mesh.removeFromParent()
    this.mesh.geometry.dispose()
    this.mesh.material.dispose()
  }
}
