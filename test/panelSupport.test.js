import test from 'node:test'
import assert from 'node:assert/strict'
import {Raycaster,Triangle,Vector3} from 'three'
import {battleTracks} from '../src/battle/tracks.js'
import {battleCars} from '../src/battle/cars.js'
import {cars} from '../src/cars/index.js'
import {parts} from '../src/parts.js'
import {strike} from '../src/damage.js'
import {Vehicle} from '../src/physics.js'
import {placeCar} from '../src/photography.js'

function canvas(t){
  const prev=globalThis.document,noop=()=>{}
  const context=new Proxy({measureText:s=>({width:8*s.length}),
    createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
    createLinearGradient:()=>({addColorStop:noop}),createRadialGradient:()=>({addColorStop:noop})
  },{get:(o,k)=>o[k]??noop})
  globalThis.document={createElement:()=>({getContext:()=>context})}
  t.after(()=>{if(prev)globalThis.document=prev;else delete globalThis.document})
}

// Include the shallow angles of the inverted 1100 and Papuc bonnets in
// Buzău and the edge of the 1300 bumper at Brașov. The origin of each
// mesh is the simulated pivot, so no course or camera offset is needed.
const normals=[[-.204,.981,-.076],[-.243,.953,-.203],[-.101,.871,.482],[-.026,.787,-.617]]
for(const sign of [-1,1]){
  normals.push([sign,0,0],[0,sign,0],[0,0,sign])
  for(const x of [-.24,.24])for(const z of [-.13,.13])normals.push([x,sign,z],[x,z,sign])
}
const axes=normals.map(a=>new Vector3(...a).normalize())

function checkSupport(car,panel,part){
  const label=car.id+' '+part.name
  const p=new Vector3(),near=panel.contacts.map(()=>Infinity),edge=axes.map(()=>-Infinity)
  for(const mesh of part.children){
    const pos=mesh.geometry.attributes.position
    for(let i=0;i<pos.count;i++){
      p.fromBufferAttribute(pos,i).applyMatrix4(mesh.matrix)
      for(let j=0;j<near.length;j++)near[j]=Math.min(near[j],p.distanceToSquared(panel.contacts[j]))
      for(let j=0;j<edge.length;j++)edge[j]=Math.max(edge[j],p.dot(axes[j]))
    }
  }
  // An invented support (e.g. a mirrored tow eye) makes a steel end
  // balance above the road. Every point should touch the bent pressing.
  const gap=Math.sqrt(Math.max(...near))
  assert.ok(gap<.014,label+' unsupported point '+gap)
  const deck=panel.bit===parts.bonnet||panel.bit===parts.boot||panel.bit===parts.wing
  for(const [j,axis] of axes.entries()){
    const support=Math.max(...panel.contacts.map(p=>p.dot(axis)))
    const buried=edge[j]-support
    assert.ok(buried<(deck?.022:.03),label+' beyond support '+buried+' at '+axis.toArray())
  }
}

function loseEnd(car,model,rear){
  const v=new Vehicle(battleTracks[1],car.dynamics)
  v.recover(474,0)
  if(rear)strike(v,{x:-.26,y:.54,z:2.147,nx:.18,nz:-1,closing:17,delta:11,along:3,material:'steel'})
  else strike(v,{x:.55,y:.56,z:-2.06,nx:-.27,nz:1,closing:23,delta:17,along:13,material:'rock'})
  placeCar(model.root,v)
  model.update(v.view,false,1)
  model.loose.update(v)
  return v
}

function lining(part){
  return part.getObjectByName('Inner lid pressing and latch')||part.getObjectByName('Liftgate interior card')
}

test('the actual folded guards, wings and panels rest on their own faces and edges',async t=>{
  canvas(t)
  // The civilian Raid winch guard has an exposed one-sided bracket.
  for(const car of [...battleCars,cars.find(c=>c.dynamics.raid)]){
    const model=await car.exterior(),d=car.dynamics
    model.prepareStage()
    for(const rear of [false,true]){
      const v=loseEnd(car,model,rear)
      const bits=rear?[parts.back,parts.boot]:[parts.front,parts.bonnet]
      if(rear&&car.battle)bits.push(parts.wing)
      for(const bit of bits){
        const panel=v.condition.panels.find(b=>b.bit===bit)
        const part=model.loose.children.find(o=>o.userData.part===bit)
        assert.ok(panel&&part,car.id+' missing part '+bit)
        checkSupport(car,panel,part)
        // The full engine cover, Break liner and pickup gate have their
        // own stampings. Do not layer a second skin on those parts.
        const needed=bit===parts.bonnet?d.rearEngine:bit===parts.boot&&d.loads.key!=='m461'&&!d.pickup&&!d.estate&&!d.rearEngine
        assert.equal(!!lining(part),!!needed,part.name)
      }
      model.loose.clear()
    }
    model.dispose?.()
  }
})

// Rivals have a coarser triangle grid. A valid support can be well
// inside a large face, so measure distance to the actual live triangles.
function nearest(part,contacts){
  const triangle=new Triangle(),q=new Vector3()
  const gaps=contacts.map(()=>Infinity)
  for(const mesh of part.children){
    const {index,attributes,drawRange}=mesh.geometry
    const points=Array.from({length:attributes.position.count},(_,i)=>
      new Vector3().fromBufferAttribute(attributes.position,i).applyMatrix4(mesh.matrix))
    const at=i=>points[index?.array[i]??i]
    const end=Math.min(index?.count??points.length,drawRange.start+drawRange.count)
    for(let i=drawRange.start;i<end;i+=3){
      triangle.set(at(i),at(i+1),at(i+2))
      for(const [j,p] of contacts.entries()){
        if(gaps[j]<.004)continue
        triangle.closestPointToPoint(p,q)
        const gap=p.distanceTo(q)
        if(gap<gaps[j])gaps[j]=gap
      }
    }
  }
  return Math.max(...gaps)
}

function probe(part,liner,gate){
  const ray=new Raycaster()
  part.updateWorldMatrix(true,true)
  const direction=gate?new Vector3(0,0,-1):new Vector3(0,-1,0)
  ray.ray.direction.copy(direction).transformDirection(part.matrixWorld)
  let hits=0
  for(const x of [-.47,-.24,0,.24,.47])for(const offset of [-.18,0,.18]){
    if(gate)ray.ray.origin.set(x,offset-.2,2)
    else ray.ray.origin.set(x,2,offset)
    ray.ray.origin.applyMatrix4(part.matrixWorld)
    const surfaces=ray.intersectObjects(part.children,false)
    const top=surfaces.find(h=>h.object!==liner),back=surfaces.find(h=>h.object===liner)
    if(!top||!back)continue
    assert.ok(back.distance>=top.distance-.001,part.name+' lining outside the skin')
    hits++
  }
  assert.ok(hits>=5,part.name+' missing backside')
  // From below the bent bonnet, heat extractor trays should be behind
  // the pressing. Project a sample across each of the ten slotted trays.
  const vent=part.getObjectByName('Heat extractors skin')
  if(!vent)return
  const pos=vent.geometry.attributes.position
  ray.ray.direction.set(0,1,0).transformDirection(vent.matrixWorld)
  let samples=0
  for(let i=0;i<pos.count;i+=5){
    ray.ray.origin.fromBufferAttribute(pos,i).applyMatrix4(vent.matrixWorld)
    ray.ray.origin.addScaledVector(ray.ray.direction,-1)
    const linerHit=ray.intersectObject(liner,false)[0]
    if(!linerHit)continue
    assert.ok(linerHit.distance<1,part.name+' vent lip through the liner')
    samples++
  }
  assert.ok(samples>pos.count*.15)
}

test('a rival carries its liner and latch only after release and frees them at reset',async t=>{
  canvas(t)
  for(const car of battleCars){
    const model=await car.rival()
    assert.equal(lining(model.root),undefined)
    for(const rear of [false,true]){
      const v=loseEnd(car,model,rear),bit=rear?parts.boot:parts.bonnet
      const panel=v.condition.panels.find(b=>b.bit===bit)
      const part=model.loose.children.find(o=>o.userData.part===bit)
      const gap=nearest(part,panel.contacts)
      assert.ok(gap<.026,car.id+' '+part.name+' missing support by '+gap)
      const liner=lining(part)
      if(rear&&(car.dynamics.pickup||car.dynamics.loads.key==='m461')){
        assert.equal(liner,undefined)
        model.loose.clear()
        continue
      }
      assert.ok(liner,part.name)
      assert.ok(liner.geometry.index.count<3000*3)
      assert.equal(liner.material.map,null)
      probe(part,liner,rear&&car.dynamics.estate)
      let freed=0
      for(const resource of [liner.geometry,liner.material])resource.addEventListener('dispose',()=>freed++)
      model.loose.clear()
      assert.equal(freed,2)
    }
    model.dispose()
  }
})
