import test from 'node:test'
import assert from 'node:assert/strict'
import {Raycaster} from 'three'
import {battleTracks} from '../src/battle/tracks.js'
import {battleCars} from '../src/battle/cars.js'
import {cars,inLivery} from '../src/cars/index.js'
import {Vehicle} from '../src/physics.js'
import {strike} from '../src/damage.js'
import {parts} from '../src/battle/breakage.js'

// Use the real mesh builders and impacts. Node has no canvas to paint.
function canvas(t){
  const prev=globalThis.document,noop=()=>{}
  const context=new Proxy({measureText:s=>({width:8*s.length}),
    createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
    createLinearGradient:()=>({addColorStop:noop}),createRadialGradient:()=>({addColorStop:noop})
  },{get:(o,k)=>o[k]??noop})
  globalThis.document={createElement:()=>({getContext:()=>context})}
  t.after(()=>{if(prev)globalThis.document=prev;else delete globalThis.document})
}
function release(v,model,s){
  strike(v,{x:s*.61,y:.43,z:-1.22,nx:-s,nz:0,closing:41,delta:35,carContact:true})
  model.update(v.view,false,1)
  model.loose.update(v)
  const bit=parts.wheels[s<0?0:2]
  const wheel=model.loose.children.find(o=>o.userData.part===bit)
  assert.ok(wheel)
  wheel.position.set(0,0,0)
  wheel.quaternion.identity()
  wheel.updateMatrixWorld(true)
  return wheel
}

function probe(wheel,spec,compact,covered){
  const ray=new Raycaster(),ratio=spec.wheelRadius/.29
  const at=(s,r,a=0)=>{
    ray.ray.origin.set(s,r*ratio*Math.cos(a),r*ratio*Math.sin(a))
    ray.ray.direction.set(-s,0,0)
    const [hit]=ray.intersectObjects(wheel.children,false)
    assert.ok(hit,'missing surface at '+[s,r,a])
    return hit
  }
  const climber=spec.wild==='coasta',varf=spec.wild==='varf',maxi=spec.wild==='maxi'||varf
  const shadow=hit=>{
    const c=hit.object.geometry.attributes.color
    assert.ok(c&&c.getX(hit.face.a)<.015,'blocked bore on '+hit.object.name)
  }
  const cast=['r100','gordini'].includes(spec.loads.key)
  const logan=spec.loads.key==='logan'
  const count=spec.pickup||maxi?5:logan?4:3
  const pitch=varf?.0305:maxi?.0345:logan?.0471:spec.raid?.054:cast?.061:spec.driven?.062:.063
  const offset=maxi?.1:spec.raid?.075:cast?.22/3:0
  const pad=at(-1,.045,.36)
  const bore=at(-1,.015)
  shadow(bore)
  assert.ok(bore.distance>pad.distance+.014)
  // The bead seat of a 15 or 16-inch rim lies further out in the same mould.
  assert.ok(at(-1,logan||maxi?.182:.172).distance<pad.distance-.067)
  for(let i=0;i<count;i++){
    const angle=Math.PI*2*(offset+i/count)
    const hollow=at(-1,pitch,angle)
    shadow(hollow)
    assert.ok(hollow.distance>pad.distance+.017)
    if(!covered){
      const front=at(1,pitch,angle)
      shadow(front)
      assert.ok(front.distance>at(1,pitch+.012,angle).distance+.003)
    }
  }
  if(compact||cast||spec.raid||spec.battle||spec.cup||maxi||climber){
    // See through the gaps between spokes from either side.
    const a=climber?0:(spec.raid&&!compact?.15:.125)*Math.PI
    ray.ray.origin.set(-1,.11*ratio*Math.cos(a),.11*ratio*Math.sin(a))
    ray.ray.direction.set(1,0,0)
    assert.equal(ray.intersectObjects(wheel.children,false).length,0)
  }
}

test('the loose barrel has a recessed pilot, drilled bolt seats and legible inner tyre mapping',async t=>{
  canvas(t)
  const entries=[...[0,1,4,5,6,7,8,9].map(i=>cars[i]),...cars.filter(c=>c.stageOnly),inLivery(cars[0],'militia-arhiva')].map(car=>[car,false])
  for(const car of battleCars)entries.push([car,false],[car,true])
  for(const [car,compact] of entries){
    const v=new Vehicle(battleTracks[0],car.dynamics)
    const model=await (compact?car.rival():car.exterior())
    const first=car===cars[0]||car===battleCars[0]
    if(first)model.prepareStage?.()
    const original=model.root.children.find(h=>h.children[0]?.name.match(/wheel$|tyre and eight/)).children[0]
    const wheel=release(v,model,1)
    assert.ok(wheel.children.length<=original.children.length,car.id+' extra draws')
    for(const mesh of wheel.children){
      const src=original.getObjectByName(mesh.name).geometry,attr=mesh.geometry.attributes
      const initial=src.attributes.position.array
      assert.deepEqual(attr.position.array.subarray(0,initial.length),initial,mesh.name)
      if(mesh.name!=='Tire compound')continue
      // The road wheel, bed spares and loose tyre all use one mould.
      assert.equal(src,mesh.geometry)
      // The Logans' own tyres carry a print of their own.
      if(car.id.startsWith('logan'))continue
      let n=0
      for(let i=0;i<attr.position.count;i++){
        const x=attr.position.getX(i),z=attr.position.getZ(i)
        if(Math.abs(x)<.078||Math.abs(z)<.015)continue
        assert.ok(Math.abs(attr.uv.getX(i)-(.5-Math.sign(x)*z/.6))<1e-6)
        n++
      }
      assert.ok(n>200)
    }
    probe(wheel,v.spec,compact,['1100-s','logan','1310-cn4'].includes(car.id)||car.livery.militie||car.dynamics.wild==='lup')
    const g=wheel.children.find(o=>o.geometry.attributes.color).geometry
    assert.ok(g.index.count/3<(compact?2800:7600))
    let disposed=0
    g.addEventListener('dispose',()=>disposed++)
    if(first){
      const other=release(v,model,-1)
      assert.equal(other.children.find(o=>o.geometry.attributes.color).geometry,g)
      assert.equal(disposed,0)
    }
    model.loose.clear()
    model.dispose?.()
    assert.equal(disposed,1,car.id)
  }
})
