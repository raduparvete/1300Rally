import {test} from 'node:test'
import assert from 'node:assert/strict'
import {cars} from '../src/cars/index.js'
import {Vehicle,neutralInput,stepSize} from '../src/physics.js'
import {leaveRoad,stepExcursion} from '../src/excursion.js'
import {doorStations} from '../src/doorDamage.js'
import {topAt} from '../src/cars/logan/shape.js'
import {Vector3} from 'three'

const road=cars.find(c=>c.id==='logan').dynamics,rally=cars.find(c=>c.id==='logan-cupa').dynamics
const flat=surface=>({width:4000,length:60_000,surface,splits:[],sample:()=>({slope:0,bank:0,curvature:0})})
const near=(x,want,tol,what)=>assert.ok(Math.abs(x-want)<=tol,`${what}: ${x} instead of ${want} ± ${tol}`)

// Far from either end of the road, so that a full circle fits.
function start(surface,spec){
  const v=new Vehicle(flat(surface),spec)
  v.s=3000
  return v
}
function flatOut(spec){
  const v=start('asphalt',spec),gears=new Set()
  let hundred
  for(let i=0;i<140/stepSize;i++){
    v.advance({...neutralInput(),gas:1})
    if(v.speed>=100)hundred??=v.time
    gears.add(v.gear)
  }
  return {hundred,top:v.speed,gears:[...gears]}
}
// The hardest cornering, in m/s², that lasts half a second while the lock winds on.
function corner(spec,surface,kmh){
  const v=start(surface,spec),recent=[]
  let best=0
  while(v.speed<kmh)v.advance({...neutralInput(),gas:1})
  for(let i=0;i<8/stepSize;i++){
    const gas=Math.max(0,Math.min(1,.35+(kmh-v.speed)*.25))
    v.advance({...neutralInput(),gas,turn:Math.min(1,i*stepSize/8),analog:true})
    recent.push(Math.abs(v.rate*v.u))
    if(recent.length>.5/stepSize)best=Math.max(best,recent.reduce((s,a)=>s+a)/recent.length),recent.shift()
  }
  return best
}

test('the road Logan matches the published weight, acceleration, top speed and turning circle',()=>{
  // 980 kg empty, 11.5 s to 100 km/h, 175 km/h and 10.5 m, with the game's crew of two on board.
  near(road.mass,1106,3,'kerb weight with crew')
  const {hundred,top,gears}=flatOut(road)
  near(hundred,11.5,1,'0–100 km/h')
  near(top,175,5,'top speed')
  assert.deepEqual(gears,[1,2,3,4,5])
  const v=start('asphalt',road)
  for(let i=0;i<14/stepSize;i++)v.advance({...neutralInput(),gas:v.speed<7?.3:0,turn:1})
  const r=Math.abs(v.u/v.rate)
  near(2*Math.hypot(r+road.track/2,2.63),10.5,.35,'turning circle at the outer front wheel')
})

test('the rally Logan is heavier, yet quicker in a straight line and through bends on tarmac and gravel',()=>{
  assert.ok(rally.mass>road.mass+40,'cage, seats and spare wheel')
  const a=flatOut(road),b=flatOut(rally)
  assert.ok(a.hundred-b.hundred>.6&&a.hundred-b.hundred<1.6,`${a.hundred} s and ${b.hundred} s to 100 km/h`)
  assert.ok(b.top>a.top&&b.top<a.top+12,`${a.top} and ${b.top} km/h`)
  for(const [surface,kmh] of [['asphalt',80],['gravel',60]]){
    const x=corner(road,surface,kmh),y=corner(rally,surface,kmh)
    assert.ok(y>x*1.02,`${surface}: ${x} and ${y} m/s²`)
  }
})

test('a Logan on its roof lies on its own roof, neither sunk in the ground nor floating',()=>{
  for(const spec of [road,rally]){
    const v=start('gravel',spec)
    v.course={ground:()=>0,near:()=>[]}
    leaveRoad(v,1)
    const f=v.excursion
    f.location.set(0,1.05,0)
    f.velocity.set(0,0,0)
    f.momentum.set(0,0,0)
    f.rotation.setFromAxisAngle(new Vector3(0,0,1),Math.PI)
    for(let i=0;i<4/stepSize;i++)stepExcursion(v,neutralInput(),stepSize)
    let lowest=9
    const p=new Vector3()
    for(let z=-1.9;z<2.1;z+=.05)for(let x=-.6;x<=.6;x+=.1)
      lowest=Math.min(lowest,p.set(x,topAt(Math.abs(x),z),z).sub(f.centre).applyQuaternion(f.rotation).add(f.location).y)
    assert.ok(new Vector3(0,1,0).applyQuaternion(f.rotation).y<-.9,'still upside down')
    near(lowest,0,.04,'gap between the roof and the ground')
  }
})

test('the doors hinge and latch where the Logan has them',()=>{
  const [[hinge,latch],[rearHinge,rearLatch]]=doorStations(road)
  assert.deepEqual(doorStations(rally),doorStations(road))
  near(hinge,-.834,.03,'front hinge')
  near(latch,.15,.03,'front latch')
  near(rearHinge,.165,.03,'rear hinge')
  near(rearLatch,1.1,.03,'rear latch')
})
