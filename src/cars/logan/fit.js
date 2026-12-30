import {chart,station,around,cast,field,hubs} from './shape.js'
import {through,spread,strip,gradient,unit,settle,lay,pack} from './cut.js'

// Tools for the parts that are clipped onto the painted shell: bumpers, lamps,
// glass and mouldings. Everything here draws on one of the skins and returns
// points or cut panels for the car's right side.
const {hypot,abs,min,max}=Math
export const proud=(f,d)=>(x,y,z)=>f(x,y,z)-d

// The wrapped faces are drawn as [way round the corner, height], measured from
// the middle of the nose or of the tail.
export const nosed=f=>({
  to:([x,y,z])=>[chart(x,z)[0],y],
  at:(s,y)=>{const [x,z,dx,dz]=station(max(0,s));return cast(f,[x,y,z],[dx,0,dz],.3,1.35)}
})
export const tailed=f=>({
  to:([x,y,z])=>[around-chart(x,z)[0],y],
  at:(s,y)=>{const [x,z,dx,dz]=station(around-max(0,s));return cast(f,[x,y,z],[dx,0,dz],.3,1.35)}
})
// Keys read off a photograph from straight ahead or behind, [x, y], and from the
// side, [z, y] tagged by a third entry, all turned into a drawing's own terms.
export const facing=(f,end)=>keys=>keys.map(([a,y,flank])=>{
  const p=flank?cast(f,[.3,y,a],[1,0,0],0,.75):cast(f,[a,y,1.5*end],[0,0,end],0,.9)
  const s=chart(p[0],p[2])[0]
  return [end<0?s:around-s,y]
})
export const draw=(sheet,keys,step=.014,loop=false)=>through(keys,sheet.at,step,loop)

// How far round the corner a hidden wall may run before it would stand in the
// wheel arch, whose liner is drawn 40 mm outside the opening.
export function upToWheel(sheet,y,most,end){
  const hub=end<0?hubs.front:hubs.rear,free=s=>hypot(sheet.at(s,y)[2]-hub,y-hubs.height)>.428
  if(free(most))return most
  let a=most-.45,b=most
  for(let i=0;i<14;i++){const s=(a+b)/2;if(free(s))a=s;else b=s}
  return a
}

// An outline moved inwards by d in its own drawing, with the loops that appear
// at tight corners taken out.
export function shrink(points,d,step=.012){
  const n=points.length
  let area=0
  points.forEach((a,i)=>{const b=points[(i+1)%n];area+=a[0]*b[1]-a[1]*b[0]})
  const turn=area>0?1:-1,out=[]
  for(let i=0;i<n;i++){
    const a=points[(i+n-1)%n],p=points[i],b=points[(i+1)%n]
    const l=hypot(b[0]-a[0],b[1]-a[1])||1
    const q=[p[0]-turn*(b[1]-a[1])/l*d,p[1]+turn*(b[0]-a[0])/l*d]
    let room=Infinity
    for(let k=0;k<n;k++){
      const [u,v]=points[k],[s,t]=points[(k+1)%n],dx=s-u,dy=t-v
      const f=max(0,min(1,((q[0]-u)*dx+(q[1]-v)*dy)/(dx*dx+dy*dy||1)))
      room=min(room,hypot(u+dx*f-q[0],v+dy*f-q[1]))
    }
    if(room>abs(d)-.0004)out.push(q)
  }
  return spread(out,step,true)
}

// A moulding along a line. Its profile is given as [away from the line, height
// over the skin], and `toward` says which way "away" is.
export function bead(f,points,section,toward,options){
  const i=points.length>>1,p=points[i],q=points[min(points.length-1,i+1)],r=points[max(0,i-1)]
  const N=unit(gradient(f,p)),T=q.map((v,k)=>v-r[k])
  const S=[T[1]*N[2]-T[2]*N[1],T[2]*N[0]-T[0]*N[2],T[0]*N[1]-T[1]*N[0]]
  const flip=S[0]*toward[0]+S[1]*toward[1]+S[2]*toward[2]<0
  return strip(f,points,flip?section.map(([x,h])=>[-x,h]):section,options)
}
// Dark floor of a shut line, 13 mm below the paint.
export const floorOf=(points,f=field,loop=false,wide=.0165,deep=.0128)=>strip(f,points,[[-wide,-deep],[wide,-deep]],{loop})

// The painted panels carry the same charts as every other car's.
export const flankUV=(_x,y,z,s)=>[.5-s*z/4.8,y/1.132]
export const topUV=(x,_y,z)=>[.5+.5*x,.5-z/4.8]
export const endUV=(x,y)=>[.5+.5*x,y]
export const both=(b,mat,mesh,uv)=>{for(const s of [-1,1])lay(b,typeof mat==='function'?mat(s):mat,mesh,uv,s)}

// Exactly n even steps along a line, so that two lines can be joined.
export function count(points,n,loop=false){
  const p=loop?[...points,points[0]]:points
  let length=0
  for(let i=1;i<p.length;i++)length+=hypot(...p[i].map((v,k)=>v-p[i-1][k]))
  return spread(points,length/n,loop)
}
// Skin over rows of points with the same number in each row. Creases are made
// by starting a new loft on the row where the metal folds.
export function loft(rows,{loop=false}={}){
  const m=rows.length,n=rows[0].length,position=rows.flat(),normal=[],index=[]
  const at=(j,i)=>rows[max(0,min(m-1,j))][loop?(i+n)%n:max(0,min(n-1,i))]
  for(let j=0;j<m;j++)for(let i=0;i<n;i++){
    const a=at(j,i-1),b=at(j,i+1),c=at(j-1,i),d=at(j+1,i)
    const u=b.map((v,k)=>v-a[k]),w=d.map((v,k)=>v-c[k])
    normal.push(unit([u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]]))
    if(!j||!loop&&!i)continue
    const h=(i+n-1)%n,p=(j-1)*n+h,q=(j-1)*n+i,r=j*n+h,s=j*n+i
    index.push(p,q,s,p,s,r)
  }
  return {...pack(position,normal,index),grid:{u:n,v:m,ringU:loop}}
}
// Closes a loop with triangles round its middle.
export function fan(loop,middle,normal){
  const n=loop.length,index=[]
  for(let i=0;i<n;i++)index.push(n,i,(i+1)%n)
  const mesh=pack([...loop,middle],Array(n+1).fill(normal),index)
  const [a,b,c]=[middle,loop[0],loop[1]],u=b.map((v,k)=>v-a[k]),w=c.map((v,k)=>v-a[k])
  if((u[1]*w[2]-u[2]*w[1])*normal[0]+(u[2]*w[0]-u[0]*w[2])*normal[1]+(u[0]*w[1]-u[1]*w[0])*normal[2]<0)mesh.index.reverse()
  return {...mesh,fan:n}
}
// A surface between two lines on a skin. rows: [part of the way from a to b,
// height over the skin].
export function ribbon(f,a,b,rows,{loop=false,step=.012}={}){
  let length=0
  for(let i=1;i<a.length;i++)length+=hypot(...a[i].map((v,k)=>v-a[i-1][k]))
  const n=max(2,Math.round(length/step)),A=count(a,n,loop),B=count(b,n,loop)
  return loft(rows.map(([t,h])=>A.map((p,i)=>{
    const q=settle(f,p.map((v,k)=>v+(B[i][k]-v)*t))
    if(!h)return q
    const N=unit(gradient(f,q))
    return q.map((v,k)=>v+N[k]*h)
  })),{loop})
}
// Only the triangles whose mean normal passes a test.
export const portion=(mesh,test)=>{
  const {normal,index}=mesh,keep=[]
  for(let i=0;i<index.length;i+=3){
    const n=[0,1,2].map(k=>normal[3*index[i]+k]+normal[3*index[i+1]+k]+normal[3*index[i+2]+k])
    if(test(unit(n)))keep.push(index[i],index[i+1],index[i+2])
  }
  return {...mesh,index:Uint32Array.from(keep),whole:mesh,test}
}
