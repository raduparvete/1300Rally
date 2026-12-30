import test from 'node:test'
import assert from 'node:assert/strict'
import {cars} from '../src/cars/index.js'
import {shellFor} from '../src/cars/coachworks/profiles.js'
import {engineShot} from '../src/inspection.js'

// The raised lid in the plane of symmetry, from its hinge to its free edge.
function raised(car){
  const p=shellFor(car.livery),hinge=p?.bonnetHinge
  const [z,y]=hinge||[p?.bonnet[2]??-1.964,p?.bonnet[3]??.776],turn=hinge?1.02:1.238,length=hinge?.82:.93
  return [[z,y],[z+(hinge?-1:1)*length*Math.cos(turn),y+length*Math.sin(turn)]]
}
const side=([a,b],[c,d],[e,f])=>Math.sign((c-a)*(f-b)-(d-b)*(e-a))
const crosses=(a,b,c,d)=>side(a,b,c)!==side(a,b,d)&&side(c,d,a)!==side(c,d,b)

test('the open bonnet never stands between the inspection camera and the engine',()=>{
  for(const car of cars.filter(c=>!c.rearEngine))for(const drag of [-.45,0,.45])for(const pan of shellFor(car.livery)?.bonnetHinge?[-.35,0,.35]:[0]){
    const {position,target}=engineShot(car,{orbit:2.52+drag,pan})
    const [lid,edge]=raised(car)
    assert.ok(!crosses([position[2],position[1]],[target[2],target[1]],lid,edge),`${car.id} drag ${drag} pan ${pan}`)
    assert.ok(Math.hypot(...position.map((v,i)=>v-target[i]))>1.5,car.id)
  }
})

test('the arrows pan along the engine of each car',()=>{
  for(const car of cars){
    const at=pan=>engineShot(car,{orbit:2.52,pan}).target
    const across=!!shellFor(car.livery)?.bonnetHinge
    assert.equal(at(.2)[0]!==at(0)[0],across,car.id)
    assert.equal(at(.2)[2]!==at(0)[2],!across,car.id)
  }
})
