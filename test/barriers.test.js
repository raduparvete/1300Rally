import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Texture,Vector3} from 'three'
import {stages} from '../src/stages.js'
import {Details,point} from '../src/world/core.js'
import {makeBarriers} from '../src/world/barriers.js'
import {railSections} from '../src/edges.js'

test('reflectors stay separate from the pressed barrier, including every chunk join',()=>{
  for(const track of stages){
    const meshes=[]
    const w={track,texture:()=>new Texture(),put:m=>meshes.push(m),ground:()=>0,range:265}
    w.details=new Details(w)
    makeBarriers(w)
    const rails=meshes.filter(m=>m.name==='Zinc barrier')
    const slots=railSections(track)
    // Walls and snow banks line the winter stage, and nothing at all the road
    // over the plateau. They have no crash barriers.
    if(track.winter||track.id==='costila'){assert.equal(rails.length,0);assert.equal(slots.length,0);continue}
    assert.ok(rails.length>=slots.length)
    let lenses=0
    const a=new Vector3(),b=new Vector3()
    const vertices=[]
    for(const rail of rails){
      const g=rail.geometry,pos=g.attributes.position,color=g.attributes.color
      assert.ok(g.attributes.normal.array.every(Number.isFinite))
      for(let i=0;i<pos.count;i++)vertices.push(new Vector3().fromBufferAttribute(pos,i))
      const idx=g.index.array
      for(let i=0;i<idx.length;i+=3){
        const id=color.getZ(idx[i])
        if(id>.24)lenses++
        for(let j=0;j<3;j++){
          assert.equal(color.getZ(idx[i+j]),id)
          a.fromBufferAttribute(pos,idx[i+j])
          b.fromBufferAttribute(pos,idx[i+(j+1)%3])
          assert.ok(a.distanceTo(b)<(id>.24?.16:2.08))
        }
      }
    }
    const span=slots.reduce((sum,[a,b])=>sum+b-a,0)
    assert.ok(lenses/2>span/15&&lenses/2<span/10)
    for(const [start,end,side] of slots){
      // Check the entire steel collision span, including any fractional end bay.
      for(let s=start;s<=end;s+=21.25){
        const edge=point(track.sample(s),side*(track.width*.5+1.235),.58)
        assert.ok(vertices.some(p=>p.distanceToSquared(edge)<1.17**2))
      }
    }
  }
})
