import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3,Raycaster,Vector3} from 'three'
import {cars} from '../src/cars/index.js'
import {stages} from '../src/stages.js'
import {Vehicle} from '../src/physics.js'
import {shellFor} from '../src/cars/coachworks/profiles.js'
import {coolingPack} from '../src/cars/cooling.js'
import {exhaustLayout} from '../src/exhaustDamage.js'
import {createCockpit} from '../src/cars/dacia1300/cockpit.js'
import {strike} from '../src/damage.js'
import {mouths,roots} from '../src/cars/wild/coasta/engine.js'
import {scales} from '../src/cars/wild/gauges.js'
import {coachwork,corners,shown,under,withoutCanvas} from './studio.js'

const coasta=cars.find(c=>c.id==='1100-s-coasta'),spec=coasta.dynamics,p=shellFor(coasta.livery)
const built=coachwork(coasta.livery,{underside:true}),view={underside:true,heave:0}
const get=name=>built.root.getObjectByName(name)
const box=o=>{built.root.updateMatrixWorld(true);return new Box3().setFromObject(o,true)}
built.update(view);built.root.updateMatrixWorld(true)
const points=o=>{const list=[];corners(o,v=>list.push(v.clone()));return list}
const near=(o,at)=>{const q=new Vector3(...at);let d=9;corners(o,v=>{d=Math.min(d,v.distanceTo(q))});return d}

test('a 1.8 with two twin-choke carburettors stands behind the axle, without fan, turbo or air filter',()=>{
  assert.ok(get('1.8 • 1,796 cc')&&get('Twin Webers')&&get('Intake trumpets'))
  assert.ok(!get('Water pump fan'))
  const {min,max}=box(get('Engine mounts'))
  assert.ok(min.z>1&&max.z<p.tail-.02,`${min.z} to ${max.z}`)
  assert.ok(min.x>-.5&&max.x<.5,`${min.x} to ${max.x}`)
  // Each trumpet sits on a carburettor, and those sit on the head.
  const webers=get('Twin Webers'),horns=get('Intake trumpets')
  for(const at of roots)for(const part of [webers,horns])assert.ok(near(part,at)<.036,`${part.name} ${near(part,at)} m from ${at}`)
  assert.ok(box(webers).max.x>-.17,'the carburettors float beside the head')
})

test('the engine stays clear of the propped cover and of the sides of its bay',()=>{
  const lid=get('Boot hinges'),mounts=get('Engine mounts'),ray=new Raycaster()
  let least=1,where
  built.update({heave:0});built.root.updateMatrixWorld(true)
  // The highest point of every 10 mm column is enough.
  const top=new Map()
  for(const v of points(mounts)){
    const key=Math.round(v.x*100)+','+Math.round(v.z*100)
    if(v.y>.72&&v.y>(top.get(key)?.y??0))top.set(key,v)
  }
  for(const v of top.values()){
    ray.set(v,new Vector3(0,1,0));ray.far=.4
    const hit=ray.intersectObject(lid,true).find(h=>!under(h.object,/Cover stay/))
    if(hit&&hit.distance<least){least=hit.distance;where=v.toArray().map(x=>x.toFixed(2)).join()}
  }
  built.update(view)
  assert.ok(least>.02,`${least} m under the cover at ${where}`)
})

test('the radiator stands in the nose, behind the mouth of the spoiler',()=>{
  const core=coolingPack(spec),stock=coolingPack({rearEngine:true})
  assert.ok(stock.z>1.5&&core.z<-1.78&&core.z>-1.86&&core.y>.2&&core.y<.36,JSON.stringify(core))
  assert.ok(core.vent>core.y&&core.vent<.45)
  const ray=new Raycaster(new Vector3(.08,core.y,-3),new Vector3(0,0,1))
  const hit=ray.intersectObject(built.root,true).find(h=>shown(h.object))
  assert.ok(Math.abs(hit.point.z-core.z)<.04,`${hit.object.material.name} at ${hit.point.z}`)
  // Two pipes under the floor join it to the engine.
  const floor=get('1100 steering rack, front well and rear transaxle')
  for(const s of [-1,1])for(const at of [[s*.215,.21,-.3],[s*.215,.21,.3],[s*.12,.4,1.16]])assert.ok(near(floor,at)<.05,`${at}: ${near(floor,at)}`)
})

test('a knock on the nose costs water, one on the tail hurts the engine and its pipe',()=>{
  const hit=o=>{
    const v=new Vehicle(stages[0],spec,undefined,null,coasta.livery)
    v.elapsed=1;strike(v,{along:0,material:'rock',...o})
    return v.condition
  }
  const nose=hit({x:.1,y:.35,z:-1.86,nx:0,nz:1,closing:12,delta:11})
  const tail=hit({x:.25,y:.35,z:1.95,nx:0,nz:-1,closing:12,delta:11})
  assert.ok(nose.radiator>.1,`radiator ${nose.radiator}`);assert.ok(tail.radiator<.01,`radiator ${tail.radiator}`)
  assert.ok(tail.motor>nose.motor,`${tail.motor} and ${nose.motor}`)
  assert.ok(Math.max(tail.exhaust,tail.tail.strain)>.05&&nose.exhaust<.01)
})

test('a megaphone leaves the collector and ends right of the number plate',()=>{
  const {hinge,tip,radius}=exhaustLayout(spec)
  assert.ok(tip[2]>p.tail+.08&&tip[2]<p.tail+.2,`${tip[2]}`)
  assert.ok(tip[1]-radius>.2&&tip[1]+radius<.4)
  assert.ok(near(get('1100 steering rack, front well and rear transaxle'),hinge)<.05)
  const pipe=get('Trailing exhaust')
  const ray=new Raycaster(new Vector3(tip[0],tip[1],4),new Vector3(0,0,-1))
  const first=ray.intersectObject(built.root,true).find(h=>shown(h.object))
  let o=first.object;while(o&&o!==pipe)o=o.parent
  assert.ok(o===pipe,first.object.name||first.object.material.name)
  assert.ok(first.point.z<tip[2]-.05,'the mouth is closed')
  // The primaries of all four cylinders run into it.
  for(const m of mouths)assert.ok(points(get('Engine mounts')).some(v=>v.x>.15&&Math.abs(v.z-m[2])<.09),`no pipe at ${m[2]}`)
})

test('the half shafts and swing arms move without touching the headers',()=>{
  const {jounce,droop}=spec.suspension,headers=points(get('1.8 • 1,796 cc'))
  for(const h of [0,jounce,-droop]){
    built.update({...view,wheelDrop:[h,h,h,h]});built.root.updateMatrixWorld(true)
    let least=1
    const arms=built.root.getObjectByName('Suspension and steering')
    const list=points(arms).filter(v=>v.z>.9&&Math.abs(v.x)>.2&&Math.abs(v.x)<.45&&v.y<.6)
    for(const v of list)for(const q of headers)if(Math.abs(v.x-q.x)<.05&&Math.abs(v.z-q.z)<.05)least=Math.min(least,v.distanceTo(q))
    assert.ok(least>.012,`${least} m at a spring travel of ${h}`)
  }
  built.update(view)
})

test('only the sump hangs lower than 180 mm',()=>{
  let low=1,where
  corners(get('Sprung chassis'),(v,o)=>{if(v.y<low){low=v.y;where=[o.name||o.material.name,...v.toArray().map(x=>x.toFixed(2))].join(' ')}},o=>under(o,/flap/i))
  assert.ok(low>.125,`${low} at ${where}`)
})

test('battery, washer bottle and tools ride in the front boot, not a spare wheel',()=>{
  built.update({heave:0,condition:null,hood:1});built.root.updateMatrixWorld(true)
  const load=get('Strapped spare');let wide=0
  corners(load,(v,o)=>{if(/tyre|tread/i.test(o.material.name))wide=Math.max(wide,Math.abs(v.x))})
  assert.equal(wide,0)
  const {min,max}=box(load)
  assert.ok(max.x-min.x<.75&&max.y<p.top(-1.3,0)-.03,`${max.y}`)
  built.update(view)
})

test('its dials end above what the car can do, and every needle follows its own reading',()=>{
  const {rpm,kph,oil,temperature,fuel}=scales.coasta
  assert.ok(rpm[1]>=spec.redline*1.1&&kph[1]>=spec.maxVelocity*3.6*1.05)
  assert.ok(oil&&temperature&&fuel[1]>=spec.loads.tank.capacity&&fuel[1]<1.1*spec.loads.tank.capacity,`${fuel[1]} and ${spec.loads.tank.capacity}`)
  const cockpit=withoutCanvas(()=>createCockpit(coasta.livery)),by=n=>cockpit.scene.getObjectByName(n)
  assert.ok(!by('boost pointer'),'a boost gauge without a turbo')
  const v=new Vehicle(stages[0],spec),state={...v.view,track:v.track,s:0,occupied:true,time:52,roll:0}
  const angle=(key,value)=>{const [lo,hi,a,b]=scales.coasta[key];return a+(b-a)*(value-lo)/(hi-lo)}
  const degrees=key=>-by(key+' pointer').rotation.z*180/Math.PI
  cockpit.update({...state,speed:130,rpm:6500,litres:25,throttle:0,condition:{...state.condition,temperature:85,pressure:1}})
  for(const [key,value] of [['kph',130],['rpm',6500],['fuel',25],['temperature',85]])
    assert.ok(Math.abs(degrees(key)-angle(key,value))<.6,`${key} at ${degrees(key)}, expected ${angle(key,value)}`)
  assert.ok(by('Gear lever')&&by('Handbrake'))
})

test('two buckets inside a cage, bare metal where the rear bench was',()=>{
  const {root}=coachwork(coasta.livery,{occupied:false,heave:0})
  root.updateMatrixWorld(true)
  const tubes=root.getObjectsByProperty('name','Cage paint')
  const crosses=(from,to)=>{
    const a=new Vector3(...from),b=new Vector3(...to)
    return new Raycaster(a,b.clone().sub(a).normalize(),0,a.distanceTo(b)).intersectObjects(tubes,false).length>0
  }
  for(const s of [-1,1]){
    assert.ok(crosses([s*.576,.38,-.3],[s*.576,.95,-.3])||crosses([s*.579,.38,-.3],[s*.579,.95,-.3]),'door bars')
    assert.ok([.46,.475,.49,.505,.52,.535,.55].some(x=>crosses([s*x,.9,.8],[s*x,1.25,.8])),'rear stay')
  }
  // No tube leaves the body: the sides taper in towards the roof.
  let least=1,where
  for(const t of tubes)corners(t,v=>{
    if(v.y<.35||v.y>1.28||v.z<-.6||v.z>.75)return
    const gap=p.sideWidth(v.z,Math.min(v.y,p.belt(v.z)))-Math.abs(v.x)
    if(v.y<p.belt(v.z)&&gap<least){least=gap;where=v.toArray().map(x=>x.toFixed(2)).join()}
  })
  assert.ok(least>.012,`${least} m inside the door at ${where}`)
  let aft=-9
  corners(root.getObjectByName('Cabin upholstery'),v=>{if(v.y>.72)aft=Math.max(aft,v.z)})
  assert.ok(aft<.6,'upholstery reaches '+aft)
})
