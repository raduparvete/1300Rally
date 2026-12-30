import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createExterior} from '../src/cars/dacia1300/exterior.js'
import {createCockpit} from '../src/cars/dacia1300/cockpit.js'
import {cars} from '../src/cars/index.js'
import {militiaSide,door} from '../src/cars/militie/livery.js'
import {stamp} from '../src/cars/dacia1300/extBody.js'
import {roofBlow} from '../src/beacon.js'
import {shadowShape} from '../src/world/vehicleShadows.js'
import {strike} from '../src/damage.js'
import {Vehicle} from '../src/physics.js'
import {stages} from '../src/stages.js'

const noop=()=>{}
const paint=new Proxy({
  createLinearGradient:()=>({addColorStop:noop}),createRadialGradient:()=>({addColorStop:noop}),
  createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
  measureText:()=>({width:63})
},{get:(o,k)=>o[k]??noop,set:()=>true})
const plain=cars.find(c=>c.id==='1300-17'),patrol={...plain,liveries:plain.liveries.filter(e=>e.militie)}
const road=plain.liveries.find(e=>e.roadTrim)
const drawn=make=>{
  const previous=globalThis.document
  globalThis.document={createElement:()=>({width:8,height:8,getContext:()=>paint})}
  try{return make()}finally{if(previous)globalThis.document=previous;else delete globalThis.document}
}
const outside=new Map()
const body=e=>{
  if(!outside.has(e.id))outside.set(e.id,drawn(()=>createExterior(e)))
  return outside.get(e.id)
}
const named=(root,name)=>{
  const found=[]
  root.traverse(o=>{if(o.name===name)found.push(o)})
  return found
}
const heightOf=o=>new T.Box3().setFromObject(o,true).max.y
const fresh=()=>new Vehicle(stages[0],patrol.dynamics)

test('only the patrol cars carry the blue lamps, one or two as in the photographs',()=>{
  for(const e of patrol.liveries)assert.equal(named(body(e).root,'Beacon lens').length,e.beacons)
  assert.equal(named(body(road).root,'Beacons and loudspeaker').length,0)
})
test('the crew of the patrol car wears caps and that of the plain car helmets',()=>{
  const has=(e,name)=>named(body(e).root,name).length
  for(const e of patrol.liveries){
    assert.equal(has(e,'Driver cap')+has(e,'Navigator cap'),2)
    assert.equal(has(e,'Driver helmet')+has(e,'Navigator helmet')+has(e,'Left glove')+has(e,'Right glove'),0)
    assert.equal(has(e,'Left hand')+has(e,'Right hand'),2)
  }
  assert.equal(has(road,'Driver helmet')+has(road,'Navigator helmet'),2)
  assert.equal(has(road,'Driver cap'),0)
})
test('the caps stay below the roof lining at rest and over a bump',()=>{
  const e=patrol.liveries[0],car=fresh()
  for(const shakeSpeed of [0,-3,3]){
    body(e).update({...car.view,shakeSpeed,occupied:true})
    for(const name of ['Driver cap','Navigator cap']){
      const [cap]=named(body(e).root,name),up=heightOf(cap)-body(e).root.position.y
      assert.ok(up<1.385,name+' reaches '+up)
    }
  }
})
test('the shade on the road is that of the cabin, not of the lamps above it',()=>{
  const shape=e=>{
    const d=new T.Vector4()
    shadowShape(patrol.dynamics,body(e).root.userData.shutterBounds,d,new T.Vector2(),new T.Vector4())
    return d.w
  }
  for(const e of patrol.liveries){
    assert.ok(Math.abs(shape(e)-shape(road))<.02,e.id+' '+shape(e))
    assert.ok(body(e).root.userData.shutterBounds.y>shape(e)+.2)
  }
})
test('a roll flattens the roof kit onto the bent roof and puts the lamps out',()=>{
  for(const e of patrol.liveries){
    const car=fresh(),model=body(e),kit=named(model.root,'Beacons and loudspeaker')[0]
    const show=()=>model.update({...car.view,beacon:true,rainClock:1,occupied:false})
    show()
    const tall=heightOf(kit)
    assert.ok(named(kit,'Beacon lens').every(o=>o.visible))
    for(const x of [-.42,.42]){
      strike(car,{x,y:1.36,z:.1,ny:-1,closing:11,delta:9,material:'rock'})
      car.elapsed+=1
    }
    assert.ok(roofBlow(car.condition)>.05)
    show()
    assert.ok(heightOf(kit)<tall-.1,e.id)
    assert.ok(named(kit,'Beacon lens').every(o=>!o.visible)&&named(kit,'Broken beacon lens').every(o=>o.visible))
    car.repair?.()
    model.update({...fresh().view,beacon:true,rainClock:1,occupied:false})
    assert.ok(Math.abs(heightOf(kit)-tall)<1e-6,'a new car has its lamps back')
  }
})
test('the blue starts on the crease of the flank and the name fits the front door on both sides',()=>{
  for(const s of [-1,1]){
    const w=4096,h=1024,points=[],fills=[]
    let m=[1,0,0,1,0,0]
    const saved=[],put=(x,y)=>points.push([m[0]*x+m[4],m[3]*y+m[5]])
    const c={save:()=>saved.push([...m]),restore:()=>{m=saved.pop()},translate:(x,y)=>{m[4]+=m[0]*x;m[5]+=m[3]*y},
      scale:(x,y)=>{m[0]*=x;m[3]*=y},beginPath:()=>{points.length=0},moveTo:put,lineTo:put,closePath:noop,
      fill(){fills.push({colour:this.fillStyle,points:points.map(p=>[...p])})}}
    const e=patrol.liveries[0]
    militiaSide(c,w,h,s,e)
    const [lower,...letters]=fills,z=x=>s*(2.4-x*4.8/w)
    assert.equal(lower.colour,e.lower)
    for(const [x,y] of lower.points)if(y<h)assert.ok(Math.abs(1-y/h-stamp(Math.max(-1.988,Math.min(2.172,z(x)))))<1e-6)
    assert.equal(letters.length,7,'MILITIA')
    for(const f of letters){
      assert.equal(f.colour,e.lettering)
      for(const [x] of f.points)assert.ok(z(x)>door.front-.001&&z(x)<door.back+.001)
    }
    // Read from the left on either side of the car.
    const middle=letters.map(f=>f.points.reduce((a,p)=>a+p[0],0)/f.points.length)
    assert.ok(middle.every((x,i)=>!i||x>middle[i-1]))
  }
})
test('from the seats there are uniform sleeves, bare hands, caps and the two-way radio',()=>{
  const seats=e=>{const c=drawn(()=>createCockpit(e));c.update({...fresh().view,track:stages[0],s:0,occupied:true,shoulder:true});return c}
  const cab=seats(patrol.liveries[0]),materials=new Set(),text=[]
  cab.scene.traverse(o=>{if(o.isMesh)materials.add(o.material.name)})
  assert.ok(materials.has('Radio legend')&&materials.has('Beacon pilot lamp'))
  assert.equal(named(cab.scene,'Militia tunic').length,2)
  assert.equal(named(cab.scene,'Navigator helmet').length+named(cab.scene,'Ivory driver helmet').length,0)
  assert.equal(named(cab.scene,'Right driving glove').length>0,true,'the hands hold the wheel where the gloves do')
  let pilot
  cab.scene.traverse(o=>{if(o.material?.name==='Beacon pilot lamp')pilot=o.material})
  assert.equal(pilot.emissiveIntensity,0)
  cab.update({...fresh().view,track:stages[0],s:0,occupied:true,beacon:true})
  assert.ok(pilot.emissiveIntensity>1)
  const other=seats(road)
  assert.equal(named(other.scene,'Militia tunic').length,0)
  other.scene.traverse(o=>assert.notEqual(o.material?.name,'Radio legend'))
})
