import {resultsScreen} from '../src/menus.js'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {RallyTape} from '../src/replay.js'
import {stages,rallyStages} from '../src/stages.js'
import {cars} from '../src/cars/index.js'
import {Vehicle} from '../src/physics.js'
import {packLine,unpackLine,recordKey,classify,sectors,PersonalLine,rallyKey,lineKey,difference,rallyTime} from '../src/timing.js'
import {driverInput} from '../tools/pilot.js'

test('saved lines agree with all stages to a hundredth after the first metre',()=>{
  for(const track of stages){
    const v=new Vehicle(track,cars[0].dynamics),t=new RallyTape(),poses=[]
    while(!v.finished&&v.elapsed<(track.winter||track.hillclimb?500:300)){
      t.advance(v,driverInput(v))
      poses.push([v.s,v.time,v.offset,v.yaw])
    }
    assert.ok(v.finished,track.name)
    const pack=packLine(t)
    // A run on snow or up a mountain on gravel takes half as long again.
    assert.ok(pack.points.length<(track.hillclimb?115000:track.winter?100000:70000))
    const line=unpackLine(JSON.parse(JSON.stringify(pack)),track,v)
    assert.ok(line)
    let max=0
    for(const [s,time,offset,yaw] of poses){
      if(s<1)continue
      const pose=line.pose(Math.min(time,line.end))
      max=Math.max(max,Math.abs(line.delta(s,time)))
      assert.ok(Math.abs(s-pose.s)<.021,'s '+s)
      assert.ok(Math.abs(offset-pose.offset)<.02)
      assert.ok(Math.abs(yaw-pose.yaw)<.01)
    }
    assert.ok(max<.01)
    assert.equal(line.pose(v.time+2),null)
    assert.ok(Math.abs(line.delta(track.length,v.time+2)-2)<1e-6)
    assert.equal(unpackLine(pack,track,{time:v.time+.001}),null)
    assert.equal(unpackLine(pack,stages[(stages.indexOf(track)+1)%3],v),null)
  }
})
test('comparison survives a spin, a reverse and an unshown five-second recovery',()=>{
  const base={offset:0,yaw:3.1,penalty:0,steer:0,brake:0,roll:0,pitch:0,heave:0}
  const points=[[0,0],[1,1],[8,2],[6,4],[9,5],[10,11,5],[11,12,5]].map(([s,time,penalty=0])=>({...base,s,time,penalty}))
  points[3].yaw=-3.1
  const road=new PersonalLine(points)
  assert.equal(road.delta(8,3),1)
  assert.ok(Math.abs(road.delta(6,1)+5/7)<1e-10)
  assert.ok(Math.abs(road.delta(8.7,4.9))<1e-5)
  assert.ok(Math.abs(road.delta(9.7,5.7))<1e-5)
  assert.equal(road.delta(10,6),-5)
  assert.equal(road.pose(7),null)
  assert.equal(road.pose(11).offset,0)
  assert.ok(Math.abs(road.pose(3).yaw-Math.PI)<1e-10)
  assert.equal(road.delta(-2,3.8),3.8)
})
test('delta packing preserves reverse motion, remote recoveries and the original pose format',()=>{
  const values={offset:-.75,yaw:.25,roll:.04,pitch:-.027,heave:.033,steer:.14,brake:.4,penalty:0}
  const track=stages[3]
  const trace=[
    {tick:0,s:0}, {tick:8,s:1.04}, {tick:16,s:.45,outside:true},
    {tick:2558,s:411.65,penalty:5}, {tick:2566,s:412.44,penalty:5},
    {tick:21000,s:track.length,penalty:5}
  ].map(p=>({...values,...p}))
  const tape={tick:trace.at(-1).tick,trace}
  const best={time:tape.tick/120+5},record=packLine(tape)
  assert.equal(record.format,2)
  const raw=atob(record.points),line=unpackLine(record,track,best)
  assert.equal(raw.length,3*17+3*12)
  assert.deepEqual(line.points.map(p=>Math.round(p.s*100)),trace.map(p=>Math.round(p.s*100)))
  assert.equal(line.points[2].outside,true)
  assert.equal(line.points[3].penalty,5)
  assert.equal(line.pose(8),null)
  for(let i=0;i<raw.length;i++)assert.equal(unpackLine({...record,points:btoa(raw.slice(0,i))},track,best),null)
  assert.equal(unpackLine({...record,points:btoa('X'+raw)},track,best),null)
  // Two absolute frames in the 16-byte legacy layout on the unchanged gorge.
  const legacy=Uint8Array.of(
      0,0,0,0,1,244, 0,0,0,0,0,0,0,0,0,0,
      0,0x52,0x08,4,0xb0,0x64, 0xfd,0x12,9,0xc4,29,236,33,28,102,1)
  const original=unpackLine({format:1,points:btoa(String.fromCharCode(...legacy))},track,best)
  assert.deepEqual(original.points.at(-1),line.points.at(-1))
})

test('invalid saved lines are ignored without discarding best times',()=>{
  const track=stages[0],best={time:120,splits:[34,83]}
  for(const points of [0,null,'','&????',btoa('123'),btoa(' '.repeat(64))]){
    assert.equal(unpackLine({format:1,points},track,best),null)
  }
  assert.equal(unpackLine(null,track,best),null)
  assert.equal(unpackLine({format:2,points:''},track,best),null)
  assert.notEqual(lineKey(cars[0],track),lineKey(cars[0],stages[2]))
  assert.notEqual(lineKey(cars[0],track),lineKey({id:'another'},track))
})
test('a time trial compares individual sectors against the run that held the record',()=>{
  const track=stages[0],records={}
  const a={track,time:160,splits:[41,100]}
  assert.equal(classify(a,records,false,[160],3).best,true)
  const b={track,time:159,splits:[43,98]}
  const result=classify(b,records,false,[159],3)
  assert.equal(result.target,160)
  assert.equal(result.best,true)
  assert.deepEqual(result.times,[43,55,61])
  assert.deepEqual(result.deltas,[2,-4,1])
  assert.deepEqual(result.reference,sectors(a))
  assert.equal(records[recordKey(track)].time,159)
  assert.equal(records[rallyKey],undefined)
  assert.equal(difference(-.00002),'±0.000')
  assert.equal(difference(.78),'+0.780')
  assert.equal(difference(-.128,2),'−0.13')
})
test('rounded sector differences and individual stage times add to the displayed totals',()=>{
  const track=stages[1]
  const previous={time:157.05,splits:[54.55,108.6666667]}
  const v={track,time:173.3333333333,splits:[59.275,118.683333333333]}
  const score=classify(v,{[recordKey(track)]:previous},false,[v.time],3)
  const ms=x=>Math.round(x*1000)
  assert.equal(score.deltas.map(ms).reduce((a,b)=>a+b,0),ms(score.total-score.target))
  assert.equal(score.sectors.map(ms).reduce((a,b)=>a+b,0),ms(score.total))
  const times=[175.5583333333,154.6583333333,162.375]
  const rally=classify(v,{},true,times,3)
  assert.equal(rally.total,492.591)
  const legacy={time:492.5916666666,splits:times}
  assert.equal(rallyTime(legacy),492.591)
  const tied=classify(v,{[rallyKey]:legacy},true,times,3)
  assert.equal(tied.target,tied.total)
  assert.equal(tied.rallyBest,false)
})
test('each rally leg compares to that leg of the previous fastest full rally',()=>{
  const records={[rallyKey]:{time:530,splits:[178,152,200]}}
  const times=[170,158,198]
  for(let i=0;i<3;i++){
    const t=times[i],track=stages[i]
    const row=classify({track,time:t,splits:[40,109]},records,true,times.slice(0,i+1),3)
    assert.equal(row.complete,i===2)
    assert.equal(row.rallyBest,i===2)
    assert.equal(row.target,[178,330,530][i])
    assert.equal(row.deltas[i],[-8,6,-2][i])
    assert.equal(records[rallyKey].time,i===2?526:530)
    assert.equal(records[recordKey(track)].time,t)
  }
  assert.deepEqual(records[rallyKey].splits,times)
})

test('rally results show a stage-specific clock with the sector table',()=>{
  const v={track:stages[1],time:150,splits:[53,104]}
  const records={[rallyKey]:{time:518,splits:[180,162,176]},[recordKey(v.track)]:{time:146,splits:[50,102]}}
  const score=classify(v,records,true,[176,150],3)
  const html=resultsScreen(v,true,score,1,86)
  assert.match(html,/resultScore legs.+5:26.000.+faster.*−16.000/s)
  assert.match(html,/resultScore sectors.+2:30.000.+slower.*\+4.000/s)
  assert.match(html,/class="upcoming".+Apuseni/)
  assert.doesNotMatch(html,/NaN|undefined/)
})

test('each stage has one layout and only matching records and ghosts count',()=>{
  const keys=['balea-r5','santa-r5','apuseni-r5','bicaz-r1','dobrogea-r1','transalpina-r1','sighisoara-r1','vidraru-r1']
  assert.deepEqual(stages.map(recordKey),[...keys,'costila-r1','poiana-r1'])
  assert.equal(new Set(stages.map(t=>t.id)).size,10)
  assert.equal(rallyStages.reduce((s,t)=>s+t.length,0),28436)
  const records={'rally-r7':{time:5,splits:[1,1,1,1,1]},'rally-r8':{time:6,splits:[1,1,1,1,1,1]},'rally-r9':{time:7,splits:[1,1,1,1,1,1,1]}}
  const times=[]
  for(const [i,t] of rallyStages.entries()){
    records[t.id+'-r4']={time:1,splits:[.2,.7]}
    const trial={track:t,time:223+i,splits:[73,144]}
    times.push(trial.time)
    const result=classify(trial,records,true,times,rallyStages.length)
    assert.equal(result.best,true)
    assert.equal(records[keys[i]].time,trial.time)
    assert.notEqual(lineKey(cars[0],t),lineKey(cars[0],{...t,recordsId:t.id+'-r4'}))
  }
  assert.equal(records[rallyKey].time,times.reduce((a,b)=>a+b))
  assert.equal(records['rally-r7'].time,5)
  assert.equal(records['rally-r8'].time,6)
})
