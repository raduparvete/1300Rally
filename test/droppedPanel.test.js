import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3,Object3D} from 'three'
import {battleTracks} from '../src/battle/tracks.js'
import {battleCars} from '../src/battle/cars.js'
import {BattleRace} from '../src/battle/race.js'
import {BattleTape} from '../src/battle/tape.js'
import {freshCondition,legReport,strike} from '../src/damage.js'
import {movePanels,panelAt} from '../src/droppedPanel.js'
import {Vehicle,neutralInput,stepSize as dt} from '../src/physics.js'
import {cars} from '../src/cars/index.js'
import {stages} from '../src/stages.js'
import {forkVehicle} from '../src/replay.js'
import {placeCar} from '../src/photography.js'
import {parts} from '../src/parts.js'
import {build} from './stageWorld.js'
import {seedFor} from './battleField.js'

const flat={width:10,length:500,surface:'asphalt',
  sample:s=>({s,x:0,y:0,z:-s,slope:0,bank:0,heading:0})}
const snap=b=>[b.age,b.rest,...b.x.toArray(),...b.q.toArray(),...b.velocity.toArray(),...b.momentum.toArray()]

function lose(v,side=false){
  const z=v.spec.halfLength-.095
  for(const end of [-1,1]){
    strike(v,{x:.18,y:.49,z:z*end,nz:-end,closing:19,delta:14})
  }
  if(side)for(const hand of [-1,1])strike(v,{x:hand*.71,y:.42,z:0,nx:-hand,closing:17,delta:8})
}

test('every release uses the correct hinge and bent pressing, including the Break hatch and Raid tailgate',()=>{
  for(const car of [...cars,...battleCars]){
    const v=new Vehicle(stages[0],car.dynamics)
    v.track=flat
    v.condition.lid=.55
    v.condition.trunk=.41
    v.condition.frontHang=.18
    v.condition.backHang=.12
    v.heave=v.pitch=v.roll=0
    lose(v,true)
    const panels=v.condition.panels
    assert.equal(panels.length,car.battle?7:car.dynamics.downforce&&!car.dynamics.pickup?5:4,car.id)
    for(const b of panels){
      assert.ok(snap(b).every(Number.isFinite),car.id)
      assert.ok(b.contacts.length>=6&&b.contacts.length<=26)
      // The Logan's bonnet tears off a hinge at the windscreen.
      if(b.bit===parts.bonnet)assert.ok(b.attitude.x*(car.dynamics.loads?.key==='logan'?-1:1)<-.2)
      if(b.bit===parts.boot||b.bit===parts.wing)
        assert.equal(Math.sign(b.attitude.x),v.spec.pickup?1:-1)
      if(b.bit===parts.left||b.bit===parts.right)
        assert.equal(Math.sign(b.centre.x),b.bit===parts.left?-1:1)
      const half=b.corners[7]
      for(const p of b.contacts)for(const key of ['x','y','z'])assert.ok(Math.abs(p[key])<=half[key]+1e-8)
    }
    assert.equal(legReport(v).condition.panels,null)
    assert.equal(freshCondition().panels,null)
  }
})

test('camera projection and rewind cannot integrate the live car or add sparks to its key',()=>{
  const v=new Vehicle(battleTracks[1],battleCars[3].dynamics)
  v.u=27
  lose(v,true)
  const copy=forkVehicle(v)
  const poses=v.condition.panels.map(snap)
  for(const b of v.condition.panels){
    const future=panelAt(b,1.74,v)
    assert.ok(future.age>1&&future.x.distanceTo(b.x)>5)
    assert.deepEqual(snap(future),snap(panelAt(b,1.74,v)))
  }
  assert.deepEqual(v.condition.panels.map(snap),poses)
  for(let n=0;n<240;n++){
    v.elapsed+=dt
    movePanels(v,dt)
  }
  assert.notDeepEqual(v.condition.panels.map(snap),poses)
  assert.deepEqual(copy.condition.panels.map(snap),poses)
  assert.ok(copy.condition.panels.every(b=>!b.scrapes.length))
})

test('a deflected bumper hits the donor on the return and cannot penetrate its engine',()=>{
  const v=new Vehicle(battleTracks[0],battleCars[6].dynamics)
  v.track=flat
  v.s=v.offset=v.yaw=v.roll=v.heave=v.pitch=0
  lose(v)
  const b=v.condition.panels.find(o=>o.bit===parts.front)
  v.condition.panels=[b]
  b.x.set(.04,.44,-3.3)
  b.velocity.set(0,0,20)
  b.momentum.set(0,0,0)
  b.q.identity()
  v.elapsed=b.age=.35
  for(let i=0;i<18;i++){
    v.elapsed+=dt
    movePanels(v,dt)
    assert.ok(b.x.z<-2.11)
  }
  assert.ok(b.velocity.z<10&&v.u<0)
  assert.ok(b.knocks.some(e=>e.material==='steel'&&e.speed>10))
})

test('real impacts leave bounded, rewindable knocks and only hard surfaces throw sparks',()=>{
  const landings=[]
  for(const surface of ['gravel','asphalt']){
    const v=new Vehicle(stages[0],cars[0].dynamics)
    v.track={...flat,width:80,surface}
    v.s=50;v.offset=v.yaw=0;v.u=25
    lose(v)
    // Parallel lanes keep these four material checks independent of
    // steel-on-steel knocks between the bumper and the two lids.
    for(const [i,b] of v.condition.panels.entries())b.x.x+=6*i
    v.s=5;v.u=0
    const frozen=forkVehicle(v),hits=new Map()
    let rubbed=false
    for(let n=0;n<600;n++){
      v.elapsed+=dt
      movePanels(v,dt)
      for(const b of v.condition.panels){
        if(b.scrapes.length)rubbed=true
        assert.ok(b.knocks.length<=4)
        const hit=b.knocks.at(-1)
        if(!hit)continue
        assert.equal(hit.material,surface==='gravel'?'dirt':'road')
        assert.ok(hit.at<=v.elapsed+1e-8&&hit.speed>1.4&&hit.force>0)
        assert.ok(Number.isFinite(hit.x+hit.y+hit.z)&&Math.abs(hit.y)<1e-6)
        const prior=hits.get(b.bit)
        if(hit!==prior)assert.equal(hit.index,(prior?.index??-1)+1)
        if(prior&&prior!==hit)assert.ok(hit.at-prior.at>=.085)
        hits.set(b.bit,hit)
      }
    }
    assert.ok(frozen.condition.panels.every(b=>!b.knocks.length&&!b.scrapes.length))
    assert.ok(v.condition.panels.every(b=>b.rest>=18&&!b.onKnock&&!b.onScrape))
    assert.equal(hits.size,4)
    assert.equal(rubbed,surface==='asphalt')
    landings.push(v.condition.panels.map(snap))
  }
  assert.notDeepEqual(landings[0],landings[1])
})

test('the Brașov yard shunt leaves no bumper under the building or pickup and replays from all seats',()=>{
  const track=battleTracks[0],world=build(track),car=battleCars[6]
  const race=new BattleRace({track,course:world.course,car,seed:seedFor(car,'31 08 14 33 12')})
  const tape=new BattleTape(),input=neutralInput(),poses=new Map()
  const v=race.player.vehicle,chassis=new Object3D(),p=new Vector3()
  for(let i=0;i<180;i++)race.stage(1,1/60)
  let previous,checked=0
  for(let i=0;i<1800;i++){
    input.gas=Number(i<732||i>=1212)
    tape.advance(race,input)
    if(!v.condition.panels)continue
    checked++
    placeCar(chassis,v)
    const b=v.condition.panels.find(a=>a.bit===parts.front)
    assert.ok(b&&v.condition.panels.some(a=>a.bit===parts.bonnet))
    if(previous)assert.ok(previous.distanceTo(b.x)<.17)
    // The part can settle beside the front wheel. A sphere around the
    // car incorrectly rejects that case, yet misses a tube under the nose.
    const local=chassis.worldToLocal(b.x.clone())
    assert.ok(local.z< -1.82||Math.abs(local.x)>v.spec.halfWidth+.2)
    previous=b.x.clone()
    for(const tip of b.contacts){
      p.copy(tip).applyQuaternion(b.q).add(b.x)
      if(b.age>.1){
        const q=chassis.worldToLocal(p.clone())
        // The truck's deep moulding reaches back beside its front tyres.
        assert.ok(q.z< -1.62||Math.abs(q.x)>.79||q.y>.93+v.heave||q.y<.24+v.heave)
        const tyre=Math.hypot(q.z+v.spec.wheelbase/2,q.y-v.spec.wheelRadius)
        assert.ok(tyre>v.spec.wheelRadius||Math.abs(q.x)>.8)
      }
      assert.ok(p.y>=world.course.ground(p.x,p.z)-.015)
      for(const o of world.course.near(p.x,p.z)||[]){
        if(o.yard!=='cabin'||p.y<o.y||p.y>o.y+o.h)continue
        const dx=p.x-o.x,dz=p.z-o.z
        assert.ok(Math.abs(dx*o.co+dz*o.si)>o.a-.004||Math.abs(dz*o.co-dx*o.si)>o.b-.004)
      }
    }
    if(i%41===0)poses.set(i+1,v.condition.panels.map(b=>[snap(b),structuredClone(b.knocks)]))
  }
  assert.ok(checked>370)
  assert.ok(v.condition.panels.every(b=>b.rest>=18))
  tape.mark(race)
  for(const seat of [0,5,4,3,2,1]){
    const reader=tape.reel(seat).reader()
    for(const [tick,state] of [...poses].reverse()){
      reader.atTick(tick)
      const owner=reader.field.entries.find(e=>e.index===0)
      assert.deepEqual(owner.vehicle.condition.panels.map(b=>[snap(b),b.knocks]),state)
    }
  }
})
