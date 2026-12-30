import * as T from 'three'
import {batch} from './extSurface.js'
import {sideGlass} from './extBody.js'
import {pressParts} from './deformation.js'
import {loganMirror,loganOptics,mirrorBase} from '../logan/mirror.js'

// The same piece of glass sets the reveal, the rain bead scale and the
// projection. The utility mirror is vertical. Keep its horizontal field
// close to the saloon's while showing the blind spot down by the tyre.
const standard={width:.128,height:.073,pin:[.139,-.098,.009],pixels:[224,128],fov:18.5}
const utility={width:.116,height:.168,pin:[.118,-.136,-.052],pixels:[144,208],fov:42.5}
// The 1100's chrome mirror stands upright on an arm of its own.
const upright={width:.077,height:.117,pin:[.06,-.112,-.036],pixels:[144,216],fov:46.4}
export const doorOptics=(truck,logan,early)=>logan?loganOptics:truck?utility:early?upright:standard

// The cap moves with the dented door. The stem, backing and lens rotate
// together as a rigid unit at the cap, about the fastener under the glass.
export function bendAngles(rotation,side,bend){
  const load=Math.abs(bend)
  return rotation.set(.124*load,-side*bend*(.45+.53*load),-side*.215*load,'YXZ')
}

export function mirrorFoot(profile,side,family){
  if(profile?.logan)return mirrorBase(side)
  if(profile?.eleven)return new T.Vector3(side*(profile.sideWidth(-.578,.874)+.004),.874,-.578)
  return new T.Vector3(...(family?profile.sideGlass(side,profile.mirrorZ,.051,.013):sideGlass(side,-.627,.036,.013,profile)))
}

// The player's head rotates on its foot. Rivals batch the same housing
// straight into the door and move it with the door hinges and pressings.
export function mirrorHead(arm,m,profile,side,base,fixed=false){
  if(profile?.logan){
    // Its parts are given in the car's own space.
    const place=fixed?(x,y,z)=>[side*x,y,z]:(x,y,z)=>[side*x-base.x,y-base.y,z-base.z]
    return new T.Vector3(...place(...loganMirror(arm,m,side,place)))
  }
  // The last saloons wear the square black mirrors of the Sport.
  const family=!!m.family||!!m.cn4,truck=profile?.pickup
  const reach=truck?.079:m.cn4?-.047:0
  const offset=(x,y,z)=>family?[side*(x-.728+reach),y-.923-(m.cn4?.014:0),z+.618]:[x*side-base.x,y-base.y,z-base.z]
  const move=([x,y,z])=>[x+base.x,y+base.y,z+base.z]
  const local=fixed?(...p)=>move(offset(...p)):offset
  const root=[side*.004,0,0]
  const stem=fixed?move(root):root
  const angle=[0,-side*.305,0]
  if(profile?.eleven){
    const at=(u,v,d)=>{
      const c=Math.cos(.2),q=Math.sin(.2),p=[side*(.093+u*c-d*q),.088+v,.082+u*q+d*c]
      return fixed?move(p):p
    }
    // Slightly wider at the top, with a rolled rim around the glass.
    const rim=(k,w=.0445,h=.069)=>{
      const a=k*Math.PI*2,c=Math.cos(a),q=Math.sin(a),n=.42
      return [Math.sign(c)*Math.abs(c)**n*w*(1+.09*q),Math.sign(q)*Math.abs(q)**n*h]
    }
    const turn=Array.from({length:45},(_,i)=>i/44)
    arm.grid(m.chrome,turn,[[.955,.0065],[.985,.008],[1,.0045],[1,-.002],[.97,-.0125],[.87,-.0205],[.66,-.0265],[.36,-.0295],[0,-.0305]],
      (k,[r,d])=>{const [u,v]=rim(k);return at(u*r,v*r,d)})
    arm.grid(m.rubber,turn,[[.96,.0066],[.9,.0045]],(k,[r,d])=>{const [u,v]=rim(k);return at(u*r,v*r,d)})
    arm.grid(m.chrome,turn,[0,.5,.905],(k,r)=>{const [u,v]=rim(k);return at(u*r,v*r,.0048)})
    arm.blob(m.chrome,at(0,.004,-.031),[.0145,.0145,.0145])
    arm.rod(m.chrome,at(0,.002,-.034),at(-.022,-.042,-.052),.0072,10)
    arm.rod(m.chrome,at(-.022,-.042,-.052),stem,.0082,10)
    if(!fixed)return new T.Vector3(...at(0,0,.0078))
    return
  }
  if(truck){
    // Tall housing on a cranked stalk from the front corner of the door.
    arm.box(m.slats,local(.662,.926,-.602),[.045,.034,.082],.013)
    arm.line(m.slats,[stem,local(.695,.928,-.584),local(.765,.934,-.556),local(.789,.945,-.549),local(.789,.978,-.549)],.0115,9,24)
    arm.box(m.rubber,local(.789,1.063,-.553),[.136,.197,.062],.027,angle)
    arm.box(m.slats,local(.7865,1.063,-.527),[.132,.191,.022],.011,angle)
    arm.box(m.chrome,local(.784,1.063,-.5145),[.116,.168,.01],.005,angle)
  }else if(profile?.sport||m.cn4){
    // Square black housing on a short moulded arm, close to the glass.
    const tilt=[0,-side*.24,0]
    arm.rod(m.rubber,stem,local(.782,.986,-.628),.019,9)
    arm.box(m.rubber,local(.79,.99,-.629),[.05,.045,.045],.016,tilt)
    arm.box(m.slats,local(.858,1.014,-.634),[.158,.101,.062],.017,tilt)
    arm.box(m.rubber,local(.8525,1.014,-.605),[.15,.093,.012],.006,tilt)
    arm.box(m.chrome,local(.851,1.014,-.5995),[.141,.084,.008],.004,tilt)
  }else{
    // A deep chromed bowl on a slim arm. It draws in towards the front, where
    // the arm meets it in a ball.
    const at=(u,v,d)=>{
      const c=Math.cos(.305),q=Math.sin(.305)
      return local(.838+u*c-d*q,1.045+v,-.6205+u*q+d*c)
    }
    const rim=(k,r,w=.0695,h=.0425)=>{
      const a=k*Math.PI*2,c=Math.cos(a),q=Math.sin(a),n=.46
      return [Math.sign(c)*Math.abs(c)**n*w*r,Math.sign(q)*Math.abs(q)**n*h*r]
    }
    const turn=Array.from({length:37},(_,i)=>side*i/36)
    const bowl=(mat,rows)=>arm.grid(mat,turn,rows,(k,[r,d])=>at(...rim(k,r),d))
    bowl(m.chrome,[[.955,.0068],[.985,.008],[1,.0045],[1,-.006],[.985,-.021],[.94,-.036],[.85,-.049],[.68,-.0585],[.4,-.0635],[0,-.065]])
    bowl(m.rubber,[[.957,.007],[.9,.0052]])
    bowl(m.chrome,[[0,.0056],[.5,.0056],[.905,.0056]])
    arm.blob(m.chrome,at(-.008,-.006,-.066),[.0135,.0135,.0135])
    arm.rod(m.chrome,stem,at(-.008,-.008,-.069),.0078,9)
  }
  if(!fixed)return new T.Vector3(...(truck?local(.784,1.063,-.5095):profile?.sport||m.cn4?local(.849,1.014,-.592):local(.833,1.045,-.605)))
}

function fit(shell,m,profile,side,optics){
  const base=mirrorFoot(profile,side,m.family)
  const foot=batch('Mirror mounting foot')
  if(profile?.eleven)foot.blob(m.chrome,base.toArray(),[.013,.014,.043])
  else if(profile?.logan)foot.blob(m.handle,base.toArray(),[.006,.04,.04])
  // The saloon and the Break have a small bright foot, the others black.
  else foot.blob(m.family||m.cn4?m.rubber:m.chrome,base.toArray(),m.family||m.cn4?[.019,.027,.046]:[.011,.019,.033],null,20)
  const pad=foot.finish().children[0]
  pad.name='Mirror foot'
  shell.add(pad)
  const dent=pressParts([pad])
  const arm=batch(side<0?'Left door mirror':'Right door mirror')
  const lens=mirrorHead(arm,m,profile,side,base)
  const head=arm.finish()
  for(const mesh of head.children){
    if(mesh.material===m.chrome)mesh.geometry.setAttribute('scuff',
      new T.BufferAttribute(new Float32Array(mesh.geometry.attributes.position.count),1))
  }
  shell.add(head)
  const ray=new T.Vector3()
  let previous,history,swinging=false
  function aim(door){
    // Both the housing and its incident ray rotate with a broken latch.
    // Work in shell coordinates so the secondary camera doesn't apply
    // suspension or road pitch a second time.
    ray.copy(lens).applyQuaternion(head.quaternion).add(head.position)
    if(door)ray.applyMatrix4(door.hinge.matrix)
    ray.toArray(optics.point)
    optics.out=.198-2*(head.rotation.y+(door?door.s*door.angle:0))
    optics.down=.12+2*(head.rotation.x+(door?.sag||0))
    swinging=!!door
  }
  function update(c){
    const bend=c?.corners?.[side<0?0:2]?.mirror||0
    if(bend===previous&&history===c?.strikes)return
    previous=bend
    history=c?.strikes
    dent(c)
    if(history?.length){
      pad.geometry.computeBoundingBox()
      pad.geometry.boundingBox.getCenter(head.position)
    }else head.position.copy(base)
    bendAngles(head.rotation,side,bend)
    if(optics)aim(null)
  }
  return {update,mount:hinge=>hinge.add(pad,head),swing:d=>{if(d||swinging)aim(d)}}
}

export function mountMirrors(shell,m,profile){
  const {width,height,pixels,fov}=doorOptics(profile.pickup,profile.logan,profile.eleven)
  const door={point:[],aspect:width/height,pixels,fov}
  const left=fit(shell,m,profile,-1,door)
  const right=m.classic&&!m.cn4&&(!m.family||profile.eleven)?null:fit(shell,m,profile,1)
  const centre=m.family?profile.windscreen(-1,0,.957):[0,1.304,-.304]
  return {
    frame:shell,
    centre:{point:m.family?[0,centre[1]-.058,centre[2]+.133]:[0,1.246,-.171],down:m.estate?.064:.078,fov:m.estate?10.7:12.5},
    door,
    mountDoors(a,b){
      left.mount(a)
      right?.mount(b)
    },
    swingDoor:left.swing,
    update(c){
      left.update(c)
      right?.update(c)
    }
  }
}
