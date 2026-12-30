import test from 'node:test'
import assert from 'node:assert/strict'
import {cars} from '../src/cars/index.js'
import {stages} from '../src/stages.js'
import {Vehicle,neutralInput,stepSize} from '../src/physics.js'
import {Workshop} from '../src/workshop.js'
import {RallyTape,TapeReader} from '../src/replay.js'
import {engineTorque} from '../src/driveline.js'
import {fullBoost,spoolUp,turboTorque} from '../src/turbo.js'

const maxi=cars.find(c=>c.id==='1410-maxi'),spec=maxi.dynamics
const flat={width:4000,length:60_000,surface:'asphalt',splits:[],sample:()=>({slope:0,bank:0,curvature:0})}
// An engine held at one speed on a dynamometer.
const held=rpm=>({spec,rpm,gas:0,clutch:0,turbine:0,boost:0,condition:{}})
const run=(v,seconds,gas,seen=()=>{})=>{
  v.gas=gas
  for(let i=0;i<seconds/stepSize;i++){spoolUp(v,stepSize);seen((i+1)*stepSize)}
  return v
}
function lag(rpm){
  const v=run(held(rpm),4,0)
  let at
  run(v,4,1,t=>{if(v.boost>.95*fullBoost(spec,rpm))at??=t})
  return at
}

test('boost takes over a second to build at 3,000 rpm and under half a second at 5,500',()=>{
  const low=lag(3000),high=lag(5500)
  assert.ok(low>=1&&low<=1.6,`${low} s at 3,000`)
  assert.ok(high>.2&&high<.5,`${high} s at 5,500`)
  assert.ok(fullBoost(spec,3000)>1&&fullBoost(spec,5500)===spec.turbo.peak)
  assert.ok(fullBoost(spec,1500)<.1)
})

test('with full boost the engine gives the torque and the 260 PS on its data sheet, without it about half',()=>{
  for(const rpm of [2500,4000,5500,6500]){
    const v=run(held(rpm),6,1)
    assert.ok(Math.abs(turboTorque(v,rpm)-1)<.01,`${turboTorque(v,rpm)} at ${rpm}`)
  }
  const watts=engineTorque(6500,spec.torque)*6500*Math.PI/30*turboTorque(run(held(6500),6,1),6500)
  assert.ok(Math.abs(watts/735.49875-260)<2.6)
  const off=turboTorque(run(held(5500),4,0),5500)
  assert.ok(off>.4&&off<.6,`${off} without boost`)
  // Below the turbo's reach there is nothing to wait for.
  assert.ok(turboTorque(held(1300),1300)>.95)
})

test('the pressure is gone at once when the driver lifts, while the wheel spins on',()=>{
  const v=run(held(5500),3,1),wheel=v.turbine
  run(v,.2,0)
  assert.ok(v.boost<.1,`${v.boost} bar`)
  assert.ok(v.turbine>.8*wheel)
  // So a gear change costs far less than a closed throttle on the way in.
  let back
  run(v,1,1,t=>{if(v.boost>.9*fullBoost(spec,5500))back??=t})
  assert.ok(back<.6*lag(5500),`${back} s`)
  run(v,8,0)
  assert.ok(v.turbine<.2)
})

test('half a throttle makes less boost, a dead engine none',()=>{
  const half=run(held(5000),5,.5).boost
  assert.ok(half>.3*spec.turbo.peak&&half<.7*spec.turbo.peak,`${half} bar`)
  const v=run(held(5000),3,1)
  v.condition.failure='Engine seized';v.rpm=0
  run(v,5,1)
  assert.ok(v.boost<.01&&v.turbine<.2)
})

test('on the road the boost comes with the revs, drops at each gear change and lifts off the line',()=>{
  const v=new Vehicle(flat,spec)
  v.s=3000
  for(let i=0;i<3/stepSize;i++)v.stage(1,stepSize)
  assert.ok(v.boost>.2&&v.boost<.9,`${v.boost} bar on the start line`)
  let most=0,dip=9,gear=1,last=0
  for(let i=0;i<12/stepSize;i++){
    v.advance({...neutralInput(),analog:true,gas:1})
    assert.ok(Number.isFinite(v.boost)&&v.boost>=0&&v.boost<=spec.turbo.peak)
    most=Math.max(most,v.boost)
    if(v.gear!==gear){gear=v.gear;last=v.time}
    if(gear>1&&v.time-last<.3)dip=Math.min(dip,v.boost)
  }
  assert.ok(most>.97*spec.turbo.peak&&dip<.5*most,`${most} and ${dip} bar`)
  assert.equal(v.view.boost,v.boost)
  v.recover(3200)
  assert.equal(v.boost,0)
})

test('a replay gives back the same boost',()=>{
  const v=new Vehicle(stages[0],spec),tape=new RallyTape(),kept=new Map()
  for(let i=0;i<1500;i++){
    if(i%211===0)kept.set(tape.tick,[v.boost,v.turbine])
    tape.advance(v,{...neutralInput(),analog:true,gas:i%400<310?1:0})
  }
  const reader=new TapeReader(tape)
  for(const [tick,want] of [...kept].reverse()){
    const back=reader.atTick(tick)
    assert.deepEqual([back.boost,back.turbine],want,'tick '+tick)
  }
})

test('the garage engine makes a little boost on a blip and settles again',()=>{
  const shop=new Workshop(maxi)
  let most=0
  for(let i=0;i<240;i++){shop.update({...neutralInput(),gas:1},1/120);most=Math.max(most,shop.v.boost)}
  assert.ok(most>.1&&most<=spec.turbo.peak,`${most} bar`)
  for(let i=0;i<360;i++)shop.update(neutralInput(),1/120)
  assert.ok(shop.v.boost<.05&&Math.abs(shop.v.rpm-spec.idle)<150,`${shop.v.boost} bar, ${shop.v.rpm} rpm`)
})

test('none of the first ten cars knows what a turbo is',()=>{
  for(const car of cars.slice(0,10)){
    const v=new Vehicle(stages[0],car.dynamics)
    for(let i=0;i<60;i++)v.advance({...neutralInput(),gas:1})
    assert.equal(car.dynamics.turbo,undefined,car.id)
    assert.ok(!('boost' in v)&&!('turbine' in v)&&!('boost' in v.view),car.id)
  }
})
