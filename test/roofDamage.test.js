import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Euler,Raycaster,Vector3} from 'three'
import {cars} from '../src/cars/index.js'
import {battleCars,battleDonor} from '../src/battle/cars.js'
import {battleTracks} from '../src/battle/tracks.js'
import {shellFor} from '../src/cars/coachworks/profiles.js'
import {Vehicle,neutralInput,stepSize} from '../src/physics.js'
import {leaveRoad,stepExcursion} from '../src/excursion.js'
import {strike,copyCondition,freshCondition} from '../src/damage.js'
import {panelFrame,foldAt,crushedHull} from '../src/roofDamage.js'

const frame=car=>panelFrame(shellFor(car.livery),car.livery.estate,car.battle)
function hit(v,fields){
  v.elapsed+=.5
  return strike(v,{x:.549,nx:0,ny:-1,nz:0,closing:17,delta:17,along:6,material:'rock',...fields})
}
async function build(car,kind){
  const previous=globalThis.document,noop=()=>{}
  const paint=new Proxy({measureText:text=>({width:8*text.length}),
    createLinearGradient:()=>({addColorStop:noop}),createRadialGradient:()=>({addColorStop:noop})
  },{get:(obj,key)=>obj[key]??noop})
  try{
    globalThis.document={createElement:()=>({getContext:()=>paint})}
    return await car[kind]()
  }finally{
    if(previous)globalThis.document=previous
    else delete globalThis.document
  }
}

test('a rollover bends the impacted roof station, leaving the steel hoop and headroom intact',()=>{
  for(const car of cars){
    const f=frame(car),v=new Vehicle(battleTracks[0],car.dynamics)
    const note={y:f.rail-.043,z:f.front-.058}
    const weak=hit(v,{...note,delta:4,closing:5})
    const hard=hit(v,note)
    const press=foldAt(f,hard)
    const dent=press.stroke(.54,f.front,0)
    assert.ok(dent>.17&&dent<.24,car.id)
    assert.ok(dent>foldAt(frame(battleDonor(car)),hard).stroke(.54,f.front,0))
    assert.ok(dent>foldAt(f,weak).stroke(.54,f.front,0)*5)
    assert.ok(dent>foldAt(f,{...hard,nx:-1,ny:0}).stroke(.54,f.front,0)*3)
    assert.equal(foldAt(f,{...hard,y:.53}),undefined)
    assert.equal(foldAt(f,{...hard,breakaway:true}),undefined)
    const form=[[.54,f.rail-.04,f.front,.14],[-.54,.52,-1.47,.16]]
    const crushed=crushedHull(form,shellFor(car.livery),v.spec,[hard])
    assert.ok(Math.abs(form[0][1]-crushed[0][1]-dent)<1e-8)
    assert.equal(crushed[1],form[1])
    assert.ok(crushed.some(([x,y,z])=>!x&&z===f.hoop&&y>f.rail-.14))
    assert.equal(crushedHull(form,shellFor(car.livery),v.spec,[]),form)
    let set=0
    for(let n=0;n<20;n++)set+=press.stroke(.54,f.front,set)
    assert.ok(set>=dent&&set<=.234001)
  }
})

test('an inverted landing generates local roof strikes and settles without adding energy',()=>{
  for(const car of battleCars){
    const v=new Vehicle(battleTracks[0],car.dynamics)
    leaveRoad(v,1)
    v.course={ground:()=>0}
    const f=v.excursion,shape=frame(car)
    f.rotation.setFromEuler(new Euler(.1,0,Math.PI-.085))
    f.location.y=1.38
    f.velocity.set(0,-14,0)
    for(let i=0;i<300;i++){
      v.elapsed+=stepSize
      stepExcursion(v,neutralInput(),stepSize)
      assert.ok(f.velocity.length()<15&&f.location.y>.21,car.id)
    }
    assert.ok(v.condition.strikes.some(k=>foldAt(shape,k)?.roof>.5),car.id)
    assert.ok(f.velocity.length()<4,car.id)
  }
})

function peak(position,rest,include,sign=-1){
  let max=0
  for(let i=0;i<rest.length;i+=3)if(include(rest[i],rest[i+1],rest[i+2])){
    max=Math.max(max,sign*(position.array[i+1]-rest[i+1]))
  }
  return max
}
function pressing(root){
  const largest=root.children.filter(o=>o.isMesh).sort((a,b)=>b.geometry.attributes.position.count-a.geometry.attributes.position.count)[0]
  return largest.geometry.attributes.position
}
function roofMesh(model){
  const shell=model.root.getObjectByName('Sprung chassis').children[0]
  return shell.children.find(o=>o.isMesh&&/Racing stripes|Break bonnet and roof|Carmin bonnet and roof|upper panels|Rival coachwork skin/.test(o.name))
}
function checkLid(v,model,panel,rear){
  const group=model.root.getObjectByName(rear?'Engine cover':'Bonnet skin')
  const pos=pressing(group),rest=pos.array.slice()
  const centre=(x,y,z)=>Math.abs(x)<.25&&Math.abs(z-(panel.nose+panel.cowl)/2)<.18
  v.condition=freshCondition()
  hit(v,{x:.18,y:.539,z:panel.nose,ny:0,nz:rear?-1:1})
  model.update({condition:v.condition})
  assert.ok(peak(pos,rest,centre,1)>(rear?.074:.137))
  v.condition=freshCondition()
  hit(v,{x:.18,y:.83,z:(panel.nose+panel.cowl)/2})
  model.update({condition:v.condition})
  const drop=peak(pos,rest,centre)
  assert.ok(drop>.012&&drop<(panel.empty?.12:.03))
  model.update()
  assert.ok(rest.every((r,i)=>r===pos.array[i]))
}
test('every battle player and rival keeps the same crush, bonnet fold and rewind at both detail levels',async()=>{
  for(const car of battleCars)for(const kind of ['exterior','rival']){
    const model=await build(car,kind),v=new Vehicle(battleTracks[0],car.dynamics)
    const f=frame(car),title=car.id+' '+kind
    const {position,normal}=roofMesh(model).geometry.attributes
    const rest=position.array.slice()
    const bed=model.root.getObjectByName('Service bed and twin carriers')
    const cage=bed?bed.getObjectByName('Blued steel').geometry.attributes.position:
      pressing(model.root.getObjectByName('Cage cross braces'))
    const steel=cage.array.slice()
    hit(v,{y:f.rail-.043,z:f.front-.058})
    const first=copyCondition(v.condition)
    model.update({condition:first})
    const right=peak(position,rest,(x,y,z)=>x>.435&&z<f.front+.2&&y>f.rail-.066)
    const left=peak(position,rest,(x,y,z)=>x<-.435&&z<f.front+.2&&y>f.rail-.066)
    assert.ok(right>.164&&right<.21&&left<.65*right,title)
    const one=position.array.slice(),version=position.version
    model.update({condition:copyCondition(first),retired:true},false,90)
    assert.equal(position.version,version)
    hit(v,{x:-.53,y:f.rail-.043,z:f.rear-.087})
    model.update({condition:v.condition})
    assert.ok(normal.array.every(Number.isFinite))
    assert.ok(!one.every((r,i)=>r===position.array[i]))
    assert.ok(steel.every((r,i)=>r===cage.array[i]))
    model.update({condition:first})
    assert.ok(one.every((r,i)=>r===position.array[i]),title)
    model.update()
    assert.ok(rest.every((r,i)=>r===position.array[i]),title)
    checkLid(v,model,f.bonnet,false)
    if(f.engine)checkLid(v,model,f.engine,true)
    model.dispose?.()
  }
})

test('stock rally roofs keep the lining inside the shell and fractures on the deformed glass',async()=>{
  for(const car of [cars[0],...cars.slice(3)]){
    const model=await build(car,'exterior'),v=new Vehicle(battleTracks[0],car.dynamics)
    const f=frame(car),head=f.seatZ+.056,top=roofMesh(model)
    const lining=model.root.getObjectByName('Cream headlining')??model.root.getObjectByName('Cabin trim')??
      model.root.getObjectByName('Bare painted roof')
    for(const [x,z] of [[.543,f.front],[-.516,f.rear-.087],[0,head],[-.508,head],[0,f.hoop]]){
      hit(v,{x,z,y:f.rail-.056,nx:-.64*Math.sign(x),ny:-.76,nz:z>f.hoop?-.32:.26})
    }
    const condition=copyCondition(v.condition)
    model.update({condition:{...condition,strikes:[]}})
    const crack=model.root.getObjectByName('Laminated screen fractures').geometry.attributes.position
    const rest=crack.array.slice()
    model.update({condition})
    assert.ok(peak(crack,rest,()=>true)>.02,car.id)
    model.root.updateMatrixWorld(true)
    const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0))
    for(const x of [-.47,-.34,0,.34,.47])for(const z of [f.front+.08,head-.11,head,head+.11,f.hoop,f.rear-.1]){
      ray.ray.origin.set(x,3,z)
      const gap=ray.intersectObject(lining,false)[0]?.point?.y
      const outer=ray.intersectObject(top,false)[0]?.point?.y
      assert.ok(outer>gap,car.id+' '+x+' / '+z)
      if(Math.abs(x)===.34&&Math.abs(z-head)<.12)assert.ok(outer>1.321+f.seatY)
    }
    model.dispose?.()
  }
})
