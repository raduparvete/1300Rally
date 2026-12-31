import test from 'node:test'
import assert from 'node:assert/strict'
import {rallyCars} from '../src/cars/index.js'
import {Vehicle,neutralInput} from '../src/physics.js'
import {motorMix} from '../src/electricSound.js'
import {surfaceGain} from '../src/tyreSound.js'
import {stages} from '../src/stages.js'
import {driverInput} from '../tools/pilot.js'

const car=rallyCars.find(c=>c.id==='hipster')
const flat={length:10000,surface:'asphalt',width:7,sample:()=>({bank:0,slope:0,curvature:0}),splits:[]}
const gas={...neutralInput(),gas:1}
test('Hipster launches without clutch slip, holds a single gear and regenerates on lift',()=>{
  const v=new Vehicle(flat,car.dynamics)
  v.stage(1,.5)
  assert.equal(v.rpm,0)
  for(let i=0;i<1800;i++)v.advance(gas)
  assert.equal(v.gear,1)
  assert.equal(v.litres,0)
  assert.ok(v.speed>85&&v.speed<117)
  assert.ok(Math.abs(v.rpm-v.wheelRpm(v.u,1))<240)
  const before=v.speed
  for(let i=0;i<240;i++)v.advance(neutralInput())
  assert.ok(v.drive.kilowatts<0&&v.speed<before-2)
  const back=new Vehicle(flat,car.dynamics)
  back.recover(100)
  for(let i=0;i<300;i++)back.advance({...neutralInput(),brake:1})
  assert.equal(back.gear,-1)
  assert.ok(back.u<0&&back.drive.kilowatts>0)
})
test('silent stationary rotor, rising electrical pitch, distinct power and regen levels',()=>{
  assert.ok(motorMix(0,1,0).every(p=>p.level===0))
  const low=motorMix(1200,1,0),high=motorMix(2400,1,0),coast=motorMix(1200,0,0)
  assert.equal(high[1].hz,2*low[1].hz)
  assert.ok(low[1].level>coast[1].level)
  assert.ok(motorMix(1200,0,1)[2].level>coast[2].level)
})
test('Hipster transmits extra rough road noise without changing the ARO mix',()=>{
  const rough={spec:car.dynamics,gravel:.7,roughness:.45}
  assert.ok(surfaceGain(rough)>surfaceGain({spec:car.dynamics}))
  assert.equal(surfaceGain({...rough,spec:rallyCars.find(c=>c.id==='aro-m461').dynamics}),1)
})
test('Hipster completes the rally route on the stage physics',()=>{
  for(const track of stages){
    const v=new Vehicle(track,car.dynamics)
    while(!v.finished&&!v.retired&&v.elapsed<(track.winter||track.hillclimb?500:300))v.advance(driverInput(v,19))
    assert.ok(v.finished,track.id)
    assert.equal(v.splits.length,track.splits.length)
  }
})
