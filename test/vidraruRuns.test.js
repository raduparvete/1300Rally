import {test} from 'node:test'
import assert from 'node:assert/strict'
import {stages} from '../src/stages.js'
import {cars} from '../src/cars/index.js'
import {Vehicle,stepSize} from '../src/physics.js'
import {driverInput} from '../tools/pilot.js'
import {build} from './stageWorld.js'

const track=stages.find(t=>t.id==='vidraru'),{course}=build(track)
const settings={transmission:'automatic',sensitivity:1}
for(const car of cars)test(`${car.name} finishes the stage on every tyre without touching anything`,()=>{
  for(const tyreSet of ['road','gravel','snow']){
    const v=new Vehicle(track,{...car.dynamics,tyreSet},undefined,course)
    for(let i=0;i<120*420&&!v.finished;i++)v.advance(driverInput(v,22),settings,stepSize)
    assert.ok(v.finished,`${tyreSet}: stopped at ${v.s.toFixed(0)} m, offset ${v.offset.toFixed(1)}`)
    assert.equal(v.impactCount,0,tyreSet)
  }
})
