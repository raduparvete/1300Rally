import test from 'node:test'
import assert from 'node:assert/strict'
import {cars} from '../src/cars/index.js'
import {stages} from '../src/stages.js'
import {Vehicle,neutralInput,stepSize} from '../src/physics.js'
import {strike} from '../src/damage.js'
import {arcade,fitArcade} from '../src/arcade.js'

const settings={transmission:'automatic',sensitivity:1}
const flat=surface=>({width:4000,length:60_000,surface,splits:[],sample:()=>({slope:0,bank:0,curvature:0})})
const start=(spec,surface='asphalt')=>{const v=new Vehicle(flat(surface),spec);v.s=3000;return v}
const spec=id=>cars.find(c=>c.id===id).dynamics
const press=(v,keys)=>v.advance({...neutralInput(),...keys},settings)
const upTo=(v,kmh)=>{for(let i=0;v.speed<kmh&&i<120*60;i++)press(v,{gas:1});assert.ok(v.speed>=kmh);return v}
const angle=v=>Math.abs(Math.atan2(v.v,Math.max(1,v.u)))*180/Math.PI
const pair=c=>[c.dynamics,fitArcade(c.dynamics)]

test('Arcade is a copy with more grip, and leaves power, gears and the registry alone',()=>{
  for(const car of cars){
    const before=JSON.stringify(car.dynamics),fitted=fitArcade(car.dynamics)
    assert.equal(JSON.stringify(car.dynamics),before)
    assert.equal(car.dynamics.arcade,undefined)
    assert.ok(Math.abs(fitted.asphalt/car.dynamics.asphalt-arcade.grip)<1e-9)
    assert.ok(Math.abs(fitted.gravel/car.dynamics.gravel-arcade.grip)<1e-9)
    for(const k of ['torque','ratios','finalDrive','mass','drag','redline','brake'])assert.deepEqual(fitted[k],car.dynamics[k],car.id+' '+k)
  }
})

test('the extra grip is there on every road, on the verge and on snow',()=>{
  const grip=(track,spec,offset)=>{
    const v=new Vehicle(track,spec)
    let sum=0
    for(let k=0;k<12;k++){
      v.recover(300+k*150,offset);v.u=8
      for(let i=0;i<12;i++)press(v,{})
      sum+=v.tyres.reduce((n,t)=>n+t.grip,0)
    }
    return sum
  }
  for(const track of stages)for(const offset of [0,track.width*.5+1.3]){
    const [plain,helped]=pair(cars[0]).map(s=>grip(track,s,offset))
    assert.ok(helped>plain*(arcade.grip-.06),`${track.id} ${offset?'verge':'road'}: ${(helped/plain).toFixed(2)} times the grip`)
  }
})

// Slowest wheel against the road while the brake key is held.
function brakeHard(spec,surface){
  const v=upTo(start(spec,surface),75)
  let least=1,metres=v.s
  for(let i=0;i<120*12&&v.u>5;i++){
    press(v,{brake:1})
    for(const t of v.tyres)least=Math.min(least,t.speed/Math.max(1,t.vx))
  }
  return {least,metres:v.s-metres}
}
test('ABS: a held brake key keeps every wheel turning in Arcade, and locks one in Simulation',()=>{
  for(const id of ['1300-17','1100-s','1304-r','1300-break'])for(const surface of ['asphalt','gravel']){
    const [plain,helped]=[spec(id),fitArcade(spec(id))].map(s=>brakeHard(s,surface))
    assert.ok(helped.least>.5,`${id} on ${surface}: a wheel fell to ${helped.least.toFixed(2)} of road speed`)
    assert.ok(helped.metres<plain.metres,`${id} on ${surface}: ${plain.metres.toFixed(0)} m, now ${helped.metres.toFixed(0)} m`)
    if(surface==='gravel')assert.ok(plain.least<.4,`${id} should lock without ABS: ${plain.least.toFixed(2)}`)
  }
})

// Seconds that a driven wheel turns more than a third faster than the road.
function spinning(spec,surface){
  const v=start(spec,surface)
  let time=0
  for(let i=0;i<120*8;i++){
    press(v,{gas:1})
    if(v.u>3&&Math.max(...v.tyres.map(t=>t.speed-t.vx))>.33*v.u)time+=stepSize
  }
  return time
}
test('traction control: full throttle soon grips in Arcade, and spins the wheels of a strong car in Simulation',()=>{
  for(const car of cars){
    const [,helped]=pair(car)
    assert.ok(spinning(helped,'gravel')<.6,`${car.id} spins for ${spinning(helped,'gravel').toFixed(1)} s`)
  }
  assert.ok(spinning(spec('1300-807'),'gravel')>1)
})

// Throw the steering key from one side to the other at speed.
function swerve(spec,surface,kmh){
  const v=upTo(start(spec,surface),kmh)
  let most=0
  for(let i=0;i<120*5;i++){
    const t=i*stepSize
    press(v,{gas:t<1.5?1:0,turn:t<.7?1:t<1.4?-1:t<2.1?1:0})
    most=Math.max(most,angle(v))
  }
  return {most,left:angle(v),rate:Math.abs(v.rate)}
}
test('stability control: no car spins when the steering key is thrown from side to side',()=>{
  for(const car of cars)for(const [surface,kmh] of [['asphalt',95],['gravel',75]]){
    const {most,left,rate}=swerve(fitArcade(car.dynamics),surface,kmh)
    assert.ok(most<32&&left<3&&rate<.1,`${car.id} on ${surface}: ${most.toFixed(0)}°, then ${left.toFixed(1)}° turning ${rate.toFixed(2)}`)
  }
})

test('the handbrake still throws the tail out, and the car comes back when it is let go',()=>{
  for(const car of cars){
    const v=upTo(start(fitArcade(car.dynamics),'gravel'),55)
    let most=0
    for(let i=0;i<120*4;i++){
      const t=i*stepSize
      press(v,{hand:t<.8,turn:t<.9?1:0,gas:t<.8?0:1})
      most=Math.max(most,angle(v))
    }
    assert.ok(most>30&&most<60,`${car.id} slides to ${most.toFixed(0)}°`)
    assert.ok(angle(v)<4&&v.u>5,`${car.id} ends at ${angle(v).toFixed(0)}° and ${v.u.toFixed(0)} m/s`)
  }
})

// Hold the key and see how tight the car turns at a steady speed.
function held(spec,surface,kmh){
  const v=upTo(start(spec,surface),kmh)
  let turned=0
  for(let i=0;i<120*4;i++){
    press(v,{turn:1,gas:v.speed<kmh?1:0})
    if(i>=240)turned+=v.rate*stepSize
  }
  return v.u/(turned/2)
}
test('steering help: a held key turns much tighter in Arcade',()=>{
  for(const id of ['1300-17','1100-s','1304-r','logan'])for(const surface of ['asphalt','gravel']){
    const [plain,helped]=[spec(id),fitArcade(spec(id))].map(s=>held(s,surface,60))
    assert.ok(helped<plain*.85,`${id} on ${surface}: ${plain.toFixed(0)} m, now ${helped.toFixed(0)} m`)
  }
})

// On snow full lock only scrubs the front tyres. Drive onto the longest
// straight of the winter stage and hold the key for a second.
function scrubbing(spec){
  const track=stages.find(t=>t.winter),v=new Vehicle(track,spec)
  let at=0,best=0
  for(let s=100;s<track.length-200;s+=10){
    let bend=0
    for(let d=0;d<90;d+=5)bend=Math.max(bend,Math.abs(track.sample(s+d).curvature))
    if(!best||bend<best){best=bend;at=s}
  }
  v.recover(at)
  v.u=13
  let sum=0,n=0
  for(let i=0;i<130;i++){
    press(v,{turn:1,gas:.3})
    if(i>=65&&!v.excursion){sum+=Math.abs(v.tyres[0].lateral)+Math.abs(v.tyres[2].lateral);n+=2}
  }
  return sum/n
}
test('steering help: on snow a held key stops short of the lock that only scrubs the front tyres',()=>{
  for(const id of ['1300-17','1100-s','1304-r','logan']){
    const [plain,helped]=[spec(id),fitArcade(spec(id))].map(scrubbing)
    assert.ok(helped<2.15&&helped<plain*.88,`${id}: ${plain.toFixed(2)} in Simulation, ${helped.toFixed(2)} in Arcade`)
  }
})

test('the top speed stays that of the car',()=>{
  for(const car of cars){
    const [plain,helped]=pair(car).map(s=>{const v=start(s);for(let i=0;i<120*75;i++)press(v,{gas:1});return v.speed})
    assert.ok(Math.abs(helped-plain)<1.5,`${car.id}: ${plain.toFixed(1)} and ${helped.toFixed(1)} km/h`)
  }
})

test('blows that end a run in Simulation leave dents and a car that drives on in Arcade',()=>{
  const hit=v=>{for(let k=0;k<14;k++){
    v.elapsed+=1
    strike(v,{x:k%2?.6:-.6,y:.4,z:k%4<2?-1.8:1.6,nx:k%2?-1:1,nz:k%4<2?.6:-.6,closing:17,delta:14,material:'rock'})
  }}
  for(const car of cars){
    const [plain,helped]=pair(car).map(s=>upTo(start(s),40))
    hit(plain);hit(helped)
    for(let i=0;i<120*30;i++)press(helped,{gas:1})
    assert.ok(plain.condition.failure,car.id+' should stop in Simulation')
    assert.equal(helped.condition.failure,'',car.id)
    assert.equal(helped.retired,false)
    assert.ok(helped.condition.strikes.length>3&&helped.condition.strikes.some(s=>s.depth>.1),car.id+' keeps its dents')
    assert.ok(helped.speed>60,`${car.id} reaches ${helped.speed.toFixed(0)} km/h after the blows`)
    assert.ok(helped.tyres.every(t=>!t.bare&&!(t.flat>.05)),car.id+' keeps its wheels')
  }
})

test('water in the engine does not end a run in Arcade',async()=>{
  const {aspirate}=await import('../src/failures.js')
  for(const [s,ends] of [[spec('1300-17'),true],[fitArcade(spec('1300-17')),false]]){
    const v=start(s)
    v.rpm=3000
    for(let i=0;i<120*6;i++)aspirate(v,.2,stepSize)
    assert.equal(!!v.condition.failure,ends)
  }
})

test('Simulation has no trace of the aids',()=>{
  const v=new Vehicle(stages[0],spec('1300-17'))
  assert.equal(v.spec.arcade,undefined)
})
