import {mix,noise} from '../core.js'
import {Wall,finish,hardWall,railing,shade} from '../climb/building.js'
import {hard} from '../sighisoara/solid.js'
import {blackTower,whiteTower} from './sites.js'
import {letter} from './letters.js'

const stone=0x8d8272,brown=0x7b6247,tile=0xffffff,dark=0x0d0b09

// The White Tower of 1494 on the slope of Warthe hill: half round towards the
// hill, with battlements, boxes on corbels to pour from, and a flat back that
// looks down on the town.
export function makeWhiteTower(k){
  const {o,fine}=k,{flat:[b,a],out,hill,town,top}=whiteTower
  const L=Math.hypot(b[0]-a[0],b[1]-a[1]),m=[(a[0]+b[0])/2,(a[1]+b[1])/2],e=[(b[0]-a[0])/L,(b[1]-a[1])/L],r=L/2
  // u runs along the flat back, v from it towards the hill.
  const at=(u,y,v)=>[m[0]+e[0]*u-out[0]*v,y,m[1]+e[1]*u-out[1]*v]
  const dir=(u,v)=>[e[0]*u-out[0]*v,0,e[1]*u-out[1]*v]
  const lime=0xd3cab8,walk=top-2.35,sill=walk+1.05,straight=1.3
  // Round the horseshoe: t from 0 to 1, with its outward direction.
  const arc=Math.PI*r,all=arc+2*straight
  const shape=(t,grow=0)=>{
    const s=t*all,R=r+grow
    if(s<straight)return {u:-R,v:s,n:[-1,0]}
    if(s>all-straight)return {u:R,v:all-s,n:[1,0]}
    const q=(s-straight)/r
    return {u:-R*Math.cos(q),v:straight+R*Math.sin(q),n:[-Math.cos(q),Math.sin(q)]}
  }
  const N=46,batter=y=>.62*Math.max(0,(sill-y)/(sill-town))**1.4
  const rough=(t,y)=>.10*(noise(t*31,y*.55)-.5)+.05*(noise(t*90,y*1.7)-.5)
  const levels=[town-1.4,town+1.2,34,36.6,38.4,40.2,42,43.8,45.6,47.2,walk-.4,sill]
  const row=(y,g=0)=>Array.from({length:N+1},(_,i)=>{const t=i/N,p=shape(t,batter(y)+g+rough(t,y));return at(p.u,y,p.v)})
  const outward=p=>{const x=p[0]-m[0]+out[0]*3,z=p[2]-m[1]+out[1]*3;return [x,.02,z]}
  o.sheet(levels.map(y=>row(y)),outward,finish.rubble,lime,{h:p=>p[1]-hill+.6,decay:.86,skin:(i,j)=>[j/N*all,levels[i]]})
  // The wall behind the battlements, and the roof it runs round.
  o.sheet([walk,sill].map(y=>Array.from({length:N+1},(_,i)=>{const p=shape(i/N,-.85);return at(p.u,y,p.v)})),p=>outward(p).map(v=>-v),finish.rubble,lime,{h:9,decay:.7,skin:(i,j)=>[j/N*all,i]})
  o.sheet([0,-.85].map(g=>Array.from({length:N+1},(_,i)=>{const p=shape(i/N,g);return at(p.u,sill,p.v)})),[0,1,0],finish.rubble,stone,{h:9,decay:.5})
  const deck=Array.from({length:N+1},(_,i)=>{const p=shape(i/N,-.8);return at(p.u,walk,p.v)})
  o.face(deck,[0,1,0],deck.map(p=>[p[0]-m[0],p[2]-m[1]]),finish.concrete,0x3a3936,{h:9,decay:.5})

  // A block turned to the wall at t: w along it, from "back" to "front" out.
  const lump=(t,y0,y1,w,back,front,kind,tint,more={})=>{
    const p=shape(t),h=Math.atan2(e[1]*p.n[1]+out[1]*p.n[0],e[0]*p.n[1]+out[0]*p.n[0]),d=(back+front)/2,c=at(p.u+p.n[0]*d,y0,p.v+p.n[1]*d)
    o.block(c,w,y1-y0,front-back,h,kind,tint,{h:8,decay:.7,...more})
    return {p,c,h}
  }
  // A small pitched cap of tiles along the wall.
  const cap=(t,y,w,back,front,rise)=>{
    const p=shape(t),s=[p.n[1],-p.n[0]],P=(a,d,q)=>at(p.u+p.n[0]*d+s[0]*a,q,p.v+p.n[1]*d+s[1]*a),mid=(back+front)/2,deep=(front-back)/2
    for(const g of [1,-1]){
      const n=dir(p.n[0]*g,p.n[1]*g),l=Math.hypot(rise,deep)
      o.face([P(-w/2,mid+g*deep,y),P(w/2,mid+g*deep,y),P(w/2,mid,y+rise),P(-w/2,mid,y+rise)],[n[0]*rise/l,deep/l,n[2]*rise/l],[[0,0],[w,0],[w,l],[0,l]],finish.scales,tile,{h:9})
    }
    for(const g of [1,-1]){const n=dir(s[0]*g,s[1]*g);o.face([P(g*w/2,back,y),P(g*w/2,front,y),P(g*w/2,mid,y+rise)],n,[[0,0],[1,0],[.5,.5]],finish.rubble,lime,{h:9,decay:.7})}
  }
  // Merlons in two steps, tall and low by turns.
  const count=15
  for(let i=0;i<count;i++){
    const t=(i+.5)/count,tall=i%2?1.02:1.3,w=all/count*.66
    lump(t,sill-.05,sill+tall,w,-.72,.02,finish.rubble,lime)
    cap(t,sill+tall-.03,w+.16,-.86,.16,.34)
  }
  // Boxes on corbels stand out from the wall under the battlements.
  for(const t of [.2,.5,.8]){
    const w=2.5,y0=walk-2.15,y1=walk+.25
    lump(t,y0,y1,w,-.1,.98,finish.plaster,lime,{decay:.35})
    const p=shape(t),s=[p.n[1],-p.n[0]],P=(a,d,q)=>at(p.u+p.n[0]*d+s[0]*a,q,p.v+p.n[1]*d+s[1]*a),n=dir(...p.n)
    // The lean-to roof over it.
    const l=Math.hypot(1.3,.85)
    o.face([P(-w/2-.16,1.2,y1-.04),P(w/2+.16,1.2,y1-.04),P(w/2+.16,-.05,y1+.85),P(-w/2-.16,-.05,y1+.85)],[n[0]*.55,.83,n[2]*.55],[[0,0],[w,0],[w,l],[0,l]],finish.scales,tile,{h:9})
    for(const g of [1,-1])o.face([P(g*w/2,0,y1-.05),P(g*w/2,.98,y1-.05),P(g*w/2,0,y1+.8)],dir(s[0]*g,s[1]*g),[[0,0],[1,0],[0,1]],finish.plaster,lime,{h:9,decay:.35})
    o.face([P(-w/2-.16,1.2,y1-.1),P(w/2+.16,1.2,y1-.1),P(w/2+.16,1.2,y1-.02),P(-w/2-.16,1.2,y1-.02)],n,[[0,0],[w,0],[w,.1],[0,.1]],finish.planks,0x5d4632,{h:9})
    for(const q of [-1,-.34,.34,1])for(const [d0,h0,d1,h1] of [[.05,-.95,.42,-.5],[.05,-.5,.72,-.16],[.05,-.2,1.0,.02]])lump(t+q*(w/2-.17)/all,y0+h0,y0+h1,.3,d0-.3,d1,finish.rubble,stone,{decay:.1})
    // A small square hole looks out of the box.
    slot(P,n,0,.985,y0+1.1,.42,.42)
  }
  // Deep square holes and slits, framed in stone.
  function slot(P,n,a,d,y,w,h,frame=stone){
    o.face([P(-w/2+a,d+.012,y),P(w/2+a,d+.012,y),P(w/2+a,d+.012,y+h),P(-w/2+a,d+.012,y+h)],n,[[0,0],[w,0],[w,h],[0,h]],finish.smooth,dark,{h:9})
    for(const [a0,a1,y0,y1] of [[-w/2-.17,-w/2,-.17,h+.17],[w/2,w/2+.17,-.17,h+.17],[-w/2,w/2,-.17,0],[-w/2,w/2,h,h+.17]]){
      fine.beam(P(a+a0,d+.03,y+(y0+y1)/2),P(a+a1,d+.03,y+(y0+y1)/2),.1,y1-y0,finish.rubble,frame,{h:8,decay:.1})
    }
  }
  for(const [t,y,w,h] of [[.09,43.4,.5,.62],[.3,43.1,.62,.62],[.41,39.6,.44,.8],[.62,43.3,.62,.62],[.7,39.4,.42,.82],[.91,43.4,.5,.62],[.5,41.6,.5,.5],[.16,39.8,.42,.7],[.84,39.8,.42,.7]]){
    const p=shape(t,batter(y)),s=[p.n[1],-p.n[0]]
    slot((a,d,q)=>at(p.u+p.n[0]*d+s[0]*a,q,p.v+p.n[1]*d+s[1]*a),dir(...p.n),0,.06,y,w,h)
  }

  // The back towards the town.
  const wall=new Wall(o,a,b,()=>town,.4,fine),mid=L/2,y0=town-1.4
  // The wall was numbered from the left as seen from the town.
  const open=[]
  const window=(u,y,w,h,arch=0,wide=.2)=>open.push({u0:u-w/2,u1:u+w/2,y0:y,y1:y+h,arch:arch*w,trim:brown,wide,proud:.06,stone:finish.rubble,kind:finish.casement,tint:0x3c2a1c,deep:.42,seed:(u*.37+y*.11)%1,glow:0})
  window(mid-4.6,43.6,1.05,1.25);window(mid-3,43.6,1.05,1.25);window(mid+3,43.6,1.05,1.25);window(mid+4.6,43.6,1.05,1.25)
  window(mid-4.4,39.3,.72,1.05,.5);window(mid+4.4,39.3,.72,1.05,.5);window(mid,39,.8,1.2,.5)
  open.push({u0:mid-.62,u1:mid+.62,y0:town+3.9,y1:town+6.1,arch:.5,kind:finish.door,tint:0x5b3f28,trim:brown,wide:.24,proud:.07,stone:finish.rubble,deep:.4,seed:.4})
  wall.build(y0,sill,finish.rubble,lime,open,{decay:.86})
  hardWall(k.w,wall,[],{height:3.4,thick:.6})
  // String courses of tiles, stepping down at the corners.
  const course=(u0,u1,y)=>{
    const P=(u,d,q)=>wall.at(u,q,d)
    o.face([P(u0,.42,y),P(u1,.42,y),P(u1,.0,y+.3),P(u0,0,y+.3)],[wall.nx*.58,.81,wall.nz*.58],[[u0,0],[u1,0],[u1,.5],[u0,.5]],finish.scales,tile,{h:9})
    wall.bar(u0,u1,y-.12,y,0,.36,finish.rubble,stone,{ends:true})
  }
  course(2.1,L-2.1,46.5);course(.1,2.1,45.4);course(L-2.1,L-.1,45.4);course(2.4,L-2.4,42.4)
  // Buttresses stand at the corners under caps of dark sheet.
  for(const [u0,u1] of [[-.35,1.75],[L-1.75,L+.35]]){
    wall.bar(u0,u1,y0,44.1,-.2,1.05,finish.rubble,lime,{fine:false,decay:.86,under:false})
    const P=(u,d,q)=>wall.at(u,q,d)
    o.face([P(u0-.08,1.16,44.05),P(u1+.08,1.16,44.05),P(u1+.08,-.1,45.2),P(u0-.08,-.1,45.2)],[wall.nx*.68,.73,wall.nz*.68],[[0,0],[2.2,0],[2.2,1.6],[0,1.6]],finish.sheet,0x4a443f,{h:9,decay:.5})
    for(const [u,g] of [[u0,-1],[u1,1]])o.face([P(u,0,44.05),P(u,1.05,44.05),P(u,0,45.15)],[wall.ex*g,0,wall.ez*g],[[0,0],[1,0],[0,1]],finish.rubble,lime,{h:9,decay:.86})
  }
  // The middle box with its arched window.
  {
    const u0=mid-1.35,u1=mid+1.35,P=(u,d,q)=>wall.at(u,q,d)
    wall.bar(u0,u1,42.9,46.2,0,1.05,finish.plaster,lime,{fine:false,decay:.35})
    for(const u of [mid-1.15,mid-.4,mid+.4,mid+1.15])for(const [h0,h1,d] of [[-1,-.5,.4],[-.55,-.2,.72],[-.24,0,1]])wall.bar(u-.15,u+.15,42.9+h0,42.9+h1,0,d,finish.rubble,stone,{fine:false})
    o.face([P(u0-.18,1.3,46.12),P(u1+.18,1.3,46.12),P(u1+.18,0,47),P(u0-.18,0,47)],[wall.nx*.56,.83,wall.nz*.56],[[0,0],[3,0],[3,1.6],[0,1.6]],finish.scales,tile,{h:9})
    for(const [u,g] of [[u0,-1],[u1,1]])o.face([P(u,0,46.2),P(u,1.05,46.2),P(u,0,46.95)],[wall.ex*g,0,wall.ez*g],[[0,0],[1,0],[0,.8]],finish.plaster,lime,{h:9,decay:.35})
    wall.opening({u0:mid-.42,u1:mid+.42,y0:43.9,y1:45.5,arch:.42,kind:finish.casement,tint:0x3c2a1c,trim:brown,wide:.2,proud:.05,stone:finish.rubble,deep:.02,seed:.6},finish.plaster,lime,{plane:1.06})
  }
  // Slits with stepped brick over them.
  for(const u of [mid-2.6,mid+2.6]){
    wall.flat(u-.13,40.4,u+.13,41.5,.014,finish.smooth,dark,{fine:true})
    for(const [w,h] of [[.62,0],[.42,.16],[.2,.32]])wall.bar(u-w,u+w,41.56+h,41.7+h,0,.05,finish.brick,0xd8a48e)
  }
  // Battlements over the back, and the pole with the flag.
  for(let i=0,n=8;i<n;i++){
    const u=L*(i+.5)/n,w=L/n*.62,h=i%2?1.02:1.3
    wall.bar(u-w/2,u+w/2,sill-.05,sill+h,-.7,0,finish.rubble,lime,{fine:false,decay:.7,under:false})
    const P=(q,d,y)=>wall.at(q,y,d)
    for(const g of [1,-1])o.face([P(u-w/2-.08,-.35+g*.5,sill+h-.03),P(u+w/2+.08,-.35+g*.5,sill+h-.03),P(u+w/2+.08,-.35,sill+h+.32),P(u-w/2-.08,-.35,sill+h+.32)],[wall.nx*g*.57,.82,wall.nz*g*.57],[[0,0],[w,0],[w,.6],[0,.6]],finish.scales,tile,{h:9})
  }
  o.sheet([walk,sill].map(y=>[wall.at(.3,y,-.8),wall.at(L-.3,y,-.8)]),[-wall.nx,0,-wall.nz],finish.rubble,lime,{h:9,decay:.7})
  o.face([wall.at(0,sill,0),wall.at(L,sill,0),wall.at(L,sill,-.8),wall.at(0,sill,-.8)],[0,1,0],[[0,0],[L,0],[L,.8],[0,.8]],finish.rubble,stone,{h:9})
  const pole=at(0,walk,4)
  o.beam(pole,[pole[0],pole[1]+7.4,pole[2]],.09,.09,finish.steel,0xb9b6ae,{h:9,decay:.2})
  const colours=[0x1c3f8c,0xe0b11f,0xb02a24],wave=q=>[.16*Math.sin(q*3.1)*q,.05*Math.cos(q*4)*q]
  for(let i=0;i<3;i++){
    const strip=h=>Array.from({length:4},(_,j)=>{const q=(i+j/3)*.86,[s,d]=wave(q);return [pole[0]+.96*q+.25*s,pole[1]+h+d-.05*q,pole[2]+.28*q-s]})
    for(const g of [1,-1])o.sheet([strip(5.6),strip(7.25)],[-.28*g,0,.96*g],finish.smooth,colours[i],{h:9})
  }
  // A wooden stair climbs to the door above the town side.
  {
    const P=(u,d,q)=>wall.at(u,q,d),door=town+3.86,wood=0x6d5138,g=k.ground
    fine.block(P(mid,1.05,door-.14),2.2,.14,2,Math.atan2(wall.ez,wall.ex),finish.planks,wood,{h:4})
    for(const u of [mid-1,mid+1])fine.beam(P(u,1.95,town-.6),P(u,1.95,door+1.05),.14,.14,finish.planks,wood,{h:3})
    const run=5.6,n=15,s0=mid+1.1
    for(let i=0;i<n;i++){const q=(i+.5)/n;fine.block(P(s0+run*q,1.45,door-3.8*q-.06),run/n+.04,.05,1,Math.atan2(wall.ez,wall.ex),finish.planks,wood,{h:3})}
    for(const d of [.95,1.95]){
      fine.beam(P(s0,d,door-.1),P(s0+run,d,door-3.9),.06,.24,finish.planks,wood,{h:3})
      fine.beam(P(s0,d,door+.95),P(s0+run,d,door-2.85),.07,.08,finish.planks,wood,{h:3})
      for(let i=0;i<=5;i++){const q=i/5;fine.beam(P(s0+run*q,d,door-3.85*q),P(s0+run*q,d,door+.95-3.8*q),.07,.07,finish.planks,wood,{h:3})}
    }
    railing(fine,[P(mid-1,1.95,door),P(mid+1,1.95,door)],{tint:wood,kind:finish.planks,size:.07,rails:[.95,.5]})
    // Long wooden steps come up the slope from the town.
    let p=wall.at(mid+6.6,0,1.6),last
    for(let i=0;i<34;i++){
      const x=p[0]+wall.nx*i*.92+wall.ex*Math.sin(i*.2)*1.1,z=p[2]+wall.nz*i*.92+wall.ez*Math.sin(i*.2)*1.1,y=g(x,z)
      fine.block([x,y-.1,z],1.9,.2,.34,Math.atan2(wall.ez,wall.ex),finish.planks,0x6a5038,{h:.2})
      if(i%4===0){
        const q=[x+wall.ex*1.05,y,z+wall.ez*1.05]
        fine.beam([q[0],y-.2,q[2]],[q[0],y+1,q[2]],.09,.09,finish.planks,0x6a5038,{h:1})
        if(last)fine.beam([last[0],last[1]+.95,last[2]],[q[0],y+.95,q[2]],.07,.09,finish.planks,0x6a5038,{h:1})
        last=q
      }
    }
  }
  // A car meets the round side as straight walls.
  for(let i=0;i<10;i++){
    const p=shape(i/10,.5),q=shape((i+1)/10,.5),A=at(p.u,0,p.v),B=at(q.u,0,q.v)
    hard(k.w,[A[0],A[2]],[B[0],B[2]],{thick:.6,height:5})
  }
  k.solids.push({ring:whiteTower.ring,eave:top,ridge:top})
}

// The Black Tower of 1494 on its rock above the wall street. It burned in
// 1559 and has worn a glass pyramid instead of a roof since 1996.
export function makeBlackTower(k){
  const {o,fine}=k,{ring,middle:c,floor,height,roof}=blackTower
  // Even out the outline to a rectangle.
  const ax=[ring[1][0]-ring[0][0]+ring[2][0]-ring[3][0],ring[1][1]-ring[0][1]+ring[2][1]-ring[3][1]],l=Math.hypot(...ax),e=[ax[0]/l,ax[1]/l],f=[-e[1],e[0]]
  const A=3.28,B=2.92,rock=0x9d978c
  const at=(u,y,v)=>[c[0]+e[0]*u+f[0]*v,y,c[1]+e[1]*u+f[1]*v],dir=(u,v)=>[e[0]*u+f[0]*v,0,e[1]*u+f[1]*v]
  const base=floor-3.4,ledge=floor+3.7,top=floor+height
  // How far the wall stands out at a height: thick below, then a set-back.
  const out=y=>y<ledge?.62+.42*(ledge-y)/(ledge-base):.30*(top-y)/(top-ledge)
  const sides=[[1,0],[0,1],[-1,0],[0,-1]]
  for(const [p,q] of sides){
    const half=p?B:A,face=p?A:B,n=9
    const row=y=>Array.from({length:n+1},(_,i)=>{
      const s=mix(-1,1,i/n),g=out(y),r=i&&i<n?.13*(noise(s*4+p*3+q*7,y*.9)-.5):0,w=(half+g)*s,d=face+g+r
      return at(p*d-q*w,y,q*d+p*w)
    })
    const lower=[base,floor-1,floor+.6,floor+2.1,ledge-.02],upper=[ledge,ledge+1.6,ledge+3.2,ledge+4.9,top]
    for(const ys of [lower,upper])o.sheet(ys.map(row),dir(p,q),finish.rubble,rock,{h:v=>v[1]-floor+.8,decay:0,skin:(i,j)=>[j/n*2*half+p*3.1+q*7.7,ys[i]]})
    // The ledge sheds the rain.
    const a=row(ledge-.02),b=row(ledge)
    o.sheet([a,b],[p*e[0]+q*f[0],2,p*e[1]+q*f[1]],finish.rubble,shade(rock,.92),{h:9})
    // Slits, two in a row, in three rows. The tower is taller than it looks
    // from the road, so the lowest row sits over the ledge.
    const spot=(s,y,d)=>{const g=face+out(y)+d;return at(p*g-q*s,y,q*g+p*s)}
    for(const [y,h] of [[floor+1.5,.72],[ledge+1.5,.78],[ledge+4.5,.78]])for(const s of [-1.15,1.15]){
      o.face([spot(s-.12,y,.075),spot(s+.12,y,.075),spot(s+.12,y+h,.075),spot(s-.12,y+h,.075)],dir(p,q),[[0,0],[.24,0],[.24,h],[0,h]],finish.smooth,dark,{h:9})
      for(const g of [-1,1])fine.beam(spot(s+g*.21,y-.1,.06),spot(s+g*.21,y+h+.1,.06),.16,.12,finish.rubble,shade(rock,1.12),{h:7})
      fine.beam(spot(s-.34,y+h+.1,.06),spot(s+.34,y+h+.1,.06),.14,.18,finish.rubble,shade(rock,1.12),{h:7})
    }
    // Steel posts carry a band of glass, and struts the wide eaves.
    const steel=0x4c5357,eave=top+1.15,w=half-.12,d=face-.16,P=(s,y,g)=>at(p*(d+g)-q*s,y,q*(d+g)+p*s)
    o.joinery([P(w,top,0),P(-w,top,0),P(-w,eave,0),P(w,eave,0)],dir(p,q),finish.glass,0xffffff,2*w,1.15,.7,0)
    for(let i=0;i<=5;i++){const s=mix(-w,w,i/5);fine.beam(P(s,top-.05,.02),P(s,eave,.02),.07,.07,finish.steel,steel,{h:9})}
    o.beam(P(-w,top+.04,.02),P(w,top+.04,.02),.1,.1,finish.steel,steel,{h:9});o.beam(P(-w,eave,.02),P(w,eave,.02),.12,.12,finish.steel,steel,{h:9})
    const reach=1.15,W=half+reach-.12,tip=at(0,eave+roof,0)
    for(const s of [-w,-w/3,w/3,w])fine.beam(P(s,top+.08,.04),P(s*(W/w),eave+.02,reach),.06,.06,finish.steel,steel,{h:9})
    // The glass itself, in strips between bars.
    const edge=s=>P(s*W,eave+.06,reach),R=Math.hypot(face+reach,roof),nrm=[dir(p,q)[0]*roof/R,(face+reach)/R,dir(p,q)[2]*roof/R]
    o.joinery([edge(1),edge(-1),tip,tip].map(v=>v),nrm,finish.glass,0xdfeaf0,2*W,R,.4,0)
    o.face([edge(-1),edge(1),tip],nrm.map(v=>-v),[[0,0],[1,0],[.5,1]],finish.smooth,0x5a666b,{h:9})
    for(let i=0;i<=6;i++){const s=mix(-1,1,i/6),t=1-Math.abs(s);const a=edge(s),m=[mix(a[0],tip[0],t),mix(a[1],tip[1],t),mix(a[2],tip[2],t)];if(t>.02)fine.beam(a,m.map((v,j)=>j===1?v+.03:v),.05,.06,finish.steel,steel,{h:9})}
    for(const t of [.33,.66]){const a=edge(-1).map((v,j)=>mix(v,tip[j],t)),b=edge(1).map((v,j)=>mix(v,tip[j],t));fine.beam(a,b,.04,.05,finish.steel,steel,{h:9})}
    o.beam(edge(-1),edge(1),.09,.11,finish.steel,steel,{h:9});o.beam(edge(1),tip,.09,.1,finish.steel,steel,{h:9})
  }
  // The deck and its steep stair stand on the side towards the town (+u, +v).
  const town=e[0]*.8+e[1]*.6>0?1:-1,wood=0x6e5a45,steel=0x5b6265,D=(u,y,v)=>at(town*u,y,v)
  const y=floor+.15,far=A+1+2.1
  o.face([D(A+.6,y,-B-1.2),D(far,y,-B-1.2),D(far,y,B+1.2),D(A+.6,y,B+1.2)],[0,1,0],[[0,0],[2.5,0],[2.5,8],[0,8]],finish.planks,wood,{h:3})
  o.face([D(far,y-.24,-B-1.2),D(far,y-.24,B+1.2),D(far,y,B+1.2),D(far,y,-B-1.2)],dir(town,0),[[0,0],[8,0],[8,.24],[0,.24]],finish.steel,steel,{h:3})
  for(const v of [-B-1,0,B+1]){const p=D(far-.15,y,v);o.beam([p[0],k.ground(p[0],p[2])-.5,p[2]],p,.16,.16,finish.steel,steel,{h:2})}
  railing(fine,[D(A+1,y,-B-1.15),D(far-.05,y,-B-1.15),D(far-.05,y,B+1.15)],{tint:steel,rails:[1.05,.75,.45,.15],post:1.4})
  // The stair turns down the rock.
  let p=D(A+1.6,y,B+1.2),h=0
  const go=dir(0,1),line=[]
  for(let i=0;i<26;i++){
    const x=p[0]+go[0]*i*.3,z=p[2]+go[2]*i*.3,g=k.ground(x,z)
    h=Math.max(y-.2*i,g+.05)
    line.push([x,h,z]);fine.block([x,h-.05,z],1.15,.05,.3,Math.atan2(go[2],go[0])+Math.PI/2,finish.steel,steel,{h:2})
    if(h<=g+.06&&i>5)break
  }
  const side=dir(town,0)
  for(const g of [-.58,.58])railing(fine,line.filter((_,i)=>i%3===0||i===line.length-1).map(q=>[q[0]+side[0]*g,q[1],q[2]+side[2]*g]),{tint:steel,rails:[1,.55],post:1.2})
  // The name of its century stands on the wall towards the town.
  const words='SECOLUL XV',size=.5
  for(const [i,q] of [...words].entries()){
    const u=(i-(words.length-1)/2)*.5*town
    letter(o,q,(a,b)=>{const g=A+out(floor+2.75)+.12;return at(town*g,floor+2.6+b*size,(u+(a-.5)*.34*town))},.06,.04,finish.steel,0xd9d5c8)
  }
  for(const [p0,p1] of [[[A,-B],[A,B]],[[A,B],[-A,B]],[[-A,B],[-A,-B]],[[-A,-B],[A,-B]]]){const P=at(p0[0]*1.2,0,p0[1]*1.2),Q=at(p1[0]*1.2,0,p1[1]*1.2);hard(k.w,[P[0],P[2]],[Q[0],Q[2]],{thick:.6,height:5})}
  k.solids.push({ring,eave:top,ridge:top+roof})
}
