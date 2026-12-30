import {createExterior} from '../src/cars/dacia1300/exterior.js'
import {Vector3} from 'three'

// The same constructors as in the garage. Only drawing on canvases is left out.
export function withoutCanvas(build){
  const noop=()=>{},gradient=()=>({addColorStop:noop})
  const paint=new Proxy({measureText:t=>({width:8*t.length}),createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),createLinearGradient:gradient,createRadialGradient:gradient},
    {get:(o,k)=>o[k]??noop})
  const previous=globalThis.document
  globalThis.document={createElement:()=>({getContext:()=>paint})}
  try{return build()}
  finally{if(previous)globalThis.document=previous;else delete globalThis.document}
}
export const coachwork=(entry,view)=>withoutCanvas(()=>{
  const ext=createExterior(entry)
  if(view){ext.prepareStage();ext.update(view)}
  return ext
})
// Visit every drawn corner below `root` in the car's own frame.
export function corners(root,visit,skip=()=>false){
  root.updateMatrixWorld(true)
  const v=new Vector3()
  root.traverse(o=>{
    if(!o.isMesh||o.isInstancedMesh||skip(o))return
    const p=o.geometry.attributes.position
    for(let i=0;i<p.count;i++)visit(v.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld),o)
  })
}
export const under=(o,name)=>{for(;o;o=o.parent)if(name.test(o.name))return true;return false}
export const shown=o=>{for(;o;o=o.parent)if(!o.visible)return false;return true}
// The skin as a height map along one axis, seen from the side `sign` points to.
// Answers for any point how far the outermost panel lies in front of it.
export function outside(meshes,axis,sign=1,cell=.008){
  const [i,j]=[[1,2],[2,0],[0,1]][axis],n=Math.ceil(5.2/cell),depth=new Float32Array(n*n).fill(-Infinity)
  const v=[new Vector3(),new Vector3(),new Vector3()],col=x=>(x+2.6)/cell
  for(const o of meshes){
    const {position:p}=o.geometry.attributes,index=o.geometry.index,count=index?index.count:p.count
    for(let k=0;k<count;k+=3){
      const t=v.map((q,m)=>q.fromBufferAttribute(p,index?index.getX(k+m):k+m).applyMatrix4(o.matrixWorld).toArray())
      const [a,b,c]=t.map(q=>[col(q[i]),col(q[j]),q[axis]*sign])
      const area=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1])
      if(Math.abs(area)<1e-9)continue
      const lo=m=>Math.max(0,Math.ceil(Math.min(a[m],b[m],c[m]))),hi=m=>Math.min(n-1,Math.floor(Math.max(a[m],b[m],c[m])))
      for(let y=lo(1);y<=hi(1);y++)for(let x=lo(0);x<=hi(0);x++){
        const s=((x-a[0])*(c[1]-a[1])-(c[0]-a[0])*(y-a[1]))/area,r=((b[0]-a[0])*(y-a[1])-(x-a[0])*(b[1]-a[1]))/area
        if(s<-1e-4||r<-1e-4||s+r>1.0001)continue
        const d=a[2]+s*(b[2]-a[2])+r*(c[2]-a[2])
        if(d>depth[y*n+x])depth[y*n+x]=d
      }
    }
  }
  return q=>depth[Math.round(col(q.getComponent(j)))*n+Math.round(col(q.getComponent(i)))]-q.getComponent(axis)*sign
}
