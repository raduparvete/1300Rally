import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {Box3,Quaternion,Raycaster,Vector3} from 'three'
import {cars} from '../src/cars/index.js'
import {stages} from '../src/stages.js'
import {Vehicle,neutralInput} from '../src/physics.js'
import {strike,service,estimate,freshCondition} from '../src/damage.js'
import {parts} from '../src/parts.js'
import {samples} from '../src/panelSamples.js'
import {panelShape} from '../src/panelShape.js'
import {coolingPack} from '../src/cars/cooling.js'
import {faults} from '../src/copilotCar.js'
import {RallyTape,TapeReader} from '../src/replay.js'
import {coachwork,shown,under} from './studio.js'

const find=id=>cars.find(c=>c.id===id),maxi=find('1410-maxi')
const fresh=(car=maxi)=>{const v=new Vehicle(stages[0],car.dynamics);v.elapsed=3;return v}
const plain=()=>{const v=new Vehicle(stages.find(t=>t.id==='dobrogea'),maxi.dynamics);v.recover(300);return v}
// Head on into a rock, in the middle of either end or into one side.
const blow=(v,hit={})=>{v.elapsed+=1;return strike(v,{x:.1,y:.56,z:2.06,nx:0,nz:-1,closing:15,delta:12,material:'rock',...hit})}
const nose={z:-2.06,nz:1}
const lost=v=>Object.entries(parts).filter(([k,b])=>k!=='wheels'&&v.condition.missing&b).map(([k])=>k)

test('a blow to the tail reaches the engine, one to the nose only the radiator',()=>{
  const back=fresh(),front=fresh(),low=fresh(),ahead=fresh()
  blow(back);blow(front,nose)
  assert.ok(back.condition.motor>.1&&back.condition.gearbox>.1,`engine ${back.condition.motor}, gearbox ${back.condition.gearbox}`)
  assert.equal(back.condition.radiator,0)
  assert.ok(front.condition.radiator>.3)
  assert.deepEqual([front.condition.motor,front.condition.gearbox,front.condition.sump],[0,0,0])
  // The sump hangs behind the seats.
  const stone={x:0,y:.2,nx:0,ny:1,nz:0,closing:9,delta:9}
  blow(low,{...stone,z:.8});blow(ahead,{...stone,z:-1.5})
  assert.ok(low.condition.sump>.1&&ahead.condition.sump===0,`${low.condition.sump} and ${ahead.condition.sump}`)
  // The Sport keeps its engine in the nose.
  const sport=[fresh(find('1410-sport')),fresh(find('1410-sport'))]
  blow(sport[0]);blow(sport[1],nose)
  assert.ok(sport[0].condition.motor===0&&sport[1].condition.motor>.1)
  assert.ok(Math.abs(coolingPack(maxi.dynamics).z+1.77)<.16)
})

test('there is no rear window to break and the co-driver calls the rear lid a bonnet',()=>{
  const v=fresh();blow(v,{y:.9})
  assert.ok(v.condition.boot>.3)
  assert.equal(v.condition.rearScreen,0)
  assert.ok(!estimate(v.condition).some(([name])=>name==='Other glass'))
  assert.deepEqual(faults.find(f=>f.key==='boot').ids(v),['bonnetOpen'])
})

test('the wing tears off before the lid that carries it and takes its downforce along',()=>{
  const v=fresh(),whole=v.spec.mass
  let hits=0
  while(!(v.condition.missing&parts.wing)&&hits++<6)blow(v,{closing:7.5,delta:6})
  assert.ok(hits<6&&!(v.condition.missing&parts.boot),lost(v).join())
  assert.ok(v.spec.mass<whole-4)
  const pressed=v=>{
    const load=[0,0]
    for(let i=0;i<360;i++){
      v.u=50;v.v=v.rate=v.yaw=0;v.offset=0
      for(const t of v.tyres)t.speed=50
      v.advance({...neutralInput(),analog:true,gas:.5})
      if(i>=180)for(const t of v.tyres)load[t.front?0:1]+=t.vertical/180
    }
    return load
  }
  const [,whole2]=pressed(plain()),bare=plain()
  bare.condition.missing=parts.wing
  const [,less]=pressed(bare)
  assert.ok(whole2-less>1000&&whole2-less<1500,`rear axle ${whole2} N and ${less} N`)
  // A lid that goes takes the wing with it.
  const w=fresh()
  for(let i=0;i<5&&!(w.condition.missing&parts.boot);i++)blow(w,{closing:17,delta:14})
  assert.ok(w.condition.missing&parts.boot&&w.condition.missing&parts.wing)
})

test('both ends, both lids, the wing, the doors and all four wheels break and a repair brings them back',()=>{
  const ext=coachwork(maxi.livery,o=>o.prepareStage?.()),v=fresh()
  const by=n=>ext.root.getObjectByName(n),names=['Front bumper assembly','Rear bumper assembly','Bonnet skin','Boot lid','Rear wing']
  const wheels=()=>ext.root.children.filter(o=>/^(Front|Rear) (left|right)$/.test(o.name)).map(o=>o.children[0])
  ext.update(v.view)
  assert.ok(names.every(n=>shown(by(n)))&&wheels().length===4&&wheels().every(shown))
  for(let i=0;i<4;i++){blow(v,{closing:21,delta:17});blow(v,{...nose,closing:21,delta:17})}
  for(const s of [-1,1]){
    blow(v,{x:.8*s,y:.6,z:-.1,nx:-s,nz:0,closing:12,delta:9})
    for(const z of [-1.12,1.12])for(let i=0;i<3;i++)blow(v,{x:.8*s,y:.33,z,nx:-s,nz:0,closing:24,delta:20})
  }
  const c=v.condition
  assert.equal(lost(v).join(),'front,back,bonnet,boot,wing')
  assert.ok(parts.wheels.every(b=>c.missing&b))
  assert.ok(c.doors[0].loose&&c.doors[2].loose)
  ext.update(v.view);ext.loose.update(v)
  for(const n of names)assert.ok(!shown(by(n)),n)
  assert.ok(!wheels().some(shown))
  assert.equal(ext.loose.children.length,9)
  for(const o of ext.loose.children){
    const size=new Box3().setFromObject(o).getSize(new Vector3())
    assert.ok(o.children.length&&Math.max(...size.toArray())>.4&&Math.max(...size.toArray())<2.6,o.name+' '+size.toArray())
  }
  v.condition=freshCondition()
  ext.update(v.view);ext.loose.update(v)
  assert.ok(names.every(n=>shown(by(n)))&&wheels().every(shown)&&!ext.loose.children.length)
})

test('a lost lid leaves an engine bay behind, not a hole',()=>{
  const ext=coachwork(maxi.livery,o=>o.prepareStage?.()),condition=freshCondition(),ray=new Raycaster()
  for(const [bits,xs,zs,floor] of [[parts.boot|parts.wing|parts.back,.56,[1.12,2],.3],[parts.bonnet,.5,[-1.84,-1],.12]]){
    condition.missing=bits
    ext.update({condition});ext.root.updateMatrixWorld(true)
    // Only what stands under this lid: the rest cannot stop these rays.
    const seen=[],bay=new Box3(new Vector3(-xs-.1,-.2,zs[0]-1.6),new Vector3(xs+.1,1.6,zs[1]+.9)),box=new Box3()
    ext.root.traverseVisible(o=>{if(o.isMesh&&!o.material.transparent&&box.setFromObject(o).intersectsBox(bay))seen.push(o)})
    let open=0,n=0
    // Seen from behind and above, as from the chase camera.
    for(const lean of [0,-.25,-.6])for(let x=-xs;x<=xs+.01;x+=xs/4)for(let z=zs[0];z<=zs[1]+.001;z+=(zs[1]-zs[0])/8){
      const aim=new Vector3(0,-1,lean).normalize()
      ray.set(new Vector3(x,.7,z).addScaledVector(aim,-2.5),aim)
      const [h]=ray.intersectObjects(seen,false)
      n++
      if(!h||h.point.y<floor)open++
    }
    // A slit past the gearbox shows the road, as on any mid-engined car.
    assert.ok(open/n<.07,`${open} of ${n} lines of sight fall through part ${bits}`)
  }
})

test('a roadside repair refits the lost panels and the full weight',()=>{
  const v=fresh(),whole=v.spec.mass,front=v.spec.frontShare
  for(let i=0;i<4&&!(v.condition.missing&parts.boot);i++)blow(v,{closing:14,delta:11})
  assert.ok(lost(v).includes('boot')&&!v.condition.failure,v.condition.failure+' '+lost(v))
  assert.ok(v.spec.mass<whole-15&&v.spec.frontShare>front)
  assert.ok(service(v)>0)
  assert.equal(v.condition.missing,0)
  assert.ok(Math.abs(v.spec.mass-whole)<1e-6&&Math.abs(v.spec.frontShare-front)<1e-9)
})

test('every loose panel falls with the outline of the part it was',()=>{
  const ext=coachwork(maxi.livery,o=>o.prepareStage?.())
  ext.root.updateMatrixWorld(true)
  const pose={roll:0,pitch:0,heave:0,condition:freshCondition()}
  for(const [name,bit] of [['Front bumper assembly',parts.front],['Rear bumper assembly',parts.back],['Bonnet skin',parts.bonnet],
    ['Boot lid',parts.boot],['Rear wing',parts.wing]]){
    const node=ext.root.getObjectByName(name),box=new Box3()
    node.traverse(o=>{if(o.isMesh&&!(bit===parts.boot&&under(o,/^Rear wing$/)))box.expandByObject(o)})
    const {centre,half,attitude}=panelShape(maxi.dynamics,{pose},bit),at=box.getCenter(new Vector3()),size=box.getSize(new Vector3())
    assert.ok(centre.distanceTo(at)<.07,`${name}: ${centre.toArray()} for ${at.toArray()}`)
    assert.ok(half.clone().multiplyScalar(2).distanceTo(size)<.12,`${name}: ${half.toArray()} for ${size.toArray()}`)
    assert.ok(attitude.angleTo(new Quaternion())<1e-6)
  }
})

test('the contact shapes of the other cars are the ones they had',()=>{
  const {maxi:own,varf,coasta,cn4,m461,...others}=samples
  assert.ok(varf&&coasta&&cn4&&m461)
  assert.deepEqual(Object.keys(own).sort(),['back','bonnet','boot','front','wing'])
  assert.equal(createHash('sha1').update(JSON.stringify(others)).digest('hex'),'761565a9d646ead14d60582c4238bdf57963b5a2')
})

test('rewinding a crash gives back the same car, part for part',()=>{
  // At 130 km/h into the rocks beside the road through the Bicaz gorge.
  const v=new Vehicle(stages.find(t=>t.id==='bicaz'),maxi.dynamics),tape=new RallyTape(),kept=new Map()
  const state=v=>structuredClone({condition:v.condition,u:v.u,offset:v.offset,yaw:v.yaw,mass:v.spec.mass,share:v.spec.frontShare})
  v.recover(1900)
  v.u=36;v.yaw=.7;v.gear=4
  for(const t of v.tyres)t.speed=v.u
  for(let i=0;i<900;i++){
    if(i%37===0||i<120)kept.set(tape.tick,state(v))
    tape.advance(v,{...neutralInput(),analog:true,gas:1})
  }
  assert.equal(v.condition.missing&(parts.boot|parts.wing),parts.boot|parts.wing,'the lid stayed on')
  kept.set(tape.tick,state(v))
  const reader=new TapeReader(tape)
  for(const [tick,was] of [...kept].reverse())assert.deepEqual(state(reader.atTick(tick)),was,'at '+tick)
})
