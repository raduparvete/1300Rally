import test from 'node:test'
import assert from 'node:assert/strict'
import {cars} from '../src/cars/index.js'
import {stages} from '../src/stages.js'
import {Vehicle} from '../src/physics.js'
import {powerEvents,meshSound} from '../src/powerSound.js'
import {powertrain} from '../src/engineSound.js'
import {motors} from '../src/rallyCues.js'
import {power} from '../src/powerCues.js'
import {traction} from '../src/tractionCues.js'
import {impacts} from '../src/impactsCues.js'
import {events} from '../src/eventCues.js'
import {sampler} from '../src/takes.js'
import {debrisMaterial} from '../src/floorDebris.js'
import {floorArticulation} from '../src/underbodySound.js'
import {contactSounds,impactPosition} from '../src/impactSound.js'
import {strike} from '../src/damage.js'

const field={inlet:1,pipe:1,front:0,source:1,across:1,along:0}
function setup(car=cars[0]){
  const v=new Vehicle(stages[2],car.dynamics)
  const hits=[]
  const s={level:.7,settings:{},field,inlet:{},pipe:{},frameBus:{},roadBus:{},engineBus:{},space:{shift:{}},
    sampler:{pick(key){assert.ok(power[key]||impacts[key]||events[key],key);return key}},
    hit:(clip,gain,pitch,delay,pan,dest)=>hits.push({clip,gain,pitch,delay,pan,dest})}
  const pedal=powerEvents(s)
  const step=(gas,dt=.033)=>{
    v.gas=gas
    v.wiper.clock+=dt
    v.elapsed+=dt
    pedal.update(v,car.sound,0,field)
  }
  v.rpm=4020
  step(0)
  return {v,hits,s,step}
}

test('strong throttle draws air at the inlet, a lift crackles at the tail until reapplication',()=>{
  for(const i of [0,2,5,7]){
    const {v,s,step,hits}=setup(cars[i])
    for(const gas of [.36,.58,.75,.93,1,1,1,1,1,1])step(gas)
    assert.equal(hits.filter(e=>e.clip===(i===2?'chokes':'draw')).length,1)
    assert.ok(hits.every(e=>e.dest===s.inlet))
    hits.length=0
    step(.58);step(.31)
    assert.ok(hits.some(e=>e.clip==='spark'))
    assert.ok(hits.some(e=>['chuff','report'].includes(e.clip)))
    assert.ok(hits.every(e=>e.dest===s.pipe))
    hits.length=0
    step(1);step(1)
    for(let i=0;i<30;i++)step(1)
    assert.ok(!hits.some(e=>e.dest===s.pipe))
    hits.length=0
    v.rpm=1100
    step(0)
    assert.equal(hits.length,0)
  }
})

test('the fuel-injected Logans draw air without a carburettor gulp, the rally car a little louder',()=>{
  const loudest=(car,clip)=>{
    const {step,hits}=setup(car)
    for(const gas of [.36,.58,.75,.93,1,1,1])step(gas)
    step(.5);step(0);step(0)
    return Math.max(0,...hits.filter(e=>e.clip===clip).map(e=>e.gain))
  }
  const [old,road,rally]=['1300-17','logan','logan-cupa'].map(id=>cars.find(c=>c.id===id))
  for(const clip of ['draw','spark']){
    assert.ok(loudest(road,clip)>0,clip)
    assert.ok(loudest(road,clip)<.4*loudest(old,clip),clip)
    assert.ok(loudest(rally,clip)>1.4*loudest(road,clip),clip)
  }
  assert.ok(loudest(rally,'draw')<.6*loudest(old,'draw'))
})

test('one continuous roll-on draws air only once, without the abrupt tip-in accents',()=>{
  const {step,hits}=setup()
  for(let i=1;i<=20;i++)step(i*.05,.04)
  assert.deepEqual(hits.map(e=>e.clip),['draw'])
})

test('a light lift leaves room for the running engine',()=>{
  const {step,hits}=setup()
  for(let i=1;i<=11;i++)step(i*.05,.04)
  hits.length=0
  step(0)
  for(let i=0;i<24;i++)step(0)
  assert.equal(hits.length,1)
  assert.ok(['burble','chuff'].includes(hits[0].clip))
  assert.ok(hits[0].gain<.22)
})

test('short induction accents and hot exhaust vary by run and repeat in replay',()=>{
  function pull(seed){
    const {v,step,hits}=setup()
    v.soundSeed=seed
    for(let i=0;i<28;i++)step(1)
    const draw=hits.find(e=>e.clip==='draw')
    assert.ok(draw.gain>.1&&draw.gain<.24)
    const tip=hits.find(e=>e.clip==='tipIn')
    if(tip)assert.ok(tip.gain<.2)
    for(let i=0;i<26;i++)step(0)
    assert.ok(hits.some(e=>e.clip==='spark'))
    return hits.map(e=>[e.clip,e.delay,e.pitch])
  }
  const first=pull(92)
  assert.deepEqual(first,pull(92))
  assert.notDeepEqual(first,pull(307))
})

test('coasting, muted output, failure and jumps through the tape cannot queue ghost pedal hits',()=>{
  const {v,s,step,hits}=setup()
  for(let i=0;i<40;i++)step(i/40)
  assert.equal(hits.length,0)
  step(0,.71);step(1,-.4);step(0,0)
  s.muted=true;step(1);step(0)
  s.muted=false;s.settings.engineVolume=0;step(1)
  s.settings.engineVolume=1;v.condition.failure='motor';step(0);step(1)
  assert.equal(hits.length,0)
})
test('second to third crosses neutral, clutch take-up follows engagement, no false throttle lift',()=>{
  const {v,s,step,hits}=setup()
  v.gear=2;step(1,.6)
  v.gear=3;v.clutch=.212;step(1)
  const names=()=>hits.map(h=>h.clip)
  assert.ok(['withdraw','gateOver','gateIn'].every(k=>names().includes(k)))
  assert.ok(!names().includes('plate'))
  v.clutch=.102;step(1)
  v.clutch=.054;step(1)
  v.clutch=0;step(1)
  assert.equal(names().filter(n=>n==='plate').length,1)
  assert.ok(hits.every(h=>h.dest===s.space.shift||h.clip==='chuff'))
  hits.length=0
  v.gear=2;v.clutch=.21;step(1)
  assert.ok(['gateBack','synchronizer'].every(k=>names().includes(k)))
})
function powerVoices(){
  const voices={}
  const takes=Object.fromEntries(Object.entries({...motors,...power})
    .map(([k,sizes])=>[k,sizes.map((_,i)=>({buffer:i?k+i:k}))]))
  const s={takes,
    loop(key){return voices[key]={gain:{},rate:{}}}}
  const {v}=setup()
  return {voices,s,v}
}

test('mesh rate follows shaft and ratio, coasting changes tooth load, reverse has a separate idler',()=>{
  const {voices,v,s}=powerVoices()
  const drive=meshSound(s,0,{})
  function set(g,shaft,load,shift=0,sport=0){
    v.gear=g;v.shaftForce=v.spec.mass*(load?2:-1)*(g<0?-1:1)
    drive((p,x)=>p.value=x,v,field,0,shaft,load,shift,sport,1,.43,.77,0,.4,1)
  }
  set(1,10,1)
  const rate=voices.lowMesh.rate.value,over=voices.backDrive.gain.value
  const stock=voices.lowMesh.gain.value
  assert.equal(voices.highMesh.gain.value,0)
  set(1,10,1,0,1)
  assert.ok(voices.lowMesh.gain.value<stock*.5&&voices.closeBox.gain.value>0)
  set(2,10,0)
  assert.ok(voices.lowMesh.rate.value<rate&&voices.backDrive.gain.value>over)
  set(-1,7,1)
  const reverse=voices.idler.gain.value
  assert.ok(reverse>0)
  assert.equal(voices.backDrive.gain.value,0)
  set(-1,7,0)
  assert.ok(voices.backDrive.gain.value>0&&voices.idler.gain.value<reverse)
  set(-1,0,1)
  for(const key of ['idler','lowMesh','highMesh','backDrive'])assert.equal(voices[key].gain.value,0)
})
test('jet air swells for a pedal stroke, settles under load and stays settled through a shift',()=>{
  const {voices,v,s}=powerVoices()
  const {drive}=powertrain(s,{},0)
  function step(gas,load=gas,shift=0,dt=.033){
    v.gas=gas;v.clutch=shift*.18
    v.wiper.clock+=dt
    drive((p,x)=>p.value=x,v,v.rpm,load,0,shift,field,cars[0].sound)
    return voices.jetAir.gain.value+voices.jetAir1.gain.value
  }
  assert.equal(step(0),0)
  const attack=step(1)
  assert.ok(attack>.2)
  for(let i=0;i<24;i++)step(1)
  const held=step(1)
  assert.ok(held>0&&held<attack*.2)
  step(1,.12,1)
  assert.ok(step(1)<held*1.1)
  step(0)
  assert.ok(step(1)>held*4)
  step(0)
  assert.ok(step(1,1,0,.5)<held*1.1)
})
test('every take plays before the next bag opens, with fresh order for a fresh run',()=>{
  const bank=Object.fromEntries(Object.entries({...power,...traction,...impacts,...events})
    .map(([name,sizes])=>[name,sizes.map((_,buffer)=>({buffer}))]))
  const pool=sampler(bank,{})
  for(const [name,items] of Object.entries(bank)){
    const n=items.length
    const seq=seed=>{
      pool.clear(seed)
      const list=Array.from({length:3*n},(_,i)=>pool.pick(name,i*52))
      for(let j=0;j<3;j++)assert.equal(new Set(list.slice(j*n,j*n+n)).size,n)
      for(let j=0;j<list.length;j++)assert.ok(!list.slice(Math.max(0,j-(n>>1)),j).includes(list[j]))
      return list
    }
    const a=seq(3)
    assert.deepEqual(seq(3),a)
    if(n>=8)assert.notDeepEqual(seq(4771),a)
  }
})
test('tyre pickup distinguishes compacted gravel, loose shale, wet clay, runoff and tarmac grit',()=>{
  const w={bed:{rut:.78},wet:0,loose:.91,shoulder:0}
  assert.equal(debrisMaterial(w,'stone'),'packed')
  w.bed.rut=0
  assert.equal(debrisMaterial(w,'stone'),'shale')
  w.wet=.85
  assert.equal(debrisMaterial(w,'stone'),'wetRock')
  assert.equal(debrisMaterial(w,'water'),'wash')
  w.shoulder=.86
  assert.equal(debrisMaterial(w,'mud'),'clay')
  w.loose=w.shoulder=0
  assert.equal(debrisMaterial(w,'water'),'water')
  assert.equal(debrisMaterial(w,'stone'),'silt')
  w.wet=0
  assert.equal(debrisMaterial(w,'chips'),'tar')
  const forms=new Set()
  let prev
  for(let i=0;i<100;i++){
    const next=floorArticulation({material:'shale',kind:'stone',force:.72,seed:i*177},prev)
    assert.notEqual(prev?.form,next.form)
    assert.notEqual(prev?.slide,next.slide)
    forms.add(next.form)
    prev=next
  }
  assert.ok(forms.size>=4)
})
test('the first metal strike and delayed floor thump follow the struck side and listener direction',()=>{
  for(const x of [-.8,.8]){
    const {s,v,hits}=setup()
    Object.assign(s,{takes:{...impacts,...events},voices:{clips:{}},lastStrike:0,turns:[],lastPanelTime:0})
    const impact=strike(v,{x,z:-1.71,nx:-Math.sign(x),closing:10.1,delta:6.25,along:10})
    assert.equal(impactPosition(impact,field).pan,Math.sign(x)*.94)
    assert.equal(impactPosition(impact,{across:-1}).pan,-Math.sign(x)*.94)
    contactSounds(s,v,true)
    const attack=hits.find(e=>e.clip==='railAttack'),bass=hits.find(e=>e.clip==='floorThud')
    assert.ok(attack.pan*x>.7&&bass.pan*x>.56)
    assert.equal(bass.dest,s.frameBus)
    assert.ok(bass.delay>attack.delay)
    contactSounds(s,v,true)
    assert.equal(hits.filter(e=>e.clip==='floorThud').length,1)
    hits.length=0;s.lastStrike=0
    contactSounds(s,v,false)
    assert.ok(!hits.some(e=>e.dest===s.frameBus))
  }
})
