import {Vector3} from 'three'
import {mix,noise,point,random} from '../core.js'
import {finish,shade} from '../climb/building.js'
import {revolve} from '../sighisoara/shapes.js'
import {belvederes,carPark,cross,shrine,terrace,walls} from './sites.js'

// What lines Drumul Poienii itself: the lay-bys that look down on the city,
// low stone walls, lamps along the first streets, and two wayside crosses.
const stone=0x9d9484

// A low wall of rubble under a flat coping. Its top follows the road.
function lowWall(k,line,{high=.62,thick=.42,seed=1}={}){
  const {o,w}=k,rand=random(seed)
  for(let i=1;i<line.length;i++){
    const a=line[i-1],b=line[i],l=Math.hypot(b.x-a.x,b.z-a.z),turn=Math.atan2(b.z-a.z,b.x-a.x),x=(a.x+b.x)/2,z=(a.z+b.z)/2
    const y=(a.y+b.y)/2,low=Math.min(w.ground(x,z),w.ground(a.x,a.z),w.ground(b.x,b.z),y)-.45,top=y+high-.09
    // Neighbours overlap a little, so that a bend opens no gap.
    o.block([x,low,z],l+.06,top-low,thick,turn,finish.rubble,shade(stone,.88+.2*rand()),{h:p=>p[1]-y,decay:.5})
    o.block([x,top,z],l+.03,.1+.012*rand(),thick+.12,turn,finish.ashlar,shade(0xaca392,.86+.2*rand()),{h:1.2,decay:.45})
    w.course?.panel({x:a.x,y:a.y-.15,z:a.z},{x:b.x,y:b.y-.15,z:b.z},high+.15,4200,60000,'stone')
  }
}

// The paved strip of a lay-by, its kerb line and the wall at the drop.
function layBy(k,{from,to},n){
  const {o,track}=k,half=track.width/2,rows=[],step=2
  for(let s=from-terrace.ends;s<=to+terrace.ends+.01;s+=step){
    const p=track.sample(s),deep=terrace.width(s,{from,to})
    rows.push([half-.12,half+deep*.5,half+deep].map(d=>{const q=point(p,-d,-.02-.012*(d-half));return [q.x,q.y,q.z]}))
  }
  const wide=rows.map((_,i)=>i*step)
  o.sheet(rows,[0,1,0],finish.concrete,0x625f59,{h:9,decay:.06,skin:(i,j)=>[j*2.4,wide[i]]})
  const line=[]
  for(let s=from-terrace.ends+1;s<=to+terrace.ends-1+.01;s+=2){
    const q=point(track.sample(s),-(half+terrace.width(s,{from,to})+.12),-.05)
    line.push(q)
  }
  lowWall(k,line,{high:.72,seed:311+n*17})
}

// A concrete pole with a lamp over the road, and the wires from the last one.
function lamps(k,cables){
  const {o,fine,track,w}=k,half=track.width/2,rand=random(6113),concrete=0xa9a59a
  let last=null
  for(const [from,to,side,gap] of [[-74,268,1,38],[306,716,1,37],[1112,1466,-1,41],[1492,1560,1,34]]){
    last=null
    for(let s=from;s<=to;s+=gap){
      const p=track.sample(s),q=point(p,side*(half+1.75)),g=k.ground(q.x,q.z),high=8.4+.3*rand(),top=g+high
      const lean=[.05*(rand()-.5),.05*(rand()-.5)],at=t=>[q.x+lean[0]*high*t*.2,g+high*t,q.z+lean[1]*high*t*.2]
      for(let i=0;i<4;i++)o.beam(at(i?i/4:-.06),at((i+1)/4),mix(.27,.17,i/3),mix(.23,.15,i/3),finish.concrete,shade(concrete,.92+.16*rand()),{h:4,decay:.5})
      const c=Math.cos(p.heading)*-side,z=Math.sin(p.heading)*-side,arm=(u,h)=>[q.x+c*u,top+h,q.z+z*u]
      fine.beam(arm(0,-.35),arm(.7,.22),.055,.055,finish.steel,0x7d7f7c,{h:9});fine.beam(arm(.7,.22),arm(1.75,.36),.055,.055,finish.steel,0x7d7f7c,{h:9})
      fine.beam(arm(1.6,.33),arm(2.2,.40),.2,.1,finish.steel,0xb7b8b2,{h:9});fine.beam(arm(1.7,.29),arm(2.12,.345),.15,.03,finish.smooth,0xe9e6d8,{h:9})
      w.course?.post({x:q.x,y:g,z:q.z},.14,high,'post')
      const hooks=[[0,-.62],[0,-.86],[0,-1.1]].map(([u,h])=>arm(u-.16,h))
      for(const h of hooks)fine.block([h[0],h[1]-.05,h[2]],.09,.12,.09,p.heading,finish.smooth,0x4b3a30,{h:9})
      if(last)hooks.forEach((h,i)=>cables(last[i],h,.45+.12*i))
      last=hooks
    }
  }
}

// Oak crosses under small shingled roofs, as they stand beside roads here.
function wayside(k,{x,z,turn,high=3.4,painted=false}){
  const {o,fine,w}=k,y=k.ground(x,z),c=Math.cos(turn),s=Math.sin(turn),at=(u,h,v=0)=>[x+c*u-s*v,y+h,z+s*u+c*v],oak=painted?0x7a5433:0x5d4632
  o.block([x,y-.4,z],1.5,.75,1.2,turn,finish.ashlar,stone,{h:.6,decay:.5});o.block([x,y+.35,z],1.05,.16,.8,turn,finish.ashlar,shade(stone,1.08),{h:.8,decay:.4})
  o.beam(at(0,.4),at(0,high),.24,.2,finish.planks,oak,{h:2,decay:.4})
  const arm=high*.70,reach=high*.27
  o.beam(at(-reach,arm),at(reach,arm),.2,.18,finish.planks,shade(oak,1.05),{h:2,decay:.35})
  // The carved discs where the arms meet, and their stepped ends.
  for(const q of [-.115,.115])fine.sheet([.001,.13,.27].map(r=>Array.from({length:17},(_,i)=>at(r*Math.cos(i/8*Math.PI),arm+r*Math.sin(i/8*Math.PI),q))),[-s*Math.sign(q),0,c*Math.sign(q)],finish.planks,shade(oak,1.35),{h:2,closed:true,skin:(i,j)=>[i*.2,j*.1]})
  for(const u of [-reach,reach])for(const [d,h] of [[0,.34],[.09,.2]])o.block(at(u+Math.sign(u)*d,arm-h/2),.1,h,.2,turn,finish.planks,shade(oak,1.1),{h:2})
  // Two boards meet over the cross and shelter it.
  const peak=high+.18,eave=arm+.42,wide=reach+.34
  for(const q of [-1,1]){
    o.face([at(0,peak,-.36),at(0,peak,.36),at(q*wide,eave,.36),at(q*wide,eave,-.36)],[c*q*.55,.83,s*q*.55],[[0,0],[.72,0],[.72,1.3],[0,1.3]],finish.shingle,0x6a5b4b,{h:9,decay:.4})
    o.face([at(0,peak-.05,-.36),at(0,peak-.05,.36),at(q*wide,eave-.05,.36),at(q*wide,eave-.05,-.36)],[-c*q*.55,-.83,-s*q*.55],[[0,0],[.72,0],[.72,1.3],[0,1.3]],finish.planks,shade(oak,.8),{h:9})
    for(const v of [-.35,.35])fine.beam(at(0,peak-.02,v),at(q*wide,eave-.02,v),.05,.09,finish.planks,shade(oak,1.2),{h:9})
  }
  if(painted)fine.block(at(0,arm-.72,.12),.3,.42,.03,turn,finish.smooth,0x8d3b2a,{h:2})
  w.course?.box({x,y:y-.1,z},1.4,1.1,high,turn,'stone')
}

// The car park above the White Tower, with its rail fence.
function parking(k){
  const {o,fine,w}=k,{ring,y,fence}=carPark
  o.face(ring.map(([x,z])=>[x,y+.05,z]),[0,1,0],ring.map(p=>p.slice()),finish.concrete,0x66635d,{h:2,decay:.5})
  const line=[]
  for(let i=1;i<fence.length;i++){
    const [a,b]=[fence[i-1],fence[i]],l=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.round(l/2.4))
    for(let j=i>1?1:0;j<=n;j++){const x=mix(a[0],b[0],j/n),z=mix(a[1],b[1],j/n);line.push([x,k.ground(x,z)-.05,z])}
  }
  for(const [i,p] of line.entries()){
    o.beam([p[0],p[1]-.3,p[2]],[p[0],p[1]+1.02,p[2]],.13,.13,finish.planks,0x6d5238,{h:1,decay:.5})
    w.course?.post({x:p[0],y:p[1],z:p[2]},.07,1,'post',26,700)
    const q=line[i+1]
    if(q)for(const h of [.48,.88])o.beam([p[0],p[1]+h,p[2]],[q[0],q[1]+h,q[2]],.06,.13,finish.planks,shade(0x7b5d40,.9+.2*noise(i,h*9)),{h:1,decay:.45})
  }
  // Two old lanterns on slim posts.
  for(const [x,z] of carPark.lamps){
    const g=k.ground(x,z)
    revolve(fine,[x,z],g,[[.13,0],[.13,.35],[.06,.5],[.05,3.2],[.09,3.3],[.04,3.4]],8,finish.steel,0x2b2e2d)
    revolve(fine,[x,z],g+3.4,[[.1,0],[.19,.42]],6,finish.smooth,0xd9d6c4);revolve(fine,[x,z],g+3.8,[[.25,0],[.2,.08],[.05,.26],[.02,.4]],6,finish.steel,0x2b2e2d)
    w.course?.post({x,y:g,z},.06,3.6,'post',40,1400)
  }
}

export function* makeRoadsideOfPoiana(k){
  const {track,w}=k,half=track.width/2
  for(const [i,b] of belvederes.entries())layBy(k,b,i)
  yield
  for(const [i,[from,to,side]] of walls.entries()){
    const line=[]
    for(let s=from;s<=to;s+=2)line.push(point(track.sample(s),side*(half+1.32),-.06))
    lowWall(k,line,{seed:71+i*13})
    yield
  }
  const cables=(a,b,sag)=>w.cables?.run(Array.from({length:9},(_,i)=>{
    const t=i/8
    return new Vector3(mix(a[0],b[0],t),mix(a[1],b[1],t)-sag*4*t*(1-t),mix(a[2],b[2],t))
  }),.016)
  lamps(k,cables)
  yield
  parking(k)
  wayside(k,{...cross,high:4.1})
  wayside(k,{...shrine,high:3.2,painted:true})
}
