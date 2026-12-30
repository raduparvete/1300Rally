import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createExterior} from '../src/cars/dacia1300/exterior.js'
import {createCockpit} from '../src/cars/dacia1300/cockpit.js'
import {panelY,saloon,lateSaloon} from '../src/cars/dacia1300/extBody.js'
import {innerEdge,outerEdge} from '../src/cars/cn4/tail.js'
import {plateau,alongPlateau,laterBonnet} from '../src/cars/cn4/bonnet.js'
import {headlamps,rearLamps} from '../src/cars/cn4/datum.js'
import {cars} from '../src/cars/index.js'
import {strike} from '../src/damage.js'
import {tank} from '../src/mass.js'
import {Vehicle} from '../src/physics.js'
import {stages} from '../src/stages.js'

const noop=()=>{}
const paint=new Proxy({
  createLinearGradient:()=>({addColorStop:noop}),createRadialGradient:()=>({addColorStop:noop}),
  createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
  measureText:()=>({width:63})
},{get:(o,k)=>o[k]??noop,set:()=>true})
const drawn=make=>{
  const previous=globalThis.document
  globalThis.document={createElement:()=>({width:8,height:8,getContext:()=>paint})}
  try{return make()}finally{if(previous)globalThis.document=previous;else delete globalThis.document}
}
const late=cars.find(c=>c.id==='1310-cn4'),plain=cars.find(c=>c.id==='1300-17')
const road=plain.liveries.find(e=>e.roadTrim)
const once=make=>{let made;return ()=>made||=drawn(make)}
const outside=once(()=>createExterior(late.liveries[0])),before=once(()=>createExterior(road))
const inside=once(()=>createCockpit(late.liveries[0])),old=once(()=>createCockpit(road))
const fresh=()=>new Vehicle(stages[0],late.dynamics)
const near=(a,b,e,text)=>assert.ok(Math.abs(a-b)<=e,`${text||''} ${a} vs ${b}`)
const names=root=>{const set=new Set();root.traverse(o=>{if(o.name)set.add(o.name);if(o.material?.name)set.add(o.material.name)});return set}
const by=(root,name)=>root.getObjectByName(name)

test('the late saloon keeps to its published length and height',()=>{
  const {root}=outside(),box=new T.Box3()
  root.updateMatrixWorld(true)
  // The tail pipe and the plate stand proud of the bumpers.
  root.traverse(o=>{if(o.isMesh&&/bonnet and roof|enamel|bumper/i.test(o.material.name))box.expandByObject(o,true)})
  near(box.max.z-box.min.z,4.351,.03,'length')
  near(box.max.y,1.435,.012,'height')
})
test('the tail lamps stay inside the rear panel, with painted wing outside them',()=>{
  for(let v=0;v<=1.001;v+=.05){
    const y=.5565+.142*v,strip=lateSaloon.sideWidth(saloon.tail,y)-outerEdge(v)
    assert.ok(strip>.005&&strip<.03,`${(1000*strip).toFixed(1)} mm at ${y.toFixed(3)}`)
    assert.ok(innerEdge(v)>.32)
  }
  // Measured on the finished car as well: metal stands behind every edge.
  const {root}=outside(),ray=new T.Raycaster(),skin=[]
  root.updateMatrixWorld(true)
  root.traverse(o=>{if(o.isMesh&&/livery|valances/.test(o.name))skin.push(o)})
  for(const s of [-1,1])for(const v of [.02,.3,.6,.98])for(const q of [.01,.5,.995]){
    ray.set(new T.Vector3(s*(innerEdge(v)+(outerEdge(v)-innerEdge(v))*q),.5565+.142*v,3),new T.Vector3(0,0,-1))
    const metal=ray.intersectObjects(skin,false)[0]
    assert.ok(metal&&metal.point.z>2.105,`${s} ${v} ${q}: ${metal?.point.z}`)
  }
  // Only the last saloon has these wings, and only behind the doors.
  for(const y of [.5,.66,.7,.76])assert.equal(lateSaloon.sideWidth(1.2,y),saloon.sideWidth(1.2,y))
})
test('nothing on the outside or before the driver is chromed',()=>{
  const seen=names(outside().root)
  for(const name of ['Black surrounds','Black door handle'])assert.ok(seen.has(name),name)
  assert.ok(!seen.has('Chrome')&&!seen.has('Domed hubcap'),[...seen].join(', '))
  assert.ok(names(before().root).has('Domed hubcap'))
})
test('the bonnet has one wide plateau that narrows towards the nose and fades there',()=>{
  const half=z=>{let u=0;while(plateau(z,u)>plateau(z,0)/2)u+=.002;return u}
  assert.ok(plateau(-1.3,0)>.011)
  assert.ok(half(-1.2)>half(-1.5)+.08)
  assert.ok(plateau(-1.94,0)<1e-6&&plateau(-.93,0)<1e-6)
  for(const z of [-1.1,-1.4,-1.7]){
    // Columns keep their order and never cross the shut line.
    let last=-1
    for(let u=-1;u<=1.0001;u+=.05){const x=alongPlateau(z,u);assert.ok(x>=last-1e-9);last=x}
    assert.equal(alongPlateau(z,.95),.95)
    near(alongPlateau(z,-.4),-alongPlateau(z,.4),1e-9)
  }
  // The narrow spine of the first bonnet is gone.
  const spine=(z,press)=>panelY(0,z,press)-panelY(.14,z,press)
  assert.ok(spine(-1.3)>spine(-1.3,laterBonnet)+.006)
})
test('other bodies keep the first bonnet to the last digit',()=>{
  for(const [x,z] of [[0,-1.4],[.3,-1.1],[.6,-1.8],[.2,1.9]])assert.equal(panelY(x,z),panelY(x,z,()=>0))
})
test('the lamps that light the road stand in the lenses',()=>{
  const {root}=outside(),lens=new Map()
  root.traverse(o=>{if(o.isMesh&&o.geometry.attributes.position&&/lens|lamp|light/i.test(o.material.name||'')){
    const p=o.geometry.attributes.position,list=lens.get(o.material.name)||[]
    for(let i=0;i<p.count;i++)list.push([p.getX(i),p.getY(i),p.getZ(i)])
    lens.set(o.material.name,list)
  }})
  const all=[...lens.values()].flat()
  for(const at of [...headlamps,...Object.values(rearLamps)]){
    const gap=Math.min(...all.map(p=>Math.hypot(...p.map((v,i)=>v-at[i]))))
    assert.ok(gap<.05,at+' is '+gap+' from a lens')
  }
})
test('every bump bends the later nose and tail together with the shell, and rewinds',()=>{
  const e=outside(),v=fresh()
  const b=by(e.root,'Dacia 1300 coachwork'),shots=new Map()
  b.traverse(o=>{if(o.isMesh)shots.set(o,o.geometry.attributes.position.array.slice())})
  strike(v,{x:-.55,y:.61,z:-2.04,nz:1,closing:14,delta:12,material:'rock'})
  e.update({...v.view,occupied:true})
  let moved=0
  for(const [o,rest] of shots){
    const p=o.geometry.attributes.position.array
    let most=0
    for(let i=0;i<rest.length;i+=3)if(rest[i]<-.2&&rest[i+2]<-1.9)most=Math.max(most,Math.abs(p[i+2]-rest[i+2]))
    for(const x of p)assert.ok(Number.isFinite(x))
    if(most>.01)moved++
  }
  assert.ok(moved>4,moved+' parts moved')
  e.update({...fresh().view,occupied:true})
  for(const [o,rest] of shots)assert.deepEqual(o.geometry.attributes.position.array,rest,o.material.name)
})
test('the needles of the flat cluster follow speed, revs, fuel and heat',()=>{
  const c=inside(),v=fresh().view,turn=name=>by(c.scene,name+' pointer').rotation.z
  const show=o=>c.update({...v,track:stages[0],s:0,time:0,...o})
  show({speed:0,rpm:0,litres:0})
  const rest=['kph','rpm','fuel'].map(turn)
  show({speed:90,rpm:4000,litres:tank.capacity})
  near(turn('kph'),0,.02,'90 km/h points straight up')
  near(turn('rpm'),0,.02,'4000 rpm points straight up')
  assert.ok(turn('kph')<rest[0]-2&&turn('rpm')<rest[1]-2&&turn('fuel')>rest[2]+1.5)
  const cold=turn('temperature')
  show({condition:{...v.condition,temperature:118}})
  assert.ok(turn('temperature')<cold-.4)
  assert.ok(by(c.scene,'temperature lamp').visible)
  show({rpm:900,lights:true,litres:40})
  assert.ok(by(c.scene,'lights lamp').visible&&!by(c.scene,'temperature lamp').visible&&!by(c.scene,'reserve lamp').visible)
  show({rpm:900,lights:false,litres:3})
  assert.ok(!by(c.scene,'lights lamp').visible&&by(c.scene,'reserve lamp').visible)
})
test('both hands hold the rim of the four-spoke wheel, which only this car has',()=>{
  const c=inside()
  assert.ok(by(c.scene,'Dacia steering wheel')&&by(old().scene,'Dacia steering wheel'))
  assert.ok(by(c.scene,'kph pointer')&&!by(old().scene,'kph pointer'))
  // Rays through the four openings pass; along the spokes they do not.
  const wheel=by(c.scene,'Dacia steering wheel'),ray=new T.Raycaster()
  wheel.updateWorldMatrix(true,true)
  const hits=(degrees,r)=>{
    const a=degrees*Math.PI/180,from=new T.Vector3(r*Math.cos(a),r*Math.sin(a),.2).applyMatrix4(wheel.matrixWorld)
    const to=new T.Vector3(0,0,-1).transformDirection(wheel.matrixWorld)
    ray.set(from,to);ray.far=.3
    return ray.intersectObject(wheel,true).length>0
  }
  for(const a of [10,170,-57,-123])assert.ok(hits(a,.13),'spoke at '+a)
  for(const a of [90,-25,-90,-155])assert.ok(!hits(a,.13),'opening at '+a)
})
