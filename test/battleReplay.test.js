import test from 'node:test'
import assert from 'node:assert/strict'
import {BattleRace} from '../src/battle/race.js'
import {forkBattle} from '../src/battle/fork.js'
import {BattleTape,BattleReader} from '../src/battle/tape.js'
import {battleTracks} from '../src/battle/tracks.js'
import {battleCars} from '../src/battle/cars.js'
import {neutralInput} from '../src/physics.js'
import {ticksPerSecond as hz,replayReader} from '../src/replay.js'
import {build} from './stageWorld.js'
import {seedFor} from './battleField.js'

const state=({hit,onHit,...simulation})=>simulation

test('a Papuc cannot pass through a spinning 1100 S as it loses a wheel and retires',()=>{
  const race=new BattleRace({track:battleTracks[1],car:battleCars[7],
    seed:seedFor(battleCars[7],'31 14 44 17 33'),difficulty:2})
  const tape=new BattleTape(),target=race.entries[5]
  for(let i=0;i<360;i++)race.stage(.85,1/hz,3-i/hz)
  // The pickup reaches the crossing car just as the rear swings round.
  const marks=[[11,-1.85,41],[3,-3.15,27],[-4,3,28],[56,1,25],[-12,-1,30],[37,1.4,5]]
  for(const entry of race.entries){
    const [s,x,u]=marks[entry.index],v=entry.vehicle
    v.recover(s,x)
    v.u=u;v.gas=.8;v.rpm=u>20?4950:2740;v.gear=u>30?4:u>17?3:1
    entry.station=v.s
    entry.distance=s<0?s:s-50
  }
  target.vehicle.yaw=-1.57
  target.vehicle.rate=1.3
  const result=e=>[e.place,e.reason,e.distance,e.contacts,e.outAt]
  const poses=r=>[r.entries[0],r.entries[5]].map(({vehicle:v})=>[v.s,v.offset,v.yaw,v.condition.missing])
  const frames=[]
  let decision
  for(let tick=0;tick<192;tick++){
    tape.advance(race,{...neutralInput(),analog:true,gas:tick<76?1:.1},{sensitivity:1,transmission:'automatic'})
    if(target.status!=='retired')continue
    decision??=result(target)
    assert.deepEqual(result(target),decision)
    // On this straight both axle midpoints stay over three metres apart.
    // A non-solid 1100 would fall behind the pickup within half a second.
    assert.ok(target.vehicle.s-race.player.vehicle.s>3,'overlap at tick '+race.tick)
    frames.push([race.tick,poses(race)])
  }
  assert.ok(frames.length>100)
  assert.equal(target.vehicle.condition.shed.length,1)
  assert.equal(race.active,5)
  const reader=new BattleReader(tape)
  for(const [tick,at] of frames)assert.deepEqual(poses(reader.atTick(tick)),at)
  assert.deepEqual(poses(reader.atTick(frames[0][0])),frames[0][1])
})

for(const track of battleTracks){
  test(track.name+' battle transport reproduces driving, impact, visibility, recovery and six independent camera seats',()=>{
    const race=new BattleRace({track,course:build(track).course,car:battleCars[6],seed:324})
    for(let i=0;i<180;i++)race.stage(1,1/60)
    const tape=new BattleTape(),history=new Map(),settings={transmission:'automatic',sensitivity:1}
    const input={...neutralInput(),gas:1,analog:true}
    let hits=0
    race.onHit=()=>hits++
    for(let i=0;i<1100;i++){
      if(i===320){assert.ok(race.recover());tape.mark(race)}
      if(i===81)race.player.vehicle.lights=!race.player.vehicle.lights
      if(i===270)race.player.vehicle.wiper.cycle()
      if(i===757)settings.transmission='manual'
      if(i===795)settings.sensitivity=.77
      if([0,5,80,81,120,239,240,269,270,319,320,480,635,825,1099].includes(i))history.set(i,forkBattle(race))
      input.turn=i<583?0:i<711?.3:-.38*Math.cos(i/128)
      input.shift=i===816?1:0
      tape.advance(race,input,settings)
    }
    assert.ok(hits>0)
    const total=hits
    assert.deepEqual(tape.cuts[0],[320])
    assert.equal(tape.cuts[1].length,0)
    tape.mark(race)
    const real=forkBattle(race)
    const read=new BattleReader(tape)
    for(const [tick,snap] of [...history].reverse()){
      assert.deepEqual(state(read.atTick(tick)),state(snap))
    }
    for(const e of race.entries){
      const reel=tape.reel(e.index)
      assert.equal(reel.sample(0).s,-5-7*Math.floor(e.grid/2))
      const reader=replayReader(reel),view={pack:{}}
      assert.deepEqual(reader.atTick(817),new BattleReader(tape).atTick(817).entries[e.index].vehicle)
      reader.present(view)
      assert.equal(view.pack.race.entries[0],view.pack.race.player)
      assert.equal(view.pack.race.player.index,e.index)
      assert.equal(new Set(view.pack.race.entries).size,6)
      const later=reader.atTick(852)
      assert.equal(later,view.pack.race.player.vehicle)
      assert.equal(view.pack.race.time,reader.source.time)
      assert.notEqual(reader.atTick(2),race.entries[e.index].vehicle)
    }
    assert.equal(hits,total)
    assert.deepEqual(state(race),state(real))
    assert.ok(tape.moments.select(tape.start,tape.tick).some(m=>m.kind==='contact'||m.kind==='impact'))
  })
}

test('the replay continues a player retirement on a private clock and leaves the decision untouched',()=>{
  const race=new BattleRace({track:battleTracks[0],car:battleCars[3]})
  const tape=new BattleTape()
  for(let i=0;i<311;i++)tape.advance(race)
  race.entries[2].vehicle.condition.failure='Steering'
  tape.mark(race)
  for(let i=0;i<420;i++)tape.advance(race)
  race.player.vehicle.condition.failure='Engine'
  tape.mark(race)
  tape.advance(race)
  assert.ok(tape.sealed)
  assert.equal(race.player.status,'retired')
  const live=forkBattle(race),end=race.tick
  const reel=tape.reel()
  assert.equal(reel.tick,end+2*hz)
  assert.equal(tape.reel().tick,reel.tick)
  assert.ok(tape.reel(2).tick<end)
  assert.equal(reel.sample(end,2),null)
  assert.equal(reel.sample(316,2).tick,316)
  const read=new BattleReader(tape)
  const picture=read.atTick(reel.tick)
  assert.equal(picture.tick,end)
  assert.equal(picture.events.length,2)
  assert.deepEqual(state(race),state(live))
  for(let i=0;i<hz*2;i++)live.runOut()
  assert.deepEqual(state(picture),state(live))
  assert.equal(read.atTick(end-1).player.status,'racing')
  assert.equal(read.atTick(end).player.status,'retired')
  assert.equal(reel.moments.select(0,reel.tick).at(-1).tick,end)
})

test('looping the recorder trims old checkpoints and keeps the unwrapped lap continuous',()=>{
  const race=new BattleRace({track:battleTracks[1],car:battleCars[7]})
  const tape=new BattleTape(4)
  for(let i=0;i<hz*10;i++)tape.advance(race)
  tape.mark(race)
  assert.equal(tape.available,4)
  const reader=new BattleReader(tape)
  assert.equal(reader.atTick(1).tick,tape.start)
  assert.deepEqual(state(reader.atTick(tape.tick)),state(race))
  for(const line of tape.lines){
    assert.equal(line[0].tick,tape.start)
    for(let i=1;i<line.length;i++)assert.ok(Math.abs(line[i].s-line[i-1].s)<5)
  }
  assert.ok(tape.moments.peaks.every(p=>p.tick>=tape.start))
})
