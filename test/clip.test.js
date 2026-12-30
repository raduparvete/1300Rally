import {test} from 'node:test'
import assert from 'node:assert/strict'
import {clipPlan,clipAudio,ClipFrames,fps,sampleRate} from '../src/clip.js'
import {Sound} from '../src/audio.js'
import {clipFormat,limitPacket,finishClip} from '../src/clipEncoder.js'
import {RallyTape,TapeReader} from '../src/replay.js'
import {Vehicle,neutralInput} from '../src/physics.js'
import {stages} from '../src/stages.js'
import {cars,inLivery} from '../src/cars/index.js'

test('the first sample and the closing fade both respect zero level and master mute',async t=>{
  const saved=globalThis.OfflineAudioContext
  t.after(()=>{
    if(saved===undefined)delete globalThis.OfflineAudioContext
    else globalThis.OfflineAudioContext=saved
  })
  const levels=[]
  globalThis.OfflineAudioContext=class {
    startRendering(){return levels}
  }
  t.mock.method(Sound.prototype,'prepare',async()=>{})
  t.mock.method(Sound.prototype,'unlock',function(){
    levels.push(this.level)
    this.master={gain:{
      setValueAtTime:x=>levels.push(x),
      linearRampToValueAtTime:x=>levels.push(x)
    }}
  })
  for(const [muted,volume,expected] of [[true,.8,0],[false,0,0],[false,.34,.34]]){
    levels.length=0
    const mix=await clipAudio({muted,volume},{frames:150,duration:5})
    assert.deepEqual(await mix.render(),[expected,expected,0])
  }
})

// The library of sounds is shared. A clip that asks for the road alone would
// also take the siren away from the car that is being driven.
test('a clip loads the sounds of the car in it, not only those of the road',async t=>{
  const saved=globalThis.OfflineAudioContext
  t.after(()=>{
    if(saved===undefined)delete globalThis.OfflineAudioContext
    else globalThis.OfflineAudioContext=saved
  })
  globalThis.OfflineAudioContext=class{}
  t.mock.method(Sound.prototype,'unlock',async()=>{})
  const asked=t.mock.method(Sound.prototype,'load',async()=>{}).mock
  const patrol=inLivery(cars[0],'militia-arhiva')
  await clipAudio({muted:false,volume:.7},{frames:150,duration:5},stages[0],patrol.sound)
  assert.deepEqual(asked.calls[0].arguments,[stages[0],patrol.sound])
  assert.ok(patrol.sound.siren)
})

test('clip length and frame cadence hold at every replay speed and at both tape boundaries',()=>{
  const tape={start:482,tick:27045}
  for(const length of [5,10,15])for(const rate of [.25,.5,1,1.5,2]){
    for(const tick of [482,483,9545,27044,27045]){
      const p=clipPlan(tape,tick,length,rate)
      assert.equal(p.frames,length*fps)
      assert.equal(p.duration,length)
      assert.equal(p.step,4*rate)
      assert.ok(p.start>=tape.start&&p.end<=tape.tick)
      assert.ok(p.start<=tick&&p.end>=tick)
      assert.equal((tick-p.start)%p.step,0)
      assert.equal((p.end-p.start)/p.step+1,p.frames)
      if(tick===9545){
        assert.equal((tick-p.start)/p.step,.4*p.frames)
        assert.equal(p.until-p.start,length*120*rate)
      }
    }
  }
})

test('short recordings do not gain a frame of silence or lose the selected sample',()=>{
  for(const rate of [.25,.5,1,1.5,2])for(const span of [120,127,241,478]){
    const tape={start:709,tick:709+span}
    for(let tick=tape.start;tick<=tape.tick;tick++){
      const p=clipPlan(tape,tick,15,rate)
      assert.equal(p.frames,Math.min(15*fps,Math.floor(span/p.step)))
      assert.equal((tick-p.start)%p.step,0)
      assert.ok(tick>=p.start&&tick<=p.end)
      assert.ok(p.start>=tape.start&&p.end<=tape.tick&&p.until<=tape.tick)
    }
  }
})

test('a clip crosses a recovery with no blended frames or writes to live and replay cars',()=>{
  const car=new Vehicle(stages[0],cars[3].dynamics)
  const tape=new RallyTape()
  car.stage(.75,1.3)
  for(let i=0;i<240;i++){
    if(i===109)car.penalty+=5
    tape.advance(car,{...neutralInput(),gas:1})
  }
  tape.mark(car)
  const reader=new TapeReader(tape),paused=reader.atTick(151)
  const resets=[],cuts=[],seen=[]
  const view={quality:'medium',preroll(t,tick){assert.equal(t,tape);resets.push(tick)},
    draw(v,mode,dt){if(!dt)cuts.push(v.penalty);seen.push(v.elapsed)}}
  const replay={view,tape,index:3,settings:{shake:1},tick:151}
  const p=clipPlan(tape,replay.tick,5,1)
  const frames=new ClipFrames(replay,p)
  const elapsed=paused.elapsed,final=car.elapsed
  for(let i=0;i<p.frames;i++){
    const {v,mode}=frames.draw(i)
    assert.equal(mode,0)
    assert.notEqual(v,car)
    assert.notEqual(v,paused)
    assert.equal(v.penalty,p.start+i*p.step>=109?5:0)
  }
  assert.deepEqual(resets,[3,111])
  assert.deepEqual(cuts,[0,5])
  assert.equal(seen[37],elapsed)
  assert.equal(paused.elapsed,elapsed)
  assert.equal(car.elapsed,final)
  assert.equal(tape.tick,240)
  assert.equal(replay.tick,151)
})

test('the browser needs a supported audio and video pair unless the clip is muted',async()=>{
  const size={width:1920,height:1080}
  const probe=(video,audio)=>({
    canEncodeVideo:async (codec,config)=>config.width===1920&&video.includes(codec),
    canEncodeAudio:async (codec,config)=>config.sampleRate===48000&&audio.includes(codec)
  })
  const mp4=await clipFormat(size,true,probe(['avc','vp9'],['opus','aac']))
  assert.deepEqual([mp4.ext,mp4.audio,mp4.video],['mp4','aac','avc'])
  const webm=await clipFormat(size,true,probe(['avc','vp9','vp8'],['opus']))
  assert.deepEqual([webm.ext,webm.audio,webm.video],['webm','opus','vp9'])
  assert.equal((await clipFormat(size,true,probe(['vp8'],['opus']))).video,'vp8')
  assert.equal(await clipFormat(size,true,probe(['avc'],['opus'])),null)
  assert.equal((await clipFormat(size,false,probe(['avc'],[]))).ext,'mp4')
  assert.equal(await clipFormat(size,false,probe([],[])),null)
  assert.equal(await clipFormat(size,true,{...probe([],[]),canEncodeVideo:async()=>{throw Error('disabled')}}),null)
})

test('preserve every frame on software and hardware-only AVC encoders before trying WebM',async()=>{
  const size={width:1920,height:1080}
  for(const mode of ['prefer-software','no-preference']){
    const format=await clipFormat(size,true,{
      canEncodeVideo:async (codec,config)=>codec==='avc'&&config.hardwareAcceleration===mode,
      canEncodeAudio:async codec=>codec==='aac'
    })
    assert.equal(format.ext,'mp4')
    assert.equal(format.videoSize.hardwareAcceleration,mode)
    assert.equal(format.videoSize.latencyMode,'quality')
    assert.equal(format.videoSize.frameRate,fps)
  }
})

test('trim the AAC flush packet without disturbing negative timestamps or audio start',()=>{
  const packet=sample=>({timestamp:sample/sampleRate,duration:1024/sampleRate,clone(extra){return {...this,...extra}}})
  const priming=packet(-2112),start=packet(-64)
  assert.equal(limitPacket(priming,5),priming)
  assert.equal(limitPacket(start,5),start)
  assert.equal(limitPacket(packet(5*sampleRate+576),5),null)
  assert.equal(limitPacket(packet(5*sampleRate),5),null)
  const last=packet(5*sampleRate-448),trimmed=limitPacket(last,5)
  assert.equal(trimmed.timestamp+trimmed.duration,5)
  assert.equal(Math.round(trimmed.duration*sampleRate),448)
  assert.equal(last.duration,1024/sampleRate)
})

test('cancel releases the replay even while the native encoder is draining the last frames',async()=>{
  const abort=new AbortController()
  let done
  const output={finalize:()=>new Promise(resolve=>{done=resolve})}
  const job=finishClip(output,abort.signal)
  abort.abort()
  await assert.rejects(job,{name:'AbortError'})
  done()
  await assert.rejects(finishClip({},abort.signal),{name:'AbortError'})
  await finishClip({finalize:async()=>{}},new AbortController().signal)
})
