import * as T from 'three'
import {Wall,clockwise,finish,flatHouse,hardWall,lattice,railing,shade} from '../climb/building.js'
import {Details} from '../core.js'
import {reflectionLayer} from '../probe.js'
import {cableStation} from './sites.js'

// The upper station of the two cable cars, after photographs from the chalet:
// a low house of grey panels in white concrete frames. Its western hall opens
// high over the slope behind dark red doors, its eastern one between two
// raking walls.
const frame=0xb9b8ae,panel=0x97958b,blue=0x66717a,red=0x6b1d1a,steel=0x6a231e
const floor=.4
export const hang={west:7.9,east:7.3}

export function makeStation(k){
  const {o,fine}=k,r=cableStation.ring
  const [nw,ne,n1,n2,se,,sw,farS,farN,near]=r
  // The low body with a band of windows.
  const top=floor+4.5
  flatHouse(k,[nw,ne,n1,n2,se,sw,near],{top,kind:finish.concrete,tint:panel,cope:frame,over:.45,coping:.5,felt:0x57564f,decay:.4,openings:wall=>{
    const g=Math.max(floor,wall.high),out=[]
    if(wall.length<3.5||wall.nx>.7)return out
    const n=Math.floor((wall.length-1)/2.4),run=(wall.length-1)/n
    for(let i=0;i<n;i++)out.push({u0:.5+run*i+.12,u1:.5+run*(i+1)-.12,y0:g+1,y1:g+2.7,kind:finish.panes,tint:frame,seed:(i*.43)%1,deep:.12,...(i===n-2?{y0:g+.02,kind:finish.door,tint:0x4a5a62}:{})})
    return out
  }})
  // White posts divide the panels.
  for(const [a,b] of [[nw,ne],[near,nw]]){
    const wall=new Wall(o,a,b,k.ground,.4,fine)
    for(let u=.1;u<wall.length;u+=2.4)wall.bar(u-.1,u+.1,wall.low-.3,top-.5,0,.14,finish.concrete,frame,{fine:false,under:false,decay:.4})
    wall.bar(0,wall.length,floor-.1,floor+.8,0,.05,finish.steel,blue,{fine:false,decay:.4})
  }
  eastHall(k,top)
  westHall(k,near,farN,farS,sw)
  // Outside steps, a rail and the slab in front of the doors.
  const [x,z]=[(nw[0]+ne[0])/2,nw[1]-2.2]
  o.block([x,floor-.5,z],15,.56,4.2,0,finish.concrete,0x8d8a80,{h:.3,decay:.5})
  railing(fine,[[x-7.3,floor+.06,z-2],[x-2,floor+.06,z-2]],{tint:0x70231e});railing(fine,[[x+2,floor+.06,z-2],[x+7.3,floor+.06,z-2]],{tint:0x70231e})
}
const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]

// A sloping slab with a pale edge.
function slab(k,[a,b,c,d],y,thick,over=.4){
  // a, b on the near side at y[0]; c, d on the far side at y[1].
  const {o}=k,mid=[(a[0]+b[0]+c[0]+d[0])/4,(a[1]+b[1]+c[1]+d[1])/4]
  const out=(p,h)=>{const l=Math.hypot(p[0]-mid[0],p[1]-mid[1]);return [p[0]+(p[0]-mid[0])/l*over,h,p[1]+(p[1]-mid[1])/l*over]}
  const P=[out(a,y[0]),out(b,y[0]),out(c,y[1]),out(d,y[1])],lift=P.map(p=>[p[0],p[1]+thick,p[2]])
  const run=Math.hypot(mix(c,d,.5)[0]-mix(a,b,.5)[0],mix(c,d,.5)[1]-mix(a,b,.5)[1]),dir=[(mix(c,d,.5)[0]-mix(a,b,.5)[0])/run,(mix(c,d,.5)[1]-mix(a,b,.5)[1])/run]
  const s=(y[1]-y[0])/run,l=Math.hypot(s,1),n=[-dir[0]*s/l,1/l,-dir[1]*s/l],skin=[[0,0],[12,0],[12,run],[0,run]]
  o.face(lift,n,skin,finish.concrete,0x57564f,{h:9,decay:.5,at:a})
  o.face(P,n.map(v=>-v),skin,finish.concrete,shade(frame,.62),{h:9,decay:.3,at:a})
  for(let i=0;i<4;i++){
    const p=P[i],q=P[(i+1)%4],m=[(p[0]+q[0])/2-mid[0],(p[2]+q[2])/2-mid[1]],e=[q[2]-p[2],-(q[0]-p[0])],t=Math.hypot(...e)*(m[0]*e[0]+m[1]*e[1]<0?-1:1)
    o.face([p,q,lift[(i+1)%4],lift[i]],[e[0]/t,0,e[1]/t],[[0,p[1]],[Math.abs(t),q[1]],[Math.abs(t),q[1]+thick],[0,p[1]+thick]],finish.concrete,frame,{h:9,decay:.55,at:a})
  }
}
// A wall whose top runs from y0 to y1.
function raking(k,a,b,low,y0,y1,kind,tint,decay=.4){
  const wall=new Wall(k.o,a,b,k.ground,.6,k.fine),base=low??wall.low-.5
  wall.shape([[0,base],[wall.length,base],[wall.length,y1],[0,y0]],0,kind,tint,{decay})
  return wall
}

function westHall(k,near,farN,farS,sw){
  const {o,fine,w}=k,y0=floor+4.6,y1=floor+7.9
  const north=raking(k,farN,near,undefined,y1,y0,finish.concrete,panel),south=raking(k,sw,farS,undefined,y0,y1,finish.concrete,panel)
  for(const wall of [north,south]){
    hardWall(w,wall,[],{height:3.4,thick:.4})
    const rise=u=>(wall===north?y1+(y0-y1)*u/wall.length:y0+(y1-y0)*u/wall.length)
    for(const u of [.14,wall.length*.25,wall.length*.5,wall.length*.75,wall.length-.14])wall.bar(u-.14,u+.14,wall.low-.4,rise(u),0,.16,finish.concrete,frame,{fine:false,under:false,decay:.45})
    // The strip of windows at the level of the floor, with a blue sill roof.
    const n=8,run=(wall.length-.6)/n
    for(let i=0;i<n;i++){
      const u=.3+run*i
      o.joinery([wall.at(u+run-.08,floor+.7,.03),wall.at(u+.08,floor+.7,.03),wall.at(u+.08,floor+2.2,.03),wall.at(u+run-.08,floor+2.2,.03)],wall.normal,finish.panes,frame,run-.16,1.5,(i*.31)%1,0)
    }
    wall.bar(0,wall.length,floor+2.35,floor+2.5,0,.85,finish.steel,blue,{fine:false,decay:.4})
    wall.bar(0,wall.length,wall.low-.4,floor+.55,0,.07,finish.concrete,shade(panel,.75),{fine:false,under:false,decay:.7})
  }
  slab(k,[near,sw,farS,farN],[y0,y1],.36,.75)
  // The end over the slope: red doors above, windows and a store below.
  const end=new Wall(o,farS,farN,k.ground,.2,fine),L=end.length,g=end.low
  end.build(g-.5,floor+2.6,finish.concrete,panel,[
    ...Array.from({length:5},(_,i)=>({u0:.7+i*1.55,u1:2.05+i*1.55,y0:floor+.4,y1:floor+1.9,kind:finish.panes,tint:frame,seed:i*.23,deep:.12})),
    {u0:9.2,u1:10.6,y0:floor-.1,y1:floor+2.2,kind:finish.door,tint:0x6b7378,seed:.3,deep:.15}],{decay:.5})
  for(const [a,b] of [[.35,7.6],[8.15,L-.35]]){
    end.flat(a,floor+2.6,b,y1,-.35,finish.sheet,red,{decay:.35})
    end.edge([a,floor+2.6],[b,floor+2.6],-.35,0,[0,1],finish.concrete,frame)
    for(const [u,s] of [[a,1],[b,-1]])end.edge([u,floor+2.6],[u,y1],-.35,0,[s,0],finish.concrete,shade(frame,.8))
    for(let u=a+1.2;u<b-.2;u+=1.2)end.bar(u-.03,u+.03,floor+2.6,y1,-.35,-.3,finish.steel,shade(red,.7))
  }
  for(const [a,b] of [[0,.35],[7.6,8.15],[L-.35,L]])end.bar(a,b,g-.5,y1,0,.2,finish.concrete,frame,{fine:false,under:false,decay:.55})
  end.bar(0,L,floor+2.4,floor+2.66,0,.5,finish.steel,blue,{fine:false,decay:.4})
  hardWall(w,end,[],{height:3.4,thick:.4})
  // A platform of red steel sticks out where the cabins land.
  const q0=end.at(1.2,floor+1.9,2.4),q1=end.at(7,floor+1.9,2.4)
  end.bar(1.2,7,floor+1.75,floor+1.9,0,2.4,finish.steel,shade(steel,.8),{fine:false})
  railing(fine,[end.at(1.25,floor+1.9,.1),q0,q1,end.at(6.95,floor+1.9,.1)],{tint:steel})
  for(const u of [1.4,4.1,6.8])fine.beam(end.at(u,floor+1.75,2.2),end.at(u,floor-.4,.05),.1,.1,finish.steel,steel,{h:3})
}

function eastHall(k,low){
  const {o,fine,w}=k,top=floor+7.1
  // The tall part stands on the low body, open to the east.
  const a=[-364,172.2],b=[-352.6,172.2],c=[-352.6,187.4],d=[-364,187.4]
  const west=new Wall(o,d,a,k.ground,.3,fine),north=new Wall(o,a,b,k.ground,.5,fine),south=new Wall(o,c,d,k.ground,.7,fine)
  for(const wall of [west,north,south]){
    wall.flat(0,low-.1,wall.length,top,0,finish.concrete,panel,{decay:.4})
    for(let u=.12;u<=wall.length;u+=(wall.length-.24)/4)wall.bar(u-.12,u+.12,low-.1,top,0,.13,finish.concrete,frame,{fine:false,under:false,decay:.45})
  }
  slab(k,[a,d,c,b],[top,top],.38,.55)
  // The mouth: a dark hall between the raking walls, with a red gantry.
  const mouth=new Wall(o,b,c,k.ground,.1,fine),L=mouth.length,deep=-5
  mouth.flat(.3,floor-.2,L-.3,top,deep,finish.concrete,0x34373a)
  mouth.edge([.3,floor-.1],[L-.3,floor-.1],deep,0,[0,1],finish.concrete,0x5d5b55)
  mouth.edge([.3,top],[L-.3,top],deep,0,[0,-1],finish.concrete,0x4a4a48)
  for(const [u,s] of [[.3,1],[L-.3,-1]])mouth.edge([u,floor-.2],[u,top],deep,0,[s,0],finish.concrete,0x55554f)
  mouth.bar(0,L,mouth.low-.5,floor-.1,-.2,.06,finish.concrete,frame,{fine:false,under:false,decay:.6})
  for(const u of [L*.27,L*.73])for(const s of [-.8,.8])fine.beam(mouth.at(u+s,top-.6,deep+.3),mouth.at(u+s,top-.6,.4),.16,.3,finish.steel,steel,{h:9})
  hardWall(w,mouth,[],{height:1.2,thick:.4})
  for(const q of [b,c]){
    const out=[q[0]+6.4,q[1]],g=Math.min(k.ground(...out),k.ground(...q))-.5
    for(const s of [-1,1]){
      const y=s<0?[top,floor+1.1]:[floor+1.1,top],[from,to]=(s<0?[q,out]:[out,q]).map(p=>[p[0],p[1]+s*.18])
      const face=new Wall(o,from,to,k.ground,.3,fine)
      face.shape([[0,g],[face.length,g],[face.length,y[1]],[0,y[0]]],0,finish.concrete,frame,{decay:.5})
    }
    const l=Math.hypot(6.4,top-floor-1.1),n=[(top-floor-1.1)/l,6.4/l,0]
    o.face([[q[0],top,q[1]-.18],[q[0],top,q[1]+.18],[out[0],floor+1.1,q[1]+.18],[out[0],floor+1.1,q[1]-.18]],n,[[0,0],[.36,0],[.36,l],[0,l]],finish.concrete,shade(frame,1.05),{h:4,decay:.5})
    o.face([[out[0],g,q[1]-.18],[out[0],g,q[1]+.18],[out[0],floor+1.1,q[1]+.18],[out[0],floor+1.1,q[1]-.18]],[1,0,0],[[0,0],[.36,0],[.36,3],[0,3]],finish.concrete,frame,{h:1,decay:.5})
    hardWall(w,new Wall(o,q,out,k.ground,.3,fine),[],{height:3,thick:.36})
  }
}

// Two lines of cable cars. Each hangs from pylons with a wide head, and its
// two green cabins pass each other half way.
export const gauge=3.1
function route(points,ground,first,pylons,{mid,half,rate,start}){
  const d=[0];for(let i=1;i<points.length;i++)d.push(d[i-1]+Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]))
  const flat=q=>{let i=1;while(i<d.length-1&&q>d[i])i++;const t=(q-d[i-1])/(d[i]-d[i-1]),a=points[i-1],b=points[i],l=d[i]-d[i-1];return {x:a[0]+(b[0]-a[0])*t,z:a[1]+(b[1]-a[1])*t,ex:(b[0]-a[0])/l,ez:(b[1]-a[1])/l}}
  const nodes=[[0,first],...pylons.map(([q,h])=>{const p=flat(q);return [q,ground(p.x,p.z)+h]})]
  const height=q=>{let i=1;while(i<nodes.length-1&&q>nodes[i][0])i++;const [a,y]=nodes[i-1],[b,v]=nodes[i],t=(q-a)/(b-a);return y+(v-y)*t-(b-a)*t*(1-t)*.055}
  // A point beside the line, and where each cabin is at a moment.
  const at=(q,y,side=0)=>{const p=flat(q);return {x:p.x-p.ez*side,y,z:p.z+p.ex*side}}
  return {flat,height,nodes,at,gauge,car:(side,time)=>mid+side*half*Math.sin(rate*time+start)}
}
export function ropeways(ground){
  return {
    west:route(cableStation.west,ground,hang.west,[[199,25],[437,23],[638,23]],{mid:372,half:272,rate:.0182,start:2.1}),
    // The map only has the end of the line in the valley. The pylon at the
    // edge of the cliffs is my own.
    east:route(cableStation.east,ground,hang.east,[[520.5,30],[806,20],[2100,60]],{mid:415,half:320,rate:.0165,start:.6})
  }
}
export function makeRopeways(k){
  const {w,far}=k,lines=ropeways(k.ground),moving=[]
  for(const [name,line] of Object.entries(lines)){
    const at=(q,side,y)=>{const p=line.at(q,y,side);return new T.Vector3(p.x,p.y,p.z)}
    for(const [q,y] of line.nodes.slice(1)){
      const p=line.flat(q),g=k.ground(p.x,p.z),turn=Math.atan2(p.ex,-p.ez)*180/Math.PI,h=y-g-1.1
      if(q>1500)continue
      lattice(far,[p.x,p.z],g-.5,h*.62+.5,{foot:5.2,top:2.6,bays:5,leg:.24,brace:.12,turn,tint:steel})
      lattice(far,[p.x,p.z],g+h*.62,h*.38,{foot:2.6,top:4.6,bays:3,leg:.2,brace:.11,turn,tint:steel})
      for(let i=0;i<4;i++){const s=2.6,u=i&1?s:-s,v=i&2?s:-s;far.block([p.x+p.ex*u-p.ez*v,g-1.2,p.z+p.ez*u+p.ex*v],1.3,1.7,1.3,turn*Math.PI/180,finish.concrete,0x8b887f,{h:.4});w.course.post({x:p.x+p.ex*u-p.ez*v,y:g,z:p.z+p.ez*u+p.ex*v},.6,4,'stone')}
      // The head: two long saddles on a platform with rails.
      const head=Math.atan2(p.ez,p.ex)
      far.block([p.x,g+h-.1,p.z],5.4,.3,9.6,head,finish.steel,shade(steel,.8),{h:16,under:true})
      for(const s of [-1,1]){
        const c=at(q,s*gauge,0);far.block([c.x,g+h+.2,c.z],7.4,.62,.42,head,finish.steel,steel,{h:16,under:true})
        for(const e of [-1,1])far.beam([p.x+p.ex*2.6*e-p.ez*4.7*s,g+h+1.2,p.z+p.ez*2.6*e+p.ex*4.7*s],[p.x+p.ex*2.6*e,g+h+1.2,p.z+p.ez*2.6*e],.08,.08,finish.steel,steel,{h:16})
        far.beam([p.x+p.ex*2.6-p.ez*4.7*s,g+h+1.2,p.z+p.ez*2.6+p.ex*4.7*s],[p.x-p.ex*2.6-p.ez*4.7*s,g+h+1.2,p.z-p.ez*2.6+p.ex*4.7*s],.08,.08,finish.steel,steel,{h:16})
        for(const e of [-1,0,1])far.beam([p.x+p.ex*2.6*e-p.ez*4.7*s,g+h,p.z+p.ez*2.6*e+p.ex*4.7*s],[p.x+p.ex*2.6*e-p.ez*4.7*s,g+h+1.2,p.z+p.ez*2.6*e+p.ex*4.7*s],.08,.08,finish.steel,steel,{h:16})
      }
    }
    for(const s of [-1,1])for(let i=1;i<line.nodes.length;i++){
      const a=line.nodes[i-1][0],b=line.nodes[i][0],n=Math.ceil((b-a)/22)
      for(const [drop,wide,off] of [[0,.055,.16],[0,.055,-.16],[.42,.026,0]])
        w.cables.run(Array.from({length:n+1},(_,j)=>{const q=a+(b-a)*j/n;return at(q,s*gauge+off,line.height(q)-drop)}),wide)
    }
    for(const s of [-1,1])moving.push(cabin(w,line,at,s,name))
  }
  let time=0
  w.move=(dt,clock)=>{time=clock??time+dt;for(const move of moving)move(time)}
  w.move(0)
}

function cabin(w,line,at,side,name){
  const root=new T.Group(),bogie=new T.Group(),body=new T.Group()
  root.add(bogie,body)
  const make=group=>new Details({lampUniforms:w.lampUniforms,put(o){o.layers.enable(reflectionLayer);group.add(o)}})
  const t=make(bogie),b=make(body),dark=0x24272a,green=0x23602c,pale=0x3c8247
  // Along the rope is the depth of every box.
  t.box([0,.2,0],.34,.24,3.3,0,steel)
  for(const z of [-1.4,-.95,-.5,.5,.95,1.4])t.box([0,.06,z],.4,.24,.26,0,dark)
  t.box([0,-.15,0],.26,.6,.8,0,steel)
  t.finish()
  for(const s of [-1,1]){b.beam([0,-.2,s*.18],[0,-2.75,s*1.05],.12,.12,steel);b.beam([-.6,-2.9,s*1.05],[.6,-2.9,s*1.05],.1,.1,dark)}
  b.beam([0,-1.4,.6],[0,-1.4,-.6],.09,.09,steel)
  b.box([0,-2.98,0],2.1,.12,3.2,0,0x3b4a40)
  b.box([0,-3.12,0],2.24,.18,3.36,0,green)
  b.box([0,-4.75,0],2.24,1.16,3.36,0,pale);b.box([0,-5.36,0],2.16,.14,3.26,0,dark)
  b.box([0,-4.2,0],2.27,.07,3.4,0,0xb8bdb4)
  b.box([0,-3.68,0],2.16,.94,3.28,0,0x26343b)
  for(const x of [-1.1,1.1])for(const z of [-1.66,-.83,0,.83,1.66])b.box([x,-3.68,z],.08,.98,.09,0,green)
  for(const z of [-1.66,1.66])for(const x of [-.37,.37])b.box([x,-3.68,z],.08,.98,.08,0,green)
  for(const x of [-.75,.75])b.box([x,-5.5,0],.1,.16,3,0,dark)
  b.finish()
  root.name='Babele • '+name
  w.group.add(root)
  return time=>{
    const q=line.car(side,time),p=line.flat(q)
    root.position.copy(at(q,side*gauge,line.height(q)))
    root.rotation.y=-Math.atan2(p.ez,p.ex)-Math.PI/2
    bogie.rotation.x=Math.atan2(line.height(q+1.5)-line.height(q-1.5),3)
    body.rotation.z=.02*Math.sin(time*1.05+side+q*.01);body.rotation.x=.012*Math.sin(time*.83+side)
  }
}
