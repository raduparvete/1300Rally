import test from 'node:test'
import assert from 'node:assert/strict'
import {cars} from '../src/cars/index.js'
import {radiatorPlume,strike,service,serviceTime,warning,enterLeg,legReport,conditionStep} from '../src/damage.js'
import {Vehicle,neutralInput,stepSize} from '../src/physics.js'
import {stages} from '../src/stages.js'
import {resolveVerge} from '../src/edges.js'
import {pauseScreen} from '../src/menus.js'
import {RallyTape,TapeReader,forkVehicle} from '../src/replay.js'

const plane={y:0,bank:0,slope:0,curvature:0}
const track={surface:'asphalt',length:1e4,width:30,sample:()=>plane,splits:[]}
const make=(idx=0)=>new Vehicle(track,cars[idx].dynamics)
const hit=(v,change={})=>strike(v,{x:-.55,y:.54,z:-2.06,nx:.21,nz:1,
  closing:17,delta:14,along:3,material:'rock',...change})
const run=(v,n)=>{for(let i=0;i<n;i++)v.advance({...neutralInput(),gas:.8})}

test('verge glances produce a shallow crease, a harder hit breaks lamps on the correct side',()=>{
  const scrape=new Vehicle(stages[0],cars[0].dynamics)
  Object.assign(scrape,{s:75,u:14,v:-2,offset:-scrape.track.width*.5-.53})
  resolveVerge(scrape,stepSize)
  const c=scrape.condition
  assert.ok(c.strikes.length===1&&c.strikes[0].depth<.03&&c.strikes[0].scar>0)
  assert.equal(c.lamps,0)
  assert.equal(serviceTime(c),0)
  const crash=make()
  hit(crash)
  assert.equal(crash.condition.lamps,1)
  assert.equal(crash.condition.crackSide,-1)
  hit(crash,{x:.61,z:2.08,nz:-1})
  assert.equal(crash.condition.lamps,9)
  assert.ok(crash.condition.strikes[0].depth>.2)
})

test('a deflating tyre loses pressure, alters steering and stays flat after recovery',()=>{
  const v=make(2)
  hit(v,{x:.79,z:-1.22,nx:-1,nz:0})
  assert.ok(v.condition.corners[2].puncture>.9)
  assert.equal(v.condition.corners[0].puncture,0)
  const left=make(2)
  hit(left,{x:-.79,z:-1.22,nx:1,nz:0})
  for(const car of [left,v]){
    for(let i=0;i<960&&car.s<25;i++)run(car,1)
    assert.ok(car.s>=25)
  }
  assert.ok(v.tyres[2].pressure<.31&&v.tyres[0].pressure>1.3)
  assert.ok(v.offset>.3&&left.offset<-.3)
  assert.equal(warning(v.condition),'Flat front right')
  v.recover(v.s)
  assert.ok(v.tyres[2].flat>.94&&v.tyres[2].bent>.08)
  assert.equal(v.condition.radiator,0)
})

test('coolant loss precedes excessive heat and power loss, service preserves time, fuel and bodywork',()=>{
  const v=make()
  v.impact=1
  hit(v,{x:.08})
  const c=v.condition
  assert.ok(c.radiator>.96&&c.temperature<90)
  v.gas=1;v.rpm=5600
  for(let i=0;i<24*120;i++)conditionStep(v,stepSize)
  assert.ok(c.coolant===0&&c.temperature>120&&c.power<.63)
  assert.equal(warning(c),'Engine hot')
  const dent=c.strikes,litres=v.litres
  v.penalty=5
  const cost=serviceTime(c)
  assert.ok(cost>=20&&cost%5===0)
  const menu=pauseScreen(track,true,v)
  assert.ok(menu.includes('Service +'+cost+' s')&&menu.includes('Engine & cooling'))
  assert.equal(service(v),cost)
  assert.equal(v.penalty,cost+5)
  assert.equal(v.condition.strikes,dent)
  assert.equal(v.condition.coolant,1)
  assert.equal(v.condition.power,1)
  assert.equal(v.condition.screen,0)
  assert.equal(v.litres,litres)
  assert.equal(service(v),0)
})
test('unrepaired condition follows a crew between stages and cannot be mutated by a retry',()=>{
  const v=make()
  hit(v);run(v,230);v.tyres[3].wear=.25
  const report=legReport(v),next=make()
  enterLeg(next,report)
  assert.equal(next.condition.strikes,v.condition.strikes)
  assert.equal(next.tyres[3].wear,.25)
  assert.equal(next.condition.events.length,0)
  assert.equal(next.penalty,0)
  assert.equal(next.tyres[0].flat,v.tyres[0].flat)
  const spare=forkVehicle(next)
  run(next,60)
  assert.deepEqual(spare.condition,report.condition)
  service(next)
  assert.ok(report.condition.radiator>.1)
  assert.equal(next.condition.lamps,0)
})
test('replays restore axle damage and cooling up to the exact tick of a repair',()=>{
  const v=make(),tape=new RallyTape(),controls={...neutralInput(),gas:.45}
  hit(v)
  const step=n=>{for(let i=0;i<n;i++)tape.advance(v,controls,{})}
  step(179)
  const before=structuredClone(v.condition)
  step(1);service(v);tape.mark(v);step(74)
  const reader=new TapeReader(tape)
  assert.equal(reader.atTick(180).condition.lamps,0)
  assert.deepEqual(reader.atTick(179).condition,before)
  assert.equal(reader.atTick(180).condition.strikes.length,1)
  assert.equal(reader.atTick(204).penalty,v.penalty)
})

import {CrashEffects,splinters} from '../src/fragments.js'
import {Group,Scene} from 'three'
import {placeCar} from '../src/photography.js'
test('impact fragments follow the same bounce trajectories on seek and clear on a fresh start',()=>{
  const v=new Vehicle(stages[0],cars[0].dynamics)
  v.s=117;v.u=25
  const p=hit(v,{material:'steel',breakaway:true})
  const items=splinters(p,v.track)
  assert.ok(items.some(k=>k.spark))
  const lenses=items.filter(k=>k.optic)
  assert.equal(lenses.length,25)
  assert.ok(lenses.every(k=>k.radius.y<.002))
  assert.ok(items.some(k=>k.flights.length>1&&!k.spark))
  const fx=new CrashEffects(new Scene(),{}),car=new Group()
  placeCar(car,v)
  v.elapsed=.14
  fx.update(v,car)
  assert.ok(fx.parts.count>0&&fx.sparks.count>0&&fx.steam.visible)
  assert.equal(fx.lenses.count,lenses.length)
  const data=fx.parts.instanceMatrix.array.slice(0,16*fx.parts.count)
  assert.ok(data.every(Number.isFinite))
  v.elapsed=2.1;fx.update(v,car)
  assert.ok(!fx.sparks.visible&&fx.parts.visible)
  v.elapsed=.14;fx.update(v,car)
  assert.deepEqual(fx.parts.instanceMatrix.array.slice(0,16*fx.parts.count),data)
  fx.update(new Vehicle(v.track,cars[1].dynamics),car)
  assert.ok(!fx.parts.visible&&!fx.lenses.visible&&!fx.sparks.visible&&!fx.steam.visible)
  fx.dispose()
})

test('front damage pulls while braking, a torn hose cannot disable the mechanical handbrake',()=>{
  const brake=side=>{
    const v=make()
    v.u=75/3.6;v.rpm=v.wheelRpm(v.u,3);v.gear=3
    if(side)hit(v,{closing:13.6,delta:13.6,x:.76*side,y:.3,z:-1.22,nx:-side,nz:0})
    for(let i=0;i<880;i++){
      v.advance({...neutralInput(),brake:1})
      if(v.speed<1.6)break
    }
    return v
  }
  const clean=brake(0),right=brake(1),left=brake(-1)
  assert.ok(right.odometer>clean.odometer+4)
  assert.ok(right.offset<-2&&left.offset>2)
  assert.ok(right.tyres[2].brake<.45*right.tyres[0].brake)
  assert.ok(right.condition.rack>0&&right.tyres[2].rim>0)
  assert.ok(pauseScreen(track,true,right).includes('Repair brakes'))
  const v=make()
  v.condition.corners[1].hose=1
  v.advance({...neutralInput(),hand:true})
  assert.ok(v.tyres[1].brake>0&&v.tyres[1].brake===v.tyres[3].brake)
})

test('oil starvation and boiling have different grace periods and a service window',()=>{
  for(const coolant of [false,true]){
    const v=make()
    hit(v,coolant?{x:.08}:{x:0,z:-1.32,y:.14,ny:1,nx:0,nz:0,closing:10,delta:8.8})
    const c=v.condition
    v.rpm=5600;v.gas=1
    for(let i=0;i<4800&&!c.failure;i++){
      v.elapsed+=stepSize
      conditionStep(v,stepSize)
      if(i===960){
        const copy=forkVehicle(v)
        assert.ok(!c.failure&&service(copy)>0)
        assert.equal(copy.condition.oil,1)
        assert.equal(copy.condition.temperature,83)
        assert.equal(copy.condition.power,1)
      }
    }
    assert.ok(c.failure.includes(coolant?'overheating':'oil starvation'))
    assert.ok(c.failedAt>(coolant?24:8)&&c.failedAt<(coolant?35:18))
    assert.equal(c.power,0)
    assert.equal(service(v),0)
  }
})

test('a destroyed engine cuts fuel and torque, winds down, cannot be recovered or scored',()=>{
  for(let i=0;i<cars.length;i++){
    const v=make(i)
    v.u=25;v.rpm=4990;v.gear=3
    const litres=v.litres
    hit(v,{x:0,nx:0,closing:22,delta:22,...(v.spec.rearEngine||v.spec.engineAt?{z:1.9,nz:-1}:{})})
    const reason=v.condition.failure
    assert.match(reason,/Engine/)
    const tape=new RallyTape(),gas={...neutralInput(),gas:1}
    tape.advance(v,gas)
    assert.ok(v.speed>50&&v.rpm>500&&!v.retired)
    for(let i=0;i<1200&&!v.retired;i++)tape.advance(v,gas)
    const reader=new TapeReader(tape)
    assert.ok(v.retired&&!v.finished)
    assert.ok(reader.atTick(tape.tick).retired)
    assert.ok(!reader.atTick(1).retired)
    for(const n of [v.speed,v.rpm,v.shaftForce,v.drive.kilowatts])assert.equal(n,0)
    assert.equal(v.litres,litres)
    const page=pauseScreen(track,true,v)
    assert.ok(page.includes('Retired')&&page.includes('Restart stage')&&page.includes(reason))
    assert.doesNotMatch(page,/Resume|Recover |Service \+/)
    v.recover(0);v.stage(1,.5);run(v,180)
    assert.equal(v.condition.failure,reason)
    assert.equal(v.rpm,0)
    assert.equal(v.speed,0)
    assert.equal(serviceTime(v.condition),0)
    assert.equal(make(i).condition.failure,'')
  }
})

test('successive side blows accumulate, while a severe joint or roof impact fails at its own location',()=>{
  const v=make()
  for(let n=0;n<3;n++){
    v.elapsed+=.35
    hit(v,{x:-.78,y:.64,z:0,nx:1,nz:0,closing:12,delta:12})
    if(n===0)assert.ok(!v.condition.failure)
  }
  assert.equal(v.condition.failure,'Chassis buckled')
  const joint=make()
  hit(joint,{x:.73,y:.32,z:-1.22,nx:-1,nz:0,closing:17,delta:17})
  assert.equal(joint.condition.failure,'Driveshaft broken')
  assert.equal(joint.condition.corners[2].joint,1)
  const roof=make()
  hit(roof,{x:.25,y:1.41,z:0,nx:0,ny:-1,nz:0,closing:17,delta:17})
  assert.equal(roof.condition.failure,'Roof structure collapsed')
})

test('the struck door takes the cracks, a loose rear catch survives recovery and service secures it',()=>{
  const v=make()
  hit(v,{x:.813,z:.81,y:.87,nx:-1,nz:0,closing:15,delta:12})
  const c=v.condition
  assert.ok(c.corners[3].pane>.5&&c.corners[2].pane<.18&&c.leftPane===0)
  hit(v,{x:.555,y:.603,z:2.104,nx:-.23,nz:-1,closing:14,delta:10})
  for(let i=0;i<200;i++)conditionStep(v,stepSize)
  assert.ok(c.rearScreen>.15&&c.rearCrack>0&&c.trunk>.015&&c.backHang>.12)
  const copy=forkVehicle(v)
  v.recover(10)
  assert.equal(v.condition.backHang,copy.condition.backHang)
  assert.ok(service(v)>0)
  for(const k of ['trunk','backHang','rearScreen','leftPane','rightPane'])assert.equal(v.condition[k],0)
  assert.ok(copy.condition.corners[3].pane>.5&&copy.condition.trunk>.015)
  assert.equal(copy.condition.strikes,v.condition.strikes)
})

test('a blow below the quarter light sweeps only that mirror, preserving damage until service',()=>{
  const v=make(3)
  const contact={x:-.817,y:.954,z:-.627,nx:1,nz:0,closing:5.8,delta:5,along:14}
  const before=forkVehicle(v)
  v.u=12
  hit(v,contact)
  const after=forkVehicle(v)
  const left=v.condition.corners[0].mirror
  assert.ok(left>.12&&left<.65)
  assert.equal(after.condition.corners[0].mirror,left)
  assert.equal(before.condition.corners[0].mirror,0)
  assert.ok(v.condition.corners.slice(1).every(w=>!w.mirror))
  v.recover(0)
  assert.equal(v.condition.corners[0].mirror,left)
  assert.equal(service(v),5)
  assert.equal(v.condition.corners[0].mirror,0)
  assert.equal(after.condition.corners[0].mirror,left)
  v.u=-7
  hit(v,{...contact,x:.816,nx:-1})
  assert.equal(v.condition.corners[2].mirror,-left)
  for(const change of [{y:.295},{z:1.04},{x:.12},{z:-1.46},{y:1.375}]){
    const u=make()
    hit(u,{...contact,...change,closing:18,delta:17})
    assert.ok(u.condition.corners.every(w=>!w.mirror))
  }
})

test('a breached cooling pack vents from the installed end at continuous times and can be rewound',()=>{
  const rig=new CrashEffects(new Scene(),{}),car=new Group()
  const centres=()=>{
    const a=rig.steam.instanceMatrix.array
    const points=[]
    for(let i=0;i<a.length;i+=16)if(a[i+2]>.0001)points.push([a[i+12],a[i+13],a[i+14]])
    return points
  }
  // The radiator of the Vârf stands in its bed. Its own tests watch that one.
  for(const entry of cars.filter(c=>c.dynamics.radiatorAt!=='bed')){
    const v=new Vehicle(stages[0],entry.dynamics)
    // Low behind its spoiler, the radiator of the Coastă steams below the lamps.
    const nose=entry.dynamics.radiatorAt==='nose',end=entry.rearEngine&&!nose?1:-1
    hit(v,{x:.18,y:.62,z:1.955*end,nx:0,nz:-end,closing:12,delta:11})
    v.elapsed=.178
    rig.update(v,car)
    assert.ok(rig.steam.visible,entry.name)
    const plume=centres()
    assert.ok(plume.length>=5)
    assert.ok(plume.every(([x,y,z])=>z*end>1.6&&x>0&&y>(nose?.37:.77)))
    v.elapsed=95.475
    rig.update(v,car)
    const first=Array.from(rig.steam.instanceMatrix.array)
    v.u=.01
    rig.update(v,car)
    const last=Array.from(rig.steam.instanceMatrix.array)
    assert.ok(last.every((n,i)=>Math.abs(n-first[i])<.01))
    v.elapsed=.178;v.u=0
    rig.update(v,car)
    assert.deepEqual(centres(),plume)
    service(v)
    rig.update(v,car)
    assert.ok(!rig.steam.visible)
  }
  rig.dispose()
})

test('pressurised spray follows the live split and does not replay the burst after service or a liaison',()=>{
  const v=make()
  v.elapsed=14
  hit(v,{x:-.27})
  const c=v.condition
  const p=radiatorPlume(v)
  assert.ok(c.rupture.x<0&&Object.isFrozen(c.rupture)&&p>.6)
  assert.equal(radiatorPlume(v,-.1),0)
  v.elapsed+=2
  for(let i=0;i<240;i++)conditionStep(v,stepSize)
  const faded=radiatorPlume(v)
  assert.ok(faded>.03&&faded<p*.28)
  const next=make()
  enterLeg(next,legReport(v))
  assert.ok(next.condition.rupture.at<0)
  assert.ok(radiatorPlume(next)>0&&radiatorPlume(next)<=faded)
  assert.equal(c.rupture.at,14)
  service(v)
  assert.ok(v.condition.strikes.length)
  assert.equal(v.condition.rupture,null)
  hit(v,{x:.267})
  assert.equal(v.condition.rupture.x,.267)
  assert.ok(radiatorPlume(v)>.6)
  v.condition.coolant=0
  assert.equal(radiatorPlume(v),0)
})
