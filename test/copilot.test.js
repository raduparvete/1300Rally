import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {stages} from '../src/stages.js'
import {cars} from '../src/cars/index.js'
import {Vehicle,neutralInput} from '../src/physics.js'
import {raceWeather,forecastLabel} from '../src/forecast.js'
import {strike,service,legReport,enterLeg} from '../src/damage.js'
import {lines,voiceRate} from '../src/copilotCues.js'
import {layout,assemble,callLength,spoken,radioRate,lead,trail,Radio} from '../src/copilotRadio.js'
import {cornerLine,linkedLine,distanceLine,roadCalls,startLine,guarded} from '../src/copilotRoad.js'
import {faults,covers,endingLine} from '../src/copilotCar.js'
import {Copilot} from '../src/copilot.js'
import {driverInput} from '../tools/pilot.js'

const saloon=cars.find(c=>c.id==='1300-17'),stage=id=>stages.find(t=>t.id===id)
const corner=/^(now)?(left|right)[1-6H]/i,known=id=>assert.ok(lines[id],'No line '+id)
// A radio that writes everything down.
function crew(track,{car=saloon,dynamic=false,spec=car.dynamics,heard=true}={}){
  const v=new Vehicle(track,spec,raceWeather(track,dynamic),null,car.livery),log=[]
  const radio={heard,quieted:0,quiet(){this.quieted++},play(ids,turn,options={}){
    if(!this.heard)return false
    ids.forEach(known)
    log.push({ids,at:c.clock,s:v.s,...options});return true
  }}
  const c=new Copilot(radio,()=>.3)
  c.ride(v)
  return {v,c,log,radio,said:()=>log.flatMap(l=>l.ids),
    wait(seconds){for(let t=0;t<seconds;t+=1/60)c.drive(v,1/60)}}
}
// Parked on a straight with nothing to read.
function parked(options){
  const track={...stage('apuseni'),notes:[],potholes:[]}
  return crew(track,options)
}

test('no line names a stage or a place, and the pack holds them all',()=>{
  const common=['raliul','munții','cheile','county','mountains','carpathians','eastern','drumul']
  const names=stages.flatMap(t=>[t.name,t.sign??'',t.region].flatMap(n=>n.toLowerCase().split(/[^\p{L}]+/u))).filter(n=>n.length>4&&!common.includes(n))
  assert.ok(names.length>12)
  for(const [id,[text,...takes]] of Object.entries(lines)){
    assert.ok(takes.length>=2,id)
    for(const n of takes)assert.ok(n>.3*voiceRate&&n<4.2*voiceRate,id)
    for(const name of names)assert.ok(!text.toLowerCase().includes(name),text)
  }
  const file=new URL('../public/audio/copilot.webm',import.meta.url),head=readFileSync(file)
  assert.ok(head.includes('A_OPUS'))
  const opus=head.indexOf('OpusHead')
  assert.equal(head[opus+9],1)
  assert.equal(head.readUInt32LE(opus+12),48000)
  assert.ok(existsSync(new URL('../masters/audio/copilot.flac',import.meta.url)))
  const flac=readFileSync(new URL('../masters/audio/copilot.flac',import.meta.url)).readBigUInt64BE(18)
  assert.equal(Number(flac>>44n),voiceRate)
  assert.equal(Number(flac&0xfffffffffn),Object.values(lines).flatMap(l=>l.slice(1)).reduce((a,b)=>a+b))
})

test('every corner a stage can hold has a line, alone and linked',()=>{
  for(const dir of ['left','right'])for(let severity=1;severity<=6;severity++)for(const modifier of ['','Tightens','Opens'])
    for(const hairpin of severity===1?[false,true]:[false])for(const len of [40,130]){
      const n={dir,severity,modifier,hairpin,len}
      known(cornerLine(n));linkedLine(n).forEach(known)
      assert.equal(/Long$/.test(cornerLine(n)),len===130&&!modifier&&!hairpin&&severity>2)
    }
  for(let m=30;m<400;m++)known(distanceLine(m))
  assert.equal(distanceLine(34),'in30');assert.equal(distanceLine(86),'in80');assert.equal(distanceLine(260),'in300')
  for(const f of faults)for(const car of cars)for(const id of typeof f.ids==='function'?f.ids({spec:car.dynamics}):f.ids)known(id)
  for(const [key,list] of Object.entries(covers))for(const k of [key,...list])assert.ok(faults.some(f=>f.key===k),k)
})

test('the start line follows from the road and the weather',()=>{
  const now=id=>startLine(stage(id),raceWeather(stage(id)),'')
  assert.deepEqual(stages.map(t=>now(t.id)),['startWetClimb','startWetGravel','startDryTarmac','startDownhill','startWindyGravel','startFog','startSnow','startWetClimb','startWindyGravel',null])
  for(const t of stages){
    const line=startLine(t,raceWeather(t,true),forecastLabel(t))
    if(line)known(line)
    for(const call of roadCalls(t))known(call.id)
  }
  const plain={...stage('apuseni'),surface:'mixed'}
  assert.equal(startLine(plain,raceWeather(stage('apuseni'))),null)
  // Four seconds are all there is before the countdown.
  for(const id of Object.keys(lines).filter(id=>/^(start|ready)/.test(id)))assert.ok(callLength([id])<=4,id)
  for(const id of ['count3','count2','count1'])assert.ok(callLength([id])<=1.02,id)
})

test('one transmission joins its lines without a gap or a jump in level',()=>{
  const map=layout(),pcm=new Int16Array(map.length).fill(3000)
  const ids=['in80','left4','now','right2Tightens'],out=assemble(pcm,ids,()=>0)
  assert.ok(Math.abs(out.length/radioRate-callLength(ids))<.12)
  const inner=out.subarray(200,out.length-3000)
  // The open microphones cross over at equal power.
  for(const x of inner)assert.ok(x>.09&&x<.135,x)
  assert.ok(out[0]===0)
  assert.ok(spoken('left4')*radioRate>=lead+trail)
})

test('all corners of all stages are read in time, and nothing talks over them',()=>{
  for(const track of [stage('balea'),stage('dobrogea'),stage('santa')]){
    const {v,c,log}=crew(track),entry=[]
    c.count(0)
    for(let i=0;i<120*330&&!v.finished;i++){
      v.advance(driverInput(v,26),{transmission:'automatic',sensitivity:1})
      if(i%2)c.drive(v,1/60)
      track.notes.forEach((n,k)=>{if(v.s>=n.s)entry[k]??=c.clock})
    }
    assert.ok(v.finished)
    const calls=log.filter(l=>l.ids.some(id=>corner.test(id)))
    let k=0
    for(const {ids,at} of calls)ids.forEach((id,i)=>{
      if(!corner.test(id)&&id!=='now')return
      if(id==='now')return
      const n=track.notes[k++],plain=cornerLine(n)
      assert.ok(id===plain||id.toLowerCase()==='now'+plain.toLowerCase(),track.id+' '+id+' for '+plain)
      assert.ok(at+callLength(ids.slice(0,i+1))<entry[k-1]+.4,`${track.id} ${plain} is late`)
    })
    assert.equal(k,track.notes.length,track.id)
    // Every transmission waits for the last one.
    for(let i=1;i<log.length;i++)assert.ok(log[i].at>=log[i-1].at+callLength(log[i-1].ids)-.05,log[i-1].ids+' / '+log[i].ids)
    assert.ok(log.some(l=>l.ids.includes('lastCorner')),track.id)
  }
})

test('a corner takes a distance, a link or a warning according to the road',()=>{
  const note=(s,more)=>({s,len:40,apex:0,modifier:'',dir:'left',hairpin:false,severity:3,radius:40,...more})
  const track={...stage('apuseni'),potholes:[{s:470,d:1.6,a:.4,b:.4,depth:.09}],
    notes:[note(100),note(158,{dir:'right',severity:4}),note(270,{severity:2}),note(450,{dir:'right',severity:5})]}
  assert.ok(guarded(track,track.notes[3])&&!guarded(track,track.notes[2]))
  const t=crew(track),{v,c}=t
  v.s=36;v.u=20
  for(;v.s<460;v.s+=20/60)c.drive(v,1/60)
  assert.deepEqual(t.log.map(l=>l.ids.join(' ')).filter(x=>/left|right/i.test(x)),
    ['left3 nowRight4','in70 left2','in120 right5 dontCut lastCorner'])
})

test('a fault is told once, and with other words when it comes back',()=>{
  const {v,c,said,wait}=parked()
  wait(2)
  assert.deepEqual(said(),[])
  v.condition.corners[2].puncture=.4;v.condition.corners[2].air=.3
  wait(20)
  assert.equal(said().length,1)
  const [first]=said()
  assert.match(first,/^flat2[ab]$/)
  service(v);c.repaired()
  wait(45)
  assert.equal(said().filter(id=>/^flat/.test(id)).length,1)
  v.condition.corners[2].air=.3
  wait(10)
  assert.deepEqual(said().filter(id=>id!=='repaired'&&!id.startsWith('fine')),[first,first==='flat2a'?'flat2b':'flat2a'])
})

test('a big fault goes first and covers the small ones',()=>{
  const {v,said,wait}=parked()
  Object.assign(v.condition,{lamps:3,screen:.7,latch:.5,pressure:.1})
  wait(30)
  assert.deepEqual(said().slice(0,1),['oilLow2'])
  assert.deepEqual(said().filter(id=>!id.startsWith('fine')).sort(),['bonnetLoose','glassBroken','lampsOut','oilLow2'])
})

test('damage brought from the last stage is one line at the start, not a list',()=>{
  const old=crew(stage('apuseni'))
  strike(old.v,{x:.5,y:.5,z:-1.9,nz:1,closing:11,delta:8,material:'rock'})
  assert.ok(old.v.condition.lamps)
  const t=crew(stage('apuseni'))
  enterLeg(t.v,legReport(old.v));t.c.ride(t.v)
  assert.equal(t.c.begin(true),true)
  assert.deepEqual(t.said(),['startDamaged'])
  t.wait(12)
  assert.ok(!t.said().some(id=>/lamp|glass|bonnet/.test(id)))
})

test('a hard blow is worth a word only if it broke nothing new',()=>{
  const {v,said,wait}=parked()
  const hit=(delta,id)=>{v.condition.serial=id;v.condition.events=Object.freeze([{id,delta,closing:delta,at:v.elapsed,breakaway:false}])}
  hit(1.4,1);wait(6)
  assert.deepEqual(said(),['touch'])
  hit(1.4,2);wait(6)
  assert.equal(said().length,1,'light touches are not repeated')
  hit(4,3);wait(6)
  assert.match(said()[1],/^knock/)
  hit(5,4);v.condition.lamps=1;wait(9)
  assert.deepEqual(said().slice(2),['lampLeft'])
})

test('leaving the road, rolling over and coming back',()=>{
  const {v,c,log,said,wait}=parked()
  v.excursion={rotation:{x:0,y:0,z:1,w:0}}
  wait(8)
  assert.deepEqual(said(),['off1','rolled'])
  assert.equal(log[0].cut,true)
  v.excursion=null
  wait(.5)
  assert.equal(said()[2],'upright')
  c.hold();wait(5);c.recovered();wait(5)
  assert.match(said()[3],/^recovered/)
})

test('back on the road just before a corner, no word is cut short',()=>{
  const {v,c,log,said,wait}=crew(stage('apuseni')),n=v.track.notes[3]
  v.s=n.s-6;v.u=0
  c.recovered();wait(6)
  assert.match(said()[0],/^recovered/)
  assert.match(said()[1],corner)
  assert.ok(log[1].at>=callLength(log[0].ids))
  // After service the corner goes first.
  c.hold();log.length=0;c.corner=0
  v.s=n.s-60;v.u=15
  c.repaired();wait(8)
  assert.match(log[0].ids.join(),/left|right/i)
  assert.deepEqual(log[1].ids,['repaired'])
})

test('retiring interrupts everything, and is said once',()=>{
  for(const failure of ['Driveshaft broken','Collapsed front left suspension','Engine block damaged','Transmission failure','Roof structure collapsed',
    'Engine seized · oil starvation','Engine seized · overheating','Engine flooded · water in intake','Chassis buckled']){
    const {v,log,said,wait}=parked()
    v.condition.lamps=3
    wait(1)
    v.condition.failure=failure
    wait(30)
    known(endingLine(failure))
    const [end,stop]=log.slice(-2)
    assert.deepEqual([end.ids,end.cut],[[endingLine(failure)],true])
    assert.ok(/^stop/.test(stop.ids[0])&&stop.after>0)
    assert.equal(said().filter(id=>/^out/.test(id)).length,1)
  }
})

test('a pause brings back the corner it cut off',()=>{
  const t=crew(stage('apuseni')),{v,c}=t
  v.s=30;v.u=12
  t.wait(.5)
  assert.match(t.said().at(-1),corner)
  const count=t.log.length
  c.hold()
  t.wait(.5)
  assert.equal(t.log.length,count+1)
  assert.deepEqual(t.log.at(-1).ids,t.log.at(-2).ids)
  t.wait(5)
  c.hold();t.wait(1)
  assert.equal(t.log.length,count+1,'what was heard to the end is not repeated')
})

test('split times, records and the end of the rally',()=>{
  const {v,c,said,wait,log}=parked()
  c.split(0,60,0);wait(5);c.split(1,130,140);wait(5);c.split(1,130,120);wait(5)
  assert.equal(said()[0],'split1');assert.match(said()[1],/^ahead/);assert.match(said()[2],/^behind/)
  const end=score=>{c.finished(score);return said().at(-1)}
  assert.match(end({best:true,previous:null}),/^finish[12]$/)
  assert.match(end({best:true,previous:{time:1}}),/^finishBest/)
  v.penalty=5
  assert.equal(end({best:false}),'finishPenalty')
  assert.match(end({best:true,previous:{time:1}}),/^finishBest/)
  v.penalty=0;v.condition.motor=.5
  assert.equal(end({best:false}),'finishDamaged')
  assert.equal(end({best:false,complete:true}),'rallyOver')
  assert.ok(log.at(-1).after>0)
})

test('changing weather is told as it changes, not at the start',()=>{
  const {v,c,said,wait}=parked({dynamic:true})
  const sky=more=>Object.assign(v.climate,more)
  sky({rain:0,fogBank:0,wetness:.1,snow:0});c.ride(v);wait(3)
  assert.deepEqual(said(),[])
  sky({rain:.3});wait(4)
  assert.deepEqual(said(),['rainStarts'])
  sky({rain:.9,wetness:.9});wait(15)
  assert.equal(said()[1],'rainHeavy')
  sky({rain:0});wait(16)
  assert.equal(said()[2],'rainStops')
  sky({wetness:.5});wait(20)
  assert.equal(said()[3],'drying')
  // It rains already as the car comes to the start: no news.
  const wet=parked({dynamic:true})
  Object.assign(wet.v.climate,{rain:.9,wetness:.9});wet.c.ride(wet.v);wet.wait(8)
  assert.deepEqual(wet.said(),[])
})

test('hot brakes and the wrong tyres',()=>{
  const {v,said,wait}=parked()
  v.tyres[0].fade=.1;wait(4)
  v.tyres[0].fade=.25;wait(4)
  assert.deepEqual(said(),['brakesHot1','brakesHot2'])
  const winter=crew(stage('sighisoara'),{spec:{...saloon.dynamics,tyreSet:'road'}})
  winter.v.s=-3;winter.wait(20)
  assert.ok(winter.said().includes('roadTyresOnSnow'))
})

test('the loudspeaker obeys mute, volume and the switch, and needs its recordings',async()=>{
  const made=[],param=v=>({value:v,setTargetAtTime(x){this.value=x}})
  const node=more=>({connect:n=>n,disconnect(){},gain:param(1),frequency:param(0),Q:param(0),...more})
  const ctx={currentTime:5,createGain:()=>node(),createBiquadFilter:()=>node(),createWaveShaper:()=>node(),
    createBuffer:(c,n,rate)=>({duration:n/rate,getChannelData:()=>new Float32Array(n)}),
    createBufferSource(){const s=node({start(t){s.at=t},stop(t){s.over=t}});made.push(s);return s}}
  const sound={ctx,master:node(),muted:false,level:.7},radio=new Radio(sound),turn=()=>0
  assert.equal(radio.heard,false)
  assert.equal(radio.play(['left3'],turn),false)
  radio.tape=new Int16Array(layout().length)
  assert.ok(radio.play(['left3'],turn))
  assert.ok(radio.play(['finish1'],turn,{after:.5}))
  assert.ok(Math.abs(made[1].at-5-made[0].buffer.duration-.5)<1e-6)
  assert.ok(radio.play(['off1'],turn,{cut:true}))
  assert.ok(made[0].over<5.1&&made[1].over<5.1&&made[2].at===5)
  sound.muted=true;assert.equal(radio.heard,false);sound.muted=false
  radio.set({copilot:true,copilotVolume:0});assert.equal(radio.heard,false)
  radio.set({copilot:false,copilotVolume:1});assert.equal(radio.heard,false);assert.ok(made[2].over)
  radio.set({copilot:true,copilotVolume:.5});assert.equal(radio.heard,true)
  radio.drop();assert.equal(radio.heard,false)
})
