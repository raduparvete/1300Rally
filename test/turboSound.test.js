import test from 'node:test'
import assert from 'node:assert/strict'
import {TurboSound} from '../src/turboSound.js'
import {turbo} from '../src/turboCues.js'
import {packs,drivePacks,looped} from '../src/soundPacks.js'
import {motorSpec} from '../src/motorSound.js'
import {cars} from '../src/cars/index.js'
import {engines,engineRate,engineStep} from '../src/engineCues.js'

const maxi=cars.find(c=>c.id==='1410-maxi'),varf=cars.find(c=>c.id==='1304-varf')
function stage(){
  const hits=[],loops=[]
  const s={renderTime:0,takes:{spool:[{buffer:'spool'}],dumpValve:[{buffer:'dumpValve'}]},engineBus:'engine',sampler:{pick:name=>name},
    loop(buffer,to){const l={buffer,to,gain:{value:0},rate:{value:1}};loops.push(l);return l},
    hit(clip,level,pitch){hits.push({clip,level,pitch})}}
  const v={spec:maxi.dynamics,track:{id:'bicaz'},wiper:{clock:0},elapsed:0,gas:1,clutch:0,rpm:5000,turbine:1,boost:1.5,condition:{}}
  const sound=new TurboSound(),field={inlet:1,source:1,front:0},set=(p,x)=>{p.value=x}
  const play=(state,cam=0)=>{Object.assign(v,state);v.wiper.clock+=1/60;sound.update(s,set,v,cam,field)}
  return {s,v,sound,hits,loops,play,set}
}

test('the turbo ships in one small file that every drive loads',()=>{
  assert.deepEqual(packs.turbo.cues,turbo)
  assert.ok(drivePacks.includes('turbo')&&looped.has('spool')&&!looped.has('dumpValve'))
  assert.ok(turbo.dumpValve.length>=4)
})

test('the whistle follows the turbine and not the road or the crank',()=>{
  const {play,loops}=stage(),heard=state=>{play(state);return [loops[0].rate.value,loops[0].gain.value]}
  const idle=heard({turbine:.05,boost:0}),full=heard({turbine:1,boost:1.5}),half=heard({turbine:.5,boost:.4})
  assert.equal(loops.length,1)
  assert.ok(full[0]>half[0]&&half[0]>idle[0]&&full[1]>4*half[1]&&idle[1]<.002)
  assert.deepEqual(heard({turbine:1,boost:1.5,u:50,rpm:3000,gear:5}),full)
})

test('the dump valve opens once when the throttle shuts on a full manifold',()=>{
  const {play,hits}=stage()
  for(let i=0;i<30;i++)play({gas:1,boost:1.5})
  assert.equal(hits.length,0)
  for(const boost of [1.2,.8,.4,.1,0,0,0])play({gas:0,boost})
  assert.equal(hits.length,1)
  assert.equal(hits[0].clip,'dumpValve')
})

test('a gear change vents less than a lift, and no boost makes no sound at all',()=>{
  const lift=stage(),shift=stage(),slow=stage()
  for(const one of [lift,shift])for(let i=0;i<5;i++)one.play({gas:1,boost:1.5})
  lift.play({gas:0,boost:1});shift.play({clutch:.2,boost:1})
  assert.ok(shift.hits[0].level<.8*lift.hits[0].level)
  for(let i=0;i<5;i++)slow.play({gas:1,boost:.2})
  for(let i=0;i<9;i++)slow.play({gas:0,boost:0})
  assert.equal(slow.hits.length,0)
})

test('a jump in a replay sets off no valve',()=>{
  const {play,v,hits}=stage()
  for(let i=0;i<5;i++)play({gas:1,boost:1.5})
  v.wiper.clock+=20
  play({gas:0,boost:0});play({gas:0,boost:0})
  assert.equal(hits.length,0)
})

test('only the Maxi and the Vârf have a turbo to hear, and each an exhaust of its own',()=>{
  const tail=car=>motorSpec(car.sound,car.dynamics).tail
  for(const car of cars){
    if(car===maxi||car===varf)continue
    assert.ok(!car.sound.turbo&&!car.dynamics.turbo,car.id)
    assert.ok(!['maxi','varf'].includes(tail(car)),car.id)
  }
  assert.equal(tail(maxi),'maxi')
  assert.equal(tail(varf),'varf')
})

test('the exhaust of the Vârf is recorded under load right up to its limiter',()=>{
  const {redline}=varf.dynamics,seconds=(part,from,to)=>engines.varf[part].reduce((sum,[,rpm])=>
    sum+rpm.filter(x=>x>=from&&x<to).length*engineStep/engineRate,0)
  for(let from=1500;from<redline+500;from+=500)assert.ok(seconds('pull',from,from+500)>.9,'pull '+from)
  for(let from=2000;from<redline;from+=1000)assert.ok(seconds('lift',from,from+1000)>.9,'lift '+from)
})

test('the bigger turbo of the Vârf whistles lower than the one of the Maxi',()=>{
  const rate=spec=>{const {v,play,loops}=stage();v.spec=spec;play({turbine:1,boost:spec.turbo.peak});return loops[0].rate.value}
  assert.ok(rate(varf.dynamics)<.92*rate(maxi.dynamics))
  const pitch=spec=>{
    const {v,play,hits}=stage();v.spec=spec
    for(let i=0;i<5;i++)play({gas:1,boost:spec.turbo.peak})
    play({gas:0,boost:.7*spec.turbo.peak});return hits[0].pitch
  }
  assert.ok(pitch(varf.dynamics)<.95*pitch(maxi.dynamics))
})
