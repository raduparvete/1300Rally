import * as T from 'three'
import {batch} from '../dacia1300/extSurface.js'
import {estate,saloon,windscreen} from '../dacia1300/extBody.js'
import {bucket} from '../raid/cell.js'
import {maxiFurniture,barePaint} from '../wild/maxi/room.js'
import {bareCabin} from '../wild/stance.js'
import {PrintSheet,dye,thinFromAfar,upholstery,weave} from './weave.js'
import {columnFrom,dashboardFrom} from './dash.js'
import {bench,frontSeat,hides,tunnel,visors} from './seats.js'
import {frontFootwell} from './footwell.js'
import {steeringColumn} from '../dacia1300/seating.js'

// The cabin as it is seen from outside: through the glass, or past an open
// door. Dash, dials, column and seat covers are those of the driver's view.
// Hard points follow each body's own seating rig and windscreen.
const column=new T.Vector3(...steeringColumn.centre)

// Finishes of the outer body, for the parts that both the raid's cell and
// the rivals build with the same code.
const raidTrim={
  rubber:dye(0x101212,.64,.03),seat:dye(0x222020,.49),red:dye(0x9e2015,.55),trim:dye(0xc7c5c0,.29,.76),
  grille:dye(0x090a0a,.88),steel:dye(0x393e40,.35,.58)
}

function furnish(entry,p){
  const {family}=entry||{},raid=!!entry?.raid,rally=!entry?.roadTrim,maxi=bareCabin(entry)
  const b=batch('Cabin',0,true),sheet=new PrintSheet(1024,entry?.militie?1024:768)
  const [dx,dy,dz]=p?.driver||[0,0,0],eleven=family==='eleven',pickup=family==='pickup'
  const pane=p?.windscreen||windscreen,scale=eleven?.935:1
  const floor=pickup?.418:p?.354:.351
  const k=hides(entry?.cn4?'cn4':family,raid)
  dashboardFrom(b,sheet,{family,raid,maxi,lup:entry?.wild==='lup',works:entry?.works,gordini:entry?.gordini,militie:entry?.militie,cn4:entry?.cn4},u=>pane(-1,u,0),scale)
  const centre=column.clone().multiply(new T.Vector3(scale,1,1)).add(new T.Vector3(dx,dy,dz))
  const wall=pickup?-.835:eleven?-.685:family==='sport'?-.552:-.645
  columnFrom(b,sheet,family,raid||maxi,centre,steeringColumn.lean,centre.z-pane(-1,0,0)[2]-.302,wall,!!entry?.cn4)
  if(maxi)maxiFurniture(b,[dx,dy,dz],floor,maxi,pickup?.4:.47)
  else for(const s of [-1,1]){
    const x=dx+s*.35*scale
    if(raid)bucket(b,raidTrim,dye(0x302f2e,.7),x,dy,dz)
    else frontSeat(b,k,x,[dy,dz],{floor,rally,headrest:rally||family==='sport'||pickup,width:scale})
  }
  if(!pickup&&!maxi){
    const half=eleven?.585:family==='sport'?.6:.636
    bench(b,k,eleven?{half,front:.3,foot:.635,top:.925,shelf:.765,seat:.555,deep:.37}:
      family==='sport'?{half,front:.36,foot:.73,top:.925,shelf:.9,seat:.565,deep:.39}:
        entry?.estate?{half,front:.46,foot:.8,top:.93,shelf:.9,seat:.553}:
          {half,front:.5,foot:.87,top:.945,shelf:1.05,seat:.553})
  }
  if(!maxi)tunnel(b,k,{y:dy,z:dz,floor,rear:pickup?.4:eleven?.34:family==='sport'?.38:.52,raid,four:pickup,late:entry?.cn4})
  frontFootwell(b,p||(entry?.estate?estate:saloon),p,{floor,wall,bare:maxi&&barePaint,shafts:entry?.wild==='lup'})
  if(!raid&&!maxi)visors(b,pane)
  return {geometry:weave(b,floor),print:sheet.finish()}
}

// The room is the same for every colour of a car, so keep it. Dents are
// pressed into a copy.
const rooms=new Map(),cloth=upholstery()
export function outsideCabin(entry,p){
  const key=[entry?.family,entry?.wild,entry?.estate,entry?.raid,!entry?.roadTrim,entry?.works,entry?.gordini,entry?.militie,entry?.cn4&&'cn4'].map(v=>v||'').join('|')
  if(!rooms.has(key))rooms.set(key,furnish(entry,p))
  const {geometry,print}=rooms.get(key)
  const meshes=[new T.Mesh(geometry.clone(),cloth),new T.Mesh(print.geometry.clone(),print.material)]
  for(const o of meshes){
    o.name=o.material.name
    o.receiveShadow=true
  }
  thinFromAfar(meshes[0])
  return meshes
}
