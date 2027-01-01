import {muscel} from '../m461/body.js'
import {whole} from '../../steps.js'
import {battleRim,sizeRim,wheelSpec} from './wheels.js'
import {rivalTyre} from './rivalTyre.js'
import * as T from 'three'
import {inset} from '../../hubs.js'
import {buildBody} from '../dacia1300/extBody.js'
import {rivalCargo} from '../dacia1300/breakCargo.js'
import {buildTrim} from '../dacia1300/extTrim.js'
import {panelWarp} from '../dacia1300/panelWarp.js'
import {shellFor} from '../coachworks/profiles.js'
import {sheet,glazing} from '../coachworks/sheet.js'
import {loganSteps} from '../logan/body.js'
import {fittingsFor} from '../coachworks/trim.js'
import {passengerCell} from '../coachworks/cell.js'
import {passengerRoom} from '../logan/interior.js'
import {pressParts} from '../dacia1300/deformation.js'
import {fittings,lidTurn} from '../dacia1300/attachments.js'
import {breakHinge} from '../dacia1300/breakProfile.js'
import {rivalPaint,lightBatch} from './rivalSkin.js'
import {compactPasses} from '../../compactPasses.js'
import {armour} from './kit.js'
import {detachable} from './loose.js'
import {fitRivalEngine} from './rivalEngine.js'
import {fitRivalHubs} from './rivalHubs.js'
import {fitExhaust} from '../exhaust.js'
import {prepareDoors} from '../doors/index.js'
import {seatedLegs} from '../doors/occupants.js'
import {mirrorHead,mirrorFoot} from '../dacia1300/mirrorMount.js'
import {roadHelmet} from '../helmet.js'
import * as logan from '../logan/seating.js'
import {steeringColumn} from '../dacia1300/seating.js'

function rollingStock(m,d,entry){
  const b=lightBatch(d.raid?'Gravel tyre and eight-spoke rim':wheelSpec(entry).finish,m)
  rivalTyre(b,m)
  battleRim(b,m,entry,true)
  b.form(g=>sizeRim(entry,g).scale(d.tyreWidth/.155,d.wheelRadius/.29,d.wheelRadius/.29))
  return b.finish()
}

// Use the same open shell as the near car. A low pitch on
// the passenger side angles the visor toward the open road book.
function helmet(b,m,s,x,y,z){
  const nav=s>0
  const tilt=nav?-.354:-.071,sn=Math.sin(tilt),cs=Math.cos(tilt)
  const at=([u,h,d])=>[x+u,y+(nav?1.145:1.168)+cs*h-sn*d,z+(nav?.018:.049)+sn*h+cs*d]
  roadHelmet(b,{paint:nav?m.slats:m.helmet,stripe:nav?m.helmet:m.red,
    trim:m.rubber,steel:m.steel,skin:m.skin,shade:m.visor},nav,at)
}

// Wheel in the seating rig: centre, radius and the fall and rake of its rim.
// The sleeves below were cut for a wheel at this height and distance.
const upright={y:1.016,z:-.195}
function wheelOf(p){
  const [,dy,dz]=p?.logan?p.driver:[0,0,0]
  const {centre:[,y,z],lean,radius:r}=p?.logan?logan.column:steeringColumn
  return {y:y-dy,z:z-dz,r,fall:r*Math.cos(lean),rake:-r*Math.sin(lean)}
}

// The driver's forearms follow the rim, the navigator's hands hold a
// folded timing card. Fold the profiles into the same mesh as the cabin.
function crew(b,m,p,s,x,y,z){
  seatedLegs(b,p,s,{cloth:m.pad,boot:m.seat},true)
  const rise=p?.logan?logan.raise:()=>0,lean=p?.logan?logan.recline:()=>0
  const at=(a,h,d)=>[x+a,y+h+rise(h),z+d+lean(h)]
  const w=wheelOf(p),onWheel=(a,h,d)=>[x+a,y+h,z+d]
  if(s<0){
    const rim=[]
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8
      rim.push(onWheel(w.r*Math.cos(a),w.y+w.fall*Math.sin(a),w.z-w.rake*Math.sin(a)))
    }
    b.line(m.seat,rim,.011,4,16,true)
    b.rod(m.steel,rim[0],rim[8],.011)
    b.cyl(m.seat,onWheel(0,w.y,w.z),.034,.046,'z',8)
  }else{
    b.box(m.seat,at(0,.902,-.198),[.25,.285,.019],0,[-.62,0,0])
    b.box(m.clear,at(0,.911,-.184),[.238,.28,.009],0,[-.62,0,0])
  }
  for(const a of [-1,1]){
    const hand=s<0?.179:.116
    const rows=[
      [.115,.958,-.033,.044],[.173,.945,-.033,.067],[.208,.841,-.03,.059],
      [.212,.795,-.053,.052],[.211,.799,-.09,.051],
      [hand+.017,s<0?.912:.853,-.142,.044],[hand,s<0?.983:.881,-.169,.033]
    ]
    // Transport each elliptical cuff around the bend in the elbow.
    // The hands stay on the wheel wherever the column stands.
    const reach=s<0?i=>T.MathUtils.smoothstep(i,1,rows.length-1):()=>0
    const path=rows.map(([dx,h,d],i)=>new T.Vector3(...at(a*dx,h,d))
      .lerp(new T.Vector3(...onWheel(a*dx,h+w.y-upright.y,d+w.z-upright.z)),reach(i)))
    const frames=path.map((centre,i)=>{
      const axis=path[Math.min(i+1,path.length-1)].clone().sub(path[Math.max(0,i-1)]).normalize()
      const right=new T.Vector3(1,0,0).addScaledVector(axis,-axis.x).normalize()
      const up=axis.clone().cross(right)
      return {centre,right,up,r:rows[i][3]}
    })
    b.grid(m.pad,7,frames,(t,{centre,right,up,r})=>
      centre.clone().addScaledVector(right,r*Math.cos(2*Math.PI*t)).addScaledVector(up,r*Math.sin(2*Math.PI*t)).toArray())
    b.blob(m.seat,s<0?onWheel(a*hand,.999+w.y-upright.y,-.183+w.z-upright.z):at(a*hand,.886,-.175),[.039,.048,.041])
  }
}

// Preserve the silhouette through the glass. Only the player needs moving
// hands and dials. End the formed floor at the axle stations. The luggage
// well and the engine compartment close off their own ends of the body.
function equipment(b,m,p,d){
  const [,y,z]=p?.driver||[0,0,0]
  const pan=p?.ims?.437:p?.pickup?.315:.244,half=d.wheelbase*.5
  const floor=[[-.516,.044],[-.438,0],[-.129,0],[-.092,.067],[.092,.067],[.129,0],[.438,0],[.516,.044]]
  b.grid(m.slats,floor,9,([x,h],t)=>{
    const z=half*(2*t-1)
    const width=1-(p?.eleven?.31:.21)*T.MathUtils.smoothstep(Math.abs(z),half-.74,half-.407)
    return [x*width,pan+h+.064*(2*t-1)**6,z]
  })
  for(const s of [-1,1]){
    b.box(m.steel,[.321*s,pan,-.015],[.061,.048,d.wheelbase-.13])
    const x=s*(p?.logan?.35-p.driver[0]:p?.eleven?.321:.353)
    const lift=h=>p?.logan?logan.raise(h):0,back=h=>p?.logan?logan.recline(h):0
    const at=(a,h,d)=>[x+a,h+y+lift(h),z+d+back(h)]
    b.blob(m.seat,at(0,.871,-.057),[.216,.285+lift(1.156)*.5,.156])
    helmet(b,m,s,x,y+lift(1.17),z+back(1.17))
    b.rod(m.stripe,at(-.113,.819,-.162),at(-.092,1.012,-.102),.024)
    crew(b,m,p,s,x,y,z)
    const mirror=b.doors?.get(s,0)??b
    const base=mirrorFoot(p,s,m.family)
    if(!p?.logan)mirror.blob(m.rubber,base.toArray(),[.019,.027,.046])
    mirrorHead(mirror,m,p,s,base,true)
  }
}

function hinge(part,x,y,z){
  const pin=new T.Group()
  pin.position.set(x,y,z)
  part.position.copy(pin.position).negate()
  pin.add(part)
  return pin
}

export const rivalExterior=whole(rivalSteps)
export function* rivalSteps(entry,d){
  const root=new T.Group(),m=rivalPaint(entry,d.wheelbase*.5),p=shellFor(entry)
  root.name=entry.model+' • '+entry.name+' #'+entry.number
  const body=lightBatch('Rival coachwork',m),skin=lightBatch('Bonnet skin',m)
  const trunk=lightBatch(p?.pickup?'Papuc tailgate':p?.eleven?'Engine cover':m.estate?'Break tailgate':'Boot lid',m)
  const front=lightBatch('Front bumper assembly',m),rear=lightBatch('Rear bumper assembly',m)
  const doors=prepareDoors(body,m,p,lightBatch)
  if(p?.ims)muscel(body,m,p,skin,front,rear,trunk,entry)
  else if(p?.logan){
    yield* loganSteps({body,skin,trunk,front,rear},m,p,entry)
    passengerRoom(body,m,entry)
    yield
  }else if(p){
    sheet(body,m,p,skin,trunk)
    yield
    glazing(body,m,p)
    yield
    fittingsFor(body,m,p,skin,front,rear,trunk,entry)
    yield
    passengerCell(body,m,p)
  }else{
    buildBody(body,m,skin,trunk)
    yield
    buildTrim(body,m,skin,front,rear,trunk)
  }
  yield
  equipment(body,m,p,d)
  yield
  const panels=[body,skin,trunk,front,rear].map(b=>b.finish())
  yield
  panels.push(...doors.finish())
  yield
  const [shell,lid,boot,fore,aft]=panels
  for(const part of panels)part.traverse(panelWarp(p,m.estate))
  yield
  const dents=pressParts(panels.flatMap(g=>g.children),1,entry)
  yield
  doors.mount(shell)
  const bonnet=p?.bonnetHinge?hinge(lid,0,p.bonnetHinge[1],p.bonnetHinge[0]):hinge(lid,0,p?.bonnet[3]??.776,p?.bonnet[2]??-1.964)
  const hatch=hinge(boot,...(p?[0,p.boot[2],p.boot[1]]:m.estate?breakHinge:[0,.912,1.493]))
  shell.add(fore,aft,hatch,bonnet)
  yield
  const kit=armour(entry,p,m,shell,fore,aft,lid,boot,lightBatch)
  yield
  const engine=fitRivalEngine(shell,m,p,d)
  yield
  const exhaust=fitExhaust(shell,entry,{m,lightBatch})
  yield
  const {min,max}=new T.Box3().setFromObject(shell)
  root.userData.shutterBounds=new T.Vector4(Math.max(-min.x,max.x)+.071,
    max.y+.14,min.z-.084,max.z+.084)
  const suspension=new T.Group()
  suspension.name='Sprung chassis'
  suspension.add(shell)
  shell.position.y=-.442
  root.add(suspension)

  const rim=rollingStock(m,d,entry),wheels=[]
  yield
  const cargo=m.estate?rivalCargo(shell,lightBatch,m,rim):null
  for(const s of [-1,1])for(const end of [-1,1]){
    const hub=new T.Group(),rolling=rim.clone()
    hub.add(rolling)
    root.add(hub)
    wheels.push({s,end,hub,rolling})
  }
  const moveAxles=fitRivalHubs(wheels,shell,entry,m,d)
  yield
  const damage=detachable(root,{fore,aft,lid,boot,kit,wheelNodes:wheels.map(w=>w.rolling)},update,m.scraps)
  yield
  const surfaces=new Set(),resources=new Set([m.depth,...m.scraps.values()])
  root.traverse(o=>{
    if(!o.geometry)return
    if(o.castShadow)o.customDepthMaterial=m.depth
    resources.add(o.geometry);resources.add(o.material)
    if(o.material.map)resources.add(o.material.map)
    if(o.geometry.userData.distant!=null){
      surfaces.add(o.geometry)
      compactPasses(o)
    }
  })
  let far=false
  function update(view={},_reflected=false,distance=0){
    const c=view.condition
    // Both thresholds lie past the fitting fade. Keep the shadow caster
    // alive throughout: it is culled against the light, not the chase camera.
    if(far?distance<50:distance>55){
      far=!far
      for(const g of surfaces)g.setDrawRange(far?g.userData.near:0,far?g.userData.distant:g.userData.near)
    }
    m.updateLighting(view,distance)
    const fade=view.exitFade||0
    m.updateGlass(c)
    m.windows.opacity=.43*(1-fade)
    doors.beforeDents(c)
    dents(c)
    doors.update(c)
    engine(view)
    exhaust(view)
    damage.update(view,_reflected,distance)
    fittings(fore,aft,c)
    bonnet.rotation.x=lidTurn(p)*(c?.lid||0)
    hatch.rotation.x=(p?.pickup?1:-1)*(c?.trunk||0)
    if(cargo)cargo.visible=!boot.visible||hatch.rotation.x<-.008
    suspension.rotation.set(view.pitch||0,0,-(view.roll||0))
    suspension.position.y=.442+(view.heave||0)
    for(let i=0;i<4;i++){
      const {s,end,hub,rolling}=wheels[i]
      const damage=c?.corners?.[i]
      hub.position.set(s*(d.track*.5-inset(damage)),d.wheelRadius+(view.wheelDrop?.[i]||0),
        d.wheelbase*.5*end+(damage?.setback||0))
      hub.rotation.y=(s<0?Math.PI:0)-(view.wheelSteer?.[i]??(end<0?view.steer||0:0))
      const tyre=view.tyres?.[i],phase=view.wheelSpin?.[i]??view.spin??0
      hub.rotation.z=s*(tyre?.camber||tyre?.bent||damage?.bend||0)+.046*(damage?.rim||0)*Math.sin(phase)
      rolling.rotation.x=-s*phase
    }
    moveAxles()
  }
  update()
  return {root,update,outlet:exhaust.outlet,setFinish:m.setFinish,loose:damage.loose,dispose(){
    damage.loose.clear().removeFromParent()
    root.removeFromParent()
    for(const obj of resources)obj.dispose()
    resources.clear()
  }}
}
