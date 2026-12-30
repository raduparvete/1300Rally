import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Object3D,PerspectiveCamera,Vector3 as V} from 'three'
import {stagePoint,stages} from '../src/stages.js'
import {cars} from '../src/cars/index.js'
import {PanShot,RallyDirector,editList} from '../src/director.js'
import {frameSubject,placeCar} from '../src/photography.js'
import {RallyTape,ticksPerSecond} from '../src/replay.js'
import {neutralInput,Vehicle} from '../src/physics.js'
import {driverInput} from '../tools/pilot.js'
import {build} from './stageWorld.js'
import {sightLines} from '../src/world/linesOfSight.js'
import {bodyTargets,obstacles} from '../src/still.js'

const spec=cars[0].dynamics
const car=new Object3D(),camera=new PerspectiveCamera()
const extent=Array.from({length:8},(_,i)=>new V((i&1?1:-1)*.92,i&2?1.46:0,(i&4?1:-1)*2.21))
const point=new V()
function bounds(v,track,shot,aspect){
  camera.aspect=aspect
  placeCar(car,v,track)
  shot.place(camera,car,{...v,track,spec},{})
  camera.updateProjectionMatrix()
  frameSubject(camera,shot)
  camera.updateMatrixWorld()
  const corners=extent.map(p=>{
    point.copy(p).applyQuaternion(car.quaternion).add(car.position).project(camera)
    return Math.max(Math.abs(point.x),Math.abs(point.y))
  })
  return Math.max(...corners)
}
test('all projected corners stay in frame through the pans at each stage',()=>{
  for(const track of stages){
    const v=new Vehicle(track,spec),tape=new RallyTape()
    while(!v.finished&&v.elapsed<(track.winter||track.hillclimb?500:300))tape.advance(v,driverInput(v))
    assert.ok(v.finished,track.name)
    const director=new RallyDirector(tape,{blocked:()=>false})
    let count=0,last=0,passed=0
    for(const clip of director.clips){
      assert.equal(last,clip.start)
      last=clip.end
      assert.ok(clip.end-clip.start>=ticksPerSecond)
      const position=director.at((clip.start+clip.end)*.5)
      assert.equal(position,director.at(clip.start))
      const shot=position.shot
      if(!shot)continue
      count++
      let side=0
      for(let tick=clip.start;tick<clip.end;tick+=10){
        const pose=tape.sample(tick)
        for(const aspect of [16/9,1.3,2.4,.85]){
          const size=bounds(pose,track,shot,aspect)
          assert.ok(size<.998,track.id+' at '+pose.s+' / '+size)
        }
        const {radial,pan,distance}=shot.mic
        assert.ok(Math.abs(radial)<=Math.hypot(pose.u,pose.v)+.001)
        assert.ok(Math.abs(pan)<1.001)
        assert.ok(distance>2.7)
        if(side>1&&radial<=0)passed++
        if(radial>1)side=radial
        if(radial<=0)side=0
      }
    }
    assert.ok(count>=director.clips.length*.54)
    assert.ok(passed>=count*.64)
    assert.equal(last,tape.tick)
  }
})
test('a blocked roadside shot falls back to a car rig and recoveries force a cut',()=>{
  const v=new Vehicle(stages[1],spec),tape=new RallyTape()
  for(let i=0;i<1207;i++){
    if(i===456){v.recover(12);v.penalty+=5}
    tape.advance(v,{...neutralInput(),gas:1})
  }
  assert.ok(editList(tape).some(c=>c.start===456))
  const director=new RallyDirector(tape,{blocked:()=>true})
  assert.equal(director.at(0).shot,undefined)
  assert.ok(director.at(456).mode>=0)
  assert.notEqual(director.at(456),director.at(455))
})
test('a roadside mic faces the passing car and stays in the same place',()=>{
  const v=new Vehicle(stages[2],spec),shot=new PanShot(30,4,1.3)
  const p=stagePoint(v.track,30,4,1.3)
  for(const s of [12,47]){
    v.recover(s);v.u=25
    placeCar(car,v)
    shot.place(camera,car,v,{})
    assert.deepEqual(camera.position,new V(p.x,p.y,p.z))
    const sign=s<30?1:-1
    assert.ok(shot.mic.radial*sign>23)
    assert.ok(shot.mic.pan*sign<-.8)
    assert.ok(shot.mic.front*sign>.9)
  }
})

test('the Păltiniș splash stays in view through the full approach past the coppice',()=>{
  const track=stages.find(t=>t.id==='santa'),w=build(track)
  const blocked=sightLines(w)
  const entry=cars.find(c=>c.id==='1300-break')
  const v=new Vehicle(track,entry.dynamics,w.climate,w.course)
  const tape=new RallyTape()
  v.stage(0,3)
  for(let i=0;i<2400;i++)tape.advance(v,driverInput(v,19))
  tape.mark(v)
  const director=new RallyDirector(tape,{ground:w.ground,blocked})
  const tick=tape.moments.select(tape.start,tape.tick).find(m=>m.kind==='spray').tick
  const shot=director.at(tick).shot
  assert.ok(shot,'keep the trackside pan')
  const clip=director.clips.find(c=>c.start<=tick&&c.end>tick)
  const eye=shot.anchor(new V(),track,w)
  // A tempting perch outside the bend sits in the branches of the new grove.
  const behindLeaves=new PanShot(157,5.98,1.59).anchor(new V(),track,w)
  const rig=new Object3D()
  placeCar(rig,tape.sample(clip.start),track)
  assert.ok(obstacles(behindLeaves,bodyTargets(rig,v.spec),blocked)>7)
  for(let t=clip.start;t<clip.end;t+=8){
    placeCar(rig,tape.sample(t),track)
    const points=bodyTargets(rig,v.spec)
    assert.equal(blocked(eye,points[0]),false,'centre at '+t)
    assert.equal(blocked(eye,points[3]),false,'roof at '+t)
  }
})
