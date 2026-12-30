import test from 'node:test'
import assert from 'node:assert/strict'
import {stages} from '../src/stages.js'
import {surfaceKind,isGravel,gripSurface,streetAt,gravelShare,seams,surfaceName} from '../src/surfaces.js'

test('a uniform stage keeps one surface from liaison to liaison',()=>{
  for(const t of stages.slice(0,6))for(const s of [-150,0,t.length/2,t.length,t.length+150]){
    assert.equal(surfaceKind(t,s),t.surface)
    assert.equal(isGravel(t,s),t.surface==='gravel')
    assert.equal(gripSurface(t,s),t.surface)
    assert.equal(gravelShare(t,s),t.surface==='gravel'?1:0)
    assert.equal(streetAt(t,s),'')
  }
  assert.equal(surfaceName(stages[0]),'Asphalt')
  assert.equal(surfaceName(stages[1]),'Gravel')
})

test('a mixed stage changes surface at each listed boundary',()=>{
  const sections=[[0,100,'gravel','Track'],[100,180,'asphalt','Street'],[180,260,'setts','Square'],[260,300,'gravel','Yard']]
  const t={surface:'mixed',sections,seams:seams(sections)}
  assert.deepEqual(t.seams,[100,260])
  assert.equal(surfaceKind(t,-90),'gravel')
  assert.equal(surfaceKind(t,99.99),'gravel')
  assert.equal(surfaceKind(t,100),'asphalt')
  assert.equal(surfaceKind(t,180),'setts')
  assert.equal(gripSurface(t,200),'asphalt')
  assert.equal(surfaceKind(t,480),'gravel')
  assert.equal(streetAt(t,250),'Square')
  // The two beds meet without a step.
  assert.equal(gravelShare(t,95),1)
  assert.equal(gravelShare(t,105),0)
  assert.ok(Math.abs(gravelShare(t,100)-.5)<1e-9)
  for(const edge of t.seams)for(let s=edge-3;s<edge+3;s+=.05)
    assert.ok(Math.abs(gravelShare(t,s+.05)-gravelShare(t,s))<.06)
})
