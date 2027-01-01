import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3,PerspectiveCamera,Raycaster,Vector3} from 'three'
import {cars,inLivery} from '../src/cars/index.js'
import {battleCars} from '../src/battle/cars.js'
import {Vehicle} from '../src/physics.js'
import {battleTracks} from '../src/battle/tracks.js'

function workshop(t){
  const prev=globalThis.document,noop=()=>{}
  const paint=new Proxy({measureText:s=>({width:8*s.length}),
    createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
    createLinearGradient:()=>({addColorStop:noop}),createRadialGradient:()=>({addColorStop:noop})
  },{get:(o,k)=>o[k]??noop})
  globalThis.document={createElement:()=>({getContext:()=>paint})}
  t.after(()=>{if(prev)globalThis.document=prev;else delete globalThis.document})
}
// The patrol car has a radio under the dash and a crew in uniform.
const older=[...cars.filter(c=>c.livery?.family!=='logan'&&!c.id.startsWith('logan')),inLivery(cars[0],'militia-arhiva')]
// What one draw takes, not both levels of detail that share the index.
const triangles=g=>Math.min(g.index?.count??g.attributes.position.count,g.drawRange.count)/3
const hits=(model,names,from,to)=>{
  const a=new Vector3(...from),b=new Vector3(...to),ray=new Raycaster(a,b.clone().sub(a).normalize(),0,a.distanceTo(b))
  return names.flatMap(n=>ray.intersectObjects(model.root.getObjectsByProperty('name',n),false))
}

test('every older Dacia is furnished in two draws, inside its body',async t=>{
  workshop(t)
  assert.equal(older.length,15)
  for(const car of older){
    const model=await car.exterior()
    model.root.updateMatrixWorld(true)
    const room=model.root.getObjectsByProperty('name','Cabin upholstery')
    const print=model.root.getObjectsByProperty('name','Printed cabin faces')
    assert.equal(room.length,1,car.name)
    assert.equal(print.length,1,car.name+' dials')
    const size=triangles(room[0].geometry)
    assert.ok(size>18000&&size<66000,car.name+' cabin '+size)
    const skin=new Box3().setFromObject(model.root.getObjectByName('Driver’s livery'))
      .union(new Box3().setFromObject(model.root.getObjectByName('Passenger’s livery')))
    const box=new Box3().setFromObject(room[0])
    assert.ok(box.min.x>skin.min.x+.05&&box.max.x<skin.max.x-.05,car.name+' width')
    assert.ok(box.min.z>-1.05&&box.max.z<1.3,car.name+' length')
    for(const v of room[0].geometry.attributes.position.array)assert.ok(Number.isFinite(v))
    model.dispose?.()
  }
})

test('from the road the cabin is drawn with about half its triangles',async t=>{
  workshop(t)
  for(const car of older){
    const model=await car.exterior()
    model.root.updateMatrixWorld(true)
    const draw=(name,[distance,fov])=>{
      const o=model.root.getObjectByName(name),eye=new PerspectiveCamera(fov,1.6)
      eye.position.set(0,1.4,distance)
      eye.updateMatrixWorld()
      o.onBeforeRender(null,null,eye)
      const {start,count}=o.geometry.drawRange,{index}=o.geometry
      assert.ok(start+count<=index.count&&count%3===0)
      const last=o.geometry.attributes.position.count
      for(let i=start;i<start+count;i++)assert.ok(index.array[i]<last)
      return count/3
    }
    for(const name of ['Cabin upholstery','Door card','Steering rim']){
      // The garage's long lens stands further off than the chase camera.
      const garage=draw(name,[8.4,30]),chase=draw(name,[5.2,45]),close=draw(name,[1.4,55])
      assert.equal(garage,close,car.name+' '+name)
      assert.ok(chase<.75*garage&&chase>.15*garage,`${car.name} ${name} ${chase} of ${garage}`)
    }
    model.dispose?.()
  }
})

test('road cars have no cage or harness, rally cars keep theirs',async t=>{
  workshop(t)
  for(const [id,paint,rally] of [['1300-17','ivory',true],['1300-17','ruby',false],
    ['1300-break','pitesti',true],['1300-break','posta',false],['1410-sport','brasov',true],
    ['1410-sport','galben',false],['1100-s','argedava',true],['1100-s','canar',false]]){
    const base=cars.find(c=>c.id===id),car=paint?inLivery(base,paint):base
    const model=await car.exterior()
    model.root.updateMatrixWorld(true)
    // Only the main hoop crosses the cabin above the seat backs, in
    // blued steel or in aluminium tube.
    const metal=['Blued steel','Satin aluminum']
    const tubes=[1,1.04,1.08,1.12].flatMap(y=>[-.6,-.57,-.54].flatMap(x=>
      hits(model,metal,[x,y,.3],[x,y,.62])))
    assert.equal(tubes.length>0,rally,id+' '+paint)
    model.dispose?.()
  }
})

test('rivals keep the plain cabin and the older door cards',async t=>{
  workshop(t)
  for(const car of battleCars.slice(0,3)){
    const model=await car.rival()
    for(const name of ['Cabin upholstery','Printed cabin faces','Door card'])
      assert.equal(model.root.getObjectByName(name),undefined,car.name+' '+name)
    model.dispose?.()
  }
})

test('door cards swing with their doors and are only drawn while open',async t=>{
  workshop(t)
  for(const car of older){
    const v=new Vehicle(battleTracks[0],car.dynamics),model=await car.exterior()
    const cards=model.root.getObjectsByProperty('name','Door card')
    assert.ok([2,4].includes(cards.length),car.name)
    const shown=()=>cards.filter(o=>{for(let p=o;p;p=p.parent)if(!p.visible)return false;return true}).length
    model.update(v.view)
    assert.equal(shown(),0)
    v.condition.doors=[0,1,2,3].map(()=>({loose:true,angle:1,drop:0}))
    model.update(v.view)
    assert.equal(shown(),cards.length)
    model.root.updateMatrixWorld(true)
    const box=new Box3().setFromObject(cards[0])
    assert.ok(Math.max(-box.min.x,box.max.x)>1.05,car.name+' swings out')
    model.dispose?.()
  }
})

test('the wheel outside is the one the driver holds',async t=>{
  workshop(t)
  for(const car of older){
    const model=await car.exterior()
    const rim=model.root.getObjectByName('Steering rim')
    rim.geometry.computeBoundingBox()
    const {min,max}=rim.geometry.boundingBox
    assert.ok(max.x>.18&&max.x<.215&&Math.abs(max.x+min.x)<.004,car.name+' '+max.x)
    assert.ok(triangles(rim.geometry)<11000)
    model.update({steeringAngle:1.1,occupied:false})
    assert.equal(rim.rotation.z,-1.1)
    model.dispose?.()
  }
})
