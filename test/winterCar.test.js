import test from 'node:test'
import assert from 'node:assert/strict'
import {stages} from '../src/stages.js'
import {cars} from '../src/cars/index.js'
import {Vehicle,stepSize} from '../src/physics.js'
import {coverAt} from '../src/surface.js'
import {wakeRate} from '../src/treadWake.js'
import {driverInput} from '../tools/pilot.js'

const winter=stages.find(t=>t.winter),settings={transmission:'automatic',sensitivity:1}
const spec={...cars.find(c=>c.id==='1300-17').dynamics,tyreSet:'studded'}
function drive(track,from,seconds,input=v=>driverInput(v,16)){
  const v=new Vehicle(track,spec)
  v.recover(from)
  for(let i=0;i<120*seconds;i++)v.advance(input(v),settings,stepSize)
  return v
}
const most=list=>Math.max(...list)

test('powder from the tyres settles on the car, above all behind the wheels',()=>{
  const before=new Vehicle(winter,spec).film.deposits.snow,v=drive(winter,2420,45),{snow,dust}=v.film.deposits
  assert.ok(v.s>2700,`only ${v.s}`)
  assert.ok(most(snow)>most(before)+.15,snow.map(x=>x.toFixed(2)).join(' '))
  assert.ok(snow[1]>=snow[0]&&snow[3]>=snow[2],'the rear arches hold more than the front ones')
  // Clean snow must not leave the brown film of a gravel road.
  assert.ok(most(dust)<.05,dust.map(x=>x.toFixed(3)).join(' '))
})
test('mud still marks the car on the track across the fields',()=>{
  assert.ok(most(drive(winter,300,45).film.deposits.mud)>.02)
})
test('no snow ever settles on a car in another season',()=>{
  const v=drive(stages.find(t=>t.id==='apuseni'),200,20)
  assert.deepEqual(v.film.deposits.snow,[0,0,0,0])
  assert.equal(v.wiper.snowy,false)
  assert.ok(v.tyres.every(t=>wakeRate(t).powder===0))
})
test('the wipers clear melted flakes by themselves and rest under a gate',()=>{
  const v=new Vehicle(winter,spec),s0=v.wiper.strokes
  for(let i=0;i<120*14;i++)v.stage(0,stepSize)
  assert.ok(v.wiper.strokes>=s0+2&&v.wiper.strokes<=s0+12,`${v.wiper.strokes} strokes in 14 s`)
  assert.equal(v.view.rain,v.wiper.rain)
  for(const {from,to} of winter.passages){
    assert.ok(coverAt(winter,(from+to)/2)>.8,`${from}`)
    assert.equal(coverAt(winter,from-4),0)
    assert.equal(coverAt(winter,to+4),0)
  }
})
test('ploughing into a bank covers the nose and the windscreen',()=>{
  const steer=v=>({...driverInput(v,16),turn:.6}),v=drive(winter,2520,0)
  let struck=0
  for(let i=0;i<120*12&&!struck;i++){v.advance(v.s<2545?driverInput(v,16):steer(v),settings,stepSize);if(v.plough>.25)struck=i}
  assert.ok(struck,'the car reached the bank')
  const nose=v.film.deposits.snow[0]+v.film.deposits.snow[2],screen=v.wiper.edge
  for(let i=0;i<60;i++)v.advance(steer(v),settings,stepSize)
  assert.ok(v.film.deposits.snow[0]+v.film.deposits.snow[2]>nose+.05)
  assert.ok(v.wiper.edge>screen)
})
test('after a snow bank the wipers run until the driver can see again',()=>{
  const v=new Vehicle(winter,spec)
  for(let i=0;i<120*3;i++)v.stage(0,stepSize)
  v.wiper.deposit(.7)
  assert.ok(v.wiper.ahead>.65)
  for(let i=0;i<120*3;i++)v.stage(0,stepSize)
  assert.ok(Math.max(v.wiper.ahead,v.wiper.cleared)<.12,`${v.wiper.ahead} and ${v.wiper.cleared}`)
  assert.ok(v.wiper.edge>.55,'the unswept corners stay white')
})
