import test from 'node:test'
import assert from 'node:assert/strict'
import {cars} from '../src/cars/index.js'
import {battleCars,battleDonor} from '../src/battle/cars.js'
import {garageScreen} from '../src/menus.js'
import {shellFor} from '../src/cars/coachworks/profiles.js'
import {stance} from '../src/cars/wild/stance.js'
import {stages} from '../src/stages.js'
import {Vehicle} from '../src/physics.js'

const find=id=>cars.find(c=>c.id===id),coasta=find('1100-s-coasta'),stock=find('1100-s')

test('the Coastă is an 1100 S with a 180 PS racing engine behind the axle and 730 kg',()=>{
  const {dynamics:d}=coasta,power=([rpm,nm])=>nm*rpm*Math.PI/30/735.49875
  assert.equal(coasta.wild,'coasta')
  assert.equal(d.wild,'coasta')
  assert.ok(d.rearEngine&&d.driven==='rear'&&!d.pickup)
  const ps=Math.max(...d.torque.map(power)),peak=d.torque.find(t=>power(t)===ps)[0]
  assert.ok(Math.abs(ps-180)<1.8,`${ps} PS`)
  assert.ok(peak>=7000&&peak<=7400,`at ${peak} rpm`)
  const empty=d.mass-d.loads.crew
  assert.ok(Math.abs(empty-730)<11,`${empty} kg without the crew`)
  assert.ok(!d.turbo&&!coasta.sound.turbo&&!d.downforce)
  assert.equal(d.ratios.length,5)
  assert.ok(d.redline>7400)
  assert.ok(d.frontShare>.37&&d.frontShare<.44,`${d.frontShare} on the front axle`)
})

test('it keeps its own times, stays out of Rally Battle and lends the 1100 S instead',()=>{
  const classes=cars.filter(c=>c!==coasta).map(c=>c.dynamics.timingClass)
  assert.ok(coasta.dynamics.timingClass&&!classes.includes(coasta.dynamics.timingClass))
  assert.ok(coasta.stageOnly)
  assert.equal(battleCars.length,10)
  assert.equal(battleDonor(coasta).baseId,'1100-s')
  assert.match(garageScreen(cars.find(c=>c.id==='1100-s-coasta')),/data-act="model:1100-s-coasta"/)
  // The saloons came later and stand behind it, so its place has not moved.
  assert.equal(cars.indexOf(coasta),13)
})

test('two liveries of its own, on the lamps of the 1100 S',()=>{
  assert.equal(coasta.liveries.length,2)
  const taken=cars.filter(c=>c!==coasta).flatMap(c=>c.liveries)
  for(const e of coasta.liveries){
    assert.ok(e.wild==='coasta'&&e.family==='eleven'&&!e.roadTrim,e.id)
    // The four round ones. The extra pair hung from the chrome bumper.
    assert.deepEqual(e.headlights,stock.headlights)
    assert.ok(!taken.some(t=>t.id===e.id||t.colour===e.colour||t.number===e.number||t.registration===e.registration),e.id)
  }
  assert.deepEqual(coasta.rearLights,stock.rearLights)
})

test('it has a shell of its own, wider and lower, and leaves the 1100 S alone',()=>{
  const shell=shellFor(coasta.livery),plain=shellFor({family:'eleven'}),d=coasta.dynamics
  assert.notEqual(shell,plain)
  assert.ok(shell.eleven&&shell.wild==='coasta'&&shell.lidProp>.3)
  assert.equal(plain.wild,undefined)
  assert.equal(plain.lidProp,undefined)
  assert.equal(shell.track,d.track)
  assert.equal(shell.radius,d.wheelRadius)
  assert.equal(shell.tyre,d.tyreWidth)
  assert.equal(shell.rearTyre,d.rearTyreWidth)
  assert.ok(d.rearTyreWidth>d.tyreWidth+.03&&d.tyreWidth>stock.dynamics.tyreWidth+.03)
  assert.equal(d.halfWidth,stance.coasta.halfWidth)
  assert.ok(d.halfWidth>stock.dynamics.halfWidth+.06&&d.rideLift===-stance.coasta.drop)
  assert.ok(d.cgHeight<stock.dynamics.cgHeight-.025)
  // Doors, windows and lamps are the 1100's.
  for(const z of [-1.7,-.6,0,.3,1.8])for(const y of [.6,.8])assert.equal(shell.sideWidth(z,y),plain.sideWidth(z,y))
})

test('at rest, every car let down on its springs carries its lamps at the height they are drawn',()=>{
  for(const {id,wild,dynamics} of cars.filter(c=>stance[c.wild]?.drop)){
    const v=new Vehicle(stages[0],dynamics),{drop}=stance[wild]
    v.recover(80)
    // The glow and the beams hang on the sprung body, and that is already lower.
    assert.ok(Math.abs(v.view.heave+drop)<.012,`${id} ${v.view.heave}`)
  }
})
