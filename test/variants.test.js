import test from 'node:test'
import assert from 'node:assert/strict'
import {cars,inLivery} from '../src/cars/index.js'
import {gate} from '../src/cars/dacia1300/movements.js'
import {Vehicle,neutralInput} from '../src/physics.js'
import {engineTorque,linkDrive} from '../src/driveline.js'
import {stages} from '../src/stages.js'
import {weigh} from '../src/mass.js'
import {garageScreen} from '../src/menus.js'
import {lineKey} from '../src/timing.js'
import {driverInput} from '../tools/pilot.js'

const car=id=>cars.find(v=>v.id===id)
const rally=car('1300-r100'),gordini=car('1300-807')
const paved={length:10000,surface:'asphalt',width:7,sample:()=>({bank:0,slope:0,curvature:0}),splits:[]}
const gas={...neutralInput(),gas:1}

test('independent vehicle setups, saved runs and road vs rally gearsets',()=>{
  const keys=new Set(cars.flatMap(c=>stages.map(t=>lineKey(c,t))))
  assert.equal(keys.size,cars.length*stages.length)
  for(const c of [rally,gordini]){
    assert.equal(inLivery(c,'tour'),c)
    assert.equal(c.dynamics.ratios.length,5)
  }
  assert.equal(gordini.dynamics.ratios[0],47/13)
  assert.equal(gordini.dynamics.ratios[4],29/31)
  assert.equal(gordini.dynamics.finalDrive,34/9)
  assert.ok(rally.dynamics.finalDrive>gordini.dynamics.finalDrive)
  const fifth=gate({gear:5}),reverse=gate({gear:-1})
  assert.ok(fifth.horizontal>gate({gear:3}).horizontal)
  assert.equal(fifth.horizontal,reverse.horizontal)
  assert.ok(fifth.longitudinal<reverse.longitudinal)
})
test('the 807-20 swap makes its DIN rating and the R100 peaks at 100 mechanical hp',()=>{
  for(const [spec,unit,power] of [[rally.dynamics,745.7,100],[gordini.dynamics,735.49875,113]]){
    const watts=rpm=>engineTorque(rpm,spec.torque)*Math.PI*rpm/30
    assert.ok(Math.abs(watts(6250)/unit-power)<.05)
    for(let n=1000;n<=spec.redline;n+=10)assert.ok(watts(n)/unit<power+.05)
  }
  assert.ok(Math.abs(engineTorque(4500,gordini.dynamics.torque)-140.24)<.1)
})
test('the short-box differential only redistributes wheel speed and cannot add energy',()=>{
  for(const delta of [0,.001,4,-3.1]){
    const a={speed:13+delta},b={speed:13}
    const sum=a.speed+b.speed,energy=a.speed**2+b.speed**2
    const d={omega:sum*.5*19,ratio:19,plates:rally.dynamics.differential,feed:0,limit:0,
      forward:0,reverse:0,step:.002,massForward:1,massReverse:1,sum:0,invI:1}
    linkDrive(d,a,b)
    assert.ok(Math.abs(a.speed+b.speed-sum)<1e-10)
    assert.ok(a.speed**2+b.speed**2<=energy+1e-10)
    assert.ok(Math.abs(a.speed-b.speed)<=Math.abs(delta)+1e-12)
    if(delta)assert.ok(Math.abs(a.speed-b.speed)<Math.abs(delta))
  }
})
test('five-speed boxes pull to fifth, shift below cut and stay distinct from a standing start',()=>{
  const cars=[rally,gordini].map(c=>{
    const v=new Vehicle(paved,c.dynamics,{rain:0,wetness:0})
    const at=[]
    while(v.time<75){
      v.advance(gas)
      at[v.gear]??=v.speed
    }
    assert.ok(v.rpm<=v.spec.redline+510&&v.gear===5)
    assert.ok(at.slice(1).every((speed,i)=>i===0||speed>at[i]+10))
    return {speed:v.speed,at}
  })
  assert.ok(cars[1].at[4]>cars[0].at[4]+9)
  assert.ok(cars[1].speed>cars[0].speed+8)
})
test('all additional cars can drive every route including standing water',()=>{
  for(const c of cars.slice(1))for(const track of stages){
    const v=new Vehicle(track,c.dynamics)
    let wet=0,light=0
    while(!v.finished&&!v.retired&&v.elapsed<(track.winter||track.hillclimb?500:300)){
      v.advance(driverInput(v,19))
      if(v.puddle>.28)wet++
      if(v.tyres.some(t=>t.lift>.35))light++
    }
    assert.ok(v.finished&&v.splits.length===track.splits.length)
    assert.equal(v.impactCount,0,c.id+' on '+track.id)
    if(track.id==='balea')assert.ok(wet>360&&light>200)
  }
})

test('Break entries share one class, retain distinct period equipment and have their own load bay',()=>{
  const wagon=car('1300-break')
  assert.equal(wagon.liveries.length,9)
  for(const key of ['id','registration','number'])
    assert.equal(new Set(wagon.liveries.map(e=>e[key])).size,wagon.liveries.length)
  for(const entry of wagon.liveries){
    const c=inLivery(wagon,entry.id)
    assert.equal(c.number,entry.number)
    assert.equal(c.headlights.length,entry.roadTrim?2:6)
    assert.equal(c.dynamics,wagon.dynamics)
    assert.equal(lineKey(c,stages[0]),lineKey(wagon,stages[0]))
    assert.notEqual(lineKey(c,stages[0]),lineKey(cars[0],stages[0]))
    const ui=garageScreen(c,8)
    assert.ok(ui.includes('Load bay')&&ui.includes(entry.name))
    assert.ok(wagon.liveries.every(e=>ui.includes('data-act="paint:'+e.id+'"')))
  }
  for(const c of cars.filter(c=>!c.estate))assert.ok(!garageScreen(c).includes('Load bay'))
})
test('the 54 PS four-speed Break carries more load behind the driver than the saloon',()=>{
  const w=car('1300-break').dynamics,s=car('1300-17').dynamics
  assert.ok(Math.abs(weigh('break',50,0).mass-960)<1e-8)
  assert.ok(w.frontShare>.56&&w.frontShare<.57&&w.frontShare<s.frontShare)
  assert.ok(w.cgHeight>s.cgHeight&&w.inertia>s.inertia)
  assert.ok(w.suspension.rear.spring>s.suspension.rear.spring)
  assert.deepEqual(w.ratios,s.ratios)
  assert.equal(w.wheelbase,s.wheelbase)
  assert.equal(w.ratios.length,4)
  const v=new Vehicle(paved,w,{rain:0,wetness:0})
  while(v.speed<100&&v.time<30)v.advance(gas)
  assert.ok(v.time>19.8&&v.time<22.5,v.time+' s')
  while(v.time<100)v.advance(gas)
  assert.ok(v.speed>133&&v.speed<140&&v.gear===4,v.speed+' km/h')
})
