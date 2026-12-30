import * as T from 'three'
import {group,batch,mesh} from './cabParts.js'
import {drivingGlove} from './drivingGloves.js'
import {sleeve} from './drivingSuit.js'
import {roadbook} from './roadbook.js'
import {helmet,harness} from './helmet.js'
import {smooth} from './extSurface.js'

const V=T.Vector3,clamp=T.MathUtils.clamp
function reader(parent,side,suit,m){
  const palm=drivingGlove(parent,side,m)
  palm.name='Book grip '+side
  const arm=sleeve(parent,side,suit)
  const shoulder=new V(),elbow=new V(),wrist=new V()
  const turn=new T.Quaternion().setFromEuler(new T.Euler(.632,-side*.268,-.078*side))
  return (book,pose)=>{
    palm.position.set(side*.095,side>0?-.029:-.013,.003).applyQuaternion(book.quaternion).add(book.position)
    palm.quaternion.copy(book.quaternion).multiply(turn)
    wrist.set(side*.025,-.093,.123).applyQuaternion(palm.quaternion).add(palm.position)
    shoulder.set(side*.155,-.215,.089).add(pose.position)
    elbow.set(side*.19,-.492,-.045).add(pose.position)
    arm(shoulder,elbow,wrist)
  }
}

export function navigator(parent,m,suit,leather,place=[0,0,0]){
  const body=group(parent,...place)
  body.name='Co-driver'
  const head=helmet(body,m,true)
  const torso=harness(body,m,suit)
  const legs=group(body)
  for(const s of [-1,1]){
    const thigh=mesh(legs,new T.SphereGeometry(1,28,16),suit.chest,s*.108,-.527,-.104,-.27,.032*s,0)
    thigh.scale.set(.108,.096,.292)
  }
  batch(legs)
  const {book,mark}=roadbook(body,m)
  const reach=[-1,1].map(s=>reader(body,s,suit,leather))
  return (view,lean,nod,bounce)=>{
    body.visible=!!view.shoulder
    if(!body.visible)return
    const {steer=0,turnRate=0,time=0,roll=0,pitch=0,track,s=0,recoil}=view
    const turn=clamp(steer*.68+turnRate*.19,-.49,.49)
    const reading=smooth((Math.sin(time*1.98+.46)+.34)*1.32)*(1-.66*smooth(Math.abs(turnRate)))
    const dip=.03*Math.sin(time*2.7+.3)
    head.position.set(.788-lean*.77,-.022-bounce*.78-reading*.012,.187+nod-.043*reading)
    head.rotation.set(-.133-.464*reading+pitch+(recoil?.pitch??0)*1.2,.143-.24*turn+dip,lean*1.69,'YXZ')
    torso.position.set(.762-.35*lean,-.023-.28*bounce,.084+.37*nod)
    legs.position.x=.729
    book.position.set(.702-.83*lean,-.329-bounce*.84+.007*reading,-.217+nod*.61)
    book.rotation.set(-.56+dip+.53*pitch+(recoil?.pitch??0)*1.6,-.074+dip,
      -.082+roll+(recoil?.roll??0)*1.4+.008*Math.cos(time*3.1),'YXZ')
    mark(track,s)
    for(const apply of reach)apply(book,torso)
  }
}
