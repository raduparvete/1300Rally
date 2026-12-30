import {Vector3 as V,Euler,Quaternion,Object3D} from 'three'
import {sectionOf} from './hubs.js'
import {placeCar} from './photography.js'
import {sphereContact} from './shapeContact.js'
import {contactCourse} from './looseRoad.js'
import {contactsParts} from './parts.js'
import {strikeRail} from './wheelRail.js'
import {looseWheel,advanceWheel,deflectWheel,sleepTicks} from './wheelDebris.js'

const frame=new Object3D(),spindle=new V(1,0,0),normal=new V()
const local=new V(),velocity=new V(),reaction=new V(),inverse=new Quaternion()

// Capture before locateHub clears the tyre and retracts the broken arm.
// A locking brake, a spinning driven wheel and a free roller all depart
// with different spin even if the three cars have the same road speed.
export function shedWheel(v,k,index){
  const t=v.tyres?.[index]
  if(!t||!v.track?.sample)return
  const d=v.spec,s=t.side,end=t.front?-1:1,rate=k.rate
  const phase=v.wheelSpin[index],steer=v.wheelSteer[index]
  const camber=(t.camber||t.bent||0)*s+.046*(t.rim||0)*Math.sin(phase)
  const centre=new V(t.arm,d.wheelRadius+v.wheelDrop[index],end*.5*d.wheelbase+t.setback)
  placeCar(frame,k,v.track)
  const q=new Quaternion().setFromEuler(new Euler(0,(s<0?Math.PI:0)-steer,camber))
    .multiply(inverse.setFromAxisAngle(spindle,-s*phase)).premultiply(frame.quaternion)
  const z=centre.z-(.5-d.frontShare)*d.wheelbase
  const u=k.u-rate*centre.x,side=k.v-rate*z
  const speed=t.rolling?t.speed:u*Math.cos(steer)+side*Math.sin(steer)
  const spin=-s*speed/(d.wheelRadius-.046*(t.flat||0))
  const kick=Math.min(1,.024*k.closing+.034*k.delta)
  const launch=k.point?.velocity?new V().copy(k.point.velocity):
    new V(side,t.velocity-(v.field?.referenceRate||0),-u).applyQuaternion(frame.quaternion)
  launch.add(local.set(s*(.55+1.66*kick),.46+1.92*kick,end*.48*kick).applyQuaternion(frame.quaternion))
  const tip=local.set(0,-rate+s*kick*.69,s*(.42+1.68*kick)).applyQuaternion(frame.quaternion)
  centre.applyQuaternion(frame.quaternion).add(frame.position)
  const wheel=looseWheel(d.wheelRadius,sectionOf(d,t.front)*.5,centre,q,launch,spin,tip)
  // Tyre and pressed-steel rim. Infer kg from the principal moment.
  Object.assign(wheel,{index,at:k.at,s:k.s,mass:(d.wheelInertia??.83)/wheel.axial,clearOfHub:false})
  const shed=v.condition.shed??=[]
  shed.push(wheel)
}

function strikeProps(v,w){
  const obstacles=v.course?.near?.(w.x.x,w.x.z)
  if(!obstacles)return
  const radius=Math.hypot(w.radius,w.half)
  for(const o of obstacles){
    if(v.cleared.has(o.id)||o.deckSlope!=null)continue
    const depth=sphereContact(o,w.x,radius,normal)
    if(depth>0)deflectWheel(w,normal,radius-depth,null,o.material==='wood'||o.material==='bale')
  }
}

// A passing competitor can strike a rolling wheel or wake one lying on
// the track. Only transfer the momentum of the loose wheel, not the
// mass of the retired donor car. A reset car is still non-solid.
const body={x:0,y:.158,z:0,co:1,si:0,h:.71}
function strikeCar(w,v,own,pose=frame){
  const d=v.spec
  if(v.excursion||!d)return
  if(pose===frame)placeCar(frame,v)
  if(pose.position.distanceToSquared(w.x)>11){
    if(own)w.clearOfHub=true
    return
  }
  inverse.copy(pose.quaternion).invert()
  local.copy(w.x).sub(pose.position).applyQuaternion(inverse)
  local.y-=v.heave
  body.a=d.halfWidth
  body.b=d.halfLength
  const radius=Math.hypot(w.radius,w.half)
  const depth=sphereContact(body,local,radius,normal)
  // The wheel starts inside its own arch. Let it come out of the opening
  // without a second kick from the car. A rebound off the verge, a roll
  // back down a hill or the donor overtaking it can then hit the shell.
  if(own&&!w.clearOfHub){
    const side=v.tyres[w.index].side
    const lateral=local.x*side-d.halfWidth
    if(depth&&lateral<w.half&&w.age<.35)return
    w.clearOfHub=true
  }
  if(!depth)return
  const z=local.z-(.5-d.frontShare)*d.wheelbase
  velocity.set(v.v-z*v.rate,v.ride.velocity-(v.field?.referenceRate||0),-v.u+local.x*v.rate)
    .applyQuaternion(pose.quaternion)
  reaction.copy(w.velocity)
  const impulse=deflectWheel(w,normal.applyQuaternion(pose.quaternion),radius-depth,velocity)
  if(!impulse)return
  reaction.sub(w.velocity).applyQuaternion(inverse).multiplyScalar(w.mass)
  v.u-=reaction.z/d.mass
  v.v+=reaction.x/d.mass
  v.rate-=(z*reaction.x-local.x*reaction.z)/d.inertia
  v.ride.velocity+=reaction.y/v.ride.sprung
  if(impulse>4){
    v.impact=Math.max(v.impact,Math.min(.41,impulse*.012))
    v.hitSide=Math.sign(local.x)
  }
}

export function moveShed(v,dt,field,ownerVisible=true,poses,decisionTime){
  for(const w of v.condition.shed){
    if(v.elapsed-w.at+1e-8<w.age+dt)continue
    if(w.rest<sleepTicks){
      const road=contactCourse(v,w,v.course?.ground)
      // The narrowest silhouette is a tyre rolling edge-on into a fence.
      // Bound the swept distance so a fast wheel cannot skip a thin post.
      const count=Math.min(8,Math.max(1,Math.ceil(w.velocity.length()*dt/(1.65*w.half))))
      for(let i=0;i<count;i++){
        advanceWheel(w,road,dt/count)
        strikeProps(v,w)
        if(v.rails?.length)strikeRail(v,w,road,dt/count)
      }
      w.s=road.station
    }else w.age+=dt
    if(field){
      for(const e of field){
        const car=e.vehicle,own=car===v
        if(contactsParts(e,own,decisionTime))strikeCar(w,car,own,poses?.[e.index])
      }
    }else if(ownerVisible)strikeCar(w,v,true)
  }
}
