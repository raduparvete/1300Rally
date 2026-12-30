import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3,Group,Quaternion,Vector3} from 'three'
import {cars} from '../src/cars/index.js'
import {stance} from '../src/cars/wild/stance.js'
import {panelY} from '../src/cars/dacia1300/extBody.js'
import {freshCondition} from '../src/damage.js'
import {parts} from '../src/battle/breakage.js'
import {exhaustLayout} from '../src/exhaustDamage.js'
import {makeInstruments} from '../src/cars/dacia1300/cabDials.js'
import {cabinMaterials} from '../src/cars/dacia1300/cabParts.js'
import {coachwork,corners,shown,under,withoutCanvas} from './studio.js'

const lup=cars.find(c=>c.id==='1300-break-lup'),wagon=cars.find(c=>c.id==='1300-break'),spec=lup.dynamics
const built=coachwork(lup.livery,{underside:true})
const get=name=>built.root.getObjectByName(name)
const box=o=>{built.root.updateMatrixWorld(true);return new Box3().setFromObject(o,true)}
const floorName='Lup floor, tank, exhaust and transaxle',shaftNames=['Forward propeller shaft','Rear propeller shaft']
const {jounce,droop}=spec.suspension,rest=stance.lup.drop
// In the frame of the body. The springs let the wheels come up by the drop.
const pose=(left,right=left)=>{
  built.update({underside:true,heave:0,wheelDrop:[rest,rest+left,rest,rest+right]})
  built.root.updateMatrixWorld(true)
}

test('a 16-valve two-litre stands where the old engine was, under the same bonnet',()=>{
  assert.ok(get('2.0 16V • 1,998 cc'));assert.ok(!get('810-99 • 1,289 cc'))
  pose(0)
  const {min,max}=box(get('Engine mounts'))
  assert.ok(min.z>-1.95&&max.z<-.95&&min.y>.3,`${min.toArray()} to ${max.toArray()}`)
  let room=1,where
  corners(get('Engine mounts'),v=>{
    const gap=panelY(v.x,v.z)-v.y
    if(gap<room){room=gap;where=v.toArray().map(x=>x.toFixed(2)).join()}
  },o=>o.material.transparent)
  // The stiffening ribs of the bonnet hang 27 mm below its skin.
  assert.ok(room>.03,`${room} m below the bonnet at ${where}`)
  assert.ok(max.y>.78,'the intake fills the bay')
})

test('the engine shows with the bonnet open, lost or seen from below, never through it',()=>{
  const seen=view=>{built.update(view);return shown(get('Engine mounts'))}
  assert.ok(!seen({}));assert.ok(seen({open:1}));assert.ok(seen({underside:true}))
  assert.ok(seen({condition:{...freshCondition(),missing:parts.bonnet}}));assert.ok(!seen({condition:freshCondition()}))
})

// The nearest surface around a shaft, looking outwards from its middle.
function surroundings(parts,region){
  const list=[],v=[new Vector3(),new Vector3(),new Vector3()],bounds=new Box3()
  for(const o of parts){
    const p=o.geometry.attributes.position,index=o.geometry.index,n=index?index.count:p.count
    for(let k=0;k<n;k+=3){
      v.forEach((q,i)=>q.fromBufferAttribute(p,index?index.getX(k+i):k+i).applyMatrix4(o.matrixWorld))
      if(bounds.setFromPoints(v).intersectsBox(region))list.push([v[0].clone(),v[1].clone().sub(v[0]),v[2].clone().sub(v[0]),o])
    }
  }
  const h=new Vector3(),s=new Vector3(),q=new Vector3()
  return (from,way)=>{
    let near=Infinity,name=''
    for(const [a,e,f,o] of list){
      h.crossVectors(way,f);const det=e.dot(h)
      if(Math.abs(det)<1e-12)continue
      s.subVectors(from,a);const u=s.dot(h)/det
      if(u<0||u>1)continue
      q.crossVectors(s,e);const w=way.dot(q)/det
      if(w<0||u+w>1)continue
      const t=f.dot(q)/det
      if(t>0&&t<near){near=t;name=o.name||o.material.name}
    }
    return [near,name]
  }
}
const poses=[[0,0],[jounce,jounce],[-droop,-droop],[jounce,-droop],[-droop,jounce]]

test('two propeller shafts run from the gearbox to the rear differential, however the axle moves',()=>{
  for(const travel of poses){
    pose(...travel)
    const [front,rear]=shaftNames.map(get)
    assert.ok(front&&rear)
    const end=(o,t)=>new Vector3(0,t,0).applyMatrix4(o.matrixWorld),axle=get('Lup rear axle and final drive')
    assert.ok(end(front,1).distanceTo(end(rear,0))<1e-6)
    const nose=end(front,0)
    assert.ok(Math.abs(nose.x)<.001&&Math.abs(nose.y-.32)<.005&&nose.z<-.6&&nose.z>-.64,`gearbox end at ${nose.toArray()}`)
    const pinion=new Vector3(0,0,-.19).applyMatrix4(axle.matrixWorld)
    assert.ok(end(rear,1).distanceTo(pinion)<.012,`${end(rear,1).distanceTo(pinion)} m from the pinion`)
    for(const s of [-1,1]){
      const hub=get(s<0?'Rear left':'Rear right').getWorldPosition(new Vector3())
      const tip=new Vector3(s*(stance.lup.track/2),0,0).applyMatrix4(axle.matrixWorld)
      assert.ok(tip.distanceTo(hub)<.004,`${tip.distanceTo(hub)} m from the hub`)
    }
  }
})

test('the propeller shafts turn with the rear wheels',()=>{
  const turn=spin=>{built.update({underside:true,wheelSpin:[spin,spin,spin,spin]});return get(shaftNames[0]).getWorldQuaternion(new Quaternion())}
  assert.ok(turn(0).angleTo(turn(.2))>.3)
})

test('nothing touches the propeller shafts or the rear axle, whatever the springs do',()=>{
  const moving=/propeller shaft|rear axle and final drive|Half shaft|coil spring|Links, wishbones|upright|backplate|Exposed/
  const region=new Box3(new Vector3(-.42,.02,-.72),new Vector3(.42,.6,1.42)),tight=[]
  for(const travel of poses){
    pose(...travel)
    const others=[]
    built.root.traverse(o=>{if(o.isMesh&&!o.isInstancedMesh&&shown(o)&&!under(o,moving)&&!under(o,/^(Front|Rear) (left|right)$/))others.push(o)})
    const near=surroundings(others,region)
    const runs=[...shaftNames.map(n=>[get(n),[0,1,0],[1,0,0],[0,0,1],[.05,.95]]),
      [get('Lup rear axle and final drive'),[1,0,0],[0,1,0],[0,0,1],[-.4,.4]]]
    for(const [o,along,a,b,[from,to]] of runs){
      const own=surroundings([o],region),steps=24
      for(let i=0;i<=steps;i++){
        const at=new Vector3(...along).multiplyScalar(from+(to-from)*i/steps).applyMatrix4(o.matrixWorld)
        for(let j=0;j<12;j++){
          const t=j*Math.PI/6,way=new Vector3(...a).multiplyScalar(Math.cos(t)).addScaledVector(new Vector3(...b),Math.sin(t)).transformDirection(o.matrixWorld)
          // The furthest skin of the part itself, then whatever comes next.
          let edge=0
          for(let k=0;k<8;k++){const [d]=own(at.clone().addScaledVector(way,edge+1e-5),way);if(d===Infinity)break;edge+=d+1e-5}
          const [gap,name]=near(at,way)
          if(gap<edge+.005)tight.push(`${o.name} ${travel.map(x=>(x*1000).toFixed(0))} at ${at.toArray().map(x=>x.toFixed(2))}: ${((gap-edge)*1000).toFixed(0)} mm to ${name}`)
        }
      }
    }
  }
  assert.deepEqual(tight.slice(0,14),[],`${tight.length} places`)
})

test('the exhaust stays clear of the road and hands over to the swinging tailpipe',()=>{
  built.update({underside:true})
  const floor=get(floorName)
  assert.ok(floor)
  assert.ok(box(floor).min.y>.115,`${box(floor).min.y} m above the road`)
  pose(0)
  const hinge=new Vector3(...exhaustLayout(lup.livery).hinge)
  let near=1
  corners(floor,v=>{near=Math.min(near,v.distanceTo(hinge))})
  assert.ok(near<.05,`${near} m from the joint`)
})

// Every word printed on the dials, and where the needles point.
function dials(works,gordini,wild){
  const words=[]
  const cluster=withoutCanvas(()=>{
    const canvas=globalThis.document.createElement
    globalThis.document.createElement=(...a)=>{
      const c=canvas(...a)
      return {...c,getContext:()=>new Proxy(c.getContext('2d'),{get:(o,k)=>k==='fillText'?t=>words.push(String(t)):o[k]})}
    }
    const fixed=new Group(),live=new Group(),update=makeInstruments(fixed,live,cabinMaterials(),0,0,0,0,works,gordini,wild)
    return {live,update}
  })
  const needles=cluster.live.children[0].children.filter(o=>o.isGroup).sort((a,b)=>a.position.x-b.position.x)
  return {words,read(speed,rpm){withoutCanvas(()=>cluster.update(0,speed,rpm,.4,0,0,false,false,30,{}));return needles.map(n=>-n.rotation.z)}}
}

test('behind the wheel a rev counter and a 240 km/h speedometer replace the old dials',()=>{
  const set=dials(false,false,true),old=dials(false,false,false)
  assert.ok(set.words.includes('240')&&set.words.includes('× 1000'))
  assert.ok(!set.words.some(w=>/R 1 0 0|G O R D I N I/.test(w)))
  assert.ok(old.words.includes('160')&&!old.words.includes('× 1000'))
  // Half way round the scale the needle points straight up.
  const [,speed,revs]=set.read(120,4000)
  assert.ok(Math.abs(speed)<1e-6&&Math.abs(revs)<1e-6,`${speed} and ${revs}`)
  const [,fast,high]=set.read(208,7500)
  assert.ok(fast>1.6&&fast<2.33&&high>2&&high<2.45,`${fast} and ${high}`)
  assert.ok(old.read(208,7500)[1]<=2.33)
})
