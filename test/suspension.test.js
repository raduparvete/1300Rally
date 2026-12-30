import test from 'node:test'
import assert from 'node:assert/strict'
import {Vehicle,neutralInput,stepSize,steeringRatio} from '../src/physics.js'
import {stages} from '../src/stages.js'
import {cars} from '../src/cars/index.js'
import {Sound} from '../src/audio.js'
import {driverInput} from '../tools/pilot.js'

const spec=cars[0].dynamics
const straight={width:7,sample:()=>({bank:0,slope:0,curvature:0}),surface:'asphalt',length:200,
  potholes:[{s:10,d:spec.track/2,a:.32,b:.43,depth:.083}],splits:[]}
function pass(offset,course=straight){
  const car=new Vehicle(course,spec)
  car.u=14
  car.offset=offset
  car.gear=2
  const hits=[],audio=[],sound=new Sound()
  // Keep the real audio event routing, and stub Web Audio parameters only.
  const param={setTargetAtTime(value){assert.ok(Number.isFinite(value))}}
  const chan={gain:param,freq:param,frequency:param,rate:param}
  Object.assign(sound,{ctx:{currentTime:0},voices:{clips:{},drive(){},wipe(){}},tyre:'thump',clunk:'rattle',hit:(...args)=>audio.push(args)})
  for(const name of ['cabin','inlet','pipe','bus'])sound[name]=chan
  let deepest=0,roll=0,jolt=0
  for(let i=0;i<320;i++){
    const count=car.bumpCount
    car.advance(neutralInput(),{transmission:'manual'})
    if(car.bumpCount>count)hits.push({s:car.s,side:car.bumpSide})
    deepest=Math.min(deepest,...car.view.wheelDrop)
    jolt=Math.max(jolt,Math.abs(car.shake))
    roll=Math.max(roll,Math.abs(car.kickRoll))
    if(i%3===0){
      sound.ctx.currentTime=car.elapsed
      sound.update(car,cars[0].sound,0)
    }
  }
  return {car,hits,deepest,roll,jolt,audio:audio.filter(x=>x[0]==='thump')}
}
test('steering follows one rack angle with bounded travel and self-centring',()=>{
  const car=new Vehicle(straight,spec)
  for(const turn of [1,-1,1,0]){
    let maxRate=0
    for(let i=0;i<350;i++){
      const before=car.view.steeringAngle
      car.advance({...neutralInput(),turn})
      const {steeringAngle}=car.view
      assert.equal(steeringAngle,car.steer*steeringRatio)
      maxRate=Math.max(maxRate,Math.abs(steeringAngle-before)/stepSize)
    }
    assert.ok(maxRate<=10.301)
    assert.ok(Math.abs(car.steer-spec.maxSteer*turn)<.00025)
  }
})
test('right-hand pothole produces two distinct audible impacts a wheelbase apart and settles',()=>{
  const {car,hits,deepest,roll,jolt,audio}=pass(0)
  assert.deepEqual(hits.map(h=>h.side),[1,1])
  assert.ok(Math.abs(hits[1].s-hits[0].s-spec.wheelbase)<.16)
  assert.equal(audio.length,2)
  assert.ok(audio.every(a=>a[4]>0))
  assert.ok(deepest<-.025 && deepest>=-.084)
  assert.ok(roll>.003 && jolt>.05)
  assert.ok(Math.abs(car.kickRoll)<.00001)
  car.recover(1)
  assert.deepEqual(car.view.wheelDrop,[0,0,0,0])
  assert.equal(car.bumpCount,0)
})
test('straddling a pothole leaves both tyres and the suspension undisturbed',()=>{
  const {hits,deepest,jolt,audio}=pass(.64)
  assert.deepEqual(hits,[])
  assert.deepEqual(audio,[])
  // Engine braking also moves the chassis. Compare to the same coast
  // on a road with no hole, isolating the tyre/ground contact.
  const baseline=pass(.64,{...straight,potholes:[]})
  assert.equal(deepest,baseline.deepest)
  assert.equal(jolt,baseline.jolt)
})
test('stage damage lies on each road and repeats on every run',()=>{
  for(const track of stages){
    assert.ok(track.potholes.length>=16)
    let previous=0
    for(const h of track.potholes){
      assert.ok(h.s>previous && h.s+h.b<track.length)
      assert.ok(h.depth>0 && h.depth<.11 && Math.abs(h.d)+h.a<track.width/2)
      previous=h.s
    }
    const car=new Vehicle(track,spec)
    const drive=()=>{
      car.recover(0)
      // The road to the dam and the hillclimbs start inside a bend, so they
      // need steering. The first holes on Drumul Poienii lie at its edges.
      const far=track.id==='poiana'?1200:40
      const from=car.elapsed
      while(car.s<far && car.elapsed-from<130)car.advance(track.dam||track.hillclimb?driverInput(car,12):{...neutralInput(),gas:1})
      return car.bumpCount
    }
    const hits=drive()
    assert.ok(hits>=2)
    assert.equal(drive(),hits)
  }
})
