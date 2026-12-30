import {test} from 'node:test'
import assert from 'node:assert/strict'
import {stages,stagePoint} from '../src/stages.js'
import {build} from './stageWorld.js'
import * as sites from '../src/world/bucegi/sites.js'

const track=stages.find(t=>t.id==='costila')
const w=build(track),{course}=w
const at=p=>w.nearest(p.x,p.z)

test('the ground never comes up through the road and never leaves it in the air',()=>{
  for(let s=-200;s<track.length+200;s+=1)for(const d of [-2.4,-1.2,0,1.2,2.4]){
    const p=stagePoint(track,s,d),h=w.ground(p.x,p.z)
    assert.ok(h<p.y-.02,`${(h-p.y).toFixed(3)} at ${s} ${d}`)
    assert.ok(h>p.y-.6,`${(p.y-h).toFixed(2)} m of air under the road at ${s} ${d}`)
  }
})

test('the land keeps the shape of the survey',()=>{
  let worst=0
  for(let s=0;s<track.length;s+=11)for(const d of [-160,-90,-55,55,90,160]){
    const p=stagePoint(track,s,d)
    if(w.nearest(p.x,p.z).d<48||sites.pads.some(q=>Math.hypot(p.x-(q.x??q.ring[0][0]),p.z-(q.z??q.ring[0][1]))<60))continue
    worst=Math.max(worst,Math.abs(w.ground(p.x,p.z)-w.survey(p.x,p.z)))
  }
  assert.ok(worst<16,`${worst.toFixed(1)} m from the survey`)
})

test('no tree grows on the plateau',()=>{
  assert.equal(w.firs.length,0)
})

// Where OpenStreetMap has them, measured from the mast and the start. The
// survey's own frame puts them here; see sites.js.
test('every landmark stands on the ground and leaves the road free',()=>{
  const {babele,sphinx,relay,chalet,cableStation,rescue}=sites
  for(const [name,x,z,least,most] of [['Babele',babele.x,babele.z,12,17],['the Sphinx',sphinx.x,sphinx.z,13,19],['the relay',relay.x,relay.z,24,29],
    ['the hut',rescue.hut.x,rescue.hut.z,13,18]]){
    const d=w.nearest(x,z).d
    assert.ok(d>least&&d<most,`${name} is ${d.toFixed(1)} m from the road`)
  }
  for(const [name,ring] of Object.entries({chalet:chalet.stone,shed:chalet.shed,annex:chalet.annex,station:cableStation.ring,hall:relay.hall,works:relay.works}))
    for(const [x,z] of ring)assert.ok(w.nearest(x,z).d>track.width/2+2,`${name} ${x} ${z}`)
})

test('nothing solid stands on the road',()=>{
  const found=[]
  for(let s=-175;s<track.length+178;s+=.5)for(const d of [-2.2,-1.1,0,1.1,2.2]){
    const p=stagePoint(track,s,d)
    for(const o of course.near(p.x,p.z)||[]){
      if(o.y+o.h<p.y+.12||o.y>p.y+1.9)continue
      const dx=p.x-o.x,dz=p.z-o.z
      if(o.radius?Math.hypot(dx,dz)<o.radius+.15:Math.abs(dx*o.co+dz*o.si)<o.a+.15&&Math.abs(dz*o.co-dx*o.si)<o.b+.15)found.push([s,d,o.material])
    }
  }
  assert.deepEqual(found.slice(0,5),[])
})

test('the mast shows on the skyline where the road looks towards it',()=>{
  const {relay}=sites,top=relay.top+relay.height,seen=s=>{
    const p=track.sample(s),y=p.y+1.3
    for(let k=.01;k<1;k+=.004){
      const x=p.x+(relay.x-p.x)*k,z=p.z+(relay.z-p.z)*k
      if(Math.hypot(x-relay.x,z-relay.z)<20)break
      if(w.ground(x,z)>y+(top-y)*k)return false
    }
    return true
  }
  let n=0,all=0
  for(let s=0;s<track.length;s+=40){all++;if(seen(s))n++}
  assert.ok(n/all>.6,`${n} of ${all}`)
  assert.ok(seen(660)&&seen(1380)&&seen(3700)&&seen(4600))
})

test('the cabins pass well above the ground, the road and each other',async()=>{
  const {ropeways,gauge}=await import('../src/world/bucegi/cableway.js')
  for(const [name,line] of Object.entries(ropeways(w.ground))){
    for(let t=0;t<760;t+=2)for(const side of [-1,1]){
      const q=line.car(side,t),p=line.at(q,line.height(q),side*gauge),under=p.y-5.7-w.ground(p.x,p.z)
      assert.ok(under>2.5,`${name} ${q.toFixed(0)}: ${under.toFixed(1)} m`)
      assert.ok(w.nearest(p.x,p.z).d>25)
    }
    for(let q=0;q<line.nodes.at(-2)[0];q+=3){
      const p=line.at(q,line.height(q)),near=w.nearest(p.x,p.z)
      if(near.d<9)assert.ok(p.y-near.y>7,`${name} rope over the road: ${(p.y-near.y).toFixed(1)} m`)
    }
  }
})
