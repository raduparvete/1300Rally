import {finish,shade} from './masonry.js'
import {Wall} from './facade.js'
import {beside,crossing,lantern,passage,revolve} from './shapes.js'
import {layRoof,planRoof} from './roofs.js'
import {hardWall} from './solid.js'

// The Tailors' Tower: rubble below, grey plaster above, three brick
// machicolations and two great arches. The road takes the left one.
const stone=0xb9ab95,render=0xaca396
export function tailorsTower(k){
  const {w,o,fine}=k,{track}=w,ring=[[95.1,-1281.2],[103.7,-1280.3],[103,-1266.7],[93.8,-1268.1]]
  const walls=ring.map((a,i)=>new Wall(o,a,ring[(i+1)%4],k.ground,.4+i*.53,fine)),[north,inside,south,outside]=walls
  const y=track.sample(3052).y,foot=y-3,joint=y+8.4,eave=y+13.7
  const s0=crossing(track,0,3052.5,outside.a,[outside.nx,outside.nz]),s1=crossing(track,0,3061,inside.a,[inside.nx,inside.nz])
  // A tall outer arch narrows to a lower inner one.
  const sm=s0+3,p=track.sample(sm),c=Math.cos(p.heading),s=Math.sin(p.heading),q=d=>[p.x+c*d,p.z+s*d]
  const step=new Wall(o,q(2.3),q(-2.3),k.ground,.9,fine)
  const [outer]=passage(k,outside,step,s0,sm,{half:2.08,spring:3.35,rise:2.08,tint:stone,decay:.25})
  const [throat,inner]=passage(k,step,inside,sm,s1,{half:1.74,spring:2.15,rise:1.72,tint:stone,decay:.35})
  step.build(p.y-.6,p.y+5.6,finish.rubble,stone,[throat],{decay:.2})
  const ringed={wide:.32,proud:.035,stone:finish.brick,trim:0xbfa894}
  Object.assign(outer,ringed);Object.assign(inner,ringed,{trim:0xb5a592})
  const L=outside.length,at=v=>L-v,box=(v0,v1,a,b,more)=>({u0:at(v1),u1:at(v0),y0:y+a,y1:y+b,...more})
  const slot=(v,a,h,w=.24)=>box(v-w/2,v+w/2,a,a+h,{blind:true,deep:.45,kind:finish.smooth,tint:0x0e0c0a})
  const far=box(L-5.9,L-1.8,-.4,5.35,{arch:2.05,deep:3,kind:finish.door,tint:0xa07c56,seed:.6,gate:true,...ringed})
  outside.build(foot,joint,finish.rubble,stone,[outer,far],{decay:.16})
  outside.build(joint,eave,finish.plaster,render,[slot(2.6,9.0,1,.34),slot(6.1,9.15,1,.38),slot(9.7,9.2,1,.38),
    slot(1.1,12.2,.55),slot(4.5,12.3,.5),slot(7.9,12.35,.5),slot(11.4,12.4,.5)],{decay:.24})
  inside.build(foot,joint,finish.rubble,stone,[inner],{decay:.3})
  inside.build(joint,eave,finish.plaster,render,[1.9,5,8.2,11.4].map(v=>({u0:v-.4,u1:v+.4,y0:y+10,y1:y+11.2,kind:finish.casement,tint:0x4b3524,seed:.2+v*.05,glow:v>8&&v<9?.7:0,trim:0xc2b7a4,wide:.1})),{decay:.2})
  for(const wall of [north,south]){
    wall.build(foot,joint,finish.rubble,stone,[],{decay:.2})
    wall.build(joint,eave,finish.plaster,render,[{u0:wall.length/2-.2,u1:wall.length/2+.2,y0:y+10.4,y1:y+11.3,blind:true,deep:.4,kind:finish.smooth,tint:0x0e0c0a}],{decay:.24})
  }
  for(const wall of walls){
    wall.bar(-.05,wall.length+.05,joint-.1,joint+.08,-.02,.1,finish.smooth,shade(stone,.92),{snow:1,fine:false})
    wall.bar(-.1,wall.length+.1,eave-.32,eave-.1,0,.2,finish.smooth,shade(render,.95),{fine:false})
  }
  // Brick shafts lean out under the eaves with pale streaks below them.
  for(const v of [2.75,6.25,9.85]){
    const u=at(v)
    outside.bar(u-.46,u+.46,y+11.75,y+13.25,0,.52,finish.brick,0xc9aa92,{snow:1,fine:false,under:false})
    for(const e of [-1,1])outside.bar(u+e*.34-.12,u+e*.34+.12,y+10.75,y+11.75,0,.36,finish.brick,0xb99a84,{fine:false})
    outside.flat(u-.24,y+10.7,u+.24,y+11.75,.02,finish.smooth,0x0d0b09)
    outside.flat(u-.25,y+8.6,u+.25,y+10.6,.012,finish.plaster,0xcbc3b5,{decay:.12})
  }
  const style={pitch:1.12,ends:'hip',eaves:.5,roof:finish.scales,tiles:[.92,.6,.5],snow:.58,depth:.16,hip:1.5,metal:0x3b342c}
  const parts=planRoof(ring,eave,style,()=>({front:1,away:9}))
  layRoof(o,fine,parts,style,{detail:2,seed:.71,sun:k.sun})
  const ridge=parts[0].ridge,[a,b]=[.33,.67].map(t=>[(ring[0][0]+ring[1][0])/2*(1-t)+(ring[2][0]+ring[3][0])/2*t,(ring[0][1]+ring[1][1])/2*(1-t)+(ring[2][1]+ring[3][1])/2*t])
  for(const c of [a,b])revolve(o,c,ridge-.25,[[.16,0],[.09,.35],[.2,.62],[.2,.8],[.05,.98],[.035,1.9]],7,finish.metal,0x4c524d,{snow:.6})
  // The big lantern hangs from its bracket between the arches.
  const lampAt=outside.at(at(6.6),y+5.15,.75)
  fine.beam(outside.at(at(6.6),y+5.3,.02),[lampAt[0],lampAt[1]+.12,lampAt[2]],.045,.045,finish.smooth,0x14120f,{h:5})
  fine.beam(outside.at(at(6.6),y+4.7,.02),[lampAt[0],lampAt[1]+.1,lampAt[2]],.03,.03,finish.smooth,0x14120f,{h:5})
  lantern(k,lampAt,{size:1.05,power:1.25,reach:10.5})
  lantern(k,beside(track,(sm+s1)/2,0,3.72),{size:.7,power:.8,reach:6})
  hardWall(w,outside,[outer,far]);hardWall(w,inside,[inner]);hardWall(w,north);hardWall(w,south)
  // The closed arch is a recess three metres deep.
  const e=outside,back=(u,d)=>{const p=e.at(u,0,-d);return [p[0],p[2]]}
  hardWall(w,new Wall(o,back(far.u0,3),back(far.u1,3),k.ground))
  hardWall(w,new Wall(o,back(far.u0,0),back(far.u0,3),k.ground));hardWall(w,new Wall(o,back(far.u1,3),back(far.u1,0),k.ground))
  k.solids.push({ring,x:98.9,z:-1274,r:8.6,top:eave+1})
}
