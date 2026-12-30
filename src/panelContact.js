import {Euler,Object3D,Quaternion,Vector3 as V} from 'three'
import {clamp} from './stages.js'
import {placeCar} from './photography.js'
import {parts} from './parts.js'
import {strikeRail} from './wheelRail.js'
import {deflectPanel} from './debris.js'

// Swept separating axes for a flying sheet or tube. A bonnet can clear
// the top of a barrier, catch it on an edge or turn sideways and miss it.
// A ray through its centre misses the latter two cases. Work in metres
// with normalised world-space axes and the rotation at the end of a tick.
const frame=()=>[new V(),new V(),new V()]
const panel=frame(),solid=frame(),cross=new V(),gap=new V(),motion=new V()
const face=new V(),arm=new V(),projection=new V(),normal=new V()
const span=[0,0,0],extent=[0,0,0]
const relative=new V(),velocity=new V(),point=new V(),reaction=new V(),omega=new V()
const single=new Object3D(),inverse=new Quaternion(),spring=new Quaternion(),angle=new Euler()
const origin=new V(),cg=new V()
let entry,exit,depth,radius,points,opposite

function apart(axis){
  const u=axis.dot(panel[0]),v=axis.dot(panel[1]),w=axis.dot(panel[2])
  let r=span[0]*Math.abs(u)+span[1]*Math.abs(v)+span[2]*Math.abs(w)
  let p=axis.dot(gap)
  if(points){
    let min=Infinity,max=-Infinity
    for(const a of points){
      const d=a.x*u+a.y*v+a.z*w
      if(d<min)min=d
      if(d>max)max=d
    }
    p+=(min+max)*.5
    r=(max-min)*.5+.003
  }
  let limit
  if(opposite){
    const x=axis.dot(solid[0]),y=axis.dot(solid[1]),z=axis.dot(solid[2])
    let min=Infinity,max=-Infinity
    for(const a of opposite){
      const d=a.x*x+a.y*y+a.z*z
      if(d<min)min=d
      if(d>max)max=d
    }
    p-=(min+max)*.5
    limit=r+(max-min)*.5+.003
  }else{
    limit=r+extent[1]*Math.abs(axis.dot(solid[1]))+
      (radius?radius*Math.sqrt(Math.max(0,1-axis.y*axis.y)):
        extent[0]*Math.abs(axis.dot(solid[0]))+extent[2]*Math.abs(axis.dot(solid[2])))
  }
  const travel=axis.dot(motion),from=p-travel
  if(Math.min(p,from)>limit||Math.max(p,from)<-limit)return true
  if(Math.abs(travel)>1e-10){
    const t=-from/travel,width=limit/Math.abs(travel)
    exit=Math.min(exit,t+width)
    if(t-width>entry){
      entry=t-width
      // The first face crossed can be behind us at the end of this
      // tick. Resolve on the incoming side even with thin brake pipes.
      const sign=travel<0?1:-1
      face.copy(axis).multiplyScalar(sign)
      depth=limit-p*sign
    }
    if(entry>exit)return true
  }
  if(entry<=0&&limit-Math.abs(p)<depth){
    face.copy(axis).multiplyScalar(p<0?-1:1)
    depth=limit-Math.abs(p)
  }
  return false
}

function intersects(slope){
  entry=0;exit=1;depth=Infinity
  if(apart(solid[0])||apart(solid[2]))return
  const up=slope?normal.copy(solid[2]).multiplyScalar(slope).setY(1).normalize():solid[1]
  if(apart(up))return
  for(const a of panel){
    if(apart(a))return
    for(const axis of solid){
      cross.crossVectors(a,axis)
      if(cross.lengthSq()>1e-9&&apart(cross.normalize()))return
    }
  }
  // An upright round post can just miss the corner of the moving box.
  if(radius){
    projection.copy(gap).negate()
    for(let i=0;i<3;i++)projection.addScaledVector(panel[i],clamp(gap.dot(panel[i]),-span[i],span[i]))
    projection.y=0
    if(projection.lengthSq()>1e-8&&apart(projection.normalize()))return
  }
  return depth>1e-7
}

function touch(body,dt,material,slope=0,car=null){
  points=car&&body.contacts
  opposite=null
  motion.copy(body.velocity)
  if(car)motion.sub(velocity)
  motion.multiplyScalar(dt)
  if(!intersects(slope))return
  // A crushed bumper can start well inside the nominal bumper line. A
  // one-tick correction of that overlap can teleport it through a road
  // or wall. Resolve the incoming travel and ease out residual overlap.
  const correction=car?Math.min(depth,.025+Math.max(0,-motion.dot(face))):depth
  body.x.addScaledVector(face,correction+.0004)
  // Contact on a parallel edge uses only the overlapping part. A thin
  // post hitting one end of a bumper should turn it about its centre.
  projection.copy(gap).negate()
  for(let i=0;i<3;i++){
    const axis=solid[i],d=gap.dot(axis)/axis.lengthSq()
    projection.addScaledVector(axis,clamp(d,-extent[i],extent[i]))
  }
  arm.set(0,0,0)
  for(let i=0;i<3;i++){
    const axis=panel[i],half=span[i],cos=axis.dot(face)
    const tangent=clamp(axis.dot(projection),-half,half)
    const t=Math.min(1,Math.abs(cos)*17)
    arm.addScaledVector(axis,tangent*(1-t)-Math.sign(cos)*half*t)
  }
  if(points){
    let score=Infinity
    const u=face.dot(panel[0]),v=face.dot(panel[1]),w=face.dot(panel[2])
    const a=arm.dot(panel[0]),b=arm.dot(panel[1]),c=arm.dot(panel[2])
    for(const p of points){
      const cost=p.x*u+p.y*v+p.z*w+.048*((p.x-a)**2+(p.y-b)**2+(p.z-c)**2)
      if(cost<score){score=cost;arm.copy(p)}
    }
    arm.applyQuaternion(body.q)
  }
  if(car)hitCar(body,car)
  else deflectPanel(body,face,arm,material)
  return true
}

function strikeBeam(body,a,b,rise,height,width,dt){
  gap.addVectors(a,b).multiplyScalar(-.5).add(body.x)
  const length=solid[2].subVectors(b,a).length()
  if(length<.001)return
  solid[2].divideScalar(length)
  solid[0].crossVectors(rise,solid[2]).normalize()
  solid[1].crossVectors(solid[2],solid[0])
  extent[0]=width*.5;extent[1]=height*.5;extent[2]=length*.5
  radius=0
  touch(body,dt,'steel')
}

// When reconstructing a late replay, the fence may have been destroyed
// by another driver several seconds *after* this bumper bounced off it.
function missing(v,id,at){
  if(!v.cleared?.has(id))return false
  const hit=v.wreckage?.find(k=>k.id===id)
  return !hit||hit.at<=at+1e-8
}

function basis(body){
  const {q,corners}=body,half=corners[7]
  span[0]=half.x;span[1]=half.y;span[2]=half.z
  panel[0].set(1,0,0).applyQuaternion(q)
  panel[1].set(0,1,0).applyQuaternion(q)
  panel[2].set(0,0,1).applyQuaternion(q)
}

// Two loose pieces can meet edge first, while rotating in opposite
// directions. Test the bent material of both pieces, including their
// relative travel; a bonnet can cross a thin tube in a single tick.
export function panelOverlap(a,b,dt,n){
  basis(a)
  radius=0
  points=a.contacts
  opposite=b.contacts
  solid[0].set(1,0,0).applyQuaternion(b.q)
  solid[1].set(0,1,0).applyQuaternion(b.q)
  solid[2].set(0,0,1).applyQuaternion(b.q)
  gap.subVectors(a.x,b.x)
  motion.subVectors(a.velocity,b.velocity).multiplyScalar(dt)
  const hit=intersects(0)
  opposite=points=null
  if(!hit)return 0
  n.copy(face)
  return depth
}

export function strikePanel(body,v,course,at,dt){
  const {x}=body,rows=v.course?.near?.(x.x,x.z)
  if(!rows&&!v.rails?.length)return
  basis(body)
  const range=body.corners[7].length()+body.velocity.length()*dt
  if(rows)for(const o of rows){
    const dx=x.x-o.x,dz=x.z-o.z
    if(Math.abs(dx*o.co+dz*o.si)>o.a+range||Math.abs(dz*o.co-dx*o.si)>o.b+range)continue
    if(!o.deckSlope&&(x.y+range<o.y||x.y-range>o.y+o.h))continue
    if(missing(v,o.id,at))continue
    gap.set(dx,x.y-o.y-o.h*.5,dz)
    solid[0].set(o.co,0,o.si)
    solid[1].set(0,1,0)
    solid[2].set(-o.si,-(o.deckSlope||0),o.co)
    radius=o.radius
    extent[0]=o.a;extent[1]=o.h*.5;extent[2]=o.b
    touch(body,dt,o.material,o.deckSlope)
  }
  if(v.rails?.length)strikeRail(v,body,course,dt,strikeBeam,range,at)
}

// Take the point velocity of a spinning shell, including an airborne
// rollover. Apply the opposite impulse at the same point on the car.
// The sheet has a few kilograms behind it, not another tonne of car.
function hitCar(b,v){
  const d=v.spec,f=v.excursion
  point.addVectors(b.x,arm).sub(cg)
  relative.crossVectors(omega,point).add(velocity)
  reaction.copy(b.velocity)
  const impulse=deflectPanel(b,face,arm,'steel',relative)
  // Cosmetic cargo can be pushed aside without changing a Break's time.
  if(!impulse||b.cargo)return
  reaction.sub(b.velocity).multiplyScalar(b.mass)
  if(f){
    f.velocity.addScaledVector(reaction,1/d.mass)
    f.momentum.add(point.cross(reaction))
  }else{
    reaction.applyQuaternion(inverse)
    point.applyQuaternion(inverse)
    v.u-=reaction.z/d.mass
    v.v+=reaction.x/d.mass
    v.rate-=(point.z*reaction.x-point.x*reaction.z)/d.inertia
    v.ride.velocity+=reaction.y/v.ride.sprung
  }
  if(impulse>4){
    v.impact=Math.max(v.impact,Math.min(.34,impulse*.009))
    v.hitSide=Math.sign(point.x)
  }
}

function box(b,v,x,y,z,width,height,length,dt){
  gap.copy(b.x).sub(origin).addScaledVector(solid[0],-x).addScaledVector(solid[1],-y).addScaledVector(solid[2],-z)
  extent[0]=width;extent[1]=height;extent[2]=length
  return touch(b,dt,'steel',0,v)
}

export function strikeShell(b,v,own,dt,vehicle=single){
  const d=v.spec,f=v.excursion
  if(!d||!v.track?.sample)return
  // Give the torn bracket a few ticks to leave the mounting channel.
  if(own&&b.age<.049)return
  if(vehicle===single)placeCar(vehicle,v)
  if(vehicle.position.distanceToSquared(b.x)>24)return
  basis(b)
  radius=0
  const q=vehicle.quaternion
  inverse.copy(q).conjugate()
  if(f){
    velocity.copy(f.velocity)
    cg.copy(f.location)
    omega.copy(f.momentum).applyQuaternion(inverse).multiply(f.inverseI).applyQuaternion(q)
  }else{
    velocity.set(v.v,v.ride.velocity-(v.field?.referenceRate||0),-v.u).applyQuaternion(q)
    cg.set(0,d.cgHeight??.5,(.5-d.frontShare)*d.wheelbase).applyQuaternion(q).add(vehicle.position)
    omega.set(v.pitchRate,-v.rate,-v.rollRate).applyQuaternion(q)
  }
  spring.setFromEuler(angle.set(v.pitch+v.kickPitch,0,-v.roll-v.kickRoll)).premultiply(q)
  solid[0].set(1,0,0).applyQuaternion(spring)
  solid[1].set(0,1,0).applyQuaternion(spring)
  solid[2].set(0,0,1).applyQuaternion(spring)
  origin.set(0,.442+v.heave,0).applyQuaternion(q).add(vehicle.position).addScaledVector(solid[1],-.442)
  const c=v.condition,truck=d.pickup,short=d.rearEngine,sport=d.loads?.key==='sport'
  let front=-d.halfLength+(c.missing&parts.front?.19:.041)
  let back=d.halfLength-(c.missing&parts.back?.125:.018)
  if(c.strikes.length){
    let fore=0,aft=0
    for(const k of c.strikes){
      if(k.z<front+.41)fore=Math.max(fore,k.depth*k.nz)
      if(k.z>back-.41)aft=Math.max(aft,-k.depth*k.nz)
    }
    front+=fore*.78
    back-=aft*.78
  }
  const top=truck?.925:short?.806:.828
  const width=short?.708:truck?.791:d.wild==='maxi'?d.halfWidth-.02:.778
  // The Vârf is wide at the arches and sills, its cab is that of the 1304.
  // The Coastă is wide at the arches, its cabin is that of the 1100.
  const wide=d.wild==='varf'||d.wild==='coasta'?d.halfWidth-.02:width
  const low=truck?.249:.177
  let hit=box(b,v,0,(top+low)*.5,(front+back)*.5,wide,(top-low)*.5,(back-front)*.5,dt)
  // Two overlapping steps across the cabin. The pickup's bed stays open.
  const roof=truck?1.52:short?1.389:sport?1.3:1.415
  const rear=d.estate?1.95:truck?.464:sport?1.51:short?1.226:1.354
  const start=short?-.76:sport?-.734:-.84
  if(box(b,v,0,top+.142,(start+rear)*.5,width-.064,.158,(rear-start)*.5,dt))hit=true
  if(box(b,v,0,(roof+top+.262)*.5,(start+rear+.127)*.5,width-.127,
    (roof-top-.262)*.5,(rear-start)*.5-.264,dt))hit=true
  if(d.raid&&box(b,v,0,1.076,1.584,.511,.265,.494,dt))hit=true
  if(hit)b.rest=0
  return !!hit
}
