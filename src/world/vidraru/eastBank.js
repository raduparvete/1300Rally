import * as T from 'three'
import {point,random} from '../core.js'
import {paleMasonry,stoneBatch} from '../masonry.js'
import {crestOver,steps,terrace,terraceEdge,tower} from './sites.js'

// What stands at the east end of the dam: the stair tower with its stone
// core, the terrace on the rock with a long roof, and the stepped walls.
const roofFloor=3.4,storey=(terrace.top-roofFloor)/5
const ochre=0xd2c49c,pale=0xdcd6c8,rail=0xb9bcb8,green=0x3f6a4e

const frame=(x,z,y,heading)=>({x,y,z,heading,bank:0,slope:0})
function builder(batch,f){
  const P=(u,y,v)=>point(f,u,y,v)
  function slab(u0,u1,v0,v1,y0,y1,light=1,tone=pale,scale=2.6){
    const face=v=>[P(u0,y0,v),P(u1,y0,v),P(u1,y1,v),P(u0,y1,v)]
    batch.block(face(v0),face(v1),light,scale,tone)
  }
  return {P,slab}
}
// Posts and three rails along a line of points.
function railing(m,line,{high=1.02,every=1.45,hex=rail,rails=[1,.68,.36],thick=.045}={}){
  for(let i=1;i<line.length;i++){
    const a=line[i-1],b=line[i],l=a.distanceTo(b),n=Math.max(1,Math.round(l/every))
    for(const h of rails)m.beam(a.clone().setY(a.y+high*h),b.clone().setY(b.y+high*h),thick,thick,hex)
    for(let k=i>1?1:0;k<=n;k++){
      const p=a.clone().lerp(b,k/n)
      m.beam(p,p.clone().setY(p.y+high),thick,thick,hex)
    }
  }
}

function stairTower(w,crest){
  const f=frame(tower.x,tower.z,crest,tower.heading),m=w.details,rng=random(3307)
  const batch=stoneBatch(w,'Vidraru • stair tower',83),{P,slab}=builder(batch,f)
  const core=1.55,out=2.9,top=22.4
  // The core is faced with slabs of pale sandstone, no two quite alike.
  const rows=26,low=-9
  for(let side=0;side<4;side++)for(let i=0;i<rows;i++)for(let k=0;k<4;k++){
    const a=-core+k*core/2,b=a+core/2,y=top*i/rows,h=y+top/rows
    const at=(t,y)=>side===0?P(t,y,core):side===1?P(core,y,-t):side===2?P(-t,y,-core):P(-core,y,t)
    const pick=rng(),tone=pick<.2?0xcdbb98:pick<.5?0xddd2b8:pick<.8?0xe2dccb:0xc9c4b6
    batch.quad(at(a,y),at(b,y),at(b,h),at(a,h),1.18+.34*rng(),3.1,tone)
  }
  slab(-core+.01,core-.01,-core+.01,core-.01,low,.1,.8)
  slab(-core-.05,core+.05,-core-.05,core+.05,top,top+.12,.55,0x5b5a56)
  for(const u of [-1,0,1])m.box(P(u,top+.28,core-.1),.3,.24,.3,f.heading,0x1d1f20)
  m.beam(P(-1,top,-1),P(-1,top+3.4,-1),.035,.035,0xb7bab8)
  // Flat roof with a deep yellow edge.
  const eaves=16.95
  slab(-out-.15,out+.15,-out-.15,out+.15,eaves,eaves+1,1.5,ochre)
  slab(-out-.5,out+.5,-out-.5,out+.5,eaves+1,eaves+1.1,.5,0x4a4a48)
  // Landings on three sides, a flight of steps on the side of the terrace.
  for(let i=1;i<=5;i++){
    const y=roofFloor+storey*i,below=y-storey
    slab(-out,out,core,out,y-.17,y,1.25)
    slab(core,out,-out,core,y-.17,y,1.2)
    slab(-out,-core,-out,core,y-.17,y,1.2)
    const treads=12
    for(let k=0;k<treads;k++){
      const u=-core+2*core*k/treads,h=below+storey*(k+1)/treads
      slab(u,u+2*core/treads+.02,-out+.08,-core,h-.3,h,1.05+.15*rng())
    }
    const lift=(p,h)=>p.clone().setY(p.y+h)
    railing(m,[P(-out,y,-out),P(-out,y,out),P(out,y,out),P(out,y,i===5?-1:-out)])
    railing(m,[P(-core,below,-out),P(core,y,-out)],{every:1.05})
    // A lighter band of sheet behind the rail, as on the real one.
    for(const [a,b] of [[P(-out+.03,y,-out),P(-out+.03,y,out)],[P(-out,y,out-.03),P(out,y,out-.03)]])
      batch.quad(lift(a,.1),lift(b,.1),lift(b,.46),lift(a,.46),1.2,2,0xd0d3d0)
  }
  // Under it a low hall with a terrace on its roof, level with the road.
  const west=-10.8,east=3.7,front=3.35,rear=-3.5
  slab(west,east,rear,front,-.35,.02,.9)
  slab(west,east,rear,front,roofFloor-.62,roofFloor,1.35)
  slab(west+.3,east-.3,rear,rear+.35,0,roofFloor-.6,.8)
  for(let u=west+.5;u<east;u+=3.42)slab(u,u+.34,front-.75,front-.41,0,roofFloor-.6,1.1)
  slab(-7.6,-3.1,-2.6,1.7,.02,2.5,1.45,0xe3d49a)
  for(const [u,hex] of [[-6.9,0x31566f],[-5.4,0x9fb0b4],[-3.95,0x31566f]])
    batch.quad(P(u,.05,1.73),P(u+.95,.05,1.73),P(u+.95,2.1,1.73),P(u,2.1,1.73),1.1,2,hex)
  slab(west+.4,east-.4,rear+.3,front-.6,-15,-.35,.5)
  railing(m,[P(west+.1,roofFloor,rear),P(west+.1,roofFloor,front-.1),P(east-.1,roofFloor,front-.1),P(east-.1,roofFloor,rear)],{hex:0xd9dad4})
  // The bridge across to the terrace.
  const y=terrace.top
  slab(-.95,1,-9.3,-core,y-.34,y,1.15)
  for(const u of [-.8,.72])slab(u,u+.16,-9.3,-out,y-.74,y-.34,.85)
  slab(-.8,.85,-7.6,-7,y-9,y-.34,.85)
  railing(m,[P(-.9,y,-out),P(-.9,y,-9.2)]);railing(m,[P(.95,y,-out),P(.95,y,-9.2)])
  batch.finish(paleMasonry(w),1100)
  if(!w.course)return
  const solid=(u0,u1,v0,v1,y,h)=>w.course.box(P((u0+u1)/2,y,(v0+v1)/2),u1-u0,v1-v0,h,f.heading,'concrete')
  solid(-core,core,-core,core,0,top)
  solid(west,east,rear,front,roofFloor-.62,.62)
  solid(-7.6,-3.1,-2.6,1.7,0,2.5)
}

function platform(w,crest){
  const m=w.details,y=crest+terrace.top,batch=stoneBatch(w,'Vidraru • terrace',84),rng=random(97)
  const ring=terrace.edge.map(([x,z])=>new T.Vector3(x,y,z)),shape=terrace.edge.map(([x,z])=>new T.Vector2(x,z))
  for(const [a,b,c] of T.ShapeUtils.triangulateShape(shape,[]))
    batch.ix.push(...[a,b,c].map(k=>batch.vertex(ring[k].clone().setY(y-.02),ring[k].x*.3,ring[k].z*.3,new T.Color(0xcfcabd).multiplyScalar(1.05))))
  // Large slabs, laid by hand, with weeds in the joints.
  const co=Math.cos(.42),si=Math.sin(.42),q=(a,b)=>new T.Vector3(136+a*co-b*si,y,-392+a*si+b*co)
  for(let i=-14;i<14;i++)for(let k=-9;k<9;k++){
    const c=[q(i*3.4,k*2.9),q(i*3.4+3.32,k*2.9),q(i*3.4+3.32,k*2.9+2.82),q(i*3.4,k*2.9+2.82)]
    if(c.some(p=>terraceEdge(p.x,p.z)>-.15))continue
    for(const p of c)p.y+=.012*rng()
    batch.quad(...c,1.02+.42*rng(),3.2,rng()<.2?0xb9b5a6:0xd8d2c4)
  }
  for(let i=0;i<ring.length;i++){
    const a=ring[i],b=ring[(i+1)%ring.length],drop=p=>p.clone().setY(p.y-1.5)
    batch.quad(drop(a),drop(b),b,a,.75,2.8,0xd0cabc)
  }
  // The green fence follows the edge of the rock.
  railing(m,ring.slice(0,terrace.fenced+1).map(p=>p.clone()),{hex:green,every:2.3,rails:[1,.5],thick:.06})
  // A long flat roof on posts between the terrace and the drop to the road.
  const roof=[[147.4,-405.6],[151.3,-407.3],[168,-415.4],[170.5,-410.2],[154,-402.1],[149.9,-400.2]].map(([x,z])=>new T.Vector3(x,y+2.5,z))
  for(const h of [0,.92]){
    const [a,b,c,d,e,g]=roof.map(p=>p.clone().setY(p.y+h))
    batch.quad(a,b,e,g,h?1.1:.7,3,0xcfc8b6);batch.quad(b,c,d,e,h?1.1:.7,3,0xcfc8b6)
  }
  for(let i=0;i<roof.length;i++){
    const a=roof[i],b=roof[(i+1)%roof.length],up=p=>p.clone().setY(p.y+.92)
    batch.quad(a,b,up(b),up(a),1.45,2.8,ochre)
  }
  const posts=stoneBatch(w,'Vidraru • posts',85)
  for(let t=.04;t<1;t+=.19)for(const [a,b,k] of [[roof[1],roof[2],1],[roof[4],roof[3],-1]]){
    const p=a.clone().lerp(b,t),{slab}=builder(posts,frame(p.x+.25*k,p.z+.55*k,y,-.45))
    slab(-.16,.16,-.16,.16,-.1,2.5,1.1)
  }
  posts.finish(paleMasonry(w),700)
  // A round beacon in red and white under a clay cap.
  const bx=144.6,bz=-399.8,round=(r,h)=>Array.from({length:14},(_,i)=>new T.Vector3(bx+r*Math.cos(i/7*Math.PI),y+h,bz+r*Math.sin(i/7*Math.PI)))
  const drum=(a,b,tone,light)=>{for(let i=0;i<14;i++)batch.quad(a[i],a[(i+1)%14],b[(i+1)%14],b[i],light,2,tone)}
  drum(round(.44,0),round(.44,.72),0xb23a34,1.3)
  drum(round(.44,.72),round(.44,1.6),0xf2eee2,1.5)
  drum(round(.66,1.56),round(.05,2.02),0xb5552f,1.25)
  // Lamps on white posts, and the grey pylon at the far corner.
  for(const [x,z] of [[139.4,-396.6],[151,-393.2],[166,-394]]){
    const p=new T.Vector3(x,y,z)
    m.beam(p,p.clone().setY(y+8.4),.13,.13,0xe8e8e2)
    m.box([x,y+8.4,z],.8,.2,.42,.6,0xdfe2e4)
  }
  pylon(m,106.2,-372.8,y-.2)
  batch.finish(paleMasonry(w),1100)
}
function pylon(m,x,z,y){
  const height=26,bays=8,hex=0x8d9396,leg=(k,h)=>{
    const r=1.5-1.25*h/height,a=Math.PI*(.25+.5*k)
    return new T.Vector3(x+r*Math.cos(a),y+h,z+r*Math.sin(a))
  }
  for(let i=0;i<bays;i++)for(let k=0;k<4;k++){
    const a=height*i/bays,b=height*(i+1)/bays,n=(k+1)%4
    m.beam(leg(k,a),leg(k,b),.1,.1,hex)
    m.beam(i%2?leg(k,a):leg(n,a),i%2?leg(n,b):leg(k,b),.05,.05,hex)
  }
  for(const h of [17,20.4,23.6])m.beam([x-2.3,y+h,z+1.2],[x+2.3,y+h,z-1.2],.1,.12,hex)
}

// Retaining walls step back from the road like giant stairs.
function steppedWalls(w){
  const {from,to,first,tread,rise,count}=steps,batch=stoneBatch(w,'Vidraru • stepped walls',86),rng=random(611)
  for(let i=0;i<count;i++){
    const d=first+i*tread,low=i?rise*i-.3:-1.2,top=rise*(i+1),bay=1.95,n=Math.round((to-from)/bay),l=(to-from)/n
    for(let k=0;k<n;k++){
      const a=from+k*l,b=a+l,tone=(i===1?1.35:1.02)+.3*rng()
      batch.quad([a,d,low],[b,d,low],[b,d,top],[a,d,top],[tone*.62,tone*.62,tone,tone],2.7,i===1?0xe9e7de:0xd2ccbe)
      if(i!==1)batch.slab(a-.14,a+.14,d-.24,d,low,top-.12,tone*1.12,2.2,0xddd7c9)
      batch.slab(a,b-.02,d-.3,d+.3,top-.12,top+.1,1.1+.25*rng(),2.2,0xd9d3c5)
      // Earth and moss on the treads.
      batch.quad([a,d+.3,top],[b,d+.3,top],[b,d+tread+.4,top-.1],[a,d+tread+.4,top-.1],.55+.2*rng(),2,0x77804c)
    }
    for(const s of [from,to])batch.quad([s,d,low],[s,d+tread+2.6,low],[s,d+tread+2.6,top],[s,d,top],.72,2.7,0xcfc9bb)
  }
  batch.finish(paleMasonry(w),900)
  if(w.course)for(let s=from+1;s<to;s+=2)w.course.box(point(w.track.sample(s),first+.6,-.6),1.2,2.7,3.6,w.track.sample(s).heading,'concrete')
}

// Two floating frames for boats, off the shore below the road.
function pontoons(w){
  const {water}=w.track.dam,batch=stoneBatch(w,'Vidraru • pontoons',87),m=w.details,rng=random(19)
  for(const [x,z] of [[224.2,-529.2],[252.9,-538.2]]){
    const {P,slab}=builder(batch,frame(x,z,water,.44))
    for(const [a,b,c,d] of [[-5,5,-5,-3.4],[-5,5,3.4,5],[-5,-3.4,-3.4,3.4],[3.4,5,-3.4,3.4]]){
      slab(a,b,c,d,.26,.42,1.2,0xb99f77,1.6)
      slab(a+.15,b-.15,c+.15,d-.15,-.3,.26,.6,0x5b7486)
    }
    railing(m,[P(-4.9,.42,-4.9),P(4.9,.42,-4.9),P(4.9,.42,4.9)],{hex:0xd8dad6,rails:[1,.55]})
    for(let i=0;i<3;i++)m.box(P(-4.6+3*i,.62,4.7),.5,.4,.34,rng(),i%2?0xc8431f:0xe8e6dc)
  }
  batch.finish(paleMasonry(w),700,false)
}

export function* makeEastBank(w){
  const crest=w.track.dam.water+crestOver
  stairTower(w,crest)
  yield
  platform(w,crest)
  yield
  steppedWalls(w)
  pontoons(w)
}
