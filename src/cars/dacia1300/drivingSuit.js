import * as T from 'three'
import {canvasMap,mesh,seeded} from './cabParts.js'
import {clamp,smooth,pi,tau} from './extSurface.js'
const V=T.Vector3
const {sin,cos,exp}=Math
const falloff=x=>exp(-x*x)

// Small alternating twill and fleece fibres catch the light between seams.
export function fabric(seed=19){
  const n=256,rand=seeded(seed)
  const data=new Uint8Array(n*n)
  for(let i=0;i<n;i++)for(let j=0;j<n;j++)
    data[i*n+j]=82+rand()*74+(i+j%2)%2*19+25*sin(tau*(i-j)/4)+10*sin(tau*(i+j)/8)
  const m=new T.DataTexture(data,n,n,T.RedFormat)
  m.wrapT=m.wrapS=T.RepeatWrapping
  m.repeat.set(3.2,5.1)
  m.generateMipmaps=true
  m.minFilter=T.LinearMipmapLinearFilter
  m.magFilter=T.LinearFilter
  m.anisotropy=4
  m.needsUpdate=true
  return m
}

function tape(ctx,x,y,w,h,colour){
  ctx.fillStyle=colour
  ctx.fillRect(x,y,w,h)
}

export function stitching(ctx,x,y,a,b,width=1.5){
  const line=()=>{
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(a,b);ctx.stroke()
  }
  ctx.save()
  ctx.lineWidth=width*3.5
  ctx.strokeStyle='#16171b33';line()
  ctx.lineWidth=width
  ctx.strokeStyle='#07080b9c';line()
  ctx.translate(1,1)
  ctx.strokeStyle='#fff9ea95'
  ctx.setLineDash([4.3*width,2*width]);line()
  ctx.restore()
}

function sleeveMap(){
  return canvasMap(768,1152,(ctx,w,h)=>{
    const rand=seeded(700)
    // The top of the canvas is the cuff and its bottom is the shoulder.
    tape(ctx,0,0,w,h,'#2c415f')
    for(let i=0;i<24;i++){
      const x=rand()*w,y=rand()*h
      const g=ctx.createRadialGradient(x,y,0,x,y,200)
      g.addColorStop(0,i%3?'#1a263e35':'#c3cad32a')
      g.addColorStop(1,'#24304700')
      ctx.fillStyle=g;ctx.fillRect(0,0,w,h)
    }
    // Cream yoke, dark elbows and flat-felled seams in the overalls.
    tape(ctx,0,888,w,264,'#d0c8b3')
    tape(ctx,0,896,w,13,'#ad2a1b')
    for(let j=0;j<6;j++){
      stitching(ctx,64+128*j,0,64+128*j,h,.93)
      stitching(ctx,68+128*j,0,68+128*j,h,.83)
    }
    // A stitched cotton racing stripe runs over the crown of the sleeve.
    tape(ctx,346,0,76,h,'#121622')
    tape(ctx,348,0,72,h,'#e1dac6')
    tape(ctx,361,0,46,h,'#aa271c')
    for(const x of [351,360,408,417])stitching(ctx,x,0,x,h,1.66)
    // Woven national colours, with a manufacturer's team patch on twill.
    ctx.save()
    ctx.translate(382,820)
    ctx.scale(1,-1)
    ctx.fillStyle='#19212a'
    ctx.fillRect(-97,-62,194,124)
    ctx.fillStyle='#d5ccad'
    ctx.fillRect(-95,-59,190,118)
    ctx.fillStyle='#132953'
    ctx.fillRect(-88,-52,176,104)
    for(const [i,c] of ['#205695','#e2a123','#b42116'].entries())
      tape(ctx,-78+52*i,22,52,21,c)
    ctx.textAlign='center'
    ctx.fillStyle='#fff3d4'
    ctx.font='900 48px Arial, sans-serif'
    ctx.fillText('DACIA',0,-2,160)
    ctx.font='bold 17px Arial, sans-serif'
    ctx.fillText('C O M P E T I Ţ I I',0,17,154)
    for(const y of [-56,56])stitching(ctx,-92,y,92,y,2)
    for(const x of [-92,92])stitching(ctx,x,-57,x,57,2)
    ctx.restore()
    tape(ctx,0,0,w,76,'#191d26')
    for(let i=0;i<128;i++)tape(ctx,6*i,0,2.4,76,'#e3ebff29')
    for(const y of [72,78,87,885,913])stitching(ctx,0,y,w,y,1.57)
    for(let i=0;i<33000;i++){
      ctx.fillStyle=rand()<.55?'#0c0d1524':'#f8f6dd1b'
      ctx.fillRect(rand()*w,rand()*h,rand()*4,rand()*2)
    }
  })
}
export function suitCloth(){
  const grain=fabric()
  const props={roughness:.846,metalness:.012,bumpMap:grain,bumpScale:.00023}
  const sleeve=new T.MeshStandardMaterial({...props,map:sleeveMap(),vertexColors:true})
  const knit=canvasMap(768,512,(ctx,w,h)=>{
    tape(ctx,0,0,w,h,'#293952')
    const r=seeded(10)
    for(let i=0;i<26;i++){
      const x=r()*w,y=r()*h
      const g=ctx.createRadialGradient(x,y,0,x,y,120)
      g.addColorStop(0,i%3?'#1e2c405b':'#9da6b22a')
      g.addColorStop(1,'#24304700');ctx.fillStyle=g
      ctx.fillRect(x-120,y-120,240,240)
    }
    for(let k=0;k<4;k++){
      const x=192*k+83
      stitching(ctx,x,0,x,h,1.43)
      stitching(ctx,x+6,0,x+6,h,1.23)
    }
    for(let i=0;i<22800;i++){
      ctx.fillStyle=r()<.5?'#070a1d44':'#a2adbe3a'
      ctx.fillRect(r()*w,r()*h,2.1,1.6)
    }
  })
  const belt=canvasMap(256,2048,(ctx,w,h)=>{
    const r=seeded(1978)
    tape(ctx,0,0,w,h,'#a11c13')
    for(let x=0;x<w;x+=2){
      tape(ctx,x,0,1.4,h,x%6?'#ffebbb32':'#1f09073f')
    }
    for(let y=0;y<h;y+=2){
      tape(ctx,0,y,w,1,r()<.25?'#1108082d':'#ad7f5823')
    }
    for(const x of [6,12,244,250])stitching(ctx,x,0,x,h,1.84)
    for(let k=0;k<6;k++){
      stitching(ctx,14,385+k*39,240,423+k*39,2)
      stitching(ctx,14,423+k*39,240,385+k*39,2)
    }
    // Harness maker's woven label lies flat over the shoulder blade.
    ctx.fillStyle='#192130';ctx.fillRect(13,564,230,188)
    ctx.strokeStyle='#e2d9c0';ctx.lineWidth=5;ctx.strokeRect(21,572,214,172)
    ctx.fillStyle='#efe6d1';ctx.textAlign='center'
    ctx.font='italic 900 68px Arial';ctx.fillText('UAP',128,665,167)
    for(const [i,c] of ['#1a5693','#e6ad2a','#bc3421'].entries())tape(ctx,44+56*i,684,56,21,c)
  })
  const chest=new T.MeshStandardMaterial({...props,map:knit})
  const yoke=new T.MeshStandardMaterial({...props,color:0xd0c8b3})
  const webbing=new T.MeshStandardMaterial({...props,map:belt,roughness:.64})
  return {sleeve,chest,yoke,webbing}
}

const rings=68,sides=40,split=.516
// Cut the cloth once in cylindrical coordinates. Store gathers separately
// from the centreline so folds remain fixed on the cloth as the arm bends.
function pattern(side){
  const geometry=new T.BufferGeometry(),indices=[]
  const n=(rings+1)*(sides+1)
  const pos=new T.BufferAttribute(new Float32Array(3*n),3)
  const uv=new T.BufferAttribute(new Float32Array(2*n),2)
  const tone=new T.BufferAttribute(new Float32Array(3*n),3)
  const offsets=new Float32Array(2*n)
  let k=0
  for(let i=0;i<=rings;i++){
    const t=i/rings
    let girth=.047+.015*falloff((t-.165)*5.5)+.005*falloff((t-.665)*10)-.016*smooth((t-.73)*4.4)
    girth*=.24+.76*Math.sqrt(Math.max(0,1-Math.max(0,1-t*8)**2))
    girth+=.004*falloff((t-.907)*53)
    for(let j=0;j<=sides;j++,k++){
      const u=j/sides,theta=(u-.5)*tau
      const armpit=.5+.5*cos(theta+pi+.39*side)
      const elbow=falloff((t-.522)*8)
      const bunch=falloff((t-.83)*9.67)
      const q=t+.029*cos(theta+.84)*sin(t*16)+.012*sin(theta*2-t*9)+.053*sin(theta)*t
      const rolls=sin(q*88+.55*sin(theta*2))+.4*sin(q*164+theta*4)
      const creases=.72*sin(t*24+3*theta)+.32*sin(theta*4-t*36)+.18*cos(t*54-7*theta)
      const f=rolls*(.0017+.003*elbow+.002*bunch)+creases*.0029
      const wrinkles=f*(.48+.65*armpit)*(1-smooth((t-.898)*26))
      const hem=.0011*falloff((Math.abs(u-.5)-.048)*157)
      const r=girth+wrinkles+hem+.00054*sin(theta*5-27*t)
      const occlusion=.954+Math.min(.07,wrinkles*29)-.14*elbow*armpit
        -.18*falloff((t-.23)*7)*armpit-.22*falloff((t-.887)*69)
      tone.setXYZ(k,occlusion,occlusion,occlusion)
      uv.setXY(k,1-u,t)
      offsets[k*2]=r*cos(theta)
      offsets[k*2+1]=r*.94*sin(theta)
      if(i<rings&&j<sides){
        const next=k+sides+1
        indices.push(k,k+1,next,next,k+1,next+1)
      }
    }
  }
  geometry.setIndex(indices)
  geometry.setAttribute('position',pos.setUsage(T.DynamicDrawUsage))
  geometry.setAttribute('uv',uv)
  geometry.setAttribute('color',tone)
  return {geometry,pos,offsets}
}

// Transport a cross section around a rounded elbow. The material and its
// seams remain continuous through the bend at any angle of the real wheel.
export function sleeve(parent,side,suit){
  const {geometry,pos,offsets}=pattern(side)
  const model=mesh(parent,geometry,suit.sleeve)
  model.frustumCulled=false
  model.name=side<0?'Left sleeve':'Right sleeve'
  const upper=new V(),lower=new V(),axis=new V(),out=new V(),across=new V()
  const joint=new V(),centre=new V(),start=new V(),end=new V(),normal=new V()
  const q=new T.Quaternion(),rotation=new T.Quaternion()
  return (shoulder,elbow,wrist)=>{
    upper.subVectors(elbow,shoulder).normalize()
    lower.subVectors(wrist,elbow).normalize()
    start.copy(shoulder).addScaledVector(upper,-.061)
    end.copy(wrist).addScaledVector(lower,.005)
    rotation.setFromUnitVectors(upper,lower)
    const span1=start.distanceTo(elbow)/split,span2=end.distanceTo(elbow)/(1-split)
    const crease=Math.min(.128,.32*span1,.32*span2)
    // Keep the outside of the elbow full, while collapsing the cloth in
    // the crook. Centreline is tangent to both straight sections at entry.
    const delta=upper.dot(lower),bend=.5*(1-delta)
    joint.subVectors(lower,upper).normalize()
    let k=0
    for(let i=0;i<=rings;i++){
      const t=i/rings
      const v=t-split
      const weight=clamp(.5+.5*v/crease)
      centre.copy(elbow)
      centre.addScaledVector(upper,span1*(Math.min(0,v+crease)-crease*(1-weight)**2))
      centre.addScaledVector(lower,span2*(Math.max(0,v-crease)+crease*weight*weight))
      q.identity().slerp(rotation,weight)
      axis.copy(upper).applyQuaternion(q)
      out.set(side,.19,.076)
      out.addScaledVector(upper,-out.dot(upper)).normalize().applyQuaternion(q)
      across.crossVectors(axis,out)
      for(let j=0;j<=sides;j++,k++){
        const a=offsets[k*2],b=offsets[k*2+1]
        normal.copy(out).multiplyScalar(a).addScaledVector(across,b)
        const inside=Math.max(0,normal.dot(joint)/.047)
        normal.multiplyScalar(1-.404*inside*bend*falloff(v*7.9)).add(centre)
        pos.setXYZ(k,normal.x,normal.y,normal.z)
      }
    }
    pos.needsUpdate=true
    geometry.computeVertexNormals()
    const n=geometry.attributes.normal
    for(let i=0;i<=rings;i++){
      const a=i*(sides+1),b=a+sides
      normal.set(n.getX(a)+n.getX(b),n.getY(a)+n.getY(b),n.getZ(a)+n.getZ(b)).normalize()
      n.setXYZ(a,normal.x,normal.y,normal.z)
      n.setXYZ(b,normal.x,normal.y,normal.z)
    }
    n.needsUpdate=true
  }
}
