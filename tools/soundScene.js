// A scripted passage for tools/soundRig.mjs. It runs the 120 Hz vehicle, the
// real stage course and the game mixer, without opening the 3D renderer.
import * as T from 'three'
import {Sound} from '/src/audio.js'
import {Radio} from '/src/copilotRadio.js'
import {Copilot} from '/src/copilot.js'
import {Vehicle,neutralInput,stepSize} from '/src/physics.js'
import {cars} from '/src/cars/index.js'
import {stages} from '/src/stages.js'
import {battleTracks} from '/src/battle/tracks.js'
import {battleCars} from '/src/battle/cars.js'
import {BattleRace} from '/src/battle/race.js'
import {FieldAudio} from '/src/battle/sound.js'
import {Course} from '/src/scenery.js'
import {localWeather} from '/src/climate.js'
import {placeCar} from '/src/photography.js'
import {makeGround} from '/src/world/terrain.js'
import {loadRange,rangeSampler,mountainSampler} from '/src/world/relief.js'
import {Details,random} from '/src/world/core.js'
import {forestBeds} from '/src/world/woodland.js'
import {readCrowns} from '/src/world/conifers.js'
import {readWater} from '/src/world/vidraru/water.js'
import {readRocks} from '/src/world/bucegi/rocks.js'
import {readTown} from '/src/world/sighisoara/town.js'
import {readStones,makeStone} from '/src/world/stone.js'
import {makeRoadside} from '/src/world/roadside.js'
import {crowdPlan} from '/src/spectators.js'
import {Workshop} from '/src/workshop.js'
import {driverInput} from './pilot.js'

// Nobody looks at this world, so leave the pictures on the shelf.
const blind=new T.LoadingManager()
blind.setURLModifier(()=>'data:,')
const file=async name=>(await fetch('/topography/'+name+'.bin')).arrayBuffer()
async function world(track){
  const id=track.id,alpine=id==='balea',forest=id==='santa'
  // The winter stage reads its own survey and the mapped town.
  const survey=track.winter?await loadRange(track):!forest&&!track.circuit?rangeSampler(await file(id),track.startAltitude):null
  if(survey&&!track.winter)survey.land=new Uint8Array(await file(id+'-land'))
  if(track.dam)survey.water=readWater(await (await fetch('/topography/vidraru-water.json')).arrayBuffer())
  if(alpine)survey.incise=mountainSampler(await file(id+'-relief'))
  if(id==='costila')survey.rocks=readRocks(await file('costila-rocks'))
  if(id==='poiana')survey.town=readTown(await (await fetch('/topography/poiana-town.json')).arrayBuffer())
  const trees=readCrowns(await file('crowns'),await file('stand'))
  const w={track,survey,alpine,forest,gorge:id==='bicaz',lush:id==='bicaz'||!!track.dam,dam:track.dam,bucegi:id==='costila',poiana:id==='poiana',steppe:id==='dobrogea',gravel:track.surface==='gravel',trees,
    group:new T.Group(),climate:localWeather(track),put:m=>w.group.add(m),buildings:[],sightLines:[],cables:{run(){}},
    rand:random(track.length+961),texture:()=>new T.Texture(),lampUniforms:{rainClock:{value:0}},loader:blind}
  makeGround(w)
  w.course=new Course(w.ground,w.creek)
  w.details=new Details(w)
  w.stones=readStones(await file('stone'));w.yards=readStones(await file('yard'))
  makeRoadside(w);makeStone(w)
  w.beds=forestBeds(w).beds
  w.details.finish()
  return w
}

const eyes=[[-.34,1.245,.04],[0,1.14,-.715]]
export async function render({stage='apuseni',car='1300-17',from=120,seconds=12,mode=0,target=24,
  script=[],settings={},wet=null,solo=null,bench=null,mic=null,volume=.7,rate=48000,fps=60,yaw=0,probe=false,crowd=false,glass=[],touch=null,burst=null,hurt=null,tyres=null,offset=null,rolling=0,clock=0,land=[],drop=null,log=null,battle=null,alone=false,copilot=false,beacon=false,dry=false}={}){
  if(probe)return directions({stage,car,mode,settings,rate,yaw})
  const setup=cars.find(c=>c.id===car)
  const ctx=new OfflineAudioContext(2,Math.round(seconds*rate),rate)
  // Without rooms and landscapes, to hear or measure what their echo adds.
  if(dry)Object.defineProperty(ctx,'createConvolver',{value:undefined})
  const sound=new Sound()
  sound.set(false,volume,{output:'Headphones Pro',engineVolume:1,roadVolume:1,roadDetail:1,underbodyVolume:1,weatherVolume:1,...settings})
  await sound.load(bench?{id:'workshop'}:[...stages,...battleTracks].find(s=>s.id===stage),setup.sound)
  if(drop){
    // Loops begin as soon as the sound unlocks, so silence those first.
    const loop=sound.loop.bind(sound)
    sound.loop=(buffer,...rest)=>loop(drop.some(name=>sound.takes?.[name]?.some(t=>t.buffer===buffer))?ctx.createBuffer(1,rate,rate):buffer,...rest)
  }
  await sound.unlock(ctx)
  const ready=performance.now()+1500
  const notes=[]
  // Leave named one-shots out, to hear or measure what they add.
  if(drop&&sound.sampler){
    const {pick,replace}=sound.sampler
    const out=new Set(drop.flatMap(name=>sound.takes[name]?.map(t=>t.buffer)??sound.takes.places[name]?.flat()??[]))
    sound.sampler.pick=(name,seed)=>{const clip=pick(name,seed);return out.has(clip)?undefined:clip}
    const hit=sound.hit.bind(sound)
    sound.hit=(buffer,...rest)=>{if(!out.has(buffer))hit(buffer,...rest)}
    const quiet=ctx.createBuffer(1,64,rate)
    sound.sampler.replace=(clip,seed)=>{const found=replace(clip,seed);return out.has(found)?quiet:found}
  }
  if(drop?.includes('landmarks'))sound.landmarks={update(){},clear(){}}
  if(log){
    const pick=sound.sampler.pick
    sound.sampler.pick=(name,seed)=>{if(log.includes(name))notes.push(name+'@'+sound.renderTime.toFixed(2));return pick(name,seed)}
  }
  if(solo)for(const name of ['engine','road','weather','frame'])if(!solo.includes(name))sound[name+'Bus'].gain.value=0
  const at=t=>script.findLast(k=>t>=k.t)??{}
  if(bench){
    const shop=new Workshop(setup)
    shop.v.soundSeed=41
    for(let i=0;i<seconds*fps;i++){
      sound.renderTime=i/fps
      shop.update({...neutralInput(),...at(i/fps)},1/fps)
      sound.update(shop.v,setup.sound,'engine')
      if(!(i%fps))notes.push(Math.round(shop.v.rpm))
    }
  }else{
    const track=[...stages,...battleTracks].find(s=>s.id===stage),w=await world(track)
    if(crowd)w.course.crowd=crowdPlan(track,w.course)
    const climate=wet==null?w.climate:{...w.climate,wetness:wet,rain:wet}
    // A whole Battle: six cars, all driven by the game's own drivers.
    const race=battle==null?null:new BattleRace({track,car:battleCars[battle],course:w.course,climate})
    const field=race&&new FieldAudio(),sources=race?race.player.car.sound:setup.sound
    const v=race?race.player.vehicle:new Vehicle(track,tyres?{...setup.dynamics,tyreSet:tyres}:setup.dynamics,climate,w.course,beacon?setup.liveries[0]:null)
    if(beacon)v.beacon=true
    v.soundSeed=41
    if(!race)v.recover(from)
    if(offset!=null)v.offset=offset
    if(clock)v.wiper.clock=clock
    // Join the road already moving, for a place that is hard to start from.
    if(rolling){
      Object.assign(v,{u:rolling,gear:rolling>14?3:rolling>7?2:1})
      for(const t of v.tyres)t.speed=rolling
    }
    for(const i of glass)v.condition.corners[i].pane=1
    const root=new T.Group(),cam=new T.PerspectiveCamera(60,16/9)
    const view={ext:{root},cam,world:w,car:setup}
    const rivals=race?.entries.slice(1).map(()=>({root:new T.Group()}))
    if(race)view.pack={race,rivals}
    const forward=new T.Vector3()
    // The co-driver as in the game, reading the road from here on.
    const crew=copilot&&new Copilot(new Radio(sound),()=>.3)
    if(crew){
      crew.radio.set(settings)
      await crew.radio.load()
      const play=crew.radio.play.bind(crew.radio)
      crew.radio.play=(ids,...rest)=>{notes.push(ids.join(' ')+'@'+sound.renderTime.toFixed(2));return play(ids,...rest)}
      crew.ride(v)
    }
    const steps=Math.round(1/(fps*stepSize))
    for(let i=0;i<seconds*fps;i++){
      const t=i/fps,key=at(t)
      for(let j=0;j<steps;j++){
        if(race){race.step({});continue}
        const input=driverInput(v,key.target??target)
        for(const k of ['gas','brake','turn','hand','shift'])if(key[k]!=null)input[k]=key[k]
        v.advance(input,{transmission:key.manual?'manual':'auto'})
      }
      if(hurt&&i===Math.round(hurt.at*fps))Object.assign(v.condition,hurt.state)
      for(const [when,force] of land)for(const rear of [0,1])if(i===Math.round((when+rear*.1)*fps))v.roadContacts?.add(v.elapsed,'landing',0,!rear,force)
      if(burst&&t>=burst.at)v.condition.corners[burst.wheel].puncture=burst.hole??1
      if(touch&&t>=(touch.from??0)&&t<(touch.to??seconds))Object.assign(v,{scrape:.7,contactSurface:'steel',hitSide:1},touch)
      placeCar(root,v)
      rivals?.forEach((car,n)=>placeCar(car.root,race.entries[n+1].vehicle))
      root.updateMatrixWorld(true)
      forward.set(0,0,-1).applyQuaternion(root.quaternion)
      if(mode<2){
        cam.position.set(...eyes[mode]).applyMatrix4(root.matrixWorld)
        cam.quaternion.copy(root.quaternion)
        if(yaw)cam.rotateY(yaw)
      }else{
        cam.position.copy(root.position).addScaledVector(forward,-6.8);cam.position.y+=1.8
        cam.lookAt(root.position.x,root.position.y+.8,root.position.z)
      }
      cam.updateMatrixWorld(true)
      sound.renderTime=t
      sound.update(v,sources,mode,mic,1,view)
      crew&&crew.drive(v,1/fps)
      if(!alone)field?.update(sound,view,mode===0)
      if(!(i%fps))notes.push(Math.round(v.rpm)+'/'+Math.round(v.speed)+'g'+v.gear+(hurt?' b'+v.condition.bearings.toFixed(2)+v.condition.failure:''))
    }
  }
  // See clip.js: the ear measurements must be in before rendering starts.
  const early=ready-performance.now()
  if(early>0)await new Promise(done=>setTimeout(done,early))
  const out=await ctx.startRendering()
  return {wav:encode(out),note:notes.join(' ')}
}

// Plays the same short burst from every emitter around a parked car and
// reports what reaches each ear: level difference and arrival difference.
async function directions({stage,car,mode,settings,rate,yaw}){
  const setup=cars.find(c=>c.id===car),track=stages.find(s=>s.id===stage)
  const names=['wheel LF','wheel LR','wheel RF','wheel RR','inlet','pipe','shift','block','dash']
  const gap=.4,ctx=new OfflineAudioContext(2,Math.round((names.length*gap+.5)*rate),rate)
  const sound=new Sound()
  sound.set(false,.7,{output:'Headphones Pro',engineVolume:1,roadVolume:1,weatherVolume:1,...settings})
  await sound.load(track)
  await sound.unlock(ctx)
  const v=new Vehicle(track,setup.dynamics,localWeather(track),null)
  v.recover(200)
  const root=new T.Group(),cam=new T.PerspectiveCamera(60,16/9)
  placeCar(root,v);root.updateMatrixWorld(true)
  cam.position.set(...(mode<2?eyes[mode]:[0,2.6,6.8])).applyMatrix4(root.matrixWorld)
  cam.quaternion.copy(root.quaternion);cam.rotateY(yaw);cam.updateMatrixWorld(true)
  sound.bus.gain.value=1
  const set=(p,x)=>{p.value=x}
  // Two passes: the first builds the rooms, which are silenced here so that
  // only the direct path is measured.
  for(let i=0;i<2;i++)sound.space.update(v,setup.sound,mode,null,{ext:{root},cam},0,set,{opening:0})
  const s=sound.space,to=[...s.wheels,s.inlet,s.pipe,s.shift,s.block,s.dash]
  const burst=ctx.createBuffer(1,Math.round(.12*rate),rate),b=burst.getChannelData(0)
  let state=77
  for(let i=0;i<b.length;i++){state=Math.imul(state,1664525)+1013904223|0;b[i]=state/2147483648*.2}
  to.forEach((node,i)=>{const src=ctx.createBufferSource();src.buffer=burst;src.connect(node);src.start(.2+i*gap)})
  await new Promise(done=>setTimeout(done,1500))
  const out=await ctx.startRendering()
  const L=out.getChannelData(0),R=out.getChannelData(1)
  const rows=names.map((name,i)=>{
    const from=Math.round((.2+i*gap)*rate),n=Math.round(.12*rate)
    let l=0,r=0,best=-1,lag=0
    for(let j=0;j<n;j++){l+=L[from+j]**2;r+=R[from+j]**2}
    for(let k=-48;k<=48;k++){
      let sum=0
      for(let j=100;j<n-100;j++)sum+=L[from+j]*R[from+j+k]
      if(sum>best){best=sum;lag=k}
    }
    return `${name.padEnd(9)} ${(10*Math.log10((r+1e-12)/(l+1e-12))).toFixed(1).padStart(6)} dB right, left ear first by ${(lag/rate*1e6).toFixed(0).padStart(5)} us, level ${(10*Math.log10((l+r)/n/2+1e-12)).toFixed(1)}`
  })
  return {wav:encode(out),note:'\n'+rows.join('\n')}
}

function encode(buffer){
  const n=buffer.length,a=buffer.getChannelData(0),b=buffer.getChannelData(1)
  const bytes=new Uint8Array(44+n*4),v=new DataView(bytes.buffer)
  const text=(o,s)=>[...s].forEach((c,i)=>v.setUint8(o+i,c.charCodeAt(0)))
  text(0,'RIFF');v.setUint32(4,36+n*4,true);text(8,'WAVEfmt ')
  v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,2,true)
  v.setUint32(24,buffer.sampleRate,true);v.setUint32(28,buffer.sampleRate*4,true)
  v.setUint16(32,4,true);v.setUint16(34,16,true);text(36,'data');v.setUint32(40,n*4,true)
  for(let i=0;i<n;i++){
    v.setInt16(44+i*4,Math.max(-1,Math.min(1,a[i]))*32767,true)
    v.setInt16(46+i*4,Math.max(-1,Math.min(1,b[i]))*32767,true)
  }
  let s=''
  for(let i=0;i<bytes.length;i+=32768)s+=String.fromCharCode(...bytes.subarray(i,i+32768))
  return btoa(s)
}
