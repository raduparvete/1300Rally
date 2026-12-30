import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,Matrix4,Vector4} from 'three'
import {cars} from '../src/cars/index.js'
import {battleCars} from '../src/battle/cars.js'
import {parts} from '../src/battle/breakage.js'
import {stages} from '../src/stages.js'
import {Vehicle,neutralInput} from '../src/physics.js'
import {shadowPose} from '../src/world/vehicleShadows.js'
import {strike,legReport,enterLeg,service,estimate,copyCondition} from '../src/damage.js'
import {RallyTape,TapeReader} from '../src/replay.js'

const fleet=[...cars,...battleCars]
const road=car=>new Vehicle(stages[0],car.dynamics)
const impact=(v,x,y,z,nx,ny,nz,closing,delta)=>{
  const event=strike(v,{x,y,z,nx,ny,nz,closing,delta,along:3,material:'rock'})
  assert.ok(event)
  v.elapsed+=.3
}
function damageSide(v){
  impact(v,-.8,.69,.005,1,0,.07,9,6.6)
  impact(v,-.65,.32,-1.23,.9,0,.6,10.3,8.1)
  impact(v,-.41,.31,v.spec.halfLength,0,0,-1,13,7.3)
}

test('standard brackets and hinges shear independently, without a Battle spoiler or side guard',()=>{
  for(const car of cars){
    for(const sign of [-1,1]){
      const v=road(car),c=v.condition,z=v.spec.halfLength*sign
      const end=sign<0?parts.front:parts.back,lid=sign<0?parts.bonnet:parts.boot
      // The rear lid of the Maxi carries a wing. That of the Vârf stands on the bed.
      const wing=v.spec.downforce&&!v.spec.pickup&&sign>0?parts.wing:0
      impact(v,0,.54,z,0,0,-sign,8,6)
      assert.equal(c.missing,end,car.id)
      impact(v,0,.54,z,0,0,-sign,15,12)
      assert.equal(c.missing,end|lid|wing,car.id)
      assert.deepEqual(c.releases.map(e=>e.bits),[end,lid|wing])
      impact(v,0,.54,z,0,0,-sign,15,12)
      assert.equal(c.releases.length,2)
    }
  }
})

test('bending an upright changes the rolling patch and shadow, breaking it leaves only metal drag',()=>{
  for(const car of fleet){
    const v=road(car),tyre=v.tyres[0],d=v.spec
    const hit=(closing,delta)=>impact(v,-d.track*.5,.32,-d.wheelbase*.5,.9,0,.6,closing,delta)
    v.u=12
    hit(15,12)
    v.advance(neutralInput())
    const heights=new Vector4(),inset=new Vector4(),setback=new Vector4()
    const pose=()=>shadowPose(new Group(),v.view,new Matrix4(),new Matrix4(),heights,inset,setback)
    pose()
    assert.ok(tyre.inset>.002&&tyre.setback>.004,car.id)
    assert.equal(inset.x,tyre.inset)
    assert.equal(setback.x,tyre.setback)
    assert.equal(tyre.arm,-d.track*.5+inset.x)
    assert.equal(v.tyres[2].arm,d.track*.5)
    assert.equal(heights.x,v.wheelDrop[0])
    assert.ok(!tyre.bare&&tyre.normal>0)
    const phase=v.wheelSpin[0]
    hit(37,29)
    pose()
    assert.ok(tyre.bare&&v.condition.failure&&heights.x>90,car.id)
    assert.equal(v.condition.missing&parts.wheels[0],parts.wheels[0])
    let drag=0,grinding=0
    for(let n=0;n<81;n++){
      v.advance({...neutralInput(),brake:.4})
      drag=Math.max(drag,-tyre.bodyX)
      grinding=Math.max(grinding,v.condition.grinding)
      assert.equal(tyre.normal+tyre.load+tyre.brake+v.waterByWheel[0],0)
      assert.equal(v.wheelSpin[0],phase)
      assert.equal(tyre.speed,0)
      assert.ok(Number.isFinite(v.rate))
    }
    assert.ok(drag>300&&grinding>.3,car.id)
  }
})

test('replays keep load-bearing damage, detached parts, door travel and the scrape trail across seeks',()=>{
  const v=road(cars[0])
  v.recover(140)
  damageSide(v)
  v.u=8
  const tape=new RallyTape(),reader=new TapeReader(tape),states=new Map()
  for(let n=0;n<310;n++){
    tape.advance(v,neutralInput())
    if([80,220,286].includes(tape.tick))states.set(tape.tick,copyCondition(v.condition))
  }
  assert.ok(states.get(80).scuffs.length>0&&states.get(80).doors[0].loose)
  assert.ok(states.get(286).tail.broken&&states.get(286).corners[0].arm>0)
  assert.equal(states.get(220).missing,parts.back|parts.boot)
  for(const tick of [286,80,220,286,80])assert.deepEqual(reader.atTick(tick).condition,states.get(tick))
})

test('liaison carries the damage, not the debris, and service restores mounts without erasing creases',()=>{
  const car=cars[0],v=road(car)
  damageSide(v)
  v.u=8
  for(let n=0;n<80;n++)v.advance(neutralInput())
  const report=legReport(v),next=new Vehicle(stages[1],car.dynamics)
  enterLeg(next,report)
  const c=next.condition
  assert.ok(v.condition.scuffs.length&&v.condition.releases.length)
  assert.equal(c.releases.length+c.scuffs.length+c.events.length,0)
  assert.ok(c.tail.broken&&c.missing&&c.doors[0].loose)
  assert.notEqual(c.doors[0],v.condition.doors[0])
  const jobs=new Map(estimate(c))
  assert.ok(jobs.has('Secure panels')&&jobs.has('Refit exhaust'))
  assert.ok(service(next)>0)
  assert.equal(next.condition.missing,0)
  assert.equal(next.condition.doors,null)
  assert.equal(next.condition.tail.broken,false)
  assert.equal(next.tyres[0].arm,-next.spec.track*.5)
  assert.equal(next.tyres[0].setback,0)
  assert.equal(next.condition.strikes,c.strikes)
  assert.ok(v.condition.missing&&report.condition.tail.broken)
})
