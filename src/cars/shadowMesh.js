import {BufferAttribute} from 'three'

// One texel of stage sunlight spans 80 / 2048 m. Collapse sub-texel
// machining detail for that pass, keeping the actual vertices so the
// shadow follows dents, soft mounts and suspension without a second rig.
// The garage has a much tighter light frustum and keeps the full mesh.
const density=38
function sunIndex(g){
  const pos=g.attributes.position
  if(g.index||!pos||pos.count<720||pos.itemSize!==3||pos.isInterleavedBufferAttribute||
    g.drawRange.start||g.drawRange.count!==Infinity||g.groups.length)return
  const p=pos.array,n=pos.count
  const Index=n<65535?Uint16Array:Uint32Array
  const grid=new Map(),vertices=new Index(n)
  // Door vertices may share a winding, colour and position with the
  // pillar before the latch lets go. Weld each moving panel separately.
  const ranges=g.userData.doors||[]
  let r=0,part=ranges[0],end=part?part.start+part.count:Infinity
  for(let i=0,k=0;i<n;++i,k+=3){
    if(i===end){
      part=ranges[++r]
      end=part?part.start+part.count:Infinity
    }
    const panel=part&&i>=part.start?part.index+1:0
    const key=Math.round(p[k]*density)+512*(Math.round(p[k+1]*density)+
      512*(Math.round(p[k+2]*density)+512*panel))
    let j=grid.get(key)
    if(j===undefined){j=i;grid.set(key,i)}
    vertices[i]=j
  }
  let m=0
  for(let i=0;i<n;i+=3){
    const a=vertices[i],b=vertices[i+1],c=vertices[i+2]
    if(a===b||a===c||b===c)continue
    vertices[m++]=a;vertices[m++]=b;vertices[m++]=c
  }
  if(!m||m>=n*.8)return
  const both=new Index(n+m)
  for(let i=0;i<n;i++)both[i]=i
  both.set(vertices.subarray(0,m),n)
  g.setIndex(new BufferAttribute(both,1))
  g.setDrawRange(0,n)
  g.userData.stageSun={start:n,count:m}
}

export function* sunSteps(root){
  const meshes=[]
  root.traverse(o=>{if(o.isMesh&&o.castShadow&&!o.isSkinnedMesh)meshes.push(o)})
  for(const o of meshes){
    yield
    const g=o.geometry
    if(!g.userData.stageSun)sunIndex(g)
    const range=g.userData.stageSun
    if(!range)continue
    const before=o.onBeforeShadow,after=o.onAfterShadow
    let original
    o.onBeforeShadow=function(renderer,mesh,eye,sun,geometry){
      before.apply(this,arguments)
      if(geometry!==g||sun.right-sun.left<40)return
      original=g.drawRange
      g.drawRange=range
    }
    o.onAfterShadow=function(){
      if(original){g.drawRange=original;original=null}
      after.apply(this,arguments)
    }
  }
}
