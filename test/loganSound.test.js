import test from 'node:test'
import assert from 'node:assert/strict'
import {motorReplay} from '../src/motorReplay.js'
import {buildShelf} from '../src/engineShelf.js'
import {engines,engineRate,engineStep} from '../src/engineCues.js'
import {motorSpec,modelledPowertrain} from '../src/motorSound.js'
import {cars} from '../src/cars/index.js'

const rate=48000,names=['tail','inlet','block']
const five={idle:780,redline:6000,ratios:[1,1,1,1,1]}
const logans=['road','cupa'].map(logan=>({id:logan,sound:{cylinders:4,logan},dynamics:five}))
const sport=cars.find(car=>car.dynamics.ratios.length>4&&!car.sound.twinCarbs&&!car.rearEngine&&!car.pickup)
const specOf=car=>motorSpec(car.sound,car.dynamics,41)
const cuts=Object.values(engines).flatMap(parts=>Object.values(parts).flat())

// Stand-in sweeps with the real lengths and crank speeds: every firing order
// is an exact multiple of the crank, so any slip in the player shows up.
const shelf=buildShelf((()=>{
  const samples=new Float32Array(cuts.reduce((n,[length])=>n+length,0))
  let at=0
  for(const [length,rpm] of cuts){
    let phase=0
    for(let i=0;i<length;i++){
      const x=i/engineStep,k=Math.min(rpm.length-1,x|0),next=rpm[Math.min(rpm.length-1,k+1)]
      phase+=(rpm[k]+(next-rpm[k])*(x-k))/60/engineRate
      samples[at++]=.09*Math.sin(4*Math.PI*phase)+.05*Math.sin(8*Math.PI*phase)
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

// The low-pass and level the game sets on each path of a car.
function heard(car,cam,condition={},opening=0){
  const paths=[],Node=globalThis.AudioWorkletNode
  globalThis.AudioWorkletNode=class{
    constructor(){this.parameters={get:()=>({value:0})}}
    connect(){}
    disconnect(){}
  }
  const sound={renderTime:0,ctx:{currentTime:0,createGain(){
    const gain={value:0}
    paths.at(-1).gain=gain
    return {gain,connect(){}}
  }},filter(){
    const frequency={value:0}
    paths.push({frequency})
    return {frequency,connect:to=>to}
  }}
  const v={spec:car.dynamics,track:{id:'balea'},gas:1,soundSeed:3,condition}
  const field={pipe:1,inlet:1,source:1,front:0,opening}
  try{modelledPowertrain(sound).drive((p,x)=>{p.value=x},v,4000,1,cam,0,field,car.sound)}
  finally{globalThis.AudioWorkletNode=Node}
  return Object.fromEntries(paths.map((p,i)=>[names[i],{hz:p.frequency.value,level:p.gain.value}]))
}

test('each Logan has an exhaust of its own that no other Dacia borrows',()=>{
  assert.deepEqual(logans.map(car=>specOf(car).tail),['logan','cupa'])
  for(const car of cars)if(!car.sound.logan)assert.ok(!['logan','cupa'].includes(specOf(car).tail),car.id)
})

test('the Logan sweeps cover the revs and always leave a second take to change to',()=>{
  for(const car of logans)for(const [part,from] of [['pull',1500],['lift',1600]]){
    const reach=engines[specOf(car).tail][part].map(([,rpm])=>[Math.min(...rpm),Math.max(...rpm)])
    for(let rpm=from;rpm<=five.redline;rpm+=100){
      const takes=reach.filter(([low,high])=>low<=rpm&&high>=rpm).length
      assert.ok(takes>=(rpm<2000?1:2),`${car.id} ${part} ${rpm}: ${takes}`)
    }
  }
})

test('both Logans follow the crank, keep their headroom and answer the pedal',()=>{
  for(const car of logans){
    const spec=specOf(car),full=render(spec,{rpm:4300}),shut=render(spec,{rpm:4300,load:0,throttle:0})
    for(const rpm of [1900,2750,3700,4900,5800]){
      const {tail}=render(spec,{rpm},2.4)
      assert.ok(db(order(tail,rpm,2),order(tail,rpm,2.5))>14,car.id+' '+rpm)
    }
    for(const to of [{rpm:five.idle,load:.05,throttle:.03},{rpm:five.redline},{rpm:five.redline,cut:1},{rpm:five.redline,open:1}]){
      const out=render(spec,to,.4,0)
      for(const name of names)assert.ok(out[name].every(x=>Math.abs(x)<4.5),car.id+' '+name)
    }
    assert.ok(db(rms(full.tail),rms(shut.tail))>5,car.id)
    const torn=db(rms(render(spec,{rpm:4600,open:1}).tail),rms(render(spec,{rpm:4600}).tail))
    assert.ok(torn>3&&torn<12,car.id+' '+torn.toFixed(1))
  }
})

test('the road Logan is muffled from every view until its exhaust tears',()=>{
  const [road,cupa]=logans
  for(const cam of [0,1,2]){
    const [mine,rally,older]=[road,cupa,sport].map(car=>heard(car,cam))
    for(const name of names){
      assert.ok(mine[name].hz<=older[name].hz,cam+' '+name)
      assert.ok(mine[name].hz<=rally[name].hz,cam+' '+name)
    }
  }
  const whole=heard(road,2).tail.hz
  assert.ok(whole<3000&&heard(sport,2).tail.hz>12000)
  assert.ok(heard(road,2,{exhaust:1}).tail.hz>5*whole)
  assert.equal(heard(road,2,{},1).tail.hz,whole,'a smashed window leaves the silencer alone')
})

test('a quieter tickover and a softer rival leave the driven engine as it was',()=>{
  const spec=specOf(logans[0]),plain={...spec,tickover:1,carry:1}
  const idle=k=>rms(render(k,{rpm:five.idle,load:.05,throttle:.03}).tail)
  assert.ok(db(idle(plain),idle(spec))>4)
  assert.deepEqual(render(spec,{rpm:3600}),render(plain,{rpm:3600}))
  const away=k=>rms(render({...k,far:1},{rpm:3600}).tail)
  assert.ok(Math.abs(away(spec)/away(plain)-spec.carry)<1e-4)
})
