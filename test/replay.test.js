import {test} from 'node:test'
import assert from 'node:assert/strict'
import {RallyTape,TapeReader,forkVehicle,ticksPerSecond} from '../src/replay.js'
import {stages} from '../src/stages.js'
import {Vehicle,neutralInput} from '../src/physics.js'
import {cars} from '../src/cars/index.js'
import {driverInput} from '../tools/pilot.js'

const make=track=>new Vehicle(track,cars[0].dynamics)
const save=(map,tick,v)=>map.set(tick,structuredClone({...v,track:null,spec:null,climate:null}))
function check(map,tape){
  const reader=new TapeReader(tape),expected=[...map]
  const order=[...expected.filter((_,i)=>i%2),...expected.reverse()]
  for(const [tick,original] of order){
    const v=reader.atTick(tick)
    const actual=structuredClone({...v,track:null,spec:null,climate:null})
    for(const field in original)assert.deepEqual(actual[field],original[field],field+' at '+tick)
  }
}
test('random access reproduces all 120 Hz tyre, chassis and drivetrain states on all roads',()=>{
  let total=0
  for(const track of stages){
    const v=make(track),tape=new RallyTape(),map=new Map()
    v.stage(.82,1.3)
    let wetHits=0
    while(!v.finished&&v.elapsed<(track.winter||track.hillclimb?500:300)){
      const t=tape.tick
      if(t===1160||t===4141||t===17300)v.wiper.cycle()
      if(t===501||t===9001)v.lights=!v.lights
      if(t%149===0||t%240<2||t%240===239||v.tyres.some(t=>t.contact))save(map,t,v)
      const hits=v.bumpCount
      tape.advance(v,driverInput(v))
      if(hits!==v.bumpCount){
        wetHits++
        save(map,tape.tick,v)
      }
    }
    assert.ok(v.finished)
    assert.ok(tape.topSpeed>59)
    assert.ok(tape.trace.length<tape.tick/7)
    // One chapter per two seconds plus the five light and wiper changes.
    // Longer stages must retain the same bounded seek cost.
    assert.ok(tape.chapters.length<=Math.ceil(tape.duration/2)+5)
    for(const [i,c] of tape.chapters.entries())
      assert.ok((tape.chapters[i+1]?.tick??tape.tick)-c.tick<=2*ticksPerSecond)
    assert.ok(v.splits.length===2)
    save(map,tape.tick,v)
    check(map,tape)
    assert.equal(tape.sample(tape.tick).s,track.length)
    assert.ok(Math.abs(v.time-tape.duration)<1e-8)
    total+=wetHits
  }
  assert.ok(total>20)
})
test('input edges, impacts, handbrake, switch changes and a recovery persist through rewinds',()=>{
  const v=make(stages[1]),tape=new RallyTape(),map=new Map()
  // This solver-only fixture needs a physical obstacle to hit.
  v.rails=[...v.rails,[15,145,1]]
  for(let i=0;i<2700;i++){
    if(i===1787){
      assert.ok(v.impactCount)
      v.recover(v.s);v.penalty+=5
      tape.mark(v)
      v.lights=false
      tape.mark(v)
    }
    if(i%11===0||Math.abs(i-1787)<3)save(map,i,v)
    const input={...neutralInput(),gas:+(i<2222),turn:i>625&&i<1764?1:0,
      hand:i>=1109&&i<1222,shift:+(i===470||i===500)-Number(i===904),brake:+(i>2350)}
    tape.advance(v,input,{transmission:i<2099?'manual':'automatic',sensitivity:i>1858?.75:1})
  }
  assert.deepEqual(tape.cuts,[1787])
  assert.equal(tape.sample(1786.99).penalty,0)
  assert.equal(tape.sample(1787).penalty,5)
  assert.ok(tape.chapters.reduce((n,c)=>n+c.inputs.length,0)<35)
  check(map,tape)
  const frozen=forkVehicle(v)
  const r=new TapeReader(tape)
  for(const t of [0,894,1514,2644,1787,105,1599,tape.tick]){
    const lap=r.atTick(t)
    for(let i=0;i<55;i++)lap.advance(neutralInput())
  }
  assert.deepEqual(v,frozen)
})
test('only complete chapters are dropped when the rolling buffer fills',()=>{
  const v=make(stages[2]),tape=new RallyTape(4),reader=new TapeReader(tape)
  assert.equal(reader.at(0),null)
  assert.equal(tape.sample(0),null)
  for(let i=0;i<14*ticksPerSecond+75;i++)tape.advance(v,neutralInput())
  assert.equal(tape.start,10*ticksPerSecond)
  assert.equal(tape.start,tape.trace[0].tick)
  assert.ok(tape.available>=4&&tape.available<6)
  assert.ok(Math.abs(reader.at(-99).time-10)<1e-8)
  assert.deepEqual(reader.at(99),v)
})
