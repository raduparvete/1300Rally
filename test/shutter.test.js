import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {FrameHistory,shutterTime} from '../src/temporal.js'
import {TreadWake,wakeRate} from '../src/treadWake.js'
import {Vehicle} from '../src/physics.js'
import {stages} from '../src/stages.js'
import {cars} from '../src/cars/index.js'
import {sweptAngle,WheelExposure} from '../src/wheelExposure.js'
import {TripodShot,frameSubject} from '../src/photography.js'
import {frontAngle} from '../src/tyres.js'

test('each rim has independent angular exposure, including lockup and reverse',()=>{
  const car=new T.Group(),camera=new T.PerspectiveCamera(54,16/9,.13,2500)
  const wheels=new WheelExposure(),v=new Vehicle(stages[0],cars[0].dynamics)
  const radius=v.spec.wheelRadius
  for(const rate of [30,60,90,120,165]){
    assert.ok(Math.abs(sweptAngle(22,radius,1/rate,1)-22*.0128/radius)<1e-10)
    assert.equal(sweptAngle(23,radius,1/rate,0),0)
  }
  assert.equal(sweptAngle(0,radius,.015,1),0)
  assert.equal(sweptAngle(-18,radius,.015,1),sweptAngle(18,radius,.015,1))
  const angles=v.tyres.map(t=>t.front?frontAngle(v.spec,Math.tan(.51),t.side):0)
  assert.ok(angles[2]>angles[0])
  v.wheelSteer=angles
  v.tyres.forEach((t,i)=>t.speed=[18,0,26,0][i])
  v.wheelDrop=[.07,.01,-.02,0]
  wheels.update(camera,car,v,1/60,1)
  const u=wheels.uniforms
  assert.ok(u.rolling.value)
  const [lf,lr,rf,rr]=u.hubMotion.value
  assert.equal(lf.x,radius+.07)
  assert.equal(lf.y,Math.sin(angles[0]))
  assert.equal(lr.w,0)
  assert.ok(rf.w>lf.w&&lf.w>0)
  assert.equal(rr.w,0)
  for(const entry of cars){
    const sample=new Vehicle(stages[0],entry.dynamics)
    wheels.update(camera,car,sample,1/60,1)
    assert.equal(u.wheelGeometry.value.w,(entry.dynamics.rearTyreWidth??entry.dynamics.tyreWidth)/2)
  }
  wheels.update(camera,null,null,1/60,1)
  assert.equal(u.rolling.value,false)
})

test('trackside pan follows a moving car from one fixed point, respecting terrain and composition',()=>{
  const track=stages[0],car=new T.Group(),camera=new T.PerspectiveCamera(54,16/9,.13,2500)
  const shot=new TripodShot({station:583,side:4.5,rise:.62,frameX:.68,frameY:.41,focal:48})
  const ground=track.sample(583).y+1
  let tripod=null
  for(const s of [568,580,588]){
    const p=track.sample(s)
    car.position.set(p.x,p.y,p.z)
    car.rotation.y=-p.heading
    shot.place(camera,car,{track},{ground:()=>ground})
    camera.updateProjectionMatrix();frameSubject(camera,shot)
    camera.updateMatrixWorld()
    if(!tripod)tripod=camera.position.clone()
    assert.ok(camera.position.distanceTo(tripod)<1e-9)
    assert.ok(camera.position.y>=ground+.16)
    const point=shot.target.clone().project(camera)
    assert.ok(Math.abs(.5*(1+point.x)-.68)<1e-6)
    assert.ok(Math.abs(.5*(1-point.y)-.41)<1e-6)
  }
  camera.updateProjectionMatrix()
  assert.equal(camera.projectionMatrix.elements[8],0)
  assert.equal(camera.projectionMatrix.elements[9],0)
})

test('measured shutter travel is independent of frame time and rejects jitter and cuts',()=>{
  const camera=new T.PerspectiveCamera(54,16/9,.13,2500)
  const frames=new FrameHistory(),u=frames.uniforms
  assert.equal(shutterTime(24,0),0)
  assert.equal(shutterTime(0,.01),0)
  assert.equal(shutterTime(20,.017,0),0)
  assert.equal(shutterTime(30,.15),0)
  function measure(dt,v){
    camera.position.x+=v*dt
    frames.start(camera,0,1280,720)
    const point=new T.Vector4(0,0,-12,1)
    const unjittered=frames.lens.elements[0]
    const prev=point.clone().applyMatrix4(u.worldPrevious.value)
    const now=point.clone().applyMatrix4(camera.projectionMatrix)
    const delta=.5*(prev.x/prev.w-now.x/now.w)+u.shutterJitter.value.x
    const vertical=.5*(prev.y/prev.w-now.y/now.w)+u.shutterJitter.value.y
    assert.ok(Math.abs(vertical)<1e-10)
    frames.complete(camera,0)
    return delta*12*2/unjittered*shutterTime(22,dt)
  }
  frames.start(camera,0,1280,720);frames.complete(camera,0)
  for(const rate of [30,60,90,120,165]){
    assert.ok(Math.abs(measure(1/rate,0))<1e-7)
    assert.ok(Math.abs(measure(1/rate,22)-22*.0128)<1e-7)
  }
  frames.dispose()
})

test('independent wake rates use wheel speed, free water, gravel, slip and unloading',()=>{
  const tyre={speed:20,vx:20,vy:0,wet:0,water:0,normal:1,loose:0,shoulder:0}
  const rate=overrides=>wakeRate({...tyre,...overrides})
  assert.equal(rate().drops+rate().solids,0)
  const damp=rate({wet:.82}),pool=rate({wet:.82,water:.9})
  assert.ok(pool.drops>damp.drops*2)
  assert.ok(pool.drops>rate({wet:.82,water:.9,speed:0}).drops)
  assert.equal(rate({wet:.82,water:.9,normal:0}).drops,0)
  assert.ok(rate({loose:1,vx:0}).solids>rate({loose:1}).solids)
})

test('a single wet track throws from its own contact point with stable counts at 30 and 120 fps',()=>{
  const v=new Vehicle(stages[1],cars[0].dynamics)
  const car=new T.Group(),camera=new T.PerspectiveCamera(),sun=new T.Vector3(1,.7,.5)
  v.u=20
  for(const t of v.tyres)Object.assign(t,{wet:0,water:0,vx:20,speed:20,loose:0,normal:1})
  v.tyres[1].wet=1
  const run=fps=>{
    const f=new TreadWake(new T.Scene(),v.spec)
    car.position.z=0
    const dt=1/fps
    for(let i=0;i<fps;i++){
      camera.position.z=car.position.z+7
      f.update(car,v,dt,camera,1280,720,sun,true,'high')
      car.position.z-=dt*v.u
    }
    const n=f.written
    assert.ok(n>650)
    for(let i=0;i<n;i++){
      assert.ok(Math.abs(f.origin.getX(i)+.656)<.1)
      assert.ok(Math.abs(f.origin.getZ(i)+f.origin.getW(i)*20-1.22)<1)
      assert.ok(f.impulse.getY(i)>0)
    }
    f.dispose()
    return n
  }
  assert.ok(Math.abs(run(30)-run(120))<=1)
})
