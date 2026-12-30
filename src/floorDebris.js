import {clamp} from './stages.js'
import {hash} from './variation.js'

// Record the material before the tyre moves on. The lines pressed into a
// gravel road, displaced dirt and the wet bank are all per-wheel values.
export function debrisMaterial(w,kind){
  const c=w.snow
  if(c&&kind!=='branch'&&kind!=='leaves')return winterDebris(c,kind)
  if(kind==='water')return w.loose>.3?'wash':'water'
  if(kind==='branch'||kind==='leaves')return w.wet>.3?'fern':kind
  const soft=w.shoulder>.28||w.soil>.24
  const damp=w.wet>.32||w.water>.21||kind==='mud'
  if(soft)return damp?'clay':'earth'
  if(w.loose<.74)return damp?'silt':'tar'
  if(damp)return w.bed?.rut>.35||kind==='mud'?'clay':'wetRock'
  return w.bed?.rut>.27?'packed':'shale'
}

// On a winter road the tread throws whatever covers most of the patch.
function winterDebris(c,kind){
  if(kind==='water')return 'slush'
  const white=c.packed+c.loose,most=Math.max(white,c.slush,c.ice,c.mud,c.bare)
  if(most===white)return 'snow'
  if(most===c.ice)return 'ice'
  if(most===c.slush)return 'slush'
  if(most===c.mud)return 'clay'
  return c.kind==='gravel'?'wetRock':'silt'
}
const wintry=new Set(['snow','ice','slush'])

// Coordinates are fractions of half track and half wheelbase. The front
// axle is z = -1. No forces are fed back into the chassis or tyres.
export class FloorDebris{
  constructor(){
    this.events=[]
    this.stone=null
    this.ready=0
    this.bump=0
    this.scraping=false
  }
  fork(){
    // Both the completed paths and a lodged stone are immutable.
    return Object.assign(new FloorDebris(),this,{events:this.events.slice()})
  }
  add(at,kind,seed,force,x,z,endX,endZ,duration,catching=false,material=kind){
    if(this.events.length===8)this.events.shift()
    this.events.push(Object.freeze({at,kind,seed,force,x,z,endX,endZ,duration,catching,material}))
    // Break up a regular train of tyre impacts. A compacted wheel track
    // sheds much less material than the ridge immediately alongside it.
    const gap=material==='packed'?.67:material==='tar'?.75:.43
    this.ready=at+duration+.082+gap*hash(seed+10)**2
  }
  launch(v,e){
    const {at,front,side,force}=e
    const wheel=v.tyres[(side>0?2:0)+(front?0:1)]
    const dir=v.u<0?-1:1
    const speed=Math.abs(v.u)
    const seed=Math.floor(e.seed*2147483647)+(v.soundSeed||0)
    // A trailing wheel throws its load out of the car. Its arch hit is
    // already recorded separately. Only the leading wheels feed the floor.
    if(front!==(dir>0)||speed<3.2||wheel.bare||wheel.normal<.1||force<.22)return
    let kind=e.kind
    const material=e.material??debrisMaterial(wheel,kind)
    if(kind==='water'){
      if(force<.34)return
      kind=wheel.loose>.3?'wash':'water'
      if(force>.57)this.stone=null
    }else if(kind==='stone'&&wheel.wet>.4&&!wintry.has(material))kind='wash'
    else if(kind==='leaves'&&hash(seed+2)>.41)return
    // Most ejecta hit a wheel liner and fall clear. Only a fraction come
    // through the gap on the inboard side, especially in the packed ruts.
    // A sliding tread throws much more of the loose bed across the car.
    // Snow breaks up, so nothing of it is left to rattle in a recess.
    const caught=kind==='stone'&&!this.stone&&material!=='earth'&&material!=='clay'&&!wintry.has(material)&&hash(seed+4)<.18
    if(!caught&&(e.kind==='stone'||e.kind==='mud')){
      const soft=material==='packed'||material==='clay'||material==='earth'||material==='snow'
      const sideways=clamp(Math.abs(wheel.vy||0)/6,0,1)
      const pass=(soft?.12:.29)+.42*force+.17*sideways
      if(hash(seed+14)>pass)return
    }
    const x=side*.96
    const z=-dir
    // Tangential speed decays with each skip. A sideways slide carries
    // the spray across the transmission tunnel towards the opposite sill.
    const endX=clamp(side*(.91-1.68*hash(seed+3))-(wheel.vy||0)*.075,-1,1)
    const endZ=caught?dir*(hash(seed+6)*.52-.41):dir
    const travel=Math.hypot((endZ-z)*v.spec.wheelbase*.5,(endX-x)*v.spec.track*.5)
    const slip=Math.min(14,Math.abs(wheel.speed-(wheel.vx??v.u)))
    const velocity=(speed+.43*slip)*(.32+.38*hash(seed+7))
    const duration=clamp(travel/velocity,caught?.12:.114+.127*hash(seed+11),.49+.16*hash(seed+9))
    if(caught){
      this.stone=Object.freeze({x:endX,z:endZ,seed,force,material,after:at+duration+.31,until:at+13,moves:2})
    }
    this.add(at,kind,seed,force,x,z,endX,endZ,duration,caught,material)
  }
  shift(v,jolt){
    const p=this.stone,at=v.elapsed
    if(!p||at<p.after)return
    // Static friction holds grit in a recess until braking, cornering
    // or a sharp bump frees it. It slides against the acceleration.
    const kick=jolt>.41
    const force=Math.hypot(v.ax,v.ay)
    if(!kick&&force<3.35)return
    const x=clamp(p.x-v.ay*.25,-1,1)
    const z=kick?Math.sign(v.u):clamp(p.z+v.ax*.19,-1,1)
    const distance=Math.hypot((x-p.x)*v.spec.track*.5,(z-p.z)*v.spec.wheelbase*.5)
    if(distance<.31)return
    const duration=clamp(Math.sqrt(2*distance/(force+8*jolt)),.18,.61)
    const retained=!kick&&p.moves>1
    this.add(at,'loose',p.seed+p.moves*151,.45+.37*p.force,p.x,p.z,x,z,duration,retained,p.material)
    this.stone=retained?Object.freeze({...p,x,z,moves:p.moves-1,after:at+duration+.7}):null
  }
  step(v,contacts){
    const at=v.elapsed
    const knock=v.bumpCount!==this.bump?v.knocks[(v.bumpCount-1)%8]:null
    this.bump=v.bumpCount
    if(v.excursion||at>this.stone?.until)this.stone=null
    const scrape=Math.max(v.condition?.grinding||0,v.condition?.tail?.scrape||0)
    const onset=!this.scraping&&scrape>.18
    this.scraping=onset||this.scraping&&scrape>.06
    if(at<this.ready||v.excursion||Math.abs(v.u)<1.1)return
    if(onset){
      const side=Math.sign(v.condition?.tail?.x||v.v||1)
      this.add(at,'scrape',Math.round(at*120),scrape,.43*side,.22,side,1,.36)
      return
    }
    // Test only contacts accepted on this simulation tick. The main
    // contact log keeps its own sequence numbers and random choices.
    for(let i=contacts.length-1;i>=0&&contacts[i].at===at;i--){
      const e=contacts[i]
      if(['stone','mud','branch','leaves','water'].includes(e.kind))this.launch(v,e)
      if(this.ready>at)return
    }
    this.shift(v,knock?.level||0)
    if(this.ready>at||!knock||knock.joint||knock.level<.31)return
    // Loose aggregate at a broken edge of tarmac. A bridge joint has
    // no loose material and only shakes out an already trapped stone.
    this.launch(v,{...knock,at,kind:'chips',seed:hash(knock.id*397+Math.round(at*120)),force:knock.level})
  }
}
