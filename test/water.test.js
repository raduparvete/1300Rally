import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Vehicle,neutralInput,stepSize} from '../src/physics.js'
import {tyreForces} from '../src/tyres.js'
import {displaceWater} from '../src/displacement.js'
import {sampleFilm,sampleWater,readSurvey,waterSurvey,waterCall} from '../src/hydrology.js'
import {roadWetness,roadWater} from '../src/surface.js'
import {liaisonLength} from '../src/liaison.js'
import {cars} from '../src/cars/index.js'
import {stages,paceNotes} from '../src/stages.js'
import {forkVehicle} from '../src/replay.js'

const spec=cars[0].dynamics
const straight={width:70,length:10000,surface:'asphalt',splits:[],sample:()=>({bank:0,slope:0,curvature:0,y:0})}
const flat=(wetness=1)=>new Vehicle(straight,spec,{rain:0,wetness})
// Hold road speed and steering rack constant to isolate the force response.
// No track positions here, so all four patches get the full assigned depth.
function rig(speed,left,right,brake=0,steer=0,wetness=1){
  const v=flat(wetness)
  v.steer=steer;v.gear=3;v.u=speed;v.brake=brake
  for(const t of v.tyres)Object.assign(t,{wet:wetness,normal:1,depth:t.side>0?right:left})
  let f
  for(let i=0;i<120;i++){
    v.elapsed+=stepSize
    f=tyreForces(v,false,straight.sample(),stepSize)
  }
  return {v,...f}
}

test('standing water reduces cornering progressively with speed and depth',()=>{
  let previous=1
  for(const kmh of [20,40,60,90]){
    const corner=depth=>rig(kmh/3.6,depth,depth,0,.04).lat
    const base=corner(0),thin=corner(1),deep=corner(6)
    assert.ok(base>thin&&thin>deep&&deep>0)
    const retained=deep/base
    assert.ok(retained<previous)
    previous=retained
    if(kmh===20)assert.ok(retained>.8)
    if(kmh===60)assert.ok(retained>.27&&retained<.5)
    if(kmh===90)assert.ok(retained<.2)
  }
})

test('drag at the submerged patch pulls towards the water and cancels in a centred pool',()=>{
  const dry=rig(20,0,0),left=rig(20,6,0),right=rig(20,0,6),both=rig(20,6,6)
  assert.ok(right.yaw>200)
  assert.ok(Math.abs(right.yaw+left.yaw)<1e-8)
  assert.equal(dry.yaw,0)
  assert.equal(both.yaw,0)
  assert.ok(both.acc<right.acc&&right.acc<dry.acc)
  assert.equal(right.v.tyres[0].waterDrag,0)
  assert.ok(right.v.tyres[2].waterDrag>160)
})

test('locking a wheel cannot restore grip while sliding across a pool',()=>{
  const brake=rig(20,6,6,1),rolling=rig(20,6,6)
  assert.ok(brake.acc<rolling.acc&&brake.acc>rig(20,0,0,1).acc*.65)
  const v=brake.v,t=v.tyres[0]
  assert.ok(Math.abs(t.speed)<1e-8)
  assert.equal(t.lift,rolling.v.tyres[0].lift)
  const initial=t.lift
  t.depth=0
  for(let i=0;i<70;i++){
    const before=t.lift
    tyreForces(v,false,straight.sample(),stepSize)
    assert.ok(t.lift<before)
    if(!i)assert.ok(t.lift>.85*initial&&t.waterDrag===0)
  }
  assert.ok(t.lift<.005)
})

test('clearance depends on actual line and time between axles, even above 108 km/h',()=>{
  for(const speed of [15,39,-12]){
    const v=flat()
    v.u=speed
    const [f,r]=v.tyres,lead=speed>0?f:r,trail=speed>0?r:f
    for(let i=0;i<130;i++){
      v.elapsed+=stepSize
      for(const wheel of [lead,trail]){
        const station=v.elapsed*speed+(wheel.front?spec.wheelbase:0)
        Object.assign(wheel,{load:2150,station,depth:7,across:-.65})
        displaceWater(v,wheel,wheel===f?r:f,speed,0,stepSize)
      }
      assert.equal(lead.freeDepth,7)
      if(i>40)assert.ok(trail.freeDepth>3&&trail.freeDepth<5)
    }
    const clone=forkVehicle(v)
    assert.notEqual(clone.tyres[v.tyres.indexOf(lead)].trail,lead.trail)
    trail.across+=.28
    displaceWater(v,trail,lead,speed,0,stepSize)
    assert.equal(trail.freeDepth,7)
    v.elapsed+=1;trail.across=-.65
    displaceWater(v,trail,lead,speed,0,stepSize)
    assert.equal(trail.freeDepth,7)
  }
})

test('CPU water follows the texture texels including every 256 m seam and under cover',()=>{
  for(const track of [stages[0],stages[1],stages.find(t=>t.id==='transalpina')]){
    const map=waterSurvey(track),columns=map.width/map.strips
    const stride=map.channels
    assert.equal(columns,49)
    for(let strip=0;strip<map.strips;strip++)for(let col=0;col<columns;col++){
      const s=256*strip-liaisonLength,d=(2*col/(columns-1)-1)*map.half
      const x=(col+strip*columns)*stride
      const expected=.35+.002*map.bytes[x]
      assert.ok(Math.abs(readSurvey(map,s,d)-expected)<1e-7)
      if(stride===2){
        assert.ok(Math.abs(sampleFilm(track,s,d,1)-map.bytes[x+1]/255)<1e-7)
        assert.ok(Math.abs(sampleFilm(track,s,d,1)-roadWetness(track,s,d,1))<.002)
      }
      if(strip){
        const prev=x+stride*((map.height-1)*map.width-columns)
        for(let i=0;i<stride;i++)assert.equal(map.bytes[x+i],map.bytes[prev+i])
        assert.ok(Math.abs(readSurvey(map,s-1e-6,d)-readSurvey(map,s+1e-6,d))<1e-5)
      }
      const wet=roadWetness(track,s,d,1),t={}
      sampleWater(track,s,d,wet,0,t)
      assert.ok(Math.abs(t.water-roadWater(expected,wet))<1e-7)
      assert.ok(t.depth>=0&&t.depth<=12)
    }
  }
  const alpine=stages[0]
  for(let s=350;s<420;s+=.25){
    const t={}
    sampleWater(alpine,s,0,roadWetness(alpine,s,0,.92),0,t)
    assert.equal(t.depth,0)
  }
})

test('Bâlea opens with a right-side sheet and later a flooded bend, Mărișel stays dry',()=>{
  const v=new Vehicle(stages[0],spec)
  const pass=s=>{
    v.recover(s);v.u=20;v.gear=3
    for(let i=0;i<48;i++)v.advance({...neutralInput(),gas:.6})
    return v.tyres.map(t=>t.lift)
  }
  const [lf,lr,rf,rr]=pass(52)
  assert.ok(lf===0&&lr===0&&rf>.54&&rr>.35&&v.rate>.012)
  assert.ok(pass(141).every(x=>x>.41))
  const dry=new Vehicle(stages[2],spec)
  dry.u=20
  for(let i=0;i<120;i++)dry.advance(neutralInput())
  assert.ok(dry.tyres.every(t=>t.depth===0&&t.lift===0&&t.waterDrag===0&&!t.trail))
})

test('major water calls align with wet tyre paths and disappear on dry roads',()=>{
  for(const [i,t] of stages.entries()){
    const wet=i===0?.92:1
    let count=0
    for(const note of t.notes){
      assert.equal(waterCall(t,note,.26),null)
      const sheet=waterCall(t,note,wet)
      if(!sheet)continue
      const [s,d]=sheet
      count++
      assert.ok(s+sheet[2]>=note.s&&s<note.s+note.len)
      assert.ok(roadWater(readSurvey(waterSurvey(t),s,d),wet)>.55)
    }
    assert.equal(count,[6,7,0,0,0,7,0,6,0,7][i],t.id)
  }
  const t=stages[1]
  assert.equal(waterCall(t,paceNotes(t,3035,24)[0],1)[0],3196)
})

test('on the dry ridge the off-camber spring wets the front right then rear left tyre',()=>{
  const track=stages.find(t=>t.id==='transalpina')
  const v=new Vehicle(track,spec)
  function cross(s){
    v.recover(s)
    v.u=20;v.gear=3
    v.advance(neutralInput())
    return v.tyres.map(t=>t.depth>1)
  }
  cross(2220)
  assert.ok(v.tyres.every(t=>t.wet>.8))
  for(const s of [3120,3430,3590,3800]){
    cross(s)
    assert.ok(v.tyres.every(t=>t.wet<.12&&t.depth===0))
  }
  assert.deepEqual(cross(3524),[false,false,true,false])
  assert.deepEqual(cross(3526),[true,false,false,true])
  assert.deepEqual(cross(3528),[false,true,false,false])
  assert.equal(v.wetness,sampleFilm(track,v.s,v.offset,v.climate.wetness))
})
