import {roadHelmet} from '../helmet.js'
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {batch,clamp,smooth,seq,tau,pi,mix} from './extSurface.js'
import {steeringRatio} from '../../physics.js'
import {steeringColumn} from './seating.js'
import {gate,steeringGrip,hydraulicAngle} from './movements.js'
import {seatedLegs} from '../doors/occupants.js'
import * as logan from '../logan/seating.js'
import {steeringWheel,tones} from '../logan/interior.js'
import {raceWheel} from '../logan/rallyCabin.js'
import {wheelGeometry} from '../cabins/dash.js'
import {thinFromAfar} from '../cabins/weave.js'
import {boards,officerHead,plainTorso,tones as patrol,tunicTrim} from '../militie/uniform.js'

const V=T.Vector3,up=new V(0,1,0),right=new V(1,0,0)
const center=new V(...steeringColumn.centre)
// Half the distance between the seats, and with it the steering column.
const seatOf=shape=>shape?.logan?.35-shape.driver[0]:.35
const {lean:tilt,radius}=steeringColumn
// Column, controls and reach in the seating rig. The Logan has its own.
const hands={column:center,tilt,radius,upper:.269,lower:.253,
  shift:new V(0,.817,-.099),brake:new V(-.056,.733,.004),raise:()=>0,recline:()=>0}
function reachOf(shape){
  if(!shape?.logan)return hands
  const [,y,z]=shape.driver,local=([a,b,c])=>new V(a,b-y,c-z)
  return {column:local(logan.column.centre),tilt:logan.column.lean,radius:logan.column.radius,
    upper:logan.arms[0],lower:logan.arms[1],shift:local(logan.knob),brake:local(logan.brakeGrip),
    raise:logan.raise,recline:logan.recline}
}
const ecru=0xe5ddd0,red=0x9e2015,black=0x0d0e10
const palettes=new Map()

// Each moving limb has one draw. Keep the material response of rivets,
// leather, cloth and lacquer distinct, even behind reflective glass.
function dye(color,roughness=.74,metalness=0){
  const key=color+' '+roughness+' '+metalness
  if(!palettes.has(key))palettes.set(key,new T.MeshStandardMaterial({color,roughness,metalness}))
  return palettes.get(key)
}
function combine(b,mat){
  const parts=b.finish(),all=[]
  for(const item of parts.children){
    const m=item.material,g=item.geometry
    const n=g.attributes.position.count
    const dye=new T.BufferAttribute(new Float32Array(3*n),3)
    const surface=new T.BufferAttribute(new Float32Array(2*n),2)
    for(let i=0;i<n;i++){
      dye.setXYZ(i,m.color.r,m.color.g,m.color.b)
      surface.setXY(i,m.roughness,m.metalness)
    }
    g.setAttribute('color',dye)
    g.setAttribute('uv',surface)
    all.push(g)
  }
  const geo=mergeGeometries(all)
  for(const g of all)g.dispose()
  const o=new T.Mesh(geo,mat)
  o.name=parts.name
  o.receiveShadow=true
  return o
}

function cloth(){
  const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,envMapIntensity:.51})
  mat.defines={USE_UV:1}
  mat.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=vUv.x;')
      .replace('#include <metalnessmap_fragment>','float metalnessFactor=vUv.y;')
      .replace('#include <opaque_fragment>',`
        float light=mix(.81,.64,smoothstep(.35,.8,vUv.x));
        outgoingLight*=light;
        #include <opaque_fragment>
      `)
  }
  mat.customProgramCacheKey=()=>'Cabin cloth and enamel'
  return mat
}

const leather=dye(black,.48),buckle=dye(0x9d9a8b,.31,.79),tape=dye(0x373231,.67)
function helmet(co,mat){
  const b=batch(co?'Navigator helmet':'Driver helmet')
  roadHelmet(b,{
    paint:dye(co?0x253d60:0xece4d0,.32),stripe:dye(co?ecru:red,.35),
    trim:leather,steel:buckle,skin:dye(co?0xb27b58:0xb38266),shade:dye(0x282424,.36)
  },co,undefined,true)
  return combine(b,mat)
}

// Officers of the patrol car: caps, open tunics and bare hands.
function uniformDyes(co){
  return {cloth:dye(patrol.cloth,.86),white:dye(patrol.white,.66),band:dye(patrol.band,.78),peak:dye(patrol.peak,.2),
    gold:dye(patrol.gold,.36,.72),pale:dye(0xcdb479,.55,.35),shirt:dye(patrol.shirt,.8),tie:dye(patrol.tie,.8),
    skin:dye(patrol.skin[+co],.66),hair:dye(patrol.hair[+co],.92),lips:dye(patrol.lips,.7),eye:dye(patrol.eye,.4),shade:dye(0x2a201c,.8)}
}
function officer(co,mat){
  const b=batch(co?'Navigator cap':'Driver cap')
  officerHead(b,uniformDyes(co),co,false)
  return combine(b,mat)
}
// The seated torso hangs from the same neck as the head above it.
function tunics(b,seat){
  for(const s of [-1,1]){
    const part=batch('Tunic'),f=uniformDyes(s>0)
    plainTorso(part,f,false)
    tunicTrim(part,f,false)
    boards(part,f,[.134,-.139,.079],.33)
    for(const side of [-1,1])part.blob(f.cloth,[side*.156,-.196,.062],[.067,.054,.07],[.03,0,side*.42],14)
    for(const o of part.finish().children)b.add(o.material,o.geometry.translate(s*seat,1.176,.006))
  }
}

function suits(mat,shape,uniform){
  const b=batch('Harnesses and road book'),strap=dye(0xaa2116,.65),seat=seatOf(shape),off=seat-.35
  for(const s of [-1,1]){
    const x=seat*s
    const cloth=uniform?uniformDyes(s>0).cloth:dye(s>0?0x2a3644:0x353c44)
    seatedLegs(b,shape,s,{cloth,boot:leather,welt:tape,stripe:uniform?dye(patrol.band,.78):dye(ecru)})
    if(uniform)continue
    const heights=[[.682,.166,.126,.048],[.745,.179,.124,.044],[.91,.191,.132,.066],
      [.993,.205,.117,.075],[1.028,.187,.109,.081],[1.048,.135,.091,.088],[1.061,.071,.066,.094]]
    b.grid(cloth,seq(20,0,tau),heights.map((_,i)=>i),(a,i)=>{
      const [y,w,r,z]=heights[i]
      return [x+Math.sin(a)*w,y,z+Math.cos(a)*r]
    })
    b.cyl(leather,[x,1.069,.074],.073,.118,'y',18,.08)
    b.cyl(dye(ecru),[x,1.054,.082],.077,.019,'y',18,.085)
    for(const side of [-1,1]){
      const arm=x+side*.176
      b.blob(cloth,[arm,.994,.066],[.068,.06,.073],[.03,0,side*.4],13)
      const route=[[.109,1.042,.305],[.097,1.061,.145],[.095,1.061,.063],[.098,1.045,-.012],
        [.096,.979,-.06],[.074,.89,-.075],[.052,.784,-.068],[.028,.735,-.069]]
      b.grid(strap,2,route.map((_,i)=>i),(u,i)=>{
        const [offset,y,z]=route[i]
        return [x+offset*side+(u-.5)*.047,y,z]
      })
      b.box(buckle,[x+side*.077,.91,-.071],[.055,.052,.016],.004,[0,0,-.14*side])
      b.box(strap,[x+side*.077,.91,-.082],[.042,.03,.004])
    }
    b.cyl(buckle,[x,.736,-.069],.032,.027,'z',14)
    b.cyl(leather,[x,.736,-.085],.021,.009,'z',12)
  }
  if(uniform)tunics(b,seat)
  b.box(dye(0x494740),[.343+off,.912,-.183],[.254,.306,.02],.006,[-.62,0,0])
  b.box(dye(0xe4ddbb),[.343+off,.921,-.172],[.242,.288,.012],.003,[-.62,0,0])
  for(let j=0;j<12;j++){
    const t=j*.021-.113
    b.box(tape,[.333+off,.923+t*.814,-.163-t*.581],[j%3===0?.146:.195,.003,.003])
    b.cyl(buckle,[.224+off,.923+t*.814,-.163-t*.581],.007,.019,'x',8)
  }
  for(const s of [-1,1]){
    const elbow=[seat+s*.217,.807,.041]
    const hand=[seat-.007+s*.118,.889,-.147]
    b.line(uniform?dye(patrol.cloth,.86):dye(0x2a3644),[[seat+s*.171,1.014-(uniform?.026:0),.06],elbow,hand],.052,9,18)
    b.blob(uniform?uniformDyes(true).skin:leather,hand,[.042,.052,.031],[-.45,.12,0])
  }
  if(shape?.logan)b.form(logan.sit)
  return combine(b,mat)
}

function rim(mat,raid,shape,cup,late){
  const b=batch('Steering rim')
  if(cup){
    raceWheel(b,{rim:dye(0x1c1d1f,.84),dark:dye(0x26282b,.42),trim:dye(0x97999c,.36,.4),yellow:dye(0xd9a21a,.6)},1)
    return combine(b,mat)
  }
  if(shape?.logan&&!raid){
    const finish=k=>dye(tones[k],.6)
    steeringWheel(b,{rim:finish('rim'),pad:finish('pad'),dark:finish('dark')},1)
    return combine(b,mat)
  }
  // The rim, spokes and horn of the driver's view.
  const wheel=new T.Mesh(wheelGeometry(shape?.logan?undefined:familyOf(shape),raid,late),mat)
  wheel.name='Steering rim'
  wheel.receiveShadow=true
  return thinFromAfar(wheel)
}
const familyOf=p=>p?.eleven?'eleven':p?.sport?'sport':p?.pickup?'pickup':undefined

// Feed the wheel between the hands on long lock. Their release phases
// alternate so one hand always has purchase, including when unwinding.
const feed={}
export function grip(angle,side,hand,otherHand,rate,at=hands){
  const {free,polar}=steeringGrip(angle,side,feed,otherHand,rate)
  const r=at.radius+.015*free
  hand.set(r*Math.cos(polar),r*Math.sin(polar),.037*free).applyAxisAngle(right,at.tilt).add(at.column)
  return free
}

// Two segment elbow solve with a pole on the door or next to the lever.
// Orient each tapered sleeve from its shoulder down its own long axis.
function sleeve(side,upper,mat,uniform){
  const b=batch((side<0?'Left ':'Right ')+(upper?'sleeve':'forearm'))
  const cotton=uniform?dye(patrol.cloth,.86):dye(0x2d3747)
  const r=upper?.052:.044
  const stripes=uniform?upper?[]:[[.86,patrol.band,.012],[.985,patrol.shirt,.045]]:upper?[[.124,ecru,.117],[.198,red,.012]]:[[.94,red,.109]]
  const rows=upper?[[0,1.08],[.14,1.11],[.31,1.035],[.53,.929],[.78,1.02],[.88,.93],[1,.85]]:
    [[0,1.07],[.13,1.04],[.29,1.09],[.43,.97],[.48,1.03],[.63,.93],[.76,.92],[.92,.74],[1,.72]]
  b.grid(cotton,seq(12,0,tau),rows.map((_,i)=>i),(a,i)=>{
    const [y,scale]=rows[i],fold=.94+.085*Math.sin(a*4+7*y)+.037*Math.sin(a*5-15*y)
    return [Math.sin(a)*r*scale*fold,y,Math.cos(a)*r*scale]
  })
  for(const [t,col,size] of stripes)b.cyl(dye(col),[0,t,0],r*(upper?1.12:.9),size,'y',14)
  if(upper)b.blob(cotton,[0,.99,0],[.052,.23,.053])

  return combine(b,mat)
}

function bareHand(side,mat){
  const b=batch(side<0?'Left hand':'Right hand'),skin=uniformDyes(false).skin
  b.blob(skin,[0,0,.017],[.031,.046,.021],null,14)
  b.line(skin,[[-side*.012,-.028,.021],[-side*.034,-.01,.013],[-side*.03,.01,-.008]],.0105,7,9)
  for(let i=0;i<4;i++){
    const y=.03-.0175*i
    b.line(skin,[[.01*side,y,.026],[.025*side,y,.012],[.015*side,y,-.019],[-.007*side,y,-.02]],.0084,7,10)
  }
  return combine(b,mat)
}
function glove(side,mat){
  const b=batch(side<0?'Left glove':'Right glove')
  b.blob(dye(red),[0,0,.019],[.035,.051,.028],null,14)
  b.blob(tape,[0,0,.04],[.028,.036,.009])
  b.box(dye(ecru),[0,-.013,.051],[.032,.006,.003])
  b.line(dye(red),[[-side*.015,-.029,.023],[-side*.037,-.009,.013],[-side*.033,.008,-.01]],.014,7,9)
  for(let i=0;i<4;i++){
    const y=.032-.018*i
    b.line(leather,[[.012*side,y,.029],[.028*side,y,.013],[.017*side,y,-.021],[-.008*side,y,-.022]],.0095,6,9)
  }
  return combine(b,mat)
}

function competitionBrake(mat){
  const b=batch('Hydraulic brake')
  b.box(buckle,[0,.134,0],[.026,.268,.027],.005)
  b.cyl(leather,[0,.313,0],.02,.148,'y',14)
  b.cyl(dye(red),[0,.385,0],.021,.014,'y',14)
  const lever=combine(b,mat)
  lever.position.set(-.034,.529,.03)
  return lever
}

function arm(parent,side,mat,seat,at,uniform){
  const upper=sleeve(side,true,mat,uniform),lower=sleeve(side,false,mat,uniform),palm=(uniform?bareHand:glove)(side,mat)
  parent.add(upper,lower,palm)
  const shoulder=new V(.186*side-seat,.996+at.raise(.996),.069+at.recline(.996))
  const elbow=new V(),axis=new V(),hand=new V(),end=new V(),vector=new V()
  const stick=new V(),{column,tilt,upper:long,lower:short}=at
  function place(o,a,b){
    vector.subVectors(b,a)
    o.position.copy(a)
    o.scale.y=vector.length()
    o.quaternion.setFromUnitVectors(up,vector.normalize())
  }
  return (angle,motion)=>{
    const loose=grip(angle,side,hand,Math.max(motion.change,motion.brake),motion.rate,at)
    const lever=side>0?Math.max(motion.change,motion.brake):0
    if(lever>0){
      stick.copy(at.shift)
      stick.x+=motion.horizontal*.028
      stick.z+=motion.longitudinal*.032
      hand.lerp(stick,motion.change)
      if(motion.lever){
        stick.set(0,.315,0).applyQuaternion(motion.lever.quaternion).add(motion.lever.position)
      }else stick.copy(at.brake)
      hand.lerp(stick,motion.brake)
    }
    const polar=Math.atan2(hand.y-column.y,side*(hand.x-column.x))
    palm.position.copy(hand)
    palm.rotation.set(tilt*(1-lever),-side*(.21*loose+lever*.99),side*polar*(1-lever),'XZY')
    end.copy(hand)
    end.x+=side*.019
    end.y-=.036
    end.z+=.039
    axis.subVectors(end,shoulder)
    const reach=axis.length()
    axis.normalize()
    const mid=.5*(reach+(long**2-short**2)/Math.max(reach,.01))
    const depth=Math.sqrt(Math.max(.0001,long**2-mid*mid))
    elbow.set(side*.28,-1,.37)
    elbow.addScaledVector(axis,-elbow.dot(axis)).normalize().multiplyScalar(depth)
    elbow.add(shoulder).addScaledVector(axis,mid)
    place(upper,shoulder,elbow)
    place(lower,elbow,end)
  }
}

export function fitCrew(shell,raid=false,shape=null,cup=false,uniform=false,late=false){
  const mat=cloth(),seat=seatOf(shape),at=reachOf(shape)
  const crew=new T.Group(),column=new T.Group(),wheel=rim(mat,raid,shape,cup,late)
  crew.name='Rally crew'
  column.name='Column axis'
  column.position.copy(at.column)
  column.rotation.x=at.tilt
  column.add(wheel)
  const heads=[false,true].map(co=>(uniform?officer:helmet)(co,mat))
  crew.add(suits(mat,shape,uniform),...heads)
  const arms=[-1,1].map(s=>arm(crew,s,mat,seat,at,uniform))
  const tall=at.raise(1.174),back=at.recline(1.174)
  shell.add(column,crew)
  const motion={}
  if(raid){
    motion.lever=competitionBrake(mat)
    shell.add(motion.lever)
  }
  return view=>{
    const {steer=0,steeringAngle=steer*steeringRatio,
      time=0,speed=0,roll=0,pitch=0,heave=0,lift=0,lateral=0,forward=0,shakeSpeed=0,
      turnRate=0,occupied=true}=view
    crew.visible=occupied
    wheel.rotation.z=-steeringAngle
    if(motion.lever||occupied)gate(view,motion)
    if(motion.lever)motion.lever.rotation.x=hydraulicAngle(motion.brake)
    if(!occupied)return
    for(const apply of arms)apply(steeringAngle,motion)
    const lean=T.MathUtils.clamp(lateral*.0039+roll*.17,-.038,.038)
    const nod=T.MathUtils.clamp(forward*.0033,-.03,.024)
    const bounce=T.MathUtils.clamp(.012*shakeSpeed+.53*(heave-lift),-.013,.016)
    const look=T.MathUtils.clamp(steer*.68+turnRate*.19,-.49,.49)
    const reading=smooth((Math.sin(time*1.98+.46)+.34)*1.32)*(1-.66*smooth(Math.abs(turnRate)))
    const glance=.025*Math.sin(time*2.7)*clamp(speed/20)
    const driver=heads[0],nav=heads[1]
    driver.position.set(-seat-lean,1.174+tall-bounce,.058+back+nod)
    driver.rotation.set(-.074+pitch*.7+nod,-look+glance,lean*2.4,'YXZ')
    nav.position.set(seat-lean*.77,1.17+tall-bounce*.78-reading*.012,.069+back+nod-.043*reading)
    nav.rotation.set(-.08-.53*reading+pitch,.07-.24*look+.038*Math.cos(time*2),lean*1.69,'YXZ')
  }
}
