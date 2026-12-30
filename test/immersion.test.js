import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {Vehicle,neutralInput} from '../src/physics.js'
import {RallyTape,TapeReader,forkVehicle} from '../src/replay.js'
import {service,radiatorPlume,conditionStep} from '../src/damage.js'
import {leaveRoad} from '../src/excursion.js'
import {immerse} from '../src/immersion.js'
import {cars} from '../src/cars/index.js'
import {stages} from '../src/stages.js'
import {build} from './stageWorld.js'

const track=stages.find(t=>t.id==='bicaz'),gorge=build(track),{course}=gorge
const estate=cars.find(c=>c.id==='1300-break').dynamics
const n=neutralInput()

function approach(s,degrees=34,speed=80,world=gorge,livery=null){
  const v=new Vehicle(world.track,estate,undefined,world.course,livery)
  v.recover(s)
  v.yaw=degrees*Math.PI/180
  v.u=speed/3.6
  v.gear=3
  v.rpm=v.wheelRpm(v.u,3)
  for(const t of v.tyres)t.speed=v.u
  return v
}

test('the Break takes a glancing swim and clears its intake on the way out',()=>{
  const v=approach(1663)
  v.film.deposits.mud.fill(.8)
  let deepest=0,wet=0,count=0
  for(let i=0;i<800&&!v.penalty;i++){
    v.advance(n)
    wet=Math.max(wet,v.excursion?.waterLoad||0)
    deepest=Math.max(deepest,v.condition.intakeWater)
    count=Math.max(count,v.excursion?.splashes?.length||0)
  }
  assert.ok(deepest>0&&deepest<.4)
  assert.ok(wet>.2&&count>=3)
  assert.equal(v.condition.intakeWater,0)
  assert.equal(v.condition.failure,'')
  assert.equal(v.penalty,5)
  assert.equal(v.excursion,null)
  assert.ok(Math.max(...v.film.deposits.scour)>.5)
  assert.ok(Math.min(...v.film.deposits.mud)<.55)
  assert.ok(v.rpm>500)
})

test('a nose-first plunge floods the intake, leaves the car in the current and replays exactly',()=>{
  const v=approach(1506),tape=new RallyTape(),samples=new Map()
  v.film.deposits.grit.fill(.7)
  let snapshot
  for(let i=0;i<945&&!v.retired;i++){
    tape.advance(v,n)
    const f=v.excursion
    if(!f)continue
    if(f.splashes?.length&&!snapshot)snapshot=forkVehicle(v)
    if([118,136,208,297,389].includes(tape.tick)){
      samples.set(tape.tick,structuredClone([f,v.condition.intakeWater,v.rpm,v.film.deposits]))
    }
  }
  assert.ok(v.retired&&v.excursion.stranded&&!v.finished)
  assert.match(v.condition.failure,/flooded/)
  assert.equal(v.rpm,0)
  assert.equal(v.penalty,0)
  assert.equal(v.condition.intakeWater,1)
  assert.ok(v.excursion.waterLoad>.35)
  assert.ok(v.excursion.velocity.length()<1)
  assert.ok(Object.isFrozen(snapshot.excursion.splashes))
  assert.equal(snapshot.excursion.splashes.length,1)
  assert.notEqual(snapshot.excursion.splashes,v.excursion.splashes)
  assert.ok(snapshot.excursion.velocity.length()>10)
  const reader=new TapeReader(tape)
  const [entry]=tape.moments.select(tape.start,tape.tick)
  assert.equal(entry.kind,'river')
  assert.ok(!reader.atTick(entry.tick-1).excursion?.wetSeconds)
  assert.ok(reader.atTick(entry.tick).excursion.wetSeconds>0)
  assert.equal(samples.size,5)
  for(const tick of [389,118,208,297,136,118]){
    const car=reader.atTick(tick)
    assert.deepEqual(structuredClone([car.excursion,car.condition.intakeWater,car.rpm,car.film.deposits]),samples.get(tick))
  }
  assert.ok(reader.atTick(tape.tick).retired)
  assert.equal(service(v),0)
  const reason=v.condition.failure
  v.recover(v.s)
  assert.equal(v.condition.failure,reason)
  assert.equal(v.rpm,0)
  for(let i=0;i<150;i++)v.advance(n)
  assert.ok(v.retired)
})

test('water damps relative velocity, supports the body and cannot reverse a fast entry in one step',()=>{
  const v=approach(1506)
  leaveRoad(v,1)
  const f=v.excursion
  const stream={nearest:()=>({d:0,radius:10,y:1,steep:0,flowX:0,flowZ:1})}
  v.course={stream,ground:()=>-2}
  f.location.set(0,.15,0)
  f.rotation.identity()
  f.velocity.set(39,-7,.65)
  const spin=new Vector3()
  immerse(v,spin,1/120)
  assert.ok(f.velocity.x>0&&f.velocity.x<39)
  assert.ok(f.velocity.y> -7)
  assert.ok(Math.abs(f.velocity.z-.65)<.001)
  assert.ok(f.waterLoad>.75)
  const first=f.velocity.y
  f.velocity.set(0,0,.65)
  f.wetSeconds=25
  immerse(v,spin,1/120)
  assert.ok(f.velocity.y>0&&f.velocity.y<first+7)
  f.location.y=10
  immerse(v,spin,1/120)
  assert.equal(f.wetMask,0)
  assert.equal(f.waterLoad,0)
})

test('a radiator rupture vents briefly and steam cannot hiss underwater',()=>{
  const v=approach(1506),c=v.condition
  c.radiator=.8
  const start=radiatorPlume(v)
  for(let i=0;i<180;i++)conditionStep(v,1/120)
  assert.ok(radiatorPlume(v)<start*.42)
  c.temperature=116
  assert.ok(radiatorPlume(v)>start)
  leaveRoad(v,1)
  v.excursion.radiatorDepth=.3
  assert.equal(radiatorPlume(v),0)
})

test('bridge joints let a car scrape along the rail without hooking the next post',()=>{
  const v=approach(1949,12,60)
  for(let i=0;i<165;i++)v.advance(n)
  assert.ok(v.condition.events.some(k=>k.material==='steel'))
  assert.ok(v.condition.events.every(k=>k.closing<5))
  assert.equal(v.cleared.size,0)
  assert.equal(v.excursion,null)
  assert.ok(v.speed>36)
})

test('the Break can lose individual bridge sections, tip off the deck and land in the river',()=>{
  const forest=build(stages.find(t=>t.id==='santa'))
  for(const [w,s,degrees,speed] of [[gorge,1949,36,60],[forest,1024,-34,80]]){
    const [a,b]=w.track.bridge
    const centre=w.track.sample((a+b)*.5)
    assert.ok(w.course.ground(centre.x,centre.z)<centre.y-1)
    assert.ok(Math.abs(w.course.deck.height(centre.x,centre.z,centre.y)-centre.y)<.02)
    assert.equal(w.course.deck.height(centre.x,centre.z,centre.y-1),null)
    const clean=approach(a-2,0,65,w)
    for(let i=0;i<190;i++)clean.advance(n)
    assert.ok(clean.s>b)
    assert.ok(!clean.condition.serial&&!clean.excursion&&!clean.condition.intakeWater)
    const v=approach(s,degrees,speed,w)
    let spray=false,ledge=false,drop=0
    for(let i=0;i<600&&!v.penalty&&!v.retired;i++){
      v.advance(n)
      const f=v.excursion
      if(!f)continue
      drop=Math.max(drop,f.drop)
      if(!spray&&f.contacts>0&&f.drop<.53)ledge=true
      if(f.splashes?.length)spray=true
    }
    assert.ok(ledge&&spray&&drop>2.6,w.track.id)
    const broken=[...v.cleared].map(id=>w.course.objects[id])
    assert.ok(broken.some(o=>o.material==='steel'))
    const post=broken.find(o=>o.material===(w===gorge?'stone':'concrete'))
    assert.ok(post?.parts.length)
    const {mesh,start,end}=post.parts[0]
    const positions=mesh.geometry.attributes.position.array
    const before=positions.slice(start,end)
    w.moveProps(v.wreckage,v.debris)
    assert.notDeepEqual(positions.slice(start,end),before)
    w.moveProps()
    assert.deepEqual(positions.slice(start,end),before)
  }
})

const mountain=cars.find(c=>c.id==='1300-break').liveries.filter(e=>e.rack)
test('a Bicaz rollover separates the four roof kegs without changing the Break trajectory',()=>{
  const delivery=approach(1949,-51,80,gorge,mountain.find(e=>e.kegs))
  const plain=approach(1949,-51)
  for(let i=0;i<220;i++){
    delivery.advance(n)
    plain.advance(n)
  }
  assert.ok(delivery.carrier.body)
  const drums=delivery.kegs.loose.filter(b=>b.roof)
  assert.equal(drums.length,4)
  for(const b of drums)assert.ok(b.x.distanceTo(delivery.carrier.body.x)>.25)
  assert.deepEqual(delivery.excursion,plain.excursion)
  assert.deepEqual(delivery.condition,plain.condition)
})

test('a roll tears the carrier off at the bank and rewinds without changing handling',()=>{
  const equipped=approach(1949,-51,80,gorge,mountain[0]),plain=approach(1949,-51)
  assert.ok(equipped.carrier&&!plain.carrier)
  const tape=new RallyTape(),samples=new Map()
  let snapshot,detached,peak=0,separation=0
  for(let i=0;i<630&&!plain.retired;i++){
    tape.advance(equipped,n)
    plain.advance(n)
    const f=equipped.excursion,b=equipped.carrier.body
    if(i%18===0){
      assert.deepEqual(f,plain.excursion)
      assert.deepEqual(equipped.condition,plain.condition)
    }
    if(b){
      if(!snapshot){
        snapshot=forkVehicle(equipped)
        detached=structuredClone(b)
      }
      peak=Math.max(peak,b.velocity.length())
      if(f)separation=Math.max(separation,f.location.distanceTo(b.x))
    }
    if([84,119,164,241,397,528].includes(tape.tick))samples.set(tape.tick,structuredClone(equipped.carrier))
  }
  assert.equal(plain.time,equipped.time)
  assert.ok(equipped.carrier.releasedAt>.8&&equipped.carrier.releasedAt<1.2)
  assert.ok(peak>3&&peak<12&&separation>2)
  assert.equal(samples.size,6)
  assert.deepEqual(structuredClone(snapshot.carrier.body),detached)
  assert.notDeepEqual(detached,structuredClone(equipped.carrier.body))
  const reader=new TapeReader(tape)
  const logged=tape.moments.select(tape.start,tape.tick)
  assert.equal(logged[0].kind,'rack')
  assert.equal(reader.atTick(logged[0].tick-1).carrier.body,null)
  assert.deepEqual(structuredClone(reader.atTick(logged[0].tick).carrier.body),detached)
  assert.equal(logged.filter(m=>m.tick<2.6*120).length,1)
  for(const tick of [241,119,528,84,397,164,84,528]){
    assert.deepEqual(structuredClone(reader.atTick(tick).carrier),samples.get(tick))
  }
  assert.equal(samples.get(84).body,null)
  assert.ok(samples.get(119).body)
  assert.deepEqual(tape.moments.select(tape.start,tape.tick),logged)
})

test('a grazing scrape bends the stays while a hard hit on the opposite bank sheds the load',()=>{
  // With the wheels settled on the camber, -62° clears the first bank and
  // -60° nearly sheds the load. In between lies a real graze.
  const soft=approach(1949,-59.4,80,gorge,mountain[1])
  const hard=approach(1949,62,80,gorge,mountain[1])
  for(let tick=0;tick<820;tick++){
    soft.advance(n)
    hard.advance(n)
  }
  assert.ok(soft.carrier.wear>.3&&soft.carrier.wear<1&&!soft.carrier.body)
  const b=hard.carrier.body
  assert.ok(b&&hard.carrier.wear===1)
  for(const point of b.corners){
    const p=point.clone().applyQuaternion(b.q).add(b.x)
    assert.ok(p.y>=course.ground(p.x,p.z)-.04)
  }
})
