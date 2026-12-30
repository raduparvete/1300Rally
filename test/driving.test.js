import test from 'node:test'
import assert from 'node:assert/strict'
import {cars} from '../src/cars/index.js'
import {valleySide} from '../src/edges.js'
import {Vehicle, neutralInput, stepSize} from '../src/physics.js'
import {stages, paceNotes, stagePoint, clamp} from '../src/stages.js'
import {driverInput} from '../tools/pilot.js'

const spec = cars.find(car => car.id === '1300-17').dynamics
const flat = {
  width: 7, length: 10_000, surface: 'asphalt', splits: [],
  sample: () => ({slope: 0, bank: 0, curvature: 0})
}
const manual = {transmission: 'manual'}
function run(car, seconds, pedals, settings) {
  const input = {...neutralInput(), ...pedals}
  for (let i=0; i<Math.round(seconds/stepSize); i++) car.advance(input, settings)
}

test('the Dacia accelerates through four gears and approaches its period top speed', () => {
  const car = new Vehicle(flat, spec)
  const gears = new Set()
  let t80, t100
  const throttle = {...neutralInput(), gas: 1}
  for (let i=0; i<150/stepSize; i++) {
    car.advance(throttle)
    if (car.speed >= 80) t80 ??= car.time
    if (car.speed >= 100) t100 ??= car.time
    gears.add(car.gear)
  }
  // Motor, issue 44 (1973), measured 11.5 s, 18.5 s and 139.1 km/h respectively.
  // Leave room for load, gear changes and small differences in engine tuning.
  assert.ok(Math.abs(t80-11.5) < 1.5, '0–80 km/h in ' + t80 + ' s')
  assert.ok(Math.abs(t100-18.5) < 2, '0–100 km/h in ' + t100 + ' s')
  assert.ok(Math.abs(car.speed-140) < 5, 'top speed ' + car.speed + ' km/h')
  assert.deepEqual([...gears], [1,2,3,4])
  assert.equal(car.offset, 0)
})

test('manual shifts hold the selected gear and reject overspeed and moving reversals', () => {
  const car = new Vehicle(flat, spec)
  run(car, 6, {gas: 1}, manual)
  assert.equal(car.gear, 1)
  run(car, stepSize, {shift: 1}, manual)
  run(car, 3, {gas: 1}, manual)
  assert.equal(car.gear, 2)
  assert.ok(car.speed > 50)
  run(car, stepSize, {shift: -1}, manual)
  assert.equal(car.gear, 2)
  car.change(-1)
  assert.equal(car.gear, 2)
  run(car, 4, {brake: 1}, manual)
  assert.equal(car.speed, 0)
  run(car, stepSize, {shift: -1}, manual)
  assert.equal(car.gear, 1)
  run(car, .5, {}, manual)
  run(car, stepSize, {shift: -1}, manual)
  assert.equal(car.gear, -1)
  run(car, 1, {gas: 1}, manual)
  assert.ok(car.u < 0)
})

test('automatic braking stops before entering reverse and gas selects forward again', () => {
  const car = new Vehicle(flat, spec)
  run(car, 7, {gas: 1})
  const stop = {...neutralInput(), brake: 1}
  const start = car.s
  for (let i=0; i<5/stepSize && car.u>0; i++) car.advance(stop)
  assert.equal(car.speed, 0)
  assert.ok(car.gear > 0)
  const stoppingDistance = car.s-start
  assert.ok(stoppingDistance > 10 && stoppingDistance < 40)
  const stoppedAt = car.s
  run(car, 2, {brake: 1})
  assert.equal(car.gear, -1)
  assert.ok(car.u < 0 && car.s < stoppedAt)
  run(car, 3, {gas: 1})
  assert.equal(car.gear, 1)
  assert.ok(car.u > 0 && car.s > stoppedAt)
})

test('the verge slows a car that misses a bend, then recovery preserves clock and splits', () => {
  const track = stages[0]
  const car = new Vehicle(track, spec)
  car.recover(track.splits[0]-1)
  run(car, 3, {gas: 1})
  assert.equal(car.splits.length, 1)
  let hit = false
  for (let i=0; i<8/stepSize; i++) {
    const before = car.speed
    car.advance({...neutralInput(), gas: 1, turn: valleySide(car.s)})
    if (car.impact>0) {
      hit = true
      assert.ok(car.speed < before)
      break
    }
  }
  assert.ok(hit)
  const {s,time} = car
  const splits = [...car.splits]
  car.recover(s)
  assert.deepEqual([car.s,car.speed,car.offset,car.yaw,car.impact], [s,0,0,0,0])
  assert.equal(car.time, time)
  run(car, 1, {gas: 1})
  assert.deepEqual(car.splits, splits)
})

// Use only road samples and player inputs to drive. Aim for ~42 km/h, looking
// a third of a second ahead, with corrections for heading and lane position.
function driver(car) {
  const bend = car.track.sample(car.s+car.u/3).curvature
  const error = 11.8-car.u
  return {
    ...neutralInput(), analog: true,
    turn: clamp(16*bend-5*car.yaw-.5*car.offset,-1,1),
    gas: clamp(error*.6,0,1), brake: clamp(-error*.8,0,1)
  }
}

for (const stage of stages) {
  test(stage.name + ' has continuous geometry and matching pace notes', () => {
    let prev = stage.sample(0)
    for (let s=1; s<=stage.length; s++) {
      const p = stage.sample(s)
      assert.ok(Math.abs(Math.hypot(p.x-prev.x,p.z-prev.z)-1) < 1e-6)
      assert.ok(Math.abs(p.y-prev.y) < .25)
      // Street corners in the old town turn within ten metres. The real
      // hairpins below the dam have a radius of 16 m, those of the hillclimbs
      // 11 and 13 m.
      assert.ok(Math.abs(p.heading-prev.heading) < (stage.winter?.12:stage.hillclimb?.09:stage.dam?.065:.06))
      const mid = stage.sample(s-.5)
      assert.ok(Math.abs(mid.y-(p.y+prev.y)/2) < 1e-7)
      const edge = stagePoint(stage,s,stage.width/2)
      assert.ok(Math.abs(Math.hypot(edge.x-p.x,edge.z-p.z)-stage.width/2) < 1e-6)
      prev = p
    }
    for (const n of stage.notes) {
      const entry = stage.sample(n.s), exit = stage.sample(n.s+n.len)
      assert.equal(n.dir,exit.heading > entry.heading ? 'right' : 'left')
      assert.equal(paceNotes(stage,n.s,12)[0], n)
    }
    assert.deepEqual(paceNotes(stage,stage.length,12), [])
  })

  test(stage.name + ' can be finished without recovery or impacts, crossing each split once', () => {
    const car = new Vehicle(stage,spec)
    let maxOffset = 0
    for (let i=0; i<(stage.winter||stage.hillclimb?600:420)/stepSize && !car.finished; i++) {
      const last = car.s, count = car.splits.length
      car.advance(stage.winter||stage.hillclimb?driverInput(car,12):driver(car))
      maxOffset = Math.max(maxOffset,Math.abs(car.offset))
      assert.equal(car.impact,0)
      if (car.splits.length !== count) {
        assert.ok(last < stage.splits[count] && stage.splits[count] <= car.s)
        assert.equal(car.splits[count], car.time)
      }
    }
    assert.ok(maxOffset < stage.width/2-(stage.width<6?.9:1))
    assert.equal(car.s,stage.length)
    assert.ok(car.finished)
    assert.equal(car.splits.length,2)
    assert.ok(car.splits[0]>0 && car.splits[0]<car.splits[1] && car.splits[1]<car.time)
    const final = car.view
    run(car,1,{gas:1})
    assert.deepEqual(car.view,final)
  })
}
