import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3 as V,Quaternion,Group} from 'three'
import {advanceWheel,copyWheel,looseWheel,wheelPose,deflectWheel,sleepTicks} from '../src/wheelDebris.js'
import {moveShed} from '../src/droppedWheel.js'
import {sectionOf} from '../src/hubs.js'
import {loadRail} from '../src/railDamage.js'
import {Vehicle,neutralInput,stepSize as dt} from '../src/physics.js'
import {strike,legReport} from '../src/damage.js'
import {Course} from '../src/scenery.js'
import {stages} from '../src/stages.js'
import {cars} from '../src/cars/index.js'
import {battleTracks} from '../src/battle/tracks.js'
import {battleCars} from '../src/battle/cars.js'
import {BattleRace} from '../src/battle/race.js'
import {forkVehicle,RallyTape,TapeReader} from '../src/replay.js'

const flat={ground:()=>0}
const straight={width:10,length:500,surface:'asphalt',sample:s=>({s,x:0,y:0,z:-s,slope:0,bank:0,heading:0})}
const spin=w=>new V(1,0,0).applyQuaternion(w.q).dot(w.momentum)/w.axial
const round=(speed,angle=0)=>looseWheel(.29,.084,new V(0,.29,0),
  new Quaternion().setFromAxisAngle(new V(1,0,0),angle),new V(0,0,-speed),-speed/.29)
const close=(a,b,tol=1e-8)=>assert.ok(Math.abs(a-b)<tol,`${a} differs from ${b}`)
const tear=(v,i)=>{
  const t=v.tyres[i],s=t.side,end=t.front?-1:1
  strike(v,{x:t.arm,y:.32,z:end*v.spec.wheelbase*.5,nx:-.9*s,nz:-.6*end,
    closing:37,delta:29,along:3,material:'rock'})
  return v.condition.shed.find(w=>w.index===i)
}
function step(v,n=1,field){
  for(let i=0;i<n;i++){
    v.elapsed+=dt
    moveShed(v,dt,field)
  }
}

test('round tread carries forward and reverse spin without bouncing on the spokes',()=>{
  for(const speed of [30,-30]){
    const a=round(speed),b=round(speed,1.1),gravel=round(speed)
    for(let i=0;i<120;i++){
      advanceWheel(a,flat,dt)
      advanceWheel(b,flat,dt)
      advanceWheel(gravel,{...flat,gravel:true},dt)
      close(a.x.y,.29)
      close(a.x.z,b.x.z)
      close(a.velocity.z,spin(a)*a.radius,.038)
    }
    assert.ok(-a.x.z/speed>.67)
    assert.ok(Math.abs(gravel.x.z)<Math.abs(a.x.z)-1)
    assert.ok(Math.abs(spin(a))>50)
  }
})

test('an angled drop rolls onto a sidewall and stays asleep until it is struck',()=>{
  const w=round(0)
  w.q.setFromAxisAngle(new V(0,0,1),.5)
  w.x.y=.8
  for(let i=0;i<480;i++)advanceWheel(w,flat,dt)
  assert.equal(w.rest,sleepTicks)
  close(w.x.y,w.half,.0002)
  assert.equal(w.velocity.length(),0)
  assert.equal(w.momentum.length(),0)
  const n=new V(0,0,-1)
  assert.equal(deflectWheel(w,n,.31,new V(0,0,-10)),0)
  assert.ok(deflectWheel(w,n,.28,new V(0,0,-10))>4)
  assert.equal(w.rest,0)
  assert.ok(w.velocity.z<0)
})

test('left and right wheels retain each tyre’s locked, spinning or reversing speed at separation',()=>{
  for(const car of [...cars,...battleCars]){
    for(let i=0;i<4;i++){
      const v=new Vehicle(stages[0],car.dynamics),t=v.tyres[i]
      const speed=[30,-8,0,21][i]
      v.u=21
      t.rolling=true
      t.speed=speed
      v.wheelSpin[i]=.312
      t.flat=.2
      const w=tear(v,i)
      assert.ok(t.bare)
      assert.equal(t.speed,0)
      close(spin(w),-t.side*speed/(v.spec.wheelRadius-.046*t.flat),1e-7)
      close(w.half,.5*sectionOf(v.spec,t.front))
      assert.equal(v.condition.shed.length,1)
      assert.equal(legReport(v).condition.shed,null)
      const before=copyWheel(w),mesh=new Group()
      wheelPose(w,mesh,.004)
      assert.ok(w.x.distanceTo(mesh.position)>.04)
      assert.deepEqual(w,before)
    }
  }
})

test('a live detached wheel follows the same path after replay seeks without changing its keyframe',()=>{
  const v=new Vehicle(stages[1],cars[0].dynamics)
  v.recover(348,1.25)
  v.u=22
  v.yaw=.18
  v.wheelSteer[2]=.34
  const w=tear(v,2),start=copyWheel(w),tape=new RallyTape()
  const fork=forkVehicle(v)
  const input=neutralInput()
  for(let i=0;i<90;i++)tape.advance(v,input)
  assert.equal(tape.tick,90)
  close(w.age,90*dt)
  assert.ok(w.x.distanceTo(start.x)>7)
  assert.deepEqual(fork.condition.shed[0],start)
  const reader=new TapeReader(tape)
  assert.deepEqual(reader.atTick(90).condition.shed[0],w)
  assert.deepEqual(reader.atTick(0).condition.shed[0],start)
  assert.deepEqual(reader.atTick(90).condition.shed[0],w)
  assert.deepEqual(tape.chapters[0].state.condition.shed[0],start)
})

test('narrow posts, tilted walls and previously broken scenery affect wheels in world space',()=>{
  for(const post of [true,false]){
    const course=new Course(flat.ground),o=post?
      course.post({x:.68,y:0,z:0},.038,.9,'wood'):
      course.box({x:.68,y:0,z:0},.023,1,.9,.13,'steel')
    const donor=()=>({track:straight,elapsed:0,course,cleared:new Set(),condition:{shed:[
      Object.assign(round(0),{s:0,at:0,velocity:new V(52,0,0)})]}})
    const v=donor(),next=donor()
    next.cleared.add(o.id)
    step(v,4)
    step(next,4)
    assert.ok(v.condition.shed[0].velocity.x<-2)
    assert.ok(next.condition.shed[0].x.x>1.5)
  }
})

test('a wheel leaves its own arch freely and collides with that same body on the rebound',()=>{
  for(const index of [0,2]){
    const v=new Vehicle(stages[0],cars[0].dynamics)
    v.track=straight
    v.s=v.offset=v.yaw=v.heave=0
    const w=tear(v,index)
    const side=v.tyres[index].side
    w.velocity.set(3*side,0,0)
    w.momentum.set(0,0,0)
    w.x.set(v.tyres[index].side*v.spec.track*.5,.53,-v.spec.wheelbase*.5)
    w.q.identity()
    const start=v.v=0
    step(v)
    assert.equal(w.clearOfHub,false)
    assert.equal(v.v,start)
    assert.ok(Math.abs(w.x.x)<v.spec.halfWidth)
    step(v,12)
    assert.equal(w.clearOfHub,true)
    w.velocity.set(-10*side,0,0)
    step(v,2)
    assert.ok(side*w.velocity.x>2)
    assert.ok(side*v.v<-.05)
    assert.ok(side*w.x.x>=v.spec.halfWidth+w.half-.001)
  }
})

test('a passing car kicks a settled wheel clear and a recovering car ghosts through it',()=>{
  for(const ghost of [false,true]){
    const v=new Vehicle(battleTracks[0],battleCars[0].dynamics)
    v.track=straight
    v.s=v.offset=v.yaw=v.heave=0
    v.u=21
    const w=Object.assign(round(0),{s:2.2,at:0,rest:sleepTicks,mass:16})
    w.x.set(.42,.29,-v.spec.halfLength-.179)
    const donor={elapsed:0,condition:{shed:[w]}}
    step(donor,1,[{vehicle:v,status:'racing',recoveryUntil:ghost?2:0}])
    if(ghost){
      close(w.velocity.z,0)
      assert.equal(v.u,21)
    }else{
      assert.ok(w.velocity.z<-10)
      assert.ok(v.u<21&&v.u>20)
      close((21-v.u)*v.spec.mass,-w.velocity.z*w.mass)
      assert.ok(v.impact>0)
      assert.ok(v.rate>0)
    }
  }
})

function intoBeam(s,side,speed,height,energy=0,flat=false){
  const w=Object.assign(round(0),{s,at:1})
  if(flat)w.q.setFromAxisAngle(new V(0,0,1),Math.PI*.5)
  w.x.set(5.58*side,height,-s)
  w.velocity.x=side*speed
  const v={elapsed:0,track:{...straight,id:'balea'},rails:[[3,96,side]],barriers:[],condition:{shed:[w]}}
  if(energy)loadRail(v,v.rails[0],s,energy,0)
  const hits=v.barriers
  v.elapsed=1
  let far=0
  for(let i=0;i<Math.ceil(1.7/speed/dt);i++){
    step(v)
    far=Math.max(far,w.x.x*side)
  }
  assert.equal(v.barriers,hits)
  return {far,speed:w.velocity.x*side}
}

test('a tyre rebounds from standing steel, follows a bowed beam and escapes through a torn splice',()=>{
  for(const side of [-1,1])for(const speed of [16,54]){
    const intact=intoBeam(31.5,side,speed,.66)
    const bent=intoBeam(31.5,side,speed,.66,5600)
    const open=intoBeam(31.5,side,speed,.66,47000)
    assert.ok(intact.speed<-4&&intact.far<6.25)
    assert.ok(bent.speed<-4&&bent.far>intact.far+.15)
    assert.ok(open.speed>speed*.9&&open.far>7.15)
    assert.ok(intoBeam(31.5,side,speed,1.26).speed>speed*.9)
  }
})

test('a flat wheel can slide under the rail between posts, but cannot skip a post or the beam lip at speed',()=>{
  for(const side of [-1,1]){
    assert.ok(intoBeam(31.5,side,54,.084,0,true).speed>40)
    assert.ok(intoBeam(33,side,54,.084,0,true).speed<-12)
    assert.ok(intoBeam(33,side,54,.084,47000,true).speed>40)
    assert.ok(intoBeam(31.5,side,54,.29).speed<-14)
  }
})

test('retirement and the post-race camera leave a detached wheel on its own 120 Hz clock',()=>{
  for(const track of battleTracks){
    const race=new BattleRace({track,car:battleCars[0]})
    const donor=race.entries[1],v=donor.vehicle
    v.u=18
    const w=tear(v,0),start=copyWheel(w)
    const parked=Array(6).fill({...neutralInput(),hand:true})
    for(let i=0;i<225;i++)race.step(parked)
    assert.notEqual(donor.status,'racing')
    close(w.age,225*dt)
    assert.ok(w.x.distanceTo(start.x)>6)
    for(let i=0;i<52;i++)race.runOut()
    close(w.age,277*dt)
    assert.ok(Number.isFinite(w.x.length()))
  }
})
