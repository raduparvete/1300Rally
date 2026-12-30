import {mix,noise} from '../core.js'
import {finish,shade} from './masonry.js'
import {Wall} from './facade.js'
import {facets,prism,revolve} from './shapes.js'
import {gableProfile,layRoof,planRoof} from './roofs.js'
import {wallRun} from './walls.js'

// The buildings that close the views: the Gothic church and the covered
// stairs on the hill, St Joseph's by the north wall, the cathedral across
// the river, and the citadel walls that tie the towers together.
export function skyline(k){
  hillChurch(k)
  coveredStairs(k)
  stJoseph(k)
  cathedral(k)
  cityWalls(k)
}

// A rectangle in local coordinates turned into a clockwise outline.
const frame=(c,turn)=>{
  const x=Math.cos(turn),z=Math.sin(turn)
  return (u,v)=>[c[0]+x*u-z*v,c[1]+z*u+x*v]
}
const rect=(at,u0,v0,u1,v1)=>[at(u0,v0),at(u1,v0),at(u1,v1),at(u0,v1)]
const low=(k,ring)=>Math.min(...ring.map(p=>k.ground(p[0],p[1])))

// Walls round an outline and a roof over them.
export function raise(k,ring,{foot,eave,kind=finish.plaster,tint=0xddd6c8,decay=.2,openings=()=>[],roof,seed=.4}){
  const {o,fine}=k,walls=ring.map((a,i)=>new Wall(o,a,ring[(i+1)%ring.length],k.ground,seed+i*.31,fine))
  walls.forEach((wall,i)=>{
    wall.eave=roof?eave:Infinity
    wall.build(foot,eave,kind,tint,openings(wall,i)||[],{decay})
  })
  let parts=[]
  if(roof){
    const style={pitch:1.1,ends:'hip',eaves:.5,roof:finish.scales,tiles:[.86,.6,.5],snow:.72,depth:.17,metal:0x3b342c,...roof}
    parts=planRoof(ring,eave,style,()=>({front:.5,away:60}))
    for(const part of parts)for(const e of part.edges){
      if(e.tag<0&&!e.closed||e.kind!=='gable'&&e.kind!=='half')continue
      const p=gableProfile(part,e,eave)
      if(p)new Wall(o,e.a,e.b,k.ground,seed,fine).shape(p,0,kind,tint,{decay})
    }
    layRoof(o,fine,parts,style,{detail:1,seed,sun:k.sun})
  }
  const x=ring.reduce((s,p)=>s+p[0],0)/ring.length,z=ring.reduce((s,p)=>s+p[1],0)/ring.length
  k.solids.push({ring,x,z,r:Math.max(...ring.map(p=>Math.hypot(p[0]-x,p[1]-z))),top:eave+2})
  return {walls,parts}
}
// Even rows of tall windows, dark from afar.
const lancets=(wall,y0,y1,every,w,{point=true,tint=0x1d2022,trim=0xcfc6b5}={})=>{
  const n=Math.floor(wall.length/every)
  return Array.from({length:n},(_,i)=>{
    const u=wall.length*(i+.5)/n
    return {u0:u-w/2,u1:u+w/2,y0,y1,arch:w*(point?.85:.5),point,kind:finish.panes,tint,seed:.3+.13*i,deep:.32,trim,wide:.16,sill:true}
  })
}

function hillChurch(k){
  const {o}=k,at=frame([54.8,-991.2],-.316),stone=0xd0c8b8
  const nave=rect(at,-24,-11.8,11.4,12.6),y=low(k,nave)
  raise(k,nave,{foot:y-1.5,eave:y+11.4,tint:stone,decay:.3,seed:.2,openings:w=>w.length>20?lancets(w,y+3,y+9.8,5.6,1.5):[],
    roof:{pitch:1.24,ends:'gable',tiles:[.82,.56,.46],snow:.7}})
  // The choir ends in five sides of an octagon, held by slim buttresses.
  const choir=[at(11,-7.6),at(23.6,-7.6),at(28.4,-3),at(28.4,2),at(23.6,6.4),at(11,6.4)]
  const {walls}=raise(k,choir,{foot:y-1.5,eave:y+11.8,tint:shade(stone,1.03),decay:.24,seed:.5,openings:(w,i)=>i===5?[]:lancets(w,y+2.6,y+10.4,i===0||i===4?4.2:6,1.35),
    roof:{pitch:1.45,ends:'hip',tiles:[.82,.56,.46],snow:.68}})
  for(const wall of walls.slice(0,5))for(let u=.2;u<wall.length;u+=4.2){
    const a=wall.at(u,y-1,.45),b=wall.at(u,y,.3)
    o.block(a,.75,8,1.1,Math.atan2(wall.ez,wall.ex),finish.rubble,stone,{h:3,decay:.3})
    o.block([b[0],y+7,b[2]],.7,2.6,.8,Math.atan2(wall.ez,wall.ex),finish.rubble,stone,{h:8,decay:.3,snow:1})
  }
  // The broad tower is built into the west front.
  const tower=rect(at,-28.7,-5.4,-18.4,5.4)
  raise(k,tower,{foot:y-1.5,eave:y+31.5,kind:finish.plaster,tint:shade(stone,.95),decay:.42,seed:.7,
    openings:w=>[...lancets(w,y+25.6,y+29,w.length/2.01,1.25),...lancets(w,y+18.5,y+20.6,w.length,.9),...lancets(w,y+11,y+12.8,w.length,.7)],
    roof:{pitch:1.72,ends:'hip',tiles:[.8,.55,.45],snow:.55,eaves:.6}})
  const c=at(-23.55,0),top=y+31.5+5.6*1.72
  revolve(o,c,top-.4,[[.18,0],[.1,.5],[.26,.8],[.26,1.05],[.04,1.4],[.03,3.2]],7,finish.metal,0x5a5f58)
  // Low aisles for the porches on either side.
  for(const [u,v0,v1] of [[-7,11.8,16],[-5,-15.4,-11.4]])raise(k,rect(at,u,v0,u+6.5,v1),{foot:y-1.5,eave:y+4.6,tint:stone,decay:.35,seed:.9,roof:{pitch:1.1,ends:'gable'}})
}

// A timber tunnel of 175 steps climbs from Strada Școlii to the school.
function coveredStairs(k){
  const {o,fine}=k,a=[132,-1135.5],b=[89.4,-1040.2],l=Math.hypot(b[0]-a[0],b[1]-a[1]),n=34
  const ex=(b[0]-a[0])/l,ez=(b[1]-a[1])/l,nx=-ez,nz=ex,turn=Math.atan2(ez,ex)
  const y0=k.ground(...a)+.25,y1=k.ground(...b)+.1,half=1.75
  // The flights follow the hill, never sinking into it.
  const floor=Array.from({length:n+1},(_,i)=>{
    const t=i/n,x=a[0]+ex*l*t,z=a[1]+ez*l*t
    return Math.max(mix(y0,y1,Math.max(0,(t-.04)/.96)),k.ground(x,z)+.1)
  })
  for(let i=n-1;i>=0;i--)floor[i]=Math.min(floor[i],floor[i+1])
  const at=(i,d,h)=>[a[0]+ex*l*i/n+nx*d,floor[i]+h,a[1]+ez*l*i/n+nz*d],row=(d,h)=>floor.map((_,i)=>at(i,d,h))
  const skin=(i,j,p)=>[j/n*l,p[1]],wood=0x6a5240,eave=2.45,ridge=4.35,over=.55
  for(const s of [-1,1]){
    const out=()=>[nx*s,0,nz*s]
    o.sheet([row(half*s,-2.5),row(half*s,.25)],out,finish.rubble,0xc4b8a4,{h:1.5,decay:.3,skin})
    o.sheet([row(half*s,.25),row(half*s,1.35)],out,finish.planks,wood,{h:2,skin})
    // The long slatted gap that lets the light in.
    o.sheet([row(half*s-.1*s,1.35),row(half*s-.1*s,2.05)],out,finish.smooth,0x120e0b,{h:3,skin})
    o.sheet([row(half*s,2.05),row(half*s,eave)],out,finish.planks,wood,{h:3,skin})
    for(let i=0;i<=n;i++)o.beam(at(i,half*s,.1),at(i,half*s,eave),.16,.16,finish.planks,shade(wood,.75),{h:3})
    o.sheet([row((half+over)*s,eave-.3),row(0,ridge)],()=>[nx*s*.6,.8,nz*s*.6],finish.scales,[.7,.52,.42],{h:5,snow:.5,skin:(i,j)=>[j/n*l,i*2.6]})
    o.sheet([row((half+over)*s,eave-.42),row((half+over)*s,eave-.3)],out,finish.planks,shade(wood,.7),{h:5,skin})
    const lie=[[1.02,.03],[1.03,.16],[.8,.24],[.4,.24],[0,.2]]
    o.sheet(lie.map(([q,h])=>floor.map((_,i)=>{const p=at(i,(half+over)*s*q,0);return [p[0],p[1]+mix(ridge,eave-.3,Math.min(1,q))+h*(.7+.6*noise(p[0]*.7,p[2]*.7)),p[2]]})),()=>[nx*s*.3,1,nz*s*.3],finish.snow,0xffffff,{h:5})
  }
  // The arched portal at the foot, boarded up to its gable.
  const front=new Wall(o,[a[0]+nx*half*-1,a[1]+nz*half*-1],[a[0]+nx*half,a[1]+nz*half],k.ground,.4,fine)
  const flip=front.nx*ex+front.nz*ez>0?new Wall(o,[a[0]+nx*half,a[1]+nz*half],[a[0]+nx*half*-1,a[1]+nz*half*-1],k.ground,.4,fine):front
  const f=floor[0],L=flip.length
  flip.build(f-1,f+eave,finish.planks,wood,[{u0:L/2-1.15,u1:L/2+1.15,y0:f-1,y1:f+2.4,arch:1,blind:true,deep:1.6,kind:finish.smooth,tint:0x0f0c0a,trim:0x54402f,wide:.22,proud:.08,stone:finish.planks}],{decay:.2})
  flip.shape([[0,f+eave],[L,f+eave],[L/2,f+ridge]],0,finish.planks,shade(wood,.9),{decay:.2})
  for(const s of [0,1])o.beam(flip.at(L/2+(s?1:-1)*(half+over),f+eave-.32,.5),flip.at(L/2,f+ridge+.04,.5),.1,.26,finish.planks,0x4a3828,{h:5,snow:1})
  k.solids.push({ring:[at(0,-half,0),at(n,-half,0),at(n,half,0),at(0,half,0)].map(p=>[p[0],p[2]]),x:(a[0]+b[0])/2,z:(a[1]+b[1])/2,r:l/2+2,top:(x,z)=>k.ground(x,z)+3})
  void turn
}

function stJoseph(k){
  const {o}=k,wall=0xd9cba8,trim=0xe9e0cb
  const ring=[[221,-1396.7],[231.8,-1395.7],[231,-1387.7],[236.7,-1387.2],[236,-1379.2],[230.3,-1379.8],[229.1,-1367.9],[218.6,-1368.9],[219.7,-1381.5],[212.9,-1382.2],[213.5,-1389.6],[220.4,-1389.1]]
  const y=low(k,ring)+1
  raise(k,ring,{foot:y-3,eave:y+10.2,tint:wall,decay:.12,seed:.3,openings:w=>w.length>6?lancets(w,y+3.2,y+8.6,3.6,1.15,{point:false,trim}):[],roof:{pitch:1.3,ends:'gable',tiles:[.9,.6,.48]}})
  const base=[[212.2,-1398],[220.9,-1397.2],[220.2,-1389.3],[211.6,-1390.1]],c=[216.2,-1393.65]
  raise(k,base,{foot:y-3,eave:y+21.5,tint:wall,decay:.12,seed:.6,openings:w=>[...lancets(w,y+15.5,y+19.4,w.length/2.01,1.2,{point:false,trim}),...lancets(w,y+8,y+11,w.length,1.3,{point:false,trim})]})
  const turn=Math.atan2(.8,8.7)+Math.PI/4
  prism(o,c,y+21.5,6.3,y+22,6.5,4,finish.smooth,trim,{turn,snow:1})
  facets(o,c,y+22,[[6.3,0],[3.9,3.2],[2.4,8],[.12,16.5]],4,finish.metal,0x74857b,{turn,snow:.35})
  revolve(o,c,y+38.2,[[.05,0],[.28,.25],[.28,.55],[.05,.8],[.03,2.6]],7,finish.metal,0xb08a3c)
}

function cathedral(k){
  const {o}=k,white=0xe6e2d8,band=0x5c5f63
  const ring=[[443.7,-1474.9],[480.9,-1464.9],[483.2,-1460.2],[483.3,-1454.6],[480.5,-1449.8],[476.1,-1447],[438.9,-1457]],y=low(k,ring)+1
  const {walls}=raise(k,ring,{foot:y-3,eave:y+12.6,tint:white,decay:.06,seed:.2,openings:w=>w.length>4?lancets(w,y+4,y+9.6,5.2,1.4,{point:false,tint:0x23272b,trim:0xcfccc4}):[],
    roof:{pitch:.42,ends:'hip',roof:finish.metal,tiles:[.36,.4,.42],snow:.85,eaves:.4}})
  for(const wall of walls)for(let h=1.2;h<12;h+=1.9)wall.bar(0,wall.length,y+h,y+h+.55,0,.03,finish.smooth,band,{fine:false,snow:.2})
  const at=frame([460,-1460.6],.262),dome=(c,h,r,drum,tint=0x3a4145)=>{
    prism(o,c,h,r,h+drum,r,12,finish.smooth,white,{decay:.05})
    for(let i=0;i<12;i++){
      const a=(i+.5)/12*Math.PI*2,q=r*Math.cos(Math.PI/12)+.02
      o.block([c[0]+Math.cos(a)*q,h+drum*.22,c[1]+Math.sin(a)*q],.06,drum*.56,r*.2,a,finish.smooth,0x1d2125,{h:20})
    }
    prism(o,c,h+drum,r*1.08,h+drum+.3,r*1.1,12,finish.smooth,0xd6d2c8,{snow:1})
    revolve(o,c,h+drum+.3,[[r*1.04,0],[r*.98,r*.32],[r*.78,r*.68],[r*.45,r*.95],[.12,r*1.1],[.08,r*1.45]],16,finish.metal,tint,{snow:.8})
    revolve(o,c,h+drum+.3+r*1.4,[[.03,0],[.2,.15],[.2,.35],[.03,.5],[.03,1.7]],6,finish.metal,0xb08a3c)
  }
  dome(at(4,0),y+13,5.2,7)
  for(const [u,v] of [[-6,-5.6],[-6,5.6]])dome(at(u,v),y+12.6,2.1,4.2)
  // The bell tower in front, with its arcaded lantern.
  const tower=rect(at,-24.4,-4,-16.4,4),c=at(-20.4,0)
  const t=raise(k,tower,{foot:y-3,eave:y+26,tint:white,decay:.06,seed:.8,openings:w=>[...lancets(w,y+17.5,y+23,w.length/2.01,1.5,{point:false,tint:0x23272b}),...lancets(w,y+9,y+12,w.length,1.3,{point:false,tint:0x23272b})]})
  for(const wall of t.walls)for(const h of [2,4.6,7.2,13.4,15.4,24.2])wall.bar(0,wall.length,y+h,y+h+.6,0,.03,finish.smooth,band,{fine:false,snow:.2})
  prism(o,c,y+26,5.9,y+26.4,6.1,4,finish.smooth,0xd6d2c8,{turn:.262+Math.PI/4,snow:1,cap:true})
  dome(c,y+26.4,3.3,4.4)
}

function cityWalls(k){
  const {w}=k
  w.town.walls.forEach(({points,height},i)=>{
    if(height<3.4)return
    // Keep the wall whole on slopes and give it the ragged crest of old stone.
    wallRun(k,points,{height:p=>height*(.78+.16*noise(p.x*.09+i,p.z*.09)),thick:.95,step:3,kind:finish.rubble,tint:0xc3b7a2,decay:.24,cope:'flat',snow:.24,level:.8,seed:i*7.3,solid:height<20})
  })
}
