import test from 'node:test'
import assert from 'node:assert/strict'
import {stages} from '../src/stages.js'
import {cars} from '../src/cars/index.js'
import {Vehicle,neutralInput} from '../src/physics.js'
import {snowAt,bankHeight,newSnow} from '../src/snow.js'
import {press} from '../src/snowContact.js'
import {frictionOf,tyreSets,tyreKeys,stockTyre,treadFactors} from '../src/tyreSets.js'

const winter=stages.find(t=>t.winter),dacia=cars.find(c=>c.id==='1300-17').dynamics
const spec=(id,tyreSet)=>({...cars.find(c=>c.id===id).dynamics,tyreSet})
const manual={transmission:'automatic',sensitivity:1}

// A level, straight road with one kind of snow from end to end.
const field=(line,grade=0,ice=[])=>({
  id:'test-'+line.join(),width:5.2,length:4000,winter:true,surface:'mixed',sections:[[0,4000,'asphalt','']],seams:[],
  points:[{}],potholes:[],splits:[1e6],entryLimit:-100,recce:{line:[[-1e4,...line],[1e4,...line]],ice},
  sample:s=>({x:0,y:s*grade,z:-s,s,heading:0,slope:grade,bank:0,curvature:0})
})
const loose=field([1,.075,0,0,0,0,0]),packed=field([1,0,0,0,0,0,1])

function stop(track,set,from=50){
  const v=new Vehicle(track,spec('1300-17',set))
  v.s=500;v.u=from/3.6
  const start=v.s
  for(let i=0;i<120*40&&v.u>.05;i++)v.advance({...neutralInput(),brake:1},manual)
  return v.s-start
}

test('peak friction follows the approved table for the standard Dacia',()=>{
  const table={
    road:[.91,.58,.59,.32,.19,.36,.07],gravel:[.84,.55,.67,.43,.27,.42,.09],
    snow:[.79,.56,.63,.45,.37,.46,.15],studded:[.7,.42,.61,.46,.5,.44,.4]
  }
  for(const [set,row] of Object.entries(table)){
    const at=c=>frictionOf(dacia,set,{...newSnow(),wet:1,...c})
    const got=[at({bare:1,kind:'asphalt',wet:0}),at({bare:1,kind:'cobbles'}),at({bare:1,kind:'gravel'}),at({mud:1}),at({packed:1}),at({slush:1}),at({ice:1})]
    got.forEach((v,i)=>assert.ok(Math.abs(v-row[i])<.02,`${set} ${i}: ${v.toFixed(3)} for ${row[i]}`))
  }
  // Studs win on ice and lose on stone. Snow tyres are the all-round choice.
  assert.ok(tyreSets.studded.ice>2.5*tyreSets.snow.ice&&tyreSets.studded.stone<.8*tyreSets.snow.stone)
})

test('every point of the winter road has one set of shares and a sensible depth',()=>{
  const c=newSnow(),seen={}
  for(let s=-220;s<winter.length+180;s+=3.1)for(let d=-6;d<=6;d+=.37){
    snowAt(winter,s,d,c)
    const sum=c.bare+c.packed+c.loose+c.slush+c.ice+c.mud
    assert.ok(Math.abs(sum-1)<1e-9&&Math.min(c.bare,c.packed,c.loose,c.slush,c.ice,c.mud)>=0,`${s} ${d}: ${sum}`)
    assert.ok(c.depth>=0&&c.depth<.34&&c.level>=c.firm-1e-9,`${s} ${d}: ${c.depth}`)
    const bank=bankHeight(winter,s,d)
    assert.ok(bank>=0&&bank<.75)
    for(const k of ['bare','packed','loose','slush','ice','mud'])if(c[k]>.6)seen[k]=(seen[k]||0)+1
  }
  for(const k of ['bare','packed','loose','slush','ice','mud'])assert.ok(seen[k]>20,`little ${k}`)
  // Mud belongs to the gravel. The arches keep the snow out.
  assert.ok(snowAt(winter,1200,.7).mud>0||snowAt(winter,1201,-.7).mud>0)
  for(let s=1900;s<3800;s+=9)assert.equal(snowAt(winter,s,.7).mud,0)
  for(const gate of winter.passages)assert.ok(snowAt(winter,(gate.from+gate.to)/2,0).bare>.7&&bankHeight(winter,(gate.from+gate.to)/2,gate.right)<.02)
})

test('the snow at a point does not depend on what was asked before',async()=>{
  // A second copy of the module knows nothing of the first one's questions.
  const other=await import('../src/snow.js?asked-backwards')
  const read=(from,track,s,d)=>[...Object.values(from.snowAt(track,s,d)),from.bankHeight(track,s,d)]
  const places=[],here={snowAt,bankHeight}
  for(let s=-30;s<winter.length;s+=23.7)for(const d of [-3.4,-2.6,-.7,0,.7,2.6,3.4])places.push([s,d])
  const first=places.map(([s,d])=>read(here,winter,s,d))
  for(let i=places.length-1;i>=0;i--){
    const [s,d]=places[i]
    // Another road at the same station, then the far edge of this one.
    read(other,loose,s,d);other.bankHeight(winter,s,-d)
    assert.deepEqual(read(other,winter,s,d),first[i],`${s} ${d}`)
  }
})

test('a car stops from 50 km/h on packed snow as measured: about 32 m on winter tyres, 63 m on summer tyres',()=>{
  const snow=stop(packed,'snow'),road=stop(packed,'road')
  assert.ok(snow>28&&snow<36,`snow tyres ${snow.toFixed(1)} m`)
  assert.ok(road>55&&road<70,`road tyres ${road.toFixed(1)} m`)
  const order=tyreKeys.map(k=>stop(packed,k))
  assert.ok(order[0]>order[1]&&order[1]>order[2]&&order[2]>order[3],order.map(v=>v.toFixed(1)).join(' '))
  // Locked wheels pile up loose snow in front of them.
  assert.ok(stop(loose,'snow')<snow&&stop(loose,'road')<road)
})

test('loose snow drags more than packed snow, and a wheel track rolls easier than fresh snow',()=>{
  const coast=(track,v=new Vehicle(track,spec('1300-17','snow')))=>{
    v.recover(500);v.u=14
    for(let i=0;i<120*5;i++)v.advance(neutralInput(),manual)
    return [v.s-500,v]
  }
  const [deep,car]=coast(loose),[firm]=coast(packed)
  assert.ok(firm>deep+4,`${firm.toFixed(1)} against ${deep.toFixed(1)}`)
  const [again]=coast(loose,car)
  // The rear wheels already follow in the track of the front ones, so the
  // second pass only saves the front pair their work.
  assert.ok(again>deep+1,`second pass ${again.toFixed(1)} after ${deep.toFixed(1)}`)
  const c=snowAt(loose,520,0),before=frictionOf(dacia,'snow',c),depth=c.depth
  press(c,.9)
  assert.ok(frictionOf(dacia,'snow',c)>before&&c.depth<depth*.4)
})

const climb=(id,set,grade,seconds=14)=>{
  const v=new Vehicle(field([.4,.04,.4,0,.1,0,1],grade),spec(id,set))
  v.s=300
  let reached=Infinity
  for(let i=0;i<120*seconds;i++){
    // A careful foot, holding the driven wheels just past their peak.
    v.advance({...neutralInput(),analog:true,gas:Math.max(.12,.8-1.6*v.wheelSlip)},manual)
    if(v.speed>=40&&reached===Infinity)reached=v.elapsed
  }
  return {metres:v.s-300,reached}
}
test('road tyres can start on the climb to the citadel, and the driven axle decides who climbs best',()=>{
  const steepest=Math.max(...winter.points.slice(2100,3200).map(p=>p.slope))
  assert.ok(steepest>.08)
  for(const car of cars.filter(c=>!c.dynamics.driven||c.dynamics.driven==='front')){
    const up=climb(car.id,'road',steepest)
    assert.ok(up.metres>12,`${car.id} moved ${up.metres.toFixed(1)} m`)
  }
  const usual=climb('1300-17','snow',steepest).reached
  for(const id of ['1100-s','1304-r'])assert.ok(climb(id,'snow',steepest).reached<usual,id)
})

test('a deep bank slows the car and turns it, but never throws it backwards',()=>{
  const banked=field([1,.04,0,0,0,.4,1]),v=new Vehicle(banked,dacia)
  Object.assign(v,{s:500,u:17,offset:1.72,yaw:.09})
  let lowest=Infinity,most=0
  for(let i=0;i<120*2.4;i++){
    v.advance(neutralInput(),manual)
    lowest=Math.min(lowest,v.u);most=Math.max(most,v.plough)
  }
  const free=new Vehicle(field([1,.04,0,0,0,0,1]),dacia)
  Object.assign(free,{s:500,u:17,offset:1.72,yaw:.09})
  for(let i=0;i<120*2.4;i++)free.advance(neutralInput(),manual)
  assert.ok(most>.3,`${most}`)
  assert.ok(v.u<free.u-1.5&&lowest>=-.01,`${v.u.toFixed(1)} against ${free.u.toFixed(1)}`)
  assert.equal(v.impactCount,0)
})

test('the usual tyres leave every other stage as it was, and the others trade one surface for another',()=>{
  for(const track of stages.filter(t=>!t.winter)){
    assert.deepEqual({...treadFactors(track,stockTyre(track))},{asphalt:1,gravel:1,verge:1,drainage:1})
    assert.equal(new Vehicle(track,dacia).tyreSet,track.surface==='gravel'?'gravel':'road')
  }
  assert.ok(treadFactors(stages[0],'studded').asphalt<.8)
  assert.ok(treadFactors(stages.find(t=>t.surface==='gravel'),'road').gravel<.9)
  assert.equal(stockTyre(winter),'snow')
})
