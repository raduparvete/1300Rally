import {BufferGeometry,Float32BufferAttribute} from 'three'
import {toCreasedNormals} from 'three/addons/utils/BufferGeometryUtils.js'
import {pressings} from './pressings.js'

// Keep the CPU copy indexed until it enters the game's deformable batches.
// UVs use the same metre-based projection as the other coachwork.
export function pressing(key,compact=false){
  const [count,encoded]=pressings[key]
  const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0))
  const xyz=Float32Array.from(new Int16Array(bytes.buffer,0,count*3),v=>v*.0001)
  const uv=new Float32Array(2*count)
  for(let i=0;i<count;i++){
    const x=xyz[3*i],y=xyz[3*i+1],z=xyz[3*i+2]
    if(key==='lamps'){
      uv[2*i]=.5+(Math.abs(x)-.47)/.2
      uv[2*i+1]=.5+(y-.823)/.2
    }else if(key.startsWith('door')){
      uv[2*i]=.5-Math.sign(x)*z/4.8
      uv[2*i+1]=y/1.132
    }else{
      uv[2*i]=.5+x/2
      uv[2*i+1]=.5-z/4.8
    }
  }
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(xyz,3))
  g.setAttribute('uv',new Float32BufferAttribute(uv,2))
  g.setIndex(Array.from(new Uint16Array(bytes.buffer,count*6)))
  if(key==='rubber')g.scale(1,1.004,1.004)
  const mesh=toCreasedNormals(g,.72)
  if(compact&&mesh.attributes.position.count>300)mesh.userData.coarse=cluster(mesh)
  return mesh
}

// Distant reflections reuse the deformed positions of the nearest mesh.
function cluster(mesh){
  const a=mesh.attributes.position,indices=[],cells=new Map()
  const cell=i=>{
    const key=[a.getX(i),a.getY(i),a.getZ(i)].map(x=>Math.round(x*15)).join(',')
    if(!cells.has(key))cells.set(key,i)
    return cells.get(key)
  }
  for(let i=0;i<a.count;i+=3){
    const x=cell(i),y=cell(i+1),z=cell(i+2)
    if(x!==y&&x!==z&&y!==z)indices.push(x,y,z)
  }
  return indices
}
