import {assetBytes} from '../assetBytes.js'
import * as T from 'three'
import {Instances,random,color,TAU} from './core.js'
import {readStones,looseMesh} from './stone.js'
import {axes} from './farmhouse.js'
import {atGate} from './marisel.js'
import {receiveLamps} from './lamps.js'
import {makeSmoke} from './smoke.js'

let library
export async function yardLibrary(){
  if(!library){
    library=readStones(await assetBytes('/topography/yard.bin','Missing courtyard objects'))
  }
  return library
}

function frame(w,p,heading){
  const y=w.ground(p.x,p.z)
  return axes(w.details,{x:p.x,z:p.z,y,heading,cos:Math.cos(heading),sin:Math.sin(heading)})
}

function windlass(w,p,place){
  const g=frame(w,p,p.heading)
  const {box,face,beam,at}=g
  const pine=0x5b3e2d,old=0x816046,iron=0x292621
  w.course?.box(at(0,-.55,0),1.46,1.21,1.45,p.heading,'stone')
  // Dry-stone curb, lipped coping, a pair of crutches, crank and rope.
  box(0,.08,0,1.24,1.25,1.21,0x696256)
  box(0,.73,0,1.16,.11,1.12,0x24211c)
  for(const k of [-1,1]){
    box(0,.796,k*.538,1.445,.164,.292,old)
    box(k*.578,.796,0,.293,.165,.79,old)
    box(k*.735,1.217,0,.143,2.81,.173,pine)
    box(k*.735,1.667,0,.18,.262,.241,iron)
    box(k*.735,2.301,0,.135,.142,1.431,old)
    for(const j of [-1,1]){
      beam([k*.735,1.947,0],[k*.735,2.32,j*.474],.078,.075,pine)
      beam([k*.735,2.81,0],[k*.735,2.21,j*.812],.112,.103,pine)
    }
    face([-1.07,2.203,k*.894],[1.07,2.203,k*.894],[1.07,2.88,0],[-1.07,2.88,0],0x595049)
    box(0,2.16,k*.882,2.143,.106,.08,pine)
  }
  box(0,2.87,0,2.198,.115,.149,old)
  box(0,1.66,0,1.92,.133,.137,old)
  box(.946,1.53,0,.064,.34,.052,iron)
  box(1.054,1.389,0,.267,.059,.058,old)
  for(let i=0;i<7;i++)box(.148-i*.03,1.66,0,.025,.165,.165,0xa48b5e)
  beam([-.042,1.66,.08],[-.045,.76,.08],.021,.021,0xb1986f)
  place(1,at(-.32,.865,.49),p.heading+.23,.92,1.16)
}

// The scans have individual bounding boxes in millimetres. Vertical
// placement is measured from the base, even on steps and well copings.
export function makeYards(w){
  if(w.lampUniforms)makeSmoke(w)
  const batches=[]
  if(w.yards){
    const map=w.texture('/ground/courtyard.ktx2')
    const mat=new T.MeshLambertMaterial({map,side:T.DoubleSide,alphaTest:.32,
      vertexColors:true,alphaToCoverage:true})
    mat.name='Courtyard objects'
    mat.onBeforeCompile=shader=>receiveLamps(shader,w,1.24)
    const free={...w,hamlet:null}
    for(const scan of w.yards)batches.push(new Instances(free,looseMesh(scan),mat,94,83,true))
  }
  function place(id,q,yaw,size,light=1){
    const mesh=w.yards?.[id]
    if(!mesh)return
    const [x,y,z]=mesh.extent.map(v=>v*size/2000)
    batches[id].add(q.x,q.y+y,q.z,0,-yaw,0,x,y,z,color(0xfff9ef,light))
  }
  function setDown(q,sink=.026){
    q.y=w.ground(q.x,q.z)-sink
    return q
  }
  for(const p of w.hamlet.sites){
    if(p.well)windlass(w,p.well,place)
    if(!batches.length)continue
    const r=random(p.s*341)
    const {at}=axes(w.details,p)
    const dir=p.seed>.51?-1:1
    if(p.barn){
      if(p.seed<.69){
        const x=p.kind==='stable'?p.a*.53:p.a-.82
        place(2,setDown(at(dir*x,0,p.b+.68)),r()*TAU,.96+.17*r(),1.42)
        if(r()>.65)place(2,setDown(at(dir*x,0,p.b+1.55)),r()*TAU,.922,1.14)
      }
      if(p.kind==='stable'||p.seed>.49){
        place(0,setDown(at(-dir*(p.a+1.16),0,p.b-.78),.056),p.heading+.36*r(),.91+.18*r(),1.67)
      }
      continue
    }
    if(!p.present)continue
    const gate=atGate(w.track,p),g=frame(w,gate.point,gate.heading)
    const n=p.kind==='church'?9:p.seed<.54?0:4
    for(let i=0;i<n;i++){
      const sign=i%2?1:-1
      const x=sign*(3.74+Math.floor(i*.5)*.51+.067*r())
      const q=setDown(g.at(x,0,.37+.091*r()))
      if(w.nearest(q.x,q.z).d>4.78)place(4,q,TAU*r(),2.13+.65*r(),1.52+.71*r())
    }
    if(p.kind==='church')continue
    if(p.kind==='gallery'||p.kind==='glazed'||p.seed<.27){
      const veranda=p.kind!=='dairy'&&p.kind!=='lime'
      for(const k of [-1,1]){
        const q=setDown(at(k*1.52,0,p.b+(veranda?1.86:.693)),.022)
        const size=1.46+.47*r()
        place(3,q,r()*TAU,size,1.25)
        q.y+=.179*size
        place(4,q,r()*TAU,1.58*size,2.4)
      }
    }
    if(r()<.67)place(1,setDown(at(p.a+.49,0,p.b+.356)),r()*TAU,1.02,1.34)
  }
  for(const batch of batches)batch.finish()
}
