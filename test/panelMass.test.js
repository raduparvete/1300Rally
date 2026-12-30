import test from 'node:test'
import assert from 'node:assert/strict'
import {cars} from '../src/cars/index.js'
import {battleCars} from '../src/battle/cars.js'
import {battleTracks} from '../src/battle/tracks.js'
import {Vehicle} from '../src/physics.js'
import {forkVehicle} from '../src/replay.js'
import {strike,enterLeg,legReport,service} from '../src/damage.js'
import {applyFuel,consumeFuel,refreshMass} from '../src/mass.js'
import {parts} from '../src/parts.js'

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' vs '+b)
const make=car=>new Vehicle(battleTracks[0],car.dynamics)
const shunt=(v,end=-1)=>strike(v,{x:.18,y:.49,z:(v.spec.halfLength-.095)*end,nz:-end,closing:19,delta:14})
const side=(v,s)=>strike(v,{x:s*.71,y:.42,z:0,nx:-s,closing:17,delta:8})

test('the released mass follows each donor exactly once, including separate guards, rails and wings',()=>{
  for(const car of [...cars,...battleCars]){
    const v=make(car),copy=forkVehicle(v),c=v.spec,base=c.mass
    const front=c.frontShare*base,yaw=c.inertia
    v.rate=1.1
    const middle=v.v+c.cgZ*v.rate
    shunt(v)
    near(v.v+c.cgZ*v.rate,middle)
    near(v.condition.releases[0].v,0)
    assert.ok(c.inertia<yaw&&c.mass*c.frontShare<front,car.id)
    // The bumper of the Vârf takes its splitter along, the Coastă has only a spoiler.
    near(c.mass,base-(c.raid?25:c.wild==='varf'?11:c.wild==='coasta'?6:9)-(c.battle?6:0)-(c.wild==='varf'?8:c.wild==='coasta'?7:c.downforce?9:c.rearEngine?10:14))
    const after=c.mass
    shunt(v)
    near(c.mass,after)
    if(c.battle){
      side(v,-1)
      assert.ok(c.cgX>0&&c.cgX<.007)
      side(v,1)
      near(c.cgX,0)
    }
    shunt(v,1)
    near(c.mass,base-v.condition.panels.reduce((s,b)=>s+b.mass,0))
    near(v.ride.sprung,c.mass-2*(c.suspension.front.mass+c.suspension.rear.mass))
    near(v.ride.sprung*v.ride.share+2*c.suspension.front.mass,c.mass*c.frontShare)
    assert.ok(c.inertia>yaw*.68&&c.mass>base*.9)
    assert.ok(Object.isFrozen(c.loads))
    assert.equal(copy.spec.mass,base)
    assert.equal(car.dynamics.mass,base)
    assert.equal(copy.condition.missing,0)
  }
})

test('fuel, replay branches, leg carry, recovery and service preserve each load state',()=>{
  const car=cars.find(c=>c.dynamics.estate),v=make(car)
  shunt(v,1)
  assert.ok(v.condition.missing&parts.boot)
  const branch=forkVehicle(v),original=v.spec.loads
  const report=legReport(v),next=make(car)
  enterLeg(next,report)
  near(next.spec.mass,car.dynamics.mass-30)
  near(next.spec.inertia,v.spec.inertia)
  near(next.spec.cgHeight,v.spec.cgHeight)
  next.recover(0)
  near(next.spec.mass,car.dynamics.mass-30)
  shunt(branch)
  near(branch.spec.mass,v.spec.mass-23)
  assert.equal(v.spec.loads,original)
  const start=v.litres
  consumeFuel(v,1)
  near(v.spec.mass,next.spec.mass-(start-v.litres)*.743)
  const fuel=v.litres
  const restored={...car.dynamics}
  applyFuel(restored,fuel)
  assert.ok(service(v)>0)
  assert.equal(v.litres,fuel)
  for(const key of ['mass','cgHeight','cgZ','frontShare','inertia'])near(v.spec[key],restored[key])
  near(next.spec.mass,car.dynamics.mass-30)
  const w=make(car)
  w.condition.missing=parts.wheels[0]|parts.wing|parts.left
  refreshMass(w)
  near(w.spec.mass,car.dynamics.mass)
})
