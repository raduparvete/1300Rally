import test from 'node:test'
import assert from 'node:assert/strict'
import {cars} from '../src/cars/index.js'
import {stages} from '../src/stages.js'
import {Vehicle} from '../src/physics.js'
import {RallyTape,TapeReader} from '../src/replay.js'
import {fitArcade} from '../src/arcade.js'
import {timesKey,lineKey,packLine,unpackLine} from '../src/timing.js'
import {KeyboardDriver} from '../tools/pilot.js'
import {battleTracks} from '../src/battle/tracks.js'
import {battleCars} from '../src/battle/cars.js'
import {BattleRace} from '../src/battle/race.js'

const plain=v=>structuredClone({...v,track:null,spec:null,climate:null})
test('a replay repeats the aids and a handbrake turn tick for tick',()=>{
  for(const id of ['santa','sighisoara']){
    const track=stages.find(t=>t.id===id),v=new Vehicle(track,fitArcade(cars[0].dynamics))
    const tape=new RallyTape(),driver=new KeyboardDriver(v),marks=new Map()
    for(let i=0;i<120*50;i++){
      if(i%397===0)marks.set(tape.tick,plain(v))
      const keys=driver.input()
      if(i>2400&&i<2470)Object.assign(keys,{hand:true,turn:1})
      tape.advance(v,keys,{transmission:'automatic',sensitivity:1})
    }
    assert.ok(v.s>250)
    const reader=new TapeReader(tape)
    for(const [tick,then] of [...marks].reverse()){
      const now=plain(reader.atTick(tick))
      for(const field in then)assert.deepEqual(now[field],then[field],`${id}: ${field} at ${tick}`)
    }
    assert.ok(reader.vehicle.spec.arcade)
  }
})

test('Arcade has its own best times and ghost, and those of Simulation keep their place',()=>{
  const track=stages[0]
  for(const car of cars)for(const dynamic of [false,true]){
    assert.equal(timesKey(car,dynamic,false),timesKey(car,dynamic))
    assert.equal(lineKey(car,track,dynamic,false),lineKey(car,track,dynamic))
    const names=[timesKey(car,dynamic),timesKey(car,!dynamic),timesKey(car,dynamic,true),timesKey(car,!dynamic,true),
      lineKey(car,track,dynamic),lineKey(car,track,!dynamic),lineKey(car,track,dynamic,true),lineKey(car,track,!dynamic,true)]
    assert.equal(new Set(names).size,8,names.join(' '))
  }
  assert.equal(timesKey(cars[0]),'times.'+(cars[0].dynamics.timingClass??cars[0].id))
})

test('the ghost of an Arcade run can be stored and read back',()=>{
  const track=stages.find(t=>t.id==='bicaz'),v=new Vehicle(track,fitArcade(cars[0].dynamics))
  const tape=new RallyTape(),driver=new KeyboardDriver(v)
  while(!v.finished&&v.time<400)tape.advance(v,driver.input(),{transmission:'automatic',sensitivity:1})
  assert.ok(v.finished)
  assert.ok(unpackLine(packLine(tape),track,{time:v.time}))
})

test('Rally Battle never uses the aids',()=>{
  for(const track of battleTracks){
    const race=new BattleRace({car:battleCars[0],track,seed:3})
    assert.ok(race.entries.every(e=>!e.vehicle.spec.arcade&&!e.vehicle.spec.verge))
  }
})
