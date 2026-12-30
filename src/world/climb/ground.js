import {clamp,mix,smooth,noise} from '../core.js'

// The ground beside a hillclimb. The height survey gives the hills. Every
// length of road nearby then limits it: no lower than the fill under the road
// and no higher than the cut beside it, so stacked hairpins never bury each
// other. What the land itself looks like is up to each course.
// The strip of gravel beside the road reaches 2.22 m out and has to lie on
// level ground, or its edge shows through the grass.
const verge=2.36,berm=2.46

// Distance to the edge of a ring of corners, negative inside.
export function ringDistance(ring,x,z){
  let best=Infinity,inside=false
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [ax,az]=ring[j],[bx,bz]=ring[i],dx=bx-ax,dz=bz-az
    const t=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1))
    best=Math.min(best,Math.hypot(x-ax-t*dx,z-az-t*dz))
    if((az>z)!==(bz>z)&&x<ax+(z-az)/(bz-az)*(bx-ax))inside=!inside
  }
  return inside?-best:best
}
const boxed=pad=>{
  const ring=pad.ring||[[pad.x-pad.r,pad.z-pad.r],[pad.x+pad.r,pad.z+pad.r]],m=pad.soft+1
  return {...pad,box:[Math.min(...ring.map(p=>p[0]))-m,Math.max(...ring.map(p=>p[0]))+m,Math.min(...ring.map(p=>p[1]))-m,Math.max(...ring.map(p=>p[1]))+m]}
}
const within=(b,x,z)=>x>b[0]&&x<b[1]&&z>b[2]&&z<b[3]
const outside=(p,x,z)=>p.ring?ringDistance(p.ring,x,z):Math.hypot(x-p.x,z-p.z)-p.r

// relief(x,z,h,steep): what to add to the smooth survey.
// cut(s), fill(s): how steep the banks may stand.
// pads: level ground, {ring|x,z,r, y, soft}, where y may be a function of the place. sheer(x,z) is a narrower soft
// edge, where a wall holds the ground.
// crest(s,side,d): how far above the road the land may rise, d metres from its
// middle on one side (-1 left), where a view has to stay open.
// kept(x,z,h,y): true where nothing may grow or lie.
export function climbGround({track,survey,samples,stride,margin,nearby,approach,pad},{relief,cut,fill,crest,pads=[],kept=()=>false}){
  const X=Float64Array.from(samples,p=>p.x),Z=Float64Array.from(samples,p=>p.z),Y=Float64Array.from(samples,p=>p.y)
  const bank=Float64Array.from(samples,p=>p.bank||0),at=k=>k*stride-margin
  const cuts=Float64Array.from(samples,(_,k)=>cut(at(k))),fills=Float64Array.from(samples,(_,k)=>fill(at(k)))
  // On the inside of the tightest hairpins the deck twists faster than the
  // ground can follow, so the ground lies a little deeper there.
  const under=Float64Array.from(samples,p=>.095+.03*smooth(.07,.082,Math.abs(p.curvature||0)))
  const level=pads.map(boxed),near={}
  function limits(x,z){
    const list=nearby(Math.floor(x/16),Math.floor(z/16))
    let best=Infinity,low=-Infinity,high=Infinity
    for(let i=0;i<list.length;i++){
      const k=list[i],dx=X[k+1]-X[k],dz=Z[k+1]-Z[k]
      const t=clamp(((x-X[k])*dx+(z-Z[k])*dz)/(dx*dx+dz*dz||1))
      const u=x-X[k]-t*dx,v=z-Z[k]-t*dz,d=Math.hypot(u,v)
      const side=clamp(u*-dz+v*dx<0?-d:d,-pad-2.4,pad+2.4)
      const y=mix(Y[k],Y[k+1],t)+mix(bank[k],bank[k+1],t)*side
      const a=y-under[k]-fills[k]*Math.max(0,d-pad-verge),b=y-under[k]+cuts[k]*Math.max(0,d-pad-berm)
      low=Math.max(low,a);high=Math.min(high,b)
      if(d<best){best=d;near.d=d;near.low=a;near.high=b;near.s=at(k)+t*stride;near.y=y;near.side=u*-dz+v*dx<0?-1:1}
    }
    near.all=low;near.top=high
    return near
  }
  function levelled(x,z,h){
    for(const p of level){
      if(!within(p.box,x,z))continue
      h=mix(typeof p.y==='function'?p.y(x,z):p.y,h,smooth(0,p.sheer?.(x,z)??p.soft,outside(p,x,z)))
    }
    return h
  }
  function natural(x,z,ease=1){
    const h=survey(x,z)
    const dx=survey(x+9,z)-survey(x-9,z),dz=survey(x,z+9)-survey(x,z-9)
    return levelled(x,z,h+ease*relief(x,z,h,Math.hypot(dx,dz)/18))
  }
  function elevation(x,z){
    if(approach(x,z)>=104)return natural(x,z)
    const q=limits(x,z)
    let h=natural(x,z,smooth(pad+1,pad+34,q.d))
    h=clamp(h,q.all,Math.max(q.all,q.top))
    if(crest)h=Math.min(h,q.y+crest(q.s,q.side,q.d))
    h=clamp(h,q.low,q.high)
    const out=q.d-pad-verge
    if(out>0){
      const wild=smooth(.2,3.5,out)*(1-smooth(18,34,out))
      h+=wild*(.42*(noise(x*.21,z*.23)-.5)+.17*(noise(x*.63,z*.59)-.5))
    }
    return h
  }
  // Only things with a height are kept away from the course itself elsewhere.
  return {elevation,natural,kept,above(){}}
}
