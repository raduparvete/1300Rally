import test from 'node:test'
import assert from 'node:assert/strict'
import {cars} from '../src/cars/index.js'
import {stages,clamp} from '../src/stages.js'
import {Vehicle,neutralInput,stepSize} from '../src/physics.js'
import {driverInput} from '../tools/pilot.js'

const varf=cars.find(c=>c.id==='1304-varf').dynamics,stock=cars.find(c=>c.id==='1304-4x4').dynamics
const flat=surface=>({width:4000,length:60_000,surface,splits:[],sample:()=>({slope:0,bank:0,curvature:0})})
const start=(surface,spec=varf)=>{const v=new Vehicle(flat(surface),spec);v.s=3000;return v}
const drive=(v,input)=>v.advance({...neutralInput(),analog:true,...input})
const slide=v=>Math.abs(Math.atan2(v.v,Math.max(1,v.u)))*180/Math.PI
function launch(surface,seconds=60){
  const v=start(surface),gears=new Set()
  let hundred
  for(let i=0;i<3/stepSize;i++)v.stage(1,stepSize)
  for(let i=0;i<seconds/stepSize;i++){
    drive(v,{gas:1})
    if(v.speed>=100)hundred??=v.time
    gears.add(v.gear)
  }
  return {v,hundred,gears}
}

test('the Vârf reaches 100 km/h in about five seconds and tops out above 200',()=>{
  const {v,hundred,gears}=launch('asphalt')
  assert.ok(hundred>4.6&&hundred<5.4,`${hundred} s to 100 km/h`)
  assert.ok(v.speed>195&&v.speed<225,`${v.speed} km/h`)
  assert.deepEqual([...gears],[1,2,3,4,5])
  assert.ok(Math.abs(v.offset)<.01)
})

test('all four wheels pull all the time, so gravel costs it less than a second',()=>{
  const dry=launch('asphalt',15).hundred,loose=launch('gravel',15).hundred
  assert.ok(loose-dry<1,`${dry} s on asphalt, ${loose} s on gravel`)
  const v=start('asphalt')
  for(let i=0;i<4/stepSize;i++)drive(v,{gas:1})
  assert.ok(v.drive.coupled)
  drive(v,{gas:1,hand:true})
  assert.ok(!v.drive.coupled,'the handbrake frees the rear axle')
})

// How hard the path itself bends at full lock. A tail that slides out turns the
// car faster than the road it follows, which must not count.
function corner(spec,surface,kmh){
  const v=start(surface,spec)
  while(v.speed<kmh)v.advance({...neutralInput(),gas:1})
  let turned=0,first
  for(let i=0;i<8/stepSize;i++){
    drive(v,{gas:clamp(.35+(kmh-v.speed)*.25,0,1),turn:Math.min(1,i*stepSize/5)})
    if(i*stepSize<6)continue
    first??=Math.atan2(v.v,v.u)
    turned+=v.rate*stepSize
  }
  return Math.abs(turned+Math.atan2(v.v,v.u)-first)/2*Math.hypot(v.u,v.v)
}
test('it corners much harder than the pickup it was, and the wing adds more the faster it goes',()=>{
  for(const [surface,kmh] of [['asphalt',80],['gravel',60]]){
    const a=corner(stock,surface,kmh),b=corner(varf,surface,kmh)
    assert.ok(b>a*1.15,`${surface}: ${a} and ${b} m/s²`)
  }
  const bare={...varf,downforce:undefined},gain=kmh=>corner(varf,'asphalt',kmh)/corner(bare,'asphalt',kmh)
  const slow=gain(60),fast=gain(140)
  assert.ok(fast>1.02&&fast>slow+.01,`${slow} at 60 km/h, ${fast} at 140 km/h`)
})

test('a quicker steering rack lets it use the grip of its tyres, for the Vârf alone',()=>{
  const locked=(spec,kmh)=>{const v=start('asphalt',spec);while(v.speed<kmh)v.advance({...neutralInput(),gas:1});for(let i=0;i<120;i++)drive(v,{gas:.4,turn:1});return Math.abs(v.aim)}
  assert.ok(locked(varf,100)>1.1*locked({...varf,steerReach:undefined},100))
  assert.ok(cars.every(c=>c.dynamics===varf||c.dynamics.steerReach===undefined))
})

function upset(surface,kmh,then,turn=.6){
  const v=start(surface)
  while(v.speed<kmh)v.advance({...neutralInput(),gas:1})
  let most=0
  for(let i=0;i<5/stepSize;i++){
    const t=i*stepSize
    drive(v,{turn:turn*Math.min(1,t),...(t<2?{gas:clamp(.35+(kmh-v.speed)*.2,0,1)}:then)})
    if(t>2)most=Math.max(most,slide(v))
  }
  return most
}
test('the handbrake brings the tail round on gravel, lifting or braking in a bend does not',()=>{
  const lever=upset('gravel',50,{hand:true})
  assert.ok(lever>20,`${lever}° on the handbrake`)
  for(const [surface,kmh] of [['asphalt',60],['asphalt',110],['gravel',50],['gravel',90]])
    for(const [what,then] of [['lifting',{gas:0}],['braking',{brake:.6}],['full power',{gas:1}]]){
      const angle=upset(surface,kmh,then)
      assert.ok(angle<16,`${angle}° after ${what} at ${kmh} km/h on ${surface}`)
    }
})

// Someone at the keyboard: everything fully on or off, seen an eighth of a second late.
function onKeys(track){
  const v=new Vehicle(track,varf),queue=[]
  let last={...neutralInput(),gas:1},beat=0,spins=0,spun=false,stuck=0
  while(!v.finished&&!v.retired&&v.elapsed<(track.hillclimb?620:360)){
    const want=driverInput(v,19),angle=Math.atan2(v.v,Math.max(3,Math.abs(v.u)))
    beat=(beat+1)%14
    const need=clamp(want.turn+1.6*angle,-1,1)
    const care=clamp(1-1.5*v.wheelSlip,.12,1)*clamp(1.15-2.2*Math.abs(v.yaw),.1,1)
    queue.push({...neutralInput(),turn:Math.abs(need)>(beat+.5)/14?Math.sign(need):0,
      gas:Math.abs(angle)<.16&&want.gas/care>.5?1:0,brake:want.brake>.35?1:0})
    if(queue.length>15)last=queue.shift()
    v.advance(last)
    if(Math.abs(angle)>1&&v.u>3||Math.abs(v.yaw)>1.7){if(!spun)spins++;spun=true}else if(Math.abs(angle)<.2)spun=false
    if(Math.abs(v.yaw)>1.7||v.u<.5&&v.elapsed>5){if(++stuck>360){v.recover(v.s);stuck=0}}else stuck=0
  }
  return {v,spins}
}
for(const track of stages){
  test(`the test driver brings the Vârf over ${track.id} without retiring`,()=>{
    const v=new Vehicle(track,varf)
    while(!v.finished&&!v.retired&&v.elapsed<(track.winter||track.hillclimb?560:300))v.advance(driverInput(v,19))
    assert.ok(v.finished,`${v.condition.failure||'out of time'} at ${v.s} m`)
  })
  if(!track.winter)test(`with a keyboard the Vârf can be driven over ${track.id} without spinning at every bend`,()=>{
    const {v,spins}=onKeys(track)
    assert.ok(v.finished,`${v.condition.failure||'out of time'} at ${v.s} m`)
    assert.ok(spins<=4,`${spins} spins`)
  })
}
