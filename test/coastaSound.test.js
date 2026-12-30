import test from 'node:test'
import assert from 'node:assert/strict'
import {cars} from '../src/cars/index.js'
import {engines} from '../src/engineCues.js'
import {motorSpec} from '../src/motorSound.js'
import {Sound} from '../src/audio.js'

const by=id=>cars.find(c=>c.id===id),coasta=by('1100-s-coasta'),donor=by('1100-s')
const spec=car=>motorSpec(car.sound,car.dynamics,7)
const seconds=(voice,part,from,to)=>(engines[voice]?.[part]||[]).reduce((sum,[,rpm])=>sum+rpm.filter(r=>r>=from&&r<to).length*1024/32000,0)

test('the Coastă has a megaphone and four open trumpets of its own',()=>{
  const own=spec(coasta)
  assert.equal(own.tail,'coasta')
  assert.equal(own.inlet,'horns')
  assert.equal(own.cabin,'bare')
  assert.equal(own.idle,'lumps')
  assert.ok(!coasta.sound.turbo)
  for(const car of cars)if(car!==coasta){
    const other=spec(car)
    assert.ok(other.tail!=='coasta'&&other.inlet!=='horns',car.id)
  }
})

test('its recordings reach from a lazy pull to the limiter and back down',()=>{
  const {redline}=coasta.dynamics
  for(let from=2000;from<redline;from+=500)assert.ok(seconds('coasta','pull',from,from+500)>.8,'pull '+from)
  for(let from=1500;from<redline+300;from+=1000)assert.ok(seconds('coasta','lift',from,from+1000)>1.4,'lift '+from)
  for(let from=2000;from<redline+300;from+=1000)assert.ok(seconds('horns','pull',from,from+1000)>1.8,'horns '+from)
})

test('from outside, the propped cover lets the trumpets out all the time',()=>{
  const at=(car,trunk)=>{
    const s=Object.create(Sound.prototype),v={condition:{trunk}}
    let field
    s.ctx={currentTime:0};s.voices={};Object.defineProperty(s,'field',{set:x=>{field=x},get:()=>field})
    try{s.update(v,car.sound,2,{distance:7,radial:0,front:-.6,pan:0,x:0,y:1,z:7})}catch{}
    return field
  }
  const shut=at(donor,0),open=at(donor,.46),own=at(coasta,0)
  assert.ok(shut.inlet<open.inlet)
  assert.ok(own.inlet>shut.inlet+.7*(open.inlet-shut.inlet),own.inlet+' '+open.inlet)
  assert.ok(own.tone>shut.tone)
})
