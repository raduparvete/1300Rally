import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3,Matrix4,Raycaster,Vector3} from 'three'
import {cars} from '../src/cars/index.js'
import {freshCondition} from '../src/damage.js'
import {stance} from '../src/cars/wild/stance.js'
import {tyreWords} from '../src/cars/dacia1300/extPaint.js'
import {contours,relief} from '../src/cars/wild/varf/map.js'
import {coachwork,corners,under,shown} from './studio.js'

const find=id=>cars.find(c=>c.id===id),varf=find('1304-varf'),stock=find('1304-4x4'),spec=varf.dynamics
const built=coachwork(varf.livery),donor=coachwork(stock.livery)
const wheels=['Front left','Front right','Rear left','Rear right']
const box=o=>{o.updateWorldMatrix(true,true);return new Box3().setFromObject(o,true)}
const flat=ext=>{ext.update({heave:0});ext.root.updateMatrixWorld(true);return ext}

test('the body is as wide as its arches, no longer than the physics thinks, and has no loose corners',()=>{
  for(const entry of varf.liveries){
    const ext=flat(coachwork(entry))
    let widest=0,front=0,back=0,count=0
    corners(ext.root,(v,o)=>{
      count++
      assert.ok(Number.isFinite(v.x+v.y+v.z),`${entry.id}: ${o.material.name}`)
      if(v.y<.75)widest=Math.max(widest,Math.abs(v.x))
      front=Math.min(front,v.z);back=Math.max(back,v.z)
    },o=>!shown(o))
    assert.ok(count>1e5)
    assert.ok(widest>stance.varf.halfWidth-.012&&widest<stance.varf.halfWidth+.016,`${entry.id} is ${widest} m to one side`)
    assert.ok(Math.abs(-front-spec.halfLength)<.03,`nose at ${front}`)
    assert.ok(back<spec.halfLength+.09,`tail at ${back}`)
  }
})

test('it stands 35 mm lower than a 1304 and still clears the road',()=>{
  built.update({});donor.update({})
  const height=ext=>ext.root.getObjectByName('Sprung chassis').position.y
  assert.ok(Math.abs(height(donor)-height(built)-stance.varf.drop)<1e-9)
  built.root.updateMatrixWorld(true)
  let low=1
  corners(built.root.getObjectByName('Sprung chassis'),v=>{low=Math.min(low,v.y)},o=>!shown(o)||under(o,/flap/i)||o.material.name==='Window rubber')
  assert.ok(low>.075&&low<.15,`${low} m over the road`)
})

test('the wheels clear the arches at full lock with the springs at the stop',()=>{
  const {jounce}=spec.suspension,fixed=built.root.getObjectByName('Sprung chassis')
  for(const steer of [-spec.maxSteer,0,spec.maxSteer]){
    built.update({steer,wheelDrop:[jounce,jounce,jounce,jounce]})
    built.root.updateMatrixWorld(true)
    for(const name of wheels){
      const hub=built.root.getObjectByName(name),local=new Matrix4().copy(hub.matrixWorld).invert()
      const half=spec.tyreWidth/2,p=new Vector3()
      let gap=1,near
      corners(fixed,(v,o)=>{
        p.copy(v).applyMatrix4(local)
        const r=Math.hypot(p.y,p.z),aside=Math.max(0,Math.abs(p.x)-half*1.07),out=Math.max(0,r-spec.wheelRadius)
        if(r<.215||p.x<-half*1.07-.1)return
        const d=Math.hypot(aside,out)
        if(d<gap){gap=d;near=[o.material.name,...v.toArray().map(x=>+x.toFixed(3))]}
      },o=>under(o,/Wheel|Underbody|floor|axle/i))
      assert.ok(gap>=.008,`${name} at ${steer} rad: ${(gap*1000).toFixed(1)} mm to ${near}`)
    }
  }
  built.update({})
})

test('a wing of two planes stands above the roof on the bed, not on the tailgate',()=>{
  flat(built)
  const wing=built.root.getObjectByName('Rear wing'),gate=built.root.getObjectByName('Papuc tailgate')
  const at=box(wing)
  let roof=0
  corners(built.root,v=>{if(v.z>-.4&&v.z<.3)roof=Math.max(roof,v.y)},o=>!shown(o)||under(o,/Rear wing|Whip|aerial/i))
  assert.ok(at.max.y>roof+.12&&at.max.y<roof+.36,`wing to ${at.max.y}, roof at ${roof}`)
  assert.ok(at.max.x>.8&&at.max.x<stance.varf.halfWidth,`${at.max.x} m to one side`)
  assert.ok(at.min.y<.85,'its posts reach the floor of the bed')
  assert.ok(!under(wing,/tailgate|Boot hinges/))
  // Down the middle a ray meets the top and underside of both planes.
  const ray=new Raycaster(new Vector3(.21,3,2.07),new Vector3(0,-1,0))
  const planes=z=>{ray.ray.origin.z=z;return ray.intersectObject(wing,true).length}
  assert.ok(planes(1.98)>=2&&planes(2.27)>=2)
  // With the gate dropped the wing stays where it is.
  built.update({heave:0,condition:{...freshCondition(),trunk:1.4}})
  assert.ok(box(wing).max.y===at.max.y&&box(gate).max.y<.98)
  built.update({})
})

test('scoop, spare wheels, guard tube and window guard are gone, a splitter juts out in front',()=>{
  flat(built);flat(donor)
  const ray=new Raycaster(),down=new Vector3(0,-1,0)
  const first=(ext,x,z)=>{ray.set(new Vector3(x,3,z),down);return ray.intersectObject(ext.root,true).find(h=>shown(h.object))}
  const lip=first(built,.3,-2.375),plain=first(donor,.3,-2.375)
  assert.ok(lip&&lip.point.y<.22&&!plain,'no blade ahead of the bumper')
  // Over the roof there is only the roof.
  for(const x of [0,.3])for(const z of [-.3,.1])assert.ok(Math.abs(first(built,x,z).point.y-first(donor,x,z).point.y)<.012)
  assert.ok(!built.root.getObjectByName('Restrained spare wheels'))
})

test('lamps, grille, doors and glass are those of the 1304',()=>{
  const seen=ext=>{
    const out={}
    flat(ext)
    corners(ext.root,(v,o)=>{const k=o.material.name;(out[k]??=[0,0,0]);out[k][0]++;out[k][1]+=v.y;out[k][2]+=v.z},
      o=>!shown(o)||!/^(Pressed headlamp|Tail lenses|Stop lenses|Rear indicator|Reversing lights|Smoked safety glass|Dacia shield)$/.test(o.material.name))
    return Object.fromEntries(Object.entries(out).map(([k,v])=>[k,v.map(n=>+n.toFixed(2))]))
  }
  const own=seen(built)
  assert.ok(Object.keys(own).length>=6,Object.keys(own).join())
  assert.deepEqual(own,seen(donor))
})

// Panels are drawn from both sides, so an inside-out one only shows in its shadow.
test('every added panel faces outwards',()=>{
  const {root}=flat(built),ray=new Raycaster()
  for(const s of [-1,1])for(const [part,from,dir] of [
    ['sill',[s*2,.27,-.2],[-s,0,0]],['front arch',[s*2,.8,-1.34],[-s,0,0]],['rear arch',[s*2,.8,1.34],[-s,0,0]],
    ['bumper',[s*.2,.61,-4],[0,0,1]],['chin',[s*.46,.24,-4],[0,0,1]],['bumper end',[s*2,.55,-1.8],[-s,0,0]],
    ['blade',[s*.3,3,-2.375],[0,-1,0]],['wing',[s*.3,3,1.98],[0,-1,0]],['underside of the wing',[s*.2,1.3,1.98],[0,1,0]],
    ['end plate',[s*3,1.62,2.1],[-s,0,0]],['wing post',[s*1.4,1.35,2.03],[-s,0,0]],['mudflap',[s*.78,.2,3],[0,0,-1]],
    ['rear skirt',[s*.4,.5,4],[0,0,-1]],['rear corner',[s*2,.5,2.1],[-s,0,0]]]){
    ray.set(new Vector3(...from),new Vector3(...dir))
    const hit=ray.intersectObject(root,true).find(h=>shown(h.object))
    assert.ok(hit,part)
    const normal=new Vector3().fromBufferAttribute(hit.object.geometry.attributes.normal,hit.face.a)
    assert.ok(hit.face.normal.dot(ray.ray.direction)<-.5,`${part} on side ${s} is inside out: ${hit.object.material.name}`)
    assert.ok(normal.dot(ray.ray.direction)<-.5,`${part} on side ${s} is lit from inside`)
  }
})

test('the livery is a map: closed contour lines around the peak each car is named after',()=>{
  assert.deepEqual(tyreWords(varf.livery).slice(0,3),['CARPAȚI','VÂRF','R 18'])
  for(const e of varf.liveries){
    const lines=contours(e,-2400,2400,0,1132)
    assert.ok(lines.length>8,`${lines.length} lines`)
    for(const {level,points} of lines)for(const [z,y] of points.filter((_,i)=>i%9===0)){
      assert.ok(Math.abs(relief(e,z,y)-level)<9,`${relief(e,z,y)} m on the ${level} m line`)
    }
    // Every fifth line is an index contour, as on a hiking map.
    assert.ok(lines.every(l=>l.index===(l.level%100===0)))
    assert.ok(Math.max(...lines.map(l=>l.level))<=e.peak)
  }
})
