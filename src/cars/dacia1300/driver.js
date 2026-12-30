import * as T from 'three'
import {group} from './cabParts.js'
import {drivingGlove,gloveLeather} from './drivingGloves.js'
import {suitCloth,sleeve} from './drivingSuit.js'
import {steeringGrip} from './movements.js'
import {helmet,harness,shoulder} from './helmet.js'
import {bareSkin,capHead,crewFinish,tunic,uniformCloth} from '../militie/uniform.js'
import {navigator} from './navigator.js'
import {pi,smooth} from './extSurface.js'
const V=T.Vector3,Q=T.Quaternion
const up=new V(0,1,0),out=new V(0,0,1)
const clamp=T.MathUtils.clamp
const stickPose=new Q().setFromEuler(new T.Euler(-.27,-1.08,-.29,'YXZ'))
const handlePose=new Q().setFromEuler(new T.Euler(-1.01,-1.47,-.28,'YXZ'))

// Wrist contacts are solved from the centre of the physical rim. Its local
// Z axis is the column, so the wrist changes height and depth together.
export function armPose(wheel,side){
  const column=wheel.quaternion.clone()
  const shoulder=new V(),elbow=new V(),axis=new V(),wrist=new V(),hand=new V()
  const orientation=new Q(),feed={},twist=new Q()
  const pose={hand,orientation,shoulder,elbow,wrist}
  // The Logan has a smaller wheel and seats its driver a little differently.
  const {radius:rim=.189,sit:[sx,sy,sz]=[0,0,0]}=wheel.userData
  return (angle,motion,lean=0,nod=0,bounce=0)=>{
    const {polar,free}=steeringGrip(angle,side,feed,Math.max(motion.change,motion.brake),motion.rate)
    const lift=smooth((free-.09)/.91)
    const radius=rim+.015*lift
    const high=Math.sin(polar)
    hand.set(radius*Math.cos(polar),radius*high,.037*lift)
      .applyQuaternion(column).add(wheel.position)
    // The local knuckle line follows the tangent. Travel over the top of
    // the wheel rolls the forearm instead of reversing the hand.
    orientation.setFromAxisAngle(out,polar-(side<0?pi:0)).premultiply(column)
    orientation.multiply(twist.setFromAxisAngle(up,-side*(.57-.17*lift)))
    const change=side>0?motion.change:0
    const brake=side>0?motion.brake:0
    const reachFor=Math.max(change,brake)
    pose.open=Math.max(smooth(free/.37),smooth(reachFor/.164)*(1-.8*smooth((reachFor-.788)/.212)))
    if(change>0){
      hand.lerp(motion.knob,change)
      hand.z+=.063*Math.sin(pi*change)
      hand.y+=.043*Math.sin(pi*change)
      orientation.slerp(stickPose,change)
    }
    if(brake>0){
      hand.lerp(motion.handle,brake)
      hand.x+=.057*Math.sin(pi*brake)
      hand.z+=.096*Math.sin(pi*brake)
      orientation.slerp(motion.upright?stickPose:handlePose,brake)
    }
    // Protract the reaching shoulder and let the elbow flare out as the
    // opposite hand pulls down. The palm stays fixed to the tilted wheel.
    const stretch=smooth((high-.25)/.75)*(1-reachFor)
    shoulder.set(sx-.046+(.155-.014*stretch)*side-.46*lean,
      sy-.215-.36*bounce+.019*stretch,sz+.089+.63*nod-.032*stretch)
    wrist.set(side*.025,-.093,.123).applyQuaternion(orientation).add(hand)
    axis.subVectors(wrist,shoulder)
    const reach=axis.length()
    axis.normalize()
    const mid=.5*(reach+(.328**2-.305**2)/Math.max(reach,.01))
    const depth=Math.sqrt(Math.max(.0005,.328**2-mid*mid))
    elbow.set(side*(.48+.38*stretch-.14*high),-1,.27+.13*high)
    elbow.addScaledVector(axis,-elbow.dot(axis)).normalize().multiplyScalar(depth)
    elbow.add(shoulder).addScaledVector(axis,mid)
    pose.free=free
    return pose
  }
}

function arm(parent,side,suit,m,wheel){
  const palm=drivingGlove(parent,side,m)
  const digits=palm.children.filter(p=>p.morphTargetInfluences)
  const solve=armPose(wheel,side)
  const drape=sleeve(parent,side,suit)
  return (angle,motion,lean,nod,bounce)=>{
    const pose=solve(angle,motion,lean,nod,bounce)
    for(const part of digits)part.morphTargetInfluences[0]=pose.open
    palm.position.copy(pose.hand)
    palm.quaternion.copy(pose.orientation)
    drape(pose.shoulder,pose.elbow,pose.wrist)
  }
}

// What the two of them wear: overalls and helmets, or a uniform and caps.
function rallyKit(m){
  const suit=suitCloth()
  return {suit,hands:gloveLeather(),head:(at,nav)=>helmet(at,m,nav),torso:at=>harness(at,m,suit)}
}
function uniformKit(m){
  const suit=uniformCloth(),finish=[crewFinish(suit,false),crewFinish(suit,true)]
  return {suit,hands:bareSkin(),head:(at,nav=false)=>capHead(at,finish[+nav],nav),torso:(at,nav=false)=>tunic(at,m,finish[+nav],shoulder)}
}

export function driver(parent,wheel,m,uniform=false){
  const body=group(parent)
  body.name='Driver'
  const kit=uniform?uniformKit(m):rallyKit(m)
  const arms=[-1,1].map(s=>arm(body,s,kit.suit,kit.hands,wheel))
  const head=kit.head(body),torso=kit.torso(body)
  const coDriver=navigator(body,m,kit,wheel.userData.beside)
  const [sx,sy,sz]=wheel.userData.sit||[0,0,0]
  return (view,motion)=>{
    body.visible=!!view.occupied
    if(!body.visible)return
    const {steeringAngle=0,lateral=0,forward=0,heave=0,lift=0,shakeSpeed=0,roll=0,recoil}=view
    const lean=clamp(lateral*.0039+roll*.17-(recoil?.x??0)*.62,-.044,.044)
    const nod=clamp(forward*.0033+(recoil?.z??0)*.69,-.042,.034)
    const bounce=clamp(.012*shakeSpeed+.53*(heave-lift)-(recoil?.y??0)*.66,-.023,.024)
    head.visible=torso.visible=!!view.shoulder
    coDriver(view,lean,nod,bounce)
    if(head.visible){
      const {steer=0,turnRate=0,time=0,speed=0,pitch=0}=view
      const look=clamp(steer*.68+turnRate*.19,-.49,.49)
      const glance=.025*Math.sin(time*2.7)*clamp(speed/20,0,1)
      head.position.set(sx-.06-lean,sy-.002-bounce,sz+.052+nod)
      head.rotation.set(-.074+pitch*.7+nod+(recoil?.pitch??0),-look+glance,lean*2.4,'YXZ')
      torso.position.set(sx-.043-.46*lean,sy-.36*bounce,sz+.63*nod)
    }
    for(const apply of arms)apply(steeringAngle,motion,lean,nod,bounce)
  }
}
