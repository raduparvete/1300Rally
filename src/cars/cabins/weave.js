import * as T from 'three'

// A furnished cabin has some thirty finishes. Drawing each one separately
// would cost more than the rest of the car. Colour, roughness and metalness
// travel with the vertices instead, and the printed parts (dials, badges,
// legends, veneer) share one sheet. The whole room takes two draws.
const finishes=new Map()
export function dye(color,roughness=.7,metalness=0,shade=null){
  if(shade)return Object.assign(new T.MeshStandardMaterial({color,roughness,metalness}),{userData:{shade}})
  const key=color+' '+roughness+' '+metalness
  if(!finishes.has(key))finishes.set(key,new T.MeshStandardMaterial({color,roughness,metalness}))
  return finishes.get(key)
}

const {clamp,smoothstep,lerp}=T.MathUtils
// Daylight comes in through the glass. The floor, the space under the dash
// and everything facing down receive little of it, also with a door open.
export function dimness(x,y,z,ny,floor){
  const height=lerp(.26,1,smoothstep(y-floor,.02,.5))
  const below=1-.52*smoothstep(-z,.34,.62)*(1-smoothstep(y-floor,.34,.5))
  return height*below*lerp(.5,1,smoothstep(ny,-.85,.1))
}

// Everything in one buffer. Drops the temporary geometries on the way.
export function weave(b,floor=null){
  const parts=b.finish().children
  let count=0,length=0
  for(const {geometry:g} of parts){
    count+=g.attributes.position.count
    length+=g.index?g.index.count:g.attributes.position.count
  }
  const position=new Float32Array(3*count),normal=new Float32Array(3*count)
  const color=new Float32Array(3*count),surface=new Float32Array(2*count)
  const index=new Uint32Array(length),far=[]
  let v=0,k=0
  for(const {geometry:g,material:m} of parts){
    const {position:p,normal:n,uv}=g.attributes,shade=m.userData.shade
    position.set(p.array,3*v);normal.set(n.array,3*v)
    for(let i=0;i<p.count;i++){
      const at=v+i,light=(floor===null?1:dimness(p.getX(i),p.getY(i),p.getZ(i),n.getY(i),floor))*
        (shade?shade(uv.getX(i),uv.getY(i)):1)
      color[3*at]=m.color.r*light;color[3*at+1]=m.color.g*light;color[3*at+2]=m.color.b*light
      surface[2*at]=clamp(m.roughness??.7,.05,1)
      surface[2*at+1]=m.metalness||0
    }
    const first=k
    if(g.index)for(let i=0;i<g.index.count;i++)index[k++]=g.index.getX(i)+v
    else for(let i=0;i<p.count;i++)index[k++]=v+i
    coarse(index,first,k,position,normal,far)
    v+=p.count
    g.dispose()
  }
  const out=new T.BufferGeometry()
  out.setAttribute('position',new T.BufferAttribute(position,3))
  out.setAttribute('normal',new T.BufferAttribute(normal,3))
  out.setAttribute('uv',new T.BufferAttribute(surface,2))
  out.setAttribute('color',new T.BufferAttribute(color,3))
  // Both sets of triangles share the vertices, so dents reach them alike.
  const both=new Uint32Array(length+far.length)
  both.set(index);both.set(far,length)
  out.setIndex(new T.BufferAttribute(both,1))
  out.setDrawRange(0,length)
  out.userData.far={start:length,count:far.length}
  return out
}

// From the road only the larger shapes of the cabin show through the glass.
// Let vertices closer than 21 mm on the same face of one finish share a
// corner, and drop what shrinks to nothing.
const cell=1/.021
function coarse(index,from,to,p,n,far){
  const seen=new Map()
  const weld=i=>{
    const x=n[3*i],y=n[3*i+1],z=n[3*i+2],ax=Math.abs(x),ay=Math.abs(y),az=Math.abs(z)
    const face=ax>ay&&ax>az?(x>0?0:1):ay>az?(y>0?2:3):z>0?4:5
    const key=face+6*(Math.round(p[3*i]*cell)+512+1024*(Math.round(p[3*i+1]*cell)+512+1024*(Math.round(p[3*i+2]*cell)+512)))
    const kept=seen.get(key)
    if(kept!==undefined)return kept
    seen.set(key,i)
    return i
  }
  for(let i=from;i<to;i+=3){
    const a=weld(index[i]),b=weld(index[i+1]),c=weld(index[i+2])
    if(a!==b&&b!==c&&a!==c)far.push(a,b,c)
  }
}

// The larger shapes for the wide lens of the chase cameras, full detail for
// close shots and for the long lenses of the garage and the photographs.
const eye=new T.Vector3(),seat=new T.Vector3()
export function thinFromAfar(mesh){
  const g=mesh.geometry,near={start:0,count:g.userData.far.start},{far}=g.userData
  mesh.onBeforeRender=(_r,_s,camera)=>{
    eye.setFromMatrixPosition(camera.matrixWorld)
    seat.setFromMatrixPosition(mesh.matrixWorld)
    const wide=camera.projectionMatrix.elements[5]<2.6
    g.drawRange=wide&&eye.distanceTo(seat)>3.4?far:near
  }
  return mesh
}

export function upholstery(){
  const mat=new T.MeshStandardMaterial({name:'Cabin upholstery',vertexColors:true,side:T.DoubleSide,envMapIntensity:.72})
  mat.defines={USE_UV:1}
  mat.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=vUv.x;')
      .replace('#include <metalnessmap_fragment>','float metalnessFactor=vUv.y;')
  }
  mat.customProgramCacheKey=()=>'Cabin upholstery'
  return mat
}

// Printed faces, packed in rows on one sheet. Each source keeps its shape
// and is drawn no larger than it can be read from beside the car.
export class PrintSheet{
  constructor(width=1024,height=512){
    this.width=width;this.height=height
    this.x=this.y=this.row=0
    this.spots=new Map()
    this.pos=[];this.norm=[];this.uv=[];this.ink=[]
  }
  spot(image){
    if(this.spots.has(image))return this.spots.get(image)
    const fit=Math.min(1,(image.width>image.height*1.9?512:250)/image.width)
    const w=Math.round(image.width*fit),h=Math.round(image.height*fit)
    if(this.x+w>this.width){this.x=0;this.y+=this.row+4;this.row=0}
    const place={x:this.x,y:this.y,w,h,image}
    if(place.y+h>this.height)throw new Error('The printed cabin parts need a larger sheet')
    this.x+=w+4
    this.row=Math.max(this.row,h)
    this.spots.set(image,place)
    return place
  }
  add(geometry,{map,color}){
    const s=this.spot(map.image),g=geometry.index?geometry.toNonIndexed():geometry
    const {position:p,normal:n,uv}=g.attributes
    for(let i=0;i<p.count;i++){
      this.pos.push(p.getX(i),p.getY(i),p.getZ(i))
      this.norm.push(n.getX(i),n.getY(i),n.getZ(i))
      this.uv.push((s.x+.5+(s.w-1)*uv.getX(i))/this.width,1-(s.y+.5+(s.h-1)*(1-uv.getY(i)))/this.height)
      this.ink.push(color.r,color.g,color.b)
    }
  }
  finish(){
    const canvas=document.createElement('canvas')
    canvas.width=this.width;canvas.height=this.height
    const c=canvas.getContext('2d')
    for(const {x,y,w,h,image} of this.spots.values())c.drawImage(image,x,y,w,h)
    const map=new T.CanvasTexture(canvas)
    map.colorSpace=T.SRGBColorSpace
    map.anisotropy=4
    const geometry=new T.BufferGeometry()
    for(const [name,list,size] of [['position',this.pos,3],['normal',this.norm,3],['uv',this.uv,2],['color',this.ink,3]])
      geometry.setAttribute(name,new T.Float32BufferAttribute(list,size))
    return {geometry,material:new T.MeshStandardMaterial({name:'Printed cabin faces',map,vertexColors:true,
      alphaTest:.3,roughness:.42,metalness:.06,envMapIntensity:.6})}
  }
}

// The driver sits half a metre from these parts, everyone else stands
// beside the car. Turned parts and lofts take fewer steps for them.
function lighter(g){
  const q=g.parameters,few=(n,r)=>Math.min(n,Math.round(9+r*260))
  if(g.type==='TorusGeometry')
    return new T.TorusGeometry(q.radius,q.tube,q.tube>.008?9:4,few(q.tubularSegments,q.radius),q.arc)
  if(g.type==='CylinderGeometry')
    return new T.CylinderGeometry(q.radiusTop,q.radiusBottom,q.height,few(q.radialSegments,Math.max(q.radiusTop,q.radiusBottom)))
  if(g.type==='RoundedBoxGeometry'&&Math.max(q.width,q.height,q.depth)<.035)
    return new T.BoxGeometry(q.width,q.height,q.depth)
  const [nu,nv]=g.userData.grid||[]
  if(nu>=64){
    const step=nu>300?3:2,copy=g.clone(),index=[],columns=[]
    for(let i=0;i<nu;i+=step)columns.push(i)
    columns.push(nu)
    for(let j=0;j<nv;j++)for(let i=1;i<columns.length;i++){
      const a=j*(nu+1)+columns[i-1],b=j*(nu+1)+columns[i],c=a+nu+1,d=b+nu+1
      index.push(a,b,c,c,b,d)
    }
    copy.setIndex(index)
    return copy
  }
  return g.clone()
}

// Copy a group from the driver's view into the outside cabin. The lenses
// over the dials are left out: seen from here they only hide the print.
export function transfer(b,sheet,root,place,shape){
  root.updateMatrixWorld(true)
  const matrix=new T.Matrix4()
  root.traverse(o=>{
    if(!o.isMesh||!o.visible||o.material.transparent)return
    const g=lighter(o.geometry).applyMatrix4(matrix.multiplyMatrices(place,o.matrixWorld))
    if(shape){
      const p=g.attributes.position
      for(let i=0;i<p.count;i++)p.setXYZ(i,...shape(p.getX(i),p.getY(i),p.getZ(i)))
    }
    if(o.material.map&&sheet)sheet.add(g,o.material)
    else if(!o.material.map)b.add(o.material,g)
  })
}
