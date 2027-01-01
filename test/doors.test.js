import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3,Raycaster,Vector3,Quaternion,ShaderLib} from 'three'
import {battleTracks} from '../src/battle/tracks.js'
import {battleCars} from '../src/battle/cars.js'
import {cars} from '../src/cars/index.js'
import {Vehicle} from '../src/physics.js'
import {Course} from '../src/scenery.js'
import {loadDoors,swingDoors,doorStations} from '../src/doorDamage.js'
import {strike,conditionStep,copyCondition,freshCondition,estimate,service,warning} from '../src/damage.js'

const vehicle=car=>new Vehicle(battleTracks[0],car.dynamics)
const bits=['Front left','Rear left','Front right','Rear right']
function contact(spec,slot){
  const [a,b]=doorStations(spec)[slot%2],s=slot<2?-1:1
  return {x:s*.81,y:.612,z:a*.34+b*.66,nx:-s,closing:11,delta:8,along:12,carContact:true}
}
function workshop(t){
  const prev=globalThis.document,noop=()=>{}
  const paint=new Proxy({measureText:s=>({width:8*s.length}),
    createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
    createLinearGradient:()=>({addColorStop:noop}),createRadialGradient:()=>({addColorStop:noop})
  },{get:(o,k)=>o[k]??noop})
  globalThis.document={createElement:()=>({getContext:()=>paint})}
  t.after(()=>{if(prev)globalThis.document=prev;else delete globalThis.document})
}

// Measure the finished meshes after the seating rig's model-specific
// translation and scale. The minima of the shoe and rim both matter when
// an open door gives a direct view into the footwell.
// The Logan seats its crew 50 mm further apart, on seats of its own.
function seatFit(model,name,logan){
  const across=logan?.4:.35
  const get=title=>model.root.getObjectByName(title)
  const suit=get('Harnesses and road book'),rig=suit.parent.parent
  const shell=get('Front left door hinges').parent
  const body=shell.children.filter(o=>o.geometry)
  const rim=new Box3().setFromObject(get('Steering rim')).min.y
  const ray=new Raycaster()
  const hit=(objects,x,y,z,up)=>{
    ray.ray.direction.set(0,up,0)
    ray.ray.origin.set(x,y,z)
    return ray.intersectObjects(objects,false)[0]?.point.y
  }
  const dz=rig===shell?0:rig.position.z
  const lift=rig===shell?0:Math.max(0,rig.position.y-.1)
  for(const s of [-1,1])for(const i of [-1,1]){
    const hip=rig.position.x+(across*s+i*.083)*rig.scale.x
    const heel=hip+i*((s<0&&i>0?.123:.095)-.083)*rig.scale.x
    const boot=hit([suit],heel,.3,dz-.446,1)
    const floor=hit(body,heel,.5+lift,dz-.446,-1)
    assert.ok(Math.abs(boot-floor)<.004,name+' carpet to heel')
    const seat=hit(body,hip,.77+lift,dz-.067,-1)
    const cloth=hit([suit],hip,.31,dz-.067,1)
    assert.ok(seat-cloth>0&&seat-cloth<.02,name+' seat contact')
    if(s<0){
      const top=hit([suit],hip,rim,dz-.144,-1)
      assert.ok(rim-top>.018&&top>cloth,name+' rim above thigh')
    }
    ray.ray.direction.set(s,0,0)
    ray.ray.origin.set(.53*s,cloth+.021,dz-.151)
    // The Raid's seat bolster uses the same material as the door card.
    const vinyl=get(logan?'Cabin trim':'Black vinyl')
    const door=ray.intersectObject(vinyl,false).find(hit=>vinyl.geometry.userData.doors
      .some(({index,start,count})=>index===(s<0?0:2)&&hit.face.a>=start&&hit.face.a<start+count))
    assert.ok(door?.distance>.056,name+' knees inside door cards')
  }
}

test('only a struck door can unlatch, with front-only hinges on the Sport and both Papucs',()=>{
  const two=['aro-m461','1410-sport','1304-4x4','1304-r','1410-maxi','1304-varf']
  for(const car of [...cars,...battleCars]){
    const v=vehicle(car),spec=v.spec
    const pair=two.includes(car.baseId??car.id)
    assert.equal(doorStations(spec).length,pair?1:2,car.name)
    const k=contact(spec,0)
    for(const override of [{x:-.28},{y:.16},{y:1.41},{ny:.8},{nx:.07},
      {breakaway:true,material:'sign'},...(pair?[{z:1.06}]:[])]){
      loadDoors(v,{...k,...override},23)
    }
    loadDoors(v,k,1.9)
    assert.equal(v.condition.doors,null)
    for(const i of pair?[0,2]:[0,1,2,3]){
      v.condition=freshCondition()
      strike(v,contact(spec,i))
      const d=v.condition.doors[i]
      assert.equal(d.loose,true,car.name+' '+bits[i])
      assert.equal(v.condition.doors.filter(Boolean).length,1)
      for(let j=0;j<5;j++)conditionStep(v,1/120)
      assert.equal(d.angle,0,'held against the other car')
      for(let j=5;j<36;j++)conditionStep(v,1/120)
      assert.ok(d.angle>.57&&d.angle<1.17&&d.drop>.044,car.name+' opens and sags')
      v.elapsed+=.4
      strike(v,contact(spec,i))
      assert.ok(d.rate<-.68,'next contact shuts the swinging panel')
    }
  }
})

test('check straps, hinge sag, cornering and airflow survive replay, rollovers and service',()=>{
  const v=vehicle(cars[0]),k=contact(v.spec,0)
  loadDoors(v,k,5.55)
  assert.equal(v.condition.doors[0].loose,false)
  loadDoors(v,k,5.55)
  assert.equal(warning(v.condition),'Door unlatched')
  assert.deepEqual(estimate(v.condition),[['Secure panels',5]])
  swingDoors(v,.35)
  const start=copyCondition(v.condition)
  const run=(ay,u,t,steps=1)=>{
    const copy={spec:v.spec,condition:copyCondition(start),ay,u}
    for(let i=0;i<steps;i++)swingDoors(copy,t/steps)
    return copy.condition.doors[0]
  }
  const left=run(8,0,.4),right=run(-8,0,.4),air=run(0,32,.4)
  assert.ok(left.angle>right.angle+.45&&left.angle>air.angle+.54)
  assert.ok(Math.abs(left.angle-run(8,0,.4,48).angle)<1e-8)
  assert.notEqual(start.doors[0],v.condition.doors[0])
  v.excursion={rotation:{x:1,y:0,z:0,w:0}}
  v.ay=200
  swingDoors(v,1.5)
  const d=v.condition.doors[0]
  assert.ok(d.drop<-.012&&d.angle<=1.234&&d.angle>.5)
  v.excursion=null
  assert.equal(service(v),5)
  assert.equal(v.condition.doors,null)
  assert.equal(start.doors[0].loose,true)
})

test('a standing rail and the ground support the open door, a broken rail releases it',()=>{
  const v=vehicle(cars[0]),p=v.track.sample(v.s)
  v.course=new Course(()=>0)
  const barrier=v.course.box({x:p.x-1.11*Math.cos(p.heading),y:p.y,z:p.z-1.11*Math.sin(p.heading)},
    .2,6,1.52,p.heading,'steel')
  strike(v,contact(v.spec,0))
  v.ay=7
  const d=v.condition.doors[0]
  for(let i=0;i<60;i++){
    swingDoors(v,1/120)
    assert.ok(d.angle<.193)
  }
  v.cleared.add(barrier.id)
  for(let i=0;i<66;i++)swingDoors(v,1/120)
  assert.ok(d.angle>.82)
  v.excursion={location:new Vector3(0,.866,0),centre:new Vector3(0,.5,0),
    rotation:new Quaternion(0,0,Math.SQRT1_2,Math.SQRT1_2)}
  swingDoors(v,1/120)
  assert.ok(d.angle<.06,'the scene floor closes the door on its side')
})

test('actual painted door apertures open at both rival detail levels and on all stock cars',async t=>{
  workshop(t)
  const ray=new Raycaster()
  ray.far=1.332
  for(const car of [...cars,...battleCars]){
    const v=vehicle(car),stations=doorStations(v.spec)
    const ai=!!car.rival,model=ai?await car.rival():await car.exterior()
    const get=name=>model.root.getObjectByName(name)
    const glass=get(ai?'Tinted laminated glass':'Smoked safety glass').geometry
    const {position,normal,paneSlot}=glass.attributes
    const rest=position.array.slice(),face=normal.array.slice()
    const slots=stations.length===2?[0,1,2,3]:[0,2]
    assert.deepEqual(glass.userData.doors.map(r=>r.index).sort(),slots)
    // In particular, the Break's third pane must not be tagged as the
    // front door on the opposite side.
    for(const {start,count,index} of glass.userData.doors){
      for(let i=start;i<start+count;i++)assert.equal(paneSlot.getX(i),index+1)
    }
    for(const [pass,open] of [false,true,false].entries()){
      v.condition.doors=open?bits.map((_,i)=>slots.includes(i)?
        {loose:true,angle:i%2?.95:1.04,drop:i%2?.091:.121}:null):null
      for(const range of ai?[2,100]:[2]){
        model.update(v.view,false,range)
        model.root.updateWorldMatrix(true,true)
        if(!pass&&!ai)seatFit(model,car.name,car.livery?.family==='logan')
        for(const i of slots){
          const s=i<2?-1:1,[a,b]=stations[i%2],id=car.name+' '+bits[i]+' at '+range
          const skin=get(ai?'Rival coachwork skin':i<2?'Driver’s livery':'Passenger’s livery')
          ray.ray.direction.set(-s,0,0)
          ray.ray.origin.set(2*s,.656,a*.33+b*.67)
          assert.equal(!!ray.intersectObject(skin,false)[0],!open,id+' painted opening')
          assert.equal(get(bits[i]+' door trim').visible,open,id+' card')
          assert.equal(get(bits[i]+' door jamb').visible,open,id+' sill')
          assert.equal(get(bits[i]+' door hinges').matrixAutoUpdate,false)
        }
      }
      if(open){
        const offsets=[0,0,0,0]
        for(let i=0;i<position.count;i++){
          const slot=paneSlot.getX(i)-1
          const delta=position.getX(i)-rest[i*3]
          if(!slots.includes(slot))assert.equal(delta,0,'fixed quarter or screen')
          else offsets[slot]=Math.max(offsets[slot],(slot<2?-1:1)*delta)
        }
        for(const i of slots)assert.ok(offsets[i]>.375,car.name+' '+bits[i]+' pane')
      }else{
        assert.deepEqual(position.array,rest)
        assert.deepEqual(normal.array,face)
      }
    }
    model.dispose?.()
  }
})

test('a second dent is pressed on the car, not baked into a swung hinge pose',async t=>{
  workshop(t)
  for(const car of [cars[0],battleCars[3]]){
    const v=vehicle(car)
    const model=car.rival?await car.rival():await car.exterior()
    const get=name=>model.root.getObjectByName(name)
    const g=get(car.rival?'Rival coachwork skin':'Driver’s livery').geometry
    const p=g.attributes.position.array
    const original=p.slice()
    strike(v,contact(v.spec,0))
    for(let i=0;i<41;i++)conditionStep(v,1/120)
    model.update(v.view)
    const raised=p.slice()
    assert.ok(raised.some((x,i)=>x<original[i]-.33))
    if(model.mirrors)assert.ok(model.mirrors.door.point[0]<-.87)
    v.elapsed=.44
    strike(v,{...contact(v.spec,0),z:-.64,y:.769,delta:9.6})
    for(let i=0;i<12;i++)conditionStep(v,1/120)
    model.update(v.view)
    const twice=p.slice(),bent=v.condition
    assert.ok(twice.some((x,i)=>Math.abs(x-raised[i])>.08))
    v.condition=freshCondition()
    model.update(v.view)
    assert.deepEqual(p,original)
    v.condition=bent
    model.update(v.view)
    assert.deepEqual(p,twice)
    service(v)
    model.update(v.view)
    assert.equal(get('Front left door jamb').visible,false)
    assert.ok(p.some((x,i)=>Math.abs(x-original[i])>.04),'service keeps panel dents')
    model.dispose?.()
  }
})

test('near-field door glass, trim and mirror follow the hinges while the centre mirror stays put',async t=>{
  workshop(t)
  for(const car of [cars[0],cars[4],cars[5],cars[6],cars.at(-1),battleCars[7]]){
    const cab=await car.cockpit(),condition=freshCondition()
    const left=cab.scene.getObjectByName('Left cabin side glass')
    const right=cab.scene.getObjectByName('Right cabin side glass')
    const at=o=>o.getWorldPosition(new Vector3())
    cab.update({condition,shoulder:true})
    const centre=at(cab.mirror),mirror=at(cab.outside)
    assert.ok(!left.visible&&!right.visible)
    condition.doors=[{loose:true,angle:.79,drop:.117},null,null,null]
    condition.corners[0].pane=.86
    cab.update({condition,shoulder:true})
    assert.ok(left.visible&&!right.visible)
    assert.ok(left.material.transparent&&!left.material.depthWrite)
    const shader={...ShaderLib.basic,uniforms:{}}
    left.material.onBeforeCompile(shader)
    assert.ok(shader.fragmentShader.includes('discard')&&shader.vertexShader.includes('paneSlot'))
    assert.equal(shader.uniforms.doorStrain.value.x,.86)
    assert.ok(at(cab.outside).x<mirror.x-.16)
    assert.ok(at(cab.mirror).distanceTo(centre)<1e-8)
    cab.update({shoulder:true})
    assert.ok(at(cab.outside).distanceTo(mirror)<1e-8&&!left.visible)
  }
})
