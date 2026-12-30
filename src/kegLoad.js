import {Euler,Object3D,Quaternion,Vector3 as V} from 'three'
import {parts} from './parts.js'
import {placeCar} from './photography.js'
import {rackCentre,carrierPose} from './carrier.js'
import {half,radius,kegSlots} from './cars/dacia1300/kegLayout.js'
import {looseBox,copyBox} from './debris.js'
import {moveLooseParts} from './droppedPanel.js'
import {clamp} from './stages.js'
import {bodyCentre} from './mass.js'

export function kegLoad(){
  return {hit:0,bump:0,road:0,torn:0,released:0,loose:[],impact:0,
    slide:kegSlots.map(()=>0),speed:kegSlots.map(()=>0)}
}

export function copyLoad(k){
  return {...k,slide:k.slide.slice(),speed:k.speed.slice(),loose:k.loose.map(copyBox)}
}

// Both chimes can touch the road. Use a cylinder's moment of inertia
// and rim contacts instead of rolling on the corners of a box.
const contacts=[]
for(let i=0;i<16;i++){
  const a=i*Math.PI/8
  for(const s of [-1,1])contacts.push(new V(radius*Math.sin(a),s*half,radius*Math.cos(a)))
}
const frame=new Object3D(),pivot=new Object3D(),secured=new Object3D()
const origin=new V(...rackCentre),attitude=new Quaternion(),angles=new Euler(),spin=new V(),offset=new V()

function release(v,i,force,nx=0,nz=0){
  const k=v.kegs,{roof,side,rear,x,y,z,q}=kegSlots[i]
  const pos=new V(x,y,z+k.slide[i]),rotation=q.clone()
  if(roof){
    carrierPose(v.carrier,pivot,secured)
    pos.sub(origin).applyQuaternion(secured.quaternion).add(secured.position)
      .multiply(pivot.scale).applyQuaternion(pivot.quaternion).add(pivot.position)
    rotation.premultiply(secured.quaternion).premultiply(pivot.quaternion)
  }
  // Inherit the velocity at the actual mounting point on the sprung
  // body, including roll on the bank, yaw, and movement of the rear axle.
  placeCar(frame,v)
  const f=v.excursion,base=frame.quaternion,velocity=new V()
  if(f){
    attitude.copy(base)
    spin.copy(f.momentum).applyQuaternion(base.clone().conjugate()).multiply(f.inverseI).applyQuaternion(base)
    velocity.copy(f.velocity).add(spin.cross(offset.copy(pos).sub(f.centre).applyQuaternion(base)))
    pos.applyQuaternion(base).add(frame.position)
  }else{
    attitude.setFromEuler(angles.set(v.pitch+v.kickPitch,0,-v.roll-v.kickRoll))
    offset.copy(pos).sub(new V(0,bodyCentre(v.spec),v.spec.cgZ))
    spin.set(v.pitchRate,-v.rate,-v.rollRate)
    velocity.set(v.v,v.ride.velocity-(v.field?.referenceRate||0),-v.u).add(spin.cross(offset)).applyQuaternion(base)
    pos.y-=.442
    pos.applyQuaternion(attitude)
    pos.y+=.442+v.heave
    pos.applyQuaternion(base).add(frame.position)
    attitude.premultiply(base)
  }
  rotation.premultiply(attitude)
  const jolt=clamp(force*.1,.38,1.65)
  // A snapped strap lets the drum vault the low basket rail. A free
  // upright tips over the sill with the speed acquired on the bay mat.
  const kick=roof?
    new V(side*(1.71+.93*jolt)-nx*2.35*jolt,1.66+1.16*jolt,(rear?1.37:-1.37)-nz*3.1*jolt):
    new V(side*(rear?.68:.34),.46*jolt,k.speed[i])
  spin.set(roof?kick.z*1.6:4,side*1.71,-side*(roof?5.4:2.38))
  velocity.add(kick.applyQuaternion(attitude))
  const b=looseBox(radius,half,radius,pos,rotation,velocity,new V())
  const cross=12/(3*radius**2+4*half**2)
  b.inverseI.set(cross,2/radius**2,cross)
  b.momentum.copy(spin).applyQuaternion(attitude).applyQuaternion(rotation.clone().conjugate())
    .divide(b.inverseI).applyQuaternion(rotation)
  // The solver keys stacked supports by the identity of the contact list.
  k.loose.push(Object.assign(b,{slot:i,cargo:true,roof,side,contacts:contacts.slice(),mass:roof?9:35,
    radius:Math.hypot(radius,half),s:v.s,at:v.elapsed,knocks:[],scrapes:[]}))
  k.released|=1<<i
  k.speed[i]=0
}

function jolt(v,force,side,front,nx=0,nz=0,crash=false){
  if(force<2.4)return
  const k=v.kegs
  for(const [i,p] of kegSlots.entries()){
    if(k.released&(1<<i))continue
    const farSide=side*p.side<0
    const shock=force*(farSide?(p.roof?.66:.8):1)
    if(p.roof){
      // Lateral hits load the straps against the rail. A vertical
      // wheel strike must also lift the keg out of its cradle.
      const limit=(crash?4.1:5.7)+(p.rear===front?1.12:0)+(p.side>0?.24:0)
      if(shock>limit)release(v,i,shock,nx,nz)
    }else if(v.condition.missing&parts.boot){
      // A sprung latch, a garage inspection or broken glass alone
      // cannot pass a drum. The inner row has farther to slide.
      if(shock>(p.rear?2.4:6.1))k.speed[i]=Math.max(k.speed[i],Math.min(5.8,1.65+.26*shock)*(p.rear?1:.86))
    }
  }
}

export function recoverLoad(v){
  const k=v.kegs
  // Complete an in-progress spill at the old location, never at the
  // recovery point. Newly sampled wheel events start numbering at one.
  for(const [i,speed] of k.speed.entries())if(speed)release(v,i,speed)
  k.bump=k.road=k.impact=0
  k.hit=v.condition.serial
}

export function moveKegs(v,dt){
  const k=v.kegs
  // Advance previously released pieces only. Resting kegs can be nudged
  // by another keg or by driving back to the crash site.
  if(k.loose.length)moveLooseParts(v,dt,k.loose)
  if(k.loose.length===kegSlots.length)return
  // A glancing impact can hit the front corner, then the rear quarter
  // a fraction of a second later. The load is still moving on its straps.
  k.impact*=Math.exp(-dt/.34)
  for(const e of v.condition.events)if(e.id>k.hit){
    k.hit=e.id
    if(e.delta<.9)continue
    // Include the speed at the contact patch, capped by the impulse
    // the car actually absorbed. A brush with a sign barely slows it.
    const blow=e.delta+.38*clamp(e.closing-e.delta,0,2.1*e.delta)
    const force=blow+k.impact
    k.impact=Math.min(3.2,force*.68)
    jolt(v,force,Math.sign(e.x),e.z<0,e.nx,e.nz,true)
  }
  // Read each tyre's real pothole contact once, not the decaying
  // camera bump. Bridge joints and ordinary rough running stay below
  // the strength of the webbing.
  for(let n=Math.max(k.bump,v.bumpCount-v.knocks.length);n<v.bumpCount;n++){
    const e=v.knocks[n%v.knocks.length]
    if(e&&!e.joint)jolt(v,e.level*clamp((Math.abs(v.u)-6)*.62,2,12),e.side,e.front)
  }
  k.bump=v.bumpCount
  // The log keeps only the last 16 contacts. Its sequence number lives
  // on the log, not on the individual entries.
  const {events,count}=v.roadContacts
  for(let n=Math.max(0,events.length-(count-k.road));n<events.length;n++){
    const e=events[n]
    if(e.kind==='landing')jolt(v,Math.min(11*e.force,5*e.force+2.55),e.side,e.front)
  }
  k.road=count
  for(const [i,p] of kegSlots.entries()){
    if(k.released&(1<<i))continue
    if(p.roof){
      if(v.carrier.body||k.torn&(1<<i))release(v,i,9)
    }else if(k.speed[i]){
      k.slide[i]+=k.speed[i]*dt
      if(p.z+k.slide[i]>=2.16)release(v,i,k.speed[i]*2)
    }
  }
}
