import test from 'node:test'
import assert from 'node:assert/strict'
import {cars} from '../src/cars/index.js'
import {stages} from '../src/stages.js'
import {Vehicle,neutralInput} from '../src/physics.js'
import {fitArcade} from '../src/arcade.js'

const track=stages.find(t=>t.winter),settings={transmission:'automatic',sensitivity:1}
const spec=id=>cars.find(c=>c.id===id).dynamics
const clamp=x=>Math.max(-1,Math.min(1,x))

// Seconds to reach a speed from a standstill in the snow, gas key held.
function away(spec,s,offset,speed,limit,turn){
  const v=new Vehicle(track,spec)
  v.recover(s,offset)
  for(let i=1;i<=120*limit;i++){
    const p=track.sample(v.s+Math.max(3,v.u*.5))
    const follow=clamp(16*p.curvature-5.7*v.yaw-.56*(v.offset-offset)-v.rate)
    v.advance({...neutralInput(),analog:!turn,turn:turn||follow,gas:1},settings)
    if(Math.hypot(v.u,v.v)*3.6>speed||v.excursion)return i/120
  }
  return limit
}
const slow=(speed,limit,turn,late)=>{
  const found=[]
  for(const id of ['1300-17','1100-s','logan'])for(let s=80;s<track.length-60;s+=120)for(const offset of [-2,0,2]){
    const plain=away(spec(id),s,offset,speed,limit,turn),helped=away(fitArcade(spec(id)),s,offset,speed,limit,turn)
    if(late(helped,plain))found.push(`${id} at ${s} m: ${plain.toFixed(1)} s, in Arcade ${helped.toFixed(1)} s`)
  }
  return found
}

test('in the snow, the gas key never pulls the car away slower in Arcade than in Simulation',()=>{
  assert.deepEqual(slow(20,15,0,(helped,plain)=>helped>plain+.3),[])
})

test('in the snow, a car that has stopped gets going again with the steering key held',()=>{
  for(const turn of [-1,1])assert.deepEqual(slow(11,12,turn,helped=>helped>=12),[])
})

// Two seconds of gas from 30 km/h, all along the stage: the speed gained, and
// how much the driven wheels spin.
function rolling(spec){
  let gain=0,spin=0
  for(let s=40;s<track.length-60;s+=160)for(const offset of [-1.5,0,1.5]){
    const v=new Vehicle(track,spec)
    v.recover(s,offset);v.u=30/3.6
    while(v.wheelRpm(v.u,v.gear)>3600)v.gear++
    for(let i=0;i<240;i++){
      const p=track.sample(v.s+Math.max(3,v.u*.5))
      v.advance({...neutralInput(),analog:true,turn:clamp(16*p.curvature-5.7*v.yaw-.56*(v.offset-offset)-v.rate),gas:1},settings)
      spin+=v.wheelSlip/240
    }
    gain+=v.u-30/3.6
  }
  return {gain,spin:spin/(3*Math.ceil((track.length-100)/160))}
}
test('in the snow, the gearbox does not take the eased pedal for a lifted foot',()=>{
  const weak=[]
  for(const car of cars){
    const plain=rolling(car.dynamics),share=rolling(fitArcade(car.dynamics)).gain/plain.gain
    // The 4x4 hardly spins its wheels. Its engine sets the pace, not the snow.
    if(share<(plain.spin>.2?1.1:.99))weak.push(`${car.id}: ${share.toFixed(2)} times Simulation`)
  }
  assert.deepEqual(weak,[])
})
