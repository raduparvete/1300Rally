import test from 'node:test'
import assert from 'node:assert/strict'
import {cars} from '../src/cars/index.js'
import {stages} from '../src/stages.js'
import {Vehicle,neutralInput,stepSize} from '../src/physics.js'
import {driverInput} from '../tools/pilot.js'
import {clamp} from '../src/stages.js'

const maxi=cars.find(c=>c.id==='1410-maxi').dynamics,sport=cars.find(c=>c.id==='1410-sport').dynamics
const flat=(surface,sample=()=>({slope:0,bank:0,curvature:0}))=>({width:4000,length:60_000,surface,splits:[],sample})
const start=(surface,spec=maxi,sample)=>{const v=new Vehicle(flat(surface,sample),spec);v.s=3000;return v}
const drive=(v,input)=>v.advance({...neutralInput(),analog:true,...input})
const slide=v=>Math.abs(Math.atan2(v.v,Math.max(1,v.u)))*180/Math.PI

test('the Maxi reaches 100 km/h in five to six seconds and tops out above 195',()=>{
  const v=start('asphalt'),gears=new Set()
  let hundred
  // As on every stage, the revs are up before the clock starts.
  for(let i=0;i<3/stepSize;i++)v.stage(1,stepSize)
  for(let i=0;i<60/stepSize;i++){
    drive(v,{gas:1})
    if(v.speed>=100)hundred??=v.time
    gears.add(v.gear)
  }
  assert.ok(hundred>5&&hundred<6,`${hundred} s to 100 km/h`)
  assert.ok(v.speed>195&&v.speed<225,`${v.speed} km/h`)
  assert.deepEqual([...gears],[1,2,3,4,5])
  assert.ok(Math.abs(v.offset)<.01)
})

// The hardest cornering, in m/s², that lasts half a second while the lock winds on.
function corner(spec,surface,kmh){
  const v=start(surface,spec),recent=[]
  let best=0
  while(v.speed<kmh)v.advance({...neutralInput(),gas:1})
  for(let i=0;i<8/stepSize;i++){
    drive(v,{gas:clamp(.35+(kmh-v.speed)*.25,0,1),turn:Math.min(1,i*stepSize/8)})
    recent.push(Math.abs(v.rate*v.u))
    if(recent.length>.5/stepSize){best=Math.max(best,recent.reduce((s,a)=>s+a)/recent.length);recent.shift()}
  }
  return best
}
test('it corners harder than the Sport, and harder still once the wings work',()=>{
  for(const [surface,kmh] of [['asphalt',80],['gravel',60]]){
    const a=corner(sport,surface,kmh),b=corner(maxi,surface,kmh)
    assert.ok(b>a*1.06,`${surface}: ${a} and ${b} m/s²`)
  }
  assert.ok(corner(maxi,'asphalt',130)>corner(maxi,'asphalt',70)*1.06)
})

// Settle into a bend for two seconds, then do something rash.
function upset(surface,kmh,then,spec=maxi,turn=.6){
  const v=start(surface,spec)
  while(v.speed<kmh)v.advance({...neutralInput(),gas:1})
  let most=0
  for(let i=0;i<5/stepSize;i++){
    const t=i*stepSize
    drive(v,{turn:turn*Math.min(1,t),...(t<2?{gas:clamp(.35+(kmh-v.speed)*.2,0,1)}:then)})
    if(t>2)most=Math.max(most,slide(v))
  }
  return most
}
test('power and handbrake bring the tail out on gravel, lifting or braking in a bend does not',()=>{
  const power=upset('gravel',50,{gas:1}),tame=upset('gravel',50,{gas:1},sport)
  assert.ok(power>tame*3&&power>5&&power<32,`${power}° under full power, ${tame}° in the Sport`)
  const lever=upset('gravel',50,{hand:true})
  assert.ok(lever>20,`${lever}° on the handbrake`)
  for(const [surface,kmh] of [['asphalt',60],['asphalt',110],['gravel',50],['gravel',90]])
    for(const [what,then] of [['lifting',{gas:0}],['braking',{brake:.6}]]){
      const angle=upset(surface,kmh,then)
      assert.ok(angle<14,`${angle}° after ${what} at ${kmh} km/h on ${surface}`)
    }
})

test('the wings do not press the car onto its bump stops over a crest and a dip at top speed',()=>{
  // Half a metre up and down again within eighty metres.
  const wave=s=>({slope:s>3400&&s<4040?.5*Math.PI/80*Math.sin((s-3400)*Math.PI/40):0,bank:0,curvature:0})
  const v=start('asphalt',maxi,wave)
  v.s=3000;v.u=54;v.gear=5
  let stops=0,flying=0,n=0
  while(v.s<4100){
    drive(v,{gas:.8})
    n++
    if(v.tyres.some(t=>t.compression>maxi.suspension.jounce))stops++
    if(v.tyres.every(t=>t.normal<.02))flying++
  }
  assert.ok(v.u>45&&Math.abs(v.offset)<.05)
  assert.ok(stops/n<.2,`on the stops for ${(100*stops/n).toFixed(0)} % of the way`)
  assert.ok(flying/n<.25,`in the air for ${(100*flying/n).toFixed(0)} %`)
  // On a level road it never sits on them.
  const w=start('asphalt')
  w.u=54;w.gear=5
  for(let i=0;i<3/stepSize;i++)drive(w,{gas:.8})
  assert.ok(w.tyres.every(t=>t.compression<maxi.suspension.jounce*.7),w.tyres.map(t=>t.compression).join())
})

test('a key presses the pedal down gently in the Maxi alone, and lets go at once',()=>{
  const pedal=(spec,analog)=>{
    const v=start('asphalt',spec),t=[]
    for(let i=0;i<30;i++)v.advance({...neutralInput(),analog,gas:1})
    t.push(v.gas)
    for(let i=0;i<240;i++)v.advance({...neutralInput(),analog,gas:1})
    for(let i=0;i<30;i++)v.advance({...neutralInput(),analog})
    return [...t,v.gas]
  }
  const key=pedal(maxi,false),trigger=pedal(maxi,true)
  assert.ok(key[0]>.45&&key[0]<.6&&trigger[0]>.95,`${key} and ${trigger}`)
  assert.ok(key[1]<.05&&trigger[1]<.05)
  assert.deepEqual(pedal(sport,false),pedal(sport,true))
  for(const {id,dynamics:d} of cars.slice(0,10))
    assert.deepEqual([d.pedal,d.rearGrip,d.clutchSlip],[undefined,undefined,undefined],id)
})

// Someone at the keyboard: everything fully on or off, seen an eighth of a second late.
function onKeys(track){
  const v=new Vehicle(track,maxi),queue=[]
  let last={...neutralInput(),gas:1},beat=0,spins=0,spun=false,stuck=0
  while(!v.finished&&!v.retired&&v.elapsed<(track.hillclimb?620:360)){
    const want=driverInput(v,19),angle=Math.atan2(v.v,Math.max(3,Math.abs(v.u)))
    beat=(beat+1)%14
    const need=clamp(want.turn+1.6*angle,-1,1)
    // The pilot's own care with the throttle does not count here.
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
  test(`the test driver brings the Maxi over ${track.id} without retiring`,()=>{
    const v=new Vehicle(track,maxi)
    while(!v.finished&&!v.retired&&v.elapsed<(track.winter||track.hillclimb?560:300))v.advance(driverInput(v,19))
    assert.ok(v.finished,`${v.condition.failure||'out of time'} at ${v.s} m`)
  })
  if(!track.winter)test(`with a keyboard ${track.id} can be driven without spinning at every bend`,()=>{
    const {v,spins}=onKeys(track)
    assert.ok(v.finished,`${v.condition.failure||'out of time'} at ${v.s} m`)
    assert.ok(spins<=4,`${spins} spins`)
  })
}
