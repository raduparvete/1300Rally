import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync,readFileSync,readdirSync} from 'node:fs'
import {packs,isLossless,looped,guard,garagePacks,drivePacks,loopPacks,stagePacks} from '../src/soundPacks.js'
import {fetchRoom,fetchTakes,splitTakes} from '../src/takes.js'
import {landscape,landscapes} from '../src/soundscape.js'
import {landmarks,voices} from '../src/landmarkSound.js'
import {winterWheel} from '../src/snowSound.js'
import {leafRush} from '../src/leafSound.js'
import {cues} from '../src/soundBank.js'
import {motors,stage,weather,firings} from '../src/rallyCues.js'
import {power,pulses} from '../src/powerCues.js'
import {underbody} from '../src/floorCues.js'
import {traction} from '../src/tractionCues.js'
import {cabin} from '../src/cabinCues.js'
import {impacts} from '../src/impactsCues.js'
import {turbo} from '../src/turboCues.js'
import {impulses,continuous} from '../src/eventCues.js'
import {sites} from '../src/siteCues.js'
import {places} from '../src/placeCues.js'
import {winter,winterPlaces} from '../src/winterCues.js'
import {lakePlaces,lakeSites} from '../src/lakeCues.js'
import {climbPlaces,climbSites} from '../src/climbCues.js'
import {siren} from '../src/sirenCues.js'
import {stages} from '../src/stages.js'
import {battleTracks} from '../src/battle/tracks.js'

const roads=[...stages,...battleTracks]
const folder=new URL('../public',import.meta.url)
const {clips,crank,...recorded}=packs

test('every recording ships in exactly one pack, and every pack is there',()=>{
  const all={...motors,...stage,...weather,...underbody,...power,...traction,...cabin,...impacts,...turbo,...impulses,...continuous,
    ...sites,...places,...winter,...winterPlaces,...lakePlaces,...lakeSites,...climbPlaces,...climbSites,...siren}
  const packed=Object.values(recorded).flatMap(p=>Object.entries(p.cues))
  assert.equal(packed.length,Object.keys(all).length)
  for(const [name,lengths] of packed)assert.deepEqual(lengths,all[name],name)
  const bank={...clips.cues,...crank.cues}
  assert.deepEqual(Object.keys(bank).sort(),Object.keys(cues).sort())
  for(const name in bank)assert.deepEqual(bank[name],[cues[name][1]],name)
  const files=Object.values(packs).map(p=>p.file)
  assert.equal(new Set(files).size,files.length)
  for(const file of files)assert.ok(existsSync(folder.pathname.replaceAll('%20',' ')+file),file)
  // No original is left among the files that ship.
  const ship=new Set([...files.map(f=>f.slice(7)),'engines.flac','copilot.webm','credits.txt'])
  assert.deepEqual(readdirSync(new URL('../public/audio',import.meta.url)).filter(f=>!ship.has(f)),[])
})

test('engine loops stay lossless to the sample, everything else is Opus in WebM',()=>{
  for(const [name,pack] of Object.entries(packs)){
    const file=readFileSync(new URL('../public'+pack.file,import.meta.url))
    if(!pack.lossless){
      assert.equal(file.readUInt32BE(0),0x1a45dfa3,name)
      assert.ok(file.includes('A_OPUS')&&file.includes('webm'),name)
      // Without its own sample rate the encoder drops all sound over 12 kHz.
      const head=file.indexOf('OpusHead')
      assert.equal(file[head+9],pack.channels,name)
      assert.equal(file.readUInt32LE(head+12),48000,name)
      for(const key in pack.cues)assert.ok(!firings[key]&&!pulses[key]&&!cues[key]?.[2],key)
      continue
    }
    const info=file.readBigUInt64BE(18)
    assert.equal(Number(info>>44n),pack.rate,name)
    assert.equal(Number(info&0xfffffffffn),Object.values(pack.cues).flat().reduce((a,b)=>a+b),name)
  }
})

test('every road loads its own landscape and all that stands beside it',()=>{
  assert.deepEqual(Object.keys(stagePacks).sort(),roads.map(t=>t.id).sort())
  const heard={dog:['dogA','dogB','dogC','dogD'],church:['toll','knell'],herd:['moo','clonk'],flock:['flock','bleat'],
    tram:['tram','pylon'],roar:['roarL','roarR'],raven:['raven'],drip:['drip'],cathedral:['knell']}
  for(const track of roads){
    const loaded=[...drivePacks,...stagePacks[track.id]],names=new Set(loaded.flatMap(p=>Object.keys(packs[p].cues)))
    assert.ok(names.has(landscapes[track.id]),track.id)
    for(const {kind} of landmarks(track,()=>0)){
      assert.ok(kind in voices||kind in heard,kind)
      for(const take of heard[kind]??[kind])assert.ok(names.has(take),track.id+' '+take)
    }
    if(track.winter)for(const name in winter)assert.ok(names.has(name),name)
  }
  // The title screen must stay light.
  const size=garagePacks.concat('clips').reduce((n,p)=>n+readFileSync(new URL('../public'+packs[p].file,import.meta.url)).length,0)
  assert.ok(size<4e6,size+' bytes')
})

test('a compressed loop closes on itself and its neighbours stay out',()=>{
  const ctx={createBuffer(c,n){const a=new Float32Array(n);return {getChannelData:()=>a}}}
  const bank={gravel:[4000],whoop:[3000]}
  const wave=(i,n)=>Math.sin(2*Math.PI*7*i/n)
  const samples=new Float32Array(4000+3000+4*guard)
  // The codec leaves the end of the loop a little off the beginning.
  for(let i=-guard;i<4000+guard;i++)samples[guard+i]=wave(i,4000)+.1*i/4000
  samples.fill(.5,4000+3*guard,7000+3*guard)
  const cut=splitTakes(ctx,samples,bank,32000,true)
  const loop=cut.gravel[0].buffer.getChannelData(0),shot=cut.whoop[0].buffer.getChannelData(0)
  assert.equal(loop.length,4000)
  assert.ok(Math.abs(loop[0]-loop[3999])<.02)
  assert.ok(Math.abs(samples[guard]-loop[3999])>.05)
  assert.ok(shot.every(x=>x===.5))
  assert.doesNotThrow(()=>splitTakes(ctx,samples.subarray(0,-40),bank,32000,true))
  assert.throws(()=>splitTakes(ctx,samples.subarray(0,-600),bank,32000,true),/match/)
  for(const name in continuous)assert.ok(looped.has(name),name)
  for(const name of ['whoop','crash','thunder','snowBank'])assert.ok(!looped.has(name),name)
})

test('a stage brings its sounds, the next one clears them away, and a lost file costs only itself',async()=>{
  const saved=[globalThis.OfflineAudioContext,globalThis.fetch,console.warn]
  const byFile=new Map(Object.values(packs).map(p=>[p.file,p]))
  let lost=[],asked=[],held=null
  const warned=[]
  globalThis.OfflineAudioContext=class {
    createBuffer(c,n){return {length:n,getChannelData:()=>({set(){},length:n})}}
    async decodeAudioData(pack){
      const length=Object.values(pack.cues).flat().reduce((a,b)=>a+b+(pack.lossless?0:2*guard),0)
      const plane={length,subarray:()=>({length:0})}
      return {numberOfChannels:pack.channels,sampleRate:pack.rate,getChannelData:()=>plane}
    }
  }
  globalThis.fetch=async file=>{
    asked.push(file)
    if(held?.file===file)await held.until
    return {ok:!lost.includes(file),status:404,arrayBuffer:async()=>byFile.get(file)}
  }
  console.warn=text=>warned.push(text)
  try{
    const room=await fetchRoom()
    assert.deepEqual(asked.sort(),garagePacks.map(p=>packs[p].file).sort())
    assert.ok(room.benchwork&&room.places.workroom&&!room.tread)

    const takes=await fetchTakes({id:'sighisoara'})
    assert.ok(takes.cobble&&takes.places.winter&&takes.dogA&&takes.tread&&!takes.toll&&!takes.primary)
    asked=[]
    await fetchTakes({id:'apuseni'})
    assert.ok(takes.toll&&takes.places.pasture&&takes.dogA&&takes.tread)
    assert.ok(!takes.cobble&&!takes.places.winter)
    // Only the new files, and what both have in common stays.
    assert.deepEqual(asked.sort(),['pasture','church','herd'].map(p=>packs[p].file).sort())
    assert.ok(takes.places.workroom&&takes.places.thunder)

    // Leaving before a recording has arrived must not bring it back later.
    let arrive
    held={file:packs.gorge.file,until:new Promise(ok=>arrive=ok)}
    const early=fetchTakes({id:'bicaz'})
    const later=fetchTakes({id:'berca'})
    await later
    arrive();await early
    assert.ok(!takes.places.gorge&&takes.places.hills)
    held=null

    lost=[packs.winter.file,packs.town.file]
    assert.equal(await fetchTakes({id:'sighisoara'}),takes)
    assert.ok(!takes.cobble&&!takes.places.winter&&takes.tread&&takes.dogA)
    assert.equal(warned.length,2)
    lost=[]
    await fetchTakes({id:'sighisoara'})
    assert.ok(takes.cobble&&takes.places.winter)

    // The siren comes with the patrol car and leaves with it.
    asked=[]
    assert.ok(!(await fetchTakes({id:'sighisoara'},false,{})).siren&&!asked.length)
    assert.ok((await fetchTakes({id:'sighisoara'},false,{siren:true})).siren)
    assert.deepEqual(asked,[packs.siren.file])
    assert.ok(!(await fetchTakes({id:'sighisoara'},false,{})).siren)

    assert.ok((await fetchTakes({id:'balea'},true)).primary)
    for(const name of loopPacks)assert.ok(asked.includes(packs[name].file))
  }finally{[globalThis.OfflineAudioContext,globalThis.fetch,console.warn]=saved}
})

test('sources of a stage that is over are stopped',()=>{
  const param={setTargetAtTime(){}},stopped=[],opened=[]
  const s={takes:{places:{alp:[['l','r']],pass:[['L','R']]}},ctx:{currentTime:2},roadBus:'road',
    loop(buffer){opened.push(buffer);return {gain:param,rate:param,stop:at=>stopped.push([buffer,at])}}}
  const play=landscape(s,()=>'side'),set=()=>{},at=id=>play(set,{track:{id}},false,3,0,0)
  at('balea');at('balea')
  assert.deepEqual(opened,['l','r'])
  at('transalpina')
  assert.deepEqual(stopped.map(x=>x[0]),['l','r'])
  // A landscape that is late starts as soon as it is there.
  delete s.takes.places.pass
  at('apuseni')
  s.takes.places.pasture=[['a','b']]
  at('apuseni')
  assert.deepEqual(opened.slice(-2),['a','b'])

  s.takes={cobble:[{buffer:{name:'cobble',duration:1}}]}
  opened.length=stopped.length=0
  const wheel=winterWheel(s,0),move=(voice,level)=>{voice.sounding=level>0}
  wheel({cobble:.4},1,20,1,move)
  assert.equal(opened.length,1)
  s.takes={}
  wheel({cobble:0},1,20,1,move);wheel({cobble:0},1,20,1,move)
  assert.equal(stopped.length,1)
})

test('dry leaves rush behind the car only where they lie, and rain keeps them down',()=>{
  const opened=[],s={takes:{litter:[{buffer:{name:'litter',duration:10}}]},ctx:{currentTime:2},roadBus:'road',
    loop(buffer){const voice={buffer,stop(){this.stopped=true}};opened.push(voice);return voice}}
  let now={}
  const rush=leafRush(s),move=(voice,level)=>{voice.sounding=level>0;now[opened.indexOf(voice)]=level}
  const at=(id,speed,wetness=0)=>{now={};rush({track:{id},s:2600,speed,wetness},false,move);return now[0]??0}
  assert.equal(at('santa',80),0)
  assert.equal(at('poiana',5),0)
  assert.equal(opened.length,0)
  const slow=at('poiana',40),fast=at('poiana',90)
  assert.equal(opened.length,2)
  assert.ok(slow>0&&fast>1.8*slow&&fast<.25)
  assert.ok(at('poiana',90,1)<.2*fast)
  s.takes={}
  at('santa',90)
  assert.ok(opened.every(v=>v.stopped))
})

test('the offline copy still knows its lossless files, whose names are gone',()=>{
  // scripts/portable.mjs puts a data URL in the place of every path.
  assert.equal(isLossless('/audio/motors.flac'),true)
  assert.equal(isLossless('data:audio/flac;base64,ZkxhQw=='),true)
  assert.equal(isLossless('/audio/clips.webm'),false)
  assert.equal(isLossless('data:audio/webm;base64,GkXfow=='),false)
  assert.match(readFileSync(new URL('../scripts/portable.mjs',import.meta.url),'utf8'),/flac:'audio\/flac'/)
})
