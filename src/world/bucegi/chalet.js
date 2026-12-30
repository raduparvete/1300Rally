import {Wall,clockwise,dish,finish,hardWall,house,railing,shade,tube,windows} from '../climb/building.js'
import {hard} from '../sighisoara/solid.js'
import {chalet} from './sites.js'

// Cabana Babele, after photographs from the north-west, the west and the
// south: a stone wing under a patched hipped roof, a lower one roofed in
// sheet metal, and the tall ox-blood house with the green roof across its end.
const rubble=0x968c7c,grey=0x6f767b,blood=0x6e2019,green=0x2f6a4a,white=0xc6c6c0
const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]
const [A,B,C]=chalet.stone

// A band of grey boards with small windows between the stone and the eaves.
function band(wall,y0,y1,{pitch=2.3,wide=.78,skip=()=>false}={}){
  const n=Math.max(1,Math.round((wall.length-.6)/pitch)),run=(wall.length-.6)/n
  wall.bar(-.06,wall.length+.06,y0-.14,y0,-.05,.1,finish.planks,shade(grey,.7),{fine:false})
  return Array.from({length:n},(_,i)=>{
    const u=.3+run*(i+.5)
    return skip(i)?null:{u0:u-wide/2,u1:u+wide/2,y0:y0+.42,y1:y1-.18,kind:finish.panes,tint:0x565c60,seed:(i*.41+wall.length)%1,deep:.1}
  }).filter(Boolean)
}
export function makeChalet(k){
  const {o,fine,w}=k
  // The two low wings share a ridge. The second one is set back a little.
  const west0=chalet.stone[6],west1=chalet.stone[5],east0=mix(B,C,.32),east1=mix(B,C,.60)
  const inset=mix(west0,east0,.11),inset1=mix(west1,east1,.11)
  const stoneTop=33.5,eave=35.05
  const body=(ring,seed,{ends,roof,tiles,pitch,hidden})=>{
    const r=clockwise(ring)
    // The walls first: rubble up to the band, boards above it.
    r.forEach((a,i)=>{
      const wall=new Wall(o,a,r[(i+1)%4],k.ground,seed+i*.37,fine)
      if(hidden(wall))return
      wall.eave=eave
      const low=wall.low-.6,near=wall.nx<-.7,holes=[]
      if(near)for(const u of [wall.length*.36,wall.length*.72])holes.push({u0:u-.42,u1:u+.42,y0:31.1,y1:32.5,arch:.4,kind:finish.casement,tint:0x5b5f60,seed:.4+u*.03,deep:.3,trim:0xa39a89,wide:.14,proud:.03,stone:finish.concrete})
      else if(wall.nz<-.7)for(const u of [3.1,7.4,12.2])holes.push({u0:u-.36,u1:u+.36,y0:31.7,y1:32.5,kind:finish.casement,tint:0x5b5f60,seed:.2+u*.05,deep:.3,trim:0xa39a89,wide:.1,proud:.02,stone:finish.concrete})
      wall.build(low,stoneTop,finish.rubble,rubble,holes.filter(q=>q.y0>wall.high+.5&&q.u1<wall.length-.3),{decay:.04})
      wall.build(stoneTop,eave,finish.planks,grey,band(wall,stoneTop,eave,{skip:n=>(n*7+Math.round(seed*10))%9===4}),{decay:.3})
      // Uprights between the boards.
      for(let u=.08;u<wall.length;u+=1.15)wall.bar(u-.05,u+.05,stoneTop,eave-.02,0,.045,finish.planks,shade(grey,.72),{under:false})
      hardWall(w,wall,[],{height:3.4,thick:.4})
    })
    return house(k,r,{base:eave-.02,eave,kind:finish.planks,tint:grey,roof,tiles,pitch,ends,eaves:.75,verge:.05,soffit:0x4d5052,seed,decay:.55,cross:true,solid:false})
  }
  const one=body([A,B,east0,west0],.31,{ends:e=>e.nz<-.5?'hip':'gable',roof:finish.shingle,tiles:0x5d5550,pitch:.50,hidden:wall=>wall.nz>.7})
  const two=body([inset,east0,east1,inset1],.62,{ends:'gable',roof:finish.sheet,tiles:0x87959e,pitch:.575,hidden:wall=>Math.abs(wall.nz)>.7})
  for(const [t,s,tall] of [[.36,.33,1.9],[.7,.5,1.3]]){
    const [x,z]=mix(mix(A,west0,t),mix(B,east0,t),s);o.block([x,one.ridge-1.6,z],.8,tall+1.4,.62,.1,finish.brick,0xa5715c,{h:9,decay:.3});o.block([x,one.ridge+tall-.2,z],.95,.1,.78,.1,finish.concrete,0x8a867d,{h:9})
  }
  for(const [p,h] of [[mix(mix(A,west0,.62),mix(B,east0,.62),.5),5],[mix(mix(inset,inset1,.75),mix(east0,east1,.75),.5),4.4]])
    fine.beam([p[0],one.ridge-.4,p[1]],[p[0]+.1,one.ridge+h,p[1]],.045,.045,finish.steel,0x33363a,{h:9})
  porch(k,inset,inset1)
  redHouse(k)
  // Terrace walls, a rail and slabs in front of the west side.
  const lip=[[A[0]-3.4,A[1]-1],[west0[0]-3.6,west0[1]],[west1[0]-3.4,west1[1]+.5]]
  for(let i=1;i<lip.length;i++){
    const a=lip[i],b=lip[i-1],wall=new Wall(o,a,b,k.ground,.5+i,fine),top=Math.max(k.ground(...a),k.ground(...b))+.42
    const out=wall.nx<0?wall:new Wall(o,b,a,k.ground,.5+i,fine)
    out.build(out.low-.5,top,finish.rubble,shade(rubble,.92),[],{decay:.05});out.bar(0,out.length,top,top+.1,-.4,.05,finish.concrete,0x8c887e,{fine:false})
    hard(w,out.a,out.b,{thick:.4,height:.6})
  }
}

// A lean-to with a boarded window where the second wing steps back.
function porch(k,a,b){
  const at=(t,d)=>{const l=Math.hypot(b[0]-a[0],b[1]-a[1]),n=[(b[1]-a[1])/l,-(b[0]-a[0])/l],s=n[0]<0?1:-1,p=mix(a,b,t);return [p[0]+n[0]*s*d,p[1]+n[1]*s*d]}
  const ring=clockwise([at(.12,-.4),at(.62,-.4),at(.62,2.2),at(.12,2.2)]),g=Math.min(...ring.map(p=>k.ground(...p)))
  ring.forEach((p,i)=>{
    const wall=new Wall(k.o,p,ring[(i+1)%4],k.ground,.2*i,k.fine),front=wall.nx<-.7&&wall.length>4
    wall.build(g-.5,g+3.5,finish.plaster,0x9d9789,front?[{u0:.7,u1:2.3,y0:g+1.1,y1:g+3,kind:finish.plain,tint:0xa7a7a2,seed:.9,deep:.12},{u0:3.3,u1:4.4,y0:g+.3,y1:g+2.7,kind:finish.door,tint:0xa3a39d,seed:.3,deep:.2}]:[],{decay:.32})
    hardWall(k.w,wall,[],{height:3,thick:.3})
  })
  const top=[at(.08,-.2),at(.66,-.2),at(.66,2.7),at(.08,2.7)],h=[g+4.4,g+4.4,g+3.45,g+3.45]
  const n=[at(0,1)[0]-at(0,0)[0],2.9/.95,at(0,1)[1]-at(0,0)[1]],l=Math.hypot(...n)
  k.o.face(top.map(([x,z],i)=>[x,h[i],z]),n.map(v=>v/l),[[0,3],[6,3],[6,0],[0,0]],finish.sheet,0x4d555b,{h:4,decay:.5})
  k.o.face(top.map(([x,z],i)=>[x,h[i]-.1,z]),n.map(v=>-v/l),[[0,3],[6,3],[6,0],[0,0]],finish.planks,0x4b443c,{h:4})
}

// The ox-blood house: gables to the west and east. Its western third rises a
// storey higher under the same ridge.
function redHouse(k){
  const {o,fine,w}=k
  // Corners: north-west, north-east, south-east, south-west.
  const [,,se,sw,nw]=chalet.stone,ne=[nw[0]+(se[0]-sw[0]),nw[1]+(se[1]-sw[1])],ring=[nw,ne,se,sw]
  const eave=35.35,high=37.7,floor=30.35,pitch=.66
  const L=Math.hypot(se[0]-sw[0],se[1]-sw[1]),tall=8.3
  const glazed=(u,y,wide=1.35,h=1.25,more)=>({u0:u-wide/2,u1:u+wide/2,y0:y,y1:y+h,kind:finish.panes,tint:white,trim:white,wide:.05,proud:.02,seed:(u*.37+y*.11)%1,deep:.14,sill:true,sillTint:0xa9a9a4,...more})
  const r=clockwise(ring),walls=r.map((a,i)=>new Wall(o,a,r[(i+1)%4],k.ground,.8+i*.31,fine))
  for(const wall of walls){
    // How far along the wall the western corner is.
    const long=Math.abs(wall.nz)>.7,west=long&&wall.a[0]<wall.b[0],south=wall.nz>.7
    const u=d=>west?d:wall.length-d,holes=[]
    if(long){
      for(const d of south?[10.4,13.6,16.2,19.4]:[11,15,18.6])holes.push(glazed(u(d),floor+2.9,d===16.2?.7:1.35,d===16.2?1:1.25))
      for(const d of south?[10.2,13.8,19.4]:[12.6,17.2])holes.push(glazed(u(d),floor+.18,1.5,1.15))
      if(south)for(const y of [27.9,31.0,34.1])holes.push(glazed(u(6.3),y,1.45,1.3))
      if(south)holes.push({u0:u(2.4)-.5,u1:u(2.4)+.5,y0:wall.ground(u(2.4))+.02,y1:wall.ground(u(2.4))+1.95,kind:finish.door,tint:0x1f4634,seed:.4,deep:.2})
      else for(const y of [31.2,34.2])holes.push(glazed(u(4.4),y,1.1,1.2))
    }else if(wall.nx<0){
      for(const [q,y] of [[.3,30.2],[.3,33.3],[.55,33.3],[.42,36.5],[.6,36.5],[.72,30.2],[.72,33.3]])holes.push(glazed(wall.length*q,y,.95,1.25))
    }else for(const [q,y] of [[.3,31],[.7,31],[.3,33.6],[.7,33.6],[.5,36.9]])holes.push(glazed(wall.length*q,y,1.2,1.2))
    // Stone at the foot, stepped with the slope, then red render.
    const foot=wall.low-.7,joint=27.5
    wall.eave=eave
    const low=holes.filter(q=>q.y0<eave-.5)
    wall.build(foot,eave,finish.plaster,blood,low,{decay:.1})
    if(long)for(let i=0;i<8;i++){
      const a=wall.length*i/8,b=wall.length*(i+1)/8,mid=(a+b)/2,fromWest=west?mid:wall.length-mid
      const top=fromWest<tall?Math.min(joint,30.2):floor-.12
      if(top>wall.ground(mid)-.2)for(const [p,q] of spans(low,a,b,foot,top))wall.bar(p,q,foot,top,0,.09,finish.rubble,rubble,{fine:false,under:false,decay:.04,ends:i===0||i===7})
    }else wall.bar(-.09,wall.length+.09,foot,wall.nx<0?joint:floor-.12,0,.09,finish.rubble,rubble,{fine:false,under:false,decay:.04})
    // A pale string course between the storeys.
    if(long)wall.bar(west?tall:0,west?wall.length:wall.length-tall,floor+2.35,floor+2.45,0,.05,finish.smooth,shade(blood,.8))
    hardWall(w,wall,[],{height:3.4,thick:.4})
  }
  const made=house(k,ring,{base:eave-.02,eave,kind:finish.plaster,tint:blood,roof:finish.sheet,tiles:green,pitch,ends:'gable',eaves:.55,verge:.5,soffit:0x4a3a30,decay:.3,seed:.44,solid:false,gable:{kind:finish.plaster,tint:blood}})
  const ridge=made.ridge,half=Math.hypot(nw[0]-sw[0],nw[1]-sw[1])/2
  // The raised third: a wall on each side and a flatter slope above it.
  for(const wall of walls)if(Math.abs(wall.nz)>.7){
    const west=wall.a[0]<wall.b[0],u=d=>west?d:wall.length-d,south=wall.nz>0,span=(a,b)=>west?[a,b]:[wall.length-b,wall.length-a]
    const [a,b]=span(0,tall),raised=new Wall(o,wall.at(a,0).filter((_,i)=>i!==1),wall.at(b,0).filter((_,i)=>i!==1),k.ground,.9,fine)
    raised.eave=high
    raised.build(eave-.05,high,finish.plaster,blood,(south?[6.3,2.9]:[4.4]).map(d=>glazed((west?d:tall-d),eave+.62,south?1.45:1.1,1.2)),{decay:.12})
    const rise=ridge+.04-high,run=half,l=Math.hypot(rise,run),over=.6,drop=over*rise/run
    const P=(d,out,y)=>wall.at(u(d),y,out),lay=[P(-.55,over,high-drop),P(tall+.25,over,high-drop),P(tall+.25,-run,ridge+.04),P(-.55,-run,ridge+.04)]
    const n=[wall.nx*rise/l,run/l,wall.nz*rise/l]
    o.face(lay,n,[[0,0],[tall+.8,0],[tall+.8,l+.6],[0,l+.6]],finish.sheet,shade(green,1.05),{h:9,decay:.18,at:wall.a})
    o.face(lay.map(p=>[p[0],p[1]-.13,p[2]]),n.map(v=>-v),[[0,0],[tall+.8,0],[tall+.8,l],[0,l]],finish.planks,0x4a3a30,{h:9,at:wall.a})
    // Its cheek, and the triangle in the western gable.
    for(const d of [tall,.0]){
      const pts=[[0,eave-.05],[0,high],[run,ridge]].map(([t,y])=>P(d,-t,y))
      o.face(pts,d?[wall.ex*(west?1:-1),0,wall.ez*(west?1:-1)]:[wall.ex*(west?-1:1),0,wall.ez*(west?-1:1)],[[0,0],[0,2.4],[half,5]],finish.plaster,blood,{h:9,decay:.12,at:wall.a})
    }
    // Verge boards round the raised slope.
    fine.beam(lay[0],lay[1],.05,.2,finish.planks,0x4a3a30,{h:9});fine.beam(lay[0],lay[3],.06,.22,finish.planks,0x4a3a30,{h:9});fine.beam(lay[1],lay[2],.05,.18,finish.planks,0x4a3a30,{h:9})
  }
  // The broad chimney on the ridge, with aerials round it.
  const cw=mix(nw,sw,.5),ce=mix(ne,se,.5),on=d=>mix(cw,ce,d/L),turn=Math.atan2(ce[1]-cw[1],ce[0]-cw[0]),[cx,cz]=on(6.6)
  o.block([cx,ridge-.7,cz],1.6,1.75,.9,turn,finish.concrete,0x6a6a68,{h:9,decay:.5});o.block([cx,ridge+1.05,cz],1.8,.12,1.1,turn,finish.concrete,0x55544f,{h:9})
  fine.beam([cx+.5,ridge+1,cz],[cx+.35,ridge+5.4,cz+.1],.045,.045,finish.steel,0x2f3235,{h:9})
  for(const [d,h] of [[-1.3,1.7],[1.4,1.4]])fine.block([cx+d*Math.cos(turn),ridge+.2,cz+d*Math.sin(turn)],.22,h,.16,turn,finish.steel,0xb9bab8,{h:9})
  // Telephone aerials on the south-western corner, pipes and small dishes.
  const south=walls.find(q=>q.nz>.7),gable=walls.find(q=>q.nx<-.7),west=south.a[0]<south.b[0],u=d=>west?d:south.length-d
  for(const [d,y,h] of [[-.35,31.6,2.1],[-.35,34.4,2],[-.65,35.4,1.6],[-.6,32.5,1.4]]){
    const p=south.at(u(d),y,.35);fine.block(p,.3,h,.16,turn+.3,finish.steel,0xc3c4c0,{h:9})
  }
  for(const d of [-.35,-.62])fine.beam(south.at(u(d),30.6,.2),south.at(u(d),37.6,.2),.06,.06,finish.steel,0x54575a,{h:9})
  const facing=(Math.atan2(south.nx,-south.nz)*180/Math.PI+360)%360
  for(const [d,y,s] of [[1.7,36.2,.75],[2.1,35.2,.8],[4.4,36.9,.85],[8.9,34.5,.95],[5.6,27.7,1.1],[6.7,27.9,1.0]]){
    const p=south.at(u(d),y,.42);dish(fine,p,facing+(d*37%50)-25,s,{up:12,tint:0xc6c7c3,n:12});fine.beam(south.at(u(d),y-.1,0),p,.05,.05,finish.steel,0x54575a,{h:9})
  }
  for(const [a,b] of [[[8.95,31],[8.95,34]],[[2.9,30.4],[2.9,33.2]],[[2.9,33.2],[7.6,33.3]],[[2.6,30.2],[2.6,33.4]]])
    fine.beam(south.at(u(a[0]),a[1],.12),south.at(u(b[0]),b[1],.12),.11,.11,finish.steel,a[0]>8?0xb9bab8:0x2c2d2f,{h:9})
  // Steps with a rail up to the terrace on the south side.
  const g=k.ground(...south.at(u(12),0,2.6).filter((_,i)=>i!==1)),deck=floor-.15
  if(deck>g+.4){
    const n=Math.round((deck-g)/.18)
    for(let i=0;i<n;i++){const p=south.at(u(8.9+.29*(n-i)),deck-.18*(n-i)-1.2+.18,1.9);o.block(p,.3,1.2,1.3,turn,finish.concrete,0x8d8a80,{h:1})}
    const slab=[8.9+.29*n,14.6].map(d=>u(d)).sort((a,b)=>a-b);south.bar(slab[0],slab[1],g-.8,deck,0,2.5,finish.rubble,rubble,{fine:false,under:false})
    railing(fine,[south.at(slab[0]+.1,deck,2.42),south.at(slab[1]-.1,deck,2.42)],{tint:0x25282a})
    hard(w,...[south.at(slab[0],0,2.5),south.at(slab[1],0,2.5)].map(p=>[p[0],p[2]]),{thick:2.4,height:deck-g})
  }
  // The stone store at the foot of the west gable, under a green lean-to.
  {
    const a=gable.length*.52,b=gable.length*.97,gy=Math.min(gable.ground(a),gable.ground(b)),top=gy+2.7
    gable.bar(a,b,gy-1,top,0,2.6,finish.rubble,rubble,{fine:false,under:false})
    const p0=gable.at(a-.25,top-.05,3),p1=gable.at(b+.25,top-.05,3),p2=gable.at(b+.25,top+2.1,.02),p3=gable.at(a-.25,top+2.1,.02),l=Math.hypot(3,2.15),n=[gable.nx*2.15/l,3/l,gable.nz*2.15/l]
    o.face([p0,p1,p2,p3],n,[[0,0],[b-a+.5,0],[b-a+.5,l],[0,l]],finish.sheet,green,{h:3,decay:.2,at:gable.a})
    for(const [q,s] of [[a,-1],[b,1]])o.face([gable.at(q,top-.1,2.6),gable.at(q,top-.1,0),gable.at(q,top+1.9,0)],[gable.ex*s,0,gable.ez*s],[[0,0],[2.6,0],[2.6,2]],finish.planks,0x3d332b,{h:3,at:gable.a})
    hard(w,...[gable.at(a,0,2.6),gable.at(b,0,2.6)].map(p=>[p[0],p[2]]),{thick:2.6,height:2.7})
    // An iron stair runs up beside it.
    const steps=9;for(let i=0;i<steps;i++)fine.block(gable.at(a-1.2-.28*i,gy+.26*i,.7),.26,.05,1,Math.atan2(gable.ez,gable.ex),finish.steel,0x2a2c2e,{h:1})
    railing(fine,[gable.at(a-1.1,gy+.1,1.25),gable.at(a-1.2-.28*steps,gy+.26*steps,1.25)],{tint:0x2a2c2e,post:1})
  }
}
const spans=(list,a,b,y0,y1)=>{
  let out=[[a,b]]
  for(const q of list)if(q.y0<y1&&q.y1>y0)out=out.flatMap(([p,r])=>q.u1<=p||q.u0>=r?[[p,r]]:[[p,q.u0-.02],[q.u1+.02,r]].filter(([m,n])=>n-m>.05))
  return out
}

// The brown timber hut by the road, and the old stone store near the start.
export function makeHuts(k){
  const near=([x,z])=>[x-480,z-40]
  const hut=house(k,[[61,.4],[69,7.4],[64.4,12.6],[56.6,5.8]].map(near),{eave:30.6+2.6,kind:finish.planks,tint:0x7a5238,tiles:0x6d7274,pitch:.8,eaves:.6,verge:.5,decay:.3,worn:.5,seed:.23,
    gable:{kind:finish.planks,tint:0x7d5941},
    openings:(wall,i)=>{const g=wall.high,h={y:g+.95,width:.95,height:1,kind:finish.casement,tint:0xb9b4a6,trim:0x8d7a62,wide:.1,sill:true};return i===3||i===1?windows(wall,{...h,n:2,margin:1.3}):[...windows(wall,{...h,n:2,margin:1.1,pitch:4}),{u0:wall.length/2-.45,u1:wall.length/2+.45,y0:g+.03,y1:g+2,kind:finish.door,tint:0x4f3a28,seed:.4,deep:.12}]}})
  for(const wall of hut.walls)wall.bar(-.04,wall.length+.04,wall.low-.5,wall.high+.22,0,.1,finish.rubble,rubble,{fine:false,under:false})
  house(k,chalet.annex,{eave:13.4+2.7,kind:finish.rubble,tint:rubble,tiles:0x7c5a45,pitch:.36,eaves:.35,verge:.3,decay:.06,worn:.8,seed:.77,
    openings:wall=>{const g=wall.high;return wall.length>11?[{u0:1.6,u1:3.9,y0:g+.02,y1:g+2.3,kind:finish.gate,gate:true,tint:0x6b5a48,deep:.25},...windows(wall,{y:g+1.1,width:.8,height:.75,margin:4.8,n:2,kind:finish.loft,tint:0x7d6c59})]:windows(wall,{y:g+1.1,width:.8,height:.75,n:1,kind:finish.loft,tint:0x7d6c59})}})
  tube(k.o,near([95,136]),16.6,[[.16,0],[.16,1.6]],8,finish.steel,0x3b3330,{h:5,decay:.8})
}
