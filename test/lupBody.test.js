import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3,Matrix4,Vector3} from 'three'
import {cars} from '../src/cars/index.js'
import {stance} from '../src/cars/wild/stance.js'
import {exhaustLayout} from '../src/exhaustDamage.js'
import {tyreWords} from '../src/cars/dacia1300/extPaint.js'
import {coachwork,corners,under,shown} from './studio.js'

const lup=cars.find(c=>c.id==='1300-break-lup'),wagon=cars.find(c=>c.id==='1300-break'),spec=lup.dynamics
const road=wagon.liveries.find(e=>e.id==='mandarin')
const built=coachwork(lup.livery),stock=coachwork(road)
const box=o=>{o.updateWorldMatrix(true,true);return new Box3().setFromObject(o,true)}
const rubber=o=>/Tire compound|Tread edge/.test(o.material.name)
const paintwork=/livery|enamel|valances|arch lip|bonnet and roof/
const wheels=['Front left','Front right','Rear left','Rear right']
// How far a part of the wheel reaches from its own middle, outwards.
function reach(ext,name,want){
  const hub=ext.root.getObjectByName(name),inverse=new Matrix4(),p=new Vector3()
  hub.updateWorldMatrix(true,true);inverse.copy(hub.matrixWorld).invert()
  let out=-1,inner=1
  corners(hub,v=>{p.copy(v).applyMatrix4(inverse);out=Math.max(out,p.x);inner=Math.min(inner,p.x)},o=>!want(o))
  return {out,inner}
}

test('without a drive the Lup sits 30 mm lower over its wheels than the Break',()=>{
  built.update({});stock.update({})
  const low=built.root.getObjectByName('Sprung chassis').position.y,usual=stock.root.getObjectByName('Sprung chassis').position.y
  assert.ok(Math.abs(low-usual+.03)<1e-9,`${low} and ${usual}`)
  assert.ok(Math.abs(built.root.getObjectByName('Front left').position.y-.282)<1e-9)
})

test('its tyres are 40 mm wider and still stand inside the wings',()=>{
  built.update({});built.root.updateMatrixWorld(true)
  for(const name of wheels){
    const tyre=reach(built,name,rubber),old=reach(stock,name,rubber)
    const wider=tyre.out-tyre.inner-(old.out-old.inner)
    assert.ok(wider>.034&&wider<.048,`${name}: ${wider} m wider`)
    // The lip of the arch right above the wheel.
    const hub=built.root.getObjectByName(name).position,s=Math.sign(hub.x)
    let lip=0
    corners(built.root,v=>{if(Math.abs(v.z-hub.z)<.09&&v.y>hub.y+.26&&v.y<hub.y+.36)lip=Math.max(lip,v.x*s)},o=>!paintwork.test(o.material.name))
    assert.ok(hub.x*s+tyre.out<lip-.012,`${name}: tyre to ${hub.x*s+tyre.out}, wing to ${lip}`)
  }
})

// The dark tubs behind the wings of the Break touch its own tyres at full
// lock, unseen. What shows from outside may not.
test('no painted panel cuts into a tyre, whatever the springs and the steering do',()=>{
  const {jounce}=spec.suspension,chassis=built.root.getObjectByName('Sprung chassis'),local=new Matrix4(),p=new Vector3()
  for(const steer of [-spec.maxSteer,-.2,0,.2,spec.maxSteer])for(const travel of [0,jounce*.5,jounce]){
    built.update({steer,heave:spec.rideLift,wheelDrop:[travel,travel,travel,travel]})
    built.root.updateMatrixWorld(true)
    for(const name of wheels){
      const hub=built.root.getObjectByName(name),{out}=reach(built,name,rubber),hit=[]
      local.copy(hub.matrixWorld).invert()
      corners(chassis,(v,o)=>{
        p.copy(v).applyMatrix4(local)
        if(Math.hypot(p.y,p.z)<spec.wheelRadius-.008&&Math.hypot(p.y,p.z)>.2&&Math.abs(p.x)<out-.006)hit.push([o.material.name,...v.toArray().map(x=>x.toFixed(3))].join(' '))
      },o=>!paintwork.test(o.material.name))
      assert.deepEqual(hit.slice(0,3),[],`${name} at ${steer} rad, ${travel} m up`)
    }
  }
  built.update({})
})

test('steel wheels with chrome hubcaps, sunk deeper into the wider rims',()=>{
  for(const name of wheels){
    const tyre=reach(built,name,rubber),rim=reach(built,name,o=>o.material.name==='Silver steel wheel'),cap=reach(built,name,o=>o.material.name==='Domed hubcap')
    assert.ok(tyre.out-rim.out>.003&&tyre.out-rim.out<.02,`rim ${rim.out}, tyre ${tyre.out}`)
    assert.ok(cap.out>.09&&cap.out<tyre.out+.014,`hubcap ${cap.out}, tyre ${tyre.out}`)
    // The cap keeps the shape it has on the saloon.
    const old=reach(stock,name,o=>o.material.name==='Domed hubcap')
    assert.ok(Math.abs(cap.out-cap.inner-(old.out-old.inner))<.002)
  }
  assert.equal(tyreWords(lup.livery)[2],'195/60 R13')
})

test('above the wheels it is the Break, panel for panel',()=>{
  const shape=ext=>{
    const out={}
    ext.update({heave:0});ext.root.updateMatrixWorld(true)
    corners(ext.root,(v,o)=>{const k=o.material.name;(out[k]??=[0,0,0,0]);out[k][0]++;out[k][1]+=v.x;out[k][2]+=v.y;out[k][3]+=v.z},
      o=>!shown(o)||!/livery|enamel|valances|arch lip|bonnet and roof|Smoked safety glass|Chrome with road dust/.test(o.material.name)||under(o,/roof carrier|equipment/))
    return Object.fromEntries(Object.entries(out).map(([k,v])=>[k,v.map(n=>+n.toFixed(3))]))
  }
  assert.deepEqual(shape(built),shape(stock))
  built.update({});stock.update({})
})

test('the tailpipe is half as wide again as the one on the Break and ends in the same place',()=>{
  const a=exhaustLayout(spec),b=exhaustLayout(wagon.dynamics)
  assert.ok(a.radius>=b.radius*1.4&&a.radius<b.radius*1.7,`${a.radius} and ${b.radius}`)
  assert.deepEqual(exhaustLayout(lup.livery),a)
  assert.ok(Math.abs(a.tip[0]-b.tip[0])<.03&&Math.abs(a.tip[2]-b.tip[2])<.03)
  const pipe=box(built.root.getObjectByName('Trailing exhaust')),bumper=box(built.root.getObjectByName('Rear bumper assembly'))
  assert.ok(pipe.max.y<bumper.min.y+.12&&pipe.max.z<bumper.max.z+.09,`pipe to ${pipe.max.toArray()}, bumper from ${bumper.min.toArray()} to ${bumper.max.toArray()}`)
  assert.ok(pipe.min.y>.11,`${pipe.min.y} m above the road`)
})

test('each Lup carries a family’s things on the roof, strapped down inside the rails',()=>{
  const seen=[]
  for(const e of lup.liveries){
    const {root}=coachwork(e),gear=root.getObjectByName('Strapped equipment'),rails=box(root.getObjectByName('Gutter rack')),load=box(gear)
    seen.push(gear.children.map(o=>o.material.name).sort().join())
    assert.ok(load.min.x>rails.min.x+.05&&load.max.x<rails.max.x-.05,`x from ${load.min.x} to ${load.max.x}`)
    assert.ok(load.min.z>rails.min.z+.01&&load.max.z<rails.max.z-.01,`z from ${load.min.z} to ${load.max.z}`)
    // The slats end at 1.512 m and the whole car stands 30 mm lower.
    assert.ok(load.min.y>1.46&&load.min.y<1.49&&load.max.y<1.73,`y from ${load.min.y} to ${load.max.y}`)
  }
  assert.match(seen[0],/suitcase/)
  assert.match(seen[1],/[Cc]rate/)
  assert.ok(!seen.some(s=>/Waxed holdall/.test(s)))
})
