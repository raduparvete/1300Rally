import {test} from 'node:test'
import assert from 'node:assert/strict'
import {cars} from '../src/cars/index.js'
import {neutralInput,stepSize} from '../src/physics.js'
import {Workshop} from '../src/workshop.js'
import {garageScreen} from '../src/menus.js'

const near=(x,want,tol)=>assert.ok(Math.abs(x-want)<=tol,`${x} outside ${want} ± ${tol}`)
const run=(bench,seconds,input={})=>{
  const state={...neutralInput(),...input}
  for(let i=0;i<Math.round(seconds/stepSize);i++)bench.step(state,stepSize)
  return bench.v
}

test('stationary engine free-revs, limits and settles without moving the car',()=>{
  let last
  for(const car of cars){
    const bench=new Workshop(car)
    assert.notEqual(bench.v,last)
    const v=run(bench,1.8,{gas:1})
    near(v.rpm,v.spec.redline,315)
    assert.equal(v.gear,0)
    assert.equal(v.speed,0)
    assert.equal(v.s,0)
    assert.ok(bench.angle>0)
    const view=bench.update(neutralInput(),.01)
    assert.equal(view.occupied,false)
    near(view.crank,bench.angle,1e-8)
    run(bench,3)
    near(v.rpm,v.spec.idle,25)
    assert.equal(v.limiting,false)
    last=v
  }
})

test('garage rig loads the suspension and winds the same rack without permanent changes',()=>{
  for(const car of cars){
    const rig=new Workshop(car)
    const v=run(rig,1.35,{brake:1,turn:1})
    assert.ok(v.wheelSteer[2]>v.wheelSteer[0]&&v.wheelSteer[0]>.4)
    assert.equal(v.wheelSteer[1],0)
    assert.equal(v.wheelSteer[3],0)
    assert.ok(v.wheelDrop.some(x=>Math.abs(x)>.022))
    assert.ok(v.tyres.some(t=>Math.abs(t.compression)>.002))
    assert.ok(v.tyres.every(t=>Number.isFinite(t.vertical)&&t.vertical>=0))
    run(rig,3)
    near(v.steer,0,.002)
    v.wheelDrop.forEach(y=>near(y,0,.002))
    near(v.tyres[0].vertical,car.dynamics.mass*9.81*car.dynamics.frontShare/2,4)
  }
})

test('the service view reports the loaded mass and calculated axle balance for each variant',()=>{
  for(const car of cars){
    const view=garageScreen(car,7)
    assert.ok(view.includes('angle:7" aria-pressed="true"'))
    assert.ok(view.includes((car.dynamics.frontShare*100).toFixed(1)+'%'))
    assert.ok(view.includes(((1-car.dynamics.frontShare)*100).toFixed(1)+'%'))
    assert.ok(view.includes('angle:6'))
  }
})
