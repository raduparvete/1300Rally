import test from 'node:test'
import assert from 'node:assert/strict'
import {stages} from '../src/stages.js'
import {cars} from '../src/cars/index.js'
import {Vehicle,stepSize} from '../src/physics.js'
import {driverInput} from '../tools/pilot.js'

const winter=stages.find(t=>t.winter),settings={transmission:'automatic',sensitivity:1}
function finish(id,tyreSet){
  const v=new Vehicle(winter,{...cars.find(c=>c.id===id).dynamics,tyreSet})
  for(let i=0;i<120*900&&!v.finished;i++)v.advance(driverInput(v,19),settings,stepSize)
  assert.ok(v.finished,`${id} on ${tyreSet} tyres stopped at ${v.s.toFixed(0)} m, offset ${v.offset.toFixed(1)}`)
  assert.equal(v.impactCount,0,`${id} on ${tyreSet}`)
  return v.time
}
// Road tyres are the hard case. A full tank, a loaded estate or a light rear
// axle must still climb to the citadel and stop on the way down.
for(const car of cars)test(`${car.name} can finish the winter stage on road tyres`,()=>{finish(car.id,'road')})

test('each better winter tyre is quicker, and four driven wheels are quicker still',()=>{
  const road=finish('1300-17','road'),snow=finish('1300-17','snow'),studs=finish('1300-17','studded')
  assert.ok(road>snow+40&&snow>studs+15,[road,snow,studs].map(v=>v.toFixed(0)).join(' '))
  assert.ok(finish('1304-r','snow')<snow-10)
})
