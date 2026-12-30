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
import {freshCondition,strike} from '../src/damage.js'
import {parts} from '../src/battle/breakage.js'
import {sillGap} from '../src/cars/wild/varf/aero.js'
import {varfOutlet} from '../src/cars/wild/stance.js'
import {scales} from '../src/cars/wild/gauges.js'
import {coachwork,corners,shown,under,withoutCanvas} from './studio.js'

const varf=cars.find(c=>c.id==='1304-varf'),spec=varf.dynamics,p=shellFor(varf.livery)
const built=coachwork(varf.livery,{underside:true}),view={underside:true,heave:0}
const get=name=>built.root.getObjectByName(name)
const box=o=>{built.root.updateMatrixWorld(true);return new Box3().setFromObject(o,true)}
built.update(view);built.root.updateMatrixWorld(true)
const floorName='1304 box rails, carrier and 51 C gearbox'

test('a turbocharged two-litre stands under the bonnet, clear of it on all sides',()=>{
  assert.ok(get('2.0 Turbo 16V • 1,998 cc'));assert.ok(!get('106-10 • injection'))
  assert.ok(!get('Water pump fan'),'no belt-driven fan without a radiator behind the grille')
  const mounts=get('Engine mounts'),{min,max}=box(mounts)
  assert.ok(min.z>-2.17&&max.z<-1&&min.y>.3,`${min.toArray()} to ${max.toArray()}`)
  assert.ok(max.x<.44&&min.x>-.44,`${min.x} to ${max.x}`)
  let room=1,where
  corners(mounts,v=>{
    // The frame of the outlet hangs 37 mm below the bonnet.
    const [z0,z1]=varfOutlet.long,under=v.z>z0-.01&&v.z<z1+.01&&Math.abs(v.x)<varfOutlet.half(v.z)+.01
    const gap=p.top(v.z,v.x)-v.y-(under?.014:0)
    if(gap<room){room=gap;where=v.toArray().map(x=>x.toFixed(2)).join()}
  })
  assert.ok(room>.028,`${room} m below the bonnet at ${where}`)
  const seen=state=>{built.update(state);return shown(mounts)}
  assert.ok(!seen({}));assert.ok(seen({open:1}));assert.ok(seen({condition:{...freshCondition(),missing:parts.bonnet}}))
  built.update(view)
})

test('both boost pipes reach the tanks of the intercooler in the nose',()=>{
  const near={[-1]:1,1:1},p=new Vector3()
  for(const root of [get('Engine mounts'),get('Engine bay, radiator and electrical system')])corners(root,v=>{
    for(const s of [-1,1])near[s]=Math.min(near[s],v.distanceTo(p.set(s*.378,.5,-2.17)))
  })
  assert.ok(near[-1]<.045&&near[1]<.045,JSON.stringify(near))
  // Nothing hangs where the radiator of the 1304 was, so the air gets through.
  const ray=new Raycaster(new Vector3(.05,.52,-2.1),new Vector3(0,0,1),0,.24)
  assert.equal(ray.intersectObject(get('Engine bay, radiator and electrical system'),true).filter(h=>Math.abs(h.point.z+1.9875)<.05).length,0)
})

test('the radiator stands in the bed, where the water leaks from',()=>{
  const core=coolingPack(spec),stock=coolingPack({pickup:true})
  assert.ok(stock.z<-1.9&&core.z>.7&&core.z<1.05&&core.y>.85&&core.y<1.05,JSON.stringify(core))
  assert.ok(core.vent>core.y&&core.vent<1.25)
  const ray=new Raycaster(new Vector3(.1,core.y,.55),new Vector3(0,0,1),0,.6)
  assert.ok(ray.intersectObject(built.root,true).some(h=>shown(h.object)&&Math.abs(h.point.z-core.z)<.07))
})

test('the exhaust ends in the opening of the left sill and meets the pipe under the floor',()=>{
  const form=exhaustLayout(spec),{hinge,tip,radius}=form
  assert.ok(form.side&&form.transverse)
  assert.ok(tip[2]-radius>sillGap.from+.02&&tip[2]+radius<sillGap.to-.02)
  assert.ok(tip[1]-radius>sillGap.low+.008&&tip[1]+radius<sillGap.high-.008)
  assert.ok(tip[0]<-.86&&tip[0]>-spec.halfWidth-.012,`${tip[0]}`)
  let near=1
  corners(get(floorName),v=>{near=Math.min(near,v.distanceTo(new Vector3(...hinge)))})
  assert.ok(near<.05,`${near} m apart`)
  // From the side you look into a dark round mouth, not onto the sill.
  const pipe=get('Trailing exhaust'),ray=new Raycaster(new Vector3(-2,tip[1],tip[2]),new Vector3(1,0,0))
  const first=ray.intersectObject(built.root,true).find(h=>shown(h.object))
  let o=first.object;while(o&&o!==pipe)o=o.parent
  assert.ok(o===pipe,first.object.name||first.object.material.name)
  assert.ok(first.point.x>tip[0]+.03)
  // The other pickups keep their pipe at the back.
  assert.ok(exhaustLayout({pickup:true}).tip[2]>2.2)
})

test('a knock on the side or on the ground works the pipe loose, a push from behind does not',()=>{
  const hit=o=>{
    const v=new Vehicle(stages[0],spec,undefined,null,varf.livery)
    v.elapsed=1;strike(v,{along:0,material:'rock',...o})
    return Math.max(v.condition.tail.strain,v.condition.exhaust)
  }
  assert.ok(hit({x:-.88,y:.3,z:.75,nx:1,nz:0,closing:12,delta:11})>.1)
  assert.equal(hit({x:.88,y:.3,z:.75,nx:-1,nz:0,closing:9,delta:8}),0)
  assert.equal(hit({x:-.3,y:.4,z:2.4,nx:0,nz:-1,closing:9,delta:8}),0)
})

test('under the bed there is no spare wheel and no tank, and the shafts turn freely',()=>{
  const {jounce,droop}=spec.suspension,rest=.035
  const floor=get(floorName),ray=new Raycaster(new Vector3(0,.05,1.9),new Vector3(0,1,0))
  assert.ok(ray.intersectObject(floor,true)[0]?.point.y>.45,'the basket for the spare is still there')
  for(const [l,r] of [[0,0],[jounce,jounce],[-droop,-droop],[jounce,-droop],[-droop,jounce]]){
    built.update({...view,wheelDrop:[rest,rest+l,rest,rest+r]})
    built.root.updateMatrixWorld(true)
    for(const name of ['Forward propeller shaft','Rear propeller shaft']){
      const shaft=get(name),q=new Vector3();let gap=1,where
      const inside=(v,o)=>{
        shaft.worldToLocal(q.copy(v))
        if(q.y<.09||q.y>.91)return
        const d=Math.hypot(q.x,q.z)
        if(d<gap){gap=d;where=[o.name,...v.toArray().map(x=>x.toFixed(2))].join(' ')}
      }
      corners(floor,inside)
      corners(get('Trailing exhaust'),inside)
      assert.ok(gap>.036,`${name}: ${gap} m to ${where}`)
    }
  }
  built.update(view)
})

test('nothing hangs lower than the splitter except the wheels',()=>{
  const splitter=.1615
  let low=1,where
  corners(get('Sprung chassis'),(v,o)=>{if(v.y<low){low=v.y;where=[o.name||o.material.name,...v.toArray().map(x=>x.toFixed(2))].join(' ')}},
    o=>under(o,/flap/i)||o.material.name==='Window rubber')
  assert.ok(low>splitter-.03,`${low} at ${where}`)
})

test('the driver sits in the same kind of cage as in the Maxi, with dials of the car’s own',()=>{
  const {rpm,kph,boost,fuel}=scales.varf
  assert.ok(rpm[1]>=spec.redline*1.1&&kph[1]>=spec.maxVelocity*3.6*1.05)
  assert.ok(boost[1]>=2&&fuel[1]===spec.loads.tank.capacity)
  const cockpit=withoutCanvas(()=>createCockpit(varf.livery)),by=n=>cockpit.scene.getObjectByName(n)
  const v=new Vehicle(stages[0],spec),state={...v.view,track:v.track,s:0,occupied:true,time:52,roll:0}
  const angle=(key,value)=>{const [lo,hi,a,b]=scales.varf[key];return a+(b-a)*(value-lo)/(hi-lo)}
  const degrees=key=>-by(key+' pointer').rotation.z*180/Math.PI
  cockpit.update({...state,speed:130,rpm:4500,litres:25,throttle:0,boost:1.4,condition:{...state.condition,temperature:85,pressure:1}})
  for(const [key,value] of [['kph',130],['rpm',4500],['boost',1.4],['fuel',25],['temperature',85]])
    assert.ok(Math.abs(degrees(key)-angle(key,value))<.6,`${key} at ${degrees(key)}, expected ${angle(key,value)}`)
  assert.ok(by('Gear lever')&&by('Handbrake')&&!by('Louvres in the mirror'))
})

test('two buckets and a cage stand ahead of the rear wall of the cab, which keeps its window',()=>{
  const {root}=coachwork(varf.livery,{occupied:false,heave:0})
  root.updateMatrixWorld(true)
  const room=root.getObjectByName('Cabin upholstery'),tubes=root.getObjectsByProperty('name','Cage paint')
  let aft=-9
  corners(room,v=>{if(v.y>.72)aft=Math.max(aft,v.z)})
  assert.ok(aft<.41,'seats reach '+aft)
  const crosses=(from,to)=>{
    const a=new Vector3(...from),b=new Vector3(...to)
    return new Raycaster(a,b.clone().sub(a).normalize(),0,a.distanceTo(b)).intersectObjects(tubes,false).length>0
  }
  for(const s of [-1,1]){
    assert.ok(crosses([s*.6,.4,-.4],[s*.67,.95,-.4])||crosses([s*.636,.4,-.4],[s*.636,.95,-.4]),'door bars')
    assert.ok(crosses([s*.5,1.128,-.684],[s*.72,1.128,-.684]),'windscreen pillar')
  }
  const pane=new Raycaster(new Vector3(.1,1.22,.2),new Vector3(0,0,1),0,.5).intersectObject(root,true).filter(h=>shown(h.object))
  assert.ok(pane.length&&pane.every(h=>/glass|Cage paint/i.test(h.object.material.name)),pane.map(h=>h.object.material.name).join())
})

test('the outlet in the bonnet is open underneath too',()=>{
  const {root}=coachwork(varf.livery,{open:1}),lid=root.getObjectByName('Bonnet reinforcement and latch')
  const inner=lid.geometry.attributes.position,q=new Vector3()
  // The dark opening with its blades hangs just below the ribs of the lid.
  const ray=new Raycaster(),hits=x=>{
    const a=new Vector3(x,p.top(-1.7,x)-.12,-1.7),b=new Vector3(x,p.top(-1.7,x)+.01,-1.7)
    lid.localToWorld(a);lid.localToWorld(b)
    ray.set(a,b.clone().sub(a).normalize());ray.far=a.distanceTo(b)
    return ray.intersectObject(lid,true)[0]
  }
  root.updateMatrixWorld(true)
  assert.ok(inner.count&&q)
  const colour=h=>{const c=h.object.geometry.attributes.color;return c?c.getX(h.face.a)+c.getY(h.face.a)+c.getZ(h.face.a):3}
  assert.ok(colour(hits(.1))<.35,`${colour(hits(.1))}`)
  assert.ok(colour(hits(.45))>.6,`${colour(hits(.45))}`)
})
