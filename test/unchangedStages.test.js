import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {stages,clamp} from '../src/stages.js'
import {cars} from '../src/cars/index.js'
import {Vehicle,neutralInput,stepSize} from '../src/physics.js'
import {hitExhaust} from '../src/exhaustDamage.js'

// The first six stages were recorded before winter tyres, setups and mixed
// surfaces were added, the winter stage before Vidraru, and Vidraru before
// the hillclimbs. With the default setup they must keep driving the same way.
const recorded=JSON.parse(readFileSync(new URL('./unchangedStages.json',import.meta.url)))

// A frozen driver. It runs onto the verge for two seconds as well, so
// the shoulder, the soft ground and the return to the road are included.
export function trace(track,spec,loose=false){
  const car=new Vehicle(track,spec),marks=[]
  // A blow from below that leaves the exhaust hanging on the road.
  if(loose)hitExhaust(car,{x:-.3,y:.3,z:spec.halfLength-.05,load:14,closing:9,delta:5,bottom:1})
  const half=track.width*.5
  for(let i=1;i<=20/stepSize;i++){
    const time=i*stepSize,p=track.sample(car.s+Math.max(3,car.u*.49))
    const line=time>12&&time<14?half+.55:0
    const turn=clamp(16*p.curvature-5.7*car.yaw-.56*(car.offset-line)-.99*(car.rate-car.u*p.curvature),-1,1)
    const target=time>17?7:17.5
    car.advance({...neutralInput(),analog:true,turn,gas:clamp((target-car.u)*.7,0,1),
      brake:clamp((car.u-target)*.65,0,1),hand:time>18.4&&time<18.8})
    if(i%(5/stepSize)===0)marks.push([car.s,car.offset,car.u,car.rpm,loose?car.condition.tail.angle:car.ride.height].map(x=>+x.toPrecision(12)))
  }
  return marks
}

for(const [id,loose] of [['1300-17'],['1100-s'],['1304-r'],['1300-break',true]])
test(`${id} drives the eight rally stages as before${loose?' with its exhaust on the road':''}`,()=>{
  const spec=cars.find(c=>c.id===id).dynamics
  for(const track of stages.slice(0,8)){
    const now=trace(track,spec,loose),then=recorded[id+' '+track.id]
    now.forEach((row,i)=>row.forEach((x,j)=>assert.ok(Math.abs(x-then[i][j])<=1e-6*Math.max(1,Math.abs(then[i][j])),
      `${id} on ${track.id} after ${5*(i+1)} s: value ${j} was ${then[i][j]}, now ${x}`)))
  }
})
