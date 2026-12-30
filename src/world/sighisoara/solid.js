import {point} from '../core.js'

// What a car can run into. Long walls are laid in short lengths that share
// one outer face, so a bumper slides along them without catching a joint.
// The outside lies to the left of the way from a to b.
// Nothing keeps a car on the street, so this goes on far beyond it.
export const reach=150
export function hard(w,a,b,{thick=.6,height=4,foot=.4,material='stone'}={}){
  if(!w.course)return
  const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)
  if(l<.15)return
  const nx=dz/l,nz=-dx/l,n=Math.max(1,Math.ceil(l/5.5)),heading=Math.atan2(dz,dx)
  for(let i=0;i<n;i++){
    const at=t=>[a[0]+dx*t,a[1]+dz*t],p=at((i+.5)/n),near=w.nearest(p[0],p[1])
    if(near.d-l/n/2>reach)continue
    let low=Infinity,high=-Infinity
    for(const t of [i/n,(i+.5)/n,(i+1)/n]){
      const q=at(t),y=w.ground(q[0]+nx*.2,q[1]+nz*.2)
      low=Math.min(low,y);high=Math.max(high,y)
    }
    const o=w.course.box({x:p[0]-nx*thick/2,z:p[1]-nz*thick/2,y:low-foot},l/n+.02,thick,high-low+height+foot,heading,material)
    o.railFace=3
  }
}
// A wall of a building, open where the road runs through it.
export function hardWall(w,wall,gaps=[],o){
  let spans=[[0,wall.length]]
  for(const g of gaps)spans=spans.flatMap(([u,v])=>g.u1<=u||g.u0>=v?[[u,v]]:[[u,g.u0],[g.u1,v]].filter(([p,q])=>q-p>.1))
  for(const [u,v] of spans){
    const a=wall.at(u,0),b=wall.at(v,0)
    hard(w,[a[0],a[2]],[b[0],b[2]],o)
  }
}
// One side of a passage, d to the right of the road's middle. It follows the
// road and its outside is the side that faces the traffic.
export function hardSide(w,d,s0,s1,o){
  const n=Math.max(1,Math.ceil((s1-s0)/2.2))
  for(let i=0;i<n;i++){
    const p=[i,i+1].map(j=>point(w.track.sample(s0+(s1-s0)*j/n),d)).map(q=>[q.x,q.z])
    hard(w,...(d<0?p.reverse():p),o)
  }
}
