import test from 'node:test'
import assert from 'node:assert/strict'
import {openSync,readSync,closeSync,statSync,readdirSync} from 'node:fs'
import {PerspectiveCamera,Vector3} from 'three'
import {motors,stage,weather,firings as crank,rate} from '../src/rallyCues.js'
import {power,pulses} from '../src/powerCues.js'
import {traction} from '../src/tractionCues.js'
import {cabin} from '../src/cabinCues.js'
import {impacts} from '../src/impactsCues.js'
import {impulses,continuous} from '../src/eventCues.js'
import {sites} from '../src/siteCues.js'
import {places} from '../src/placeCues.js'
import {winter,winterPlaces} from '../src/winterCues.js'
import {lakePlaces,lakeSites} from '../src/lakeCues.js'
import {climbPlaces,climbSites} from '../src/climbCues.js'
import {underbody} from '../src/floorCues.js'
import {sampler,splitTakes} from '../src/takes.js'
import {direction,tripodAxis,spatialPoint,roomResponse} from '../src/acoustics.js'
import {patchSound} from '../src/tyreSound.js'
import {powertrain} from '../src/engineSound.js'
import {cues} from '../src/soundBank.js'
import {Vehicle} from '../src/physics.js'
import {cars} from '../src/cars/index.js'
import {stages} from '../src/stages.js'
const firings={...crank,...pulses}

test('all web audio files fit the Pages per-file limit',()=>{
  const dir=new URL('../public/audio/',import.meta.url)
  for(const name of readdirSync(dir))
    assert.ok(statSync(new URL(name,dir)).size<=25*1024*1024,name)
})

test('every take fits its lossless master and engines wrap on whole cycles',()=>{
  const names=new Set()
  for(const [name,bank] of Object.entries({motors,stage,weather,underbody,power,traction,impacts,cabin,impulses,continuous,sites,winter,places,winterAir:winterPlaces,lakeAir:lakePlaces,lake:lakeSites,climbAir:climbPlaces,climb:climbSites})){
    const fd=openSync(new URL('../masters/audio/'+name+'.flac',import.meta.url),'r')
    const header=Buffer.alloc(42)
    try {assert.equal(readSync(fd,header),42)}finally{closeSync(fd)}
    assert.equal(header.toString('ascii',0,4),'fLaC')
    assert.equal(header[4]&127,0) // STREAMINFO
    const info=header.readBigUInt64BE(18)
    assert.equal(Number(info>>44n),rate)
    assert.equal(Number(info>>41n&7n)+1,['places','winterAir','lakeAir','climbAir'].includes(name)?2:1)
    assert.equal(Number(info>>36n&31n)+1,16)
    let frames=0
    for(const [key,lengths] of Object.entries(bank)){
      assert.ok(!names.has(key),key)
      names.add(key)
      for(const [i,n] of lengths.entries()){
        assert.ok(n>0&&Number.isInteger(n))
        frames+=n
        if(firings[key]){
          assert.equal(firings[key][i]%4,0)
          assert.equal(n%firings[key][i],0)
        }
      }
    }
    assert.equal(Number(info&0xfffffffffn),frames)
  }
  for(const name in firings)assert.ok(motors[name]||power[name])
})

const buffers={
  sampleRate:48000,
  createBuffer(channels,n,sampleRate){
    const planes=Array.from({length:channels},()=>new Float32Array(n))
    return {duration:n/sampleRate,getChannelData:i=>planes[i]}
  }
}
test('native cue boundaries are exact, and an event cannot repeat a recent take',()=>{
  const x=Float32Array.from({length:32},(_,i)=>i)
  const bank={change:Array(16).fill(2)}
  const takes=splitTakes(buffers,x,bank)
  assert.deepEqual(takes.change[15].buffer.getChannelData(0),Float32Array.of(30,31))
  assert.throws(()=>splitTakes(buffers,x.subarray(1),bank),/lengths/)
  const shift={},unrelated={}
  const s=sampler(takes,{shift})
  const sequence=()=>Array.from({length:64},(_,i)=>s.replace(shift,i*62))
  const choices=sequence()
  for(let i=5;i<choices.length;i++)assert.equal(new Set(choices.slice(i-5,i+1)).size,6)
  s.clear()
  assert.deepEqual(sequence(),choices)
  assert.equal(s.replace(unrelated,78),unrelated)
})

test('car variants hold the same crank across layers, including during idle drift and slow replay',()=>{
  const takes={}
  for(const [key,sizes] of Object.entries({...motors,...power})){
    takes[key]=sizes.map((n,i)=>({buffer:{duration:n/rate},rpm:(firings[key]?.[i]||0)*30*rate/n}))
  }
  const clips={}
  for(const [name,[,n]] of Object.entries(cues))clips[name]={duration:n/24000}
  const sound={takes,loop:buffer=>{assert.ok(buffer.duration>0);return {gain:{},rate:{}}}}
  const {engine,drive}=powertrain(sound,clips,0)
  const set=(p,x)=>{assert.ok(Number.isFinite(x));p.value=x}
  const field={source:.5,pipe:1,inlet:1,front:0}
  for(const car of cars){
    const v=new Vehicle(stages[0],car.dynamics)
    for(const rpm of [880,3500,5600]){
      const pitch=new Set()
      for(let i=0;i<8;i++){
        v.wiper.clock=i*.25
        drive(set,v,rpm,.67,0,0,field,car.sound)
        const common=engine[0].rpm*engine[0].rate.value
        pitch.add(common)
        assert.ok(Math.abs(common/(rpm*.5)-1)<.015)
        for(const voice of engine){
          assert.ok(Math.abs(voice.rate.value*voice.rpm-common)<.001,voice.name)
          assert.ok(voice.gain.value>=0)
        }
      }
      assert.ok(pitch.size>1)
      if(rpm===3500){
        const audible=name=>engine.find(voice=>voice.name===name).gain.value>0
        assert.equal(audible('rear'),!!car.sound.rearEngine)
        assert.equal(audible('trumpet'),!!car.sound.twinCarbs)
        assert.equal(audible('sixteen'),!!car.sound.sixteenValve)
      }
    }
  }
})

test('the full engine bank retires distant rev ranges and never doubles a fallback note',()=>{
  const takes={}
  for(const [name,count] of Object.entries(firings)){
    takes[name]=count.map((events,i)=>{
      const duration=(motors[name]||power[name])[i]/rate
      return {rpm:30*events/duration,buffer:{duration}}
    })
  }
  for(const name of ['cog','coastgear','vacuum'])takes[name]=[{buffer:{}}]
  const sound={takes,loop:()=>({gain:{},rate:{}})}
  const {engine,drive}=powertrain(sound,{},0)
  assert.equal(new Set(engine.map(x=>x.name)).size,engine.length)
  const field={source:1,pipe:1,inlet:1,front:0}
  const set=(p,x)=>{assert.ok(Number.isFinite(x));p.value=x}
  for(const car of cars){
    const v=new Vehicle(stages[2],car.dynamics)
    for(const gas of [0,.45,1]){
      v.gas=gas
      for(let rpm=car.dynamics.idle;rpm<=car.dynamics.redline;rpm+=70){
        v.wiper.clock+=.04
        drive(set,v,rpm,gas,0,0,field,car.sound)
        const playing=engine.filter(x=>x.gain.value>0)
        assert.ok(playing.some(x=>!x.air&&x.gain.value>.025),car.name+' '+rpm)
        assert.ok(playing.every(x=>x.rate.value>.55&&x.rate.value<1.72))
      }
    }
  }
})

test('tyre layers distinguish a hot brake, spinning rubber, a lock, water, gravel and a wheel in the air',()=>{
  const t=new Vehicle(stages[2],cars[0].dynamics).tyres[0]
  const patch=changes=>patchSound({...t,speed:18,vx:18,...changes},65,0,0,0,.4)
  const dry=patch({}),spin=patch({speed:26,slipWork:10000})
  const wet=patch({wash:.75,wet:1}),sand=patch({loose:1}),air=patch({normal:0,slipWork:6300})
  const locked=patch({speed:0,slipWork:10000})
  assert.ok(dry.asphalt>wet.asphalt&&wet.spray>0)
  assert.ok(sand.gravel>dry.gravel&&sand.asphalt<dry.asphalt)
  assert.ok(spin.sing>0&&spin.lock===0&&locked.lock>0&&locked.sing===0)
  assert.equal(locked.asphalt,0)
  assert.equal(air.gravel+air.asphalt+air.rub+air.spray+air.bump,0)
  assert.ok(patch({brakeWork:7200,rotor:310}).friction>patch({brakeWork:7200,rotor:30}).friction)
})

test('turning the camera swaps the arches while a passing car crosses a fixed tripod axis',()=>{
  const cam=new PerspectiveCamera(),out=new Vector3()
  cam.position.set(-.34,1.22,.04)
  cam.updateMatrixWorld()
  const ear={track:{sample:()=>({heading:0})},s:120,yaw:-Math.PI/2}
  const axis=tripodAxis({listener:ear})
  assert.ok(direction(cam,-.7,.3,-1,out).x<0)
  cam.rotateY(Math.PI);cam.updateMatrixWorld()
  assert.ok(direction(cam,-.7,.3,-1,out).x>0)
  assert.ok(direction(cam,-5,.5,20,out,axis).x<0)
  assert.ok(direction(cam,-5,.5,-20,out,axis).x>0)
  const param=()=>({setTargetAtTime(x){this.value=x}})
  const p={positionX:param(),positionY:param(),positionZ:param(),connect(){}}
  const s={ctx:{createPanner:()=>p},settings:{output:'Headphones Pro'}}
  const emitter=spatialPoint(s,{})
  emitter.aim(-1,0,1,1)
  assert.equal(p.panningModel,'HRTF')
  assert.ok(p.positionX.value<0&&p.positionZ.value>0)
  s.settings.output='Stereo'
  emitter.aim(1,0,-1,2)
  assert.equal(p.panningModel,'equalpower')
  assert.equal(spatialPoint({ctx:{}},{}),undefined)
})

test('early reflections have distinct arrival times at each ear and repeat identically in an export',()=>{
  const a=roomResponse(buffers,true),b=roomResponse(buffers,true),tail=roomResponse(buffers,false)
  const first=(x,i)=>x.getChannelData(i).findIndex(k=>k!==0)
  assert.ok(first(a,0)>0&&first(a,0)<first(a,1))
  assert.ok(first(tail,0)>first(a,1))
  assert.deepEqual(a.getChannelData(1),b.getChannelData(1))
})
