import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3,Quaternion,Raycaster,Vector3} from 'three'
import {cars} from '../src/cars/index.js'
import {stages} from '../src/stages.js'
import {Vehicle,neutralInput} from '../src/physics.js'
import {strike,service,freshCondition} from '../src/damage.js'
import {parts} from '../src/parts.js'
import {samples} from '../src/panelSamples.js'
import {panelShape} from '../src/panelShape.js'
import {assemblyMass} from '../src/mass.js'
import {silhouetteGeometry} from '../src/ghost.js'
import {stance} from '../src/cars/wild/stance.js'
import {RallyTape,TapeReader} from '../src/replay.js'
import {coachwork,shown} from './studio.js'

const find=id=>cars.find(c=>c.id===id),coasta=find('1100-s-coasta'),spec=coasta.dynamics
const fresh=()=>{const v=new Vehicle(stages[0],spec,undefined,null,coasta.livery);v.elapsed=3;return v}
const blow=(v,hit={})=>{v.elapsed+=1;return strike(v,{x:.1,y:.5,z:1.94,nx:0,nz:-1,closing:15,delta:12,material:'rock',...hit})}
const nose={z:-1.9,nz:1}
const lost=v=>Object.entries(parts).filter(([k,b])=>k!=='wheels'&&v.condition.missing&b).map(([k])=>k)
const names=['Front bumper assembly','Rear bumper assembly','Bonnet skin','Engine cover']
const bits=[parts.front,parts.back,parts.bonnet,parts.boot],keys=['front','back','bonnet','boot']

test('spoiler, rear bar, both lids, doors and wheels all break and a repair brings them back',()=>{
  const ext=coachwork(coasta.livery,o=>o.prepareStage?.()),v=fresh(),by=n=>ext.root.getObjectByName(n)
  const wheels=()=>ext.root.children.filter(o=>/^(Front|Rear) (left|right)$/.test(o.name)).map(o=>o.children[0])
  const stays=()=>ext.root.getObjectsByProperty('name','Cover stay').filter(shown).length
  ext.update(v.view)
  assert.ok(names.every(n=>shown(by(n))),names.filter(n=>!shown(by(n))).join())
  assert.ok(wheels().length===4&&wheels().every(shown)&&stays()===2)
  for(let i=0;i<4;i++){blow(v,{closing:21,delta:17});blow(v,{...nose,closing:21,delta:17})}
  for(let i=0;i<4;i++)blow(v,{y:.98,z:1.75,closing:14,delta:12})
  for(const s of [-1,1]){
    blow(v,{x:.75*s,y:.6,z:-.1,nx:-s,nz:0,closing:12,delta:9})
    for(const z of [-1.135,1.135])for(let i=0;i<3;i++)blow(v,{x:.83*s,y:.3,z,nx:-s,nz:0,closing:24,delta:20})
  }
  const c=v.condition
  assert.equal(lost(v).join(),'front,back,bonnet,boot')
  assert.ok(parts.wheels.every(b=>c.missing&b)&&c.doors.some(d=>d.loose))
  ext.update(v.view);ext.loose.update(v)
  for(const n of names)assert.ok(!shown(by(n)),n)
  assert.ok(!wheels().some(shown));assert.equal(stays(),0,'stays hold up a cover that is gone')
  assert.ok(shown(by('Intake trumpets')))
  assert.equal(ext.loose.children.length,8)
  for(const o of ext.loose.children){
    const size=new Box3().setFromObject(o).getSize(new Vector3()).toArray()
    assert.ok(o.children.length&&Math.max(...size)>.4&&Math.max(...size)<1.8,o.name+' '+size)
  }
  v.condition=freshCondition()
  ext.update(v.view);ext.loose.update(v)
  assert.ok(names.every(n=>shown(by(n)))&&wheels().every(shown)&&stays()===2&&!ext.loose.children.length)
})

test('what comes off takes its own weight along and a repair refits it',()=>{
  const kg=Object.fromEntries(keys.map(k=>[k,assemblyMass(spec,parts[k])]))
  assert.deepEqual(kg,{front:6,back:4,bonnet:7,boot:6})
  const v=fresh(),whole=v.spec.mass,share=v.spec.frontShare
  for(let i=0;i<6&&!(v.condition.missing&parts.boot);i++)blow(v,{closing:12,delta:9.5,y:.95})
  assert.ok(v.condition.missing&parts.boot)
  assert.ok(!v.condition.failure&&v.spec.mass<=whole-6&&v.spec.frontShare>share)
  assert.ok(service(v)>0)
  assert.equal(v.condition.missing,0)
  assert.ok(Math.abs(v.spec.mass-whole)<1e-6&&Math.abs(v.spec.frontShare-share)<1e-9)
})

test('every loose panel falls with the outline of the part it was, the cover tilted as it stood',()=>{
  assert.deepEqual(Object.keys(samples.coasta).sort(),['back','bonnet','boot','front'])
  const ext=coachwork(coasta.livery,o=>o.prepareStage?.())
  ext.update({heave:0});ext.root.updateMatrixWorld(true)
  const pose={roll:0,pitch:0,heave:0,condition:freshCondition()}
  names.forEach((name,i)=>{
    const node=ext.root.getObjectByName(name),box=new Box3()
    node.traverse(o=>{if(o.isMesh)box.expandByObject(o,true)})
    const {centre,attitude}=panelShape(spec,{pose},bits[i]),at=box.getCenter(new Vector3())
    assert.ok(centre.distanceTo(at)<.08,`${name}: ${centre.toArray()} for ${at.toArray()}`)
    const tilt=attitude.angleTo(new Quaternion())
    assert.ok(Math.abs(tilt-(bits[i]===parts.boot?stance.coasta.lidProp:0))<1e-6,`${name} leaves at ${tilt}`)
  })
})

test('the ghost has wide arches, a propped cover and few enough triangles',()=>{
  const {panels}=coachwork(coasta.livery).silhouette(),shape=silhouetteGeometry(panels,spec)
  const p=shape.attributes.position;let top=0,wide=0
  for(let i=0;i<p.count;i++){
    if(p.getZ(i)>1.85)top=Math.max(top,p.getY(i))
    wide=Math.max(wide,Math.abs(p.getX(i)))
  }
  assert.ok(top>1&&top<1.13,`cover at ${top}`);assert.ok(Math.abs(wide-spec.halfWidth)<.04,`${wide}`)
  assert.ok(shape.index.count<120000,`${shape.index.count}`)
  // The panels of the car itself stay where they were.
  const stock=find('1100-s'),flat=silhouetteGeometry(coachwork(stock.liveries[0]).silhouette().panels,stock.dynamics).attributes.position
  let edge=0;for(let i=0;i<flat.count;i++)if(flat.getZ(i)>1.85)edge=Math.max(edge,flat.getY(i))
  assert.ok(edge<.95,`${edge}`)
})

test('discs show through the open wheels',()=>{
  const {root}=coachwork(coasta.livery,{heave:0})
  root.updateMatrixWorld(true)
  const ray=new Raycaster()
  for(const z of [-1.135,1.135]){
    let seen=0;const what=new Set()
    for(let i=0;i<48;i++){
      const a=Math.PI*2*i/48
      ray.set(new Vector3(1.4,.285+.105*Math.cos(a),z+.105*Math.sin(a)),new Vector3(-1,0,0))
      const hit=ray.intersectObject(root,true).find(h=>shown(h.object));let o=hit?.object
      while(o&&!/disc|brake|caliper/i.test(o.name))o=o.parent
      if(o){seen++;what.add(o.name)}
    }
    assert.ok(seen>12,`${z}: ${seen} of 48 ${[...what]}`)
  }
})

test('rewinding a crash gives back the same car, part for part',()=>{
  const v=new Vehicle(stages.find(t=>t.id==='bicaz'),spec,undefined,null,coasta.livery),tape=new RallyTape(),kept=new Map()
  const state=v=>structuredClone({condition:v.condition,u:v.u,offset:v.offset,yaw:v.yaw,mass:v.spec.mass,share:v.spec.frontShare})
  v.recover(1900)
  v.u=36;v.yaw=.9;v.gear=4
  for(const t of v.tyres)t.speed=v.u
  for(let i=0;i<900;i++){
    if(i%37===0||i<120)kept.set(tape.tick,state(v))
    tape.advance(v,{...neutralInput(),analog:true,gas:1})
  }
  assert.ok(v.condition.missing,'nothing came off')
  kept.set(tape.tick,state(v))
  const reader=new TapeReader(tape)
  for(const [tick,was] of [...kept].reverse())assert.deepEqual(state(reader.atTick(tick)),was,'at '+tick)
})
