import test from 'node:test'
import assert from 'node:assert/strict'
import {Quaternion,Vector3} from 'three'
import {cars} from '../src/cars/index.js'
import {stages} from '../src/stages.js'
import {Vehicle} from '../src/physics.js'
import {immerse} from '../src/immersion.js'
import {carAcoustics} from '../src/acoustics.js'
import {engineCover} from '../src/engineSound.js'
import {detailSound} from '../src/soundscape.js'
import {powerEvents} from '../src/powerSound.js'
import {Tailpipe} from '../src/tailpipe.js'
import {Sound} from '../src/audio.js'
import {parts} from '../src/parts.js'
import {mouths} from '../src/cars/wild/coasta/engine.js'

const by=id=>cars.find(c=>c.id===id)
const maxi=by('1410-maxi'),varf=by('1304-varf'),lup=by('1300-break-lup'),coasta=by('1100-s-coasta')

// Deep water in a patch no wider than a bucket, and a dry bed around it.
function dip(car,[x,z]){
  const v=new Vehicle(stages[0],car.dynamics)
  v.rpm=4000
  v.course={ground:()=>-9,stream:{nearest:(a,b)=>({d:0,radius:9,steep:0,flowX:0,flowZ:0,y:Math.hypot(a-x,b-z)<.12?1.5:-2})}}
  v.excursion={centre:new Vector3(),location:new Vector3(),rotation:new Quaternion(),velocity:new Vector3(),momentum:new Vector3()}
  for(let i=0;i<12;i++)immerse(v,new Vector3(),1/120)
  return v.condition.intakeWater
}
test('a wild car drinks water at the air inlet that is drawn on it',()=>{
  const mean=i=>mouths.reduce((sum,m)=>sum+m[i],0)/mouths.length
  // Filter box behind the left door, cone on the turbo, snorkel by the left lamp, four trumpets.
  const drawn=[[maxi,[-.6,.625]],[varf,[.273,-1.5275]],[lup,[-.38,-1.873]],[coasta,[mean(0),mean(2)]]]
  for(const [car,at] of drawn)assert.ok(dip(car,at)>.1,car.id)
  // Its donor breathes in the nose. With the motor behind the seats, a wet nose does no harm.
  const nose=[.236,-1.6525]
  assert.ok(dip(by('1410-sport'),nose)>.1)
  assert.equal(dip(maxi,nose),0)
})

function bench(gains=[]){
  const param=()=>({value:0,setTargetAtTime(x){this.value=x}})
  const node=()=>({gain:param(),frequency:param(),Q:param(),connect(to){return to}})
  const s={settings:{output:'Headphones Pro'},filter:node,ctx:{createGain(){const n=node();gains.push(n.gain);return n},
    createPanner:()=>({positionX:param(),positionY:param(),positionZ:param(),connect(to){return to}})}}
  for(const bus of ['engineBus','roadBus','weatherBus'])s[bus]=node()
  return carAcoustics(s)
}
test('from the driver’s seat, engine and steam come from the end where they are',()=>{
  const ahead=car=>{
    const space=bench(),v=new Vehicle(stages[0],car.dynamics)
    space.update(v,car.sound,0,null,null,0,(p,x)=>{p.value=x},{})
    return ['inlet','block','vent'].map(name=>space[name].positionZ.value<0)
  }
  assert.deepEqual(ahead(maxi),[false,false,true],'motor behind the seats, radiator in the nose')
  assert.deepEqual(ahead(varf),[true,true,false],'motor in the nose, radiator behind the cab')
  assert.deepEqual(ahead(coasta),[false,false,true],'motor in the tail, radiator in the nose')
  assert.deepEqual(ahead(lup),[true,true,true])
  assert.deepEqual(ahead(by('1410-sport')),[true,true,true])
  assert.deepEqual(ahead(by('1100-s')),[false,false,false])
})

test('losing the clamshell lets the Maxi’s motor out, losing the front lid does not',()=>{
  const heard=(car,missing,cam)=>{
    const field={inlet:1,tone:1,vent:1}
    engineCover({condition:{missing}},car.sound,field,cam)
    return field
  }
  for(const cam of [0,1,2]){
    assert.equal(heard(maxi,parts.bonnet,cam).inlet,1)
    assert.ok(heard(maxi,parts.boot,cam).inlet>1)
  }
  // On the nose, the whole cabin is still in between.
  assert.ok(heard(maxi,parts.boot,1).inlet<heard(maxi,parts.boot,0).inlet)
  assert.ok(heard(varf,parts.bonnet,2).inlet>1&&heard(varf,parts.boot,2).inlet===1)
})

function fieldOf(car,cam,mic=null){
  const s=Object.create(Sound.prototype),v={condition:{trunk:0},spec:car.dynamics}
  let field
  s.ctx={currentTime:0};s.voices={};Object.defineProperty(s,'field',{set:x=>{field=x},get:()=>field})
  try{s.update(v,car.sound,cam,mic)}catch{}
  return field
}
function listen(car,front){
  const field=fieldOf(car,2,{distance:7,radial:0,front,pan:0,x:0,y:1,z:7})
  return field.inlet*(1+.55*field.front)
}
test('a car with its motor behind the seats is louder going away than coming',()=>{
  assert.ok(listen(maxi,-.8)>listen(maxi,.8))
  assert.ok(listen(coasta,-.8)>listen(coasta,.8))
  for(const car of [varf,lup,by('1410-sport')])assert.ok(listen(car,-.8)<listen(car,.8),car.id)
})

test('behind the seats, the Maxi’s motor and whistle stay as loud at both seats as in front of them',()=>{
  const level=(car,cam)=>{
    const gains=[],space=bench(gains)
    space.update(new Vehicle(stages[0],car.dynamics),car.sound,cam,null,null,0,(p,x)=>{p.value=x},{})
    // The inlet is the first place the bench sets up.
    return gains[0].value*fieldOf(car,cam).inlet
  }
  for(const cam of [0,1]){
    const ratio=level(maxi,cam)/level(by('1410-sport'),cam)
    assert.ok(Math.abs(20*Math.log10(ratio))<1,'camera '+cam+': '+(20*Math.log10(ratio)).toFixed(1)+' dB')
  }
})

test('a dead engine ticks as it cools at the end where it sits',()=>{
  const where=car=>{
    const v=new Vehicle(stages[0],car.dynamics),ends=new Set()
    v.condition.failure='Engine overheated';v.condition.failedAt=0
    const s={settings:{},sampler:{pick:name=>name},roadBus:{},weatherBus:{},
      hit(clip,gain,pitch,lag,pan,to,ramp,arch){if(clip==='ticking')ends.add(arch)}}
    const detail=detailSound(s)
    for(let i=0;i<1200;i++){v.wiper.clock+=1/60;v.elapsed+=1/60;detail.update(v,0,null,0,car.sound)}
    return [...ends]
  }
  assert.deepEqual(where(maxi),[1])
  assert.deepEqual(where(coasta),[1])
  assert.deepEqual(where(varf),[0])
})

// The same hard lifts for everybody, and what the open pipe answers.
function lifts(car){
  const v=new Vehicle(stages[2],car.dynamics),names=new Set()
  let energy=0
  const s={level:.7,settings:{},inlet:{},pipe:{},engineBus:{},space:{shift:{},pipe:{}},sampler:{pick:name=>name},
    hit(clip,level,pitch,lag,pan,to){names.add(clip);if(to===s.space.pipe)energy+=level*level}}
  const pedal=powerEvents(s),field={inlet:1,pipe:1,front:0,source:1,across:1,along:0}
  v.gear=3
  for(let i=0;i<60*150;i++){
    const t=i/60%3
    v.gas=t<2.2?1:0
    v.rpm=v.spec.idle+(v.spec.redline-v.spec.idle)*(t<2.2?.45+.2*t:.89-.5*(t-2.2))
    v.wiper.clock+=1/60;v.elapsed+=1/60
    pedal.update(v,car.sound,2,field)
  }
  return {energy,names}
}
test('the exhaust of the Coastă cracks like a rally car’s, and the Lup keeps as quiet as a Break',()=>{
  const works=lifts(by('1300-r100')),family=lifts(by('1300-break'))
  assert.ok(works.energy>4*family.energy)
  const loud=lifts(coasta),quiet=lifts(lup)
  assert.ok(loud.energy>.6*works.energy,loud.energy+' of '+works.energy)
  assert.ok(quiet.energy<1.5*family.energy,quiet.energy+' against '+family.energy)
  // Four trumpets gulp like open carburettors. An air filter only draws.
  assert.ok(loud.names.has('chokes')&&!loud.names.has('draw'))
  assert.ok(quiet.names.has('draw')&&!quiet.names.has('chokes'))
})

test('off the limiter, the Coastă shows a flame and the Lup hardly any',()=>{
  const flash=car=>{
    const v=new Vehicle(stages[2],car.dynamics),pipe=new Tailpipe()
    v.rpm=v.spec.redline
    const step=()=>{v.wiper.clock+=1/60;v.elapsed+=1/60;pipe.step(v,car.sound)}
    step();v.limiting=true;step();step();v.limiting=false;step()
    return pipe.pops.find(p=>p.kind==='cut').power
  }
  assert.equal(flash(coasta),flash(by('1300-r100')))
  assert.equal(flash(lup),flash(by('1300-break')))
  assert.ok(flash(coasta)>1.5*flash(lup))
})
