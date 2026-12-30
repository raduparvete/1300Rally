import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {stages,rallyStages} from '../src/stages.js'
import {cars} from '../src/cars/index.js'
import {stageNumber} from '../src/itinerary.js'
import {stagesScreen,resultsScreen} from '../src/menus.js'
import {classify,eventKey,rallyKey,recordKey} from '../src/timing.js'
import {stageAfter} from '../src/rally.js'
import {liaisonLength} from '../src/liaison.js'

const climbs=stages.filter(t=>t.hillclimb)
test('the two hillclimbs come after the eight stages of the rally and are not part of it',()=>{
  assert.deepEqual(rallyStages.map(t=>t.id),['balea','santa','apuseni','bicaz','dobrogea','transalpina','sighisoara','vidraru'])
  assert.deepEqual(climbs.map(t=>t.id),['costila','poiana'])
  assert.deepEqual(stages,[...rallyStages,...climbs])
  assert.deepEqual(stages.map((_,i)=>stageNumber(i)).slice(6),['SS 07','SS 08','HC 01','HC 02'])
  assert.equal(new Set(stages.map(recordKey)).size,stages.length)
})
test('the full rally leads from stage to stage and ends after the eighth',()=>{
  const visited=[]
  for(let i=0,done=0;;){
    visited.push(i);done++
    if(done===rallyStages.length)break
    i=stageAfter(true,done,i)
  }
  assert.deepEqual(visited,[0,1,2,3,4,5,6,7])
  assert.equal(stageAfter(true,8,7),0,'a new rally starts at the first stage')
  assert.equal(stageAfter(false,1,9),9,'a hillclimb leads back to itself')
})
test('an existing save keeps its rally total and every single time',()=>{
  const saved=()=>({[rallyKey]:{time:1600,splits:Array(8).fill(200)},[recordKey(stages[0])]:{time:200,splits:[60,130]}})
  const records=saved(),v={track:stages[7],time:199,splits:[60,120]}
  const score=classify(v,records,true,[...Array(7).fill(200),199],rallyStages.length,Array(8).fill(false))
  assert.ok(score.complete&&score.rallyBest)
  assert.equal(records[rallyKey].splits.length,8)
  assert.equal(eventKey(Array(8).fill(false),rallyStages.length),'rally-r10')
  const climb=saved(),run=classify({track:climbs[0],time:150,splits:[50,100]},climb,false,[150],rallyStages.length,null)
  assert.ok(run.best&&!run.complete)
  assert.deepEqual(climb[rallyKey],saved()[rallyKey])
})
test('time trial lists the climbs under a heading of their own, the full rally does not list them',()=>{
  const settings={dynamic:false},trial=stagesScreen(false,{},cars[0],false,settings),rally=stagesScreen(true,{},cars[0],false,settings)
  assert.equal(trial.match(/data-act="stage:/g).length,10)
  assert.ok(trial.indexOf('Hillclimb')>trial.indexOf('stage:7')&&trial.indexOf('Hillclimb')<trial.indexOf('stage:8'))
  assert.match(trial,/<small>HC<\/small>01[\s\S]*<small>HC<\/small>02/)
  assert.equal(rally.match(/data-act="stage:/g).length,8)
  assert.ok(!/Hillclimb|Coștila/.test(rally))
  assert.match(rally,/All 8 stages/)
  const total=rallyStages.reduce((m,t)=>m+t.length,0)
  assert.ok(rally.includes((total/1000).toFixed(2)+' km'))
})
test('the result of a hillclimb calls it that',()=>{
  const v={track:climbs[1],time:170,splits:[60,110],penalty:0,spec:{},topSpeed:40}
  const html=resultsScreen(v,false,classify(v,{},false,[170],rallyStages.length,null),9,44)
  assert.match(html,/Hillclimb · HC 02 · Drumul Poienii/)
})

const facts={
  // Corners to be found on the map, as a place, a direction and a turn in degrees.
  costila:{length:[4800,5050],climb:[290,325],tight:11.1,grade:[-.135,.165],surface:'gravel',
    hairpins:[[1010,1060],[1260,1320],[2550,2630],[3120,3390],[4540,4610],[4800,4870]]},
  poiana:{length:[4960,5040],climb:[225,250],tight:12.4,grade:[-.05,.1],surface:'asphalt',hairpins:[[1000,1090]]}
}
for(const track of climbs)test(`${track.name} follows the mapped road and climbs as much as the real one`,()=>{
  const want=facts[track.id],mapped=JSON.parse(readFileSync(new URL(`../tools/hillclimbs/${track.id}-road.json`,import.meta.url)))
  const toLine=(x,z)=>{
    let best=Infinity
    for(let i=1;i<mapped.length;i++){
      const [ax,az]=mapped[i-1],[bx,bz]=mapped[i],dx=bx-ax,dz=bz-az
      const u=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)))
      best=Math.min(best,Math.hypot(x-ax-u*dx,z-az-u*dz))
    }
    return best
  }
  assert.equal(track.surface,want.surface)
  assert.ok(track.length>want.length[0]&&track.length<want.length[1],`${track.length} m`)
  const climb=track.points.at(-1).y-track.points[0].y
  assert.ok(climb>want.climb[0]&&climb<want.climb[1],`climbs ${climb.toFixed(0)} m`)
  for(const [i,p] of track.points.entries()){
    assert.ok(toLine(p.x,p.z)<3,`${toLine(p.x,p.z).toFixed(1)} m from the map at ${p.s}`)
    assert.ok(Math.abs(p.curvature)<1/want.tight,`radius ${(1/p.curvature).toFixed(1)} at ${p.s}`)
    if(!i)continue
    const rise=p.y-track.points[i-1].y
    assert.ok(rise>want.grade[0]&&rise<want.grade[1],`grade ${rise.toFixed(3)} at ${p.s}`)
  }
  for(const [from,to] of want.hairpins)
    assert.ok(track.points.slice(from,to).some(p=>Math.abs(p.curvature)>1/16.5),`no hairpin between ${from} and ${to}`)
  assert.ok(Math.abs(track.points[0].curvature)<1/60,'the clock starts on a straight')
  for(const [from,to] of [[-liaisonLength-20,20],[track.length-20,track.length+liaisonLength+20]])for(let s=from;s<to;s++){
    const a=track.sample(s),b=track.sample(s+1)
    assert.ok(Math.abs(Math.hypot(b.x-a.x,b.z-a.z)-1)<.005&&Math.abs(b.y-a.y)<.17&&Math.abs(b.heading-a.heading)<.13,`kink at ${s}`)
  }
  assert.ok(track.notes.length>14&&track.splits.length===2)
})
