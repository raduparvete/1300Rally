import {test} from 'node:test'
import assert from 'node:assert/strict'
import {RallyTape,ticksPerSecond} from '../src/replay.js'
import {MomentLog} from '../src/moments.js'
import {ReplaySession,replayScreen} from '../src/replayMenu.js'
import {stages} from '../src/stages.js'
import {Vehicle,neutralInput} from '../src/physics.js'
import {cars} from '../src/cars/index.js'
import {driverInput} from '../tools/pilot.js'
import {SideWave} from '../src/sideWave.js'
import {Scene} from 'three'

test('the replay index de-duplicates a crash and never labels a lower speed as the peak',()=>{
  const log=new MomentLog(120)
  for(let i=0;i<20*120;i++)log.peak('speed',i,i/20)
  assert.equal(log.peaks.length,10)
  log.peak('slide',890,18.3)
  log.peak('impact',2330,90)
  log.peak('roll',2340,1)
  log.peak('rack',2380,1)
  const windows=log.select(0,2400)
  assert.deepEqual(windows.map(m=>m.kind),['slide','rack'])
  assert.match(windows[0].label,/18°/)
  assert.equal(windows[1].tick,2380)
  log.trim(1010)
  assert.equal(log.select(1010,2400).length,1)
  log.trim(2440)
  assert.deepEqual(log.peaks,[])
  assert.deepEqual(Object.keys(log.last),[])
})

function replay(tape){
  const view={director:()=>({at(){return {mode:2}}}),car:{},budget:{step:0},preroll(){},draw(){}}
  const audio={stop(){},unlock(){},update(){}}
  return new ReplaySession(tape,view,audio,{},()=>{},'results',0)
}

test('replay controls land on the action when paused and respect recovery cuts during the approach',()=>{
  const v=new Vehicle(stages[0],cars[3].dynamics),t=new RallyTape()
  const coast=neutralInput()
  for(let i=0;i<1900;i++){
    if(i===550){v.penalty+=5;t.mark(v)}
    t.advance(v,coast)
  }
  t.moments=new MomentLog(ticksPerSecond)
  t.moments.peak('spray',100,1)
  t.moments.peak('slide',620,16.5)
  t.moments.peak('brake',1570,5.3)
  const r=replay(t)
  assert.equal((replayScreen(r,0).match(/class="momentPin"/g)||[]).length,3)
  r.key('KeyL')
  assert.equal(r.position,0)
  r.key('KeyL')
  assert.equal(r.position,550)
  r.draw(.1)
  assert.equal(r.tick,550)
  r.key('KeyL')
  assert.equal(r.position,1390)
  r.key('Space')
  for(const [key,tick] of [['moment-1',620],['KeyJ',100],['KeyJ',1570],['KeyL',100]]){
    r.key(key)
    r.draw(.1)
    assert.equal(r.tick,tick)
    assert.equal(r.playing,false)
  }
  r.key('ArrowRight',true)
  r.draw(.1)
  assert.equal(r.tick,101)
  r.key('KeyJ')
  assert.equal(r.position,100)
  assert.equal(t.tick,1900)
  assert.equal(v.penalty,5)
})

test('quiet replays have no dead controls and full Break runs surface real moments on every stage',()=>{
  for(const track of stages){
    const v=new Vehicle(track,cars[3].dynamics),t=new RallyTape()
    for(let i=0;i<145;i++)t.advance(v,neutralInput())
    const r=replay(t)
    r.key('KeyJ')
    r.key('KeyL')
    assert.equal(r.position,0)
    assert.doesNotMatch(replayScreen(r,0),/momentControls|momentPin/)
    for(let i=0;i<(track.winter||track.hillclimb?500:300)*120&&!v.finished&&!v.retired;i++)t.advance(v,driverInput(v,19))
    const marks=t.moments.select(t.start,t.tick)
    assert.ok(v.finished&&marks.length>=2&&marks.length<=8,track.name)
    const s=replay(t)
    s.pause()
    let last=-Infinity
    for(const [i,m] of marks.entries()){
      assert.ok(m.tick-last>=2.6*ticksPerSecond)
      last=m.tick
      s.key('moment-'+i)
      s.draw(0)
      assert.equal(s.tick,m.tick)
      if(m.kind==='speed')assert.equal(s.vehicle.speed,t.topSpeed)
      if(m.kind==='spray'){
        const f=s.vehicle.film
        assert.ok(f.splash>.082)
        const wave=new SideWave({}),scene=new Scene()
        wave.update(scene,s.vehicle,true,true)
        const n=wave.mesh.geometry.instanceCount
        assert.ok(n>12&&n<=184)
        const samples=wave.launch.array.slice(0,n*4)
        assert.ok(samples.every(Number.isFinite))
        assert.ok(Object.isFrozen(f.surges[0]))
        s.goto(m.tick+125)
        s.draw(0)
        s.goto(m.tick)
        s.draw(0)
        wave.update(scene,s.vehicle,true,false)
        assert.equal(wave.mesh.geometry.instanceCount,n)
        assert.deepEqual(wave.launch.array.slice(0,n*4),samples)
        assert.ok(wave.mesh.material.depthTest)
        wave.dispose()
        assert.equal(scene.children.length,0)
      }
    }
  }
})

test('a paused jump refines only one temporal cycle without moving the replay clock',()=>{
  const v=new Vehicle(stages[0],cars[3].dynamics),t=new RallyTape()
  for(let i=0;i<200;i++)t.advance(v,neutralInput())
  const r=replay(t),frames=[]
  r.view.quality='high'
  r.view.draw=(car,mode,dt,shake,shot,realTime)=>frames.push([car.elapsed,dt,realTime])
  r.pause()
  r.goto(90)
  for(let i=0;i<18;i++)r.draw(.05)
  assert.equal(frames.length,9)
  assert.equal(new Set(frames.map(JSON.stringify)).size,1)
  assert.equal(r.tick,90)
  assert.equal(frames[0][1],0)
  assert.equal(frames[0][2],0)
  r.key('Space')
  r.draw(.1)
  assert.equal(r.tick,102)
  assert.equal(frames.length,10)
})

test('a paused replay draws a single frame after a cut with temporal AA disabled',()=>{
  const v=new Vehicle(stages[0],cars[3].dynamics),t=new RallyTape()
  for(let i=0;i<200;i++)t.advance(v,neutralInput())
  const r=replay(t)
  let draws=0
  r.view.quality='high'
  r.view.aa={temporal:false}
  r.view.draw=()=>draws++
  r.pause()
  for(const tick of [90,120]){
    draws=0
    r.goto(tick)
    for(let i=0;i<18;i++)r.draw(.05)
    assert.equal(draws,1)
    assert.equal(r.tick,tick)
  }
})
