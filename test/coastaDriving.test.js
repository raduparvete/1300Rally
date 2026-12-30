import test from 'node:test'
import assert from 'node:assert/strict'
import {cars} from '../src/cars/index.js'
import {stages,clamp} from '../src/stages.js'
import {Vehicle,neutralInput,stepSize} from '../src/physics.js'
import {driverInput} from '../tools/pilot.js'

const coasta=cars.find(c=>c.id==='1100-s-coasta').dynamics,stock=cars.find(c=>c.id==='1100-s').dynamics
const flat=surface=>({width:4000,length:60_000,surface,splits:[],sample:()=>({slope:0,bank:0,curvature:0})})
const start=(surface,spec=coasta)=>{const v=new Vehicle(flat(surface),spec);v.s=3000;return v}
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

test('the Coastă reaches 100 km/h in about six seconds and runs out of breath near 200',()=>{
  const {v,hundred,gears}=launch('asphalt')
  assert.ok(hundred>5.4&&hundred<6.4,`${hundred} s to 100 km/h`)
  assert.ok(v.speed>180&&v.speed<210,`${v.speed} km/h`)
  assert.deepEqual([...gears],[1,2,3,4,5])
  assert.ok(Math.abs(v.offset)<.01)
})

test('its engine wants revs: there is little below 3,500 and the power sits above 6,500 rpm',()=>{
  const watts=rpm=>{
    const t=coasta.torque;let i=1;while(i<t.length-1&&t[i][0]<rpm)i++
    const [[a,p],[b,q]]=[t[i-1],t[i]];return (p+(q-p)*(rpm-a)/(b-a))*rpm*Math.PI/30
  }
  assert.ok(watts(7200)>176*735.5&&watts(7200)<184*735.5,`${watts(7200)/735.5} PS`)
  assert.ok(watts(3500)<.42*watts(7200))
  assert.ok(!coasta.turbo)
})

test('with the engine over the driven wheels it loses little on gravel',()=>{
  const dry=launch('asphalt',15).hundred,loose=launch('gravel',20).hundred
  assert.ok(loose-dry<2.6,`${dry} s on asphalt, ${loose} s on gravel`)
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
test('it corners much harder than the 1100 S it was',()=>{
  for(const [surface,kmh] of [['asphalt',80],['gravel',60]]){
    const a=corner(stock,surface,kmh),b=corner(coasta,surface,kmh)
    assert.ok(b>a*1.12,`${surface}: ${a} and ${b} m/s²`)
  }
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
test('the handbrake brings the tail round, lifting off moves it a little and does not spin the car',()=>{
  const lever=upset('gravel',50,{hand:true})
  assert.ok(lever>20,`${lever}° on the handbrake`)
  for(const [surface,kmh] of [['asphalt',60],['asphalt',110],['gravel',50],['gravel',90]])
    for(const [what,then,limit] of [['lifting',{gas:0},22],['braking',{brake:.6},22],['full power',{gas:1},32]]){
      const angle=upset(surface,kmh,then)
      assert.ok(angle<limit,`${angle}° after ${what} at ${kmh} km/h on ${surface}`)
    }
})

// Someone at the keyboard: everything fully on or off, seen an eighth of a second late.
function onKeys(track){
  const v=new Vehicle(track,coasta),queue=[]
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
  test(`the test driver brings the Coastă over ${track.id} without retiring`,()=>{
    const v=new Vehicle(track,coasta)
    while(!v.finished&&!v.retired&&v.elapsed<(track.winter||track.hillclimb?560:300))v.advance(driverInput(v,19))
    assert.ok(v.finished,`${v.condition.failure||'out of time'} at ${v.s} m`)
  })
  if(!track.winter)test(`with a keyboard the Coastă can be driven over ${track.id} without spinning at every bend`,()=>{
    const {v,spins}=onKeys(track)
    assert.ok(v.finished,`${v.condition.failure||'out of time'} at ${v.s} m`)
    assert.ok(spins<=4,`${spins} spins`)
  })
}
