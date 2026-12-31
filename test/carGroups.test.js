import test from 'node:test'
import assert from 'node:assert/strict'
import {rallyCars as cars,inLivery} from '../src/cars/index.js'
import {battleCars,battleDonor} from '../src/battle/cars.js'
import {carGroups,raceCars,groupOf,stepCar,stepGroup,carLabel} from '../src/carGroups.js'
import {horsepower,powerText} from '../src/power.js'
import {setLanguage} from '../src/language.js'
import {timesKey,lineKey} from '../src/timing.js'
import {stages} from '../src/stages.js'

const names=id=>carGroups.find(g=>g.id===id).cars.map(carLabel)
test('every car stands in exactly one of the three lists',()=>{
  assert.deepEqual(names('legacy'),['1300','R100','Gordini','Break','1410 Sport','1100 S','1304 4×4','Logan','Logan Cupa','1310 CN4','M461'])
  assert.deepEqual(names('battle'),['Scânteia','Fulger','Vifor','Baricada','Săgeata','Viespea','Fierar','Vulcan','Berbecul','Zimbrul','Carpați'])
  assert.deepEqual(names('wild'),['1304 R','1410 Maxi','Break Lup','1304 Vârf','1100 S Coastă','Hipster'])
  assert.equal(raceCars.length,cars.length+battleCars.length)
  assert.equal(new Set(raceCars.map(c=>c.id)).size,raceCars.length)
})
test('the 1304 R stands among the wild cars and keeps its own body and driving',()=>{
  const raid=raceCars.find(c=>c.id==='1304-r')
  assert.equal(groupOf(raid).id,'wild')
  assert.equal(raid.wild,undefined)
  assert.equal(raid.dynamics.wild,undefined)
})
test('a car in another paint stays in its list, and steps go round',()=>{
  const lup=raceCars.find(c=>c.id==='1300-break-lup')
  assert.equal(groupOf(inLivery(lup,lup.liveries.at(-1).id)).id,'wild')
  assert.equal(stepCar(battleCars[0],-1),battleCars.at(-1))
  assert.equal(stepCar(battleCars.at(-1),1),battleCars[0])
  assert.equal(stepGroup(carGroups[2],1),carGroups[0])
})
test('a Battle car has times of its own on every stage',()=>{
  const seen=new Set()
  for(const car of raceCars)for(const dynamic of [false,true])for(const easy of [false,true]){
    const key=timesKey(car,dynamic,easy)
    assert.ok(!seen.has(key),key)
    seen.add(key)
    for(const t of stages)assert.ok(lineKey(car,t,dynamic,easy).includes(car.battle?car.id:''))
  }
})
test('Rally Battle opens with the Battle car that is already chosen',()=>{
  for(const car of battleCars)assert.equal(battleDonor(car),car)
  assert.equal(battleDonor(raceCars.find(c=>c.id==='1304-varf')).baseId,'1304-4x4')
})
test('power is shown as HP in English and as CP in Romanian',()=>{
  const figures=()=>Object.fromEntries(raceCars.map(c=>[carLabel(c),powerText(c)]))
  const english=figures()
  assert.deepEqual([english['1300'],english.R100,english.Gordini,english['1304 Vârf'],english['Vulcan']],['53 HP','100 HP','111 HP','276 HP','162 HP'])
  setLanguage('ro')
  const romanian=figures()
  setLanguage('en')
  assert.deepEqual([romanian['1300'],romanian.R100,romanian['1304 Vârf']],['54 CP','101 CP','280 CP'])
  for(const car of raceCars)assert.ok(horsepower(car)>50,car.id)
})
