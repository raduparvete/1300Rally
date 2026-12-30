import test from 'node:test'
import assert from 'node:assert/strict'
import {treadGeometry,treadLooks} from '../src/cars/treads.js'
import {tyreKeys} from '../src/tyreSets.js'
import {createExterior} from '../src/cars/dacia1300/exterior.js'
import {cars} from '../src/cars/index.js'
import {Raycaster,Vector3} from 'three'

const triangles=g=>(g.index?.count??g.attributes.position.count)/3
test('each tyre set has its own mould that fits the wheel arch and rolls at the same radius',()=>{
  assert.deepEqual([...treadLooks].sort(),[...tyreKeys].sort())
  const gaps={}
  for(const look of treadLooks){
    const {rubber,studs}=treadGeometry(look),p=rubber.attributes.position
    let widest=0,crown=0
    const covered=new Uint8Array(3600)
    for(let i=0;i<p.count;i++){
      const r=Math.hypot(p.getY(i),p.getZ(i))
      widest=Math.max(widest,Math.abs(p.getX(i)));crown=Math.max(crown,r)
    }
    // Rubber that touches the road, measured along the middle of the tread.
    for(let i=0;i<p.count;i+=3){
      const at=[0,1,2].map(j=>[p.getX(i+j),p.getY(i+j),p.getZ(i+j)])
      if(at.some(v=>Math.hypot(v[1],v[2])<.2885||Math.abs(v[0])>.036))continue
      const a=at.map(v=>Math.atan2(v[2],v[1])),low=Math.min(...a),high=Math.max(...a)
      if(high-low>1)continue
      for(let k=Math.floor((low+Math.PI)/(2*Math.PI)*3600);k<=(high+Math.PI)/(2*Math.PI)*3600;k++)covered[k%3600]=1
    }
    gaps[look]=1-covered.reduce((a,b)=>a+b)/3600
    assert.ok(widest<.0855,`${look} is ${widest} m to the side`)
    assert.ok(crown>.2885&&crown<.2955,`${look} stands at ${crown} m`)
    assert.ok(triangles(rubber)<13500,`${look} has ${triangles(rubber)} triangles`)
    assert.equal(!!studs,look==='studded')
    if(!studs)continue
    const s=studs.attributes.position
    let tip=0
    for(let i=0;i<s.count;i++)tip=Math.max(tip,Math.hypot(s.getY(i),s.getZ(i)))
    assert.ok(tip-crown>.001&&tip<.2965,`pins stand ${tip}`)
    assert.ok(triangles(studs)/24>=180)
  }
  // The open gravel tread leaves far more room between blocks.
  assert.ok(gaps.gravel>=gaps.road)
})

test('the player car swaps all four treads and puts the works tyres back',()=>{
  const noop=()=>{},paint=new Proxy({measureText:t=>({width:8*t.length}),createLinearGradient:()=>({addColorStop:noop}),createRadialGradient:()=>({addColorStop:noop})},{get:(o,k)=>o[k]??noop})
  globalThis.document={createElement:()=>({getContext:()=>paint})}
  try{
    const car=createExterior(),blocks=[],pins=()=>{let n=0;car.root.traverse(o=>{if(o.name==='Tyre studs')n++});return n}
    car.root.traverse(o=>{if(o.isMesh&&o.material.name==='Tread edge')blocks.push(o)})
    assert.equal(blocks.length,4)
    const works=blocks[0].geometry
    car.fitTyres('studded')
    assert.ok(blocks.every(o=>o.geometry!==works&&o.geometry===blocks[0].geometry))
    assert.equal(pins(),4)
    car.fitTyres('snow')
    assert.equal(pins(),0)
    car.fitTyres()
    assert.ok(blocks.every(o=>o.geometry===works))
  }finally{delete globalThis.document}
})

test('every car has rubber under the blocks of the other tyres, and they leave the face of the wheel free',()=>{
  const noop=()=>{},paint=new Proxy({measureText:t=>({width:8*t.length}),createLinearGradient:()=>({addColorStop:noop}),createRadialGradient:()=>({addColorStop:noop}),getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(4*w*h)}),createImageData:(w,h)=>({data:new Uint8ClampedArray(4*w*h)})},{get:(o,k)=>o[k]??noop,set:()=>true})
  globalThis.document={createElement:()=>({getContext:()=>paint})}
  const ray=new Raycaster(),from=new Vector3(),to=new Vector3()
  // First surface on the way between two points given in the wheel's own frame.
  const hit=(wheel,meshes,a,b)=>{
    wheel.localToWorld(from.set(...a));wheel.localToWorld(to.set(...b))
    ray.set(from,to.sub(from).normalize());ray.far=.5
    return ray.intersectObjects(meshes,false)[0]
  }
  try{
    for(const entry of cars){
      const car=createExterior(entry.livery)
      car.root.updateMatrixWorld(true)
      const wheels=[];car.root.traverse(o=>{if(o.isMesh&&o.material.name==='Tread edge'&&/^(Front|Rear) /.test(o.parent.parent?.name))wheels.push(o.parent)})
      assert.equal(wheels.length,4,entry.id)
      const wheel=wheels[1],casing=wheel.children.filter(o=>o.material.name==='Tire compound')
      const spots=[.13,.16,.18,.19,.2,.215,.23].flatMap(r=>[.2,1.9,3.3].map(t=>[r*Math.cos(t),r*Math.sin(t)]))
      const face=()=>spots.map(([y,z])=>hit(wheel,wheel.children,[.2,y,z],[0,y,z])?.distance??-1)
      const before=face()
      for(const look of treadLooks){
        car.fitTyres(look)
        for(const x of [-.05,-.02,0,.02,.05])for(const t of [.1,1.3,2.9,4.4]){
          const found=hit(wheel,casing,[x,.36*Math.cos(t),.36*Math.sin(t)],[x,0,0])
          assert.ok(found,`${entry.id} is open between the ${look} blocks at ${x}`)
          const at=wheel.worldToLocal(found.point.clone()),r=Math.hypot(at.y,at.z)
          assert.ok(r>.272&&r<.2835,`${entry.id} has its casing at ${r}`)
        }
        face().forEach((d,i)=>assert.ok(Math.abs(d-before[i])<1e-6,`${look} tyres cover the wheel of the ${entry.id} at ${spots[i]}`))
      }
    }
  }finally{delete globalThis.document}
})
