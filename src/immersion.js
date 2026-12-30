import {coolingPack} from './cars/cooling.js'
import {Vector3} from 'three'
import {aspirate} from './failures.js'
import {clamp} from './stages.js'

// Separate from the millimetres of standing water on the road. Only the
// freely rotating body can immerse. Use the same channel and solid bed
// (including boulders) as the rest of the stage. Ignore the visual whitecaps.
export function riverAt(course,x,z){
  const q=course.stream?.nearest(x,z)
  if(!q||q.d>=q.radius+.89||course.ground(x,z)>=q.y)return null
  return q
}
export function reachWater(v){
  const f=v.field
  if(!v.course?.stream||Math.abs(v.offset)<v.track.width*.5+1.23)return false
  const p=riverAt(v.course,f.x,f.z)
  return p&&p.y>f.y+.084
}

// Location of the 810-99 snorkel, the forward trumpet and the foam
// cleaner respectively in the engine bay, in the wheelbase-centred frame.
export const intakes={
  standard:[.233,.7,-1.768],
  r100:[.38,.653,-1.687],
  gordini:[.349,.66,-1.64],
  sport:[.236,.686,-1.6525],
  pickup:[.241,.793,-1.891],
  eleven:[-.269,.684,1.576],
  // Filter box behind the door, cone on the turbo, the 16V's own snorkel
  // and the mouths of four open trumpets.
  maxi:[-.6,.6,.625],
  varf:[.273,.734,-1.5275],
  lup:[-.38,.643,-1.873],
  coasta:[-.304,.854,1.587]
}
// Sample the progressive immersion of the wheels, sills, floor, engine
// and glazed upper body. Values per cell are an effective displaced volume
// (air leaks out through the shell) and an exposed drag area in m².
const saloon=[],estate=[]
for(const side of [-1,1]){
  for(const z of [-1.22,1.22])saloon.push([side*.65,.282,z,.285,.021,.083])
  for(const z of [-1.655,-.551,.55,1.638]){
    saloon.push([side*.45,.491,z,.325,z<-1?.103:.172,.254])
  }
  saloon.push([side*.366,1.055,-.146,.322,.124,.181],[side*.366,1.055,.726,.339,.124,.18])
}
estate.push(...saloon,[-.365,1.057,1.47,.31,.095,.164],[.365,1.057,1.47,.31,.095,.164])
const sections={
  sport:saloon.map(([x,y,z,r,d,a])=>[x,y>.85?y-.058:y,z*.92,y>.85?r-.035:r,d*.956,a*.932]),
  eleven:saloon.map(([x,y,z,r,d,a])=>[x*.918,y,z*-.93,r,d*.88,a*.9]),
  pickup:saloon.map(([x,y,z,r,d,a])=>{
    const bay=z>.4&&y>.4
    return [x,y+(y>.4?.086:.031),z*1.1-.024,r+.03,bay?d*.26:d*1.1,bay?a*.71:a]
  })
}
const arm=new Vector3(),p=new Vector3(),current=new Vector3(),relative=new Vector3()
const force=new Vector3(),torque=new Vector3(),reaction=new Vector3(),sum=new Vector3()
function sample(f,x,y,z){
  arm.set(x,y,z).sub(f.centre).applyQuaternion(f.rotation)
  p.copy(f.location).add(arm)
}

// The pressure and displaced volume of every section act at that section.
// A corner entering first can yaw or pitch the car. Limit the impulse in
// one tick so shallow, high-speed entries cannot reverse the velocity.
export function immerse(v,spin,dt){
  const f=v.excursion,course=v.course
  if(!course?.stream)return
  const mid=course.stream.nearest(f.location.x,f.location.z)
  if(!mid||mid.d>mid.radius+3.45||f.location.y>mid.y+2.6){
    if(f.wetMask)f.wetMask=0
    f.waterLoad=0
    f.currentSpeed=0
    f.radiatorDepth=0
    if(v.condition.intakeWater)aspirate(v,0,dt)
    return
  }
  sample(f,...(intakes[v.spec.wild]||intakes[v.spec.loads?.key]||intakes.standard))
  const inlet=riverAt(course,p.x,p.z)
  aspirate(v,inlet?inlet.y-p.y:0,dt)
  const core=coolingPack(v.spec)
  sample(f,core.x,core.y,core.z)
  const grille=riverAt(course,p.x,p.z)
  f.radiatorDepth=grille?Math.max(0,grille.y-p.y):0
  const cells=sections[v.spec.loads?.key]||(v.spec.estate?estate:saloon)
  const trapped=Math.exp(-.37*(f.wetSeconds||0))
  const mass=v.spec.mass,old=f.wetMask||0
  let mask=0,wet=0,waterSpeed=0,best=0,hit=null
  sum.set(0,0,0);torque.set(0,0,0)
  for(let i=0;i<cells.length;i++){
    const [x,y,z,r,volume,area]=cells[i]
    sample(f,x,y,z)
    const q=riverAt(course,p.x,p.z)
    if(!q)continue
    const h=clamp(.5+(q.y-p.y)*.5/r,0,1)
    if(!h)continue
    const dip=h*h*(3-2*h),flag=1<<i
    if(h>.115)mask|=flag
    wet+=dip
    const rate=clamp(.65+13*q.steep,.16,3.8)
    current.set(q.flowX,-q.steep,q.flowZ).multiplyScalar(rate)
    relative.crossVectors(spin,arm).add(f.velocity).sub(current)
    const speed=relative.length()
    waterSpeed+=speed*dip
    const dose=dt*area*dip*(1+.22*Math.min(18,speed))
    v.film.immerse((x<0?0:2)+(z<0?0:1),dose)
    if(y>.85&&z<0)v.wiper.rinse(dose)
    const drag=Math.min(mass*.0185,dt*500*area*dip*speed)
    force.copy(relative).multiplyScalar(-drag)
    const seal=y<.4?1:.27+.73*trapped
    force.y+=dt*9810*volume*seal*dip
    sum.add(force)
    torque.add(reaction.crossVectors(arm,force))
    const entry=Math.max(0,-relative.y)*1.23+Math.hypot(relative.x,relative.z)*.58
    const fresh=!(old&flag)&&(mask&flag)
    const weight=entry*(fresh?1:.33*dip*(1-dip)*4)
    if(weight>best&&weight>1.07&&h<.97){
      best=weight
      hit={x:p.x,y:q.y,z:p.z,vx:relative.x,vy:relative.y,vz:relative.z,at:v.elapsed,
        flowX:current.x,flowZ:current.z,side:Math.sign(x),strength:Math.min(1.48,weight*.1)}
    }
  }
  f.wetMask=mask
  f.waterLoad=wet/cells.length
  f.currentSpeed=wet>.0001?waterSpeed/wet:0
  if(wet>.03)f.wetSeconds=(f.wetSeconds||0)+dt
  f.velocity.addScaledVector(sum,1/mass)
  f.momentum.add(torque)
  if(hit){
    const hits=f.splashes||[],last=hits.at(-1)
    // Keep an immutable timeline so a replay can seek into the splash.
    if(!last||v.elapsed-last.at>.094||best>last.strength*17&&v.elapsed-last.at>.023){
      f.splashes=Object.freeze([...hits.filter(h=>v.elapsed-h.at<2.4).slice(-23),Object.freeze(hit)])
    }
  }
}
