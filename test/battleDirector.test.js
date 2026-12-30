import test from 'node:test'
import assert from 'node:assert/strict'
import {Object3D,PerspectiveCamera,Vector3 as V} from 'three'
import {BattleRace} from '../src/battle/race.js'
import {BattleTape} from '../src/battle/tape.js'
import {battleTracks} from '../src/battle/tracks.js'
import {battleCars} from '../src/battle/cars.js'
import {RallyDirector} from '../src/director.js'
import {placeCar,frameSubject} from '../src/photography.js'
import {ticksPerSecond as hz} from '../src/replay.js'
import {neutralInput} from '../src/physics.js'
import {bodyTargets} from '../src/still.js'
import {sightLines} from '../src/world/linesOfSight.js'
import {build} from './stageWorld.js'
import {seedFor} from './battleField.js'

const camera=new PerspectiveCamera(),car=new Object3D(),point=new V()
function render(d,tick,aspect=16/9){
  const {shot}=d.at(tick)
  const {track,spec}=d.tape.chapters[0].state,v=d.tape.sample(tick)
  placeCar(car,v,track)
  camera.aspect=aspect
  shot.place(camera,car,{...v,track,spec},d.world)
  camera.updateProjectionMatrix()
  frameSubject(camera,shot)
  camera.updateMatrixWorld()
  assert.ok(Math.abs(shot.mic.radial)<=Math.hypot(v.u,v.v)+.001)
  assert.ok(Math.abs(shot.mic.pan)<=1.001)
  assert.ok(shot.mic.distance>3)
  return shot
}
function projectedWidth(pose,track,limit=.945){
  placeCar(car,pose,track)
  let lo=Infinity,hi=-Infinity
  for(let i=0;i<8;i++){
    point.set(i&1?1.01:-1.01,i&2?1.75:0,i&4?2.45:-2.45)
      .applyQuaternion(car.quaternion).add(car.position).project(camera)
    assert.ok(Math.max(Math.abs(point.x),Math.abs(point.y))<limit,track.name+' at '+pose.s)
    assert.ok(point.z>0&&point.z<1)
    lo=Math.min(lo,point.x);hi=Math.max(hi,point.x)
  }
  return (hi-lo)*.5
}

for(const track of battleTracks){
  test(track.name+' opening fits all six cars through the gantry from every replay seat',()=>{
    const world=build(track)
    world.blocked=sightLines(world)
    const race=new BattleRace({track,course:world.course,car:battleCars[6],seed:123})
    for(let i=0;i<3*hz;i++)race.stage(1,1/hz,3-i/hz)
    const tape=new BattleTape()
    for(let i=0;i<7*hz;i++)tape.advance(race)
    tape.finish(race)
    for(const {index} of race.entries){
      const reel=tape.reel(index),d=new RallyDirector(reel,world)
      const first=render(d,0),mic=first.mic.listener
      const matrix=camera.projectionMatrix.clone()
      for(let tick=0;tick<d.clips[0].end;tick+=24){
        for(const aspect of [16/9,.85,2.4]){
          const shot=render(d,tick,aspect)
          assert.equal(shot,first)
          assert.equal(shot.mic.listener,mic)
          for(const {index:seat,vehicle} of race.entries){
            const width=projectedWidth(reel.sample(tick,seat),track)
            if(aspect!==16/9)continue
            assert.ok(width>.1)
            if(index===0){
              const points=bodyTargets(car,vehicle.spec)
              for(const i of [0,3])assert.ok(!world.blocked(camera.position,points[i]),'gantry at '+tick)
            }
          }
        }
      }
      // Rewind and restore the exact lens shift and zoom.
      render(d,0)
      assert.deepEqual(camera.projectionMatrix,matrix)
    }
  })

  test(track.name+' holds the same microphone and picture over the jumps and both timing crossings',()=>{
    const spec=battleCars[3].dynamics,u=21
    const when=s=>(s-36)/u*hz
    const tape={battle:true,start:0,tick:Math.round(when(2*track.length+66)),
      seat:0,cuts:[],chapters:[{state:{track,spec}}],
      sample(tick,seat=0){
        // A lapped driver is alongside as the two go through the beam.
        return seat<2?{tick,s:36+tick*u/hz-seat*track.length,
          offset:seat?2.3:-2.3,u,v:0,yaw:0,penalty:0}:null
      }}
    const d=new RallyDirector(tape,{}),rigs=d.clips.map(c=>d.at(c.start))
    for(const mode of [0,1,2,3])assert.ok(rigs.some(r=>!r.shot&&r.mode===mode))
    assert.ok(rigs.filter(r=>r.shot).length>rigs.length*.55)
    for(const lap of [0,1])for(const feature of [track.id==='berca'?474:684,track.length]){
      const s=feature+lap*track.length,t=when(s)
      const shot=render(d,t),mic=shot.mic.listener
      assert.ok(Math.abs(shot.station-s)<16)
      const eye=camera.position.clone(),previous=camera.quaternion.clone()
      for(let tick=t-.65*hz;tick<t+.65*hz;tick+=4){
        assert.equal(render(d,tick),shot)
        assert.equal(shot.mic.listener,mic)
        assert.deepEqual(camera.position,eye)
        if(tick>t-.65*hz)assert.ok(camera.quaternion.angleTo(previous)<.18)
        previous.copy(camera.quaternion)
        projectedWidth(tape.sample(tick),track)
        projectedWidth(tape.sample(tick,1),track,.985)
      }
    }
  })
}

test('progressive scouting avoids work on the cut and chooses the same station on a seek',()=>{
  const track=battleTracks[0],spec=battleCars[0].dynamics
  const tape={battle:true,start:0,tick:12*hz,seat:0,cuts:[],chapters:[{state:{track,spec}}],
    sample(tick,seat=0){
      return seat===0?{tick,s:35+tick*16/hz,u:16,v:0,offset:0,yaw:0,penalty:0}:null
    }}
  let rays=0
  const world={blocked(){rays++;return false}}
  const d=new RallyDirector(tape,world),cut=d.clips[1].start
  d.at(0)
  rays=0
  for(let t=2;t<cut;t+=2){
    const before=rays
    d.at(t)
    assert.ok(rays-before<=10)
  }
  assert.ok(rays>10)
  rays=0
  const shot=d.at(cut).shot
  assert.equal(rays,0)
  const seek=new RallyDirector(tape,world).at(cut).shot
  assert.ok(rays>10)
  for(const key of ['station','side','rise'])assert.equal(shot[key],seek[key])
  assert.equal(new RallyDirector(tape,{blocked:()=>true}).at(cut).shot,undefined)
})

test('Brașov camera looks over the fence at the #44 crash beyond turn one',()=>{
  const track=battleTracks.find(t=>t.id==='brasov'),world=build(track)
  world.blocked=sightLines(world)
  const entry=battleCars.find(c=>c.number==='44')
  const race=new BattleRace({track,course:world.course,car:entry,
    seed:seedFor(entry,'31 08 14 33 12'),difficulty:1})
  const tape=new BattleTape(),settings={sensitivity:1,transmission:'automatic'}
  for(let i=0;i<3*hz;i++)race.stage(1,1/hz,3-i/hz)
  for(let i=0;i<15*hz;i++){
    const gas=i<6.1*hz||i>10.1*hz?1:0
    tape.advance(race,{...neutralInput(),gas},settings)
  }
  tape.finish(race)
  const reel=tape.reel(),d=new RallyDirector(reel,world)
  const loss=reel.moments.peaks.find(p=>p.seat===0&&p.kind==='loss')
  assert.ok(loss)
  const p=reel.sample(loss.tick)
  assert.ok(p.field&&p.offset<-12&&Math.abs(p.s-109)<6)
  const shot=d.at(loss.tick).shot
  assert.ok(shot)
  const clip=d.clips.find(q=>q.start<=loss.tick&&loss.tick<q.end)
  // On the way in, the edge of a load in the yard may cross the car for up to
  // a quarter of a second. The last second and the crash itself stay clear.
  let crossing=0
  for(let tick=clip.start;tick<clip.end;tick+=8){
    assert.equal(render(d,tick),shot)
    const points=bodyTargets(car,race.player.vehicle.spec)
    const hidden=[0,3].some(i=>world.blocked(camera.position,points[i]))
    if(hidden)crossing+=8
    assert.ok(!hidden||tick<loss.tick-hz&&crossing<=hz/4,'obstructed at '+tick)
    projectedWidth(reel.sample(tick),track)
  }
})
