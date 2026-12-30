import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {motorReplay} from '../src/motorReplay.js'
import {buildShelf} from '../src/engineShelf.js'
import {engines,engineRate,engineStep} from '../src/engineCues.js'
import {motorSpec,modelledPowertrain,processorSource} from '../src/motorSound.js'
import {landOf,landscapeResponse} from '../src/acoustics.js'
import {nearestFace,passingLevel} from '../src/passingSound.js'
import {Sound} from '../src/audio.js'
import {cars} from '../src/cars/index.js'
import {stages} from '../src/stages.js'

const rate=48000,names=['tail','inlet','block']
const specOf=car=>motorSpec(car.sound,car.dynamics,41)
const total=Object.values(engines).flatMap(p=>Object.values(p).flat()).reduce((n,[length])=>n+length,0)

// Stand-in sweeps with the real lengths and crank speeds. Each firing order
// is an exact multiple of the crank, so any slip in the player shows up.
const shelf=buildShelf((()=>{
  const samples=new Float32Array(total),parts=[[1,.03],[2,.09],[3,.03],[4,.05]]
  let at=0
  for(const take of Object.values(engines).flatMap(p=>Object.values(p).flat())){
    const [length,rpm]=take
    let phase=0
    for(let i=0;i<length;i++){
      const x=i/engineStep,k=Math.min(rpm.length-1,x|0),next=rpm[Math.min(rpm.length-1,k+1)]
      phase+=(rpm[k]+(next-rpm[k])*(x-k))/60/engineRate
      let y=0
      for(const [n,a] of parts)y+=a*Math.sin(2*Math.PI*n*phase+n)
      samples[at++]=y
    }
  }
  return samples
})())

function render(spec,to,seconds=.8,skip=.3){
  const motor=motorReplay(rate,spec,shelf),n=Math.round(seconds*rate)
  const out=names.map(()=>new Float32Array(n))
  const state={rpm:3000,load:1,throttle:1,cut:0,open:0,run:1,pace:1,...to}
  for(let i=0;i<n;i+=128)motor.render(out.map(a=>a.subarray(i,Math.min(n,i+128))),Math.min(128,n-i),state)
  return Object.fromEntries(names.map((name,i)=>[name,out[i].subarray(Math.round(skip*rate))]))
}
const rms=a=>Math.sqrt(a.reduce((sum,x)=>sum+x*x,0)/a.length)
const db=(a,b)=>20*Math.log10(a/b)
// Level around one engine order. The player wanders a little like a real
// crank, so gather the energy of a narrow band and not a single line.
function order(a,rpm,k){
  let sum=0
  for(let d=-4;d<=4;d++){
    const w=2*Math.PI*(k*rpm/60+d*1.5)/rate
    let x=0,y=0
    for(let i=0;i<a.length;i++){
      const h=.5-.5*Math.cos(2*Math.PI*i/a.length)
      x+=a[i]*h*Math.cos(w*i);y+=a[i]*h*Math.sin(w*i)
    }
    sum+=(x*x+y*y)/a.length**2
  }
  return Math.sqrt(sum)
}

test('the engine cues describe exactly the audio file that ships with them',()=>{
  const flac=fs.readFileSync(new URL('../public/audio/engines.flac',import.meta.url))
  assert.equal(flac.toString('latin1',0,4),'fLaC')
  const info=flac.readBigUInt64BE(18)
  assert.equal(Number(info>>44n),engineRate)
  assert.equal(Number(info>>41n&7n),0)
  assert.equal(Number(info&0xfffffffffn),total)
  for(const [name,parts] of Object.entries(engines))for(const [length,rpm] of Object.values(parts).flat()){
    assert.ok(rpm.length===1||rpm.length>=Math.floor(length/engineStep),name)
    assert.ok(rpm.every(x=>x>500&&x<12000),name)
  }
})

test('every car has its own exhaust and all the sweeps it asks for',()=>{
  for(const car of cars){
    const spec=specOf(car)
    for(const name of [spec.tail,spec.inlet??'boxed',spec.cabin??'cabin',spec.idle??'puffs','ticks'])
      assert.ok(engines[name]?.pull.length,car.id+' '+name)
    assert.ok(engines[spec.tail].lift.length,car.id)
  }
  // Seven exhausts, one more for each kind of Logan, for each turbo and for the
  // hillclimb car.
  const logans=new Set(cars.map(car=>car.sound.logan).filter(Boolean))
  assert.equal(new Set(cars.map(car=>specOf(car).tail)).size,7+logans.size+cars.filter(car=>car.sound.turbo||car.sound.race).length)
})

test('every engine stays finite and has headroom from idle to the limiter',()=>{
  for(const car of cars){
    const {idle,redline}=car.dynamics
    for(const to of [{rpm:idle,load:.05,throttle:.03},{rpm:redline},{rpm:redline,cut:1},
      {rpm:redline*.8,load:0,throttle:0},{rpm:redline,open:1}]){
      const out=render(specOf(car),to,.4,0)
      for(const name of names){
        const peak=out[name].reduce((p,x)=>Math.max(p,Math.abs(x)),0)
        assert.ok(Number.isFinite(peak)&&peak<4.5,car.id+' '+name+' '+peak)
      }
      assert.ok(rms(out.tail)>1e-4,car.id)
    }
  }
})

test('the note follows the crank at any speed, through every change of recording',()=>{
  for(const car of [cars[0],cars.at(-1)])for(const rpm of [1900,2750,3700,4900]){
    const {tail}=render(specOf(car),{rpm},2.4)
    assert.ok(db(order(tail,rpm,2),order(tail,rpm,2.5))>14,car.id+' '+rpm)
  }
})

test('nothing in an engine follows road speed, so no car can whine like a turbo',()=>{
  assert.deepEqual(names.length,3)
  assert.ok(!/pinion|mesh|gear|turbo/.test(processorSource))
})

test('full throttle is far louder than a closed one at the same speed',()=>{
  for(const car of cars){
    const on=render(specOf(car),{rpm:4300}),off=render(specOf(car),{rpm:4300,load:0,throttle:0})
    assert.ok(db(rms(on.tail),rms(off.tail))>5,car.id+' tail')
    assert.ok(db(rms(on.inlet),rms(off.inlet))>12,car.id+' inlet')
  }
})

test('a lost silencer is much louder without swamping the car',()=>{
  for(const car of cars){
    const whole=render(specOf(car),{rpm:4600}),torn=render(specOf(car),{rpm:4600,open:1})
    const rise=db(rms(torn.tail),rms(whole.tail))
    assert.ok(rise>3&&rise<12,car.id+' '+rise.toFixed(1))
  }
})

test('the limiter chops the exhaust and the engine swells as the revs climb',()=>{
  for(const car of cars){
    const top={rpm:car.dynamics.redline}
    const low=render(specOf(car),{rpm:2000}),high=render(specOf(car),top),cut=render(specOf(car),{...top,cut:1})
    assert.ok(db(rms(high.tail)+rms(high.inlet),rms(low.tail)+rms(low.inlet))>4,car.id)
    assert.ok(db(rms(high.tail),rms(cut.tail))>9,car.id)
  }
})

test('the engine behind the driver still carries to the hood camera',t=>{
  const Node=globalThis.AudioWorkletNode
  t.after(()=>{globalThis.AudioWorkletNode=Node})
  globalThis.AudioWorkletNode=class{
    constructor(){this.parameters={get:name=>({name,value:0})}}
    connect(){}
    disconnect(){}
  }
  const heard=(car,cam)=>{
    const gains=[]
    const sound={renderTime:0,ctx:{currentTime:0,createGain(){const g={gain:{value:0},connect(){}};gains.push(g.gain);return g}},
      filter:()=>({frequency:{value:0},connect:to=>to})}
    const v={spec:car.dynamics,track:{id:'balea'},gas:1,soundSeed:3}
    modelledPowertrain(sound).drive((p,x)=>{p.value=x},v,4000,1,cam,0,{pipe:1,inlet:1,source:1,front:0},car.sound)
    return gains.map(g=>g.value)
  }
  const front=cars[0],rear=cars.find(c=>c.rearEngine)
  // The turbo of the pickup sits under its bonnet, and its pipe ends beside the
  // cab. In the Maxi all of it is right behind the seats.
  const varf=cars.find(c=>c.id==='1304-varf'),maxi=cars.find(c=>c.id==='1410-maxi')
  for(const cam of [1,2])for(const i of [1,2])assert.equal(heard(varf,cam)[i],heard(front,cam)[i],cam+' '+names[i])
  // Its cabin is bare metal, so the bulkhead holds back a little less.
  for(const i of [1,2])assert.ok(heard(varf,0)[i]>1.05*heard(front,0)[i],names[i])
  for(const cam of [0,1])assert.ok(heard(varf,cam)[0]>1.05*heard(front,cam)[0],cam+' tail')
  assert.ok(heard(maxi,0)[1]>heard(varf,0)[1])
  heard(front,1).forEach((x,i)=>assert.ok(Math.abs(heard(rear,1)[i]-2*x)<1e-9,names[i]))
  assert.deepEqual(heard(rear,0),heard(front,0))
  // The trumpets of the hillclimb car stand right behind its bare cabin.
  const climber=cars.find(c=>c.id==='1100-s-coasta')
  assert.ok(heard(climber,0)[1]>1.1*heard(rear,0)[1])
  for(const i of [0,1,2])assert.equal(heard(climber,2)[i],heard(rear,2)[i],names[i])
})

test('slow motion lowers the note with the picture',()=>{
  const {tail}=render(specOf(cars[0]),{rpm:4000,pace:.5},2.4)
  assert.ok(order(tail,2000,2)>3*order(tail,4000,2.25))
})

test('a parked or retired engine is silent and starts again cleanly',()=>{
  const motor=motorReplay(rate,specOf(cars[0]),shelf),out=names.map(()=>new Float32Array(128))
  const play=(run,blocks)=>{for(let i=0;i<blocks;i++)motor.render(out,128,{rpm:3000,load:1,throttle:1,run,pace:1});return rms(out[0])}
  assert.ok(play(1,200)>1e-3)
  play(0,2)
  assert.equal(play(0,1),0)
  assert.ok(play(1,200)>1e-3)
})

test('the audio thread source needs nothing from outside',()=>{
  const types={}
  class AudioWorkletProcessor{constructor(){this.port={}}}
  new Function('registerProcessor','AudioWorkletProcessor','sampleRate',processorSource)((name,type)=>{types[name]=type},AudioWorkletProcessor,44100)
  assert.deepEqual(Object.keys(types),['rally-shelf','rally-motor'])
  assert.equal(new types['rally-shelf']({processorOptions:shelf}).process(),false)
  const motor=new types['rally-motor']({processorOptions:specOf(cars[2])})
  const values=Object.fromEntries(types['rally-motor'].parameterDescriptors.map(p=>[p.name,Float32Array.of(p.defaultValue)]))
  Object.assign(values,{rpm:Float32Array.of(4200),load:Float32Array.of(1),throttle:Float32Array.of(1),run:Float32Array.of(1)})
  const outputs=names.map(()=>[new Float32Array(128)])
  for(let i=0;i<150;i++)assert.equal(motor.process([],outputs,values),true)
  assert.ok(rms(outputs[0][0])>1e-3)
  motor.port.onmessage()
  assert.equal(motor.process([],outputs,values),false)
})

test('landscape echoes decay, differ between ears and suit the place',()=>{
  const ctx={sampleRate:24000,createBuffer(channels,n,rate){
    const data=Array.from({length:channels},()=>new Float32Array(n))
    return {duration:n/rate,getChannelData:i=>data[i]}
  }}
  const shapes={}
  for(const kind of ['forest','gorge','open','gallery','town','street','arch']){
    const buffer=landscapeResponse(ctx,kind),[l,r]=[0,1].map(i=>buffer.getChannelData(i))
    assert.ok([...l,...r].every(Number.isFinite))
    assert.notDeepEqual(l,r)
    const early=rms(l.subarray(0,l.length>>1)),late=rms(l.subarray(l.length>>1))
    assert.ok(early>3*late,kind)
    shapes[kind]={late:rms(l.subarray(Math.round(.5*24000),Math.round(.9*24000))),first:l.findIndex(x=>Math.abs(x)>1e-6)}
  }
  assert.ok(shapes.gorge.late>2*shapes.forest.late)
  assert.ok(shapes.open.first>4*shapes.gorge.first)
  assert.deepEqual(stages.map(t=>typeof landOf(t)),stages.map(()=>'string'))
})

// Vidraru once sounded like one long tunnel: the gorge answered louder and for
// longer than a vault, wherever the car was.
test('rock walls and trees answer far below the car, only a roof rivals it',()=>{
  const ctx={sampleRate:24000,createBuffer:(channels,n)=>{
    const data=Array.from({length:channels},()=>new Float32Array(n))
    return {getChannelData:i=>data[i]}
  }}
  const answer=kind=>{
    const buffer=landscapeResponse(ctx,kind),level=[0,1].map(i=>buffer.getChannelData(i).reduce((s,x)=>s+x*x,0))
    const x=buffer.getChannelData(0),total=level[0]
    let left=total,i=0
    // The time after which a thousandth of the echo is still to come.
    while(left>total/1000)left-=x[i]**2,i++
    return {level:10*Math.log10((level[0]+level[1])/2),length:i/24000}
  }
  const vault=answer('gallery')
  for(const kind of new Set(stages.flatMap(t=>[0,.3,.5,.72,.9].map(p=>landOf(t,p*t.length))))){
    const {level,length}=answer(kind)
    if(['street','town'].includes(kind))continue
    assert.ok(level<-4,`${kind} answers at ${level.toFixed(1)} dB`)
    assert.ok(level<vault.level-12,kind)
    if(kind!=='open')assert.ok(length<.8*vault.length,`${kind} rings for ${length.toFixed(2)} s, a vault for ${vault.length.toFixed(2)}`)
  }
  assert.ok(answer('gorge').level>answer('forest').level+2)
})

test('a roadside object is loudest beside the ear and grows with speed',()=>{
  const post={x:3,z:0,co:1,si:0,a:.1,b:.1,y:0,h:4},rail={...post,b:40}
  assert.ok(Math.abs(nearestFace(post,0,0).d-2.9)<1e-9)
  assert.ok(nearestFace(post,0,-20).d>19)
  // A rail runs alongside, so its nearest point keeps up with the car.
  assert.ok(Math.abs(nearestFace(rail,0,-20).z+20)<1e-9)
  assert.ok(passingLevel(post,1.5,30,1.2)>4*passingLevel(post,6,30,1.2))
  assert.ok(passingLevel(post,1.5,30,1.2)>2*passingLevel(post,1.5,14,1.2))
  assert.equal(passingLevel(post,1.5,3,1.2),0)
  assert.equal(passingLevel({...post,h:.2},1.5,30,1.4),0)
})

test('an impact dips the continuous sound for a moment and always lets it back',()=>{
  const sound=new Sound(),events=[]
  sound.ctx={currentTime:3}
  sound.duck(.5)
  sound.shade={gain:{setTargetAtTime:(...a)=>events.push(a)}}
  sound.duck(.02)
  assert.equal(events.length,0)
  sound.duck(5,.1)
  assert.equal(events.length,2)
  assert.ok(events[0][0]>=.19&&events[0][0]<1&&Math.abs(events[0][1]-3.1)<1e-9)
  assert.equal(events[1][0],1)
  assert.ok(events[1][1]>events[0][1])
})
