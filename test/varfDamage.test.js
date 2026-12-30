import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3,Quaternion,Raycaster,Vector3} from 'three'
import {cars} from '../src/cars/index.js'
import {stages} from '../src/stages.js'
import {Vehicle,neutralInput} from '../src/physics.js'
import {strike,service,freshCondition} from '../src/damage.js'
import {parts} from '../src/parts.js'
import {samples} from '../src/panelSamples.js'
import {panelShape} from '../src/panelShape.js'
import {assemblyMass} from '../src/mass.js'
import {RallyTape,TapeReader} from '../src/replay.js'
import {coachwork,shown} from './studio.js'

const find=id=>cars.find(c=>c.id===id),varf=find('1304-varf')
const fresh=(car=varf)=>{const v=new Vehicle(stages[0],car.dynamics,undefined,null,car.livery);v.elapsed=3;return v}
const blow=(v,hit={})=>{v.elapsed+=1;return strike(v,{x:.1,y:.56,z:2.38,nx:0,nz:-1,closing:15,delta:12,material:'rock',...hit})}
const nose={z:-2.38,nz:1}
const lost=v=>Object.entries(parts).filter(([k,b])=>k!=='wheels'&&v.condition.missing&b).map(([k])=>k)
const names=['Front bumper assembly','Rear bumper assembly','Bonnet skin','Papuc tailgate','Rear wing']
const bits=[parts.front,parts.back,parts.bonnet,parts.boot,parts.wing]

test('a blow to the nose reaches the engine but no radiator, one to the tail only a little of it',()=>{
  const front=fresh(),back=fresh(),stock=fresh(find('1304-4x4'))
  blow(front,nose);blow(back,{closing:21,delta:17});blow(stock,nose)
  assert.ok(front.condition.motor>.1,`${front.condition.motor}`)
  assert.equal(front.condition.radiator,0)
  assert.ok(stock.condition.radiator>.3)
  assert.equal(back.condition.motor,0)
  assert.ok(back.condition.radiator>0&&back.condition.radiator<.5,`${back.condition.radiator}`)
})

test('the wing stands on the bed: it stays when the tailgate goes and breaks when the car lands on it',()=>{
  const v=fresh()
  for(let i=0;i<6&&!(v.condition.missing&parts.boot);i++)blow(v,{closing:12,delta:9.5,y:.8})
  assert.equal(lost(v).includes('boot'),true)
  assert.equal(lost(v).includes('wing'),false)
  const over=fresh();let hits=0
  while(!(over.condition.missing&parts.wing)&&hits++<6)blow(over,{y:1.6,z:1.98,nz:0,ny:-1,closing:8,delta:7})
  assert.ok(hits>0&&hits<5,`${hits}`)
  assert.equal(over.condition.missing&parts.boot,0)
  // Without it the rear axle loses its downforce.
  const press=missing=>{
    const v=new Vehicle(stages.find(t=>t.id==='dobrogea'),varf.dynamics,undefined,null,varf.livery);let load=0
    v.recover(300);v.condition.missing=missing
    for(let i=0;i<360;i++){
      v.u=50;v.v=v.rate=v.yaw=0;v.offset=0
      for(const t of v.tyres)t.speed=50
      v.advance({...neutralInput(),analog:true,gas:.5})
      if(i>=180)for(const t of v.tyres)if(!t.front)load+=t.vertical/180
    }
    return load
  }
  const gone=press(0)-press(parts.wing)
  assert.ok(gone>1500&&gone<2700,`${gone} N`)
})

test('bumpers, bonnet, tailgate, wing, doors and wheels all break and a repair brings them back',()=>{
  const ext=coachwork(varf.livery,o=>o.prepareStage?.()),v=fresh(),by=n=>ext.root.getObjectByName(n)
  const wheels=()=>ext.root.children.filter(o=>/^(Front|Rear) (left|right)$/.test(o.name)).map(o=>o.children[0])
  ext.update(v.view)
  assert.ok(names.every(n=>shown(by(n))),names.filter(n=>!shown(by(n))).join())
  assert.ok(wheels().length===4&&wheels().every(shown))
  for(let i=0;i<4;i++){blow(v,{closing:21,delta:17});blow(v,{...nose,closing:21,delta:17})}
  for(let i=0;i<4;i++)blow(v,{y:1.6,z:1.98,nz:0,ny:-1,closing:12,delta:10})
  for(const s of [-1,1]){
    blow(v,{x:.88*s,y:.6,z:-.1,nx:-s,nz:0,closing:12,delta:9})
    for(const z of [-1.34,1.34])for(let i=0;i<3;i++)blow(v,{x:.88*s,y:.33,z,nx:-s,nz:0,closing:24,delta:20})
  }
  const c=v.condition
  assert.equal(lost(v).join(),'front,back,bonnet,boot,wing')
  assert.ok(parts.wheels.every(b=>c.missing&b)&&c.doors[0].loose&&c.doors[2].loose)
  ext.update(v.view);ext.loose.update(v)
  for(const n of names)assert.ok(!shown(by(n)),n)
  assert.ok(!wheels().some(shown))
  assert.equal(ext.loose.children.length,9)
  for(const o of ext.loose.children){
    const size=new Box3().setFromObject(o).getSize(new Vector3()).toArray()
    assert.ok(o.children.length&&Math.max(...size)>.4&&Math.max(...size)<2.6,o.name+' '+size)
  }
  v.condition=freshCondition()
  ext.update(v.view);ext.loose.update(v)
  assert.ok(names.every(n=>shown(by(n)))&&wheels().every(shown)&&!ext.loose.children.length)
})

test('what comes off takes its own weight along and a repair refits it',()=>{
  // Composite panels are lighter than the pressed ones, the wing is not a trinket.
  const kg=Object.fromEntries(['front','back','bonnet','boot','wing'].map(k=>[k,assemblyMass(varf.dynamics,parts[k])]))
  assert.deepEqual(kg,{front:11,back:8,bonnet:8,boot:7,wing:12})
  const v=fresh(),whole=v.spec.mass,share=v.spec.frontShare
  for(let i=0;i<6&&!(v.condition.missing&parts.boot);i++)blow(v,{closing:12,delta:9.5,y:.8})
  assert.ok(!v.condition.failure&&v.spec.mass<=whole-7&&v.spec.frontShare>share)
  assert.ok(service(v)>0)
  assert.equal(v.condition.missing,0)
  assert.ok(Math.abs(v.spec.mass-whole)<1e-6&&Math.abs(v.spec.frontShare-share)<1e-9)
  // The wing goes from where it stands: high up and behind the axle.
  const w=fresh(),cg=w.spec.cgHeight
  for(let i=0;i<5&&!(w.condition.missing&parts.wing);i++)blow(w,{y:1.6,z:1.98,nz:0,ny:-1,closing:8,delta:7})
  assert.ok(cg-w.spec.cgHeight>.008,`${cg-w.spec.cgHeight}`)
})

test('every loose panel falls with the outline of the part it was',()=>{
  assert.deepEqual(Object.keys(samples.varf).sort(),['back','bonnet','boot','front','wing'])
  const ext=coachwork(varf.livery,o=>o.prepareStage?.())
  ext.update({heave:0});ext.root.updateMatrixWorld(true)
  const pose={roll:0,pitch:0,heave:0,condition:freshCondition()}
  names.forEach((name,i)=>{
    const node=ext.root.getObjectByName(name),box=new Box3()
    node.traverse(o=>{if(o.isMesh)box.expandByObject(o,true)})
    const {centre,half,attitude}=panelShape(varf.dynamics,{pose},bits[i]),at=box.getCenter(new Vector3()),size=box.getSize(new Vector3())
    assert.ok(centre.distanceTo(at)<.07,`${name}: ${centre.toArray()} for ${at.toArray()}`)
    assert.ok(half.clone().multiplyScalar(2).distanceTo(size)<.12,`${name}: ${half.toArray()} for ${size.toArray()}`)
    assert.ok(attitude.angleTo(new Quaternion())<1e-6)
  })
})

test('big drilled brakes fill the open wheels, at the back on the solid axle',()=>{
  const {root}=coachwork(varf.livery,{heave:0})
  root.updateMatrixWorld(true)
  for(const [name,z] of [['Front upright and caliper',-1.3375],['Rear axle caliper',1.3375]]){
    const brakes=root.getObjectsByProperty('name',name)
    assert.equal(brakes.length,2,name)
    const size=new Box3().setFromObject(brakes[0],true).getSize(new Vector3())
    assert.ok(size.y>.26&&size.y<.34,`${name} ${size.y}`)
    // Between the spokes the eye meets the disc, not a hole.
    const ray=new Raycaster();let seen=0
    for(let i=0;i<48;i++){
      const a=Math.PI*2*i/48
      ray.set(new Vector3(1.4,.313+.115*Math.cos(a),z+.115*Math.sin(a)),new Vector3(-1,0,0))
      const hit=ray.intersectObject(root,true).find(h=>shown(h.object))
      if(hit?.object.name===name||hit?.object.parent?.name===name)seen++
    }
    assert.ok(seen>12,`${name}: ${seen} of 48`)
  }
  assert.equal(root.getObjectsByProperty('name','Exposed rear drum').length,0)
})

test('rewinding a crash gives back the same car, part for part',()=>{
  const v=new Vehicle(stages.find(t=>t.id==='bicaz'),varf.dynamics,undefined,null,varf.livery),tape=new RallyTape(),kept=new Map()
  const state=v=>structuredClone({condition:v.condition,u:v.u,offset:v.offset,yaw:v.yaw,mass:v.spec.mass,share:v.spec.frontShare})
  v.recover(1900)
  v.u=36;v.yaw=.7;v.gear=4
  for(const t of v.tyres)t.speed=v.u
  for(let i=0;i<900;i++){
    if(i%37===0||i<120)kept.set(tape.tick,state(v))
    tape.advance(v,{...neutralInput(),analog:true,gas:1})
  }
  assert.ok(v.condition.missing,'nothing came off')
  kept.set(tape.tick,state(v))
  const reader=new TapeReader(tape)
  for(const [tick,was] of [...kept].reverse())assert.deepEqual(state(reader.atTick(tick)),was,'at '+tick)
})
