import * as T from 'three'
import {random} from '../../noise.js'
import {dropletLight} from './exposure.js'
import {bladeAngle,classic,sweepAngle,wipedInterval} from './linkage.js'

const capacity=3100
const covers=(angle,arc)=>angle>=arc.low&&angle<=arc.high

// Drops live in metres on the windscreen. The render camera, the focal length
// and switching to the chase view have no bearing on the blade contact patch.
export class DropField {
  constructor(link=classic){
    this.link=link
    this.rest=sweepAngle(0,link);this.limit=sweepAngle(.5,link)
    this.slots=new Int32Array(200*110)
    this.drops=Array.from({length:capacity},()=>({radius:0}))
    this.arc={low:0,high:0}
    this.initialize(0)
  }
  initialize(rain,cover=0){
    this.rand=random(17661)
    this.rain=rain
    this.emission=0
    this.pump=0
    this.tail=0
    this.turns=0
    this.clock=0
    for(const drop of this.drops)drop.radius=0
    for(let i=0;i<Math.floor(2750*rain**.7*(1-.95*cover));i++)this.spawn(true)
  }
  angles(drop){
    const l=this.link
    drop.left=bladeAngle(drop.x,drop.y,l.pivots[0],l)
    drop.right=bladeAngle(drop.x,drop.y,l.pivots[1],l)
  }
  spawn(initial){
    const {rand,rest,limit,link}=this
    const drop=this.drops[this.tail]
    this.tail=(this.tail+1)%capacity
    drop.x=.34+(rand()-.5)*link.scatter
    drop.y=.035+rand()*(link.height-.065)
    this.angles(drop)
    drop.seed=rand()
    drop.radius=.00085+.00505*rand()**3.8
    drop.velocity=0
    drop.drift=0
    drop.age=initial?rand()*2.2:0
    drop.life=3+rand()*12
    if(initial&&(drop.left>=rest&&drop.left<=limit||drop.right>=rest&&drop.right<=limit)&&rand()<.66)
      drop.radius=0
  }
  jet(time,speed){
    const r=this.rand,drop=this.drops[this.tail]
    this.tail=(this.tail+1)%capacity
    const side=r()<.5?-1:1,depth=Math.min(1,time*9)
    const y=depth*(.34+.20*r()+Math.min(.08,Math.abs(speed)*.0014))
    drop.x=.34+side*(.318-.083*depth)+y*(r()-.5)*.51+.009*Math.sin(time*98.)
    drop.y=.07+y*(.57+.43*Math.sqrt(r()))
    drop.seed=r()
    drop.radius=.0018+.0056*r()**1.8
    drop.velocity=.27*r()
    drop.drift=(r()-.5)*.17
    drop.age=0;drop.life=1.6+r()*3.4
    this.angles(drop)
  }
  tick(dt,b,speed,lateral,cover,rinse=30){
    const {height,halfSpan,taper}=this.link
    const arc=wipedInterval(this.turns,b,this.arc,this.link)
    const wiping=this.turns!==b
    this.turns=b
    const airflow=Math.min(1.7,speed*speed/6600)
    this.slots.fill(-1)
    for(let i=0;i<capacity;i++){
      const drop=this.drops[i]
      if(!drop.radius)continue
      drop.age+=dt
      if(drop.age>drop.life||wiping&&(covers(drop.left,arc)||covers(drop.right,arc))){
        drop.radius=0
        continue
      }
      // A bead pins to the glass until it grows large enough for gravity
      // or the slipstream to pull it free. Its back edge stretches as it moves.
      const moving=Math.max(0,drop.radius*1000-3.1-drop.seed*1.52)
      if(moving>0){
        const gravity=-1+1.23*airflow
        const stick=.59+.41*Math.sin(13*drop.age+drop.seed*18)
        const target=moving*stick*.044
        drop.velocity+=(gravity*target-drop.velocity)*Math.min(1,11*dt)
        drop.drift+=((airflow*(drop.x-.34)*.63-.1*lateral+.12*Math.sin(drop.age*16))*target-drop.drift)*Math.min(1,7*dt)
        drop.x+=drop.drift*dt;drop.y+=drop.velocity*dt
        drop.radius*=1-Math.abs(drop.velocity)*dt*1.81
        this.angles(drop)
      }
      if(drop.y<.023||drop.y>height-.02||Math.abs(drop.x-.34)>halfSpan-taper*(drop.y/height)-.028){
        drop.radius=0
        continue
      }
      const cell=Math.floor((drop.x+.45)*125)+200*Math.floor(drop.y*125)
      const other=this.slots[cell]
      if(other>=0){
        const near=this.drops[other]
        if((near.x-drop.x)**2+(near.y-drop.y)**2 < .83*(near.radius+drop.radius)**2){
          near.radius=Math.min(.008,Math.cbrt(near.radius**3+drop.radius**3))
          drop.radius=0
          continue
        }
      }
      this.slots[cell]=i
    }
    this.emission+=dt*this.rain*(1-cover)*(515+Math.min(130,speed)*8.5)
    while(this.emission>=1){this.spawn(false);this.emission--}
    if(rinse>=0&&rinse<.6){
      this.pump+=dt*2320
      while(this.pump>=1){this.jet(rinse,speed);this.pump--}
    }
  }
  advance(rain,clock,sweep,speed,lateral,cover=0,washAt=-30){
    if((!this.clock&&rain!==this.rain)||clock<this.clock||sweep<this.turns||clock-this.clock>1.8){
      this.initialize(rain,cover)
      this.clock=Math.max(0,clock-.48)
      this.turns=Math.max(0,sweep-.48)
    }
    this.rain=rain
    const dt=clock-this.clock
    if(dt===0&&this.turns===sweep)return
    const steps=Math.max(1,Math.ceil(dt*28))
    const turn=this.turns,interval=(sweep-turn)/steps
    for(let i=0;i<steps;i++)this.tick(dt/steps,turn+(i+1)*interval,speed,lateral,cover,this.clock+(i+1)*dt/steps-washAt)
    this.clock=clock
  }
}

const vertexShader=link=>`
  attribute vec4 bead;
  attribute vec4 flow;
  varying vec3 vTrimPoint;
  varying vec2 local;
  varying vec3 sheen;
  void main(){
    local=position.xy;
    vec2 p=local;
    // In the direction of travel the leading meniscus is rounder.
    p.x*=1.+p.y*flow.z*.09;
    p.y*=1.08+abs(flow.x)*6.;
    p.x+=p.y*flow.y*4.;
    vec2 at=bead.xy+p*bead.z*1.46;
    ${link.bead}
    gl_Position=projectionMatrix*modelViewMatrix*vec4(surface,1.);
    vTrimPoint=(modelMatrix*vec4(surface,1.)).xyz;
    sheen=vec3(bead.w,flow.z,flow.w);
  }
`
const fragmentShader=`
  varying vec2 local;
  varying vec3 sheen;
  uniform sampler2D road;
  uniform vec2 texel;
  uniform bool refractRoad;
  void main(){
    vec2 p=local*1.39;
    float r=dot(p,p);
    float edge=clamp(fwidth(r)*.37,.11,.73);
    float alpha=1.-smoothstep(.72-edge,1.+edge,r);
    if(alpha<.005)discard;
    vec2 screen=gl_FragCoord.xy*texel;
    vec2 ray=p*vec2(.061,.108)*(.67+.34*sheen.y);
    float shine=pow(max(0.,1.-length(p-vec2(-.21,-.51))),5.)*2.;
    float rim=(.5-.48*p.y)*smoothstep(.28,.92,r);
    vec3 c=vec3(.081,.095,.104);
    if(refractRoad){
      vec3 beyond=texture2D(road,clamp(screen-ray,vec2(.001),vec2(.999))).rgb;
      vec3 inside=texture2D(road,clamp(screen-ray*.51,vec2(.001),vec2(.999))).rgb;
      c=mix(inside,beyond,.63);
    }
    c*=.81-.39*max(p.y,0.)-.32*smoothstep(.43,1.,r);
    c+=vec3(.8,.87,.92)*(.09*rim+shine*.62);
    float intensity=refractRoad?.67:.51;
    float toward=scatterAngle(vTrimPoint);
    if(cabSource.w>.01&&toward>.53){
      float light=cabSource.w*roadShade(vTrimPoint);
      float lens=pow(toward,9.)+.46*pow(toward,39.);
      vec2 caustic=p+vec2(.37-.62*sheen.y,.252+.31*sheen.y);
      float fire=exp(-dot(caustic,caustic)*7.4);
      float focus=light*lens*(fire*(1.+3.*sheen.y)+rim*.51+.087);
      c+=vec3(1.7,.98,.44)*focus;
      intensity+=min(.31,focus*.91);
    }
    gl_FragColor=vec4(c,alpha*intensity*sheen.x*sheen.z);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

export function rainOnGlass(cabin,link=classic){
  const field=new DropField(link)
  const geo=new T.InstancedBufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3))
  geo.setIndex([0,1,2,2,3,0])
  const attribute=()=>new T.InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage)
  const bead=attribute(),flow=attribute()
  geo.setAttribute('bead',bead)
  geo.setAttribute('flow',flow)
  const uniforms={road:{value:null},texel:{value:new T.Vector2()},refractRoad:{value:false}}
  const mat=new T.ShaderMaterial({vertexShader:vertexShader(link),fragmentShader,uniforms,transparent:true,depthWrite:false,side:T.DoubleSide})
  dropletLight(mat)
  mat.forceSinglePass=true
  const mesh=new T.Mesh(geo,mat)
  mesh.frustumCulled=false
  mesh.renderOrder=3
  mesh.name='Rain on windscreen'
  cabin.add(mesh)
  return function update(rain,clock,sweep,speed,lateral,background,cover,washAt=-30){
    if(rain>.001)field.lastShower=clock
    mesh.visible=(clock<=(field.lastShower??-60)+12&&clock>=(field.lastShower??-60))||
      clock>=washAt&&clock<=washAt+5.6
    if(!mesh.visible)return
    uniforms.refractRoad.value=!!background
    uniforms.road.value=background?.texture??null
    if(background)uniforms.texel.value.set(1/background.width,1/background.height)
    field.advance(rain,clock,sweep,speed,lateral,cover,washAt)
    let n=0
    for(const d of field.drops){
      if(!d.radius)continue
      const size=d.radius*(1+.87*Math.exp(-32*d.age))
      const weight=Math.min(1,d.radius*480)*Math.min(1,(d.life-d.age)*2)
      bead.setXYZW(n,d.x,d.y,size,weight)
      flow.setXYZW(n,d.velocity,d.drift,d.seed,Math.min(1,.31+d.age*31))
      n++
    }
    geo.instanceCount=n
    bead.needsUpdate=flow.needsUpdate=true
  }
}
