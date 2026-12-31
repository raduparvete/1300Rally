import test from 'node:test'
import assert from 'node:assert/strict'
import {cars} from '../src/cars/index.js'
import {stages} from '../src/stages.js'
import {Vehicle} from '../src/physics.js'
import {battleCars,battleDonor} from '../src/battle/cars.js'
import {garageScreen} from '../src/menus.js'
import {fitSetup,stockSetup} from '../src/setup.js'
import {stance} from '../src/cars/wild/stance.js'

const find=id=>cars.find(c=>c.id===id),lup=find('1300-break-lup'),wagon=find('1300-break')
const peak=(torque,of)=>Math.max(...torque.map(of))

test('the Lup is a Break with 197 PS, 215 Nm, four driven wheels and 1,100 kg',()=>{
  const {dynamics:d}=lup
  assert.equal(lup.wild,'lup')
  assert.equal(d.wild,'lup')
  assert.ok(lup.estate&&d.estate)
  const ps=peak(d.torque,([rpm,nm])=>nm*rpm*Math.PI/30)/735.49875,nm=peak(d.torque,t=>t[1])
  assert.ok(Math.abs(ps-197)<2,`${ps} PS`)
  assert.ok(Math.abs(nm-215)<1,`${nm} Nm`)
  // It breathes on its own, so nothing builds up pressure or whistles.
  assert.equal(d.turbo,undefined)
  assert.ok(!lup.sound.turbo&&lup.sound.sixteenValve)
  const empty=d.mass-d.loads.crew
  assert.ok(Math.abs(empty-1100)<16,`${empty} kg without the crew`)
  assert.equal(d.driven,'4x4')
  assert.ok(d.centreDiff&&d.differential&&d.rearDiff)
  assert.equal(d.ratios.length,5)
  assert.ok(d.frontShare>.5&&d.frontShare<.58,`${d.frontShare} on the front axle`)
})

test('it keeps its own times, stays out of Rally Battle and lends the Break instead',()=>{
  const classes=cars.filter(c=>c!==lup).map(c=>c.dynamics.timingClass)
  assert.ok(lup.dynamics.timingClass&&!classes.includes(lup.dynamics.timingClass))
  assert.equal(battleCars.length,11)
  assert.equal(battleDonor(lup).baseId,'1300-break')
  assert.ok(cars.indexOf(lup)>=10,'after the ten standard cars')
  assert.match(garageScreen(cars.find(c=>c.id==='1300-break-lup')),/data-act="model:1300-break-lup"/)
})

test('two plain road cars with a roof rack and nothing painted on them',()=>{
  assert.equal(lup.liveries.length,2)
  for(const e of lup.liveries){
    assert.ok(e.wild==='lup'&&e.estate&&e.roadTrim&&e.rack,e.id)
    assert.equal(e.headlights.length,2)
    assert.ok(!wagon.liveries.some(w=>w.id===e.id||w.colour===e.colour))
  }
  assert.equal(new Set(lup.liveries.map(e=>e.registration)).size,2)
})

test('it stands 30 mm lower than the Break, and the ride height of a set-up counts from there',()=>{
  const track=stages.find(t=>t.id==='dobrogea'),spec=lup.dynamics
  assert.equal(stance.lup.drop,.03)
  assert.equal(spec.rideLift,-.03)
  const at=s=>{const v=new Vehicle(track,s);v.recover(300);return v.heave}
  assert.ok(Math.abs(at(spec)-at(wagon.dynamics)+.03)<.004,`${at(spec)} and ${at(wagon.dynamics)}`)
  const raised=fitSetup(spec,{...stockSetup(track),height:20},track),usual=fitSetup(wagon.dynamics,{...stockSetup(track),height:20},track)
  assert.ok(Math.abs(raised.rideLift+.01)<1e-9)
  assert.ok(Math.abs(raised.cgHeight-spec.cgHeight-.02)<1e-9)
  assert.ok(Math.abs(raised.suspension.jounce-spec.suspension.jounce-.02)<1e-9)
  assert.equal(usual.rideLift,.02)
})
