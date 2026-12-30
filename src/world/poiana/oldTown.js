import {mix,noise} from '../core.js'
import {Wall,finish,shade} from '../climb/building.js'
import {facets,loft,prism,revolve} from '../sighisoara/shapes.js'
import {wallRun} from '../sighisoara/walls.js'
import {blackChurch,wallTowers} from './sites.js'

// What rises over the roofs of Brașov: the Black Church, the council house
// with its trumpeters' tower, St Nicholas in Schei, the Ecaterina gate, and
// the town walls with their towers. All seen from the road above the town,
// 200 m away and more. Outlines from the map, heights published or taken
// from photographs.
const dark=0x14110f,TAU=Math.PI*2

// Local axes: u along a direction, v to the right of it as seen from above.
const frame=(c,d)=>{
  const l=Math.hypot(...d),x=d[0]/l,z=d[1]/l
  return {
    plan:(u,v)=>[c[0]+x*u-z*v,c[1]+z*u+x*v],
    at:(u,y,v)=>[c[0]+x*u-z*v,y,c[1]+z*u+x*v],
    dir:(u,v,y=0)=>{const n=Math.hypot(u,v,y);return [(x*u-z*v)/n,y/n,(z*u+x*v)/n]},
    turn:Math.atan2(z,x)
  }
}
// A flat piece of roof. Its rows of tiles run level.
const slope=(o,points,kind,tint)=>{
  const [a,b]=points,c=points.at(-1),l=Math.hypot(b[0]-a[0],b[2]-a[2])||1,e=[(b[0]-a[0])/l,(b[2]-a[2])/l]
  const u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[c[0]-a[0],c[1]-a[1],c[2]-a[2]]
  let n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]
  const q=Math.hypot(...n)||1;n=n.map(k=>k/q*(n[1]<0?-1:1))
  const up=Math.sqrt(Math.max(.02,1-n[1]*n[1]))
  o.face(points,n,points.map(p=>[(p[0]-a[0])*e[0]+(p[2]-a[2])*e[1],(p[1]-a[1])/up]),kind,tint,{h:12,decay:.4})
}
const lancet=(u,y0,y1,w,more={})=>({u0:u-w/2,u1:u+w/2,y0,y1,arch:w*.9,point:true,kind:finish.panes,tint:0x1b1d1f,seed:(u*.17)%1,deep:.4,trim:0xb7ac98,wide:.2,...more})
// The clock of a tower: a dial, on a painted square where it has one.
const clock=(o,wall,u,y,r,{square,tint}={})=>{
  if(square)wall.flat(u-square[0]/2,y-square[1]*.55,u+square[0]/2,y+square[1]*.45,.05,finish.smooth,tint,{decay:.1})
  const round=Array.from({length:28},(_,i)=>[r*Math.cos(i/28*TAU),r*Math.sin(i/28*TAU)])
  o.face(round.map(([a,b])=>wall.at(u+a,y+b,.1)),wall.normal,round.map(([a,b])=>[-a*1.62/r,b*1.62/r]),finish.dial,0xffffff,{h:20,at:wall.a})
}
const spike=(o,c,y,h,ball=.26,tint=0xb08a3c)=>revolve(o,c,y,[[.05,0],[ball,ball*.6],[ball,ball*1.5],[.05,ball*2.2],[.03,h]],7,finish.steel,tint,{decay:.1})

// The Black Church, begun about 1383: a hall of 89 m under one huge roof,
// held by buttresses with pinnacles, and a single finished tower at the
// south-west corner, 65 m high.
function makeBlackChurch(k){
  const {o}=k,f=frame([1201.4,-975.5],[48.5,-16.1]),{at,dir,plan}=f,stone=0xa79c88,tiles=[.98,.90,.86]
  const W=25.7,ground=k.ground(blackChurch.x,blackChurch.z)-.3,foot=ground-2.6,eave=ground+21,ridge=ground+42
  const wall=(a,b,seed)=>{const w=new Wall(o,plan(...a),plan(...b),k.ground,seed,o);w.eave=eave;return w}
  // A buttress in three steps, thinner as it climbs, with a pinnacle.
  const buttress=(w,u,{wide=1.25,reach=2.5,top=eave-1.2,peak=3.2}={})=>{
    const turn=Math.atan2(w.ez,w.ex),steps=[[foot,ground+8.2,reach],[ground+8.2,ground+14.6,reach*.72],[ground+14.6,top,reach*.5]]
    for(const [y0,y1,r] of steps){
      o.block(w.at(u,y0,r/2-.05),wide,y1-y0,r+.1,turn,finish.ashlar,stone,{h:p=>p[1]-ground,decay:.55})
      // The sloping stone on each step.
      const P=(s,d,y)=>w.at(u+s*wide*.5,y,d)
      o.face([P(-1.1,r+.12,y1-.02),P(1.1,r+.12,y1-.02),P(1.1,r*.45,y1+.7),P(-1.1,r*.45,y1+.7)],[w.nx*.7,.7,w.nz*.7],[[0,0],[wide,0],[wide,1],[0,1]],finish.ashlar,shade(stone,.82),{h:12,decay:.6})
    }
    const c=w.at(u,0,reach*.24),p=[c[0],c[2]]
    prism(o,p,top,.62,top+1.5,.55,4,finish.ashlar,stone,{turn:turn+Math.PI/4,decay:.4})
    facets(o,p,top+1.5,[[.72,0],[.38,peak*.45],[.05,peak]],4,finish.ashlar,shade(stone,1.06),{turn:turn+Math.PI/4,decay:.35})
  }
  const course=(w,y,h=.34,d=.22)=>w.bar(0,w.length,y,y+h,0,d,finish.ashlar,shade(stone,1.05),{fine:false,decay:.4})
  // The open parapet of tracery under the eaves.
  const tracery=w=>{
    course(w,eave-1.5,.3,.4);course(w,eave-.28,.28,.45)
    w.flat(0,eave-1.2,w.length,eave-.28,.12,finish.smooth,0x2b2723,{fine:true})
    for(let u=.3;u<w.length;u+=.92)w.bar(u-.1,u+.1,eave-1.2,eave-.28,.05,.36,finish.ashlar,shade(stone,1.12),{fine:false,ends:false,under:false,decay:.2})
  }
  // The nave: five bays on each side.
  const sides=[wall([0,0],[51,0],.2),wall([51,W],[0,W],.6)]
  for(const [i,w] of sides.entries()){
    const n=6,run=w.length/n,open=[]
    for(let j=0;j<n;j++)if(!(i&&j===n-1))open.push(lancet(run*(j+.5),ground+5.4,ground+17.6,2.7))
    // Portals under the windows of the second bay.
    open.push({u0:run*2.5-1.2,u1:run*2.5+1.2,y0:ground-.4,y1:ground+4.1,arch:1.7,point:true,kind:finish.door,tint:0x4a3424,deep:1.1,trim:0xc4b89f,wide:.5,proud:.2,seed:.4})
    w.build(foot,eave,finish.ashlar,stone,open,{decay:.55})
    course(w,ground+1.2);course(w,ground+4.6,.26,.16);tracery(w)
    for(let j=0;j<=n;j++)if(!(i&&j===n))buttress(w,Math.min(w.length-.7,Math.max(.7,run*j)))
    // Mullions in the tall windows.
    for(const q of open)if(q.point&&q.kind===finish.panes)for(const u of [-.45,.45])w.bar((q.u0+q.u1)/2+u-.07,(q.u0+q.u1)/2+u+.07,q.y0,q.y1-1.4,-.4,-.2,finish.ashlar,shade(stone,1.05),{fine:false,ends:false,under:false,decay:.2})
  }
  // The west front looks down the hill of the Black Tower.
  {
    const w=wall([0,W],[0,0],.35),L=w.length
    w.build(foot,eave,finish.ashlar,stone,[
      lancet(12.6,ground+9.2,ground+16.8,2.5),
      {u0:10.9,u1:14.3,y0:ground-.4,y1:ground+6.1,arch:2.6,point:true,kind:finish.door,tint:0x3a291c,deep:1.5,trim:0xc8bca4,wide:.7,proud:.3,seed:.2},
      lancet(20,ground+11.3,ground+17.4,1.6),lancet(20,ground+5.4,ground+9.4,1.5)
    ],{decay:.55})
    course(w,ground+1.2);course(w,ground+10.4,.26,.16);tracery(w)
    for(const u of [9.7,16,L-.7])buttress(w,u)
  }
  // The choir ends in five sides and has the taller windows.
  const ring=[[51,4.7],[73.1,4.7],[78.1,7.1],[81.4,13.4],[78.1,19.9],[73,22],[51,22]]
  for(let i=0;i<6;i++){
    const w=wall(ring[i],ring[i+1],.1+i*.23),n=i===0||i===5?4:1,run=w.length/n
    w.build(foot,eave,finish.ashlar,shade(stone,.97),Array.from({length:n},(_,j)=>lancet(run*(j+.5),ground+4.6,ground+18.4,2.05)),{decay:.6})
    course(w,ground+1.2);tracery(w)
    for(let j=0;j<n;j++)buttress(w,run*j+(j?0:.4),{wide:1.05,reach:2.2,peak:3.8})
  }
  // One roof covers nave and aisles, another the choir. Dark old tiles.
  const e=-.75,m=W/2,y0=eave-.15
  slope(o,[at(e,y0,e),at(51.6,y0,e),at(51.6,ridge,m),at(8.4,ridge,m)],finish.scales,tiles)
  slope(o,[at(51.6,y0,W-e),at(e,y0,W-e),at(8.4,ridge,m),at(51.6,ridge,m)],finish.scales,tiles)
  slope(o,[at(e,y0,W-e),at(e,y0,e),at(8.4,ridge,m)],finish.scales,tiles)
  o.face([at(51.5,y0,e),at(51.5,y0,W-e),at(51.5,ridge,m)],dir(1,0),[[0,0],[W,0],[m,21]],finish.scales,shade(tiles,.9),{h:12,decay:.4})
  o.beam(at(8.4,ridge,m),at(51.6,ridge,m),.42,.34,finish.tiles,tiles,{h:14})
  const c=m+.5,cy=ridge-3.1,grow=ring.map(([u,v])=>[u+(u>51?(u-60)*.03:0),v+(v-c)*.075])
  for(let i=0;i<6;i++){
    const a=grow[i],b=grow[i+1],A=[...a],B=[...b],tip=[72.4,c]
    if(i===0)slope(o,[at(A[0],y0,A[1]),at(B[0],y0,B[1]),at(tip[0],cy,tip[1]),at(51,cy,c)],finish.scales,tiles)
    else if(i===5)slope(o,[at(A[0],y0,A[1]),at(B[0],y0,B[1]),at(51,cy,c),at(tip[0],cy,tip[1])],finish.scales,tiles)
    else slope(o,[at(A[0],y0,A[1]),at(B[0],y0,B[1]),at(tip[0],cy,tip[1])],finish.scales,tiles)
  }
  o.beam(at(51,cy,c),at(72.4,cy,c),.42,.34,finish.tiles,tiles,{h:14})
  for(const [u,y] of [[8.4,ridge],[72.4,cy]])spike(o,plan(u,u<20?m:c),y-.1,3.6,.2,0x3b3a37)
  // Hatches in the roof.
  for(const [u,t] of [[18,.32],[29,.3],[40,.33],[24,.62],[35,.6]])for(const s of [1,-1]){
    const v=s>0?mix(e,m,t):mix(W-e,m,t),y=mix(y0,ridge,t)
    o.block(at(u,y-.3,v-s*.2),1.1,1.15,1.5,f.turn,finish.planks,0x4d3b2e,{h:12})
  }
  // The tower.
  {
    const u0=-.35,u1=9.5,v0=16.2,v1=W+.35,cc=plan((u0+u1)/2,(v0+v1)/2),top=ground+41.6,half=(u1-u0)/2
    const corners=[[u0,v1],[u0,v0],[u1,v0],[u1,v1]]
    corners.forEach((a,i)=>{
      const b=corners[(i+1)%4],w=wall(a,b,.4+i*.19),L=w.length,front=i===0||i===3
      w.eave=top
      w.build(i===0||i===3?foot:eave-1,top,finish.ashlar,shade(stone,1.05),[
        lancet(L/2,ground+31.8,ground+39.6,1.15,{deep:.7,kind:finish.smooth,tint:dark}),
        ...front?[lancet(L/2,ground+22,ground+24.4,1.6,{deep:.5}),lancet(L/2,ground+11.4,ground+17.6,1.7),lancet(L/2,ground+5.2,ground+9.2,1.5)]:[]
      ],{decay:.45})
      for(const y of [ground+20.6,ground+31])w.bar(-.2,L+.2,y,y+.38,0,.3,finish.ashlar,shade(stone,1.1),{fine:false,decay:.4})
      w.bar(-.3,L+.3,top-.55,top,0,.42,finish.ashlar,shade(stone,1.12),{fine:false,decay:.3})
      if(front)clock(o,w,L/2,ground+27.8,1.95,{square:[4.6,5.4],tint:0x6b2c22})
      if(front)for(const u of [.55,L-.55])buttress(w,u,{top:ground+19.8,reach:2.1,peak:2.6})
    })
    // Tiled skirt, open gallery, flared spire and a tip of green copper.
    const r=half+.75,ringOf=(y,q,square)=>Array.from({length:8},(_,i)=>{const a=f.turn+i*Math.PI/4,g=square?q/Math.max(Math.abs(Math.cos(i*Math.PI/4)),Math.abs(Math.sin(i*Math.PI/4))):q;return [cc[0]+g*Math.cos(a),y,cc[1]+g*Math.sin(a)]})
    loft(o,[ringOf(top-.1,r,true),ringOf(top+1.6,r-1.15,true).map((p,i)=>{const s=ringOf(top+1.6,4.7,false)[i];return p.map((q,j)=>mix(q,s[j],.35))}),ringOf(top+5.4,3.65,false)],finish.scales,shade(0xffffff,.84),{h:14,at:cc})
    for(let i=0;i<4;i++)for(const s of [-1.7,0,1.7]){
      const a=f.turn+i*Math.PI/2,d=4.62,p=[cc[0]+Math.cos(a)*d-Math.sin(a)*s,cc[1]+Math.sin(a)*d+Math.cos(a)*s]
      o.block([p[0],top+1.7,p[1]],1,.85,1.1,a+Math.PI/2,finish.planks,0x3a2c22,{h:14})
      o.block([p[0],top+2.5,p[1]],1.4,.12,1.7,a+Math.PI/2,finish.scales,shade(0xffffff,.8),{h:14})
    }
    const g=top+5.4,oct={turn:f.turn+Math.PI/8,decay:.1}
    prism(o,cc,g-.2,3.75,g+.95,3.85,8,finish.planks,0x4a3223,oct)
    prism(o,cc,g+.9,2.7,g+3.2,2.7,8,finish.smooth,dark,oct)
    for(let i=0;i<16;i++){const a=f.turn+Math.PI/8+i*Math.PI/8,q=i%2?3.56:3.75,x=cc[0]+q*Math.cos(a),z=cc[1]+q*Math.sin(a);o.beam([x,g+.8,z],[x,g+3.1,z],.24,.24,finish.planks,0x3b281c,{h:14})}
    prism(o,cc,g+2.75,3.8,g+3.15,3.95,8,finish.planks,0x4a3223,oct)
    facets(o,cc,g+3.05,[[4.35,0],[3.35,1.35],[2.5,3.2],[1.72,6],[1.2,8.6]],8,finish.scales,shade(0xffffff,.9),{turn:f.turn+Math.PI/8})
    facets(o,cc,g+11.6,[[1.28,0],[.86,.4],[.5,2.6],[.2,5.6],[.06,7]],8,finish.sheet,0x6f8d7b,{turn:f.turn+Math.PI/8})
    spike(o,cc,g+18.4,1.7,.3)
  }
  k.solids.push({ring:[plan(0,0),plan(51,0),plan(51,W),plan(0,W)],eave,ridge},{ring:ring.map(p=>plan(...p)),eave,ridge:cy})
}

// The council house of 1420 in the middle of the square, as rebuilt in the
// eighteenth century: cream walls, a hipped roof, a loggia, and the tower
// from which trumpeters gave the hours.
function makeCouncilHouse(k){
  const {o}=k,A=[1284.8,-1135.2],B=[1306.5,-1144.9],C=[1318.7,-1117.4],D=[1297.2,-1107.8]
  // u runs along the loggia front from its northern end, v into the house.
  const f=frame(A,[D[0]-A[0],D[1]-A[1]]),{at,plan,dir}=f,L=Math.hypot(D[0]-A[0],D[1]-A[1]),deep=Math.hypot(B[0]-A[0],B[1]-A[1])
  const cream=0xdcc391,white=0xe9e0c9,ground=Math.max(...[A,B,C,D].map(p=>k.ground(...p))),foot=ground-3,eave=ground+10.6,ridge=ground+18.4
  // Which side of the front the house lies on.
  const s=Math.sign((B[0]-A[0])*-(D[1]-A[1])+(B[1]-A[1])*(D[0]-A[0]))||1,P=(u,v)=>plan(u,v*s),Q=(u,y,v)=>at(u,y,v*s)
  let ring=[P(0,0),P(L,0),P(L,deep),P(0,deep)]
  if(ring.reduce((q,[x,z],i)=>{const [a,b]=ring[(i+1)%4];return q+x*b-a*z},0)<0)ring=ring.reverse()
  const glass={kind:finish.casement,tint:0x3a3a34,trim:white,wide:.18,proud:.05,deep:.24}
  ring.forEach((a,i)=>{
    const w=new Wall(o,a,ring[(i+1)%4],k.ground,.2+i*.27,o),n=Math.round(w.length/3.1)
    w.eave=eave
    w.build(foot,eave,finish.plaster,cream,Array.from({length:n},(_,j)=>w.length*(j+.5)/n).flatMap((u,j)=>[
      {u0:u-.62,u1:u+.62,y0:ground+6,y1:ground+8.2,arch:j===(n>>1)?.6:0,seed:j*.13,...glass},
      {u0:u-.55,u1:u+.55,y0:ground+1.6,y1:ground+3.4,seed:j*.23,...glass}]),{decay:.16})
    w.bar(-.1,w.length+.1,eave-.7,eave,0,.4,finish.smooth,white,{fine:false});w.bar(-.05,w.length+.05,ground+4.7,ground+5,0,.12,finish.smooth,white,{fine:false})
    w.quoins(ground,eave-.7,white)
  })
  const e=.75,t=.62,tile=shade(0xffffff,.92),mid=deep/2,rise=(v)=>mix(eave,ridge,v)
  // Steep below, and flatter above the break.
  const corner=(u,v,y)=>Q(u,y,v),lo=[[-e,-e],[L+e,-e],[L+e,deep+e],[-e,deep+e]],brk=6.2,hi=[[brk,brk],[L-brk,brk],[L-brk,deep-brk],[brk,deep-brk]],yb=rise(.72)
  for(let i=0;i<4;i++){
    const a=lo[i],b=lo[(i+1)%4],c=hi[(i+1)%4],d=hi[i]
    slope(o,[corner(...a,eave-.05),corner(...b,eave-.05),corner(...c,yb),corner(...d,yb)],finish.scales,tile)
  }
  const r0=[mid,mid],r1=[L-mid,mid],q=hi.map(p=>corner(...p,yb)),R0=corner(...r0,ridge),R1=corner(...r1,ridge)
  slope(o,[q[0],q[1],R1,R0],finish.scales,tile);slope(o,[q[2],q[3],R0,R1],finish.scales,tile)
  slope(o,[q[1],q[2],R1],finish.scales,tile);slope(o,[q[3],q[0],R0],finish.scales,tile)
  for(const [u,v] of [[4,9],[L-5,8],[L-7,deep-6],[8,deep-7]])o.block(corner(u,v,eave+3),1.3,5.4,.9,f.turn,finish.plaster,shade(cream,.86),{h:12,decay:.3})
  // The loggia stands out from the front, four arches over an arcade.
  {
    const u0=L/2-8.6,u1=L/2+6.2,w0=P(u0,-2.9),w1=P(u1,-2.9),towards=(a,b)=>new Wall(o,a,b,k.ground,.5,o)
    let w=towards(w0,w1)
    const out=dir(0,-s);if(w.nx*out[0]+w.nz*out[2]<0)w=towards(w1,w0)
    const n=4,run=w.length/n,arch=(y0,y1)=>Array.from({length:n},(_,j)=>({u0:run*(j+.5)-1.35,u1:run*(j+.5)+1.35,y0,y1,arch:1.3,blind:true,deep:1.9,kind:finish.smooth,tint:0x4c4234,trim:white,wide:.2,proud:.08}))
    w.build(foot,ground+10.8,finish.plaster,shade(cream,1.03),[...arch(ground+.1,ground+4.2),...arch(ground+5.9,ground+9.6)],{decay:.12})
    for(const y of [ground+4.8,ground+10.3])w.bar(-.2,w.length+.2,y,y+.5,0,.4,finish.smooth,white,{fine:false})
    for(const [a,b] of [[P(u0,0),P(u0,-2.9)],[P(u1,-2.9),P(u1,0)]]){
      for(const [p0,p1] of [[a,b],[b,a]]){const q=towards(p0,p1),m=q.at(q.length/2,0,.5),c=Q((u0+u1)/2,0,-1.4);if((m[0]-c[0])**2+(m[2]-c[2])**2>((u1-u0)/2)**2)q.build(foot,ground+10.8,finish.plaster,shade(cream,1.03),[{u0:.6,u1:q.length-.4,y0:ground+5.9,y1:ground+9.4,arch:.9,blind:true,deep:.8,kind:finish.smooth,tint:0x4c4234}],{decay:.12})}
    }
    // Its curved gable with the arms of the town.
    const l=w.length,g=ground+10.8,shape=[[.2,g],[l-.2,g],[l-.2,g+1.1],[l-1.5,g+1.7],[l-2.6,g+3.4],[l/2+3.2,g+4.4],[l/2+2.9,g+5.2],[l/2,g+6.7],[l/2-2.9,g+5.2],[l/2-3.2,g+4.4],[2.6,g+3.4],[1.5,g+1.7],[.2,g+1.1]]
    for(let j=1;j<shape.length-1;j++)w.shape([shape[0],shape[j],shape[j+1]],0,finish.plaster,shade(cream,1.03),{decay:.1})
    w.bar(l/2-3.4,l/2+3.4,g+4.9,g+5.2,0,.25,finish.smooth,white,{fine:false})
    w.flat(l/2-1.3,g+1.5,l/2+1.3,g+4.1,.06,finish.smooth,0x3d4c66);w.flat(l/2-.6,g+1.9,l/2+.6,g+3.6,.1,finish.smooth,0xc9b26a)
    slope(o,[Q(u0-.3,g+.1,-2.9),Q(u1+.3,g+.1,-2.9),Q(u1+.3,g+4,4),Q(u0-.3,g+4,4)],finish.scales,tile)
    for(const [u,y] of [[l/2,g+6.6],[1,g+1.4],[l-1,g+1.4]]){const c=w.at(u,0,-.1);revolve(o,[c[0],c[2]],y,[[.2,0],[.12,.4],[.34,.8],[.3,1.2],[.06,1.6]],7,finish.smooth,shade(white,.8))}
  }
  // The tower at the back of the house, 58 m to its tip.
  {
    const c=P(L*.47,deep-4.6),h=3.85,top=ground+39.4,F=frame(c,[D[0]-A[0],D[1]-A[1]]),ro=[[-h,-h],[h,-h],[h,h],[-h,h]].map(p=>F.plan(...p))
    const cyan=0x7d7a4c,trim=0xead9ae
    ro.forEach((a,i)=>{
      const w=new Wall(o,a,ro[(i+1)%4],()=>ground,.3+i*.2,o),l=w.length
      w.eave=top
      w.build(eave,top,finish.plaster,cream,[
        {u0:l/2-.42,u1:l/2+.42,y0:ground+26,y1:ground+28,arch:.4,kind:finish.smooth,tint:dark,deep:.4,trim:trim,wide:.16},
        {u0:l/2-.35,u1:l/2+.35,y0:ground+20.8,y1:ground+21.7,kind:finish.smooth,tint:dark,deep:.3}],{decay:.14})
      w.bar(-.12,l+.12,ground+30.2,ground+30.65,0,.22,finish.smooth,trim,{fine:false})
      w.bar(-.5,l+.5,top-.5,top,0,.7,finish.smooth,0x2d2925,{fine:false})
      for(const u of [.9,l-.9])w.bar(u-.38,u+.38,ground+30.9,top-.8,0,.1,finish.smooth,trim,{fine:false})
      clock(o,w,l/2,ground+35,1.5)
    })
    const sq=(y,r)=>[[-1,-1],[0,-1],[1,-1],[1,0],[1,1],[0,1],[-1,1],[-1,0]].map(([u,v])=>F.at(u*r,y,v*r))
    loft(o,[sq(top,h+.95),sq(top+1.7,h-.1),sq(top+4.6,2.75),sq(top+7.4,1.95)],finish.scales,cyan,{h:14,at:c})
    // Little gables over the clocks and a turret on every corner.
    for(let i=0;i<4;i++){
      const a=F.turn+i*Math.PI/2,x=c[0]+Math.cos(a)*(h-.2),z=c[1]+Math.sin(a)*(h-.2)
      o.block([x,top+.2,z],1.7,2.1,1,a+Math.PI/2,finish.plaster,cream,{h:14});o.block([x,top+.7,z],.6,1,1.06,a+Math.PI/2,finish.smooth,dark,{h:14})
      facets(o,[x,z],top+2.3,[[1.45,0],[.06,1.35]],4,finish.sheet,0x2d2a27,{turn:a+Math.PI/4})
      const b=a+Math.PI/4,p=[c[0]+Math.cos(b)*(h+.55)*Math.SQRT2,c[1]+Math.sin(b)*(h+.55)*Math.SQRT2]
      revolve(o,p,top,[[.3,0],[.3,.8],[.08,2],[.03,2.8]],6,finish.sheet,0x2d2a27)
    }
    const g=top+7.3,oc={turn:F.turn+Math.PI/8,decay:.1},iron=0x23211f
    prism(o,c,g,2.5,g+.45,2.6,8,finish.sheet,iron,oc)
    prism(o,c,g+.4,1.1,g+3.2,1.1,8,finish.smooth,0x0f0e0d,oc)
    for(let i=0;i<8;i++){const a=F.turn+Math.PI/8+i*Math.PI/4,x=c[0]+1.7*Math.cos(a),z=c[1]+1.7*Math.sin(a);o.beam([x,g+.3,z],[x,g+3.2,z],.26,.26,finish.sheet,iron,{h:14})}
    facets(o,c,g+3.1,[[2.35,0],[1.95,.35],[1.85,1.2],[1.45,2.1],[.6,2.9],[.4,3.6],[.62,4.2],[.3,5],[.08,6.6]],8,finish.sheet,iron,{turn:F.turn+Math.PI/8})
    spike(o,c,g+9.5,1.9,.3)
  }
  k.solids.push({ring,eave,ridge})
}

// St Nicholas in Schei: grey towers under dark spires and a long tiled roof.
function makeSaintNicholas(k){
  const {o}=k,f=frame([706,-377],[745-706,-386+377]),{plan,at}=f,lime=0xc9bea9,iron=0x3a3f40,tile=shade(0xffffff,.9)
  const ground=k.ground(728,-381),foot=ground-3,eave=ground+9.6
  const box=(u0,v0,u1,v1,y0,y1,holes=()=>[],tint=lime)=>{
    const ring=[plan(u0,v0),plan(u1,v0),plan(u1,v1),plan(u0,v1)]
    return ring.map((a,i)=>{
      const w=new Wall(o,a,ring[(i+1)%4],k.ground,.2+i*.3,o);w.eave=y1
      w.build(y0,y1,finish.plaster,tint,holes(w,i),{decay:.22});w.bar(-.15,w.length+.15,y1-.4,y1,0,.3,finish.smooth,shade(tint,1.08),{fine:false});return w
    })
  }
  const arched=(w,y,h,b,n=1)=>Array.from({length:n},(_,i)=>{const u=w.length*(i+.5)/n;return {u0:u-b/2,u1:u+b/2,y0:y,y1:y+h,arch:b/2,kind:finish.panes,tint:0x1e2123,deep:.35,trim:shade(lime,1.1),wide:.16,seed:i*.3}})
  box(6,-6.2,47,6.2,foot,eave,w=>w.length>20?arched(w,ground+3,4.4,1.2,7):[])
  for(const s of [1,-1])slope(o,[at(5,eave-.1,s*6.9),at(48,eave-.1,s*6.9),at(43,eave+8.4,0),at(5,eave+8.4,0)],finish.scales,tile)
  slope(o,[at(48,eave-.1,-6.9),at(48,eave-.1,6.9),at(43,eave+8.4,0)],finish.scales,tile)
  const spire=(u,v,half,top,rise,turrets)=>{
    const c=plan(u,v),sq=(y,r)=>[[-1,-1],[0,-1],[1,-1],[1,0],[1,1],[0,1],[-1,1],[-1,0]].map(([a,b])=>at(u+a*r,y,v+b*r)),oct=(y,r)=>sq(y,1).map(p=>{const l=Math.hypot(p[0]-c[0],p[2]-c[1]);return [c[0]+(p[0]-c[0])/l*r,y,c[1]+(p[2]-c[1])/l*r]})
    loft(o,[sq(top,half+.55),sq(top+.8,half-.1),oct(top+rise*.13,half*.62),oct(top+rise*.46,half*.42),oct(top+rise*.47,half*.52),oct(top+rise,.08)],finish.sheet,iron,{h:14,at:c})
    spike(o,c,top+rise-.2,2.4,.3)
    if(turrets)for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      const p=plan(u+a*(half-.35),v+b*(half-.35))
      prism(o,p,top-.3,.95,top+2.6,.95,8,finish.plaster,lime,{turn:f.turn+Math.PI/8});facets(o,p,top+2.5,[[1.3,0],[.75,1.1],[.42,3.4],[.05,7]],8,finish.sheet,iron,{turn:f.turn+Math.PI/8});spike(o,p,top+9.4,1.4,.18)
    }
  }
  box(-.2,-4,7.4,4,foot,ground+32,w=>[...arched(w,ground+26,4.4,1.3,2),...arched(w,ground+18,2.2,.8)])
  spire(3.6,0,3.9,ground+32,26,true)
  const walls=box(-1.5,5.4,4.3,11.2,foot,ground+24.5,w=>[...arched(w,ground+20.6,2.4,.9),...arched(w,ground+9,3,1.1)])
  for(const w of walls)clock(o,w,w.length/2,ground+17.4,1.45)
  spire(1.4,8.3,3,ground+24.5,15,false)
  // Two octagons under tiled caps.
  for(const [u,v,r,h] of [[18,10.2,3.1,14],[41,-9.4,2.9,15.5]]){
    const c=plan(u,v),turn=f.turn+Math.PI/8
    prism(o,c,foot,r,ground+h,r,8,finish.plaster,lime,{turn,decay:.2});prism(o,c,ground+h-.4,r+.3,ground+h,r+.35,8,finish.smooth,shade(lime,1.1),{turn})
    for(let i=0;i<8;i++){const a=turn+(i+.5)*Math.PI/4,q=r*Math.cos(Math.PI/8);o.block([c[0]+q*Math.cos(a),ground+h-4.6,c[1]+q*Math.sin(a)],.75,2.6,.12,a+Math.PI/2,finish.smooth,0x1b1d1e,{h:12})}
    facets(o,c,ground+h,[[r+.75,0],[r*.72,1.8],[r*.34,5.2],[.08,9]],8,finish.scales,tile,{turn});spike(o,c,ground+h+8.9,2,.22)
  }
  k.solids.push({ring:[plan(0,-6),plan(47,-6),plan(47,6),plan(0,6)],eave,ridge:eave+8.4})
}

// The gate of 1559 on the way to Schei: a rusticated foot, a white body, and
// a steep roof between four round turrets.
function makeEcaterinaGate(k){
  const {o}=k,ring=[[1082.2,-814.6],[1086,-805.9],[1077.6,-802.3],[1073.8,-811]],c=[1079.9,-808.5],ground=k.ground(...c),white=0xd9d5cb,stone=0x6f675b
  const f=frame(c,[8.7,3.8]),h=4.4,tile=shade(0xffffff,.78),y1=ground+5.6,y2=ground+11.6
  ring.slice().reverse().forEach((a,i,all)=>{
    let w=new Wall(o,a,all[(i+1)%4],()=>ground,.3+i*.2,o)
    const m=w.at(w.length/2,0,1);if(Math.hypot(m[0]-c[0],m[2]-c[1])<Math.hypot(w.at(w.length/2,0,0)[0]-c[0],w.at(w.length/2,0,0)[2]-c[1]))w=new Wall(o,w.b,w.a,()=>ground,.3+i*.2,o)
    const l=w.length,way=Math.abs(w.nx*.40+w.nz*-.92)<.5
    w.eave=y2
    w.build(ground-1,y1,finish.ashlar,stone,way?[{u0:l/2-1.75,u1:l/2+1.75,y0:ground-1,y1:ground+3.9,arch:1.75,blind:true,deep:2.4,kind:finish.smooth,tint:0x191512,trim:shade(stone,1.25),wide:.4,proud:.1}]:[],{decay:.4})
    w.build(y1,y2,finish.plaster,white,[-1.9,1.9].map(u=>({u0:l/2+u-.6,u1:l/2+u+.6,y0:y1+1.1,y1:y1+1.5,kind:finish.smooth,tint:dark,deep:.3})),{decay:.2})
    w.bar(-.1,l+.1,y1-.1,y1+.12,0,.14,finish.ashlar,shade(stone,1.1),{fine:false})
    if(way)w.flat(l/2-.75,y1+.2,l/2+.75,y1+2.6,.12,finish.ashlar,shade(stone,.8))
  })
  const sq=(y,r)=>[[-1,-1],[0,-1],[1,-1],[1,0],[1,1],[0,1],[-1,1],[-1,0]].map(([u,v])=>f.at(u*r,y,v*r))
  loft(o,[sq(y2,h+.3),sq(y2+1.8,h-1.4),sq(y2+3.4,2.05),sq(y2+6.8,1.25),sq(y2+11.5,.35)],finish.scales,tile,{h:12,at:c})
  spike(o,c,y2+11.3,5,.3,0x2a2826)
  for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
    const p=f.plan(u*(h-.15),v*(h-.15))
    revolve(o,p,y2-2.8,[[.25,0],[1.15,1],[1.5,1.7],[1.5,4.2]],14,finish.plaster,white,{decay:.2})
    facets(o,p,y2+1.35,[[1.95,0],[1.25,.9],[.75,2.6],[.2,4.9]],10,finish.scales,tile);spike(o,p,y2+6.1,3.4,.2,0x2a2826)
  }
  k.solids.push({ring,eave:y2,ridge:y2+11})
}

// The town walls. The map draws some as an outline round their thickness:
// take one of its two long sides.
const oneSide=points=>{
  const n=points.length-1
  if(n<8||Math.hypot(points[0][0]-points[n][0],points[0][1]-points[n][1])>1)return {line:points,thick:1.5}
  let far=[0]
  for(let i=0;i<n;i++)for(let j=0;j<i;j++){const d=Math.hypot(points[i][0]-points[j][0],points[i][1]-points[j][1]);if(d>far[0])far=[d,j,i]}
  return {line:points.slice(far[1],far[2]+1),thick:1.9}
}
function* makeWalls(k,masses){
  const at={...k,o:masses.middle},{town}=k.w.survey
  for(const [i,{points,height}] of town.walls.entries()){
    if(height<5)continue
    const {line,thick}=oneSide(points),high=i===13?5:7.2
    wallRun(at,line,{height:p=>high*(.93+.12*noise(p.x*.06+i,p.z*.06)),thick,step:7,kind:finish.rubble,tint:0xc7bca6,decay:.35,cope:'tiles',tiles:shade(0xffffff,.82),snow:0,level:.5,seed:i*7.3,solid:false})
    yield
  }
  // Square towers on the wall under Tâmpa and the round gate bastion.
  for(const id of wallTowers){
    const b=town.buildings.find(q=>q.id===id)
    if(!b)continue
    const {o}=at,ground=k.ground(b.x,b.z),top=ground+(id===271103805?13.5:11.5)
    let ring=b.ring
    if(ring.reduce((s,[x,z],i)=>{const [u,v]=ring[(i+1)%ring.length];return s+x*v-u*z},0)<0)ring=ring.slice().reverse()
    ring.forEach((a,i)=>{
      const w=new Wall(o,a,ring[(i+1)%ring.length],k.ground,i*.3,o),l=w.length
      w.eave=top
      w.build(ground-3,top,finish.rubble,0xcbc0ab,l>4?[{u0:l/2-.4,u1:l/2+.4,y0:top-3.2,y1:top-2.2,kind:finish.smooth,tint:dark,deep:.3},{u0:l/2-.15,u1:l/2+.15,y0:top-7,y1:top-6,kind:finish.smooth,tint:dark,deep:.3}]:[],{decay:.35})
      const p=at.o,g=(q,r)=>[b.x+(q[0]-b.x)*r,q[1]?b.z+(q[1]-b.z)*r:0]
      const A=g(a,1.16),B=g(ring[(i+1)%ring.length],1.16)
      slope(p,[[A[0],top-.1,A[1]],[B[0],top-.1,B[1]],[b.x,top+5.4,b.z]],finish.scales,shade(0xffffff,.84))
    })
    yield
  }
}

export function* makeOldTown(k,masses){
  makeBlackChurch(k);yield
  makeCouncilHouse(k);yield
  makeSaintNicholas(k);yield
  makeEcaterinaGate(k);yield
  yield* makeWalls(k,masses)
}
