import {test} from 'node:test'
import assert from 'node:assert/strict'
import {BoxGeometry,Group,Mesh,Object3D,PerspectiveCamera,Vector3 as V} from 'three'
import {BattleFilm,GridLens} from '../src/battle/camera.js'
import {BattleRace} from '../src/battle/race.js'
import {freePerch} from '../src/battle/direction.js'
import {battleTracks} from '../src/battle/tracks.js'
import {battleCars} from '../src/battle/cars.js'
import {neutralInput} from '../src/physics.js'
import {Course} from '../src/scenery.js'
import {leaveRoad} from '../src/excursion.js'
import {bodyTargets} from '../src/still.js'
import {OrbitShot,placeCar,frameSubject} from '../src/photography.js'
import {sightLines} from '../src/world/linesOfSight.js'
import {build} from './stageWorld.js'
import {seedFor} from './battleField.js'

const car=battleCars.find(c=>c.number==='44')

function lensTest(race,world,aspect=16/9){
  const c=new PerspectiveCamera(60,aspect,.13,1500),root=new Object3D()
  const v=race.player.vehicle
  const blocked=sightLines(world)
  let queries=0
  world.blocked=(eye,p)=>{queries++;return blocked(eye,p)}
  function draw(shot){
    placeCar(root,v)
    shot.place(c,root,v,world)
    c.updateProjectionMatrix()
    frameSubject(c,shot)
    c.updateMatrixWorld()
  }
  function inspect(all){
    assert.ok(freePerch(world,c.position))
    assert.ok(c.position.y>=world.ground(c.position.x,c.position.z)+.37)
    const points=bodyTargets(root,v.spec)
    for(const i of all?points.keys():[0,3])assert.ok(!blocked(c.position,points[i]),'obstructed body point '+i)
    const p=new V(),height=v.condition.lid>.2?2.16:1.82
    for(let i=0;i<8;i++){
      p.set(i&1?.89:-.89,i&2?height:0,i&4?2.48:-2.48)
        .applyQuaternion(root.quaternion).add(root.position).project(c)
      assert.ok(Math.max(Math.abs(p.x),Math.abs(p.y))<.945&&p.z>0&&p.z<1,'body out of frame')
    }
  }
  function play(all=true){
    const film=new BattleFilm(race,false),audio={update(){}},ui={style:{setProperty(){}}}
    const view={aspect,car,draw:(v,m,dt,s,shot)=>draw(shot)}
    const before=queries,elapsed=v.elapsed
    film.render(view,audio,ui,0)
    assert.equal(v.elapsed,elapsed)
    const n=queries
    assert.ok(n>before&&n-before<=360,'bounded scouting work')
    const prev=c.position.clone(),fov=c.fov
    inspect(all)
    for(let i=0;i<90;i++){
      film.render(view,audio,ui,film.length/90)
      assert.equal(queries,n,'no repeated scene scans')
      assert.equal(c.fov,fov,'no zoom hunting')
      assert.ok(prev.distanceTo(c.position)<(all?.16:1),'camera jumped')
      prev.copy(c.position)
      inspect(all)
    }
  }
  function result(){
    const shot=new GridLens(true)
    for(const aspect of [16/9,.77,2.4]){
      c.aspect=aspect
      draw(shot)
      inspect(true)
      assert.equal(shot.frameX,.473)
      assert.equal(shot.frameY,aspect<=1.12?.283:.498)
      const n=queries,pose=c.position.clone()
      draw(shot)
      assert.equal(queries,n)
      assert.deepEqual(c.position,pose)
    }
  }
  return {play,result,draw,c,root,blocked}
}

for(const track of battleTracks)test(track.name+' inspection moves around the gantry with all four corners in frame',()=>{
  const w=build(track)
  for(const entry of [battleCars[0],car])for(const aspect of [16/9,.65]){
    const r=new BattleRace({track,course:w.course,car:entry,preview:true})
    const {draw,root,c,blocked}=lensTest(r,w,aspect)
    const lens=new GridLens(),v=r.player.vehicle
    const {halfWidth,halfLength}=v.spec
    for(const to of [1,2,0]){
      lens.cycle()
      for(let i=0;i<34;i++){
        lens.advance(1/32)
        draw(lens)
        assert.ok(freePerch(w,c.position))
        for(const target of bodyTargets(root,v.spec))assert.ok(!blocked(c.position,target))
        for(let j=0;j<8;j++){
          const p=new V(j&1?halfWidth:-halfWidth,j&2?1.54:0,j&4?halfLength:-halfLength)
          p.applyQuaternion(root.quaternion).add(root.position).project(c)
          assert.ok(Math.abs(p.x)<1&&Math.abs(p.y)<1&&p.z>0&&p.z<1)
        }
      }
      assert.equal(lens.slide,to)
      if(to===1)assert.equal(lens.angle,-90)
      if(to===2)assert.ok(lens.angle>-55&&lens.angle<-25)
    }
    assert.equal(r.time,0)
  }
})

for(const track of battleTracks)test(track.name+' moving finish clears the timing gantry and preserves the launch',()=>{
  const w=build(track),r=new BattleRace({track,course:w.course,car})
  const v=r.player.vehicle
  const {draw,play,result,root,c}=lensTest(r,w,.85)
  const scout=w.blocked
  w.blocked=()=>assert.fail('the intro should not scout a finish')
  const film=new BattleFilm(r,true)
  film.render({aspect:c.aspect,car,draw:(v,m,dt,s,a)=>draw(a)},{update(){}},{style:{setProperty(){}}},0)
  assert.equal(film.shot.frameX,.365)
  assert.equal(film.shot.pan,-6.98)
  const grid=new GridLens()
  draw(grid)
  const ref=new PerspectiveCamera()
  new OrbitShot({angle:-147,elevation:6.4,height:.89,radius:6.66}).place(ref,root,v,w)
  assert.deepEqual(ref.position,c.position)
  w.blocked=scout
  v.recover(0,-2.4)
  v.u=28
  play(false)
  result()
  r.winner=r.player
  v.recover(0,2.4)
  v.u=28
  play(false)
})

test('the #44 inspection cabin crash stays visible in the whole outro and on the results screen',()=>{
  const track=battleTracks.find(t=>t.id==='brasov'),w=build(track)
  const r=new BattleRace({track,course:w.course,car,seed:seedFor(car,'31 08 14 33 12')})
  for(let i=0;i<180;i++)r.stage(1,1/60)
  for(let i=0;i<1394;i++)r.step([{...neutralInput(),gas:+(i<6.1*120||i>=10.1*120)}])
  const {draw,play,result,c,root,blocked}=lensTest(r,w)
  draw(new OrbitShot({angle:-145,elevation:12,height:.89,radius:9.52}))
  assert.ok(root.position.distanceTo(new V(-11.293,3.032,-119.98))<.04)
  assert.ok(blocked(c.position,bodyTargets(root,r.player.vehicle.spec)[0]),'reproduce the old shot')
  play()
  result()
})

test('a rolled pickup with a raised bonnet clears a wall, tree and steep bank',()=>{
  const ground=x=>Math.max(0,(x-1.6)*2.1)
  const world={ground,course:new Course(ground),group:new Group()}
  function solid(x,z,w,d,h,kind){
    const m=new Mesh(new BoxGeometry(w,h,d).translate(x,h*.5,z))
    m.castShadow=true
    world.group.add(m)
    world.course.box({x,y:0,z},w,d,h,0,kind)
  }
  solid(-1.75,0,.7,18,5,'steel')
  solid(.3,-3,.5,.5,9,'tree')
  const r=new BattleRace({track:battleTracks[0],car}),v=r.player.vehicle
  leaveRoad(v,1)
  v.condition.failure='Steering'
  v.condition.lid=.26
  v.excursion.stranded=true
  v.excursion.location.set(0,1.07,0)
  v.excursion.centre.set(0,.54,0)
  v.excursion.rotation.setFromAxisAngle(new V(0,0,1),Math.PI)
  const {play,result}=lensTest(r,world)
  play()
  result()
})
