// Bake the support samples of each factory pressing once, in millimetres.
// Run with node scripts/panel-shapes.mjs after changing the body tooling.
// A simulation or replay must work before the renderer loads a single car.
import {writeFile} from 'node:fs/promises'
import {cars} from '../src/cars/index.js'
import {battleCars} from '../src/battle/cars.js'

const noop=()=>{}
const paint=new Proxy({
  measureText:text=>({width:8*text.length}),
  createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
  createLinearGradient:()=>({addColorStop:noop}),
  createRadialGradient:()=>({addColorStop:noop})
},{get:(obj,key)=>obj[key]??noop})
globalThis.document={createElement:()=>({getContext:()=>paint})}

// Include both flats and diagonal lips. The middle of a flat panel can
// become its highest point once compressed, so retain spanwise stations.
// The physics solver mirrors symmetrical coachwork about the centreline.
// Crash tubes and bumpers carry one-sided tow eyes, winches and lights.
const directions=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]
for(let n=0;n<8;n++)directions.push([n&1?1:-1,n&2?1:-1,n&4?1:-1])
function sample(node,step=.112,signed=false){
  const grid=new Map()
  for(const mesh of node.children.flatMap(m=>m.name==='Tailgate lining'?m.children:m)){
    if(!mesh.geometry)continue
    const a=mesh.geometry.attributes.position
    for(let i=0;i<a.count;i++){
      const p=[signed?a.getX(i):Math.abs(a.getX(i)),a.getY(i),a.getZ(i)]
      const key=p.map(x=>Math.floor(x/step)).join()
      if(!grid.has(key))grid.set(key,[])
      const cell=grid.get(key)
      for(let j=0;j<directions.length;j++){
        const [sx,sy,sz]=directions[j],q=cell[j]
        if(!q||sx*(p[0]-q[0])+sy*(p[1]-q[1])+sz*(p[2]-q[2])>0)cell[j]=p
      }
    }
  }
  const out=[]
  for(const a of grid.values())for(const p of a){
    const [x,y,z]=p.map(t=>Math.round(t*1000))
    let i=0
    while(i<out.length&&Math.hypot(out[i]-x,out[i+1]-y,out[i+2]-z)>13)i+=3
    if(i===out.length)out.push(x,y,z)
  }
  // Cull points that lie within a few millimetres of a short span.
  // Limit segment length so that the local dent can be sampled too.
  for(let i=out.length-3;i>=0;i-=3){
    const near=[]
    for(let j=0;j<out.length;j+=3){
      if(i===j)continue
      const x=out[j]-out[i],y=out[j+1]-out[i+1],z=out[j+2]-out[i+2]
      const r=x*x+y*y+z*z
      if(r<76*76)near.push({x,y,z,r})
    }
    // With neighbours on opposite sides, height above their segment
    // is the cross product magnitude divided by the segment length.
    const redundant=near.some(a=>near.some(b=>{
      const dot=a.x*b.x+a.y*b.y+a.z*b.z
      return dot<0&&(a.r*b.r-dot*dot)<8*8*(a.r+b.r-2*dot)
    }))
    if(redundant)out.splice(i,3)
  }
  return out
}

const shapes={}
for(const car of cars){
  const d=car.dynamics
  // Both Logans share one body, the Lup has the panels of the Break. Small parts
  // such as bonnet pins carry no weight.
  if(d.cup||d.wild==='lup')continue
  const key=d.wild||(d.raid?'raid':d.loads.key)
  const entry=shapes[key]={}
  const exterior=await car.exterior()
  exterior.prepareStage()
  const stock=name=>exterior.root.getObjectByName(name)
  entry.front=sample(stock('Front bumper assembly'),.112,true)
  entry.back=sample(stock('Rear bumper assembly'),.112,true)
  entry.bonnet=sample(stock('Bonnet skin'),.112,!!car.livery.radio)
  entry.boot=sample(stock(d.pickup?'Papuc tailgate':d.estate?'Break tailgate':d.rearEngine?'Engine cover':'Boot lid'),.112,!!car.livery.radio)
  // The stage specials have no battle version, but some carry a wing.
  const race=battleCars.find(c=>c.baseId===car.id)
  if(!race){
    const wing=stock('Rear wing')
    if(wing)entry.wing=sample(wing,.194)
    exterior.dispose?.()
    continue
  }
  const body=await race.exterior()
  const find=name=>body.root.getObjectByName(name)
  // The signals vehicle has a pair of cans on its gate. The Battle car runs without them.
  if(car.livery.radio){
    entry.battleBoot=sample(find('Boot lid'),.112,true)
    entry.battleFront=sample(find('Front bumper assembly'),.112,true)
  }
  entry.push=sample(find('Front crash tubes'),.18,true)
  entry.guard=sample(find('Rear crash tubes'),.18,true)
  entry.sill=sample(find('Right rub rail'),.325)
  entry.wing=sample(find('Rear wing'),.194)
  // The Gordini's offset extractor has no counterpart on the other side.
  entry.vents=sample(find('Heat extractors'),.118,true)
  body.dispose?.()
  exterior.dispose?.()
}
const rows=['// Generated from our original car meshes by scripts/panel-shapes.mjs.',
  '// Support samples in the undeformed axle frame, X Y Z in millimetres.',
  'export const samples={']
for(const [key,shape] of Object.entries(shapes)){
  let open=false
  for(const [name,points] of Object.entries(shape)){
    if(key!=='standard'&&points.join()===shapes[key==='raid'?'pickup':'standard'][name]?.join())continue
    if(!points.length)throw Error(key+' '+name)
    if(!open)rows.push(`  ${key}:{`)
    open=true
    rows.push(`    ${name}:[`)
    for(let i=0;i<points.length;i+=21)rows.push('      '+points.slice(i,i+21).join(',')+',')
    rows.push('    ],')
  }
  if(open)rows.push('  },')
}
rows.push('}','')
await writeFile(new URL('../src/panelSamples.js',import.meta.url),rows.join('\n'))
