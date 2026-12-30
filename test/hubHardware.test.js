import test from 'node:test'
import assert from 'node:assert/strict'
import {Euler,Matrix4,Quaternion,Raycaster,Vector3} from 'three'
import {cars} from '../src/cars/index.js'
import {shellFor} from '../src/cars/coachworks/profiles.js'
import {battleCars} from '../src/battle/cars.js'
import {parts} from '../src/battle/breakage.js'
import {stubRadius} from '../src/hubs.js'
import {Vehicle,neutralInput} from '../src/physics.js'
import {stages} from '../src/stages.js'
import {strike,freshCondition} from '../src/damage.js'

// Keep real geometry, the damage masks, steering, axle travel and both
// index ranges. Only OffscreenCanvas painting is unavailable in Node.
function canvas(t){
  const prev=globalThis.document,noop=()=>{}
  const context=new Proxy({measureText:s=>({width:8*s.length}),
    createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
    createLinearGradient:()=>({addColorStop:noop}),createRadialGradient:()=>({addColorStop:noop})
  },{get:(o,k)=>o[k]??noop})
  globalThis.document={createElement:()=>({getContext:()=>context})}
  t.after(()=>{if(prev)globalThis.document=prev;else delete globalThis.document})
}
const visible=root=>{
  const meshes=[]
  root.traverseVisible(o=>{if(o.isMesh)meshes.push(o)})
  return meshes
}
const exposed=meshes=>meshes.filter(o=>/^Exposed (front|rear) (disc|drum)$/.test(o.name))
const arms=meshes=>meshes.find(o=>/^(Front|Rear) suspension skin$/.test(o.name))

function lowest(mesh){
  const {geometry:g}=mesh
  const point=new Vector3()
  let low=Infinity
  const end=g.drawRange.start+3*cost(mesh)
  for(let i=g.drawRange.start;i<end;i++){
    point.fromBufferAttribute(g.attributes.position,g.index?.array[i]??i).applyMatrix4(mesh.matrixWorld)
    low=Math.min(low,point.y)
  }
  return low
}
const cost=o=>{
  const g=o.geometry
  return Math.min(g.drawRange.count,g.index?.count??g.attributes.position.count)/3
}
// Probe the static wheelhouses from both sides with the covers fitted
// and again with every wheel, lid and hatch missing. A protruding toe
// board, boxed frame or storage tray catches a ray before the tub.
function checkLiners(model,car){
  const p=shellFor(car.livery),half=car.dynamics.wheelbase*.5
  const front=p?.eleven?.394:p?.logan?.446:p?.444:.455,rear=p?.pickup?.499:p?.logan?.523:front
  const probes=[[-half-.209,.37,front],[-half+.226,.379,front],
    [-half-.054,p?.raid?.718:p?.pickup?.657:.549,front],
    [half-.231,.433,rear],[half+.267,.376,rear],
    [half+.006,p?.eleven?.493:p?.pickup?.61:.522,rear]]
  for(const missing of [0,parts.wheels.reduce((flags,bit)=>flags|bit,parts.boot|parts.bonnet)]){
    // At a heave of zero the body frame is the world, on the lowered cars too.
    model.update({heave:0,condition:{...freshCondition(),missing}})
    model.root.updateMatrixWorld(true)
    const body=visible(model.root.getObjectByName('Sprung chassis'))
      .filter(o=>!o.material.transparent&&!o.name.endsWith('suspension skin'))
    for(const s of [-1,1])for(const [z,y,x] of probes){
      const ray=new Raycaster(new Vector3(1.25*s,y,z),new Vector3(-s,0,0))
      const [hit]=ray.intersectObjects(body,false)
      assert.ok(Math.abs(hit?.point.x-x*s)<.002,
        car.id+' liner at '+[s*x,y,z]+' hit '+hit?.object.name+' at x='+hit?.point.x)
    }
  }
  model.update()
}
function release(car,i){
  const v=new Vehicle(stages[0],car.dynamics),d=v.spec,s=i<2?-1:1,end=i%2?1:-1
  v.u=12
  strike(v,{x:s*d.track*.5,y:.32,z:end*d.wheelbase*.5,nx:-.9*s,ny:0,nz:-.6*end,
    closing:37,delta:29,along:3,material:'rock'})
  for(let n=0;n<36;n++)v.advance(neutralInput())
  assert.ok(v.condition.missing&parts.wheels[i])
  return v
}

for(const rival of [false,true])test((rival?'compact rivals':'player cars')+
  ' reveal only the broken hub and keep the brake on its physical contact patch',async t=>{
  canvas(t)
  for(const car of rival?battleCars:cars){
    const model=await (rival?car.rival():car.exterior())
    const {root}=model,before=visible(root)
    assert.equal(exposed(before).length,0)
    assert.equal(arms(before),undefined)
    checkLiners(model,car)
    for(let i=0;i<4;i++){
      const v=release(car,i),id=car.id+' wheel '+i
      model.update(v.view,false,2)
      root.updateMatrixWorld(true)
      const live=visible(root),lost=exposed(live),hub=lost[0]
      assert.equal(lost.length,1,id)
      assert.equal(hub.name,i%2===0?'Exposed front disc':
        car.livery.family==='eleven'||car.engineAt||car.dynamics.wild==='varf'?'Exposed rear disc':'Exposed rear drum',id)
      assert.ok(hub.castShadow&&hub.receiveShadow)
      assert.equal(hub.parent.children[0].visible,false)
      const floor=v.spec.wheelRadius+v.wheelDrop[i]-stubRadius
      assert.ok(Math.abs(lowest(hub)-floor)<1e-6,id)
      const local=hub.parent.position
      assert.ok(Math.abs(local.x-v.tyres[i].arm)<1e-6,id)
      assert.ok(Math.abs(local.z-((i%2?.5:-.5)*v.spec.wheelbase+v.tyres[i].setback))<1e-6,id)
      if(rival){
        const links=arms(live),budget=cost(links)+cost(hub)
        assert.ok(lowest(links)>=floor-.001,id+' link clearance')
        assert.ok(budget<3200,id+' detail cost '+budget)
        assert.equal(links.customDepthMaterial,hub.customDepthMaterial)
        assert.ok(hub.customDepthMaterial?.isMeshDepthMaterial)
        const bent=links.geometry.attributes.position.array.slice()
        model.update(v.view,false,76)
        assert.ok(cost(links)+cost(hub)<budget*.46,id+' distant cost')
        assert.ok(Math.abs(lowest(hub)-floor)<.006,id+' distant contact')
        assert.deepEqual(links.geometry.attributes.position.array,bent,id+' static pose')
        model.update({...v.view,heave:v.view.heave+.06},false,3)
        assert.notDeepEqual(links.geometry.attributes.position.array,bent,id+' sprung mounts')
        model.update(v.view,false,3)
        assert.deepEqual(links.geometry.attributes.position.array,bent,id+' rewind')
        // A live strike may also eject a guard or open a door. Isolate
        // just the missing wheel to measure its change in draw count.
        model.update({condition:{...freshCondition(),missing:parts.wheels[i]}})
        assert.equal(visible(root).length,before.length+1,id+' draws')
      }else{
        assert.ok(cost(hub)<7600,id+' player cost')
        assert.ok(live.length<before.length,id+' draws')
        assert.deepEqual(visible(hub.parent),[hub])
        if(i%2===0||car.engineAt){
          const rods=root.getObjectByName('Links, wishbones and dampers')
          const transform=new Matrix4(),p=new Vector3()
          for(let j=0;j<rods.count;j++){
            rods.getMatrixAt(j,transform)
            for(let k=0;k<rods.geometry.attributes.position.count;k++){
              p.fromBufferAttribute(rods.geometry.attributes.position,k).applyMatrix4(transform)
              if(p.x*local.x>0&&(i%2?p.z>.6:p.z<-.6))assert.ok(p.y>=floor-.001,id+' wishbone clearance')
            }
          }
        }
      }
      model.update()
      assert.equal(hub.visible,false)
      assert.equal(hub.parent.children[0].visible,true)
      assert.equal(visible(root).length,before.length)
    }
    model.dispose?.()
  }
})

test('a folded 1300 firewall stays behind the wheelhouse return above the left mud flap',async t=>{
  canvas(t)
  const car=cars[0],model=await car.exterior(),v=new Vehicle(stages[0],car.dynamics)
  v.recover(78)
  v.u=17
  strike(v,{x:-.66,y:.34,z:-1.21,nx:.87,ny:.01,nz:.46,closing:37,delta:29,along:3,material:'rock'})
  for(let i=0;i<70;i++)v.advance(neutralInput())
  model.update(v.view)
  model.root.updateMatrixWorld(true)
  const angle=new Quaternion().setFromEuler(new Euler(.157,2.269,0)).invert()
  const direction=new Vector3(0,0,-1).applyQuaternion(angle)
  const surfaces=visible(model.root).filter(o=>!o.material.transparent)
  for(const x of [.038,.05,.066,.079]){
    const pos=new Vector3(x,.065,2).applyQuaternion(angle).add(new Vector3(-.55,.251,-1.092))
    const [hit]=new Raycaster(pos,direction).intersectObjects(surfaces,false)
    assert.equal(hit?.object.name,'Shadows and cavities')
  }
})
