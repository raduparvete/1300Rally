import test from 'node:test'
import assert from 'node:assert/strict'
import {cars,inLivery} from '../src/cars/index.js'
import {carGroups,carLabel} from '../src/carGroups.js'
import {battleCars,battleDonor} from '../src/battle/cars.js'
import {engineTorque} from '../src/driveline.js'
import {Vehicle,neutralInput} from '../src/physics.js'
import {powerText} from '../src/power.js'
import {weigh} from '../src/mass.js'
import {timesKey} from '../src/timing.js'
import {setLanguage} from '../src/language.js'
import {eventPhoto} from '../src/itinerary.js'
import {stages} from '../src/stages.js'
const find=id=>cars.find(c=>c.id===id)
const road={length:20000,surface:'asphalt',width:10,sample:()=>({bank:0,slope:0,curvature:0}),splits:[]}
const near=(x,y,tol,what)=>assert.ok(Math.abs(x-y)<=tol,`${what}: ${x} for ${y}`)

test('the two patrol cars are liveries of the 1300: same figures and times, with a siren of their own',()=>{
  const base=find('1300-17'),patrol=base.liveries.filter(e=>e.militie)
  assert.equal(find('1300-militie'),undefined)
  assert.deepEqual(base.liveries.map(e=>e.id),['ivory','tour','ruby','militia-arhiva','militia-circulatie'])
  assert.deepEqual(patrol.map(e=>[e.id,e.beacons,e.roadTrim,e.family]),[['militia-arhiva',2,true,undefined],['militia-circulatie',1,true,undefined]])
  assert.equal(new Set(base.liveries.map(e=>e.number)).size,5)
  for(const e of base.liveries){
    const car=inLivery(base,e.id),{siren,...rest}=car.sound
    assert.equal(car.dynamics,base.dynamics)
    assert.equal(!!siren,!!e.militie,e.id)
    assert.deepEqual(rest,base.sound)
    assert.equal(timesKey(car,false,false),timesKey(base,false,false))
    for(const t of stages)assert.ok(eventPhoto(t,car).includes(`/${t.id}-${e.id}.`),t.id+' '+e.id)
    assert.equal(battleDonor(car).baseId,'1300-17')
  }
  assert.ok(!base.sound.siren&&!battleCars.some(c=>c.sound.siren||c.livery.militie))
})
test('the CN4 carries the published figures of the last 1310',()=>{
  const car=find('1310-cn4'),d=car.dynamics
  near(weigh('cn4',50,0).mass,940,1e-6,'kerb weight')
  assert.equal(d.wheelbase,2.441)
  assert.equal(d.ratios.length,5)
  assert.equal(Math.max(...d.torque.map(t=>t[1])),120)
  near(engineTorque(5000,d.torque)*5000*Math.PI/30,50000,50,'watts at 5,000 rpm')
  assert.ok(car.liveries.length===3&&car.liveries.every(e=>e.cn4&&e.roadTrim&&!e.family))
  assert.equal(new Set(car.liveries.map(e=>e.registration)).size,3)
  const v=new Vehicle(road,d,{rain:0,wetness:0})
  let hundred
  for(let i=0;i<120*70;i++){
    v.advance({...neutralInput(),gas:1})
    if(!hundred&&v.speed>=100)hundred=i/120
  }
  near(v.speed,152,6,'top speed')
  near(hundred,15.5,3,'0 to 100 km/h')
})
test('the CN4 stands in the Legacy list with times and paints of its own and stays out of Rally Battle',()=>{
  const list=carGroups.find(g=>g.id==='legacy').cars,car=find('1310-cn4')
  assert.ok(list.includes(car))
  assert.equal(cars.indexOf(car),14,'new cars come last')
  assert.ok(!battleCars.some(c=>c.baseId===car.id))
  assert.equal(battleDonor(car).baseId,'1300-17')
  for(const e of car.liveries)assert.equal(timesKey(inLivery(car,e.id),false,false),timesKey(car,false,false))
  assert.equal(carLabel(car),'1310 CN4')
  assert.equal(new Set(cars.map(c=>timesKey(c,false,false))).size,cars.length)
})
test('its power reads in HP and in CP',()=>{
  assert.equal(powerText(find('1310-cn4')),'67 HP')
  setLanguage('ro')
  const text=powerText(find('1310-cn4'))
  setLanguage('en')
  assert.equal(text,'68 CP')
})
