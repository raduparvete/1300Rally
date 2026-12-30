import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {Course} from '../src/scenery.js'
import {crowdPlan} from '../src/spectators.js'
import {audience,personalSpace,scatter} from '../src/scatter.js'
import {animatePerson,jointPalette} from '../src/world/gestures.js'
import {outfit,tailoredMesh,joints} from '../src/world/tailoring.js'
import {crowdOutfit} from '../src/world/spectatorView.js'

const flat={id:'flat',width:6,length:500,sample:s=>({x:0,y:0,z:-s,slope:0,bank:0,heading:0,curvature:0})}
const course=new Course(()=>0)
const plan=course.crowd=crowdPlan(flat,course)
const dt=1/120
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)

test('shadows and reflections use the light crowd cut without lowering the individual camera poses',()=>{
  const data=readFileSync(new URL('../public/people/profiles.bin',import.meta.url))
  const eye=new T.PerspectiveCamera(),mirror=new T.PerspectiveCamera()
  for(const role of ['wave','watch','camera','start','finish']){
    const style=outfit(39081,role,true),kit=crowdOutfit(style,data)
    const g=kit.geometry,base=g.drawRange
    const [far,mid,close]=[0,1,2].map(n=>tailoredMesh(style,data,n).index.count)
    assert.equal(base.count,far)
    assert.ok(far<close*.44)
    const mesh=new T.SkinnedMesh(g),other=new T.SkinnedMesh(g)
    const near=kit.select(mesh),distant=kit.select(other)
    const span=(actor,camera,count)=>{
      actor.onBeforeRender(null,null,camera,g)
      const range=g.drawRange
      assert.equal(range.count,count)
      assert.ok(range.start+count<=g.index.count)
      actor.onAfterRender(null,null,camera,g)
      assert.equal(g.drawRange,base)
    }
    near(eye,8*8,'medium')
    distant(eye,92*92,'high')
    span(mesh,eye,close)
    span(mesh,mirror,far)
    span(other,eye,far)
    span(mesh,eye,close)
    near(eye,25*25,'high')
    span(mesh,eye,close)
    near(eye,28*28,'high')
    span(mesh,eye,mid)
    near(eye,25*25,'high')
    span(mesh,eye,mid)
    near(eye,8*8,'low')
    span(mesh,eye,mid)
    g.dispose()
  }
})

test('spectators watch a clean pass and never become collision objects',()=>{
  const v={s:-30,offset:0,u:33,v:0,rate:0,yaw:0,track:flat,course,audience:audience(plan)}
  assert.equal(course.objects.length,0)
  assert.ok(plan.groups.length===4&&plan.groups.every(g=>g.homes.length>=2&&g.homes.length<=5))
  let turn=0
  for(;v.s<80;v.s+=v.u*dt){
    scatter(v,dt)
    turn=Math.max(turn,Math.abs(v.audience[0].look))
  }
  assert.ok(turn>.8)
  for(const a of v.audience)assert.equal(a.walked,0)
})

test('running paths clear a fast approach from either direction or a broadside skid',()=>{
  for(const fan of plan.people)for(const theta of [-1.4,-.54,0,1.14,1.57,2.4,Math.PI])for(const speed of [7,49]){
    const p=plan.groups[fan.group].nodes[fan.home]
    const velocity={x:Math.cos(theta)*speed,z:Math.sin(theta)*speed}
    const location={x:0,y:0,z:0}
    const v={course,audience:audience(plan),excursion:{velocity,location}}
    for(let i=-194;i<=55;i++){
      location.x=p.x+velocity.x*i*dt
      location.z=p.z+velocity.z*i*dt
      scatter(v,dt)
      for(const a of v.audience){
        assert.ok(dist(location,a)>=personalSpace-1e-6)
        assert.ok(Number.isFinite(a.yaw))
      }
    }
    assert.ok(v.audience[fan.id].walked>2)
  }
})

test('a sudden change of direction or a car landing inside a group cannot catch anyone',()=>{
  const v={course,audience:audience(plan),excursion:{location:{},velocity:{x:0,z:0}}}
  for(const p of plan.people){
    const a=v.audience[p.id],q=v.excursion.location
    q.x=a.x;q.z=a.z;q.y=0
    scatter(v,dt)
    assert.ok(v.audience.every(b=>dist(q,b)>=personalSpace))
  }
})

test('the articulated spectators keep finite joint transforms and skin weights at every detail level',()=>{
  const data=readFileSync(new URL('../public/people/profiles.bin',import.meta.url))
  const people=audience(plan)
  const p={...plan.people[0]}
  const group=plan.groups[p.group],state=people[p.id]
  const car={x:0,y:-1,z:8}
  for(const role of ['wave','watch','camera','start','finish']){
    p.role=role
    const kit=outfit(39441+role.length*911,role,role==='start')
    for(let i=0;i<3;i++){
      const geometry=tailoredMesh(kit,data,i)
      const attr=geometry.attributes
      assert.ok(geometry.index.count<40000)
      for(const a of Object.values(attr))assert.ok(a.array.every(Number.isFinite))
      for(let j=0;j<attr.skinWeight.count;j++){
        assert.ok(Math.abs(attr.skinWeight.getX(j)+attr.skinWeight.getY(j)-1)<1e-5)
        assert.ok(attr.skinIndex.getX(j)<joints.length&&attr.skinIndex.getY(j)<joints.length)
      }
    }
    const rig=jointPalette()
    for(let tick=0;tick<48;tick++){
      state.walked=tick/8
      state.speed=tick<12?0:4.7
      state.look=Math.sin(.27*tick)*1.59
      animatePerson(rig,p,state,kit,group,car,.083*tick,(x,z)=>.24*(x-state.x)-.16*(z-state.z),true)
      rig.update()
      assert.ok(rig.boneMatrices.every(Number.isFinite))
      for(const j of [3,6,9,12]){
        const end=new T.Vector3().setFromMatrixPosition(rig.bones[j+2].matrixWorld)
        const start=new T.Vector3().setFromMatrixPosition(rig.bones[j].matrixWorld)
        assert.ok(start.distanceTo(end)<(j%6===0?1.18:.57)*kit.length)
      }
    }
    rig.dispose()
  }
})

test('nobody watches the winter stage without a hat, gloves and a padded jacket',()=>{
  const data=readFileSync(new URL('../public/people/profiles.bin',import.meta.url)),hats=new Set()
  for(const role of ['wave','watch','camera','start','finish'])for(let seed=0;seed<24;seed++){
    const kit=outfit(8011*seed+role.length,role,true,true)
    assert.ok(kit.winter&&!kit.knit&&!kit.glasses&&kit.gloves,role)
    assert.ok(['wool','fur','hood'].includes(kit.headgear),kit.headgear)
    hats.add(kit.headgear)
    if(seed>3)continue
    const cuts=[0,1,2].map(n=>tailoredMesh(kit,data,n))
    assert.ok(cuts[0].index.count<cuts[2].index.count*.44&&cuts[2].index.count<40000)
    for(const g of cuts){
      for(const a of Object.values(g.attributes))assert.ok(a.array.every(Number.isFinite))
      const {position,skinIndex,skinWeight}=g.attributes
      let hem=9
      for(let i=0;i<position.count;i++){
        assert.ok(Math.abs(skinWeight.getX(i)+skinWeight.getY(i)-1)<1e-5&&skinIndex.getY(i)<joints.length)
        if(skinIndex.getX(i)===0&&Math.abs(position.getX(i))>.17)hem=Math.min(hem,position.getY(i))
      }
      assert.ok(hem<-.1,`the jacket ends at ${hem.toFixed(3)} m`)
    }
  }
  assert.equal(hats.size,3)
})
