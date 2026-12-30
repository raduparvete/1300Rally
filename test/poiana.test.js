import {test} from 'node:test'
import assert from 'node:assert/strict'
import {stages,stagePoint} from '../src/stages.js'
import {build} from './stageWorld.js'
import {crowdPlan} from '../src/spectators.js'
import * as sites from '../src/world/poiana/sites.js'

const track=stages.find(t=>t.id==='poiana')
const w=build(track),{course}=w
const inside=(x,z,ring)=>{
  let odd=false
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [ax,az]=ring[i],[bx,bz]=ring[j]
    if(az>z!==bz>z&&x<(bx-ax)*(z-az)/(bz-az)+ax)odd=!odd
  }
  return odd
}
// Whether the ground hides a point from the driver's eye at station s.
const seen=(s,x,y,z,skip=25)=>{
  const p=track.sample(s),eye=p.y+1.3,far=Math.hypot(x-p.x,z-p.z)
  for(let d=9;d<far-skip;d+=6){
    const k=d/far
    if(w.ground(p.x+(x-p.x)*k,p.z+(z-p.z)*k)>eye+(y-eye)*k)return false
  }
  return true
}

test('the road climbs from the edge of the city as the DN1E does',()=>{
  assert.ok(track.length>4900&&track.length<5100)
  const climb=track.sample(track.length).y-track.sample(0).y
  assert.ok(climb>232&&climb<252,`${climb.toFixed(0)} m`)
  // The hairpin above the Black Tower turns the road back on itself.
  const turn=Math.abs(track.sample(1090).heading-track.sample(1000).heading)
  assert.ok(turn>2.6,`${turn.toFixed(2)} rad`)
})

test('the ground never comes up through the road and never leaves it in the air',()=>{
  for(let s=-200;s<track.length+200;s+=1)for(const d of [-3.3,-1.7,0,1.7,3.3]){
    const p=stagePoint(track,s,d),h=w.ground(p.x,p.z)
    assert.ok(h<p.y-.02,`${(h-p.y).toFixed(3)} at ${s} ${d}`)
    assert.ok(h>p.y-.6,`${(p.y-h).toFixed(2)} m of air under the road at ${s} ${d}`)
  }
})

test('nothing solid stands on the road',()=>{
  const found=[]
  for(let s=-175;s<track.length+178;s+=.5)for(const d of [-3.2,-1.6,0,1.6,3.2]){
    const p=stagePoint(track,s,d)
    for(const o of course.near(p.x,p.z)||[]){
      if(o.y+o.h<p.y+.12||o.y>p.y+1.9)continue
      const dx=p.x-o.x,dz=p.z-o.z
      if(o.radius?Math.hypot(dx,dz)<o.radius+.15:Math.abs(dx*o.co+dz*o.si)<o.a+.15&&Math.abs(dz*o.co-dx*o.si)<o.b+.15)found.push([s,d,o.material])
    }
  }
  assert.deepEqual(found.slice(0,5),[])
})

test('the towers and the church stand where the map has them, on the ground and off the road',()=>{
  const {blackTower,whiteTower,blackChurch}=sites
  for(const [x,z] of blackTower.ring)assert.ok(w.nearest(x,z).d>track.width/2+3)
  for(const [name,{x,z},least,most] of [['the Black Tower',{x:blackTower.middle[0],z:blackTower.middle[1]},100,135],
    ['the White Tower',{x:whiteTower.middle[0],z:whiteTower.middle[1]},20,140],['the Black Church',blackChurch,150,420]]){
    const d=w.nearest(x,z).d
    assert.ok(d>least&&d<most,`${name} is ${d.toFixed(0)} m from the road`)
  }
})

test('the driver sees the towers, and the city and Tâmpa from the lay-bys',()=>{
  const {blackTower,whiteTower,blackChurch,belvederes,tampa}=sites
  const top=(p,h)=>w.ground(p.x,p.z)+h
  const white={x:whiteTower.middle[0],z:whiteTower.middle[1]},black={x:blackTower.middle[0],z:blackTower.middle[1]}
  assert.ok([700,740,770].some(s=>seen(s,white.x,whiteTower.top-3,white.z)),'the White Tower')
  assert.ok([1000,1030,1046,1060].some(s=>seen(s,black.x,blackTower.floor+9,black.z)),'the Black Tower')
  const [ax,az]=tampa.sign.from,[bx,bz]=tampa.sign.to,x=(ax+bx)/2,z=(az+bz)/2
  for(const {s} of belvederes){
    assert.ok(seen(s,blackChurch.x,top(blackChurch,40),blackChurch.z),`the Black Church from ${s}`)
    assert.ok(seen(s,x,w.ground(x,z)+tampa.sign.high,z,80),`the letters from ${s}`)
  }
})

test('no tree stands on the road, a lay-by, a wall or in the towers',()=>{
  const paved=sites.pavings(track)
  const wrong=[]
  for(const t of w.firs){
    const x=t.x??t[0],z=t.z??t[1]
    if(w.nearest(x,z).d<track.width/2+.6)wrong.push(['road',x,z])
    if(paved.some(ring=>inside(x,z,ring)))wrong.push(['paving',x,z])
    if(inside(x,z,sites.blackTower.ring))wrong.push(['tower',x,z])
  }
  assert.deepEqual(wrong.slice(0,5),[])
  assert.ok(w.firs.length>20000)
})

test('people gather along the climb and nobody stands in a wall or on the road',()=>{
  const {groups,people}=crowdPlan(track,course)
  assert.ok(groups.length>=28,`${groups.length} groups`)
  assert.ok(people.length>=95,`${people.length} people`)
  for(const g of groups)for(const h of g.homes)assert.ok(w.nearest(h.x,h.z).d>track.width/2+.8)
})
