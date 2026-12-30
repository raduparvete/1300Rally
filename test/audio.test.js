import {leaveRoad} from '../src/excursion.js'
import {strike,service,conditionStep} from '../src/damage.js'
import {bayResponse,hatchGap,LoadBaySound} from '../src/loadBaySound.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {parts} from '../src/parts.js'
import {Sound,perspective} from '../src/audio.js'
import {loadVoices} from '../src/recordings.js'
import {cues} from '../src/soundBank.js'
import {clipBank,master} from './clipBank.js'
import {Vehicle,neutralInput} from '../src/physics.js'
import {cars} from '../src/cars/index.js'
import {stages} from '../src/stages.js'
const ctx={
  currentTime:0,
  createBuffer(channels,n,rate){
    const sample=new Float32Array(n)
    return {duration:n/rate,getChannelData:()=>sample}
  }
}
function param(){
  return {value:0,setTargetAtTime(v){
    assert.ok(Number.isFinite(v))
    this.value=v
  }}
}
function build(options){
  const s=Object.assign(new Sound(),options),events=[],sources=[]
  const channel=()=>({rate:param(),freq:param(),frequency:param(),gain:param()})
  for(const name of ['engineBus','weatherBus','roadBus','inlet','pipe','bus','cabin'])s[name]=channel()
  Object.assign(s,{ctx,tyre:'thump',clunk:'rattle',hit:(...args)=>events.push(args),
    loop(clip,dest,start,offset){
      const ch=channel();ch.rate.value=1
      sources.push({clip,ch,dest,start,offset})
      return ch
    }})
  s.clips=clipBank(ctx)
  s.voices=loadVoices(s,s.clips)
  return {s,events,sources}
}
test('local audio cues cover the complete PCM bank and have headroom',()=>{
  const clips=clipBank(ctx)
  let n=0
  for(const [name,[start,length,events]] of Object.entries(cues)){
    assert.equal(start,n);n+=length
    const a=clips[name].getChannelData(0)
    assert.equal(a.length,length)
    let peak=0
    for(const x of a)peak=Math.max(peak,Math.abs(x))
    assert.ok(peak>.08&&peak<1,name+' '+peak)
    if(events){
      // Whole four-stroke cycles. A fractional pulse drifts against the
      // adjacent voice each time a crossfade crosses the loop boundary.
      assert.equal(events%4,0)
      assert.equal(length%events,0)
      if(!['followers','valveTrain'].includes(name)){
        // The two high-passed valve stems have no low fundamental.
        let x=0,y=0
        for(let i=0;i<length;i++){
          const phase=i*events*2*Math.PI/length
          x+=a[i]*Math.cos(phase);y+=a[i]*Math.sin(phase)
        }
        assert.ok(x>0&&Math.abs(Math.atan2(y,x))<.035,name)
      }
      assert.ok(Math.abs(a[0]-a[a.length-1])<.17)
      const rpm=events*30/clips[name].duration
      assert.ok(rpm>750&&rpm<6200)
    }
  }
  assert.equal(44+2*n,master.byteLength)
})
test('motor layers stay synchronised through shifts, weather and wipers use a separate bus',()=>{
  const {s,sources,events}=build()
  const v=new Vehicle(stages[1],cars[0].dynamics)
  const {clips,engine}=s.voices
  for(let i=0;i<960;i++){
    v.advance({...neutralInput(),gas:i<810?1:0})
    ctx.currentTime=v.elapsed
    s.update(v,cars[0].sound,Math.floor(i/320))
    const speed=engine[0].rate.value*engine[0].rpm
    for(const voice of engine){
      assert.ok(Math.abs(voice.rate.value*voice.rpm-speed)<.001)
      assert.ok(voice.gain.value>=0)
    }
  }
  assert.equal(engine.length,11)
  assert.ok(events.some(e=>e[0]===clips.shift&&e[5]===s.engineBus))
  const swipes=events.filter(e=>e[0]===clips.swish||e[0]===clips.return)
  assert.equal(swipes.length,v.wiper.strokes)
  assert.equal(swipes[0][0],clips.swish)
  assert.equal(swipes[1][0],clips.return)
  assert.ok(swipes.every(e=>e[5]===s.weatherBus))
  assert.equal(sources.filter(e=>(e.clip===clips.rain||e.clip===clips.rainR)&&e.dest===s.weatherBus).length,2)
  s.mix({engineVolume:.8,roadVolume:0,weatherVolume:.5})
  assert.deepEqual([s.engineBus,s.roadBus,s.weatherBus].map(x=>x.gain.value),[.8,0,.5])
})
test('only the wheels entering water throw a splash and supported tyres quieten',()=>{
  const {s}=build(),v=new Vehicle(stages[0],cars[0].dynamics)
  const [left,right]=s.voices.surface.sprayBands
  left.pan=param();right.pan=param()
  v.u=22;v.slip=.7
  const update=()=>s.update(v,cars[0].sound,0)
  update()
  const scrub=s.voices.surface.scrub.gain.value
  assert.ok(scrub>0)
  assert.equal(left.spray.gain.value+right.spray.gain.value,0)
  v.tyres[2].wash=.97;v.tyres[2].lift=.58
  update()
  assert.ok(right.surge.gain.value>0&&right.spray.gain.value>0&&right.pan.value>0)
  assert.equal(left.surge.gain.value+left.spray.gain.value,0)
  assert.ok(s.voices.surface.scrub.gain.value<scrub)
  for(const t of v.tyres){t.wash=1;t.lift=.85}
  update()
  assert.equal(left.pan.value,-right.pan.value)
  assert.equal(left.surge.gain.value,right.surge.gain.value)
  assert.ok(s.voices.surface.scrub.gain.value<scrub*.3)
  v.u=0;update()
  assert.equal(left.surge.gain.value+right.spray.gain.value,0)
})
test('roadside microphones follow relative speed, position, distance and slow motion',()=>{
  const {s,sources}=build(),v=new Vehicle(stages[1],cars[0].dynamics)
  const listener={s:1026,track:v.track,offset:5,yaw:Math.PI*.5}
  const mic={distance:18,radial:21,pan:-.9,front:.87,listener}
  const a=perspective(mic)
  const b=perspective({...mic,distance:36,radial:-21,pan:.89,front:-.83})
  assert.ok(a.source>1&&b.source<1&&a.pan<0&&b.pan>0)
  assert.ok(a.gain>b.gain&&a.hz>b.hz&&a.delay<b.delay)
  assert.equal(perspective(mic,.25).source,a.source/4)
  for(const name of ['direct','air'])s[name]={gain:param(),frequency:param()}
  s.stereo={pan:param()}
  s.update(v,cars[0].sound,2,mic,.5)
  assert.ok(s.voices.engine.every(k=>k.rpm*k.rate.value<500))
  assert.equal(s.stereo.pan.value,a.pan)
  const local=sources.filter(e=>e.clip===s.voices.clips.brook)
  const strength=local.map(x=>x.ch.gain.value)
  assert.ok(strength[0]>0)
  v.recover(2184);v.u=25
  s.update(v,cars[0].sound,2,mic,.5)
  assert.deepEqual(strength,local.map(x=>x.ch.gain.value))
  s.update(v,cars[0].sound,0)
  assert.equal(s.direct.gain.value,1)
  assert.equal(s.stereo.pan.value,0)
  assert.equal(s.field.source,1)
})
test('both axle knocks play in sequence even when they fall within one graphics frame',()=>{
  const {s,events}=build()
  const v=new Vehicle(stages[1],cars[0].dynamics)
  const tick=()=>s.update(v,cars[0].sound,0)
  tick()
  v.knocks[0]={side:-1,time:2,front:true,level:.71}
  v.knocks[1]={side:-1,time:2.12,front:false,level:.5}
  v.bumpCount=2
  tick()
  tick()
  const strikes=events.filter(x=>x[0]==='thump')
  assert.equal(strikes.length,2)
  assert.ok(strikes[0][4]<0&&strikes[1][4]<0)
  assert.ok(strikes[0][2]>strikes[1][2])
  assert.ok(Math.abs(strikes[1][3]-.12)<1e-5)
})

test('only the Break feeds the cargo space, with two broad modes and asymmetric returns',()=>{
  const {loadBay}=cars[3].sound
  for(const saloon of cars.slice(0,3))assert.ok(!saloon.sound.loadBay)
  const response=bayResponse(loadBay)
  assert.ok(response.longitudinal>60&&response.longitudinal<64)
  assert.ok(response.transverse>123&&response.transverse<130)
  assert.ok(response.path.every(d=>d>.002&&d<.013))
  assert.ok(Math.abs(response.path[0]-response.path[1])>.0001)
  const {s}=build()
  const nodes=()=>({gain:param(),pan:param(),delayTime:param(),connect(dest){return dest}})
  s.ctx={...ctx,createGain:nodes,createStereoPanner:nodes,createDelay:nodes}
  s.filter=nodes
  s.roadBus=nodes();s.ignition=nodes();s.direct=nodes()
  const bay=new LoadBaySound(s,loadBay),set=(p,x)=>p.setTargetAtTime(x)
  const gains=()=>[bay.length.value,bay.width.value,bay.returns.value]
  bay.update(set,true,0)
  const sealed=gains()
  bay.update(set,true,hatchGap({trunk:.13}))
  assert.ok(gains().every((x,i)=>x>0&&x<sealed[i]))
  bay.update(set,false,0)
  assert.deepEqual(gains(),[0,0,0])
})

test('a joint reaches the rear catch once per axle, including across video frames',()=>{
  const {s,events}=build(),gate=s.voices.gate
  const v=new Vehicle(stages[1],cars[3].dynamics)
  const tick=()=>s.update(v,cars[3].sound,0)
  const knock=(front,time,side)=>{
    v.knocks[v.bumpCount++]={side,time,front,level:.4,joint:true}
    tick()
  }
  tick()
  knock(true,2,-1)
  assert.ok(!events.some(a=>a[0]===gate.trim))
  knock(false,2.12,-1)
  knock(false,2.14,1)
  assert.equal(events.filter(a=>a[0]===gate.trim).length,1)
  assert.equal(events.filter(a=>a[0]===gate.catch).length,0)
  v.condition.trunk=.103
  knock(false,2.93,1)
  assert.equal(events.filter(a=>a[0]===gate.trim).length,2)
  assert.equal(events.filter(a=>a[0]===gate.catch).length,1)
})

test('the hatch only slams when it drops onto the striker and never repeats after seeking or repair',()=>{
  for(const [delta,expected] of [[6,0],[11.5,1],[15,0]]){
    const {s,events}=build()
    const v=new Vehicle(stages[0],cars[3].dynamics)
    const tick=()=>s.update(v,cars[3].sound,0)
    tick()
    strike(v,{x:0,y:.54,z:2.13,nx:0,nz:-1,material:'steel',closing:delta+2,delta})
    for(let i=0;i<120;i++){
      v.elapsed=i/120
      conditionStep(v,1/120)
      if(i%6===0)tick()
    }
    if(delta===15)assert.ok(hatchGap(v.condition)>.6)
    if(expected){
      assert.ok(v.condition.trunkStop>.3)
      v.elapsed=v.condition.trunkStop+.03
      s.running=false
      tick()
    }
    service(v)
    tick()
    assert.equal(hatchGap(v.condition),0)
    assert.equal(events.filter(a=>a[0]===s.voices.gate.shut).length,expected)
  }
})

test('a steel contact and a broken lens have distinct spatial cues and play once per hit',()=>{
  const {s,events}=build(),v=new Vehicle(stages[0],cars[0].dynamics)
  const mix=()=>s.update(v,cars[0].sound,0)
  mix()
  v.elapsed=.26
  strike(v,{x:-.55,y:.63,z:-2,nz:1,material:'steel',closing:11,delta:8,breakaway:true})
  mix();mix()
  for(const name of ['glass','bodyIn','ring','bolt','snap']){
    const e=events.filter(a=>a[0]===s.voices.clips[name])
    assert.equal(e.length,1,name)
    assert.ok(e[0][4]<0)
  }
  v.elapsed+=.37;v.wheelSpin[3]=6.4
  v.tyres[3].speed=15;v.tyres[3].flat=.96
  mix()
  assert.ok(events.some(e=>e[0]===s.tyre&&e[4]>0))
})

test('Păltiniș rain keeps its stereo timing through revs and wheel arch noise follows ground contact',()=>{
  const {s,sources}=build(),v=new Vehicle(stages[1],cars[0].dynamics)
  const {rain,rainR,stones,chips}=s.voices.clips
  const get=clip=>sources.filter(k=>k.clip===clip)
  const [left,right]=[get(rain)[0],get(rainR)[0]]
  assert.equal(left.start,right.start)
  assert.equal(left.offset,right.offset)
  assert.equal(rain.duration,rainR.duration)
  assert.notDeepEqual(rain.getChannelData(0).slice(0,320),rainR.getChannelData(0).slice(0,320))
  const update=()=>s.update(v,cars[0].sound,0)
  update()
  const roof=left.ch.gain.value
  assert.ok(roof>0)
  for(const rpm of [900,2600,5300,1450]){
    v.rpm=rpm;v.gas=1;update()
    assert.equal(left.ch.gain.value,roof)
    assert.equal(right.ch.gain.value,roof)
    assert.ok(get(chips).every(k=>k.ch.gain.value===0))
  }
  v.gravel=1
  for(const [i,t] of v.tyres.entries()){t.normal=i>=2?1:0;t.loose=1}
  for(const u of [4,16,24]){
    v.u=u;update()
    assert.equal(left.ch.gain.value,right.ch.gain.value)
    for(const k of [left,right,...get(chips),...get(stones)])assert.equal(k.ch.rate.value,1)
    assert.equal(get(chips)[0].ch.gain.value,0)
    assert.ok(get(chips)[1].ch.gain.value>0)
  }
  for(const t of v.tyres)t.lift=1
  update()
  assert.equal(get(chips)[1].ch.gain.value,0)
})

test('river entry follows contact timing and side, with no tyre rumble in flight or duplicates on a seek',()=>{
  const {s,events}=build(),v=new Vehicle(stages[0],cars[3].dynamics)
  const mix=()=>s.update(v,cars[3].sound,2)
  const {plunge,bow,slap}=s.voices.clips
  const byClip=k=>events.filter(e=>e[0]===k)
  v.u=20
  mix()
  assert.ok(s.voices.surface.hiss.gain.value>0)
  const splashes=[{at:.056,strength:1.41,side:1,vy:-5.22},{at:.1,strength:.37,side:1,vy:-1.64},
    {at:.181,strength:1.3,side:-1,vy:-4.41}]
  leaveRoad(v,1)
  for(const t of v.tyres)t.normal=0
  Object.assign(v.excursion,{splashes,waterLoad:.24,currentSpeed:10})
  v.elapsed=.196
  mix();mix()
  assert.equal(s.voices.surface.hiss.gain.value,0)
  assert.equal(s.voices.surface.road.gain.value,0)
  assert.ok(s.voices.surface.sprayBands[0].surge.gain.value>0)
  assert.equal(byClip(plunge).length,1)
  assert.equal(byClip(slap).length,1)
  assert.equal(byClip(bow).length,1)
  assert.ok(byClip(plunge)[0][4]>0&&byClip(slap)[0][4]<0)
  assert.ok(Math.abs(byClip(slap)[0][3]-.125)<1e-5)
  v.elapsed=.01
  mix()
  v.elapsed=1.5
  mix()
  assert.equal(byClip(plunge).length,1)
  v.elapsed=.042
  mix()
  v.elapsed=.076
  mix()
  assert.equal(byClip(plunge).length,2)
})

test('inspection sounds use the road level and master without inheriting replay pitch or unmuting the motor',()=>{
  const {s}=build()
  const heard=[]
  s.ctx={...ctx,
    createBufferSource:()=>({connect:g=>g,start(){heard.push(this.buffer)}}),
    createGain:()=>({gain:{},connect(dest){
      assert.equal(dest,s.master)
      assert.equal(this.gain.value,.425*.5)
    }})}
  s.master={};s.settings={roadVolume:.5}
  s.running=false;s.speed=.25;s.field={source:.58,delay:1.75}
  s.latch('shutHatch')
  s.muted=true;s.latch('shutHatch')
  s.muted=false;s.level=0;s.latch('shutHatch')
  s.level=.8;s.latch('unknown')
  assert.deepEqual(heard,[s.voices.clips.shutHatch])
  assert.equal(s.running,false)
  assert.doesNotThrow(()=>new Sound().latch('liftHatch'))
})

test('the 1100 induction comes from the back while the exhaust, rain and engine bench keep their own positions',t=>{
  // Hold one-shot variation constant while changing the listener.
  t.mock.method(Math,'random',()=>.5)
  const {s,sources}=build(),entry=cars.find(c=>c.rearEngine)
  const v=new Vehicle(stages[1],entry.dynamics,{rain:.9,wetness:1})
  v.rpm=3900;v.gas=.8
  const get=(profile,cam,facing)=>{
    const mic=facing?{distance:9,radial:0,pan:0,front:facing}:null
    s.update(v,profile,cam,mic)
    const voice=name=>s.voices.engine.find(x=>x.name===name)
    return {valves:voice('mechanical').gain.value,pitch:voice('mechanical').rate.value,
      exhaust:voice('road').gain.value,hz:s.inlet.frequency.value,
      weather:sources.find(x=>x.clip===s.voices.clips.rain).ch.gain.value}
  }
  for(const car of [entry,cars[0]]){
    const fromRear=get(car.sound,2,-1),nose=get(car.sound,2,1)
    assert.equal(fromRear.valves>nose.valves,!!car.rearEngine)
    assert.ok(fromRear.exhaust>nose.exhaust)
    assert.equal(fromRear.pitch,nose.pitch)
    assert.equal(fromRear.weather,nose.weather)
  }
  const bench=get(entry.sound,'engine'),bonnet=get(entry.sound,1)
  assert.ok(bonnet.valves<.5*bench.valves&&bonnet.hz<.6*bench.hz)
  assert.equal(bench.pitch,bonnet.pitch)
  const closed=get(entry.sound,2)
  v.condition.trunk=.46
  assert.ok(get(entry.sound,2).valves>closed.valves)
})

test('gear noise follows the differential through reverse, wheelspin, lockup and coupling',()=>{
  const {s,sources}=build()
  const {ch}=sources.find(x=>x.clip===s.voices.clips.gears)
  for(const entry of [cars[0],...cars.filter(c=>c.dynamics.driven==='rear'||c.dynamics.pickup)]){
    const v=new Vehicle(stages[0],entry.dynamics)
    const update=()=>s.update(v,entry.sound,0)
    const rear=['4x4','rear'].includes(v.spec.driven)&&!v.spec.centreDiff
    if(v.spec.centreDiff)v.drive.coupled=false
    v.u=12
    for(const t of v.tyres)t.speed=t.front===rear?12:0
    update()
    assert.equal(ch.gain.value,0,entry.id)
    for(const t of v.tyres)t.speed=t.front===rear?0:6
    v.u=0;update()
    const base=ch.rate.value,volume=ch.gain.value
    assert.ok(volume>0,entry.id)
    v.rpm=4800;update()
    assert.equal(ch.rate.value,base)
    v.gear=-1;update()
    assert.ok(ch.rate.value>base&&ch.gain.value>volume)
    v.gear=1;v.condition.gearbox=.82;update()
    assert.ok(ch.gain.value>volume)
    if(v.spec.pickup&&v.spec.driven==='4x4'){
      v.drive.coupled=true;update()
      assert.ok(ch.rate.value<base)
    }
  }
})

test('workshop starts once, changing a replay camera never plays the starter',()=>{
  const {s,events}=build()
  const {start,fire}=s.voices.clips
  for(const entry of [cars[0],cars.find(c=>c.sound.twinCarbs)]){
    const v=new Vehicle(stages[0],entry.dynamics)
    events.length=0
    s.update(v,entry.sound,'engine')
    s.update(v,entry.sound,'engine')
    assert.deepEqual(events.map(x=>x[0]),[entry.sound.twinCarbs?fire:start])
    assert.equal(events[0][5],s.engineBus)
    assert.ok(s.voices.engine.every(x=>x.gain.value===0))
    s.stop()
    events.length=0
    s.update(v,entry.sound,1)
    s.update(v,entry.sound,2,null,.25)
    s.stop();s.update(v,entry.sound,0)
    assert.ok(!events.some(x=>x[0]===start||x[0]===fire))
    s.stop()
  }
})

test('the wiper sounds stretch to each stroke with a single park on the return',()=>{
  const {s,events}=build()
  const v=new Vehicle(stages[1],cars[0].dynamics)
  const {swish,park,relay}=s.voices.clips
  for(const mode of [0,1]){
    events.length=0
    const w=v.wiper
    w.mode=mode;w.wait=0;w.turns=0;w.strokes=0;w.running=false
    s.update(v,cars[0].sound,0)
    for(let i=0;i<240&&w.strokes<2;i++){
      w.step(1/120,6)
      s.update(v,cars[0].sound,0,null,.5)
    }
    const half=w.duration/2
    assert.equal(events.filter(x=>x[0]===relay).length,mode===1?0:1)
    for(const clip of [swish,s.voices.clips.return]){
      const stroke=events.filter(x=>x[0]===clip)
      assert.equal(stroke.length,1)
      assert.ok(Math.abs(clip.duration/stroke[0][2]-half)<1e-6)
      assert.equal(stroke[0][6],0)
    }
    assert.deepEqual(events.filter(x=>x[0]===park).map(x=>x[3]),[half-.049])
    s.stop()
  }
})

test('earth, broken timber and steel contacts stay distinct after a replay seek',()=>{
  const {s,events}=build(),c=s.voices.clips
  const v=new Vehicle(stages[0],cars[0].dynamics)
  const mix=()=>s.update(v,cars[0].sound,2)
  mix()
  for(const [material,which] of [['wood','split'],['earth','earth'],['steel','ring']]){
    events.length=0
    v.elapsed+=.3
    strike(v,{x:.54,y:.46,z:-1.84,nz:1,material,closing:12,delta:8,breakaway:material!=='earth'})
    mix();mix();s.stop();mix()
    const primary=[c.split,c.earth,c.ring]
    assert.deepEqual(events.filter(e=>primary.includes(e[0])).map(e=>e[0]),[c[which]],material)
  }
})

test('countdown and menu keys play directly at the master and respect mute in slow motion',()=>{
  const {s}=build()
  const heard=[]
  s.ctx={...ctx,
    createBufferSource:()=>({connect:g=>g,playbackRate:{value:1},start(t){
      assert.equal(t,undefined)
      heard.push([this.buffer,this.playbackRate.value])
    }}),
    createGain:()=>({gain:{},connect(dest){
      assert.equal(dest,s.master)
      assert.ok(this.gain.value>0)
    }})}
  s.master={};s.settings={roadVolume:0,engineVolume:0,weatherVolume:0}
  s.running=false;s.speed=.25;s.field={source:.25,delay:1.75}
  const keys=['count','green','confirm','release','select','detent','watch']
  for(const key of keys)s.ui(key)
  s.muted=true;s.ui('count')
  s.muted=false;s.level=0;s.ui('confirm')
  s.level=.8;s.ui('unknown')
  assert.deepEqual(heard,keys.map(k=>[s.voices.clips[k],k==='green'?1.28:1]))
  assert.equal(s.running,false)
  assert.doesNotThrow(()=>new Sound().ui('count'))
})

test('tempered panes and loose doors open the cabin to air on the correct side',()=>{
  const {s,sources,events}=build(),v=new Vehicle(stages[2],cars[0].dynamics)
  const {glass,air}=s.voices.clips
  const leaks=()=>sources.filter(a=>a.clip===air).slice(1)
  const step=(cam=0)=>{v.elapsed+=.045;s.update(v,cars[0].sound,cam)}
  v.u=23
  v.condition.screen=1
  v.condition.corners[0].pane=.6
  step()
  assert.equal(leaks().length,0)
  const shut=s.cabin.frequency.value
  v.condition.corners[0].pane=1
  step()
  assert.ok(s.cabin.frequency.value>shut+3000)
  assert.ok(leaks().length===1&&leaks()[0].ch.gain.value>.2)
  assert.equal(leaks()[0].dest,s.weatherBus)
  assert.ok(events.find(e=>e[0]===glass)[4]<0)
  step();step(1)
  assert.equal(leaks()[0].ch.gain.value,0)
  step()
  assert.equal(events.filter(e=>e[0]===glass).length,1)
  v.condition.rightQuarter=.97
  step()
  assert.equal(events.filter(e=>e[0]===glass).length,2)
  assert.ok(events.findLast(e=>e[0]===glass)[4]>0)
  const [l,r]=leaks()
  assert.ok(r.ch.gain.value>0&&r.ch.gain.value<l.ch.gain.value)
  assert.notEqual(l.offset,r.offset)
  v.condition.doors=[null,null,{angle:.66,loose:true,rate:.45},null]
  step()
  assert.ok(r.ch.gain.value>l.ch.gain.value*.65)
  v.elapsed-=.25
  v.condition.rearScreen=1
  step();step()
  assert.equal(events.filter(e=>e[0]===glass).length,2)
  service(v)
  step()
  assert.equal(s.cabin.frequency.value,shut)
  assert.equal(l.ch.gain.value+r.ch.gain.value,0)
})

test('only losing the actual engine cover brightens the inlet',()=>{
  for(const entry of cars){
    const {s}=build(),v=new Vehicle(stages[2],entry.dynamics)
    const update=()=>{v.elapsed+=.05;s.update(v,entry.sound,2);return s.inlet.frequency.value}
    const sealed=update()
    v.condition.missing=entry.rearEngine||entry.engineAt?parts.bonnet:parts.boot
    assert.equal(update(),sealed,entry.id)
    v.condition.missing|=parts.boot|parts.bonnet
    assert.ok(update()>sealed*1.35,entry.id)
  }
})

test('differential load reversal survives repeated frames, without chatter on shifts, seeks or a standstill',()=>{
  const pickup=cars.find(c=>c.dynamics.driven==='4x4')
  const {s,events}=build(),v=new Vehicle(stages[2],pickup.dynamics)
  const {loose,catch:dog}=s.voices.clips
  const take=clip=>events.filter(e=>e[0]===clip)
  v.u=17
  function input(force,dt=.09){
    v.shaftForce=v.spec.mass*force
    v.elapsed+=dt
    s.update(v,pickup.sound,0)
    s.update(v,pickup.sound,0)
  }
  for(const p of [2,.84,.12,-.15,.016,.03,-1])input(p)
  assert.equal(take(loose).length,1)
  assert.equal(take(loose)[0][5],s.engineBus)
  input(1)
  v.clutch=.11
  input(-1)
  v.clutch=0
  input(1);input(-1,-.38)
  assert.equal(take(loose).length,1)
  v.drive.coupled=!v.drive.coupled
  input(.01)
  assert.equal(take(dog).length,1)
  v.u=0;v.drive.coupled=!v.drive.coupled
  input(1)
  for(let i=0;i<12;i++)input(-1)
  assert.equal(take(loose).length,1)
  assert.equal(take(dog).length,1)
})

test('washing in the dry plays one pump then the two softer wetted passes',()=>{
  const {s,events}=build(),v=new Vehicle(stages[2],cars[0].dynamics)
  const {swish,washer}=s.voices.clips
  function update(){s.update(v,cars[0].sound,0)}
  v.wiper.mode=2
  update()
  v.wiper.wash()
  for(let i=0;i<230;i++){v.wiper.step(1/120,0);v.elapsed+=1/120;update()}
  const jets=events.filter(e=>e[0]===washer)
  assert.equal(jets.length,1)
  assert.equal(jets[0][5],s.weatherBus)
  assert.equal(events.filter(e=>e[0]===swish).length,2)
  v.wiper.cycle()
  v.wiper.cycle()
  v.wiper.step(.04,0)
  update()
  const brushes=events.filter(e=>e[0]===swish)
  assert.equal(brushes.length,3)
  assert.ok(brushes[0][1]===brushes[1][1]&&brushes[0][1]<brushes[2][1])
})

test('the recorded engines keep playing when a browser refuses the audio thread',()=>{
  const {s,sources}=build({modelled:false})
  const v=new Vehicle(stages[0],cars[0].dynamics)
  v.recover(300)
  for(let i=0;i<240;i++){
    v.advance({...neutralInput(),gas:1})
    s.update(v,cars[0].sound,i%3)
  }
  assert.ok(s.voices.engine.length>4)
  assert.ok(sources.some(e=>e.dest===s.pipe&&e.ch.gain.value>.01))
})

test('a gamepad can move through the menu before the browser has allowed sound',()=>{
  // The clips can be there first: only a click or a key opens the audio.
  const s=new Sound()
  s.clips={select:{}}
  assert.equal(s.ctx,null)
  assert.doesNotThrow(()=>s.ui('select'))
})
