import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera} from 'three'
import {patchSound,rollingSound} from '../src/tyreSound.js'
import {slidingPatch,slidingSound} from '../src/slideSound.js'
import {roadSounds} from '../src/contactSound.js'
import {debrisMaterial} from '../src/floorDebris.js'
import {floorArticulation} from '../src/underbodySound.js'
import {LandmarkSound,landmarks,voices as places} from '../src/landmarkSound.js'
import {towerMinutes,towerStrokes} from '../src/world/sighisoara/towerClock.js'
import {landOf} from '../src/acoustics.js'
import {loadVoices} from '../src/recordings.js'
import {sampler} from '../src/takes.js'
import {winter,winterPlaces} from '../src/winterCues.js'
import {traction} from '../src/tractionCues.js'
import {events as recorded} from '../src/eventCues.js'
import {stage,weather} from '../src/rallyCues.js'
import {underbody} from '../src/floorCues.js'
import {sites} from '../src/siteCues.js'
import {cues} from '../src/soundBank.js'
import {newSnow} from '../src/snow.js'
import {Vehicle,neutralInput} from '../src/physics.js'
import {stages} from '../src/stages.js'
import {cars} from '../src/cars/index.js'

const track=stages.find(t=>t.winter),summer=stages.filter(t=>!t.winter)
const spec=(tyreSet='snow')=>({...cars[0].dynamics,tyreSet})
const banks={...stage,...weather,...underbody,...traction,...recorded,...sites,...winter}
const takes=Object.fromEntries(Object.entries(banks).map(([name,list])=>
  [name,list.map((n,i)=>({buffer:{name,i,duration:n/32000}}))]))
const own=new Set(Object.keys(winter))

// One loaded wheel rolling straight on one kind of ground.
const stones={cobbles:.0092,setts:.0046}
const on=(share,kind='asphalt',more={})=>({...newSnow(),kind,wet:.8,stones:share.bare?stones[kind]||0:(stones[kind]||0)*.2,...share,...more})
const wheel=(snow,changes={})=>({vx:18,vy:0,speed:18,normal:1,lift:0,loose:0,shoulder:0,wet:snow?.wet??0,wash:0,velocity:.2,slipWork:0,snow,...changes})
const roll=(share,kind,studs=false,changes={})=>patchSound(wheel(on(share,kind),changes),65,0,0,0,.4,studs)
const total=(p,keys)=>keys.reduce((a,k)=>a+(p[k]||0),0)
const road=['asphalt','coarse'],soil=['gravel'],snowy=['crunch','powder','slush']

test('cobbles rumble, setts are smoother, and snow lies quietly over both',()=>{
  const tar=roll({bare:1},'asphalt'),setts=roll({bare:1},'setts'),cobbles=roll({bare:1},'cobbles')
  assert.ok(cobbles.cobble>1.25*setts.setts,'cobbles must stand out')
  assert.ok(total(cobbles,[...road,'cobble'])>1.2*total(tar,road))
  assert.equal(tar.cobble+tar.setts+setts.cobble+cobbles.setts,0)
  const white=roll({packed:1,firm:.03},'cobbles')
  assert.ok(white.crunch>0&&white.cobble<.4*cobbles.cobble)
  assert.equal(total(white,[...road,...soil]),0)
  assert.ok(total(white,[...snowy,'cobble'])<.8*total(cobbles,[...road,'cobble']))
})

test('packed snow, powder, slush, mud and gravel each have their own voice',()=>{
  const packed=roll({packed:1},'gravel'),powder=roll({loose:1,depth:.09},'gravel'),slush=roll({slush:1,wet:1},'asphalt')
  const mud=roll({mud:1,wet:1},'gravel'),gravel=roll({bare:1},'gravel')
  assert.ok(packed.crunch>packed.powder&&powder.powder>powder.crunch)
  assert.ok(slush.slush>1.3*packed.crunch&&slush.slush>slush.crunch+slush.powder)
  assert.ok(mud.gravel>0&&gravel.gravel>0&&packed.gravel===0)
  assert.equal(total(mud,snowy)+total(gravel,snowy),0)
  // Deeper powder hisses more, and all of it more at speed.
  assert.ok(powder.powder>roll({loose:1,depth:.03},'gravel').powder)
  const slow=patchSound(wheel(on({slush:1}),{vx:4,speed:4}),14,0,0,0,.4)
  assert.ok(slush.slush>2*slow.slush)
})

test('studs rattle on bare stone, crackle on ice, and other tyres do neither',()=>{
  const bare=roll({bare:1},'setts',true),ice=roll({ice:1},'asphalt',true),packed=roll({packed:1},'asphalt',true)
  assert.ok(bare.studStone>0&&bare.studIce===0&&ice.studIce>0&&ice.studStone===0)
  assert.ok(packed.studIce>0&&packed.studIce<.6*ice.studIce)
  for(const p of [roll({bare:1},'setts'),roll({ice:1},'asphalt')])assert.equal(p.studStone+p.studIce,0)
  // Ice under a plain tyre is close to silent.
  assert.ok(total(roll({ice:1},'asphalt'),[...road,...soil,...snowy])<.35*total(roll({bare:1},'asphalt'),road))
})

test('a lifted, stopped or missing wheel makes no winter sound',()=>{
  const all=['cobble','setts','crunch','powder','slush','studStone','studIce']
  for(const changes of [{normal:0},{speed:0,vx:0},{bare:true}])for(const kind of ['cobbles','gravel'])
    assert.equal(total(roll({bare:.3,packed:.3,slush:.2,ice:.2},kind,true,changes),all),0)
  const locked=roll({packed:1},'asphalt',false,{speed:0,slipWork:6000})
  assert.equal(total(locked,all),0)
})

test('without snow the tyre layers have exactly the old fields and values',()=>{
  const v=new Vehicle(summer[0],cars[0].dynamics),t={...v.tyres[0],speed:18,vx:18,wet:.4,loose:.3,shoulder:.2}
  const plain=patchSound(t,65,.2,.1,.3,.4),studded=patchSound(t,65,.2,.1,.3,.4,true)
  assert.deepEqual(plain,studded)
  assert.ok(!('cobble' in plain)&&!('crunch' in plain))
})

function studio(v,cam=0){
  const loops=[],hits=[]
  const s={level:1,settings:{roadVolume:1},takes,renderTime:0,roadBus:'road',contactBus:'contact',weatherBus:'weather',
    space:{treads:[0,1,2,3].map(i=>'tread'+i),wheels:[0,1,2,3].map(i=>'wheel'+i),dash:'dash',door:'door',belly:'belly'},
    loop(buffer,to,start,offset){
      const voice={name:buffer?.name,i:buffer?.i,to,start,offset,gain:{value:0},rate:{value:1}}
      loops.push(voice);return voice
    },
    sampler:{pick(name){assert.ok(takes[name],name);return name}},
    hit(name,gain,rate,delay,pan,dest,variation,arch,seed){if(name)hits.push({name,gain,rate,pan,dest,arch,at:v?.elapsed})}
  }
  const set=(p,x)=>{assert.ok(Number.isFinite(x));p.value=x}
  return {s,loops,hits,set,field:{source:1,vent:1,across:1,along:0},cam}
}
function drive(v,seconds,input,tick,steps=4){
  for(let i=0;i<seconds*120;i++){
    v.advance({...neutralInput(),...(typeof input==='function'?input(v):input)},{transmission:'automatic',sensitivity:1})
    if(i%steps===steps-1)tick?.(i/120)
  }
}

test('the other stages never open a winter voice, and the winter stage opens them as it meets each surface',()=>{
  const names=(t,from,tyres)=>{
    const v=new Vehicle(t,spec(tyres)),rig=studio(v)
    v.s=from;v.u=15
    const mix=rollingSound(rig.s,{},0)
    drive(v,3,{gas:.5},()=>{rig.s.renderTime=v.elapsed;mix.drive(rig.set,v,0,null,rig.field,1,0)})
    return rig.loops
  }
  for(const t of summer)assert.ok(names(t,300,'studded').every(a=>!own.has(a.name)),t.id)
  const field=names(track,900),citadel=names(track,2830),studs=names(track,2830,'studded')
  const heard=list=>new Set(list.filter(a=>own.has(a.name)).map(a=>a.name))
  assert.ok(heard(field).has('snowRoll')&&!heard(field).has('cobble')&&!heard(field).has('studStone'))
  assert.ok(heard(citadel).has('cobble')&&!heard(citadel).has('setts')&&!heard(citadel).has('studStone'))
  assert.ok(heard(studs).has('studStone')&&heard(studs).has('studIce'))
  // Four wheels, four different recordings of the stones, each at its own arch.
  const stone=citadel.filter(a=>a.name==='cobble')
  assert.equal(new Set(stone.map(a=>a.i)).size,4)
  assert.equal(new Set(stone.map(a=>a.to)).size,4)
})

test('sliding on snow, ice and slush has its own sound and never squeals',()=>{
  const slide=(share,kind)=>slidingPatch(wheel(on(share,kind),{vy:6,slipWork:7000}))
  const packed=slide({packed:1}),ice=slide({ice:1}),slush=slide({slush:1}),tar=slide({bare:1}),mud=slide({mud:1},'gravel'),loose=slide({bare:1},'gravel')
  for(const p of [packed,ice,slush])assert.equal(p.howl+p.rub+p.grass+p.stones+p.mud,0)
  assert.ok(packed.snow>0&&packed.ice===0&&ice.ice>0&&ice.snow===0)
  assert.ok(packed.snow>ice.ice)
  assert.ok(slush.wet>0&&tar.wet>0&&tar.snow+tar.ice===0)
  assert.ok(mud.mud>0&&loose.stones>0&&mud.snow+loose.snow===0)
  assert.ok(!('snow' in slidingPatch(wheel(undefined,{vy:6,slipWork:7000}))))
})

test('a tyre bites into snow as it lets go, and lets go of ice without a sound',()=>{
  const run=share=>{
    const v={elapsed:0,speed:60,s:11,tyres:[0,1,2,3].map(()=>wheel(on(share)))},rig=studio(v)
    const mix=slidingSound(rig.s,0),step=at=>{rig.s.renderTime=v.elapsed=at;mix.update(v,0,null,{source:1},rig.set)}
    step(0);Object.assign(v.tyres[1],{vy:7,slipWork:9000})
    for(const at of [.04,.08,.12,.2])step(at)
    return {hits:rig.hits.map(h=>h.name),loops:rig.loops.filter(a=>a.gain.value>0).map(a=>a.name)}
  }
  const snow=run({packed:.8,loose:.2}),ice=run({ice:1})
  assert.deepEqual(snow.hits,['snowBite'])
  assert.ok(snow.loops.includes('snowSlide')&&!snow.loops.includes('singing'))
  assert.deepEqual(ice.hits,[])
  assert.ok(ice.loops.includes('iceSlide'))
})

// Hold the car against the bank on one side of the town street.
function intoBank(side,seconds=2.2){
  const v=new Vehicle(track,spec()),rig=studio(v),mix=rollingSound(rig.s,{},0),most=[0,0]
  v.s=3600;v.u=14;v.offset=side*1.3
  rig.s.voices={clips:{}};rig.s.contactClock=0
  const seen=new Map()
  drive(v,seconds,w=>({gas:.4,turn:w.s<3604?.55*side:0}),()=>{
    rig.s.renderTime=v.elapsed
    mix.drive(rig.set,v,0,null,rig.field,1,0)
    roadSounds(rig.s,v,0,null)
    for(const e of v.roadContacts.events)if(e.kind==='bank')seen.set(e.at,e)
    for(const a of rig.loops)if(a.name==='plough')most[a.to==='wheel0'?0:1]=Math.max(most[a.to==='wheel0'?0:1],a.gain.value)
  })
  return {v,rig,most,banks:[...seen.values()]}
}
test('a snow bank thumps once on the side it is hit, then brushes along that side',()=>{
  for(const side of [-1,1]){
    const {rig,most,banks}=intoBank(side)
    assert.ok(banks.length>=1&&banks.length<=3,String(banks.length))
    assert.ok(banks.every(e=>e.side===side&&e.material==='snow'&&e.force>.1))
    assert.ok(banks[0].force>.3,'the first blow must carry its peak: '+banks[0].force)
    for(let i=1;i<banks.length;i++)assert.ok(banks[i].at-banks[i-1].at>.3)
    const thumps=rig.hits.filter(h=>h.name==='snowBank')
    assert.equal(thumps.length,banks.length)
    assert.ok(thumps.every(h=>Math.sign(h.pan)===side&&h.arch===(side>0?2:0)))
    const [left,right]=most
    assert.ok(side<0?left>0&&!right:right>0&&!left)
  }
})

test('steady ploughing is one blow, and only a sudden deeper bite is another',()=>{
  const v=new Vehicle(track,spec()),log=v.roadContacts,blows=[]
  Object.assign(v,{u:12,ploughSide:-1})
  const hold=(seconds,force)=>{
    for(let i=0;i<seconds*120;i++){
      v.elapsed+=1/120;v.plough=force(i/120)
      const n=log.count
      log.bank(v,1/120)
      if(log.count>n)blows.push(log.events.at(-1))
    }
  }
  hold(.1,t=>5*t);hold(3,()=>.5)
  assert.equal(blows.length,1)
  assert.ok(blows[0].force>.24&&blows[0].side===-1&&blows[0].front)
  hold(1.5,t=>.5+.1*t)
  assert.equal(blows.length,1)
  hold(.6,()=>1)
  assert.equal(blows.length,2)
  hold(1,()=>0);hold(.4,()=>.4)
  assert.deepEqual(blows.map(e=>+e.force.toFixed(1)).slice(1),[1,.4])
  // A replay picks up in the middle of a blow without repeating it.
  const copy=log.fork()
  assert.equal(copy.bankLoad,log.bankLoad)
})

test('what the tyres throw is what lies on the road',()=>{
  const of=(share,kind,k='stone')=>debrisMaterial(wheel(on(share,kind)),k)
  assert.equal(of({packed:.7,loose:.3}),'snow')
  assert.equal(of({ice:.8,packed:.2}),'ice')
  assert.equal(of({slush:.7,bare:.3}),'slush')
  assert.equal(of({mud:.7,packed:.3},'gravel'),'clay')
  assert.equal(of({bare:1},'cobbles'),'silt')
  assert.equal(of({bare:1},'gravel'),'wetRock')
  for(const material of ['snow','ice','slush'])for(let seed=1;seed<60;seed++){
    const {slide,tap,form}=floorArticulation({kind:'stone',material,force:.7,seed})
    assert.ok(takes[slide]&&takes[tap],slide+' '+tap)
    if(material==='snow')assert.ok(own.has(tap)&&form!=='roll')
  }
})

test('no stone lodges in the floor from clean snow',()=>{
  const v=new Vehicle(track,spec()),floor=v.roadContacts.floor
  v.u=20
  for(const t of v.tyres)Object.assign(t,wheel(on({packed:1})))
  for(let i=1;i<400;i++){
    v.elapsed=i
    floor.step(v,[{at:i,front:true,side:-1,force:.8,kind:'stone',material:'snow',seed:i/401}])
    assert.equal(floor.stone,null)
  }
  assert.ok(floor.events.length>0&&floor.events.every(e=>e.material==='snow'))
})

test('the wiper pushes a load of snow, then sweeps dry glass again',()=>{
  const hits=[],clips=new Proxy({},{get:(_,name)=>({name,duration:.5})})
  const param=()=>({value:0,setTargetAtTime(x){this.value=x}}),node=()=>({connect:to=>to,gain:param(),pan:param(),frequency:param(),Q:param(),playbackRate:param(),start(){},stop(){}})
  const sound={takes:null,level:1,settings:{},weatherBus:'weather',roadBus:'road',contactBus:'contact',engineBus:'engine',
    filter:node,loop:()=>({gain:param(),rate:param()}),hit:(clip,gain)=>hits.push({name:clip?.name??clip,gain}),
    ctx:{currentTime:0,sampleRate:32000,createBuffer:(c,n,r)=>({duration:n/r,getChannelData:()=>new Float32Array(n)}),
      createGain:node,createBiquadFilter:node,createBufferSource:node,createWaveShaper:node}}
  const voices=loadVoices(sound,clips)
  sound.sampler=sampler(takes,clips)
  const v=new Vehicle(track,spec()),wipe=()=>{hits.length=0;voices.wipe(v,0);return hits[0]}
  v.wiper.strokes=1
  Object.assign(v.wiper,{ahead:.7,cleared:.2})
  const heavy=wipe()
  assert.equal(heavy.name,'snowWipe')
  v.wiper.ahead=.2
  const light=wipe()
  assert.ok(light.name==='snowWipe'&&light.gain<heavy.gain)
  Object.assign(v.wiper,{ahead:0,cleared:0})
  assert.equal(wipe().name,'drywipe')
  const w=new Vehicle(summer[0],cars[0].dynamics)
  Object.assign(w.wiper,{strokes:1,ahead:.7,cleared:.3})
  hits.length=0;voices.wipe(w,0)
  assert.notEqual(hits[0].name,'snowWipe')
})

test('the Clock Tower strikes the half hour that its dial shows',()=>{
  // Twenty-five past four at the start, so two strokes after five minutes.
  assert.equal(towerMinutes(0),16*60+25)
  assert.deepEqual(towerStrokes(0,299),[])
  const strokes=towerStrokes(299,306)
  assert.equal(strokes.length,2)
  assert.ok(Math.abs(towerMinutes(strokes[0])%60-30)<.02&&strokes[1]-strokes[0]>2&&strokes[1]-strokes[0]<3)
  assert.equal(towerStrokes(1195,1210).length,3)
  // Any frame rate hears the same strokes, none twice.
  for(const fps of [30,60,120]){
    const heard=[]
    for(let i=0;i<20*fps;i++)heard.push(...towerStrokes(290+i/fps,290+(i+1)/fps))
    assert.deepEqual(heard,strokes)
  }
  const tower=landmarks(track,()=>-100).filter(p=>p.kind==='towerBell')
  assert.equal(tower.length,1)
  const p=track.sample(3256)
  assert.ok(Math.hypot(tower[0].x-p.x,tower[0].z-p.z)<9&&tower[0].y>p.y+22,'the bell hangs in the tower')
  assert.ok(places.towerBell)
  assert.equal(landmarks(summer[0],()=>0).filter(p=>p.kind==='towerBell').length,0)
})

test('the bell reaches the car from the tower, louder the nearer it is',()=>{
  const strike=s=>{
    const started=[],param=value=>({value,setTargetAtTime(x){this.value=x}})
    const unit=o=>({connect(to){this.out=to;return to},disconnect(){},...o})
    const sound={takes,sampler:sampler(takes,{}),level:1,speed:1,renderTime:0,weatherBus:'weather',settings:{},ctx:{
      createBufferSource(){return unit({playbackRate:param(1),start(at){this.at=at;started.push(this)},stop(){}})},
      createGain:()=>unit({gain:param(1)}),createBiquadFilter:()=>unit({frequency:param(1),Q:param(1)}),
      createPanner:()=>unit({positionX:param(0),positionY:param(0),positionZ:param(0)})}}
    const marks=new LandmarkSound(),cam=new PerspectiveCamera(),p=track.sample(s)
    cam.position.set(p.x,p.y+1.2,p.z);cam.rotation.y=-p.heading;cam.updateMatrixWorld(true)
    const course={terrain:()=>-100}
    for(let i=0;i<12*30;i++){
      const t=295+i/30
      sound.renderTime=i/30
      marks.update(sound,{track,course,s,elapsed:t,wiper:{clock:t},soundSeed:9,climate:{rain:0},cover:0},cam,true)
    }
    return started.filter(n=>n.buffer.name==='towerBell').map(n=>n.out.out.gain.value)
  }
  const far=strike(2830),near=strike(3190)
  assert.equal(far.length,2);assert.equal(near.length,2)
  assert.ok(near[0]>1.5*far[0]&&far[0]>.02,near+' '+far)
})

test('the woods, the streets and the arches each answer differently',()=>{
  assert.equal(landOf(track,300),landOf(track,1500))
  assert.notEqual(landOf(track,1500),landOf(track,2700))
  assert.equal(landOf(track,2100),landOf(track,3700))
  for(const t of summer)assert.equal(landOf(t,100),landOf(t))
})

test('the winter bank keeps four takes for each main surface',()=>{
  for(const name of ['cobble','setts','snowRoll','powder','slush','studStone','studIce','snowSlide'])assert.equal(winter[name].length,4,name)
  assert.ok(winter.snowBank.length>=12&&winter.clod.length>=14)
  assert.deepEqual(Object.keys(winterPlaces),['winter'])
  // A take named like a base clip would replace it on every stage.
  for(const name in winter)assert.ok(!(name in cues),name)
})
