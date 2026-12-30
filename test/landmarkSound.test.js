import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera} from 'three'
import {LandmarkSound,landmarks,carry,voices} from '../src/landmarkSound.js'
import {sampler} from '../src/takes.js'
import {sites} from '../src/siteCues.js'
import {events} from '../src/eventCues.js'
import {winter} from '../src/winterCues.js'
import {lakeSites} from '../src/lakeCues.js'
import {climbSites} from '../src/climbCues.js'
import {weather} from '../src/rallyCues.js'
import {Workroom} from '../src/workroomSound.js'
import {stages} from '../src/stages.js'
import {battleTracks} from '../src/battle/tracks.js'
import {tramway,carAt} from '../src/world/cableway.js'
import {Sound} from '../src/audio.js'

const takes=Object.fromEntries(Object.entries({...sites,...lakeSites,mast:climbSites.mast,city:climbSites.city,towerBell:winter.towerBell,raven:weather.raven,drip:events.drip,benchwork:events.benchwork}).map(([name,list])=>
  [name,list.map((n,i)=>({buffer:{name,i,duration:n/32000}}))]))
const flat=()=>0
const find=id=>[...stages,...battleTracks].find(t=>t.id===id)

function studio(){
  const started=[],param=value=>({value,setTargetAtTime(x){assert.ok(Number.isFinite(x));this.value=x}})
  const unit=o=>({connect(to){this.out=to;return to},disconnect(){},...o})
  const sound={takes,sampler:sampler(takes,{}),level:1,speed:1,renderTime:0,weatherBus:'weather',settings:{},ctx:{
    createBufferSource(){return unit({playbackRate:param(1),start(at){assert.ok(at>=sound.renderTime);this.at=at;started.push(this)},stop(at){this.ended=at}})},
    createGain:()=>unit({gain:param(1)}),
    createBiquadFilter:()=>unit({frequency:param(1),Q:param(1)}),
    createPanner:()=>unit({positionX:param(0),positionY:param(0),positionZ:param(0)})
  }}
  return {sound,started}
}
// Drive past at a steady speed with the ear on the road, facing ahead.
function drive(track,from,seconds,{speed=22,fps=60,clock=5,rain=0,inside=false}={}){
  const {sound,started}=studio(),marks=new LandmarkSound(),cam=new PerspectiveCamera()
  const course={terrain:flat},heard=[]
  for(let i=0;i<seconds*fps;i++){
    const t=i/fps,s=from+speed*t,p=track.sample(s)
    cam.position.set(p.x,p.y+1.2,p.z);cam.rotation.y=-p.heading;cam.updateMatrixWorld(true)
    sound.renderTime=t
    const before=started.length
    marks.update(sound,{track,course,s,elapsed:clock+t,soundSeed:9,climate:{rain},cover:0},cam,inside)
    for(const node of started.slice(before)){
      const gain=node.out.out
      heard.push({name:node.buffer.name,i:node.buffer.i,at:t,gain:gain.gain.value,x:gain.out.positionX.value,loop:node.loop,node,s})
    }
  }
  return {heard,marks,started}
}

test('every landmark kind has a voice and a recording, and each place stands in the scenery',()=>{
  const expected={apuseni:['church','dog','flock','crow','herd'],santa:['dog','saw'],balea:['tram'],transalpina:['flock','herd'],
    dobrogea:['dog','flock'],brasov:['hammer','furnace'],berca:['jack'],sighisoara:['towerBell','raven','dog'],vidraru:['outlet','drip'],costila:['tram','mast'],poiana:['cathedral','city','dog','crow']}
  for(const track of [...stages,...battleTracks]){
    const list=landmarks(track,flat),kinds=new Set(list.map(p=>p.kind))
    for(const kind of expected[track.id]||[])assert.ok(kinds.has(kind),track.id+' '+kind)
    assert.equal(list.filter(p=>p.kind==='roar').length,2)
    for(const p of list){
      assert.ok([p.x,p.y,p.z].every(Number.isFinite))
      if(!['church','herd'].includes(p.kind))assert.ok(voices[p.kind])
      if(p.kind==='dog')assert.ok(takes[p.voice])
      else if(p.kind==='herd')assert.ok(takes.moo&&takes.clonk&&voices.moo&&voices.clonk)
      else if(p.kind==='cathedral')assert.ok(takes.knell)
      else if(!['church','roar'].includes(p.kind))assert.ok(takes[p.kind],p.kind)
    }
  }
})

test('sound falls off with distance, loses its top end and is quieter behind glass',()=>{
  for(const kind in voices){
    let last=carry(kind,5,false)
    for(const d of [15,40,90,200]){
      const next=carry(kind,d,false)
      assert.ok(next.gain<last.gain&&next.hz<last.hz)
      last=next
    }
    assert.ok(carry(kind,40,true).gain<carry(kind,40,false).gain)
  }
})

test('the church bell tolls from its own side of the road and a farm dog answers the car',()=>{
  const {heard}=drive(find('apuseni'),40,14)
  const bells=heard.filter(h=>h.name==='toll'),dogs=heard.filter(h=>h.name.startsWith('dog'))
  assert.ok(bells.length>=4&&bells.length<=6)
  assert.ok(heard.some(h=>h.name==='knell'))
  // It stands 25 m to the left at 176 m and must be left when alongside.
  const near=bells.reduce((a,b)=>Math.abs(b.s-176)<Math.abs(a.s-176)?b:a)
  assert.ok(near.x<-.45,near.x)
  assert.ok(near.gain>bells[0].gain)
  assert.ok(dogs.length>1)
})

test('calls have a fixed place in time, so a replay at another frame rate hears the same ones',()=>{
  for(const [id,from] of [['apuseni',60],['dobrogea',2690],['brasov',60]]){
    const list=fps=>drive(find(id),from,12,{fps}).heard.filter(h=>!h.loop)
    const a=list(60),b=list(30)
    assert.ok(a.length>3,id)
    assert.deepEqual(a.map(h=>h.name+h.i),b.map(h=>h.name+h.i))
    a.forEach((h,i)=>assert.ok(Math.abs(h.node.at-b[i].node.at)<.09))
  }
})

test('at most four machines run at once and those left behind are stopped',()=>{
  const {marks,started}=drive(find('berca'),0,40,{speed:28})
  assert.ok(marks.loops.size<=6)
  const loops=started.filter(n=>n.loop)
  assert.ok(loops.length>4)
  assert.ok(loops.filter(n=>n.ended===undefined).length<=6)
  marks.clear(41)
  assert.equal(marks.loops.size,0)
  assert.ok(started.filter(n=>n.loop).every(n=>n.ended!==undefined))
})

test('the finish crowd rises once, from both verges, as the car reaches the line',()=>{
  const track=find('bicaz')
  const {heard}=drive(track,track.length-60,5)
  const crowd=heard.filter(h=>h.name.startsWith('roar'))
  assert.deepEqual(crowd.map(h=>h.name).sort(),['roarL','roarR'])
  assert.ok(crowd.find(h=>h.name==='roarL').x<0&&crowd.find(h=>h.name==='roarR').x>0)
  assert.ok(!drive(track,200,5).heard.some(h=>h.name.startsWith('roar')))
})

test('the cable car is heard from the cabin the driver sees and knocks at its pylons',()=>{
  const track=find('balea'),line=tramway(flat)
  const at=carAt(1,60),p=line.at(at,line.height(at),3.5)
  const {sound,started}=studio(),marks=new LandmarkSound(),cam=new PerspectiveCamera()
  let nearest=0
  for(let i=0;i<60*80;i++){
    const t=60+i/60
    cam.position.set(p.x+20,p.y-20,p.z);cam.updateMatrixWorld(true)
    sound.renderTime=i/60
    marks.update(sound,{track,course:marks.course??{terrain:flat},s:100,elapsed:t,soundSeed:2,cover:0},cam,false)
    if(!i){
      const car=marks.places.find(o=>o.kind==='tram'&&o.sign===1)
      nearest=Math.hypot(car.x-p.x,car.y-p.y,car.z-p.z)
    }
  }
  assert.ok(nearest<.01)
  assert.ok(started.some(n=>n.buffer.name==='tram'))
  assert.ok(started.some(n=>n.buffer.name==='pylon'))
})

test('nothing sounds without the recordings, and the garage room starts once and stops',()=>{
  const {sound,started}=studio(),marks=new LandmarkSound()
  sound.takes=null
  marks.update(sound,{track:find('apuseni'),course:{terrain:flat},s:100,elapsed:3},new PerspectiveCamera(),false)
  assert.equal(started.length,0)
  const s=new Sound(),nodes=[]
  s.shop={places:{workroom:[[{duration:3},{duration:3}]]}}
  const p=()=>({value:0,setTargetAtTime(x){this.value=x}})
  s.room(true)
  assert.ok(!s.shed)
  s.master={}
  s.ctx={currentTime:4,createGain:()=>({gain:p(),connect(){}}),createStereoPanner:()=>({pan:p(),connect(to){return to}}),
    createBufferSource(){const n={connect:to=>to,start(at){n.at=at},stop(at){n.end=at}};nodes.push(n);return n}}
  s.room(true);s.room(true)
  assert.equal(nodes.length,2)
  assert.equal(nodes[0].at,nodes[1].at)
  s.room(false);s.room(false)
  assert.ok(nodes.every(n=>n.end>4))
})

test('water falls inside the galleries and tunnels and nowhere else',()=>{
  for(const track of [...stages,...battleTracks]){
    const drips=landmarks(track,flat).filter(p=>p.kind==='drip')
    const covered=[...track.gallery?[track.gallery]:[],...(track.tunnels||[]).map(t=>[t.from,t.to])]
    for(const [a,b] of covered)assert.ok(drips.filter(p=>p.s>a&&p.s<b).length>2,track.id)
    for(const p of drips)assert.ok(covered.some(([a,b])=>p.s>a&&p.s<b),track.id)
  }
  const track=find('balea'),{heard}=drive(track,track.gallery[0]+20,12,{speed:1})
  const drops=heard.filter(a=>a.name==='drip')
  assert.ok(drops.length>8,String(drops.length))
  assert.ok(drops.some(a=>a.x<-.1)&&drops.some(a=>a.x>.1))
})

test('the mechanic works at one bench at a time and the benches stay put as the camera turns',()=>{
  const {sound,started}=studio(),cam=new PerspectiveCamera()
  sound.ctx.currentTime=0
  const room=new Workroom(sound,'garage'),heard=[]
  cam.position.set(0,1.3,6);cam.updateMatrixWorld(true)
  for(let t=0;t<120;t+=1/30){
    sound.ctx.currentTime=sound.renderTime=t
    const n=started.length
    room.update(sound,cam)
    if(started.length>n)heard.push({t,i:started.at(-1).buffer.i,x:room.point.node.positionX.value})
  }
  assert.ok(heard.length>14&&heard.length<34,String(heard.length))
  assert.ok(new Set(heard.map(a=>a.i)).size>6)
  assert.ok(new Set(heard.map(a=>a.x.toFixed(2))).size>=3)
  const x=room.point.node.positionX.value
  cam.position.set(0,1.3,-6);cam.rotation.y=Math.PI;cam.updateMatrixWorld(true)
  room.next=1e9;room.update(sound,cam)
  assert.ok(Math.sign(room.point.node.positionX.value)===-Math.sign(x))
})
