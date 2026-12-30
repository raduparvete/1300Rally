import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3,Matrix4,Raycaster,Vector3} from 'three'
import {cars} from '../src/cars/index.js'
import {freshCondition} from '../src/damage.js'
import {stance} from '../src/cars/wild/stance.js'
import {tyreWords} from '../src/cars/dacia1300/extPaint.js'
import {shellFor} from '../src/cars/coachworks/profiles.js'
import {mouths} from '../src/cars/wild/coasta/engine.js'
import {coachwork,corners,under,shown} from './studio.js'

const find=id=>cars.find(c=>c.id===id),coasta=find('1100-s-coasta'),stock=find('1100-s'),spec=coasta.dynamics
const built=coachwork(coasta.livery),donor=coachwork(stock.liveries.find(l=>!l.roadTrim)),p=shellFor(coasta.livery)
const wheels=['Front left','Front right','Rear left','Rear right']
const box=o=>{o.updateWorldMatrix(true,true);return new Box3().setFromObject(o,true)}
const flat=ext=>{ext.update({heave:0});ext.root.updateMatrixWorld(true);return ext}

test('the body is as wide as its arches, no longer than the physics thinks, and has no loose corners',()=>{
  for(const entry of coasta.liveries){
    const ext=flat(coachwork(entry))
    let widest=0,front=0,back=0,count=0
    corners(ext.root,(v,o)=>{
      count++
      assert.ok(Number.isFinite(v.x+v.y+v.z),`${entry.id}: ${o.material.name}`)
      if(v.y<.7)widest=Math.max(widest,Math.abs(v.x))
      front=Math.min(front,v.z);back=Math.max(back,v.z)
    },o=>!shown(o))
    assert.ok(count>1e5)
    assert.ok(widest>stance.coasta.halfWidth-.012&&widest<stance.coasta.halfWidth+.016,`${entry.id} is ${widest} m to one side`)
    assert.ok(Math.abs(-front-spec.halfLength)<.1,`nose at ${front}`)
    assert.ok(back<spec.halfLength+.16,`tail at ${back}`)
  }
})

test('it stands 25 mm lower than an 1100 and still clears the road',()=>{
  built.update({});donor.update({})
  const height=ext=>ext.root.getObjectByName('Sprung chassis').position.y
  assert.ok(Math.abs(height(donor)-height(built)-stance.coasta.drop)<1e-9)
  built.root.updateMatrixWorld(true)
  let low=1,where
  corners(built.root.getObjectByName('Sprung chassis'),(v,o)=>{if(v.y<low){low=v.y;where=[o.name||o.material.name,...v.toArray().map(x=>x.toFixed(2))].join(' ')}},
    o=>!shown(o)||o.material.name==='Window rubber')
  assert.ok(low>.075&&low<.15,`${low} m over the road at ${where}`)
})

test('the wheels clear the arches at full lock with the springs at the stop',()=>{
  const {jounce}=spec.suspension,fixed=built.root.getObjectByName('Sprung chassis')
  for(const steer of [-spec.maxSteer,0,spec.maxSteer]){
    built.update({steer,wheelDrop:[jounce,jounce,jounce,jounce]})
    built.root.updateMatrixWorld(true)
    for(const name of wheels){
      const hub=built.root.getObjectByName(name),local=new Matrix4().copy(hub.matrixWorld).invert()
      const half=(name.startsWith('Rear')?spec.rearTyreWidth:spec.tyreWidth)/2,q=new Vector3()
      let gap=1,near
      corners(fixed,(v,o)=>{
        q.copy(v).applyMatrix4(local)
        const r=Math.hypot(q.y,q.z),aside=Math.max(0,Math.abs(q.x)-half*1.07),out=Math.max(0,r-spec.wheelRadius)
        if(r<.2||q.x<-half*1.07-.1)return
        const d=Math.hypot(aside,out)
        if(d<gap){gap=d;near=[o.material.name,...v.toArray().map(x=>+x.toFixed(3))]}
      },o=>under(o,/Wheel|Underbody|floor|axle/i))
      assert.ok(gap>=.008,`${name} at ${steer} rad: ${(gap*1000).toFixed(1)} mm to ${near}`)
    }
  }
  built.update({})
})

test('the box arches leave the edges of the doors free, also while a door swings open',()=>{
  // Rays from the side: just ahead of the rear wheel there is door, then arch.
  flat(built);flat(donor)
  const ray=new Raycaster(),hit=(ext,z,y)=>{ray.set(new Vector3(2,y,z),new Vector3(-1,0,0));return ray.intersectObject(ext.root,true).find(h=>shown(h.object))?.point.x}
  for(const y of [.4,.55,.7,.85]){
    for(const z of [-.69,-.6,.72])assert.ok(Math.abs(hit(built,z,y)-hit(donor,z,y))<.012,`${hit(built,z,y)} for ${hit(donor,z,y)} at ${z}, ${y}`)
  }
  assert.ok(hit(built,-1.135,.69)>.77&&hit(built,1.135,.69)>.77)
  // The skins of the doors never dip into the boxes on their way out.
  for(const open of [.15,.4,.7,1]){
    built.update({heave:0,door:open,doors:[open,open,open,open]});built.root.updateMatrixWorld(true)
    corners(built.root,(v,o)=>{
      if(Math.abs(v.x)<p.sideWidth(v.z,Math.max(v.y,.3))+.02||v.y>.8||v.y<.3)return
      const inside=Math.abs(v.x)<stance.coasta.reach[1]-.02&&(v.z>.835&&v.z<1.4||v.z<-.73&&v.z>-1.4)
      assert.ok(!inside,`${o.material.name} at ${v.toArray().map(x=>x.toFixed(2))} with the door ${open} open`)
    },o=>!under(o,/door/i))
  }
  built.update({})
})

test('the engine cover is always propped open and four trumpets breathe below it',()=>{
  const lid=built.root.getObjectByName('Engine cover'),edge=()=>{let y=0;corners(lid,v=>{if(v.z>1.8)y=Math.max(y,v.y)});return y}
  const {lidProp}=stance.coasta
  const angle=state=>{built.update({heave:0,...state});built.root.updateMatrixWorld(true);return -built.root.getObjectByName('Boot hinges').rotation.x}
  assert.ok(Math.abs(angle({})-lidProp)<1e-9)
  assert.ok(Math.abs(angle({condition:{...freshCondition(),trunk:.1}})-lidProp)<1e-9)
  assert.ok(angle({open:1})>1.4)
  assert.ok(angle({condition:{...freshCondition(),trunk:.9}})>.89)
  donor.update({heave:0});assert.ok(Math.abs(donor.root.getObjectByName('Boot hinges').rotation.x)<1e-9)
  angle({})
  const top=edge()
  assert.ok(top>1&&top<1.13,`edge of the cover at ${top} m`)
  // The chase camera looks down through the gap onto all four mouths.
  const horns=built.root.getObjectByName('Intake trumpets')
  assert.ok(horns&&shown(horns))
  const at=box(horns)
  assert.ok(at.max.y>.86&&at.max.y<top-.05,`trumpets up to ${at.max.y}`)
  const [,y0,z0]=[0,...Object.values(coasta.chase||{height:1.84,distance:6.6}).filter(Number.isFinite)],ray=new Raycaster(),eye=new Vector3(0,y0,z0)
  for(const mouth of mouths){
    let seen=0
    for(let i=0;i<24;i++){
      const a=i*Math.PI/12,to=new Vector3(...mouth).add(new Vector3(0,.034*Math.sin(a),.034*Math.cos(a)))
      ray.set(eye,to.sub(eye).normalize())
      const first=ray.intersectObject(built.root,true).find(h=>shown(h.object))
      if(first&&under(first.object,/Intake trumpets/))seen++
    }
    assert.ok(seen>=6,`${seen} of 24 rays meet the trumpet at ${mouth.map(v=>v.toFixed(3))}`)
  }
  // A stay on each side holds it up.
  assert.equal(built.root.getObjectsByProperty('name','Cover stay').length,2)
})

test('the chrome bumpers and the spare lamps are gone, a spoiler with the radiator behind it takes their place',()=>{
  flat(built);flat(donor)
  const chrome=ext=>{let n=0;corners(ext.root,(v,o)=>{if(/chrome/i.test(o.material.name)&&v.y<.48&&Math.abs(v.z)>1.75)n++},o=>!shown(o)||under(o,/Wheel|exhaust/i));return n}
  assert.ok(chrome(built)<.05*chrome(donor),`${chrome(donor)} and ${chrome(built)}`)
  const ray=new Raycaster(new Vector3(.08,.32,-4),new Vector3(0,0,1)),hits=ray.intersectObject(built.root,true).filter(h=>shown(h.object))
  assert.ok(hits[0].point.z>-1.96&&hits[0].point.z<-1.6,`${hits[0].point.z}`)
  let low=1;corners(built.root.getObjectByName('Front bumper assembly'),v=>{low=Math.min(low,v.y)})
  assert.ok(low>.1&&low<.18,`spoiler down to ${low}`)
})

test('lamps, badge, doors and glass are those of the 1100 S',()=>{
  const seen=ext=>{
    const out={}
    flat(ext)
    corners(ext.root,(v,o)=>{const k=o.material.name;(out[k]??=[0,0,0]);out[k][0]++;out[k][1]+=v.y;out[k][2]+=v.z},
      o=>!shown(o)||!/^(Tail lenses|Stop lenses|Rear indicator|Smoked safety glass|Dacia shield|Parking lamps?)$/.test(o.material.name))
    return Object.fromEntries(Object.entries(out).map(([k,v])=>[k,v.map(n=>+n.toFixed(2))]))
  }
  const own=seen(built)
  assert.ok(Object.keys(own).length>=3,Object.keys(own).join())
  assert.deepEqual(own,seen(donor))
})

test('every added panel faces outwards',()=>{
  const {root}=flat(built),ray=new Raycaster()
  for(const s of [-1,1])for(const [part,from,dir] of [
    ['front arch',[s*2,.7,-1.135],[-s,0,0]],['rear arch',[s*2,.7,1.135],[-s,0,0]],
    ['spoiler',[s*.45,.2,-4],[0,0,1]],['spoiler corner',[s*2,.3,-1.62],[-s,0,0]],['vent in the tail',[s*.5,.5,4],[0,0,-1]]]){
    ray.set(new Vector3(...from),new Vector3(...dir))
    // Not the wires in front of the vent.
    const hit=ray.intersectObject(root,true).find(h=>shown(h.object)&&h.object.material.name!=='Blued steel')
    assert.ok(hit,part)
    const normal=new Vector3().fromBufferAttribute(hit.object.geometry.attributes.normal,hit.face.a)
    assert.ok(hit.face.normal.dot(ray.ray.direction)<-.5,`${part} on side ${s} is inside out: ${hit.object.material.name}`)
    assert.ok(normal.dot(ray.ray.direction)<-.5,`${part} on side ${s} is lit from inside`)
  }
})

test('its tyres carry its own name',()=>{
  assert.deepEqual(tyreWords(coasta.livery).slice(0,2),['CARPAȚI','COASTĂ'])
})
