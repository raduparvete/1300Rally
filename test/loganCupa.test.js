import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Box3,Raycaster,Vector3} from 'three'
import {cars} from '../src/cars/index.js'
import {battleCars} from '../src/battle/cars.js'
import {cagePaths} from '../src/cars/logan/rallyCabin.js'
import {field} from '../src/cars/logan/shape.js'

const noop=()=>{}
async function build(t,car,view='exterior',printed=[]){
  const prior=globalThis.document
  const paint=new Proxy({measureText:s=>({width:8*s.length}),createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
    createLinearGradient:()=>({addColorStop:noop}),createRadialGradient:()=>({addColorStop:noop}),
    fillText:s=>printed.push(String(s))},{get:(o,k)=>o[k]??noop})
  globalThis.document={createElement:()=>({getContext:()=>paint})}
  t.after(()=>{if(prior)globalThis.document=prior;else delete globalThis.document})
  const model=await car[view]()
  model.root?.updateMatrixWorld(true)
  return model
}
const road=cars.find(c=>c.id==='logan'),rally=cars.find(c=>c.id==='logan-cupa')
const materials=root=>{const all=new Set();root.traverse(o=>{if(o.isMesh)for(const m of [o.material].flat())all.add(m.name)});return all}
const gap=(p,a,b)=>{
  const d=b.clone().sub(a),t=Math.max(0,Math.min(1,p.clone().sub(a).dot(d)/d.lengthSq()))
  return p.distanceTo(a.clone().addScaledVector(d,t))
}

test('the rally Logan swaps the road trim for pins, straps, flaps, stickers and painted wheels',async t=>{
  const plain=materials((await build(t,road)).root),cup=materials((await build(t,rally)).root)
  for(const name of ['Silver wheel covers']){
    assert.ok(plain.has(name),'the road car has '+name)
    assert.ok(!cup.has(name),'the rally car has '+name)
  }
  for(const name of ['Tow straps','Mud flaps','Rally stickers','Painted rally wheel']){
    assert.ok(cup.has(name),'the rally car lacks '+name)
    assert.ok(!plain.has(name),'the road car has '+name)
  }
})

test('the roll cage stays inside the body and clear of both helmets',async t=>{
  const {root}=await build(t,rally)
  const paths=cagePaths(),names=paths.map(p=>p.name)
  for(const part of ['main hoop','side hoop','door bar','roof cross','backstay','windscreen bar','harness bar','diagonal'])assert.ok(names.includes(part),part)
  for(const {name,points} of paths)for(const p of points){
    if(p[1]>.45)assert.ok(field(...p)<-.0195,`${name} at ${p.map(v=>v.toFixed(3))} comes through the body`)
  }
  for(const title of ['Driver helmet','Navigator helmet']){
    const helmet=root.getObjectByName(title),v=new Vector3(),shell=[]
    assert.ok(helmet,title)
    helmet.traverse(o=>{
      const p=o.geometry?.attributes.position
      if(p)for(let i=0;i<p.count;i+=5)shell.push(v.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld).clone())
    })
    let least=Infinity,where
    for(const {name,points} of paths)for(let i=1;i<points.length;i++){
      const a=new Vector3(...points[i-1]),b=new Vector3(...points[i])
      for(const p of shell){const d=gap(p,a,b)-.0195;if(d<least){least=d;where=name}}
    }
    assert.ok(least>.04,`${title} is ${(least*1000).toFixed(0)} mm from the ${where}`)
  }
})

test('two bucket seats, no rear bench and no road carpet are left inside',async t=>{
  const [a,b]=[(await build(t,road)).root,(await build(t,rally)).root]
  const ray=new Raycaster(),down=new Vector3(0,-1,0)
  const under=(root,x,z)=>{ray.set(new Vector3(x,.95,z),down);return ray.intersectObject(root.getObjectByName('Cabin trim'),false)[0]?.point.y}
  // The bench of the road car, and the bare floor in its place.
  assert.ok(under(a,.32,.72)>.5,'rear bench of the road car')
  assert.ok(!(under(b,.32,.72)>.45),'rear bench of the rally car')
  // Both front seats are still there to sit on.
  for(const x of [-.4,.4])assert.ok(Math.abs(under(b,x,-.19)-.575)<.02,'bucket seat at '+x)
})

test('the driver gets a trip meter that follows the distance and speed',async t=>{
  const printed=[],{scene,update}=await build(t,rally,'cockpit',printed)
  assert.ok(scene.getObjectByName('Trip meter'))
  printed.length=0
  update({odometer:1234,speed:87.4})
  assert.ok(printed.includes('1.23')&&printed.includes('87'),'shows '+printed)
  // An unchanged reading leaves the picture alone.
  printed.length=0
  update({odometer:1234,speed:87.4})
  assert.ok(!printed.includes('1.23'))
  assert.ok(!(await build(t,road,'cockpit')).scene.getObjectByName('Trip meter'))
})

test('neither Logan is heavier to draw than the 1304 R',async t=>{
  const cost=async id=>{
    let draws=0,triangles=0
    const {root}=await build(t,cars.find(c=>c.id===id))
    root.traverseVisible(o=>{
      if(!o.isMesh)return
      draws++
      triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3
    })
    return {draws,triangles}
  }
  const limit=await cost('1304-r')
  for(const id of ['logan','logan-cupa']){
    const own=await cost(id)
    assert.ok(own.draws<=limit.draws&&own.triangles<=limit.triangles,`${id}: ${own.triangles} triangles in ${own.draws} draws`)
  }
})

test('road and rally Logans keep their own records but share one body and one set of loads',()=>{
  assert.notEqual(road.id,rally.id)
  assert.equal(road.dynamics.loads.key,rally.dynamics.loads.key)
  assert.ok(rally.dynamics.cup&&!road.dynamics.cup)
  assert.ok(rally.dynamics.mass>road.dynamics.mass,'cage, seats and spare outweigh the trim')
  const all=cars.flatMap(c=>c.liveries.map(l=>l.id))
  assert.equal(new Set(all).size,all.length)
  const pair=battleCars.filter(c=>c.id.startsWith('battle-logan'))
  assert.deepEqual(pair.map(c=>c.number??c.livery.number).map(String).sort(),['27','99'])
})

// Motion blur and the shadows in other headlights take the car's size from here.
// One stray point in a boot floor once made the rally Logans endlessly wide.
test('the measured outline of every car stays close to its bodywork',async t=>{
  for(const car of [...cars,...battleCars]){
    const {x,y,z,w}=(await build(t,car)).root.userData.shutterBounds
    assert.ok(x>.8&&x<1.25,car.id+' half width '+x)
    // The two whips on the ARO radio truck extend above the canvas.
    assert.ok(y>1.3&&y<(car.livery.radio?2.81:2.3),car.id+' height '+y)
    assert.ok(z<-1.9&&z>-2.7&&w>1.9&&w<2.8,car.id+' length '+z+' to '+w)
  }
})
