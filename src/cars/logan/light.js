import {delaunay,trim} from './delaunay.js'

// Battle opponents wear the same skin with fewer points. Every mesh picks those
// of its own points that describe it best: once for a car on your bumper and,
// from these, once more for a car in the distance. There is no second drawing,
// so the light car can never differ in shape from the one in the garage.
const {hypot,abs,max,min,round}=Math
// tol: how far a flat piece may stray from the skin. reach: its longest side, so
// that a dent always finds metal to move.
const near={tol:.0021,reach:.115},far={tol:.012,reach:.42}
// Parts smaller than this are left out altogether.
const least=.03
// A flat piece also bends the reflections. Weigh that by the size of the piece.
const gloss=.1

// Longest runs of a set of parallel lines that one straight piece can stand for.
// at(i,k) is point i of line k.
function stations({position:p,normal:q},n,lines,at,{tol,reach},fixed=[]){
  const keep=[0]
  const span=(a,b)=>{
    let split=0,worst=tol,long=0
    if(b>a+1)for(let k=0;k<lines;k++){
      const i=3*at(a,k),j=3*at(b,k),x=p[i],y=p[i+1],z=p[i+2],dx=p[j]-x,dy=p[j+1]-y,dz=p[j+2]-z
      const l=dx*dx+dy*dy+dz*dz,size=Math.sqrt(l)
      long=max(long,size)
      for(let c=a+1;c<b;c++){
        const e=3*at(c,k),u=p[e]-x,v=p[e+1]-y,w=p[e+2]-z
        const t=l>1e-12?max(0,min(1,(u*dx+v*dy+w*dz)/l)):0
        const off=hypot(u-dx*t,v-dy*t,w-dz*t)
        const bend=hypot(q[e]-q[i]-(q[j]-q[i])*t,q[e+1]-q[i+1]-(q[j+1]-q[i+1])*t,q[e+2]-q[i+2]-(q[j+2]-q[i+2])*t)
        const miss=off+gloss*size*bend
        if(miss>worst){worst=miss;split=c}
      }
    }
    if(!split&&long>reach&&b>a+1)split=round((a+b)/2)
    if(split){span(a,split);span(split,b)}
    else keep.push(b)
  }
  for(const stop of [...fixed,n-1])if(stop>keep.at(-1))span(keep.at(-1),stop)
  return keep
}

// Triangles that agree with the normals of their corners.
function facing({position:p,normal:q},index){
  let turn=0
  const out=[]
  for(let i=0;i<index.length;i+=3){
    const [a,b,c]=[3*index[i],3*index[i+1],3*index[i+2]]
    const u=[p[b]-p[a],p[b+1]-p[a+1],p[b+2]-p[a+2]],v=[p[c]-p[a],p[c+1]-p[a+1],p[c+2]-p[a+2]]
    const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]
    if(hypot(...n)<1e-10)continue
    turn+=n[0]*(q[a]+q[b]+q[c])+n[1]*(q[a+1]+q[b+1]+q[c+1])+n[2]*(q[a+2]+q[b+2]+q[c+2])
    out.push(index[i],index[i+1],index[i+2])
  }
  if(turn<0)for(let i=0;i<out.length;i+=3)[out[i+1],out[i+2]]=[out[i+2],out[i+1]]
  return out
}

function thinGrid(mesh){
  const {u,v,ringU,ringV}=mesh.grid,U=u+!!ringU,V=v+!!ringV,at=(i,j)=>(j%v)*u+i%u
  const half=(n,ring)=>ring?[round(n/2)]:[]
  const cells=(xs,ys)=>{
    const out=[]
    for(let j=1;j<ys.length;j++)for(let i=1;i<xs.length;i++){
      const a=at(xs[i-1],ys[j-1]),b=at(xs[i],ys[j-1]),c=at(xs[i-1],ys[j]),d=at(xs[i],ys[j])
      out.push(a,b,d,a,d,c)
    }
    return facing(mesh,out)
  }
  const xs=stations(mesh,U,V,at,near,half(u,ringU)),ys=stations(mesh,V,U,(j,i)=>at(i,j),near,half(v,ringV))
  const X=stations(mesh,xs.length,ys.length,(i,j)=>at(xs[i],ys[j]),far),Y=stations(mesh,ys.length,xs.length,(j,i)=>at(xs[i],ys[j]),far)
  return gather(mesh,cells(xs,ys),cells(X.map(i=>xs[i]),Y.map(j=>ys[j])))
}

function thinFan(mesh){
  const n=mesh.fan,at=i=>i%n,tip=ids=>facing(mesh,ids.slice(1).flatMap((b,i)=>[n,at(ids[i]),at(b)]))
  const rim=stations(mesh,n+1,1,at,near,[round(n/2)]),wide=stations(mesh,rim.length,1,i=>at(rim[i]),far)
  return gather(mesh,tip(rim),tip(wide.map(i=>rim[i])))
}

// The outline first, then inner points wherever the flat pieces miss the skin
// by most, until none misses it by more than allowed.
function choose({position:p,normal:q,plan:{uv}},rings,inner,rule){
  const loops=rings.map(({ids,edges})=>{
    const n=ids.length,corners=ids.flatMap((_,i)=>edges[i]!==edges[(i+n-1)%n]?[i]:[]),start=corners[0]??0
    const at=i=>ids[(start+i)%n],stops=corners.length>1?corners.slice(1).map(i=>i-start):[round(n/2)]
    const kept=stations({position:p,normal:q},n+1,1,at,rule,stops).slice(0,-1).map(i=>(start+i)%n)
    return {ids:kept.map(i=>ids[i]),edges:kept.map(i=>edges[i])}
  })
  const points=loops.flatMap(l=>l.ids),used=new Set(points),added=[]
  const add=id=>{used.add(id);points.push(id);added.push(id)}
  // An even scatter first.
  const rim=points.slice(),apart=(a,b,d)=>hypot(p[3*a]-p[3*b],p[3*a+1]-p[3*b+1],p[3*a+2]-p[3*b+2])>=d
  for(const id of inner)if(added.every(o=>apart(o,id,.8*rule.reach))&&rim.every(o=>apart(o,id,.45*rule.reach)))add(id)
  for(let round=0;;round++){
    const mesh=delaunay(points.map(i=>uv[i])),{V,N,X,Y,n}=mesh,rims=[]
    let base=0
    for(const {ids} of loops){ids.forEach((_,i)=>rims.push([base+i,base+(i+1)%ids.length]));base+=ids.length}
    const {index,state,missing}=trim(mesh,rims)
    const lost=[]
    // A long edge that an inner point has cut in two: give it back a corner.
    if(missing.length&&round<12){
      let at=0
      for(const [r,l] of loops.entries()){
        const all=rings[r].ids
        for(const [a,b] of missing)if(a>=at&&a<at+l.ids.length){
          const i=all.indexOf(points[a]),j=all.indexOf(points[b]),gap=(j-i+all.length)%all.length
          if(gap>1)lost.push([r,l.ids[a-at],(i+(gap>>1))%all.length])
        }
        at+=l.ids.length
      }
    }
    if(lost.length){
      for(const [r,before,k] of lost){
        const l=loops[r],i=l.ids.indexOf(before)
        l.ids.splice(i+1,0,rings[r].ids[k]);l.edges.splice(i+1,0,rings[r].edges[k])
        used.add(rings[r].ids[k])
      }
      points.length=0
      points.push(...loops.flatMap(l=>l.ids),...added)
      continue
    }
    const worst=new Map()
    let t=state.findIndex(v=>v===1)
    if(round<12)for(const id of inner){
      if(used.has(id))continue
      const [x,y]=uv[id]
      search:for(let step=0;step<400&&t>=0;step++){
        for(let k=0;k<3;k++){
          const e=(k+step)%3,a=V[3*t+e],b=V[3*t+(e+1)%3]
          if((X[b]-X[a])*(y-Y[a])-(Y[b]-Y[a])*(x-X[a])<0){t=N[3*t+e];continue search}
        }
        break
      }
      if(t<0||V[3*t]>=n||V[3*t+1]>=n||V[3*t+2]>=n||state[t]!==1){if(t<0)t=state.findIndex(v=>v===1);continue}
      const [a,b,c]=[V[3*t],V[3*t+1],V[3*t+2]],area=(X[b]-X[a])*(Y[c]-Y[a])-(Y[b]-Y[a])*(X[c]-X[a])||1
      const wb=((x-X[a])*(Y[c]-Y[a])-(y-Y[a])*(X[c]-X[a]))/area,wc=((X[b]-X[a])*(y-Y[a])-(Y[b]-Y[a])*(x-X[a]))/area,wa=1-wb-wc
      const [i,j,k,o]=[3*points[a],3*points[b],3*points[c],3*id]
      const d=[0,1,2].map(e=>p[o+e]-wa*p[i+e]-wb*p[j+e]-wc*p[k+e]),m=[0,1,2].map(e=>wa*q[i+e]+wb*q[j+e]+wc*q[k+e]),l=hypot(...m)||1
      const size=max(hypot(p[i]-p[j],p[i+1]-p[j+1],p[i+2]-p[j+2]),hypot(p[i]-p[k],p[i+1]-p[k+1],p[i+2]-p[k+2]),hypot(p[k]-p[j],p[k+1]-p[j+1],p[k+2]-p[j+2]))
      const miss=abs(d[0]*q[o]+d[1]*q[o+1]+d[2]*q[o+2])+gloss*size*hypot(m[0]/l-q[o],m[1]/l-q[o+1],m[2]/l-q[o+2])
      if(miss>rule.tol&&miss>(worst.get(t)?.[0]||0))worst.set(t,[miss,id])
    }
    if(!worst.size)return {loops,inner:added,index:index.map(i=>points[i])}
    for(const [,id] of worst.values())add(id)
  }
}

function thinPanel(mesh){
  const {plan:{uv,rings,hand,levels}}=mesh,rim=new Set(rings.flatMap(r=>r.ids))
  const close=choose(mesh,rings,uv.flatMap((_,i)=>rim.has(i)?[]:[i]),near),wide=choose(mesh,close.loops,close.inner,far)
  const turned=list=>{
    if(hand<0)for(let i=0;i<list.length;i+=3)[list[i+1],list[i+2]]=[list[i+2],list[i+1]]
    return list
  }
  const index=turned(close.index)
  // One row turns the edge in, straight down to where the metal ends.
  if(levels){
    let start=uv.length
    for(const [r,{ids,edges}] of close.loops.entries()){
      const all=rings[r].ids,n=all.length,deep=id=>start+(levels-1)*n+all.indexOf(id)
      ids.forEach((a,i)=>{
        if(!edges[i].depth)return
        const b=ids[(i+1)%ids.length],c=deep(a),d=deep(b)
        if(hand>0)index.push(a,c,b,b,c,d)
        else index.push(a,b,c,b,d,c)
      })
      start+=levels*n
    }
  }
  return gather(mesh,index,turned(wide.index))
}

// Only the points that are still in use.
function gather({position:p,normal:q},index,low){
  const at=new Map(),position=[],normal=[]
  const id=i=>{
    let k=at.get(i)
    if(k==null){
      at.set(i,k=position.length/3)
      position.push(p[3*i],p[3*i+1],p[3*i+2]);normal.push(q[3*i],q[3*i+1],q[3*i+2])
    }
    return k
  }
  const all=index.map(id)
  return {position,normal,index:all,far:low.map(id)}
}
function part(mesh,test){
  const {normal:n}=mesh,pick=index=>{
    const out=[]
    for(let i=0;i<index.length;i+=3){
      const k=[index[i],index[i+1],index[i+2]],m=[0,1,2].map(e=>n[3*k[0]+e]+n[3*k[1]+e]+n[3*k[2]+e]),l=hypot(...m)||1
      if(test(m.map(v=>v/l)))out.push(...k)
    }
    return out
  }
  return gather(mesh,pick(mesh.index),pick(mesh.far))
}

const done=new WeakMap()
export function thin(mesh){
  if(done.has(mesh))return done.get(mesh)
  let out=null
  if(mesh.whole)out=part(thin(mesh.whole),mesh.test)
  else if(large(mesh))out=mesh.plan?thinPanel(mesh):mesh.grid?thinGrid(mesh):mesh.fan?thinFan(mesh):null
  done.set(mesh,out)
  return out
}
function large({position:p}){
  const low=[Infinity,Infinity,Infinity],high=[-Infinity,-Infinity,-Infinity]
  for(let i=0;i<p.length;i++){low[i%3]=min(low[i%3],p[i]);high[i%3]=max(high[i%3],p[i])}
  return max(...high.map((v,k)=>v-low[k]))>=least
}
