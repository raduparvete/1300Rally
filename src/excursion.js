import {immerse} from './immersion.js'
import {stubRadius} from './hubs.js'
import {checkCarrier} from './carrier.js'
import {clearRoof} from './debris.js'
import {sphereContact,breakLoose} from './scenery.js'
import {fieldPose} from './offroad.js'
import {Euler,Vector3 as V,Quaternion} from 'three'
import {stagePoint,clamp} from './stages.js'
import {strike} from './damage.js'
import {touring} from './runningGear.js'
import {bodyCentre} from './mass.js'
import {profiles} from './cars/coachworks/profiles.js'
import {crushedHull} from './roofDamage.js'

// A breach releases the car from road coordinates. The station is held at
// the last driven point, even when the car lands beside a lower hairpin.
// Use world angular momentum so tumbling conserves spin in flight.
const vectors=['centre','location','velocity','momentum','rotation','inverseI']
export function copyExcursion(x){
  if(!x)return null
  const result={...x}
  for(const name of vectors)result[name]=x[name].clone()
  return result
}
export function leaveRoad(v,side){
  if(v.excursion||v.finished)return
  const p=fieldPose(v,stagePoint(v.track,v.s,v.offset)),c=v.spec
  p.y+=.012
  const a=Math.sin(v.yaw),b=Math.cos(v.yaw)
  const grade=Math.atan(p.slope*b+p.bank*a),bank=Math.atan(p.bank*b-p.slope*a)
  const heading=p.heading+v.yaw
  const q=new Quaternion().setFromEuler(new Euler(grade,-heading,bank,'YXZ'))
  const velocity=new V(v.v,v.field?0:v.ride.velocity,-v.u).applyQuaternion(q)
  if(v.field)velocity.y=v.ride.velocity
  const k=c.suspension||touring
  const inertia=new V(k.pitchInertia+c.mass*.11,c.inertia,k.rollInertia+c.mass*.045)
  const momentum=new V(v.pitchRate,-v.rate,-v.rollRate).multiply(inertia).applyQuaternion(q)
  const centre=new V(0,bodyCentre(c),c.cgZ??(.5-c.frontShare)*c.wheelbase),lift=c.rideLift||0
  const rotation=q.multiply(new Quaternion().setFromEuler(new Euler(v.pitch+v.kickPitch,0,-v.roll-v.kickRoll)))
  const location=centre.clone().applyQuaternion(rotation).add(new V(p.x,p.y+v.heave,p.z))
  v.excursion={centre,location,velocity,momentum,rotation,side,heading,at:v.elapsed,station:v.s,
    inverseI:new V(1,1,1).divide(inertia),rest:0,air:0,contacts:0,drop:0,maxDrop:0,startY:location.y,
    anchor:{x:p.x,y:p.y,z:p.z,azimuth:p.heading,slope:p.slope,bank:p.bank}}
  // In road coordinates the wheels use the ground as their reference.
  // The airborne frame already contains the full sprung-body pose.
  // Retain only the wheel's suspension travel across that change of basis.
  for(const [i,t] of v.tyres.entries()){
    const hub=v.heave+v.ride.pitch*(c.wheelbase*(t.front?.5:-.5)-t.setback)-v.ride.roll*t.arm
    v.wheelDrop[i]=clamp(v.wheelDrop[i]-hub,-k.droop-lift,k.jounce-lift)
  }
  v.field=null
  v.ride.velocity=v.rollRate=v.pitchRate=v.roll=v.pitch=v.heave=v.kickRoll=v.kickPitch=0
  v.puddle=v.shoulder=v.scrub=v.gravel=v.slip=v.lockup=v.wheelSlip=v.feedback=v.shake=0
  v.ax=v.ay=0
  v.drive={}
  v.waterByWheel.fill(0)
}

// Match the visible terrain. The analytic shoulder is for solver-only
// runs with no scenery loaded, including telemetry and unit tests.
export function bankHeight(v,x,z){
  if(v.course?.ground)return v.course.roof?.(x,z,v.excursion.location.y)??v.course.ground(x,z)
  const {anchor:p,side}=v.excursion
  const a=Math.cos(p.azimuth),b=Math.sin(p.azimuth)
  const lateral=a*(x-p.x)+b*(z-p.z)
  const along=b*(x-p.x)-a*(z-p.z)
  return p.y+along*p.slope+lateral*p.bank-.94*Math.max(0,side*lateral-.75)
}

// Rounded corners of the floor pan, boot, bonnet and roof. The lower tyre
// supports can droop and compress. No rigid full-size box around the car.
const hull=[]
for(const side of [-1,1]){
  for(const [x,y,z,r] of [[.67,.42,-1.92,.166],[.67,.415,1.93,.16],[.668,.356,.08,.114],
      [.62,.71,-1.79,.16],[.63,.762,1.74,.148],[.557,1.275,-.36,.137],[.55,1.301,.738,.142]]){
    hull.push([x*side,y,z,r])
  }
}
hull.push([0,.297,-1.48,.126],[0,.298,1.29,.125])
const longRoof=[...hull]
for(const side of [-1,1]){
  longRoof.push([side*.534,1.29,1.554,.144],[side*.584,1.022,1.853,.137],
    [side*.631,.638,2.026,.144],[side*.582,.441,2.135,.121])
}

// Curved roof and end stations follow each model. Keep the pickup bed
// open, with the tall cab and its steel window guard forward of the axle.
function symmetricHull(stations,...middle){
  return [...stations.flatMap(([x,y,z,r])=>[[-x,y,z,r],[x,y,z,r]]),...middle]
}
const shells={
  m461:symmetricHull([[.687,.546,-1.777,.139],[.67,.526,1.76,.151],[.71,.59,0,.133],
    [.654,.868,-1.38,.149],[.692,1.105,1.71,.135],[.626,1.783,-.289,.145],[.624,1.843,1.692,.146]],
    [0,.341,-1.167,.125],[0,.344,1.167,.125],[0,1.892,.599,.141]),
  sport:symmetricHull([[.666,.44,-1.82,.161],[.643,.51,1.95,.16],[.668,.351,.08,.114],
    [.62,.705,-1.68,.154],[.6,.69,1.78,.146],[.536,1.139,-.21,.126],[.54,1.151,.68,.127]],
    [0,.284,-1.38,.126],[0,.285,1.19,.125]),
  eleven:symmetricHull([[.59,.42,-1.781,.149],[.591,.468,1.921,.147],[.615,.33,.02,.113],
    [.56,.7,-1.632,.14],[.558,.732,1.742,.148],[.493,1.242,-.4,.136],[.496,1.255,.83,.14]],
    [0,.284,-1.28,.116],[0,.288,1.491,.125]),
  logan:symmetricHull([[.585,.42,-1.835,.147],[.62,.44,1.9,.158],[.715,.36,.1,.11],
    [.62,.71,-1.71,.139],[.6,.94,1.86,.148],[.53,1.325,-.24,.117],[.53,1.38,.74,.123]],
    [0,.3,-1.45,.126],[0,.3,1.36,.125],[0,1.386,.02,.126],[0,1.4,.68,.126],[0,.72,-1.83,.127]),
  pickup:symmetricHull([[.669,.512,-2.066,.165],[.679,.527,2.218,.142],[.673,.408,.013,.121],
    [.626,.8,-1.924,.156],[.625,1.378,-.507,.136],[.61,1.406,.306,.129],
    [.714,1.046,.748,.091],[.714,1.053,1.56,.092],[.703,1.048,2.24,.098]],
    [0,.366,-1.65,.147],[0,.349,1.338,.16],[0,.648,2.216,.135])
}
// Strike lists are immutable and shared by replay snapshots. Rebuild the
// contact shape only when a new set of dents reaches this car.
const hullCache=new WeakMap()
function contactHull(c,strikes){
  const family=c.loads?.key
  const form=shells[family]||(c.estate?longRoof:hull)
  if(!strikes.length)return form
  const cached=hullCache.get(strikes)
  if(cached?.form===form&&cached.battle===c.battle)return cached.points
  const points=crushedHull(form,profiles[family],c,strikes)
  hullCache.set(strikes,{form,battle:c.battle,points})
  return points
}
const inverseRotation=new Quaternion(),stepRotation=new Quaternion()
const spin=new V(),direction=new V(),normal=new V(),point=new V(),arm=new V(),contact=new V()
const cross=new V(),action=new V(),response=new V(),local=new V(),omega=new V(),bodyUp=new V()
function angular(state,moment,out){
  return out.copy(moment).applyQuaternion(inverseRotation).multiply(state.inverseI).applyQuaternion(state.rotation)
}
function effective(state,axis,mass){
  cross.crossVectors(arm,axis)
  return 1/(1/mass+cross.dot(angular(state,cross,response)))
}
function impulse(state,axis,size,mass){
  action.copy(axis).multiplyScalar(size)
  state.velocity.addScaledVector(action,1/mass)
  state.momentum.add(cross.crossVectors(arm,action))
}

function hitGround(v,x,y,z,r,wheel,dt){
  const f=v.excursion,c=v.spec
  arm.set(x,y,z).sub(f.centre).applyQuaternion(f.rotation)
  point.copy(f.location).add(arm)
  let count=0
  const objects=v.course?.near?.(point.x,point.z)
  if(objects)for(const o of objects){
    if(v.cleared.has(o.id))continue
    const depth=sphereContact(o,point,r,normal)
    if(depth>0){
      count+=resolve(v,x,y,z,r,wheel,dt,depth,o)
      arm.set(x,y,z).sub(f.centre).applyQuaternion(f.rotation)
      point.copy(f.location).add(arm)
    }
  }
  const gx=point.x,gz=point.z
  const gap=point.y-bankHeight(v,gx,gz)
  if(gap>r*2.35+.021)return count
  const spacing=.143
  normal.set(bankHeight(v,gx-spacing,gz)-bankHeight(v,gx+spacing,gz),2*spacing,
    bankHeight(v,gx,gz-spacing)-bankHeight(v,gx,gz+spacing)).normalize()
  const penetration=r-gap*normal.y
  if(penetration>0)count+=resolve(v,x,y,z,r,wheel,dt,penetration,null)
  return count
}
function resolve(v,x,y,z,r,wheel,dt,penetration,obstacle){
  const f=v.excursion,c=v.spec
  const material=obstacle?.material??'terrain'
  point.addScaledVector(normal,-r)
  arm.addScaledVector(normal,-r)
  angular(f,f.momentum,spin)
  contact.crossVectors(spin,arm).add(f.velocity)
  // After upright failure the exposed stub hits as metal, not rubber.
  // Keep the smaller contact sphere, without restoring wheel grip or spin.
  const speed=-normal.dot(contact),atTyre=wheel>=0&&!v.tyres[wheel].bare
  const depth=Math.max(0,penetration-(atTyre?.026:.004))
  const mass=effective(f,normal,c.mass)
  const energy=speed>0?.5*mass*speed**2:0
  const broken=obstacle?.mass>0&&energy>obstacle.work
  const bounce=speed>2?(atTyre?.225:.144):0
  let force=Math.max(0,mass*(speed*(1+bounce)+Math.min(1.7,.19*depth/dt)))
  if(broken){
    const escape=Math.sqrt(speed**2-2*obstacle.work/mass)
    const transfer=escape*1.08/(1/mass+1/obstacle.mass)
    force=mass*(speed-escape)+transfer
    const scale=1/Math.max(.15,Math.hypot(normal.x,normal.z))
    breakLoose(v,obstacle,-normal.x*scale,-normal.z*scale,arm.x,arm.z,
      Math.min(20,.84*transfer/obstacle.mass),0,energy)
  }else if(atTyre){
    const t=v.tyres[wheel]
    // Give the extended suspension time to take the load before engaging
    // the bump stops. A compressed tyre can then deliver a landing shock.
    force=Math.min(force,dt*(Math.min(.2,penetration)*166000+Math.max(0,speed)*3140)+
      mass*Math.max(0,speed)*clamp((penetration-.046)/.078,0,1))
    v.wheelDrop[wheel]=Math.min(.076,v.wheelDrop[wheel]+.66*penetration)
    t.vertical=force/dt
    t.normal=t.vertical/t.restLoad
  }
  if(!broken&&depth>0)f.location.addScaledVector(normal,Math.min(.16,depth*.66*mass/c.mass))
  if(force<=0)return 1
  impulse(f,normal,force,c.mass)
  // Resist sliding at the point of contact, bounded by the normal impulse.
  direction.copy(contact).addScaledVector(normal,speed)
  const travel=direction.length()
  if(travel>.001){
    direction.divideScalar(-travel)
    if(atTyre){
      const t=v.tyres[wheel]
      const path=local.set(0,0,-1).applyQuaternion(f.rotation)
      t.speed+=(contact.dot(path)-t.speed)*clamp(7*dt,0,1)
    }
    const grip=atTyre?.56+.17*v.brake:.38
    const drag=Math.min(force*grip,travel*effective(f,direction,c.mass))
    impulse(f,direction,drag,c.mass)
  }
  if(broken||speed>2.65&&force>c.mass*.54){
    const n=local.copy(normal).applyQuaternion(inverseRotation)
    const impact=strike(v,{x,y,z,nx:n.x,ny:n.y,nz:n.z,closing:speed,delta:force/c.mass,
      along:travel,material,breakaway:broken,point:{...point,normal:{...normal},velocity:{...contact},outside:true}})
    if(impact){
      v.hitSide=Math.sign(x)
      v.impact=Math.min(1,speed*.12)
      v.impactCount++
      v.contactSurface=material
    }
  }
  return 1
}

export const recoveryCost=5
export const recoveryDelay=6.5
export function stepExcursion(v,input,dt){
  const c=v.spec,f=v.excursion
  const age=v.elapsed-f.at
  v.film.advance(v,dt)
  v.scrape*=Math.exp(-dt*12.7)
  v.gas*=Math.exp(-dt*7)
  if(v.condition.failure)v.rpm=Math.max(0,v.rpm-dt*(1800+v.rpm*4))
  else v.rpm+=(c.idle-v.rpm)*(1-Math.exp(-dt*2.7))
  v.brake+=(input.brake-v.brake)*(1-Math.exp(-dt*18))
  v.steer*=Math.exp(-dt*2)
  f.velocity.y-=9.81*dt
  f.velocity.multiplyScalar(1/(1+dt*.00068*f.velocity.length()))
  inverseRotation.copy(f.rotation).conjugate()
  if(v.course?.stream)immerse(v,angular(f,f.momentum,omega),dt)
  f.location.addScaledVector(f.velocity,dt)
  angular(f,f.momentum,omega)
  const speed=omega.length()
  if(speed>.00001){
    // Exp-map rotation in world axes. The inverse inertia tensor tracks
    // the car even if the body is resting on a door or the roof.
    if(speed>13)f.momentum.multiplyScalar(13/speed)
    stepRotation.setFromAxisAngle(omega.divideScalar(speed),Math.min(13,speed)*dt)
    f.rotation.premultiply(stepRotation).normalize()
    inverseRotation.copy(f.rotation).conjugate()
  }
  bodyUp.set(0,1,0).applyQuaternion(f.rotation)
  if(v.carrier&&!v.carrier.body)checkCarrier(v,angular(f,f.momentum,omega))
  let count=0
  for(let i=0;i<4;i++){
    const t=v.tyres[i],radius=t.bare?stubRadius:c.wheelRadius-.046*(t.flat||0)
    t.vertical=t.normal=t.lift=t.wash=t.depth=t.water=0
    const down=(c.suspension||touring).droop+(c.rideLift||0)
    v.wheelDrop[i]+=(-down-v.wheelDrop[i])*(1-Math.exp(-dt*12))
    count+=hitGround(v,t.arm,c.wheelRadius+v.wheelDrop[i]-.046*(t.bare?0:t.flat||0),c.wheelbase*(i%2?.5:-.5)+t.setback,
      radius*(.66+.34*Math.abs(bodyUp.y)),i,dt)
    t.speed*=Math.exp(-dt*(.24+v.brake*19))
    t.spin+=t.speed*dt/radius
    v.wheelSpin[i]=t.spin
    v.wheelSteer[i]=t.front?v.steer:0
  }
  const form=contactHull(c,v.condition.strikes)
  for(const [x,y,z,r] of form)count+=hitGround(v,x,y,z,r,-1,dt)
  if(v.carrier?.body)clearRoof(v.carrier.body,f,angular(f,f.momentum,omega))
  const localV=local.copy(f.velocity).applyQuaternion(inverseRotation)
  v.u=-localV.z
  v.v=localV.x
  v.rate=-angular(f,f.momentum,omega).y
  f.drop=f.startY-f.location.y
  f.maxDrop=Math.max(f.maxDrop,f.drop)
  f.air=count?0:f.air+dt
  f.contacts=count
  f.rest=count&&f.velocity.lengthSq()<.5&&omega.lengthSq()<.62?f.rest+dt:0
  if(age>=recoveryDelay||f.rest>1.45&&age>2.6){
    // Keep an undriveable car where it came to rest in the water. A
    // pointless recovery would lose the final pose in photos and replays.
    // Battle recovery needs to find a clear lane among moving cars.
    if(v.sharedWorld||f.wetMask&&v.condition.failure){
      f.stranded=true
      return
    }
    v.recover(Math.max(0,f.station))
    v.penalty+=recoveryCost
  }
}
