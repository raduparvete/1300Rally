import test from 'node:test'
import assert from 'node:assert/strict'
import {cars,inLivery} from '../src/cars/index.js'
import {pressing} from '../src/cars/m461/mesh.js'
import {motorSpec} from '../src/motorSound.js'

const car=cars.find(c=>c.id==='aro-m461')

test('the signals vehicle retains its M-207 power curve, sound and four driven wheels across paints',()=>{
  const d=car.dynamics
  assert.equal(car.livery.registration,'CARPATI')
  assert.equal(car.livery.radio,true)
  assert.equal(d.driven,'4x4')
  assert.equal(d.wheelbase,2.335)
  assert.equal(d.ratios.length,4)
  const [rpm,torque]=d.torque.find(([rpm])=>rpm===3800)
  assert.ok(Math.abs(torque*rpm*Math.PI/30/735.49875-70)<.01)
  for(const paint of car.liveries){
    const v=inLivery(car,paint.id)
    assert.equal(v.dynamics,d)
    const voice=motorSpec(v.sound,d)
    assert.ok(voice.m207&&voice.idleTop>d.idle)
  }
})

test('the imported GAZ body retains its split windscreen, two pairs of side windows and sloping canvas',()=>{
  const bounds=key=>{
    const g=pressing(key)
    g.computeBoundingBox()
    const box=g.boundingBox
    assert.ok(g.attributes.position.array.every(Number.isFinite))
    g.dispose()
    return box
  }
  const screen=bounds('screen'),roof=bounds('canvas'),back=bounds('rearGlass')
  assert.ok(screen.min.z<-.4&&screen.max.z<0)
  assert.ok(back.max.z>1.6&&back.max.y<roof.max.y-.25)
  for(const i of [0,1]){
    const front=bounds('glass'+i),quarter=bounds('quarter'+i)
    assert.ok(front.max.z<quarter.min.z)
    assert.ok(front.min.y>1.3&&quarter.min.y>1.3)
    assert.equal(Math.sign(front.min.x),i?1:-1)
    assert.equal(Math.sign(quarter.min.x),i?1:-1)
  }
})
