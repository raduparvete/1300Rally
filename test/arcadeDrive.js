import test from 'node:test'
import assert from 'node:assert/strict'
import {cars} from '../src/cars/index.js'
import {stages} from '../src/stages.js'
import {fitArcade} from '../src/arcade.js'
import {driveStage} from '../tools/pilot.js'

// The keys are fully down or up and a third of a second late. Two stages per
// file, so that the test runner can drive them at the same time.
export function playable(ids){
  for(const id of ids)test(`${id} can be driven with the keys in Arcade, in every car`,()=>{
    const track=stages.find(t=>t.id===id)
    for(const car of cars){
      const run=driveStage(track,fitArcade(car.dynamics),{reaction:.32,limit:480})
      assert.ok(run.finished,`${car.id} did not finish: ${run.vehicle.s.toFixed(0)} m`)
      assert.equal(run.spins,0,`${car.id} spun`)
      assert.ok(run.resets<=1,`${car.id} went back to the road ${run.resets} times, at ${run.places}`)
    }
  })
}
