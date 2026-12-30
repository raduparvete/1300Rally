import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3,Raycaster,Vector3} from 'three'
import {cars} from '../src/cars/index.js'
import {shellFor} from '../src/cars/coachworks/profiles.js'
import {exhaustLayout} from '../src/exhaustDamage.js'
import {engineShot} from '../src/inspection.js'
import {coolingPack} from '../src/cars/cooling.js'
import {freshCondition} from '../src/damage.js'
import {parts} from '../src/battle/breakage.js'
import {coachwork,corners,outside,shown} from './studio.js'

const maxi=cars.find(c=>c.id==='1410-maxi'),p=shellFor(maxi.livery)
const built=coachwork(maxi.livery,{underside:true})
const get=name=>built.root.getObjectByName(name)
const box=o=>{built.root.updateMatrixWorld(true);return new Box3().setFromObject(o,true)}

test('the engine of the 1410 Maxi stands between the seats and the rear axle',()=>{
  assert.equal(maxi.engineAt,'middle')
  assert.equal(maxi.dynamics.engineAt,'middle')
  assert.equal(p.engineAt,'middle')
  // The rear engine of the 1100 S brings along its own exhaust, sound and damage.
  assert.ok(!maxi.rearEngine&&!maxi.dynamics.rearEngine)
  const {min,max}=box(get('Engine mounts'))
  const mid=(min.z+max.z)/2
  assert.ok(min.z>.5&&max.z<1.55,`from ${min.z} to ${max.z}`)
  assert.ok(mid>.8&&mid<p.axle,`middle at ${mid}`)
  assert.ok(max.y>.75&&max.y<.95,`${max.y} m high`)
  assert.ok(Math.max(-min.x,max.x)<.444,'clear of the wheelhouses')
})

test('the turbo four, its gearbox and its exhaust stay inside the body and off the road',()=>{
  const floor=get('1410 Maxi floor, tank and transaxle')
  const mechanical=new Set()
  for(const o of [get('Engine mounts'),get('Maxi engine bay'),floor,get('Exhaust flex joint')]){
    assert.ok(o)
    o.traverse(k=>mechanical.add(k))
  }
  let low=1
  corners(built.root,v=>{low=Math.min(low,v.y)},o=>!mechanical.has(o)||o.material.transparent)
  assert.ok(low>.12&&low<.2,`${low} m above the road`)
  const skin=[]
  built.root.traverse(o=>{if(o.isMesh&&!o.isInstancedMesh&&!mechanical.has(o)&&shown(o)&&!/Half shaft|coil spring/.test(o.name))skin.push(o)})
  const above=outside(skin,1),beside={[-1]:outside(skin,0,-1),1:outside(skin,0)},bare=new Map()
  corners(built.root,(v,o)=>{
    const seen=[]
    if(above(v)<0)seen.push('from above')
    if(v.y>.42&&beside[v.x<0?-1:1](v)<0)seen.push('from the side')
    if(v.z>p.tail+.12||v.z<p.nose)seen.push('beyond the bumpers')
    for(const from of seen){
      const at=`${o.name} ${from} near ${v.toArray().map(x=>(Math.round(x*20)/20).toFixed(2))}`
      bare.set(at,(bare.get(at)||0)+1)
    }
  },o=>!mechanical.has(o))
  assert.deepEqual([...bare].sort((a,b)=>b[1]-a[1]).slice(0,12),[])
})

test('the drive shafts of the 1410 Maxi run from the transaxle to the rear hubs',()=>{
  const {jounce,droop}=maxi.dynamics.suspension
  for(const travel of [0,jounce,-droop]){
    built.update({underside:true,wheelDrop:[0,travel,0,travel]})
    built.root.updateMatrixWorld(true)
    const shafts=[]
    built.root.traverse(o=>{if(o.name==='Half shaft and CV boots')shafts.push(o)})
    assert.equal(shafts.length,2)
    for(const s of [-1,1]){
      const hub=get(s<0?'Rear left':'Rear right').getWorldPosition(new Vector3())
      const ends=shafts.map(o=>[0,1].map(y=>new Vector3(0,y,0).applyMatrix4(o.matrixWorld))).find(([a])=>a.x*s>0)
      assert.ok(ends[1].distanceTo(hub)<.11,`${ends[1].distanceTo(hub)} m short of the hub`)
      assert.ok(Math.abs(ends[0].x)<.2&&Math.abs(ends[0].z-p.axle)<.01)
    }
  }
  built.update({underside:true})
})

test('nothing of the Sport’s engine is left in the nose of the Maxi',()=>{
  const fixed=get('Sprung chassis')
  corners(fixed,(v,o)=>{
    // Where the block, its gearbox and the front pipe used to be.
    if(v.z<-1.62||v.z>-.95||Math.abs(v.x)>.16||v.y<.33||v.y>.7||!shown(o))return
    assert.ok(/nose/i.test(o.name),`${o.name||o.material.name} at ${v.toArray().map(x=>x.toFixed(2))}`)
  })
  const names=[]
  built.root.traverse(o=>names.push(o.name))
  for(const gone of ['1410 • 1,397 cc','Water pump fan','Rear dead axle','Spare wheel well','Strapped spare'])assert.ok(!names.includes(gone),gone)
  // The radiator has the nose to itself and sits where the coolant leaks from.
  const ray=new Raycaster(new Vector3(.05,.55,-1),new Vector3(0,0,-1))
  const core=coolingPack(maxi.dynamics)
  assert.ok(ray.intersectObject(get('Maxi nose bay'),true).some(h=>Math.abs(h.point.z-core.z)<.05))
})

test('the engine shows under the rear lid and the radiator under the bonnet',()=>{
  const view=(state,open)=>built.update({open,condition:{...freshCondition(),...state}})
  const engine=()=>shown(get('Engine mounts')),nose=()=>shown(get('Maxi nose bay'))
  view({});assert.ok(!engine()&&!nose())
  view({},1);assert.ok(engine()&&!nose())
  assert.ok(get('Boot hinges').rotation.x<-.9);assert.equal(get('Front bonnet hinges').rotation.x,-0)
  view({trunk:.4});assert.ok(engine()&&!nose())
  view({lid:.4});assert.ok(!engine()&&nose())
  view({missing:parts.boot});assert.ok(engine()&&!nose())
  view({missing:parts.bonnet});assert.ok(!engine()&&nose())
  built.update({underside:true})
})

test('the camera for the engine of the Maxi looks in under the raised lid',()=>{
  for(const drag of [-.45,0,.45]){
    const {position:[x,y,z],target}=engineShot(maxi,{orbit:2.52+drag})
    assert.ok(target[2]>.75&&target[2]<1.25)
    assert.ok(z>1.55&&y>1.2&&Math.abs(x)<1.3,`${x}, ${y}, ${z}`)
    built.update({open:1});built.root.updateMatrixWorld(true)
    const from=new Vector3(x,y,z),to=new Vector3(...target),ray=new Raycaster(from,to.clone().sub(from).normalize())
    const first=ray.intersectObject(built.root,true).find(h=>shown(h.object)&&!h.object.isInstancedMesh)
    let o=first.object
    const names=[]
    for(;o;o=o.parent)names.push(o.name)
    assert.ok(names.includes('Maxi engine bay'),names.join(' < '))
  }
  built.update({underside:true})
})

test('the pipe of the Maxi meets the silencer at its joint',()=>{
  const {hinge,tip}=exhaustLayout(maxi.dynamics)
  let near=1
  corners(get('1410 Maxi floor, tank and transaxle'),v=>{near=Math.min(near,v.distanceTo(new Vector3(...hinge)))})
  assert.ok(near<.05,`${near} m apart`)
  assert.ok(tip[2]>p.tail)
})
