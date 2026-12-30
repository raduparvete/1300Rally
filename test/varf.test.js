import test from 'node:test'
import assert from 'node:assert/strict'
import {cars} from '../src/cars/index.js'
import {battleCars,battleDonor} from '../src/battle/cars.js'
import {garageScreen} from '../src/menus.js'
import {shellFor} from '../src/cars/coachworks/profiles.js'
import {stance} from '../src/cars/wild/stance.js'

const find=id=>cars.find(c=>c.id===id),varf=find('1304-varf'),stock=find('1304-4x4'),maxi=find('1410-maxi')

test('the Vârf is a pickup with a 280 PS turbo, four driven wheels and 1,050 kg',()=>{
  const {dynamics:d}=varf,power=([rpm,nm])=>nm*rpm*Math.PI/30/735.49875
  assert.equal(varf.wild,'varf')
  assert.equal(d.wild,'varf')
  assert.ok(d.pickup&&!d.raid&&!varf.raid)
  const ps=Math.max(...d.torque.map(power))
  assert.ok(Math.abs(ps-280)<2.8,`${ps} PS`)
  const empty=d.mass-d.loads.crew
  assert.ok(Math.abs(empty-1050)<15,`${empty} kg without the crew`)
  assert.ok(d.turbo.peak>1.2&&d.turbo.range[0]<d.turbo.range[1])
  assert.ok(varf.sound.turbo&&varf.sound.sixteenValve)
  assert.equal(d.driven,'4x4')
  assert.ok(d.centreDiff&&d.differential&&d.rearDiff)
  assert.equal(d.ratios.length,5)
  assert.ok(d.frontShare>.49&&d.frontShare<.56,`${d.frontShare} on the front axle`)
})

test('its splitter and wing press harder than those of the Maxi, the wing hardest',()=>{
  const {front,rear}=varf.dynamics.downforce,other=maxi.dynamics.downforce
  assert.ok(front>other.front&&rear>other.rear&&rear>front)
})

test('it keeps its own times, stays out of Rally Battle and lends the 1304 4×4 instead',()=>{
  const classes=cars.filter(c=>c!==varf).map(c=>c.dynamics.timingClass)
  assert.ok(varf.dynamics.timingClass&&!classes.includes(varf.dynamics.timingClass))
  assert.equal(battleCars.length,10)
  assert.equal(battleDonor(varf).baseId,'1304-4x4')
  assert.match(garageScreen(cars.find(c=>c.id==='1304-varf')),/data-act="model:1304-varf"/)
})

test('two liveries of its own, on the lamps of the 1304',()=>{
  assert.equal(varf.liveries.length,2)
  const taken=cars.filter(c=>c!==varf).flatMap(c=>c.liveries)
  for(const e of varf.liveries){
    assert.ok(e.wild==='varf'&&e.family==='pickup'&&!e.raid&&!e.roadTrim,e.id)
    assert.deepEqual(e.headlights,stock.headlights)
    assert.ok(!taken.some(t=>t.id===e.id||t.colour===e.colour||t.registration===e.registration),e.id)
  }
  assert.deepEqual(varf.rearLights,stock.rearLights)
})

test('it has a shell of its own, wider and lower, and leaves both other pickups alone',()=>{
  const shell=shellFor(varf.livery),pickup=shellFor({family:'pickup'}),raid=shellFor({family:'pickup',raid:true}),d=varf.dynamics
  assert.notEqual(shell,pickup)
  assert.notEqual(shell,raid)
  assert.ok(shell.pickup&&shell.wild==='varf')
  assert.equal(shell.track,d.track)
  assert.equal(shell.tyre,d.tyreWidth)
  assert.equal(shell.radius,d.wheelRadius)
  assert.equal(d.halfWidth,stance.varf.halfWidth)
  assert.ok(d.halfWidth>cars.find(c=>c.id==='1304-r').dynamics.halfWidth&&d.rideLift===-stance.varf.drop&&d.rideLift<-.02)
  assert.ok(d.cgHeight<stock.dynamics.cgHeight-.03)
  // Doors, windows and lamps are the pickup's.
  for(const z of [-2.1,-.6,0,.3,2.38])for(const y of [.6,.9])assert.equal(shell.sideWidth(z,y),pickup.sideWidth(z,y))
  assert.equal(pickup.wild,undefined)
})
