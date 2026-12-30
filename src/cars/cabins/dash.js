import * as T from 'three'
import {canvasMap,seeded} from '../dacia1300/cabParts.js'
import {column,dashboard,fitWheel,steering} from '../dacia1300/cabFittings.js'
import {makeInstruments} from '../dacia1300/cabDials.js'
import {driverStation} from '../coachworks/dashboard.js'
import {maxiDash} from '../wild/maxi/dash.js'
import {radioSet} from '../militie/radio.js'
import {tripComputer} from '../raid/cabin.js'
import {lateMaterials,lateStation} from '../cn4/cabin.js'
import {dye,transfer,weave} from './weave.js'
import {columnCowl} from './cowl.js'
import {batch,seq,tau} from '../dacia1300/extSurface.js'

// The finishes of the driver's view, without the woven grain that can only
// be seen from the seat.
function finishes(){
  return {
    black:dye(0x111216,.62,.05),seam:dye(0x07080a,.86),padded:dye(0x2c2e32,.58,.03),
    bakelite:dye(0x1b1b1c,.285,.09),rubber:dye(0x222328,.8),metal:dye(0xbcbab4,.38,.52),
    bright:dye(0xe4e0d3,.22,.82),graphite:dye(0x48494a,.39,.53),headliner:dye(0x8e8370,.93),
    paint:dye(0xc5c1b6,.295,.18),lacquer:dye(0xcf211a,.245,.13),ivory:dye(0xf8ecd4,.6),red:dye(0xee5031,.6),
    aluminium:dye(0xb9b8b4,.42,.42),veneer:veneer()
  }
}
function veneer(){
  const map=canvasMap(512,64,(c,w,h)=>{
    const rand=seeded(1108)
    c.fillStyle='#8a6038'
    c.fillRect(0,0,w,h)
    for(let i=0;i<460;i++){
      c.fillStyle=rand()<.5?'rgba(52,29,12,.2)':'rgba(205,156,98,.16)'
      c.fillRect(rand()*w-90,rand()*h,60+rand()*220,.6+rand()*1.7)
    }
  })
  return new T.MeshStandardMaterial({map,roughness:.48,metalness:.08})
}

// The driver's view is stretched in depth to suit its lens. The dash keeps
// its own size here and stands against the base of the real windscreen.
const width=.335,reach=.885
export function dashboardFrom(b,sheet,{family,raid,maxi,lup,works,gordini,militie,cn4},base,narrow=1){
  const m=finishes(),fixed=new T.Group(),live=new T.Group()
  if(cn4)lateMaterials(m)
  const set=maxi?maxiDash(fixed,live,m,maxi):cn4?lateStation(fixed,live,m):family?driverStation(fixed,live,m,family,raid):
    (dashboard(fixed,m,false),makeInstruments(fixed,live,m,column,-.252,-.769,-.285,works,gordini,lup))
  set(0,0,0,0,0,0,false,false,31,{})
  if(maxi)tripComputer(fixed,m)({})
  if(militie)radioSet(fixed,m)
  const [,y,z]=base(0),corner=base(1)
  const place=new T.Matrix4().makeTranslation(0,y+.155,z+1.059)
    .scale(new T.Vector3(reach*narrow,1,1)).multiply(new T.Matrix4().makeTranslation(-width,0,0))
  // The ends draw in towards the foot of the screen, behind the pillars, and
  // whatever lies ahead of the glass stays below the scuttle.
  const shape=(x,y,z)=>{
    const t=Math.max(0,Math.min(1,(z-corner[2])/.12)),limit=Math.abs(corner[0])-.05+.042*t*t*(3-2*t)
    const across=Math.max(-limit,Math.min(limit,x)),[,edge,foot]=base(across/Math.abs(corner[0]))
    return [across,z<foot+.03?Math.min(y,edge-.014-.2*Math.max(0,foot-z)):y,z]
  }
  for(const root of [fixed,live])transfer(b,sheet,root,place,shape)
}

// Stalks and ignition lock stay with the column while the rim turns. The
// bare shaft runs on from the cowl to the wall in front of the pedals.
export function columnFrom(b,sheet,family,raid,centre,tilt,gap,wall,late){
  const root=new T.Group(),fixed=new T.Group(),m=finishes()
  if(late)lateMaterials(m)
  const {wheel}=steering(root,fixed,m,family,raid,false,late)
  root.updateMatrixWorld(true)
  const place=new T.Matrix4().makeRotationX(tilt).setPosition(centre)
  transfer(b,sheet,fixed,place.clone().multiply(wheel.matrixWorld.clone().invert()))
  const point=new T.Vector3(),at=p=>point.set(...p).applyMatrix4(place).toArray()
  const depth=gap/Math.cos(tilt),{rows,ring,seam,screws}=columnCowl(late?'sport':family,depth)
  const plastic=dye(0x1c1c1e,.44,.04),joint=dye(0x09090a,.8)
  b.grid(plastic,seq(32,0,tau),rows,(a,row)=>at(ring(row,a)))
  for(const a of [0,Math.PI])b.line(joint,seam(a).map(at),.0017,4,18)
  for(const p of screws)b.cyl(joint,at(p),.0055,.012,[tilt,0,0],10)
  const reach=(centre.z-wall)/Math.cos(tilt)
  b.rod(dye(0x3c3e40,.4,.6),at([0,-.02,-depth]),at([0,-.02,-reach]),.0135,10)
}

const rims=new Map()
export function wheelGeometry(family,raid,late){
  const key=(family||(late?'cn4':'saloon'))+!!raid
  if(!rims.has(key)){
    const wheel=new T.Group(),b=batch('Steering rim',0,true)
    fitWheel(wheel,finishes(),family,raid,late)
    transfer(b,null,wheel,new T.Matrix4())
    // The printed shield becomes blue enamel with a pale chief.
    const face=raid?.0302:family==='sport'?.0272:family==='eleven'?.0272:.0262
    if(!late&&(family!=='pickup'||raid)){
      b.cyl(dye(0x174d65,.22,.1),[0,0,face],.0135,.0008,'z',20)
      b.box(dye(0xdedfca,.3,.1),[0,.0056,face+.0005],[.0172,.0048,.0006])
    }
    rims.set(key,weave(b))
  }
  return rims.get(key).clone()
}
