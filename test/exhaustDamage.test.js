import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,Quaternion,Vector3} from 'three'
import {cars} from '../src/cars/index.js'
import {battleCars} from '../src/battle/cars.js'
import {battleTracks} from '../src/battle/tracks.js'
import {driveBot} from '../src/battle/drivers.js'
import {Vehicle,neutralInput,stepSize} from '../src/physics.js'
import {strike,estimate,legReport,enterLeg,service} from '../src/damage.js'
import {freshExhaust,stepExhaust,exhaustLayout} from '../src/exhaustDamage.js'
import {forkVehicle} from '../src/replay.js'
import {fitExhaust} from '../src/cars/exhaust.js'
import {runningFloor} from '../src/cars/dacia1300/underbody.js'
import {pressParts} from '../src/cars/dacia1300/deformation.js'
import {stages} from '../src/stages.js'
import {placeCar} from '../src/photography.js'
import {hollowDepth,jointHeight,roadHeight} from '../src/surface.js'
import {isGravel} from '../src/surfaces.js'
import {snowAt} from '../src/snow.js'

const [paved,gravel]=battleTracks
const fleet=[...cars,...battleCars]
const shunt=(v,override)=>strike(v,{x:-.41,y:.31,z:v.spec.halfLength,closing:15,delta:8,nz:-1,
  material:'steel',carContact:true,...override})

test('low rear blows stretch one set of hangers, strike height and side matter',()=>{
  const strain=override=>{
    const v=new Vehicle(paved,cars[0].dynamics)
    shunt(v,override)
    return v.condition.tail.strain
  }
  assert.equal(strain({z:-2,nz:1}),0)
  assert.equal(strain({y:1.04}),0)
  assert.equal(strain({closing:2.5,delta:1.3}),0)
  assert.ok(strain({x:.68})<strain({x:-.48}))
  const v=new Vehicle(paved,cars[0].dynamics)
  shunt(v,{closing:8,delta:4})
  const t=v.condition.tail
  assert.ok(t.strain>.5&&!t.broken)
  for(let i=0;i<60;i++)v.advance(neutralInput())
  assert.ok(t.angle>.01&&!t.touch)
  shunt(v,{closing:8,delta:4})
  assert.equal(t.broken,true)
})

test('the drawn outlet or can touches at the simulated point on every road and Battle model',()=>{
  for(const car of fleet){
    const v=new Vehicle(paved,car.dynamics)
    v.recover(80)
    const form=exhaustLayout(v.spec)
    assert.equal(form,exhaustLayout(car.livery),car.id)
    // A pipe under the sill only feels what comes from the side.
    shunt(v,form.side?{x:form.tip[0],y:form.tip[1],z:form.tip[2],nx:1,nz:0}:{})
    const t=v.condition.tail
    assert.ok(t.broken&&!t.touch,car.id)
    v.u=12
    v.pitch+=.035
    v.roll+=.043
    let first
    for(let i=0;i<240;i++){
      stepExhaust(v,stepSize)
      if(t.touch)first??=i
    }
    assert.ok(first>12&&first<60&&t.touch&&t.hit&&t.scrape>0,car.id)
    assert.ok(v.u<12&&(form.side?t.z<1&&t.x<-.7:t.z>1.7&&(form.tip[0]?t.x*Math.sign(form.tip[0])>.15:Math.abs(t.x)<.15)),car.id)
    const sprung=new Group(),shell=new Group()
    sprung.add(shell)
    shell.position.y=-.442
    sprung.position.y=.442+v.heave
    sprung.rotation.set(v.view.pitch,0,-v.view.roll)
    const pose=fitExhaust(shell,car.livery)
    pose(v.view)
    const mesh=shell.getObjectByName('Trailing exhaust')
    mesh.updateWorldMatrix(true,false)
    const q=new Vector3(t.x,t.y,t.z)
    const point=new Vector3()
    assert.ok(form.pads.some(p=>point.set(...p).applyMatrix4(mesh.matrixWorld).distanceTo(q)<1e-5),car.id)
    let lowest=Infinity
    const a=mesh.geometry.attributes.position
    for(let i=0;i<a.count;i++)lowest=Math.min(lowest,point.fromBufferAttribute(a,i).applyMatrix4(mesh.matrixWorld).y)
    assert.ok(Math.abs(lowest-q.y)<.006,car.id)
    pose({condition:{}})
    assert.equal(mesh.parent.quaternion.angleTo(new Quaternion()),0)
    mesh.geometry.dispose()
    mesh.material.dispose()
  }
})

test('a hard drop bottoms the rear suspension, an ordinary gravel lap leaves the hangers intact',()=>{
  for(const car of [cars[0],cars[5],battleCars[0],battleCars[6]]){
    const v=new Vehicle(paved,car.dynamics)
    v.ride.height+=1.15
    v.heave+=1.15
    for(let i=0;i<4;i++)v.wheelDrop[i]+=1.15
    for(let i=0;i<200;i++)v.advance(neutralInput())
    assert.ok(v.condition.tail.broken,car.id)
  }
  const car=battleCars[0],v=new Vehicle(gravel,car.dynamics)
  v.recover(8)
  const e={index:1,car,vehicle:v,status:'racing',distance:v.s,laps:0,difficulty:2}
  while(v.elapsed<100&&v.s<gravel.length-6){
    v.advance(driveBot(e,[e],stepSize))
    e.distance=v.s
  }
  assert.ok(v.elapsed>30&&v.s>=gravel.length-6)
  assert.equal(v.condition.tail.strain,0)
})

test('the scrape point stays on the road through grades, slides and the circuit seam',()=>{
  const root=new Group()
  for(const track of [...stages,...battleTracks]){
    const steep=track.points.filter(p=>p.s>5&&p.s<track.length-5)
      .reduce((a,p)=>Math.abs(p.slope)>Math.abs(a.slope)?p:a)
    for(const start of track.circuit?[steep.s,.18]:[steep.s]){
      const v=new Vehicle(track,cars[0].dynamics)
      v.recover(start,.91)
      shunt(v)
      v.u=12
      v.yaw=.59
      for(let i=0;i<180;i++)stepExhaust(v,stepSize)
      const t=v.condition.tail
      assert.ok(t.touch)
      placeCar(root,v)
      const pos=root.localToWorld(new Vector3(t.x,t.y,t.z))
      // Project the world-space contact back to the centreline separately
      // from the local tangent approximation used by the physics solver.
      let s=v.s,p,d
      for(let i=0;i<5;i++){
        p=track.sample(s)
        const x=pos.x-p.x,z=pos.z-p.z,si=Math.sin(p.heading),co=Math.cos(p.heading)
        d=x*co+z*si
        s+=(x*si-z*co)/(1-p.curvature*d)
        if(track.circuit)s-=track.length*Math.floor(s/track.length)
      }
      const dirt=isGravel(track,s)
      let y=p.y+p.bank*d+roadHeight(d,s,track.width*.5,dirt,track)+jointHeight(track,s)
      if(track.winter)y+=snowAt(track,s,d).firm
      for(const pit of v.damage){
        const h=hollowDepth(pit,d,s,dirt)
        y+=h.lip-h.depth
      }
      assert.ok(Math.abs(pos.y-y)<.014,track.id+' at '+start+' m')
    }
  }
})

test('the flex couples a crushed underbody to the trailing section, and closes again on rewind',()=>{
  for(const car of [cars[0],cars[4],cars[5],cars[6]]){
    const shell=new Group(),floor=runningFloor(car.livery)
    shell.add(floor)
    const pose=fitExhaust(shell,car.livery,{floor}),dent=pressParts([floor],1,car.livery)
    const v=new Vehicle(paved,car.dynamics)
    const sleeve=shell.getObjectByName('Exhaust bellows')
    assert.ok(!sleeve.visible)
    shunt(v,{closing:24,delta:14})
    dent(v.condition)
    pose(v.view)
    assert.ok(sleeve.visible&&sleeve.scale.z>.2,car.id)
    dent()
    pose()
    assert.ok(!sleeve.visible)
    shell.traverse(m=>{if(m.isMesh){m.geometry.dispose();m.material.dispose()}})
  }
})

test('near and distant rivals use the same moving rigid assembly at the measured contact',async t=>{
  const prev=globalThis.document,noop=()=>{}
  const paint=new Proxy({measureText:s=>({width:8*s.length}),
    createLinearGradient:()=>({addColorStop:noop}),createRadialGradient:()=>({addColorStop:noop})
  },{get:(o,k)=>o[k]??noop})
  globalThis.document={createElement:()=>({getContext:()=>paint})}
  t.after(()=>{if(prev)globalThis.document=prev;else delete globalThis.document})
  for(const car of battleCars){
    const v=new Vehicle(paved,car.dynamics),model=await car.rival()
    shunt(v)
    v.u=12
    for(let i=0;i<200;i++)stepExhaust(v,stepSize)
    const tail=v.condition.tail
    assert.ok(tail.touch)
    const mesh=model.root.getObjectByName('Trailing exhaust skin')
    const g=mesh.geometry,q=new Vector3(tail.x,tail.y,tail.z),p=new Vector3()
    for(const distance of [10,95]){
      model.update(v.view,false,distance)
      mesh.updateWorldMatrix(true,false)
      const {start,count}=g.drawRange
      assert.equal(start,distance<50?0:g.userData.near)
      let nearest=Infinity
      for(let i=start;i<start+count;i++){
        p.fromBufferAttribute(g.attributes.position,g.index.array[i]).applyMatrix4(mesh.matrixWorld)
        nearest=Math.min(nearest,p.distanceTo(q))
      }
      assert.ok(nearest<.018,car.id+' '+distance+' m, '+nearest)
    }
    model.dispose()
  }
})

test('a hanging pipe scrapes only in sliding contact and rewinds without sharing a moving hinge',()=>{
  const v=new Vehicle(stages[0],cars[0].dynamics)
  shunt(v)
  const run={...neutralInput(),gas:.84}
  for(let i=0;i<19;i++)v.advance(run)
  const clone=forkVehicle(v)
  assert.notEqual(clone.condition.tail,v.condition.tail)
  for(let i=0;i<450;i++){
    v.advance(run)
    clone.advance(run)
  }
  const t=v.condition.tail
  assert.deepEqual(t,clone.condition.tail)
  assert.deepEqual(v.condition.scuffs,clone.condition.scuffs)
  assert.ok(t.touch&&t.scrape>0&&v.condition.scuffs.length)
  v.heave+=.83
  stepExhaust(v,stepSize)
  assert.ok(!t.touch&&!t.scrape)
  v.heave-=.83
  v.excursion={rotation:new Quaternion(1,0,0,0)}
  stepExhaust(v,stepSize)
  assert.ok(!t.touch&&!t.scrape)
  v.recover(80)
  assert.ok(t.broken&&!t.touch&&!v.condition.scuffs.length)
  for(let i=0;i<180;i++)stepExhaust(v,stepSize)
  assert.ok(t.touch&&!t.scrape&&!t.speed&&!v.u&&!v.v&&!v.rate)
  const report=legReport(v),next=new Vehicle(stages[1],cars[0].dynamics)
  enterLeg(next,report)
  assert.ok(next.condition.tail.broken&&!next.condition.tail.touch)
  assert.ok(estimate(next.condition).some(([job])=>job==='Refit exhaust'))
  assert.ok(service(next)>=10)
  assert.deepEqual(next.condition.tail,freshExhaust())
  assert.ok(report.condition.tail.broken)
  delete next.condition.tail
  next.advance(neutralInput())
  assert.equal(next.condition.tail.strain,0)
})
