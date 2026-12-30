import test from 'node:test'
import assert from 'node:assert/strict'
import {cars} from '../src/cars/index.js'
import {motorSpec} from '../src/motorSound.js'
import {TurboSound} from '../src/turboSound.js'

const by=id=>cars.find(c=>c.id===id),lup=by('1300-break-lup')
const spec=car=>motorSpec(car.sound,car.dynamics,7)

test('the Lup breathes through sixteen valves behind a road car’s silencer and air filter',()=>{
  const own=spec(lup)
  assert.equal(own.tail,'raid')
  // Open trumpets, a bare shell and a lumpy idle would give it away at the lights.
  assert.ok(!own.inlet&&!own.cabin&&!own.idle,JSON.stringify(own))
  assert.ok((own.tickover??1)<.9)
  for(const id of ['1300-break','1304-r','1410-sport'])assert.notDeepEqual({...own,seed:0},{...spec(by(id)),seed:0},id)
})

test('nothing on the Lup whistles: it has no turbo and starts like the Break',()=>{
  const loops=[],s={renderTime:0,takes:{spool:[{buffer:'spool'}],dumpValve:[{buffer:'dumpValve'}]},engineBus:'engine',sampler:{pick:n=>n},
    loop(){const l={gain:{value:0},rate:{value:1}};loops.push(l);return l},hit(){assert.fail('a valve blew off')}}
  const v={spec:lup.dynamics,track:{id:'bicaz'},wiper:{clock:0},elapsed:0,gas:1,clutch:0,rpm:7000,condition:{}},sound=new TurboSound()
  for(let i=0;i<20;i++){v.wiper.clock+=1/60;v.gas=i<10?1:0;sound.update(s,(p,x)=>{p.value=x},v,0,{inlet:1,source:1,front:0})}
  assert.ok(loops.every(l=>l.gain.value===0))
  assert.ok(!lup.sound.turbo&&lup.sound.sleeper&&!by('1304-r').sound.sleeper)
  assert.deepEqual(lup.sound.loadBay,by('1300-break').sound.loadBay)
})
