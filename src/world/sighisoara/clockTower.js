import {point} from '../core.js'
import {finish,shade} from './masonry.js'
import {Wall} from './facade.js'
import {beside,facets,lantern,loft,passage,prism,revolve} from './shapes.js'
import {hard,hardWall} from './solid.js'
import {deep,foot,north,west} from './towerClock.js'

// The Clock Tower: 64 m from the street to the vane, fourteen metres wide
// towards the town and nine deep, with the road running through its foot.
// Heights were read off photographs of both faces.
const lime=0xd9cdb8,timber=0x2b2017,zinc=0x8d958f,iron=0x14120f

export function clockTower(k){
  const {o,fine,w}=k,{track}=w
  const l=Math.hypot(north[0]-west[0],north[1]-west[1]),ex=(north[0]-west[0])/l,ez=(north[1]-west[1])/l,ix=-ez,iz=ex
  const go=(p,d)=>[p[0]+ix*d,p[1]+iz*d],east=go(north,deep),south=go(west,deep)
  const y0=track.sample(foot).y,turn=Math.atan2(ez,ex)
  const walls=[[west,north],[north,east],[east,south],[south,west]].map(([a,b],i)=>new Wall(o,a,b,k.ground,.21+i*.7,fine))
  const [citadel,,town]=walls
  const gates=passage(k,citadel,town,3250.3,3261.4,{half:1.92,spring:2.05,rise:1.88,tint:0xcfc3ae,decay:.7})
  // From the viewer's left, as the photographs show each face.
  const from=(wall,v0,v1,y,h,more)=>({u0:wall.length-v1,u1:wall.length-v0,y0:y0+y,y1:y0+y+h,...more})
  const slit=(wall,v,y,h=.72,w=.2)=>from(wall,v-w/2,v+w/2,y,h,{blind:true,deep:.4,kind:finish.smooth,tint:0x0d0b09})
  walls.forEach((wall,i)=>{
    const wide=i%2===0,L=wall.length,n=wide?8:5,list=[]
    if(i===0)list.push(gates[0]);
    if(i===2)list.push(gates[1])
    // Tall slots below the clock, each ending in a snowy sill.
    for(let j=0;j<n;j++){
      const v=L*(j+.52)/n+(wide?0:.05)
      list.push(from(wall,v-.36,v+.36,17.15+.25*(j%3===1),3.55,{blind:true,deep:.5}))
      if(wide&&(j+i)%3===0)list.push(slit(wall,v,16.05))
    }
    if(i===0){
      // Two tall blind arches and the only window in the lower wall.
      list.push(from(wall,2,4.75,5.35,4.35,{blind:true,deep:.24,arch:1.5,point:true}),from(wall,8.35,10.6,5.35,4.35,{blind:true,deep:.24,arch:1.3,point:true}))
      list.push(slit(wall,3.35,6.5,.95,.22),slit(wall,9.5,11.1))
      list.push(from(wall,7.1,8.2,11.7,1.5,{kind:finish.shutter,tint:0x4b3020,deep:.16,seed:.4,trim:0xb8ab95,wide:.12,stone:finish.smooth}))
    }
    if(i===2)for(const v of [1.7,5.3,8.7])list.push(from(wall,v-.45,v+.45,12.35,1.25,{kind:finish.loft,tint:0x3a2a1d,deep:.34,seed:.3,trim:0xb8ab95,wide:.1}))
    if(!wide)list.push(slit(wall,L*.5,9.2,1),slit(wall,L*.5,13.4,1))
    wall.build(y0-6,y0+21.2,finish.rubble,lime,list.filter(Boolean),{decay:.62})
    wall.bar(-.1,L+.1,y0+21.12,y0+21.4,0,.13,finish.smooth,shade(lime,.86),{snow:1,fine:false})
    // The clock storey.
    const up=[]
    if(wide){
      const clock=i===0?8.95:5.1,niche=i===0?5.15:8.55
      up.push(from(wall,niche-.92,niche+.92,21.62,3.3,{blind:true,deep:.95,kind:finish.planks,tint:0x3d8a52,arch:.42,trim:0xcabfa9,wide:.16,proud:.05}))
      for(const v of [.75,2.5,L-2.1,L-.7])up.push(slit(wall,v,22.5,.95,.19))
      dial(k,wall,L-clock,y0+23.35)
      figures(k,wall,L-niche,y0+21.62)
    }else up.push(slit(wall,L*.3,22.5,.95,.2),slit(wall,L*.7,22.5,.95,.2))
    wall.build(y0+21.4,y0+25.6,finish.plaster,shade(lime,.93),up,{decay:.52})
    gallery(k,wall,y0,wide?7:4)
  })
  galleryRoom(k,walls,y0,go)
  roof(k,{c:[(west[0]+east[0])/2,(west[1]+east[1])/2],ex,ez,ix,iz,X:l/2,Z:deep/2,y0,turn})
  stub(k,citadel,y0)
  // Lanterns glow under the crown of the passage and in the yard beyond.
  for(const s of [3252.2,3259.6]){
    const p=beside(track,s,.05,3.72)
    lantern(k,p,{size:.9,power:1.15,reach:8.5})
  }
  k.solids.push({ring:[west,north,east,south],x:(west[0]+east[0])/2,z:(west[1]+east[1])/2,r:9,top:y0+29})
  walls.forEach((wall,i)=>hardWall(w,wall,i===0?[gates[0]]:i===2?[gates[1]]:[]))
}

function dial(k,wall,u,y){
  const {o}=k,n=28,r=1.42,at=(a,q)=>wall.at(u+q*Math.cos(a),y+q*Math.sin(a),.1)
  const round=Array.from({length:n},(_,i)=>[r*Math.cos(i/n*2*Math.PI),r*Math.sin(i/n*2*Math.PI)])
  o.face(round.map(([a,b])=>wall.at(u+a,y+b,.1)),wall.normal,round.map(([a,b])=>[-a,b]),finish.dial,0xffffff,{h:20,at:wall.a})
  // A turned frame and the square panel of pale stone behind it.
  for(let i=0;i<n;i++){
    const a=i/n*2*Math.PI,b=(i+1)/n*2*Math.PI,m=(a+b)/2
    const P=(t,q,out)=>wall.at(u+q*Math.cos(t),y+q*Math.sin(t),out)
    o.face([P(a,r,.12),P(b,r,.12),P(b,r+.09,.12),P(a,r+.09,.12)],wall.normal,[[0,0],[.3,0],[.3,.1],[0,.1]],finish.smooth,0x4a3a2a,{h:20,at:wall.a})
    o.face([P(a,r+.09,.12),P(b,r+.09,.12),P(b,r+.09,.02),P(a,r+.09,.02)],[wall.ex*Math.cos(m),Math.sin(m),wall.ez*Math.cos(m)],
      [[0,0],[.3,0],[.3,.1],[0,.1]],finish.smooth,0x4a3a2a,{h:20,snow:1,at:wall.a})
  }
  const q=1.72,plane=.035,t=0xcfc5b2
  wall.shape([[u-q,y-q],[u+q,y-q],[u+q,y+q*.75],[u+q*.5,y+q*1.05],[u-q*.5,y+q*1.05],[u-q,y+q*.75]],plane,finish.plaster,t,{decay:.3})
  for(const [a,b,c,d] of [[-q-.09,-q,-q,q*.75],[q,q+.09,-q,q*.75],[-q-.12,q+.12,-q-.12,-q]])wall.bar(u+a,u+b,y+c,y+d,0,.09,finish.smooth,shade(t,.88),{snow:.9,fine:false})
}

// Carved limewood figures in two tiers, as they turn out with the clock.
function figures(k,wall,u,y){
  const {fine}=k
  const body=(du,dy,s,robe,trim)=>{
    const p=wall.at(u+du,y+dy,-.42),c=[p[0],p[2]]
    revolve(fine,c,p[1],[[.24*s,0],[.25*s,.12*s],[.17*s,.75*s],[.21*s,1.02*s],[.17*s,1.16*s],[.05*s,1.24*s]],7,finish.smooth,robe,{h:20})
    revolve(fine,c,p[1]+1.22*s,[[.02,0],[.095*s,.08*s],[.1*s,.16*s],[.02,.26*s]],7,finish.smooth,0xc99f7f,{h:20})
    revolve(fine,c,p[1]+1.38*s,[[.105*s,0],[.09*s,.08*s],[.01,.13*s]],7,finish.smooth,trim,{h:20})
    const a=wall.at(u+du-.18*s,y+dy+.98*s,-.36),b=wall.at(u+du-.33*s,y+dy+1.25*s,-.24)
    fine.beam(a,b,.08*s,.08*s,finish.smooth,robe,{h:20})
  }
  body(0,1.52,1.02,0xb9c4cf,0xb58a35)
  body(-.56,1.6,.6,0xc7a24a,0x7c2f26);body(.56,1.6,.6,0xb5463a,0xb58a35)
  wall.bar(u-.92,u+.92,y+1.4,y+1.52,-.9,-.12,finish.planks,0x7a5a36,{fine:false})
  body(-.52,.05,.78,0x7c2f26,0xcaa24a);body(.02,.05,.84,0x2f4f7a,0xcaa24a);body(.55,.05,.78,0x3d6a3b,0x8a6a42)
}

// Seven timber arches look out from under the roof on the broad sides.
function gallery(k,wall,y0,n){
  const {o}=k,L=wall.length,a=y0+25.6,out=.46
  wall.bar(-out,L+out,a-.04,a+.2,0,out+.1,finish.smooth,shade(lime,.8),{snow:.9,fine:false})
  wall.bar(-out+.05,L+out-.05,a+.2,a+1.36,-.02,out-.06,finish.plaster,shade(lime,.84),{snow:.8,fine:false,decay:.72,under:false})
  const u=i=>-out+.1+(L+2*out-.2)*i/n
  for(let i=0;i<=n;i++)wall.bar(u(i)-.1,u(i)+.1,a-.08,a+3.42,out-.08,out+.13,finish.planks,timber,{fine:false,snow:0})
  wall.bar(-out-.1,L+out+.1,a+1.32,a+1.44,out-.12,out+.1,finish.planks,timber,{fine:false,snow:1})
  for(let i=0;i<n;i++)
    wall.opening({u0:u(i)+.1,u1:u(i+1)-.1,y0:a+1.44,y1:a+3.3,arch:.78,open:true,deep:.12},finish.planks,timber,{plane:out+.03})
  wall.bar(-out-.12,L+out+.12,a+3.3,a+3.5,.2,out+.16,finish.planks,timber,{fine:false})
}
function galleryRoom(k,walls,y0,go){
  const {o}=k,inset=1.05,green=0x9fb79d
  walls.forEach((wall,i)=>{
    const a=[wall.a[0]+(wall.ex-wall.nx)*inset,wall.a[1]+(wall.ez-wall.nz)*inset],b=[wall.b[0]-(wall.ex+wall.nx)*inset,wall.b[1]-(wall.ez+wall.nz)*inset]
    const room=new Wall(o,a,b,()=>y0+25.8,.4+i,k.fine),list=[]
    room.eave=y0+29.1
    const n=i%2?1:3
    for(let j=0;j<n;j++){
      const c=room.length*(j+.5)/n
      list.push({u0:c-.42,u1:c+.42,y0:y0+26.75,y1:y0+28.15,kind:finish.casement,tint:0x5a4030,glow:j===1?.8:0,seed:.3+.2*j,trim:0xd8d5c4,wide:.09})
    }
    room.build(y0+25.8,y0+29.12,finish.planks,shade(green,.34),list)
    // The boarded floor and ceiling of the gallery.
    const P=(q,out,h)=>{const s=out/Math.SQRT2*Math.SQRT2;return [q[0]+wall.nx*s,h,q[1]+wall.nz*s]}
    const outer=[[wall.a[0]-wall.ex*.95+wall.nx*.95,wall.a[1]-wall.ez*.95+wall.nz*.95],[wall.b[0]+wall.ex*.95+wall.nx*.95,wall.b[1]+wall.ez*.95+wall.nz*.95]]
    const skin=[[0,0],[wall.length+1.9,0],[wall.length-1,2],[1,2]]
    o.face([P(outer[0],0,y0+29.12),P(outer[1],0,y0+29.12),P(b,0,y0+29.12),P(a,0,y0+29.12)],[0,-1,0],skin,finish.planks,shade(green,.36),{h:9,at:wall.a})
    o.face([P(wall.a,.3,y0+25.82),P(wall.b,.3,y0+25.82),P(b,0,y0+25.82),P(a,0,y0+25.82)],[0,1,0],skin,finish.planks,0x7a6750,{h:9,snow:.35,at:wall.a})
  })
}

// Glazed tiles sweep up from a broad skirt to an open lantern, and two onion
// domes in sheet metal carry the spire.
function roof(k,t){
  const {o,fine}=k,{c,ex,ez,ix,iz,X,Z,y0,turn}=t
  const at=(a,b)=>[c[0]+ex*a+ix*b,c[1]+ez*a+iz*b]
  const h= [29.12,29.9,30.75,31.6,32.6,33.6,34.7,35.8,36.8,37.75]
  const rx=[X+.98,X-.55,5.05,4.5,4.02,3.68,3.36,3.05,2.74,2.46]
  const rz=[Z+.98,Z+.12,3.95,3.74,3.52,3.34,3.14,2.92,2.68,2.46]
  const cx=[X+.98,4.1,1.95,1.74,1.58,1.45,1.33,1.21,1.11,1.02]
  const cz=[Z+.98,2.8,1.6,1.5,1.41,1.33,1.25,1.17,1.09,1.02]
  const rings=h.map((y,i)=>[[rx[i],-cz[i]],[rx[i],cz[i]],[cx[i],rz[i]],[-cx[i],rz[i]],[-rx[i],cz[i]],[-rx[i],-cz[i]],[-cx[i],-rz[i]],[cx[i],-rz[i]]]
    .map(([a,b])=>{const p=at(a,b);return [p[0],y0+y,p[1]]}))
  loft(o,rings.slice(0,3),finish.glazed,0xffffff,{snow:.66,at:c})
  loft(o,rings.slice(2),finish.glazed,0xffffff,{snow:.3,at:c})
  for(let i=0;i<8;i++)for(let j=1;j<rings.length;j++)
    o.beam(rings[j-1][i],rings[j][i],.24,.15,finish.smooth,j<3?0xa8672f:0xc08a35,{h:9,snow:.25})
  // The edge of the eaves.
  for(let i=0;i<4;i++){
    const q=[[1,-1],[1,1],[-1,1],[-1,-1]],a=q[i],b=q[(i+1)%4],p=at(a[0]*(X+.98),a[1]*(Z+.98)),r=at(b[0]*(X+.98),b[1]*(Z+.98))
    o.beam([p[0],y0+29.06,p[1]],[r[0],y0+29.06,r[1]],.12,.17,finish.smooth,0x3b352d,{h:9,snow:1})
  }
  const ring=(y,r0,r1,h,kind=finish.smooth,tint=0x2d322e)=>prism(o,c,y0+y,r0,y0+y+h,r1,8,kind,tint,{turn:turn+Math.PI/8,snow:.9})
  const open=(y,h,r,n,size,tint)=>{
    for(let i=0;i<n;i++){
      const a=turn+Math.PI/8+i/n*2*Math.PI,x=c[0]+r*Math.cos(a),z=c[1]+r*Math.sin(a)
      o.block([x,y0+y,z],size,h,size,a,finish.smooth,tint,{h:9})
    }
  }
  ring(37.7,2.62,2.86,.34);prism(o,c,y0+38.04,2.86,y0+38.05,.1,8,finish.smooth,0x3a3f3a,{turn:turn+Math.PI/8,snow:1})
  open(38.05,2.35,2.3,8,.3,0x2a2f2b);open(38.05,2.35,2.18,16,.13,0x3c443e)
  prism(o,c,y0+38.05,.62,y0+40.4,.62,8,finish.planks,0x241b14,{turn})
  ring(38.95,2.3,2.3,.1,finish.smooth,0x39403a)
  ring(40.35,2.42,2.92,.42);ring(40.77,2.92,2.86,.16)
  const metal={turn:turn+Math.PI/8,snow:.62}
  facets(o,c,y0+40.9,[[2.62,0],[2.3,.12],[2.42,.45],[2.78,1.15],[2.86,1.8],[2.62,2.55],[2.1,3.25],[1.62,3.95],[1.3,4.7],[1.16,5.5]],8,finish.metal,zinc,metal)
  ring(46.35,1.2,1.42,.22);ring(46.57,1.42,1.36,.12)
  open(46.69,1.72,.96,8,.16,0x2a2f2b);prism(o,c,y0+46.69,.3,y0+48.4,.3,6,finish.planks,0x241b14)
  ring(48.38,1.02,1.4,.24);ring(48.62,1.4,1.34,.12)
  facets(o,c,y0+48.74,[[1.2,0],[1.02,.08],[1.22,.6],[1.32,1.1],[1.14,1.75],[.78,2.35],[.62,2.95],[.6,3.35]],8,finish.metal,zinc,metal)
  ring(52.05,.62,1.02,.18,finish.metal,shade(zinc,.7));ring(52.23,1.02,.72,.14,finish.metal,shade(zinc,.7))
  facets(o,c,y0+52.35,[[.7,0],[.56,.8],[.46,2.2],[.36,4.4],[.29,6.9]],8,finish.metal,shade(zinc,.86),{...metal,snow:.2})
  ring(59.2,.3,.42,.12,finish.metal,iron)
  revolve(o,c,y0+59.3,[[.1,0],[.07,2.35]],6,finish.metal,iron)
  revolve(o,c,y0+61.6,[[.04,0],[.25,.1],[.35,.35],[.25,.6],[.04,.7]],10,finish.metal,0xc79a3c)
  revolve(o,c,y0+62.3,[[.05,0],[.03,1.35]],5,finish.metal,iron)
  weathercock(o,c,y0+63.1,turn+.9)
  for(const [a,b] of [[1,1],[1,-1],[-1,1],[-1,-1]])turret(k,at(a*(X-.62),b*(Z-.62)),y0+29.3,turn)
}
function turret(k,c,y,turn){
  const {o}=k,q=turn+Math.PI/4
  facets(o,c,y,[[1.86,-.05],[1.62,.55],[1.3,1.7],[1.02,3],[.9,4.05]],4,finish.glazed,0xffffff,{turn:q,snow:.24})
  const ring=(h,r0,r1,d)=>prism(o,c,y+h,r0,y+h+d,r1,4,finish.smooth,0x2d322e,{turn:q,snow:1})
  ring(4,.95,1.2,.2);ring(4.2,1.2,1.12,.08)
  for(let i=0;i<4;i++){const a=q+i*Math.PI/2;o.block([c[0]+.78*Math.cos(a),y+4.28,c[1]+.78*Math.sin(a)],.17,1.35,.17,turn,finish.smooth,0x2a2f2b,{h:9})}
  prism(o,c,y+4.28,.16,y+5.63,.16,5,finish.smooth,0x241b14)
  ring(5.6,.92,1.22,.2);ring(5.8,1.22,1.14,.08)
  revolve(o,c,y+5.88,[[.62,0],[.55,.06],[.68,.38],[.7,.68],[.56,1.08],[.3,1.5],[.17,1.95],[.1,2.9]],9,finish.metal,zinc,{snow:.6})
  revolve(o,c,y+8.75,[[.03,0],[.17,.12],[.17,.26],[.03,.38]],7,finish.metal,shade(zinc,.8))
  revolve(o,c,y+9.1,[[.035,0],[.025,1.55]],4,finish.metal,iron)
  const f=turn+1.1,x=Math.cos(f),z=Math.sin(f),P=(d,h)=>[c[0]+x*d,y+h,c[1]+z*d]
  for(const s of [1,-1])o.face([P(.02,10.2),P(.6,10.12),P(.42,10.3),P(.62,10.5),P(.02,10.46)],[-z*s,0,x*s],[[0,0],[1,0],[1,1],[1,1],[0,1]],finish.smooth,iron,{h:9,at:c})
}
function weathercock(o,c,y,a){
  const x=Math.cos(a),z=Math.sin(a),P=([d,h])=>[c[0]+x*d,y+h,c[1]+z*d]
  const bird=[[-.42,.3],[-.5,.62],[-.22,.42],[.1,.4],[.2,.68],[.34,.66],[.4,.5],[.26,.34],[.12,.08],[-.18,.06]]
  for(const s of [1,-1])for(let i=1;i<bird.length-1;i++)
    o.face([bird[0],bird[i],bird[i+1]].map(P),[-z*s,0,x*s],[[0,0],[1,0],[1,1]],finish.smooth,0x3a2c18,{h:9,at:c})
}

// The low stone stair cheek with its own little roof beside the archway.
function stub(k,wall,y0){
  const {w,o}=k,L=wall.length,u=v=>L-v,a=6.45,b=8.7,g=Math.min(wall.ground(u(a)),wall.ground(u(b)))
  const P=(v,y,out)=>wall.at(u(v),y,out),t=0xcabda6
  for(const [v,s] of [[a,1],[b,-1]])
    o.face([P(v,g-.4,0),P(v,g-.4,1.45),P(v,g+1.35,1.45),P(v,g+2.55,0)],[wall.ex*s,0,wall.ez*s],[[0,0],[1.45,0],[1.45,1.75],[0,2.95]],finish.rubble,t,{h:p=>p[1]-g,decay:.4})
  o.face([P(a,g-.4,1.45),P(b,g-.4,1.45),P(b,g+1.35,1.45),P(a,g+1.35,1.45)],wall.normal,[[0,0],[b-a,0],[b-a,1.75],[0,1.75]],finish.rubble,t,{h:p=>p[1]-g,decay:.4})
  const n=[wall.nx*.62,.78,wall.nz*.62]
  o.face([P(a-.14,g+1.27,1.66),P(b+.14,g+1.27,1.66),P(b+.14,g+2.68,-.02),P(a-.14,g+2.68,-.02)],n,[[0,0],[b-a,0],[b-a,2],[0,2]],finish.scales,0xe0c8b8,{h:3,snow:.8})
  o.face([P(a-.14,g+1.27,1.66),P(b+.14,g+1.27,1.66),P(b+.14,g+1.14,1.66),P(a-.14,g+1.14,1.66)],wall.normal,[[0,0],[2,0],[2,.1],[0,.1]],finish.planks,0x5a4632,{h:3})
  hard(w,...[b,a].map(v=>{const p=P(v,0,1.45);return [p[0],p[2]]}),{thick:1.45,height:1.6})
}
