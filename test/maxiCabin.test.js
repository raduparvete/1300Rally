import test from 'node:test'
import assert from 'node:assert/strict'
import {Raycaster,Vector3} from 'three'
import {cars} from '../src/cars/index.js'
import {stages} from '../src/stages.js'
import {Vehicle} from '../src/physics.js'
import {createCockpit} from '../src/cars/dacia1300/cockpit.js'
import {shellFor} from '../src/cars/coachworks/profiles.js'
import {partition,backWindow} from '../src/cars/wild/maxi/room.js'
import {scales} from '../src/cars/wild/gauges.js'
import {coachwork,corners,shown,withoutCanvas} from './studio.js'

const maxi=cars.find(c=>c.id==='1410-maxi'),spec=maxi.dynamics,shape=shellFor(maxi.livery)
const [driverY,driverZ]=shape.driver.slice(1)
const inside=()=>withoutCanvas(()=>createCockpit(maxi.livery))
const seen=()=>{const v=new Vehicle(stages[0],spec);return {...v.view,track:v.track,s:0,occupied:true,time:52,roll:0}}
const degrees=o=>-o.rotation.z*180/Math.PI

test('the scales of the dials end above what the car can do',()=>{
  const {rpm,kph,boost,fuel}=scales.maxi
  assert.ok(rpm[1]>=spec.redline*1.1,'rev counter ends at '+rpm[1])
  assert.ok(kph[1]>=spec.maxVelocity*3.6*1.05,'speedometer ends at '+kph[1])
  assert.ok(boost[1]>=1.6)
  assert.equal(fuel[1],spec.loads.tank.capacity)
})

test('every needle follows its own reading and the warning lamps come on',()=>{
  const cockpit=inside(),by=n=>cockpit.scene.getObjectByName(n),state=seen()
  const angle=(key,value)=>{const [lo,hi,a,b]=scales.maxi[key];return a+(b-a)*(value-lo)/(hi-lo)}
  const check=(name,key,value)=>assert.ok(Math.abs(degrees(by(name+' pointer'))-angle(key,value))<.6,`${name} at ${degrees(by(name+' pointer'))}, expected ${angle(key,value)}`)
  const condition={...state.condition,temperature:85,pressure:1}
  cockpit.update({...state,speed:130,rpm:4500,litres:25,throttle:0,condition})
  check('kph','kph',130);check('rpm','rpm',4500);check('fuel','fuel',25);check('temperature','temperature',85);check('boost','boost',0)
  // The gauge shows the pressure of the engine itself, not a guess from the revs.
  assert.equal(state.boost,0)
  cockpit.update({...state,time:60,rpm:5500,throttle:1,boost:1.4,condition});check('boost','boost',1.4)
  cockpit.update({...state,time:70,rpm:5500,throttle:1,boost:.3,condition});check('boost','boost',.3)
  const glow=n=>Math.max(...by(n).material.color.toArray())
  cockpit.update({...state,rpm:7000,condition});assert.ok(glow('Shift light')>.9)
  cockpit.update({...state,rpm:5000,condition});assert.ok(glow('Shift light')<.2)
  assert.ok(glow('oil lamp')<.2)
  cockpit.update({...state,rpm:5000,condition:{...condition,pressure:.3,temperature:112}})
  assert.ok(glow('oil lamp')>.9&&glow('temperature lamp')>.9)
})

test('the driver has a rally wheel, a gear lever and an upright handbrake to hold',()=>{
  const cockpit=inside(),by=n=>cockpit.scene.getObjectByName(n),state=seen()
  cockpit.update({...state,steeringAngle:.61})
  assert.ok(Math.abs(by('Dacia steering wheel').rotation.z+.61)<1e-6)
  assert.ok(by('Gear lever'))
  const rest=by('Handbrake').rotation.x
  cockpit.update({...state,brakeReach:1})
  assert.ok(rest<0&&by('Handbrake').rotation.x>.2)
  cockpit.scene.traverse(o=>{
    if(!o.geometry)return
    o.geometry.computeBoundingSphere()
    assert.ok(Number.isFinite(o.geometry.boundingSphere.radius),o.name)
  })
})

test('nothing but its glass and needle covers the print of a dial',()=>{
  const cockpit=inside()
  cockpit.scene.updateMatrixWorld(true)
  for(const key of Object.keys(scales.maxi)){
    const hand=cockpit.scene.getObjectByName(key+' pointer'),size=hand.parent.getWorldScale(new Vector3()).x
    const at=new Vector3(),out=new Vector3(0,0,1).transformDirection(hand.parent.matrixWorld)
    for(const a of [.4,1.5,2.6,3.7,4.8,5.9]){
      hand.parent.localToWorld(at.set(.05*Math.sin(a),.05*Math.cos(a),0))
      const ray=new Raycaster(at.clone().addScaledVector(out,.022*size),out.clone().negate(),0,.05)
      const hits=ray.intersectObject(cockpit.scene,true).filter(h=>!h.object.material.transparent)
      assert.ok(hits[0]?.object.material.map,`${key}: ${hits[0]?.object.name||'a plain part'} in front of the print`)
    }
  }
})

test('two seats stand ahead of the partition and there is no bench behind them',()=>{
  const {root}=coachwork(maxi.livery,{occupied:false}),wall=partition(shape)
  const room=root.getObjectByName('Cabin upholstery'),print=root.getObjectByName('Printed cabin faces')
  assert.ok(room&&print)
  let aft=-9
  corners(root,v=>{
    const t=Math.max(0,Math.min(1,(v.y-wall(0,0)[1])/(wall(0,1)[1]-wall(0,0)[1])))
    aft=Math.max(aft,v.z-wall(0,t)[2])
  },o=>o!==room&&o!==print)
  assert.ok(aft<=.004,'cabin parts reach '+aft+' m through the partition')
  // From above: a seat back under each head, the bare tunnel between them.
  root.updateMatrixWorld(true)
  const down=(x,z)=>new Raycaster(new Vector3(x,1.17,z),new Vector3(0,-1,0)).intersectObject(room)[0]?.point.y??0
  for(const s of [-1,1])assert.ok(down(s*.35,driverZ+.3)>.95+driverY,'seat '+s)
  assert.ok(down(0,driverZ+.28)<.6,'between the seats '+down(0,driverZ+.28))
})

test('the cage runs from the windscreen to the partition on both sides',()=>{
  const {root}=coachwork(maxi.livery,{occupied:false}),tubes=root.getObjectsByProperty('name','Cage paint')
  root.updateMatrixWorld(true)
  const crosses=(from,to)=>{
    const a=new Vector3(...from),b=new Vector3(...to)
    return new Raycaster(a,b.clone().sub(a).normalize(),0,a.distanceTo(b)).intersectObjects(tubes,false).length>0
  }
  for(const s of [-1,1]){
    // Straight through the door opening: both crossed bars, front and rear.
    for(const z of [-.45,.2])assert.ok(crosses([s*.6,.4,z],[s*.66,.4,z])||crosses([s*.632,.36,z],[s*.632,.9,z]),'door bar '+z)
    assert.ok(crosses([s*.4,1.0,-.62],[s*.72,1.0,-.38]),'windscreen pillar')
    assert.ok(crosses([s*.35,1.1,.1],[s*.75,1.25,.1])||crosses([s*.53,1.1,.1],[s*.53,1.26,.1]),'roof')
  }
  assert.ok(crosses([.2,.8,.447],[.2,.93,.447]),'shoulder belt bar')
  assert.ok(crosses([.1,1.1,-.2],[.1,1.25,-.1])||crosses([.1,1.21,-.3],[.1,1.21,0]),'above the windscreen')
})

test('the mirror looks out through a window in the partition',()=>{
  const {root}=coachwork(maxi.livery,{occupied:false})
  const pane=root.getObjectByName('Partition window')
  assert.ok(pane&&shown(pane))
  root.updateMatrixWorld(true)
  // Only glass is in the way between the front seats and the engine cover.
  const wall=partition(shape),[x,y,z]=wall(0,(backWindow.low+backWindow.high)/2)
  const hits=new Raycaster(new Vector3(x,y,.1),new Vector3(0,0,1),0,z+.06-.1).intersectObject(root,true).filter(h=>shown(h.object))
  assert.ok(hits.length&&hits.every(h=>h.object===pane),hits.map(h=>h.object.name||h.object.material.name).join())
})
