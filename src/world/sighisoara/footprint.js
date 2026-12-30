import {signedArea} from './town.js'

// Plan geometry for the mapped outlines. Rings run so that the outside of
// the edge from a to b lies along (dz,-dx). Every edge keeps the number of
// the wall it came from, or -1 where a wing was cut from the main range.
export const outward=(a,b)=>{
  const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)||1
  return [dz/l,-dx/l]
}
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0])

// Drop doubled points and those on a straight wall.
export function tidy(ring,reach=.22){
  const p=ring.map(q=>[q[0],q[1]])
  for(let again=true;again&&p.length>3;){
    again=false
    let worst=reach,at=-1
    for(let i=0;i<p.length;i++){
      const a=p[(i+p.length-1)%p.length],b=p[i],c=p[(i+1)%p.length]
      const l=Math.hypot(c[0]-a[0],c[1]-a[1])
      const d=l<.05?0:Math.abs((c[0]-a[0])*(b[1]-a[1])-(c[1]-a[1])*(b[0]-a[0]))/l
      if(d<worst){worst=d;at=i}
    }
    if(at>=0){p.splice(at,1);again=true}
  }
  return p
}

// A roof runs straight on over the small steps of the wall below it. Take
// each step out on the wider side and remember which wall every edge tops.
export function straighten(ring,reach=1.3){
  let p=ring.map(q=>[q[0],q[1]]),tags=ring.map((_,i)=>i)
  for(let again=true;again&&p.length>4;){
    again=false
    const n=p.length
    let short=reach,at=-1
    for(let i=0;i<n;i++){
      const a=p[(i+n-1)%n],b=p[i],c=p[(i+1)%n],d=p[(i+2)%n],l=Math.hypot(c[0]-b[0],c[1]-b[1])
      const u=[b[0]-a[0],b[1]-a[1]],v=[d[0]-c[0],d[1]-c[1]],k=(Math.hypot(...u)*Math.hypot(...v))||1
      if(l<short&&(u[0]*v[0]+u[1]*v[1])/k>.86&&Math.min(Math.hypot(...u),Math.hypot(...v))>l){short=l;at=i}
    }
    if(at<0)break
    const without=k=>p.filter((_,j)=>j!==k),next=(at+1)%n
    const drop=signedArea(without(at))>signedArea(without(next))?at:next
    // The step itself vanishes, so its wall gives way to the one beside it.
    if(drop===next)tags[at]=tags[next]
    p=without(drop);tags=tags.filter((_,j)=>j!==drop)
    again=true
  }
  // What is left of a step is a slight bend. Draw the longer wall through it.
  for(let i=0;i<p.length&&p.length>4;i++){
    const n=p.length,k=(i+n-1)%n,a=p[k],b=p[i],c=p[(i+1)%n],l=Math.hypot(c[0]-a[0],c[1]-a[1])||1
    if(Math.abs((c[0]-a[0])*(b[1]-a[1])-(c[1]-a[1])*(b[0]-a[0]))/l>.5||(b[0]-a[0])*(c[0]-b[0])+(b[1]-a[1])*(c[1]-b[1])<0)continue
    if(Math.hypot(c[0]-b[0],c[1]-b[1])>Math.hypot(b[0]-a[0],b[1]-a[1]))tags[k]=tags[i]
    p.splice(i,1);tags.splice(i,1);i--
  }
  return {ring:p,tags}
}

// Cut a bent outline into straight ranges at its inner corners.
export function ranges(ring,tags=ring.map((_,i)=>i),depth=0){
  const n=ring.length
  let best
  if(depth<7)for(let i=0;i<n;i++){
    const a=ring[(i+n-1)%n],b=ring[i],c=ring[(i+1)%n]
    const bend=cross(a,b,c)/((Math.hypot(b[0]-a[0],b[1]-a[1])*Math.hypot(c[0]-b[0],c[1]-b[1]))||1)
    if(bend>-.12)continue
    // Carry either wall on through the building to the far side.
    for(const [from,ray] of [[a,[b[0]-a[0],b[1]-a[1]]],[c,[b[0]-c[0],b[1]-c[1]]]]){
      const l=Math.hypot(...ray)||1,dx=ray[0]/l,dz=ray[1]/l
      let near=Infinity,edge=-1
      for(let k=0;k<n;k++){
        if(k===i||k===(i+n-1)%n)continue
        const p=ring[k],q=ring[(k+1)%n],ex=q[0]-p[0],ez=q[1]-p[1],det=dx*ez-dz*ex
        if(Math.abs(det)<1e-6)continue
        const t=((p[0]-b[0])*ez-(p[1]-b[1])*ex)/det,u=((p[0]-b[0])*dz-(p[1]-b[1])*dx)/det
        if(t>.05&&u>-.001&&u<1.001&&t<near){near=t;edge=k}
      }
      if(edge<0)continue
      if(!best||near<best.near)best={near,edge,i,point:[b[0]+dx*near,b[1]+dz*near]}
    }
  }
  if(!best)return [{ring,tags}]
  const {i,edge,point}=best
  const walk=(from,to)=>{
    const out=[],tag=[]
    for(let k=from;;k=(k+1)%n){out.push(ring[k]);tag.push(tags[k]);if(k===to)break}
    return [out,tag]
  }
  // From the corner on to the wall that was hit, and from there back.
  const [p,pt]=walk(i,edge),[q,qt]=walk((edge+1)%n,(i+n-1)%n)
  p.push(point);pt.push(-1)
  q.push(ring[i]);qt.push(-1)
  q.unshift(point);qt.unshift(tags[edge])
  const out=[]
  for(const [r,t] of [[p,pt],[q,qt]]){
    const clean=[],keep=[]
    for(let k=0;k<r.length;k++){
      const next=r[(k+1)%r.length]
      if(Math.hypot(next[0]-r[k][0],next[1]-r[k][1])<.12)continue
      clean.push(r[k]);keep.push(t[k])
    }
    if(clean.length>2&&signedArea(clean)>2.2)out.push(...ranges(clean,keep,depth+1))
  }
  return out.length?out:[{ring,tags}]
}

// The heading of the longer side of the smallest box round a ring.
export function mainAxis(ring){
  let best
  for(let i=0;i<ring.length;i++){
    const a=ring[i],b=ring[(i+1)%ring.length],l=Math.hypot(b[0]-a[0],b[1]-a[1])
    if(l<.6)continue
    const c=(b[0]-a[0])/l,s=(b[1]-a[1])/l
    let u0=Infinity,u1=-Infinity,v0=Infinity,v1=-Infinity
    for(const p of ring){
      const u=p[0]*c+p[1]*s,v=-p[0]*s+p[1]*c
      u0=Math.min(u0,u);u1=Math.max(u1,u);v0=Math.min(v0,v);v1=Math.max(v1,v)
    }
    const w=u1-u0,h=v1-v0
    if(!best||w*h<best.area-.01)best={area:w*h,c,s,long:w,wide:h}
  }
  if(best.wide>best.long)best={area:best.area,c:-best.s,s:best.c,long:best.wide,wide:best.long}
  return best
}

// Keep the part of a convex polygon where value() is not above zero. Each
// side carries a label, and the cut gets its own.
export function trim(poly,value,label){
  const out=[]
  for(let i=0;i<poly.length;i++){
    const a=poly[i],b=poly[(i+1)%poly.length],fa=value(a.x,a.z),fb=value(b.x,b.z)
    if(fa<=1e-7)out.push(a)
    if(fa<=1e-7!==fb<=1e-7){
      const t=fa/(fa-fb),x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t
      out.push(fa<=1e-7?{x,z,side:label}:{x,z,side:a.side})
    }
  }
  return out.filter((p,i)=>{
    const q=out[(i+1)%out.length]
    return Math.hypot(p.x-q.x,p.z-q.z)>.004
  })
}

// Where two offset walls meet, in order round the ring.
export function widen(lines){
  const n=lines.length,out=[]
  for(let i=0;i<n;i++){
    const a=lines[(i+n-1)%n],b=lines[i],det=a.nx*b.nz-a.nz*b.nx
    const ca=a.nx*a.px+a.nz*a.pz+a.over,cb=b.nx*b.px+b.nz*b.pz+b.over
    // Two walls that hardly turn, or a long wing beside a short eave, would
    // meet far outside the house. Cut that corner off square.
    const x=(ca*b.nz-cb*a.nz)/det,z=(a.nx*cb-b.nx*ca)/det
    if(Math.abs(det)>.09&&Math.hypot(x-b.px,z-b.pz)<1.6*Math.hypot(a.over,b.over)+.05)out.push({x,z,side:i})
    else{
      if(Math.abs(a.over-b.over)>.01||Math.abs(det)>.09)out.push({x:b.px+a.nx*a.over,z:b.pz+a.nz*a.over,side:i-.5})
      out.push({x:b.px+b.nx*b.over,z:b.pz+b.nz*b.over,side:i})
    }
  }
  return out
}
