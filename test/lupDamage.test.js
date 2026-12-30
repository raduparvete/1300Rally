import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3,Quaternion,Raycaster,Vector3} from 'three'
import {cars} from '../src/cars/index.js'
import {stages} from '../src/stages.js'
import {Vehicle,neutralInput} from '../src/physics.js'
import {strike,service,freshCondition} from '../src/damage.js'
import {parts} from '../src/parts.js'
import {panelShape} from '../src/panelShape.js'
import {RallyTape,TapeReader} from '../src/replay.js'
import {coachwork,shown} from './studio.js'

const lup=cars.find(c=>c.id==='1300-break-lup')
const fresh=(car=lup)=>{const v=new Vehicle(stages[0],car.dynamics,undefined,null,car.livery);v.elapsed=3;return v}
const blow=(v,hit={})=>{v.elapsed+=1;return strike(v,{x:.1,y:.56,z:2.1,nx:0,nz:-1,closing:15,delta:12,material:'rock',...hit})}
const nose={z:-2.06,nz:1}
const lost=v=>Object.entries(parts).filter(([k,b])=>k!=='wheels'&&v.condition.missing&b).map(([k])=>k)

test('a blow to the nose reaches the engine, one to the tail does not',()=>{
  const front=fresh(),back=fresh()
  blow(front,nose);blow(back)
  assert.ok(front.condition.motor>.1&&front.condition.radiator>.1,`${front.condition.motor} and ${front.condition.radiator}`)
  assert.deepEqual([back.condition.motor,back.condition.radiator,back.condition.gearbox],[0,0,0])
})

test('bumpers, bonnet, tailgate, doors and all four wheels break and a repair brings them back',()=>{
  const ext=coachwork(lup.livery,o=>o.prepareStage?.()),v=fresh()
  const by=n=>ext.root.getObjectByName(n),names=['Front bumper assembly','Rear bumper assembly','Bonnet skin','Break tailgate']
  const wheels=()=>ext.root.children.filter(o=>/^(Front|Rear) (left|right)$/.test(o.name)).map(o=>o.children[0])
  ext.update(v.view)
  assert.ok(names.every(n=>shown(by(n)))&&wheels().length===4&&wheels().every(shown))
  for(let i=0;i<4;i++){blow(v,{closing:21,delta:17});blow(v,{...nose,closing:21,delta:17})}
  for(const s of [-1,1]){
    blow(v,{x:.8*s,y:.6,z:-.1,nx:-s,nz:0,closing:12,delta:9})
    for(const z of [-1.22,1.22])for(let i=0;i<3;i++)blow(v,{x:.8*s,y:.33,z,nx:-s,nz:0,closing:24,delta:20})
  }
  const c=v.condition
  assert.deepEqual(['front','back','bonnet','boot'].filter(k=>!lost(v).includes(k)),[])
  assert.ok(parts.wheels.every(b=>c.missing&b))
  assert.ok(c.doors[0].loose&&c.doors[2].loose)
  ext.update(v.view);ext.loose.update(v)
  for(const n of names)assert.ok(!shown(by(n)),n)
  assert.ok(!wheels().some(shown))
  for(const o of ext.loose.children){
    const size=new Box3().setFromObject(o).getSize(new Vector3())
    assert.ok(o.children.length&&Math.max(...size.toArray())>.4&&Math.max(...size.toArray())<2.6,o.name+' '+size.toArray())
  }
  v.condition=freshCondition()
  ext.update(v.view);ext.loose.update(v)
  assert.ok(names.every(n=>shown(by(n)))&&wheels().every(shown)&&!ext.loose.children.length)
})

test('without a wheel the car rests on a hub with a drum that is driven at the back too',()=>{
  const ext=coachwork(lup.livery,o=>o.prepareStage?.()),condition=freshCondition()
  condition.missing=parts.wheels.reduce((a,b)=>a|b,0)
  ext.update({condition,underside:true})
  const hubs=[]
  ext.root.traverse(o=>{if(/^Exposed/.test(o.name)&&shown(o))hubs.push(o.name)})
  assert.equal(hubs.length,4,hubs.join())
})

test('a lost bonnet leaves the engine bay behind, not a hole',()=>{
  const ext=coachwork(lup.livery,o=>o.prepareStage?.()),condition=freshCondition(),ray=new Raycaster()
  condition.missing=parts.bonnet
  ext.update({condition});ext.root.updateMatrixWorld(true)
  const seen=[],bay=new Box3(new Vector3(-.6,-.2,-3.4),new Vector3(.6,1.6,-.1)),box=new Box3()
  ext.root.traverseVisible(o=>{if(o.isMesh&&!o.material.transparent&&box.setFromObject(o).intersectsBox(bay))seen.push(o)})
  let open=0,n=0
  for(const lean of [0,-.25,-.6])for(let x=-.5;x<=.51;x+=.125)for(let z=-1.84;z<=-1;z+=.105){
    const aim=new Vector3(0,-1,lean).normalize()
    ray.set(new Vector3(x,.7,z).addScaledVector(aim,-2.5),aim)
    const [h]=ray.intersectObjects(seen,false)
    n++
    if(!h||h.point.y<.1)open++
  }
  assert.ok(open/n<.07,`${open} of ${n} lines of sight fall through`)
})

test('every loose panel falls with the outline of the part it was',()=>{
  const ext=coachwork(lup.livery,o=>o.prepareStage?.())
  ext.update({heave:0});ext.root.updateMatrixWorld(true)
  const pose={roll:0,pitch:0,heave:0,condition:freshCondition()}
  for(const [name,bit] of [['Front bumper assembly',parts.front],['Rear bumper assembly',parts.back],['Bonnet skin',parts.bonnet],['Break tailgate',parts.boot]]){
    const box=new Box3().setFromObject(ext.root.getObjectByName(name))
    const {centre,half,attitude}=panelShape(lup.dynamics,{pose},bit),at=box.getCenter(new Vector3()),size=box.getSize(new Vector3())
    assert.ok(centre.distanceTo(at)<.09,`${name}: ${centre.toArray()} for ${at.toArray()}`)
    assert.ok(half.clone().multiplyScalar(2).distanceTo(size)<.14,`${name}: ${half.toArray()} for ${size.toArray()}`)
    assert.ok(attitude.angleTo(new Quaternion())<1e-6)
  }
})

test('the roof rack flies off with its luggage and is back after a rewind',()=>{
  const ext=coachwork(lup.livery,o=>o.prepareStage?.()),v=fresh()
  const rack=ext.root.getObjectByName('Break roof carrier'),gear=ext.root.getObjectByName('Strapped equipment')
  assert.ok(v.carrier&&shown(gear))
  ext.update(v.view)
  const mount=rack.parent,at=new Vector3(345,-61,715)
  v.carrier.wear=1;v.carrier.body={q:new Quaternion().setFromAxisAngle(new Vector3(1,2,-1).normalize(),2.15),x:at}
  ext.update(v.view);ext.root.updateMatrixWorld(true)
  assert.ok(rack.getWorldPosition(new Vector3()).distanceTo(at)<1e-6)
  let o=gear;while(o&&o!==rack)o=o.parent
  assert.equal(o,rack,'the luggage stayed behind')
  ext.update();assert.equal(rack.parent,mount)
})

test('a roadside repair refits the lost panels and the full weight',()=>{
  const v=fresh(),whole=v.spec.mass,front=v.spec.frontShare
  for(let i=0;i<5&&!(v.condition.missing&parts.boot);i++)blow(v,{closing:14,delta:11})
  assert.ok(lost(v).includes('boot')&&!v.condition.failure,v.condition.failure+' '+lost(v))
  assert.ok(v.spec.mass<whole-8)
  assert.ok(service(v)>0)
  assert.equal(v.condition.missing,0)
  assert.ok(Math.abs(v.spec.mass-whole)<1e-6&&Math.abs(v.spec.frontShare-front)<1e-9)
})

test('rewinding a crash gives back the same car, part for part',()=>{
  const v=new Vehicle(stages.find(t=>t.id==='bicaz'),lup.dynamics,undefined,null,lup.livery),tape=new RallyTape(),kept=new Map()
  const state=v=>structuredClone({condition:v.condition,u:v.u,offset:v.offset,yaw:v.yaw,mass:v.spec.mass,share:v.spec.frontShare})
  v.recover(1900)
  v.u=38;v.yaw=-.8;v.gear=4
  for(const t of v.tyres)t.speed=v.u
  for(let i=0;i<900;i++){
    if(i%37===0||i<120)kept.set(tape.tick,state(v))
    tape.advance(v,{...neutralInput(),analog:true,gas:1})
  }
  assert.ok(v.condition.missing,'nothing broke')
  kept.set(tape.tick,state(v))
  const reader=new TapeReader(tape)
  for(const [tick,was] of [...kept].reverse())assert.deepEqual(state(reader.atTick(tick)),was,'at '+tick)
})
