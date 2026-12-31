import test from 'node:test'
import assert from 'node:assert/strict'
import {stages} from '../src/stages.js'
import {cars} from '../src/cars/index.js'
import {Vehicle,neutralInput,stepSize} from '../src/physics.js'
import {sectionOf} from '../src/hubs.js'
import {silhouetteGeometry} from '../src/ghost.js'
import {battleCars,battleDonor} from '../src/battle/cars.js'
import {shellFor} from '../src/cars/coachworks/profiles.js'
import {garageScreen} from '../src/menus.js'
import {stance} from '../src/cars/wild/stance.js'
import {coachwork,corners,under} from './studio.js'
import {freshCondition} from '../src/damage.js'
import {Box3,Matrix4,Raycaster,Vector3} from 'three'

const find=id=>cars.find(c=>c.id===id)
// Hold a steady speed on the plain, so only the wings change the load.
function steady(spec,speed,seconds=3){
  const car=new Vehicle(stages.find(t=>t.id==='dobrogea'),spec)
  car.recover(300)
  const load=[0,0],n=Math.round(seconds/stepSize)
  let travel=-1
  for(let i=0;i<n;i++){
    car.u=speed;car.v=car.rate=car.yaw=0;car.offset=0
    for(const t of car.tyres)t.speed=speed
    car.advance({...neutralInput(),analog:true,gas:.5})
    if(i<n/2)continue
    for(const t of car.tyres){
      load[t.front?0:1]+=t.vertical/(n/2)
      travel=Math.max(travel,t.compression)
    }
  }
  return {load,travel}
}

test('a wing presses each axle down with the square of the speed',()=>{
  const spec=find('1410-sport').dynamics,wings={...spec,maxVelocity:60,downforce:{front:.3,rear:.6}}
  const bare=steady({...spec,maxVelocity:60},50),pressed=steady(wings,50)
  assert.ok(Math.abs(pressed.load[0]-bare.load[0]-750)<35,`front gained ${pressed.load[0]-bare.load[0]} N`)
  assert.ok(Math.abs(pressed.load[1]-bare.load[1]-1500)<60,`rear gained ${pressed.load[1]-bare.load[1]} N`)
})

test('the ten current cars have neither wings that press nor two tyre widths',()=>{
  for(const {id,dynamics} of cars.slice(0,10)){
    assert.equal(dynamics.downforce,undefined,id)
    assert.equal(sectionOf(dynamics,true),dynamics.tyreWidth)
    assert.equal(sectionOf(dynamics,false),dynamics.tyreWidth)
  }
})

test('wider rear tyres show on the ghost as well',()=>{
  const spec={...find('1410-sport').dynamics,rearTyreWidth:.255}
  assert.equal(sectionOf(spec,true),.165)
  assert.equal(sectionOf(spec,false),.255)
  const p=silhouetteGeometry([],spec).attributes.position
  const reach=end=>{
    let x=0
    for(let i=0;i<p.count;i++)if(Math.sign(p.getZ(i))===end)x=Math.max(x,p.getX(i))
    return x
  }
  assert.ok(Math.abs(reach(1)-reach(-1)-.045)<1e-6)
})

const peakPower=({torque})=>Math.max(...torque.map(([rpm,nm])=>nm*rpm*Math.PI/30))/735.49875

test('the 1410 Maxi has 260 PS, 960 kg and times of its own',()=>{
  const {dynamics,...maxi}=find('1410-maxi')
  assert.equal(maxi.wild,'maxi')
  assert.equal(dynamics.wild,'maxi')
  assert.ok(maxi.liveries.every(e=>e.wild==='maxi'&&e.family==='sport'))
  assert.ok(Math.abs(peakPower(dynamics)-260)<2.6,`${peakPower(dynamics)} PS`)
  const empty=dynamics.mass-dynamics.loads.crew
  assert.ok(Math.abs(empty-960)<14,`${empty} kg without the crew`)
  // The engine sits behind the seats.
  assert.ok(dynamics.frontShare>.36&&dynamics.frontShare<.45,`${dynamics.frontShare} on the front axle`)
  assert.equal(dynamics.driven,'rear')
  assert.ok(!dynamics.rearEngine)
  const classes=cars.filter(c=>c.id!=='1410-maxi').map(c=>c.dynamics.timingClass)
  assert.ok(dynamics.timingClass&&!classes.includes(dynamics.timingClass))
})

test('a wild car keeps out of Rally Battle and lends its donor instead',()=>{
  assert.equal(battleCars.length,11)
  assert.equal(battleDonor(find('1410-maxi')).baseId,'1410-sport')
  assert.equal(battleDonor(find('1304-r')).baseId,'1304-r')
})

test('the Maxi has a shell of its own and leaves the Sport alone',()=>{
  const sport=shellFor({family:'sport'}),maxi=shellFor({family:'sport',wild:'maxi'})
  assert.notEqual(maxi,sport)
  assert.equal(maxi.track,find('1410-maxi').dynamics.track)
  assert.equal(maxi.tyre,find('1410-maxi').dynamics.tyreWidth)
  assert.equal(maxi.rearTyre,find('1410-maxi').dynamics.rearTyreWidth)
  assert.equal(maxi.radius,find('1410-maxi').dynamics.wheelRadius)
  assert.equal(find('1410-maxi').dynamics.halfWidth,stance.maxi.halfWidth)
  assert.equal(sport.rearTyre,undefined)
  // Both share every door, window and lamp.
  for(const z of [-.6,0,.3])assert.equal(maxi.sideWidth(z,.6),sport.sideWidth(z,.6))
})

test('the garage has a list of its own for the wild cars',()=>{
  const page=garageScreen(find('1410-maxi'))
  assert.match(page,/data-act="group:wild" aria-pressed="true">Wild</)
  assert.match(page,/data-act="model:1410-maxi" aria-pressed="true"/)
  assert.ok(!garageScreen(cars[0]).includes('model:1410-maxi'))
})

test('the body of the 1410 Maxi is as wide as its arches and has no loose corners',()=>{
  for(const {id} of find('1410-maxi').liveries){
    const entry=find('1410-maxi').liveries.find(l=>l.id===id),ext=coachwork(entry)
    let widest=0,count=0
    corners(ext.root,(v,o)=>{
      count++
      assert.ok(Number.isFinite(v.x+v.y+v.z),`${id}: ${o.material.name}`)
      if(v.y<.72)widest=Math.max(widest,Math.abs(v.x))
    })
    assert.ok(count>1e5)
    assert.ok(widest>stance.maxi.halfWidth-.01&&widest<stance.maxi.halfWidth+.016,`${id} is ${widest} m to one side`)
  }
})

test('the wheels of the 1410 Maxi clear their arches at full lock with the springs at the stop',()=>{
  const car=find('1410-maxi'),ext=coachwork(car.livery),spec=car.dynamics,{jounce}=spec.suspension
  const fixed=ext.root.getObjectByName('Sprung chassis')
  for(const steer of [-spec.maxSteer,0,spec.maxSteer]){
    ext.update({steer,wheelDrop:[jounce,jounce,jounce,jounce]})
    ext.root.updateMatrixWorld(true)
    for(const name of ['Front left','Front right','Rear left','Rear right']){
      const hub=ext.root.getObjectByName(name),local=new Matrix4().copy(hub.matrixWorld).invert()
      const half=sectionOf(spec,name.startsWith('Front'))/2,p=new Vector3()
      let gap=1
      corners(fixed,(v,o)=>{
        p.copy(v).applyMatrix4(local)
        // Inside the wheel sit the brake and the steering. Look at the tyre.
        const r=Math.hypot(p.y,p.z),aside=Math.max(0,Math.abs(p.x)-half*1.07),out=Math.max(0,r-spec.wheelRadius)
        if(r<.215||p.x<-half*1.07-.1)return
        const d=Math.hypot(aside,out)
        if(d<gap){gap=d;hub.userData.near=[o.material.name,...v.toArray().map(x=>+x.toFixed(3))]}
      },o=>under(o,/Wheel|Underbody|floor/i))
      assert.ok(gap>=.008,`${name} at ${steer} rad: ${(gap*1000).toFixed(1)} mm to ${hub.userData.near}`)
    }
  }
})

test('the rear lid of the 1410 Maxi takes the louvres and the wing along and leaves no glass behind',()=>{
  const ext=coachwork(find('1410-maxi').livery),ray=new Raycaster()
  const hits=(x,y,z,dy=-1)=>{
    ext.root.updateMatrixWorld(true)
    ray.set(new Vector3(x,y,z),new Vector3(0,dy,0))
    return ray.intersectObject(ext.root,true).map(h=>h.object.material.name)
  }
  assert.ok(!hits(0,2,1.35).includes('Smoked safety glass'))
  assert.ok(hits(0,2,1.35).includes('Louvred mask'))
  const wing=()=>{let y=0;corners(ext.root,v=>{if(v.z>1&&Math.abs(v.x)>.6)y=Math.max(y,v.y)});return y}
  const shut=wing()
  ext.update({condition:{...freshCondition(),trunk:.9}})
  assert.ok(wing()>shut+.3)
  assert.ok(!hits(0,1.12,1.35,-1).includes('Louvred mask'),'nothing is left over the engine')
})

// Panels are drawn from both sides, so an inside-out one only shows in its shadow.
test('every added panel of the 1410 Maxi faces outwards',()=>{
  const {root}=coachwork(find('1410-maxi').livery),ray=new Raycaster()
  root.updateMatrixWorld(true)
  for(const s of [-1,1])for(const [part,from,dir] of [
    ['sill',[s*2,.26,.1],[-s,0,0]],['front arch',[s*2,.72,-1.13],[-s,0,0]],['rear arch',[s*2,.72,1.13],[-s,0,0]],
    ['flare to the tail',[s*2,.5,1.7],[-s,0,0]],['spoiler',[s*.2,.42,-4],[0,0,1]],['spoiler end',[s*2,.35,-1.6],[-s,0,0]],
    ['rear skirt',[s*.7,.42,4],[0,0,-1]],['rear skirt end',[s*2,.4,1.7],[-s,0,0]],['gills',[s*2,1.05,.7],[-s,0,0]],
    ['wing',[s*.3,3,1.9],[0,-1,0]],['underside of the wing',[s*.3,.98,1.9],[0,1,0]],['end plate',[s*3,1.2,1.9],[-s,0,0]],
    ['wing post',[s*1,1.05,1.95],[-s,0,0]],['mudflap',[s*.75,.2,3],[0,0,-1]],['bonnet louvre',[s*.2,2,-1.44],[0,-1,0]]]){
    ray.set(new Vector3(...from),new Vector3(...dir))
    const [hit]=ray.intersectObject(root,true)
    assert.ok(hit,part)
    const normal=new Vector3().fromBufferAttribute(hit.object.geometry.attributes.normal,hit.face.a)
    assert.ok(hit.face.normal.dot(ray.ray.direction)<-.6,`${part} on side ${s} is inside out: ${hit.object.material.name}`)
    assert.ok(normal.dot(ray.ray.direction)<-.6,`${part} on side ${s} is lit from inside`)
  }
})

test('the 1410 Sport and the Maxi share their rear lamps, inside the bodywork',()=>{
  const lens=/^(Tail lenses|Stop lenses|Rear indicator|Reversing lights)$/
  // The red marker on each flank belongs to the wing.
  const lamps=root=>{
    const parts={}
    corners(root,(v,o)=>{
      if(v.z<1.9||v.y<.49||v.y>.71||Math.abs(v.x)<.33||!lens.test(o.material.name))return
      const part=parts[o.material.name+(v.x<0?' left':' right')]??={box:new Box3(),points:[]}
      part.box.expandByPoint(v);part.points.push(v.clone())
    })
    return parts
  }
  const ray=new Raycaster(),from=new Vector3(),dir=new Vector3(0,0,-1),seen=[]
  for(const id of ['1410-sport','1410-maxi']){
    const car=find(id),{root}=coachwork(car.livery),parts=lamps(root),paint=[]
    assert.equal(Object.keys(parts).length,8,Object.keys(parts).join())
    seen.push(Object.entries(parts).sort().map(([name,{box,points}])=>[name,points.length,...[...box.min,...box.max].map(n=>n.toFixed(3))].join()))
    root.updateMatrixWorld(true)
    root.traverse(o=>{if(o.isMesh&&['Front and rear valances','Driver’s livery','Passenger’s livery'].includes(o.material.name))paint.push(o)})
    // As on a real 1410 Sport: more than twice as wide as high, amber running
    // into white without a gap, paint between the lamp and the badge above it.
    const right=Object.entries(parts).filter(([name])=>name.endsWith('right')).map(([,p])=>p.box)
    const whole=right.reduce((a,b)=>a.union(b),new Box3()),size=whole.getSize(new Vector3())
    assert.ok(size.x/size.y>2&&size.x/size.y<2.5,`${id}: lamp ${size.x} by ${size.y}`)
    assert.ok(Math.abs(parts['Rear indicator right'].box.min.x-parts['Reversing lights right'].box.max.x)<.001)
    assert.ok(whole.max.y<.68,`${id}: lamp reaches the badge`)
    // The black seal too must have painted sheet behind it.
    const edge=Object.values(parts).flatMap(p=>p.points)
    corners(root,(v,o)=>{if(v.z>2.03&&v.y>.49&&v.y<.68&&Math.abs(v.x)>.33&&/rubber/i.test(o.material.name))edge.push(v.clone())})
    assert.ok(edge.some(v=>Math.abs(v.x)>.67),`${id}: no seal found`)
    for(const v of edge){
      // It also covers the seam between panel and corner, 3 mm wide.
      const [panel]=[0,-.004,.004].flatMap(d=>{
        from.set(v.x+d,v.y,4);ray.set(from,dir)
        return ray.intersectObjects(paint,false).slice(0,1).filter(h=>h.point.z>1.98)
      })
      const at=v.toArray().map(x=>x.toFixed(3))
      assert.ok(panel,`${id}: lamp over the edge of the wing at ${at}`)
      assert.ok(v.z-panel.point.z<.046,`${id}: lamp ${((v.z-panel.point.z)*1000).toFixed(0)} mm proud at ${at}`)
    }
    // Their light comes from the glass.
    for(const [key,name] of [['stop','Stop lenses'],['tail','Tail lenses'],['reverse','Reversing lights']]){
      const {box}=parts[name+' right'],[x,y,z]=car.rearLights[key]
      assert.ok(box.distanceToPoint(new Vector3(x,y,z))<.002&&z>box.max.z-.012,`${id}: ${key}`)
    }
    // Nor can anyone look past them into the car.
    for(const s of [-1,1])for(let y=.5;y<.735;y+=.012)for(let x=.35;x<.66;x+=.0013){
      from.set(s*x,y,4);ray.set(from,dir)
      const [first]=ray.intersectObjects(paint,false)
      assert.ok(first&&first.point.z>1.93,`${id}: open between panel and corner at ${(s*x).toFixed(4)}, ${y.toFixed(3)}`)
    }
  }
  assert.deepEqual(seen[1],seen[0])
})
