import test from 'node:test'
import assert from 'node:assert/strict'
import {Raycaster} from 'three'
import {cars} from '../src/cars/index.js'
import {battleCars} from '../src/battle/cars.js'
import {battleTracks} from '../src/battle/tracks.js'
import {parts} from '../src/battle/breakage.js'
import {Vehicle} from '../src/physics.js'
import {strike,freshCondition} from '../src/damage.js'
import {shellFor} from '../src/cars/coachworks/profiles.js'

function canvas(t){
  const prev=globalThis.document,noop=()=>{}
  const paint=new Proxy({measureText:s=>({width:8*s.length}),
    createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
    createLinearGradient:()=>({addColorStop:noop}),createRadialGradient:()=>({addColorStop:noop})
  },{get:(o,k)=>o[k]??noop})
  globalThis.document={createElement:()=>({getContext:()=>paint})}
  t.after(()=>{if(prev)globalThis.document=prev;else delete globalThis.document})
}
const meshes=root=>{
  const list=[]
  root.traverseVisible(o=>{if(o.isMesh)list.push(o)})
  return list
}
const ray=new Raycaster()
function trace(objects,x,y,end){
  ray.ray.direction.set(0,0,-end)
  ray.ray.origin.set(x,y,3*end)
  return ray.intersectObjects(objects,false)
}
const first=(...args)=>trace(...args)[0]

test('tearing either bumper exposes a single deformable mounting assembly and keeps the opposite end intact',async t=>{
  canvas(t)
  for(const [list,rival] of [[cars,false],[battleCars,false],[battleCars,true]])for(const car of list){
    const model=await car[rival?'rival':'exterior']()
    const label=car.id+(rival?' compact':' driver')
    const get=name=>model.root.getObjectByName(name)
    const front=get('Front bumper mounts'),back=get('Rear bumper mounts')
    assert.ok(!front.visible&&!back.visible,label)
    const vehicle=new Vehicle(battleTracks[0],car.dynamics)
    const show=(condition,distance=1)=>{
      model.update({condition},false,distance)
      model.root.updateWorldMatrix(true,true)
    }
    for(const end of [-1,1]){
      const head=end<0,bit=head?parts.front:parts.back,assembly=head?front:back
      const tag=label+(head?' front':' rear')
      const c=freshCondition()
      c.missing=parts.bonnet|parts.boot|parts.wheels[0]
      show(c)
      assert.ok(!front.visible&&!back.visible,tag)
      c.missing|=bit
      show(c)
      assert.ok(front.visible===head&&back.visible!==head,tag)
      const visible=meshes(assembly)
      assert.equal(visible.length,1,tag)
      const [mount]=visible,g=mount.geometry,p=g.attributes.position,rest=p.array.slice()
      assert.ok(mount.castShadow&&mount.receiveShadow,tag)
      assert.ok(rest.every(Number.isFinite)&&g.attributes.normal.array.every(Number.isFinite),tag)
      if(rival){
        const body=get('Rival coachwork skin')
        assert.equal(mount.material,body.material)
        assert.equal(mount.customDepthMaterial,body.customDepthMaterial)
        assert.ok(g.userData.near<1600*3&&g.userData.distant<680*3,tag)
      }else assert.ok(p.count<3300*3,tag)
      // Shoot each empty frame horn in both LODs. A displaced fascia
      // or unsegmented plate would be closer than the hollow steel tube.
      const centre=car.dynamics.pickup?.467:car.dynamics.rearEngine?.407:car.battle?.448:.412
      const height=car.dynamics.pickup?.456:car.dynamics.rearEngine?head?.385:.436:
        car.liveries[0].family==='sport'?head?.464:.432:head?.41:.42
      for(const distance of rival?[1,80]:[1]){
        show(c,distance)
        const objects=meshes(model.root)
        for(const s of [-1,1]){
          const hit=first(objects,s*centre+.005,height+.006,end)
          assert.ok(hit?.object===mount,tag+' hidden by '+hit?.object?.name+' at '+distance+'m')
        }
        // The Vârf carries its radiator in the bed.
        if(car.dynamics.pickup&&head&&car.dynamics.radiatorAt!=='bed'){
          const outer=first(objects,.365,.494,-1)
          const inner=first(objects,.113,.493,-1)
          assert.ok(inner&&outer&&inner.distance>outer.distance+.003,tag+' radiator sits behind the opening')
          assert.ok(inner.distance-outer.distance<.12,tag+' open to daylight')
        }
      }
      vehicle.condition=freshCondition()
      strike(vehicle,{x:-centre,y:height,z:end*car.dynamics.halfLength*.945,nz:-end,
        closing:31,delta:24,along:2,material:'steel',carContact:true})
      vehicle.condition.missing|=c.missing
      for(const distance of rival?[1,80]:[1]){
        show(vehicle.condition,distance)
        assert.ok(rest.some((n,i)=>Math.abs(n-p.array[i])>.08),tag+' did not buckle')
        const objects=meshes(model.root)
        const hit=first(objects,-centre+.005,height+.006,end)
        assert.ok(hit?.object===mount,tag+' lost to deformed '+hit?.object?.name+' at '+distance+'m')
        if(!head){
          // Check *through* the exposed crossmember too. The apron now
          // covers the former body-test probes when the bumper is lost.
          for(const [x,y] of [[-.351,.412],[.117,.412],[.2925,.412],[.2925,.506]]){
            const skin=trace(objects,x,y+(car.dynamics.pickup?.07:0),1).find(h=>h.object!==mount)
            assert.ok(skin&&skin.point.z>1.3,tag+' missing sheet at '+x)
            assert.notEqual(skin.object.material.name,'Oiled castings and stampings',tag+' exposed powertrain at '+x)
          }
        }
      }
      show(freshCondition())
      assert.ok(!front.visible&&!back.visible)
      assert.deepEqual(p.array,rest,tag+' did not recover its undamaged shape')
    }
    if(car.dynamics.pickup){
      vehicle.condition=freshCondition()
      strike(vehicle,{x:.55,y:.56,z:-2.06,nx:-.27,nz:1,closing:23,delta:17,along:13,material:'rock'})
      vehicle.condition.missing|=parts.front|parts.bonnet
      for(const distance of rival?[1,80]:[1]){
        show(vehicle.condition,distance)
        const body=get('Sprung chassis')
        const chamber=get(rival?'Front engine bay skin':'Engine bay, radiator and electrical system')
        const skin=rival?get('Rival coachwork skin'):get('Shadows and cavities')
        assert.ok(body&&skin&&chamber.visible)
        // The tall inner wheelhouse lining used to poke up through the
        // painted shoulder beside the left strut and behind the reservoir.
        ray.ray.direction.set(0,-1,0)
        for(const z of [-1.57,-1.49])for(const x of [-.451,-.483]){
          ray.ray.origin.set(x,1.1,z)
          const [top]=ray.intersectObject(chamber,false),[liner]=ray.intersectObject(skin,false)
          assert.ok(top&&liner&&top.distance+.008<liner.distance,label+' at '+[x,z,distance])
        }
        ray.ray.direction.set(0,0,1)
        ray.ray.origin.set(-.391,.765,shellFor(car.livery).bonnet[1]-.083)
        const wall=ray.intersectObject(chamber,false)[0]
        assert.ok(wall&&wall.distance<.2,label+' open firewall '+wall?.distance+' at '+distance+'m')
      }
    }
    model.dispose?.()
  }
})
