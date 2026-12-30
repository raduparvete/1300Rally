import {BufferGeometry,Float32BufferAttribute} from 'three'
import {delaunay,trim} from './delaunay.js'
import {thin} from './light.js'

// Panels are cut out of one skin with real shut lines. An outline is drawn on
// the skin, the inside is filled with points, and the edge is rolled over and
// turned in like pressed steel. Everything between the edges takes its place
// and its normal from the skin, so neighbours reflect as one surface.
const {hypot,abs,min,max,sqrt,ceil,PI}=Math
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const unit=v=>{const l=hypot(...v)||1;return [v[0]/l,v[1]/l,v[2]/l]}
const far=(a,b)=>hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])

// Edges. inset: from the drawn line to where the roll starts, then the radius
// of the roll and how deep the metal turns in. A gap is 4.4 mm wide.
export const gap={inset:.004,roll:.0018,depth:.012}
export const hem={inset:.003,roll:.003,depth:.02}
export const lip={inset:.0014,roll:.0014,depth:.006}
export const raw={inset:0,roll:0,depth:0}

// Smooth curve through key points, evenly spaced after it is laid on the skin.
export function through(keys,lay=p=>p,step=.014,loop=false){
  const n=keys.length,at=i=>keys[loop?(i+n)%n:max(0,min(n-1,i))]
  const dense=[]
  for(let i=0;i<(loop?n:n-1);i++){
    const [a,b,c,d]=[at(i-1),at(i),at(i+1),at(i+2)]
    const len=(p,q)=>sqrt(hypot(...p.map((v,k)=>v-q[k])))
    const h=len(b,c)||1,g=len(a,b)||h,j=len(c,d)||h
    const m0=b.map((v,k)=>h*((v-a[k])/g-(c[k]-a[k])/(g+h)+(c[k]-v)/h))
    const m1=c.map((v,k)=>h*((v-b[k])/h-(d[k]-b[k])/(h+j)+(d[k]-v)/j))
    if(!loop&&i===0)m0.forEach((_,k)=>{m0[k]=1.5*(c[k]-b[k])-.5*m1[k]})
    if(!loop&&i===n-2)m1.forEach((_,k)=>{m1[k]=1.5*(c[k]-b[k])-.5*m0[k]})
    const cuts=max(3,ceil(h*h/.006))
    for(let q=0;q<cuts;q++){
      const t=q/cuts,s=1-t
      dense.push(b.map((v,k)=>v*s*s*(1+2*t)+c[k]*t*t*(1+2*s)+t*s*(s*m0[k]-t*m1[k])))
    }
  }
  if(!loop)dense.push(keys[n-1])
  return spread(dense.map(p=>lay(...p)),step,loop)
}
export function spread(points,step,loop=false){
  const p=loop?[...points,points[0]]:points,run=[0]
  for(let i=1;i<p.length;i++)run.push(run[i-1]+hypot(...p[i].map((v,k)=>v-p[i-1][k])))
  const total=run.at(-1),n=max(1,Math.round(total/step)),out=[]
  for(let i=0,j=1;i<(loop?n:n+1);i++){
    const d=total*i/n
    while(j<p.length-1&&run[j]<d)j++
    const t=(d-run[j-1])/((run[j]-run[j-1])||1)
    out.push(p[j].map((v,k)=>p[j-1][k]+(v-p[j-1][k])*t))
  }
  return out
}

// Rows of points over a stretch of the sheet, every other row shifted.
export function lattice(u0,u1,v0,v1,du=.03,dv=du){
  const out=[],n=max(1,Math.round((v1-v0)/dv)),m=max(1,Math.round((u1-u0)/du))
  for(let j=0;j<=n;j++)for(let i=0;i<=m;i++)out.push([u0+(u1-u0)*(i+(j&1?.5:0))/m,v0+(v1-v0)*j/n,.62*min(du,dv)])
  return out
}

const gradient=(f,[x,y,z],d=.0012)=>[(f(x+d,y,z)-f(x-d,y,z))/(2*d),(f(x,y+d,z)-f(x,y-d,z))/(2*d),(f(x,y,z+d)-f(x,y,z-d))/(2*d)]
// Drop a point that has slid along the skin straight back onto it.
function settle(f,p){
  for(let i=0;i<3;i++){
    const g=gradient(f,p),l=dot(g,g)||1,e=f(...p)/l
    p=[p[0]-g[0]*e,p[1]-g[1]*e,p[2]-g[2]*e]
    if(abs(e)<1e-6)break
  }
  return p
}

// loops: outline first, then holes, each a list of [edge, points on the skin].
// sheet: {to(point)->[u,v], at(u,v)->point} the drawing the triangles are made
// on. fill: extra points [u,v,room]. Returns arrays for the car's right side.
export function cut(f,sheet,loops,fill=[],{rows=3,seam}={}){
  let chains=loops.map(parts=>{
    const points=[],edges=[]
    for(const [edge,list] of parts)for(let i=0;i<list.length;i++){
      const p=list[i]
      if(points.length&&far(points.at(-1),p)<.0011){
        if(i)continue
        edges[points.length-1]=edge
        continue
      }
      points.push(p)
      edges[points.length-1]=edge
    }
    if(far(points[0],points.at(-1))<.0011){points.pop();edges.length=points.length}
    // An edge belongs to the point it starts from.
    return {points,edges}
  })
  let uv,ring,index
  for(let attempt=0;;attempt++){
    uv=[];ring=[]
    const rims=[]
    chains=chains.map(({points,edges},hole)=>{
      const q=points.map(sheet.to)
      let area=0
      q.forEach((a,i)=>{const b=q[(i+1)%q.length];area+=a[0]*b[1]-a[1]*b[0]})
      if(area>0===hole>0){
        points=[...points].reverse()
        const n=edges.length
        edges=points.map((_,i)=>edges[(2*n-2-i)%n])
        q.reverse()
      }
      const start=uv.length,n=q.length
      uv.push(...q)
      ring.push({start,n,edges})
      for(let i=0;i<n;i++)rims.push([start+i,start+(i+1)%n])
      return {points,edges}
    })
    const outline=uv.length
    const cells=new Map(),pitch=.04,key=(a,b)=>Math.floor(a/pitch)*4096+Math.floor(b/pitch)
    // The edges at each height of the drawing, so that a point only has to be
    // held against those it can meet.
    const reach=max(.0055,...fill.map(([,,room=.018])=>room)),strips=new Map(),strip=v=>strips.get(Math.floor(v/pitch))??[]
    for(const rim of rims){
      const [q,s]=[uv[rim[0]][1],uv[rim[1]][1]]
      for(let k=Math.floor((min(q,s)-reach)/pitch);k<=Math.floor((max(q,s)+reach)/pitch);k++){
        if(!strips.has(k))strips.set(k,[])
        strips.get(k).push(rim)
      }
    }
    const within=([u,v])=>{
      let odd=false
      for(const [a,b] of strip(v)){
        const [p,q]=uv[a],[r,s]=uv[b]
        if(q>v!==s>v&&u<(r-p)*(v-q)/(s-q)+p)odd=!odd
      }
      return odd
    }
    const clear=(u,v,room)=>{
      const k=ceil(room/pitch)
      for(let i=-k;i<=k;i++)for(let j=-k;j<=k;j++)
        for(const [a,b,r] of cells.get(key(u+i*pitch,v+j*pitch))||[])if(hypot(a-u,b-v)<min(room,r))return false
      return true
    }
    const keep=(u,v,room)=>{const k=key(u,v);if(!cells.has(k))cells.set(k,[]);cells.get(k).push([u,v,room])}
    const nearEdge=(u,v,room)=>{
      for(const [a,b] of strip(v)){
        const [p,q]=uv[a],[r,s]=uv[b]
        if(u<min(p,r)-reach||u>max(p,r)+reach)continue
        const dx=r-p,dy=s-q,l=dx*dx+dy*dy
        const t=max(0,min(1,((u-p)*dx+(v-q)*dy)/(l||1)))
        if(hypot(p+dx*t-u,q+dy*t-v)<max(min(room,.62*sqrt(l)),.0055))return true
      }
      return false
    }
    for(const [i,[u,v,room=.018]] of fill.entries()){
      if(!clear(u,v,room)||!within([u,v])||nearEdge(u,v,room))continue
      keep(u,v,room)
      // A hair of irregularity settles ties between equally good diagonals.
      uv.push([u+1e-6*((i*7919)%13-6),v+1e-6*((i*104729)%11-5)])
    }
    const cutout=trim(delaunay(uv),rims)
    index=cutout.index
    if(!cutout.missing.length)break
    if(attempt>5)throw Error('This outline crosses itself near '+cutout.missing.slice(0,3).map(([a])=>uv[a].map(v=>v.toFixed(3))).join(' | '))
    const split=new Set(cutout.missing.map(([a])=>a))
    chains=chains.map(({points,edges},c)=>{
      const p=[],e=[]
      points.forEach((q,i)=>{
        p.push(q);e.push(edges[i])
        if(!split.has(ring[c].start+i))return
        const [a,b]=[uv[ring[c].start+i],uv[ring[c].start+(i+1)%points.length]]
        p.push(sheet.at((a[0]+b[0])/2,(a[1]+b[1])/2));e.push(edges[i])
      })
      return {points:p,edges:e}
    })
  }
  const skin=chains.flatMap(c=>c.points),count=uv.length
  const position=uv.map((q,i)=>i<skin.length?skin[i]:sheet.at(...q))
  const normal=position.map(p=>unit(gradient(f,p)))
  const rings=ring.map(({start,n,edges})=>({ids:[...Array(n)].map((_,i)=>start+i),edges}))
  const hand=hemmed(f,{position,normal,index},rings,rows,seam)
  return {...pack(position,normal,index,count),plan:{uv,rings,hand,levels:rows>2?3:min(1,rows)}}
}

// Roll the edges of a sheet over and turn them in. Each ring runs the way its
// triangles do, with an edge for every point it starts from.
function hemmed(f,{position,normal,index},rings,rows,seam){
  // Which way round does the drawing face?
  let turn=0
  for(let i=0;i<index.length;i+=3){
    const [a,b,c]=[position[index[i]],position[index[i+1]],position[index[i+2]]]
    turn+=dot(cross(b.map((v,k)=>v-a[k]),c.map((v,k)=>v-a[k])),normal[index[i]])
  }
  const hand=turn<0?-1:1
  if(hand<0)for(let i=0;i<index.length;i+=3)[index[i+1],index[i+2]]=[index[i+2],index[i+1]]
  for(const {ids,edges} of rings){
    const moved=[],n=ids.length
    for(let i=0;i<n;i++){
      const p=position[ids[i]],N=normal[ids[i]],before=edges[(i+n-1)%n],after=edges[i]
      const side=(a,b)=>unit(cross(b.map((v,k)=>v-a[k]),N).map(v=>v*hand))
      const A=side(position[ids[(i+n-1)%n]],p),B=side(p,position[ids[(i+1)%n]])
      const c=dot(A,B),det=1-c*c
      const push=(a,b)=>{
        if(det<.004)return A.map((v,k)=>(v+B[k])/2*max(a,b))
        const s=(a-b*c)/det,t=(b-a*c)/det,d=A.map((v,k)=>v*s+B[k]*t),l=hypot(...d),most=2.6*max(a,b)
        return l>most?d.map(v=>v*most/l):d
      }
      moved.push({p,N,out:unit(A.map((v,k)=>v+B[k])),in:push(before.inset,after.inset),
        roll:push(before.roll,after.roll),r:max(before.roll,after.roll),depth:max(before.depth,after.depth)})
    }
    moved.forEach((m,i)=>{
      if(hypot(...m.in)>1e-7){
        m.p=settle(f,m.p.map((v,k)=>v-m.in[k]))
        m.N=unit(gradient(f,m.p))
      }
      position[ids[i]]=m.p
      normal[ids[i]]=m.N
    })
    if(!rows)continue
    const levels=[ids]
    const steps=rows>2?[[.7071,.2929,0,.7071,.7071],[1,1,0,0,1],[1,1,1,0,1]]:[[1,1,1,0,1]]
    for(const [o,d,deep,up,flat] of steps){
      const row=[]
      for(const m of moved){
        row.push(position.length)
        position.push(m.p.map((v,k)=>v+m.roll[k]*o-m.N[k]*(m.r*d+m.depth*deep)))
        normal.push(unit(m.N.map((v,k)=>v*up+m.out[k]*flat)))
      }
      levels.push(row)
    }
    for(let i=0;i<n;i++){
      if(!edges[i].depth)continue
      const j=(i+1)%n
      for(let k=1;k<levels.length;k++){
        const a=levels[k-1][i],b=levels[k-1][j],c=levels[k][i],d=levels[k][j]
        if(hand>0)index.push(a,c,b,b,c,d)
        else index.push(a,b,c,b,d,c)
      }
    }
  }
  if(seam)for(let i=0;i<position.length;i++)if(abs(position[i][0])<1e-5){position[i][0]=0;normal[i]=unit([0,normal[i][1],normal[i][2]])}
  return hand
}

// A panel whose rows of points follow a fold. rows: lines on the skin with the
// same number of points in each. edges: first row, far end, last row, near end,
// each one edge or a list with one for every step round the outline.
export function net(f,rows,[first,right,last,left],{seam}={}){
  const m=rows.length,n=rows[0].length,position=rows.flat(),normal=position.map(p=>unit(gradient(f,p))),index=[]
  for(let j=1;j<m;j++)for(let i=1;i<n;i++){const a=(j-1)*n+i-1,d=a+n+1;index.push(a,a+1,d,a,d,d-1)}
  const ids=[],edges=[],go=(edge,k,at)=>{for(let i=0;i<k;i++){ids.push(at(i));edges.push(Array.isArray(edge)?edge[i]:edge)}}
  go(first,n-1,i=>i);go(right,m-1,j=>j*n+n-1);go(last,n-1,i=>m*n-1-i);go(left,m-1,j=>(m-1-j)*n)
  const count=position.length,rings=[{ids,edges}],mean=list=>list.reduce((a,v)=>a+v,0)/list.length
  const run=pairs=>pairs.reduce((a,v)=>[...a,a.at(-1)+max(1e-4,mean(v))],[0])
  const across=run(Array.from({length:n-1},(_,i)=>rows.map(r=>far(r[i],r[i+1])))),up=run(rows.slice(1).map((r,j)=>r.map((p,i)=>far(p,rows[j][i]))))
  const hand=hemmed(f,{position,normal,index},rings,3,seam)
  return {...pack(position,normal,index,count),plan:{uv:rows.flatMap((_,j)=>across.map(u=>[u,up[j]])),rings,hand,levels:3}}
}

export function pack(position,normal,index,face=position.length){
  return {position:Float32Array.from(position.flat()),normal:Float32Array.from(normal.flat()),index:Uint32Array.from(index),face}
}

// Hand a cut panel to a batch. s=-1 mirrors it to the car's left side. The
// light batch of an opponent takes the thinned mesh, and leaves out whatever
// its paint has no tone for.
// The tip of a cone or a doubled row has no direction of its own. Left like that
// its pixels are not even black but undefined, and a reflection that is blurred
// spreads them over half the floor. Take the direction from the faces around.
function mend(p,q,index){
  const lost=new Map()
  for(let i=0;i<q.length/3;i++)if(!(hypot(q[3*i],q[3*i+1],q[3*i+2])>.3))lost.set(i,[[0,0,0],[0,0,0]])
  if(!lost.size)return
  const at=(list,i)=>[list[3*i],list[3*i+1],list[3*i+2]]
  for(let k=0;k<index.length;k+=3){
    const t=[index[k],index[k+1],index[k+2]]
    if(!t.some(i=>lost.has(i)))continue
    const [a,c,d]=t.map(i=>at(p,i)),face=cross(c.map((v,j)=>v-a[j]),d.map((v,j)=>v-a[j]))
    for(const i of t)if(lost.has(i)){
      const [faces,near]=lost.get(i)
      for(let j=0;j<3;j++){faces[j]+=face[j];for(const o of t)if(!lost.has(o))near[j]+=q[3*o+j]}
    }
  }
  for(const [i,[faces,near]] of lost){
    const n=hypot(...faces)>1e-12?faces:hypot(...near)>1e-6?near:[0,1,0],l=hypot(...n)
    for(let j=0;j<3;j++)q[3*i+j]=n[j]/l
  }
}
export function lay(b,mat,mesh,uv,s=1){
  if(b.compact&&!(mat&&(mesh=thin(mesh))))return
  const {position,normal,index,far}=mesh,n=position.length/3,g=new BufferGeometry()
  const p=new Float32Array(position),q=new Float32Array(normal),t=new Float32Array(2*n)
  mend(p,q,index)
  const turned=list=>{
    const k=Array.from(list)
    if(s<0)for(let i=0;i<k.length;i+=3){const a=k[i+1];k[i+1]=k[i+2];k[i+2]=a}
    return k
  }
  if(s<0)for(let i=0;i<n;i++){p[3*i]*=-1;q[3*i]*=-1}
  for(let i=0;i<n;i++){
    const [a,c]=uv?uv(p[3*i],p[3*i+1],p[3*i+2],s):[p[3*i],p[3*i+1]]
    t[2*i]=a;t[2*i+1]=c
  }
  g.setAttribute('position',new Float32BufferAttribute(p,3))
  g.setAttribute('normal',new Float32BufferAttribute(q,3))
  g.setAttribute('uv',new Float32BufferAttribute(t,2))
  g.setIndex(turned(index))
  if(far)g.userData.far=turned(far)
  b.add(mat,g)
}

// A strip that follows a line on the skin: the dark bottom of a shut line, a
// weatherstrip or a moulding. section: [across, height above the skin] pairs.
export function strip(f,points,section,{loop=false,caps=false}={}){
  const position=[],normal=[],index=[],n=points.length,m=section.length
  const norm=points.map(p=>unit(gradient(f,p)))
  const flat=section.slice(1).map((b,i)=>{const a=section[i];return unit([a[1]-b[1],b[0]-a[0],0])})
  for(let i=0;i<n;i++){
    const N=norm[i],a=points[loop?(i+n-1)%n:max(0,i-1)],b=points[loop?(i+1)%n:min(n-1,i+1)]
    const S=unit(cross(b.map((v,k)=>v-a[k]),N))
    section.forEach(([x,h],j)=>{
      position.push(points[i].map((v,k)=>v+S[k]*x+N[k]*h))
      const e=flat[max(0,j-1)],g=flat[min(m-2,j)]
      normal.push(unit(N.map((v,k)=>v*(e[1]+g[1])+S[k]*(e[0]+g[0]))))
    })
  }
  for(let i=0;i<(loop?n:n-1);i++)for(let j=1;j<m;j++){
    const a=i*m+j-1,b=a+1,c=((i+1)%n)*m+j-1,d=c+1
    index.push(a,b,c,b,d,c)
  }
  // Agree with the normals whichever way the line was drawn.
  let turn=0
  for(let i=0;i<index.length;i+=3){
    const [a,b,c]=[position[index[i]],position[index[i+1]],position[index[i+2]]]
    turn+=dot(cross(b.map((v,k)=>v-a[k]),c.map((v,k)=>v-a[k])),normal[index[i]])
  }
  if(turn<0)for(let i=0;i<index.length;i+=3)[index[i+1],index[i+2]]=[index[i+2],index[i+1]]
  if(caps)for(const i of [0,n-1]){
    const at=position.length,T=unit(points[i].map((v,k)=>v-points[i?i-1:1][k]))
    for(let j=0;j<m;j++){position.push([...position[i*m+j]]);normal.push(T)}
    for(let j=2;j<m;j++){
      const [a,b,c]=[position[at],position[at+j-1],position[at+j]]
      const w=dot(cross(b.map((v,k)=>v-a[k]),c.map((v,k)=>v-a[k])),T)
      index.push(at,...(w>0?[at+j-1,at+j]:[at+j,at+j-1]))
    }
  }
  return {...pack(position,normal,index),grid:{u:m,v:n,ringV:loop}}
}
export {gradient,unit,settle}
