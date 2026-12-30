import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera} from 'three'
import {landscape,landscapes,thunderSound} from '../src/soundscape.js'
import {CrowdSound} from '../src/crowdSound.js'
import {cabinAir} from '../src/cabinSound.js'
import {contactSounds} from '../src/impactSound.js'
import {roadSounds} from '../src/contactSound.js'
import {powertrain} from '../src/engineSound.js'
import {sampler} from '../src/takes.js'
import {motors,stage,firings} from '../src/rallyCues.js'
import {power,pulses} from '../src/powerCues.js'
import {traction} from '../src/tractionCues.js'
import {events} from '../src/eventCues.js'
import {impacts} from '../src/impactsCues.js'
import {places} from '../src/placeCues.js'
import {winterPlaces} from '../src/winterCues.js'
import {lakePlaces} from '../src/lakeCues.js'
import {climbPlaces} from '../src/climbCues.js'
import {strike} from '../src/damage.js'
import {Vehicle} from '../src/physics.js'
import {cars} from '../src/cars/index.js'
import {stages} from '../src/stages.js'

const pairs=Object.fromEntries(Object.entries({...places,...winterPlaces,...lakePlaces,...climbPlaces}).map(([name,list])=>
  [name,list.map((n,i)=>['L','R'].map(ear=>({name,ear,i,duration:n/32000})))]))

test('each stage plays its own stereo landscape, one recording side in each ear',()=>{
  const used=new Set()
  for(const track of stages){
    const voices=[]
    const s={takes:{places:pairs},renderTime:3,
      loop(buffer,pan,start,offset=0){const v={buffer,pan,start,offset,gain:{},rate:{}};voices.push(v);return v}}
    const play=landscape(s,pan=>pan)
    const set=(p,x)=>{assert.ok(Number.isFinite(x));p.value=x}
    for(let t=0;t<9;t+=.5)play(set,{track,s:t*20,soundSeed:4},false,t,0,.2)
    assert.equal(voices.length,2,track.id)
    const [l,r]=voices
    assert.equal(l.buffer.name,landscapes[track.id])
    assert.deepEqual([l.buffer.ear,r.buffer.ear],['L','R'])
    assert.ok(l.pan<-.8&&r.pan>.8)
    // Same start and same rate, or the stereo image falls apart.
    assert.equal(l.start,r.start);assert.equal(l.offset,r.offset);assert.equal(l.rate.value,r.rate.value)
    assert.ok(l.gain.value>0&&r.gain.value>0)
    const open=l.gain.value
    play(set,{track,s:180,soundSeed:4},true,9,0,.2)
    assert.ok(l.gain.value<open)
    used.add(l.buffer.name)
  }
  assert.equal(used.size,stages.length)
})

test('thunder needs heavy rain, arrives in both ears and repeats in a replay at any frame rate',()=>{
  const track=stages.find(s=>s.id==='santa')
  function storm(rain,fps,minutes=6,seed=12){
    const claps=[]
    const s={takes:{places:pairs},weatherBus:'weather',
      hit(buffer,gain,pitch,delay,pan,dest){claps.push({buffer,gain,pitch,pan,dest,at})}}
    const thunder=thunderSound(s)
    let at=0
    for(let i=0;i<minutes*60*fps;i++){
      at=i/fps
      thunder({track,elapsed:at,soundSeed:seed,climate:{rain},cover:0},false,null)
    }
    return claps
  }
  assert.equal(storm(0,30).length+storm(.3,30).length,0)
  const heavy=storm(1,30)
  assert.ok(heavy.length>=12&&heavy.length<=38,heavy.length+' ears')
  for(let i=0;i<heavy.length;i+=2){
    const [a,b]=heavy.slice(i,i+2)
    assert.equal(a.at,b.at);assert.equal(a.pitch,b.pitch);assert.equal(a.gain,b.gain)
    assert.equal(a.buffer.i,b.buffer.i);assert.notEqual(a.buffer.ear,b.buffer.ear)
    assert.equal(a.pan,-b.pan);assert.equal(a.dest,'weather')
  }
  const smooth=storm(1,120)
  assert.deepEqual(smooth.map(c=>[c.buffer.i,c.pitch,c.gain]),heavy.map(c=>[c.buffer.i,c.pitch,c.gain]))
  assert.notDeepEqual(storm(1,30,6,77).map(c=>c.pitch),heavy.map(c=>c.pitch))
})

function impactRig(inside,values){
  const v=new Vehicle(stages[2],cars[0].dynamics),hits=[]
  const s={level:.7,settings:{},field:{across:1,along:0},frameBus:{},roadBus:{},voices:{clips:{}},
    takes:{...impacts,...events},lastStrike:0,turns:[],lastPanelTime:0,
    sampler:{pick(key){assert.ok(impacts[key]||events[key],key);return key}},
    hit:(clip,gain,pitch,delay,pan)=>hits.push({clip,gain,pitch,delay,pan})}
  strike(v,{x:-.8,z:-1.71,nx:1,closing:10,delta:6,along:2,...values})
  contactSounds(s,v,inside)
  return hits
}
test('a heavy hit thumps the shell from the seat, throws debris, and a nudge does neither',()=>{
  const seat=impactRig(true,{}),road=impactRig(false,{})
  const names=hits=>hits.map(h=>h.clip)
  assert.ok(names(seat).includes('blow')&&!names(seat).includes('sillBlow'))
  assert.ok(names(road).includes('sillBlow')&&!names(road).includes('blow'))
  for(const hits of [seat,road]){
    const shower=hits.find(h=>h.clip==='debris'),attack=hits.find(h=>h.clip.endsWith('Attack'))
    assert.ok(shower.delay>attack.delay)
    assert.ok(hits.every(h=>Number.isFinite(h.gain)&&h.gain>0))
  }
  assert.ok(!names(impactRig(true,{closing:1.5,delta:.6})).includes('debris'))
})

test('only a real flight ends in a full touchdown',()=>{
  const land=force=>{
    const hits=[]
    const s={level:.7,settings:{roadDetail:1},field:{across:1,along:0},contactClock:0,roadBus:{},
      voices:{clips:{}},sampler:{pick:name=>name},hit:(clip,gain)=>hits.push({clip,gain})}
    const v={elapsed:.05,roadContacts:{count:1,events:[{kind:'landing',front:true,side:-1,force,seed:.3,at:.04}]}}
    roadSounds(s,v,0,null)
    return hits.filter(h=>h.clip==='touchdown')
  }
  assert.equal(land(.3).length,0)
  const [small]=land(.5),[large]=land(1)
  assert.ok(large.gain>small.gain*2&&small.gain>0)
})

test('larger groups bring bells, whistles, drums and the odd horn, each from its own place',()=>{
  const param=()=>({value:0,setTargetAtTime(x){this.value=x}})
  const node=extra=>({connect(to){return to},disconnect(){},start(at){this.at=at},stop(){},...extra})
  const ctx={currentTime:0,createBufferSource:()=>node({playbackRate:param()}),createGain:()=>node({gain:param()}),
    createBiquadFilter:()=>node({frequency:param(),Q:param()}),createStereoPanner:()=>node({pan:param()})}
  function pass(people,seed){
    const played=[]
    const audience=Array.from({length:people},(_,i)=>({x:3+i,y:0,z:-6-i,cheerAt:-30,shotAt:-30}))
    const group={seed,ids:audience.map((_,i)=>i)}
    const v={elapsed:1,audience,course:{crowd:{groups:[group]}}}
    const cam=new PerspectiveCamera()
    const s={ctx,level:.7,speed:1,weatherBus:node(),voices:{clips:{cheers:{duration:3},applause:{duration:3},whoop:{duration:1}}},
      sampler:{replace:x=>x,pick(name){assert.ok(events[name],name);played.push(name);return {duration:2}}}}
    const crowd=new CrowdSound()
    crowd.update(s,v,cam,false)
    audience[0].cheerAt=1.02;v.elapsed=1.03
    crowd.update(s,v,cam,false)
    return {played,active:crowd.active}
  }
  const heard=new Set()
  for(let seed=0;seed<60;seed++)for(const name of pass(6,seed*3.7).played)heard.add(name)
  assert.deepEqual([...heard].sort(),['cowbell','horn','ratchet','whistle'])
  assert.deepEqual(pass(2,3).played,[])
  assert.deepEqual(pass(6,8).played,pass(6,8).played)
  const spread=Array.from({length:60},(_,i)=>pass(6,i*3.7)).find(p=>p.played.length>1)
  assert.ok(new Set(spread.active.map(a=>a.point)).size>1)
})

test('the recorded engine loops still start with every bank in the library, landscapes included',()=>{
  const turns={...firings,...pulses},voices=[]
  const takes=Object.fromEntries(Object.entries({...motors,...stage,...power,...traction,...impacts,...events})
    .map(([name,list])=>[name,list.map((n,i)=>({buffer:{name,i,duration:n/32000},rpm:(turns[name]?.[i]||0)*30*32000/n}))]))
  takes.places=pairs
  const s={takes,inlet:'inlet',pipe:'pipe',engineBus:'engine',
    loop(buffer,dest){assert.ok(buffer?.duration>0);const v={buffer,dest,gain:{value:0},rate:{value:1}};voices.push(v);return v}}
  assert.equal(typeof powertrain(s,{},0).drive,'function')
  assert.ok(voices.filter(v=>motors[v.buffer.name]).length>=20)
  assert.ok(sampler(takes,{}).pick('crowd',3))
})

test('a flat tyre slaps the road once a turn, from its own side and louder with speed',()=>{
  const drive=(pace,mark=()=>{})=>{
    const v=new Vehicle(stages[2],cars[0].dynamics),hits=[]
    const s={level:.7,settings:{},field:{across:1,along:0},frameBus:{},roadBus:'road',voices:{clips:{}},
      takes:{...impacts,...events},lastStrike:0,turns:[],lastPanelTime:0,tyre:'thump',
      sampler:{pick:key=>key},hit:(clip,gain,pitch,delay,pan)=>hits.push({clip,gain,pan})}
    v.tyres.forEach((t,i)=>{t.flat=i===2?.9:0;t.normal=1;t.speed=pace})
    v.wheelSpin=v.wheelSpin.map(()=>0)
    mark(v,s)
    for(let i=0;i<120;i++){
      for(let k=0;k<4;k++)v.wheelSpin[k]+=pace/.3/60
      contactSounds(s,v,false)
    }
    return {hits,turns:Math.floor(v.wheelSpin[2]/(2*Math.PI))}
  }
  const slow=drive(6),quick=drive(20)
  for(const {hits,turns} of [slow,quick]){
    assert.equal(hits.length,turns)
    assert.ok(turns>4&&hits.every(h=>h.clip==='flap'&&h.pan>0))
  }
  assert.ok(quick.hits[0].gain>slow.hits[0].gain*1.5)
  // A browser without the recordings still hears the old thump.
  assert.ok(drive(12,(v,s)=>{s.sampler=null}).hits.every(h=>h.clip==='thump'))
})

test('a broken window lets gusts in from its own side and an intact car pays for none',()=>{
  const ride=(pane,recorded=true)=>{
    const v=new Vehicle(stages[0],cars[0].dynamics),voices=[]
    v.condition=structuredClone(v.condition)
    if(pane!=null)v.condition.corners[pane].pane=1
    const s={renderTime:1,weatherBus:'weather',takes:recorded?{gust:events.gust.map((n,i)=>({buffer:{name:'gust',i}}))}:null,
      loop(buffer,pan){const a={buffer,pan,gain:{},rate:{}};voices.push(a);return a}}
    const air=cabinAir(s,{air:{name:'air'}},0,pan=>pan),field={}
    air.drive((p,x)=>{assert.ok(Number.isFinite(x));p.value=x},v,0,null,.6,1,field)
    return {field,holes:voices.filter(a=>Math.abs(a.pan)===.86)}
  }
  assert.equal(ride(null).holes.length,0)
  const [left]=ride(0).holes,[right]=ride(2).holes
  assert.deepEqual([left.buffer.name,left.pan,right.buffer.name,right.pan],['gust',-.86,'gust',.86])
  assert.notEqual(left.buffer.i,right.buffer.i)
  assert.ok(left.gain.value>.1&&ride(0).field.opening===1)
  assert.equal(ride(2,false).holes[0].buffer.name,'air')
})

test('the wind at each pillar has its own recording and falls back to the shared one',()=>{
  const ride=own=>{
    const v=new Vehicle(stages[0],cars[0].dynamics),used=[]
    const bank=(name,n)=>Array.from({length:n},(_,i)=>({buffer:name+i}))
    const s={renderTime:1,weatherBus:'weather',takes:{wind:bank('wind',2),...own&&{pillarAir:bank('pillar',events.pillarAir.length)}},
      loop(buffer,pan){used.push([buffer,pan]);return {gain:{},rate:{}}}}
    cabinAir(s,{air:'air'},0,pan=>pan).drive((p,x)=>{assert.ok(Number.isFinite(x));p.value=x},v,0,null,.6,1,{})
    return used.filter(([,pan])=>Math.abs(pan)===.87)
  }
  assert.deepEqual(ride(true),[['pillar0',-.87],['pillar1',.87]])
  assert.deepEqual(ride(false),[['wind1',-.87],['wind1',.87]])
})

test('a tyre that lets go bangs once at its own wheel and an old puncture stays quiet',()=>{
  const v=new Vehicle(stages[2],cars[0].dynamics),hits=[]
  v.condition=structuredClone(v.condition)
  const s={level:.7,settings:{},field:{across:1,along:0},frameBus:{},roadBus:'road',voices:{clips:{}},
    takes:{...impacts,...events},lastStrike:0,turns:[],lastPanelTime:0,tyre:'thump',
    sampler:{pick:key=>key},hit:(clip,gain,pitch,delay,pan,dest,variation,arch)=>hits.push({clip,gain,arch})}
  const step=(seconds=1/60)=>{v.elapsed+=seconds;contactSounds(s,v,false)}
  const corners=v.condition.corners
  corners[0].puncture=.8
  step();step()
  assert.equal(hits.length,0,'carried over from the last leg')
  corners[2].puncture=.9;step();step();step()
  assert.deepEqual(hits.map(h=>[h.clip,h.arch]),[['burst',2]])
  assert.ok(hits[0].gain>1)
  // A slow leak has no bang. A jump in a replay has none either.
  corners[1].puncture=.12;step()
  corners[3].puncture=1;step(4);step()
  assert.equal(hits.length,1)
  assert.ok(events.burst.length>=5)
})
