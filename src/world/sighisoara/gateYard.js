import {mix,noise,point} from '../core.js'
import {finish,shade} from './masonry.js'
import {Wall} from './facade.js'
import {beside,lantern,passage,revolve} from './shapes.js'
import {layRoof,planRoof} from './roofs.js'
import {hard,hardWall} from './solid.js'
import {wallRun} from './walls.js'

// Below the Clock Tower the road squeezes through a second gate and curves
// down a paved yard, between a tile-capped wall and a covered timber walk.
const ochre=0xc9b48f,oak=0x4a392a

// The plain masses on either side of the narrow court behind the gate.
export const gateHouses=[
  {id:-11,ring:[[267.9,-1174.0],[269.7,-1175.2],[275.4,-1166.7],[277.4,-1168.2],[280.0,-1164.7],[278.4,-1162.6],[275.6,-1160.5],[271.4,-1160.2],[271.4,-1161.7],[269.4,-1162.0],[268.6,-1166.0],[266.0,-1171.6]],
    style:{blank:true,wall:0xd3c4a5,storeys:[3.6,3.3],pitch:1.25,ends:'gable',along:false,decay:.34,surround:0,snow:.7,noChimney:true,floorAt:-130}},
  {id:-12,ring:[[256.9,-1165.9],[261.8,-1169.6],[261.7,-1168.0],[264.0,-1161.7],[259.4,-1161.7]],
    style:{blank:true,wall:0xcdbd9c,storeys:[3.2,2.6],pitch:.55,ends:'hip',along:false,decay:.42,surround:0,snow:.8,noChimney:true,floorAt:-130}},
  // The house over the road at the lower end of the yard.
  {id:-13,ring:[[255.5,-1131.2],[266.2,-1131.4],[265.7,-1123.8],[255.1,-1124.0]],
    style:{wall:0xd6b983,trim:0xeae3d4,frame:0xe2ddd0,storeys:[3.75,3],pitch:1.12,ends:'half',along:true,surround:.13,pilasters:true,course:true,cornice:true,shop:0,gate:0,
      roof:1,tiles:[.98,.56,.42],snow:.62,decay:.05,axis:2.9,window:[1,1.5],eyelids:0,dormers:{kind:'hip',n:1,w:1.5,h:1.45,at:.3},hood:false,key:false,quoins:false,floorAt:-134.75,shutters:0,
      tunnel:{s0:3301.2,s1:3308.8,half:2.12,spring:1.75,rise:1.75}}}
]

export function gateYard(k){
  const {w,o,fine}=k,{track}=w,road=s=>track.sample(s).y,y=road(3270.6)
  const front=new Wall(o,[271.4,-1159],[259.4,-1159],k.ground,.33,fine),back=new Wall(o,[259.4,-1161.7],[271.4,-1161.7],k.ground,.61,fine)
  const ends=[new Wall(o,[259.4,-1159],[259.4,-1161.7],k.ground,.13,fine),new Wall(o,[271.4,-1161.7],[271.4,-1159],k.ground,.83,fine)]
  const top=y+8.9,eave=top
  const [inner,outer]=passage(k,back,front,3269.4,3272.2,{half:1.92,spring:2.2,rise:1.9,tint:0xc9b996,decay:.8})
  for(const wall of [front,back,...ends])wall.eave=eave
  const mid=(outer.u0+outer.u1)/2,dark={blind:true,kind:finish.smooth,tint:0x120f0c}
  Object.assign(outer,{trim:shade(ochre,.92),wide:.34,proud:.06,stone:finish.rubble})
  front.build(y-3,top,finish.plaster,ochre,[outer,
    // Three deep shafts above the arch, from which the gate was defended.
    ...[-1.35,0,1.35].map(d=>({u0:mid+d-.42,u1:mid+d+.42,y0:y+4.75,y1:y+6.75,blind:true,deep:.62,arch:.42})),
    {u0:mid+2.9,u1:mid+3.7,y0:y+4.6,y1:y+6.3,blind:true,deep:.3,arch:.4},
    {u0:mid-.9,u1:mid-.2,y0:y+7.75,y1:y+8.2,...dark,deep:.3},{u0:mid+3.1,u1:mid+4.4,y0:y+7.75,y1:y+8.25,...dark,deep:.3}],{decay:.42})
  back.build(y-3,top,finish.plaster,shade(ochre,.96),[inner],{decay:.55})
  for(const wall of ends)wall.build(y-3,top,finish.plaster,ochre,[],{decay:.5})
  front.bar(-.05,12.05,y+7.05,y+7.3,0,.16,finish.smooth,shade(ochre,.9),{snow:1,fine:false})
  const style={pitch:.86,ends:'gable',eaves:.36,verge:.16,roof:finish.scales,tiles:[.84,.72,.66],snow:.74,depth:.15,metal:0x3b342c}
  const roof=planRoof([[259.4,-1161.7],[271.4,-1161.7],[271.4,-1159],[259.4,-1159]],eave,style,()=>({front:1,away:3}))
  layRoof(o,fine,roof,style,{detail:2,seed:.37,sun:k.sun})
  // Two worn round buttresses hold the corner beside the arch.
  for(const [x,z,r,h] of [[269.65,-1158.95,1.02,5.1],[271.1,-1159.1,.86,4.3]]){
    const g=k.ground(x,z+1)
    revolve(o,[x,z],g-.6,[[r*1.12,0],[r,1.4],[r*.86,h*.62+.6],[r*.78,h]],12,finish.rubble,0xcdbb99,{h:1.5,decay:.6})
    revolve(o,[x,z],g-.6+h,[[r*.86,0],[r*.8,.12],[r*.3,.75],[.02,1.05]],12,finish.snow,0xffffff,{h:6})
    w.course?.post({x,y:g-.4,z},r*.98,4,'stone')
  }
  // The gate lamps: one under the crown and one on a bracket beside it.
  lantern(k,[...front.at(mid,y+4.95,.42)],{size:.95,power:1.35,reach:10})
  fine.beam(front.at(mid,y+5.02,.02),front.at(mid,y+5.02,.44),.04,.04,finish.smooth,0x14120f,{h:5})
  const p=front.at(mid-2.75,y+4.15,.5)
  lantern(k,p,{size:.9,power:1,reach:8});fine.beam(front.at(mid-2.75,y+4.25,.02),[p[0],p[1]+.1,p[2]],.04,.04,finish.smooth,0x14120f,{h:5})
  hardWall(w,front,[outer]);hardWall(w,back,[inner])
  k.solids.push({ring:[[259.4,-1161.7],[271.4,-1161.7],[271.4,-1159],[259.4,-1159]],x:265.4,z:-1160.3,r:7,top})
  walk(k)
  yardWall(k)
}

// Oak posts with curved braces carry a lean-to roof against the bank.
function walk(k){
  const {w,o,fine}=k,{track}=w,s0=3274.4,s1=3298.6,n=9,near=3.85,deep=6.75,span=(s1-s0)/n
  const N=n*3,S=i=>mix(s0,s1,i/N),road=s=>track.sample(s).y,at=(s,d,y)=>{const p=point(track.sample(s),d);return [p.x,y,p.z]}
  const floor=s=>road(s)+.98,plate=s=>road(s)+3.42,high=s=>road(s)+5.35
  const columns=f=>Array.from({length:N+1},(_,i)=>f(S(i)))
  const towards=(p)=>{const q=w.nearest(p[0],p[2]);return [-q.dx,0,-q.dz]}
  const along=(i,j)=>[j/N*(s1-s0),i]
  // The stone plinth, its trodden top and the bank behind.
  o.sheet([columns(s=>at(s,near,road(s)-.5)),columns(s=>at(s,near,floor(s)))],towards,finish.rubble,0xcfc2ab,{h:p=>p[1]-w.nearest(p[0],p[2]).y,decay:.15,skin:(i,j,p)=>[j/N*(s1-s0),p[1]]})
  o.sheet([columns(s=>at(s,near,floor(s))),columns(s=>at(s,near+.55,floor(s)))],[0,1,0],finish.rubble,0xcfc2ab,{h:3,snow:1,skin:along})
  o.sheet([columns(s=>at(s,near+.55,floor(s))),columns(s=>at(s,deep,floor(s)))],[0,1,0],finish.rubble,0xb9ac97,{h:3,snow:.14,skin:(i,j)=>[j/N*(s1-s0),i*2.4]})
  const crest=s=>Math.max(-126.35,high(s)+.55)
  const rows=[.98,2.4,3.9,5.4],wallAt=s=>rows.map(h=>at(s,deep+h*.03,road(s)+h)).concat([at(s,deep+.2,mix(road(s)+5.4,crest(s),.5)),at(s,deep+.24,crest(s))])
  const face=columns(wallAt),bank=face[0].map((_,i)=>face.map(c=>c[i]))
  o.sheet(bank,towards,finish.rubble,0xcbbda4,{h:p=>p[1]-w.nearest(p[0],p[2]).y-1,decay:.3,skin:(i,j,p)=>[j/N*(s1-s0),p[1]]})
  // Snow on top of the bank wall, then the terrace of the yellow house.
  const lies=(x,z)=>.7+.6*noise(x*.7,z*.7)
  o.sheet([[-.1,.0],[-.12,.12],[.18,.24],[.7,.2]].map(([d,h])=>columns(s=>{const p=at(s,deep+.24+d,0);return [p[0],crest(s)+h*lies(p[0],p[2]),p[2]]})),[0,1,0],finish.snow,0xffffff,{h:4})
  const house=[[256.9,-1165.8],[247.5,-1145.4],[250.1,-1144.3],[246.4,-1136]]
  const edge=t=>{const u=t*3,i=Math.min(2,Math.floor(u)),q=u-i;return [mix(house[i][0],house[i+1][0],q),mix(house[i][1],house[i+1][1],q)]}
  o.sheet([0,.35,.7,1].map(q=>columns(s=>{
    const a=at(s,deep+.9,crest(s)+.17),b=edge((s-s0)/(s1-s0)),x=mix(a[0],b[0],q),z=mix(a[2],b[1],q)
    return [x,mix(a[1],-126.05,q)+.12*(noise(x*.6,z*.6)-.5)+.1,z]
  })),[0,1,0],finish.snow,0xffffff,{h:4})
  // A wrought-iron rail along the edge.
  for(let i=0;i<N;i++){
    const a=at(S(i),deep+.42,crest(S(i))+.1),b=at(S(i+1),deep+.42,crest(S(i+1))+.1),up=(p,h)=>[p[0],p[1]+h,p[2]]
    for(const h of [.25,.95])fine.beam(up(a,h),up(b,h),.035,.035,finish.smooth,0x17150f,{h:6,snow:h>.5?1:0})
    fine.beam(a,up(a,1.02),.045,.045,finish.smooth,0x17150f,{h:6})
    for(let j=1;j<5;j++){const p=[0,1,2].map(q=>mix(a[q],b[q],j/5));fine.beam(up(p,.25),up(p,.95),.018,.018,finish.smooth,0x17150f,{h:6})}
  }
  // Frames.
  for(let i=0;i<=n;i++){
    const s=mix(s0+.2,s1-.2,i/n),d=near+.3,foot=at(s,d,floor(s)),head=at(s,d,plate(s))
    o.block(foot,.23,plate(s)-floor(s),.23,track.sample(s).heading,finish.planks,oak,{h:2,seed:i*1.3})
    for(const e of [-1,1]){
      if(i===0&&e<0||i===n&&e>0)continue
      const P=[[0,-1.28],[.28,-.62],[.92,-.08]].map(([a,h])=>at(s+e*a,d,plate(s+e*a)+h))
      o.beam(P[0],P[1],.12,.17,finish.planks,oak,{h:4});o.beam(P[1],P[2],.12,.17,finish.planks,oak,{h:4})
    }
    o.beam(head,at(s,deep,high(s)-.35),.14,.18,finish.planks,oak,{h:5})
  }
  for(let i=0;i<n;i++){
    const a=mix(s0+.2,s1-.2,i/n),b=mix(s0+.2,s1-.2,(i+1)/n),d=near+.3
    o.beam(at(a,d,plate(a)+.09),at(b,d,plate(b)+.09),.2,.2,finish.planks,oak,{h:5})
    o.beam(at(a,d,floor(a)+1.02),at(b,d,floor(b)+1.02),.09,.11,finish.planks,oak,{h:3,snow:.7})
    o.beam(at(a,d,floor(a)+.52),at(b,d,floor(b)+.52),.06,.09,finish.planks,oak,{h:3,snow:.4})
    lantern(k,at((a+b)/2,d+1.3,plate((a+b)/2)+.05),{size:.62,power:i%3===1?.75:0,reach:6})
  }
  // The roof with its rafters, tiles and a thick quilt of snow.
  const low=near-.55,eave=s=>plate(s)-.12,slope=(s,q)=>mix(eave(s),high(s),q)
  o.sheet([0,1].map(q=>columns(s=>at(s,mix(low,deep+.05,q),slope(s,q)))),p=>{const t=towards(p),l=Math.hypot(t[0],t[2])||1;return [t[0]/l*.5,.86,t[2]/l*.5]},finish.scales,[.86,.7,.62],{h:5,snow:.42,skin:(i,j)=>[j/N*(s1-s0),i*3.8]})
  o.sheet([0,1].map(q=>columns(s=>at(s,mix(low,deep,q),slope(s,q)-.08))),[0,-1,0],finish.planks,0x4d3b2b,{h:5,skin:(i,j)=>[i*3.8,j/N*(s1-s0)]})
  o.sheet([0,1].map(q=>columns(s=>at(s,low,eave(s)-.1*q))),towards,finish.planks,oak,{h:5,skin:along})
  for(let i=0;i<38;i++){const s=mix(s0+.1,s1-.1,i/37);fine.beam(at(s,low+.02,slope(s,.005)-.15),at(s,deep,slope(s,1)-.18),.09,.12,finish.planks,oak,{h:5})}
  const quilt=[[-.005,.02],[-.02,.1],[0,.2],[.1,.24],[.35,.25],[.62,.23],[.86,.19],[1,.12]]
  o.sheet(quilt.map(([q,h])=>columns(s=>{const p=at(s,mix(low,deep,q),0);return [p[0],slope(s,Math.max(0,q))+h*(.6+.8*noise(p[0]*.8+3,p[2]*.8)),p[2]]})),p=>[0,1,0],finish.snow,0xffffff,{h:5})
  for(let i=0;i<14;i++){
    const a=mix(s0,s1,i/14),b=mix(s0,s1,(i+1)/14),p=at(a,near,0),q=at(b,near,0)
    hard(w,[p[0],p[2]],[q[0],q[2]],{thick:.8,height:1})
  }
}

// The plain wall of the terrace opposite, capped with old tiles.
function yardWall(k){
  const line=[[269.3,-1157.2],[268.9,-1155.3],[266.4,-1148.4],[265.5,-1137.8],[264.9,-1133.9]]
  // Listed so that its outside looks onto the road.
  const crest=wallRun(k,line.slice().reverse(),{height:3,kind:finish.plaster,tint:0xc7b691,decay:.42,thick:.5,snow:.2,seed:4,level:.5})
  const {o}=k,y=Math.min(...crest.map(p=>p.t))-.35,ring=[[268.9,-1155.2],[278.6,-1155.6],[277.3,-1133.4],[265.2,-1133.6],[265.8,-1137.8],[266.7,-1148.4]]
  o.face(ring.map(p=>[p[0],y,p[1]]),[0,1,0],ring,finish.snow,0xffffff,{h:4})
}
