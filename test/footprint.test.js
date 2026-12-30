import {test} from 'node:test'
import assert from 'node:assert/strict'
import {tidy,ranges,straighten,mainAxis,trim,widen,outward} from '../src/world/sighisoara/footprint.js'
import {signedArea} from '../src/world/sighisoara/town.js'

const el=[[0,0],[12,0],[12,6],[6,6],[6,14],[0,14]]
test('an L-shaped house becomes two straight ranges with the same floor area',()=>{
  const parts=ranges(el)
  assert.equal(parts.length,2)
  const total=parts.reduce((s,p)=>s+signedArea(p.ring),0)
  assert.ok(Math.abs(total-signedArea(el))<1e-9)
  for(const {ring,tags} of parts){
    assert.equal(ring.length,tags.length)
    assert.ok(signedArea(ring)>0)
    assert.equal(tags.filter(t=>t<0).length,1)
  }
})
test('every wall of a bent outline survives the cuts exactly once in length',()=>{
  const u=[[0,0],[20,0],[20,12],[14,12],[14,5],[6,5],[6,11],[0,11]]
  const length=new Array(u.length).fill(0)
  for(const {ring,tags} of ranges(u))ring.forEach((a,i)=>{
    const b=ring[(i+1)%ring.length]
    if(tags[i]>=0)length[tags[i]]+=Math.hypot(b[0]-a[0],b[1]-a[1])
  })
  u.forEach((a,i)=>{
    const b=u[(i+1)%u.length]
    assert.ok(Math.abs(length[i]-Math.hypot(b[0]-a[0],b[1]-a[1]))<1e-6,'wall '+i+' '+length[i])
  })
})
test('straight points go and the outside stays outside',()=>{
  assert.equal(tidy([[0,0],[5,.05],[10,0],[10,8],[0,8]]).length,4)
  assert.deepEqual(outward([0,0],[4,0]).map(v=>v+0),[0,-1])
  const axis=mainAxis([[0,0],[4,0],[4,9],[0,9]])
  assert.ok(Math.abs(axis.long-9)<1e-9&&Math.abs(axis.wide-4)<1e-9&&Math.abs(axis.s)>.999)
})
test('trimming keeps the side labels and eaves widen a plan evenly',()=>{
  const square=[[0,0],[4,0],[4,4],[0,4]]
  const lines=square.map((a,i)=>{const b=square[(i+1)%4],[nx,nz]=outward(a,b);return {nx,nz,px:a[0],pz:a[1],over:.5}})
  const wide=widen(lines)
  assert.deepEqual(wide.map(p=>[p.x,p.z]),[[-.5,-.5],[4.5,-.5],[4.5,4.5],[-.5,4.5]])
  const half=trim(wide,(x)=>x-2,'ridge')
  assert.equal(half.length,4)
  assert.equal(half.filter(p=>p.side==='ridge').length,1)
  assert.ok(half.every(p=>p.x<=2+1e-9))
})
test('a roof runs straight on over a small step in the wall and keeps the wall below each edge',()=>{
  // The front steps back by 60 cm half way along.
  const ring=[[0,0],[20,0],[20,10],[9,10],[9,9.4],[0,9.4]],{ring:plain,tags}=straighten(ring)
  assert.equal(plain.length,4)
  assert.equal(tags.length,4)
  assert.ok(signedArea(plain)>.98*signedArea(ring)&&signedArea(plain)<1.02*signedArea(ring))
  assert.deepEqual(new Set(tags),new Set([0,1,2,5]))
  // A real wing stays.
  assert.equal(straighten([[0,0],[20,0],[20,10],[9,10],[9,5],[0,5]]).ring.length,6)
})
