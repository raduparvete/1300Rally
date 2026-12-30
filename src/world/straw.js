import {tagged,bindParts} from './propMotion.js'
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {receiveLamps} from './lamps.js'
import {point,geometry,noise,color,random} from './core.js'
import {reflectionLayer} from './probe.js'

export function strawMaterial(w){
  const mat=new T.MeshStandardMaterial({map:w.texture('/ground/straw.ktx2'),roughness:.96,
    normalMap:w.texture('/ground/straw_nor.ktx2',true),vertexColors:true,side:T.DoubleSide})
  mat.normalScale.setScalar(.91)
  mat.onBeforeCompile=shader=>receiveLamps(shader,w,1.3)
  return mat
}

// Bound rectangular bales, compressed at the straps and dark where
// they take on moisture from the ground. Loose stalks break the outline.
export function hayBarrier(w,mat,stage){
  const p=[],indices=[],uv=[],col=[],blocks={}
  const ends={p:[],indices:[],col:[]}
  const bale=new RoundedBoxGeometry(.58,.404,1.04,2,.079)
  const {position,uv:st,normal}=bale.attributes
  const rand=random(9941+Math.round(stage))
  function stack(frame,d,layers=1,angle=0){
    const base=point(frame,d)
    base.y=w.ground(base.x,base.z)-.038
    const basis={...frame,heading:frame.heading+angle,bank:0}
    const from=p.length,stalk=ends.p.length
    const part=w.course?.box(base,.58,1.04,layers*.398,basis.heading,'bale',22*layers,113*layers)
    w.details.active=part
    const at=(x,y,z)=>point(basis,x,y,z)
    for(let i=0;i<layers;i++){
      const n=p.length/3,da=angle+(rand()-.5)*.084
      const x0=base.x+(rand()-.5)*.037,z0=base.z+(rand()-.5)*.037
      const y0=base.y+.202+i*.394
      const tu=rand(),tv=rand(),tone=.81+.32*rand()
      const skew=(rand()-.5)*.048
      Object.assign(basis,{heading:frame.heading+da,x:x0,y:y0,z:z0})
      const compress=z=>Math.max(0,1-Math.abs(Math.abs(z)-.284)/.073)
      for(let j=0;j<position.count;j++){
        const x=position.getX(j),y=position.getY(j),z=position.getZ(j)
        const s=noise((x+tu)*13+z*4.77,(z+tv)*6+y*12)-.5
        const pinch=compress(z)
        const scale=1+s*.12-.061*pinch
        const v=at(x*scale,y*scale+skew*x,-z)
        const shade=tone*(.96+.21*s+.21*y-.13*pinch)*(i===0?.81+.91*y:1)*(i<layers-1?.89-.4*y:1)
        p.push(v.x,v.y,v.z)
        const along=Math.abs(normal.getZ(j))>.56
        uv.push(tu+st.getX(j)*(along?.76:1.04),tv+.46*st.getY(j))
        col.push(shade*1.03,shade,shade*.82)
        indices.push(n+j)
      }
      for(const z of [-.284,.284]){
        const rope=tone>.91?0x937244:0x5a4b31
        for(const sign of [-1,1]){
          w.details.beam(at(sign*.279,-.143,z),at(sign*.279,.143,z),.012,.013,rope)
          w.details.beam(at(sign*.279,.144,z),at(sign*.228,.195,z),.013,.014,rope)
          w.details.beam(at(sign*.279,-.144,z),at(sign*.228,-.195,z),.013,.014,rope)
        }
        w.details.beam(at(-.23,.196,z),at(.23,.196,z),.012,.013,rope)
      }
      for(let k=0;k<123;k++){
        const sign=rand()>.5?1:-1
        const cap=rand()<.61
        const x=cap?(rand()-.5)*.53:sign*.254
        const y=(rand()-.5)*.357
        const z=cap?sign*.49:(rand()-.5)*.93
        const len=.054+rand()**2*.136
        const q=at(x,y,z),tip=at(x+.12*(rand()-.5),y+.116*(rand()-.57),z+sign*len)
        const k0=ends.p.length/3
        const shade=(.48+1.02*rand())*tone
        const tint=color(0xc39552,shade)
        ends.p.push(...q,q.x+.004,q.y+.005,q.z,...tip)
        ends.col.push(...tint,...tint,...tint.multiplyScalar(1.11))
        ends.indices.push(k0,k0+1,k0+2)
      }
    }
    tagged(blocks,part,from,p.length)
    tagged(ends,part,stalk,ends.p.length)
    w.details.active=null
  }
  function finish(){
    bale.dispose()
    const block=new T.Mesh(geometry(p,indices,col,uv),mat)
    bindParts(block,blocks)
    block.name='Bound straw'
    block.castShadow=block.receiveShadow=true
    block.layers.enable(reflectionLayer)
    w.put(block,168)
    const fray=new T.Mesh(geometry(ends.p,ends.indices,ends.col),
      new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
    bindParts(fray,ends)
    fray.receiveShadow=true
    w.put(fray,33)
  }
  return {stack,finish}
}
