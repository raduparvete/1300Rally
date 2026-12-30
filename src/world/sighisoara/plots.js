import {clamp,mix,noise,point,random} from '../core.js'
import {finish,shade} from './masonry.js'
import {hard} from './solid.js'
import {closest,lookup,zones} from './town.js'
import {wallRun} from './walls.js'
import {lantern} from './shapes.js'

// What closes the plots off from the road: board and picket fences, slabs
// of prefabricated concrete, railings on a low wall, and in the old streets
// plastered walls under a little roof of tiles, each with its gate.
export function plots(k){
  const {w,track}=k
  for(const side of [-1,1])for(const run of frontage(w,track,side)){
    const r=random(run.owner%99991+(side>0?7:3)),old=run.s0>2395
    const kind=old?(r()<.62?'wall':r()<.6?'boards':'rubble'):r()<.32?'boards':r()<.3?'pickets':r()<.42?'concrete':r()<.55?'railing':'wall'
    const pts=run.points,l=length(pts)
    // The gate stands beside the house, where the yard begins.
    const wide=l>9?3.1:l>5.5?2.7:0,at=run.house>0?l-wide-.7:.7
    if(wide&&kind!=='rubble'){
      const [a,b,c]=cut(pts,at,at+wide)
      for(const part of [a,c])if(length(part)>.5)fence(k,part,kind,r,side)
      gate(k,b,kind,r,side,old)
    }else fence(k,pts,kind,r,side)
  }
}

// Stretches along one side of the road that belong to a plot and are not
// closed by the house itself. Side streets stay open.
export function frontage(w,track,side,{from=846,to=3034}={}){
  const near=w.houses.filter(h=>h.d<27&&h.s>from-40&&h.s<to+40&&h.zone!==zones.shed&&h.style.floorAt===undefined)
    .filter(h=>{const p=track.sample(h.s);return ((h.b.x-p.x)*Math.cos(p.heading)+(h.b.z-p.z)*Math.sin(p.heading))*side>0})
  const lanes=streetsOf(w),runs=[]
  let run=null,closed=false
  const end=()=>{if(run&&run.points.length>4)runs.push(run);run=null}
  for(let s=from;s<=to;s+=1){
    const p=track.sample(s),c=Math.cos(p.heading)*side,n=Math.sin(p.heading)*side
    let owner=null,best=24
    for(const h of near){const d=Math.abs(h.s-s)+.3*h.d;if(d<best){best=d;owner=h}}
    if(!owner){end();continue}
    const line=owner.d<6.6?Math.max(4.35,owner.d+.12):5.9
    // The house wall itself may already stand on the line.
    let wall=Infinity
    for(const h of near)if(Math.abs(h.s-s)<=45)wall=Math.min(wall,ahead(h.ring,p,c,n))
    const q=point(p,side*line)
    if(wall<line+.9||lanes(q.x,q.z,1.1)||w.nearest(q.x,q.z).d<line-.6){
      closed=wall<line+.9
      if(run&&closed)run.house=1
      end()
      continue
    }
    if(run&&(run.owner!==owner.b.id&&Math.abs(run.line-line)>.9))end()
    run??={owner:owner.b.id,s0:s,side,line,house:closed?-1:0,points:[]}
    run.s1=s;run.line=line;run.points.push([q.x,q.z]);closed=false
  }
  end()
  return runs
}

// Narrow gaps between two houses of the old streets are closed by a high
// wall, most of them with an arched gate into the yard behind.
export function closings(k,{from=3036,to=3990}={}){
  const {w,track}=k
  for(const side of [-1,1])for(const {a,b,line,seed} of gapsBetween(w,track,side,from,to)){
    const r=random(seed),l=Math.hypot(b[0]-a[0],b[1]-a[1]),tint=[0xdcc796,0xe0d8c4,0xd2b67c,0xd9b89a,0xc9ccba][Math.floor(r()*5)]
    const height=2.3+.55*r(),wide=2.5+.3*r(),rubble=r()<.24
    const pts=side<0?[a,b]:[b,a]
    if(l<4.6||rubble){
      wallRun(k,pts,{height,kind:rubble?finish.rubble:finish.plaster,tint:rubble?0xcabfa9:tint,decay:.1+.3*r(),thick:.42,seed:r()*9})
      continue
    }
    const u=mix(.6,l-wide-.6,r()<.5?.1:.9),at=v=>[mix(a[0],b[0],v/l),mix(a[1],b[1],v/l)]
    for(const [p,q] of [[0,u],[u+wide,l]]){
      const part=side<0?[at(p),at(q)]:[at(q),at(p)]
      if(q-p>.3)wallRun(k,part,{height,kind:finish.plaster,tint,decay:.1+.25*r(),thick:.42,seed:r()*9})
    }
    gate(k,[at(u),at(u+wide)],'wall',r,side,true)
  }
}
function gapsBetween(w,track,side,from,to){
  const near=w.houses.filter(h=>h.d<17&&h.s>from-60&&h.s<to+60),lanes=streetsOf(w),hits=[],list=[]
  for(let s=from;s<=to;s+=.5){
    const p=track.sample(s),c=Math.cos(p.heading)*side,n=Math.sin(p.heading)*side
    let best=15,id=0
    for(const h of near){
      if(Math.abs(h.s-s)>45)continue
      const t=ahead(h.ring,p,c,n)
      if(t<best){best=t;id=h.b.id}
    }
    hits.push({s,d:best,id})
  }
  for(let i=1;i<hits.length;i++){
    if(hits[i].id||!hits[i-1].id)continue
    let j=i
    while(j<hits.length&&!hits[j].id)j++
    const p=hits[i-1],q=hits[j]
    if(!q)break
    const span=q.s-p.s,line=Math.max(p.d,q.d)+.35
    i=j
    if(span<1.4||span>14||line>14||track.passages?.some(g=>p.s<g.to+4&&q.s>g.from-4))continue
    const a=point(track.sample(p.s-.7),side*line),b=point(track.sample(q.s+.7),side*line)
    if([0,.2,.4,.6,.8,1].some(t=>lanes(mix(a.x,b.x,t),mix(a.z,b.z,t),.2)))continue
    list.push({a:[a.x,a.z],b:[b.x,b.z],line,seed:Math.abs(p.id*3+q.id)%99991})
  }
  return list
}
// The first wall of a ring that a ray from the road meets.
function ahead(ring,p,c,n){
  let best=Infinity
  for(let i=0;i<ring.length;i++){
    const a=ring[i],b=ring[(i+1)%ring.length],ex=b[0]-a[0],ez=b[1]-a[1],det=c*ez-n*ex
    if(Math.abs(det)<1e-6)continue
    const t=((a[0]-p.x)*ez-(a[1]-p.z)*ex)/det,u=((a[0]-p.x)*n-(a[1]-p.z)*c)/det
    if(t>0&&t<best&&u>=-.01&&u<=1.01)best=t
  }
  return best
}
// Does a point lie on a street, or this close to its edge?
export function streetsOf(w){
  const segments=[]
  for(const {width,points} of w.town.streets)for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i]
    segments.push({a,b,width,x:(a[0]+b[0])/2,z:(a[1]+b[1])/2,r:Math.hypot(a[0]-b[0],a[1]-b[1])/2})
  }
  const lanes=lookup(segments)
  return (x,z,margin)=>lanes(x,z,9).some(q=>{const c=closest(q.a,q.b,x,z);return Math.hypot(c.x-x,c.z-z)<q.width/2+margin})
}

const length=p=>p.reduce((s,q,i)=>i?s+Math.hypot(q[0]-p[i-1][0],q[1]-p[i-1][1]):0,0)
function cut(p,u0,u1){
  const out=[[],[],[]];let run=0
  p.forEach((q,i)=>{
    if(i){
      const a=p[i-1],l=Math.hypot(q[0]-a[0],q[1]-a[1])
      for(const [j,u] of [[0,u0],[1,u1]])if(run<u&&run+l>=u){
        const t=(u-run)/l,m=[mix(a[0],q[0],t),mix(a[1],q[1],t)]
        out[j].push(m);out[j+1].push(m)
      }
      run+=l
    }
    out[run<u0?0:run<u1?1:2].push(q)
  })
  return out
}
// Even steps along a line, with the ground under each and the way out to
// the road.
function march(k,p,step){
  const l=length(p),n=Math.max(1,Math.round(l/step)),out=[]
  let i=1,run=0
  for(let j=0;j<=n;j++){
    const u=l*j/n
    while(i<p.length-1&&run+Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1])<u){run+=Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]);i++}
    const a=p[i-1],b=p[i],d=Math.hypot(b[0]-a[0],b[1]-a[1])||1,t=clamp((u-run)/d,0,1),x=mix(a[0],b[0],t),z=mix(a[1],b[1],t)
    out.push({x,z,u,y:k.ground(x,z),ex:(b[0]-a[0])/d,ez:(b[1]-a[1])/d})
  }
  return out
}
const facing=(q,side)=>[q.ez*side,0,-q.ex*side]

export function fence(k,line,kind,r,side){
  const {w,o,fine}=k,l=length(line)
  if(l<.5)return
  const out=side<0?line:line.slice().reverse()
  const block=(height,thick=.12)=>{
    const p=march(k,line,3)
    for(let i=1;i<p.length;i++){
      const a=[p[i-1].x,p[i-1].z],b=[p[i].x,p[i].z]
      hard(w,...(side<0?[b,a]:[a,b]),{thick,height,material:'wood'})
    }
  }
  if(kind==='wall'||kind==='rubble'){
    const rubble=kind==='rubble',tint=rubble?0xcabfa9:[0xdcc796,0xe2dac6,0xd2b67c,0xcfd2c0,0xd9b89a][Math.floor(r()*5)]
    wallRun(k,out,{height:rubble?1.25+.5*r():1.7+.6*r(),kind:rubble?finish.rubble:finish.plaster,tint,decay:.12+.3*r(),cope:r()<.75?'tiles':'flat',thick:.36,seed:r()*9})
    return
  }
  if(kind==='concrete'){
    // Slabs slotted between concrete posts, stained by the weather.
    const p=march(k,line,2.05),h=1.75,tint=0xb4b0a8
    for(let i=0;i<p.length;i++){
      const a=p[i],turn=Math.atan2(a.ez,a.ex)
      o.block([a.x,a.y-.4,a.z],.15,h+.52,.15,turn,finish.plaster,shade(tint,.9),{h:1,decay:.25,snow:1})
      o.block([a.x,a.y+h+.12,a.z],.17,.1,.17,turn,finish.snow,0xffffff,{h:4})
      const b=p[i+1]
      if(!b)continue
      const y=Math.min(a.y,b.y),n=facing(a,side)
      for(const s of [1,-1])for(let j=0;j<4;j++){
        const y0=y-.1+j*(h/4),y1=y0+h/4-.012,d=.028*s
        const P=(q,yy)=>[q.x+n[0]*d,yy,q.z+n[2]*d]
        o.face([P(a,y0),P(b,y0),P(b,y1),P(a,y1)],n.map(v=>v*s),[[a.u,y0],[b.u,y0],[b.u,y1],[a.u,y1]],finish.plaster,shade(tint,.9+.16*r()),{h:q=>q[1]-y,decay:.2})
      }
      ledge(o,[a,b],y+h-.11,.05,.09)
    }
    block(1.6)
    return
  }
  if(kind==='railing'){
    wallRun(k,out,{height:.55,kind:finish.plaster,tint:0xcfc6b2,cope:'flat',thick:.26,snow:.1,seed:r()*9})
    const p=march(k,line,.135),iron=r()<.5?0x23302a:0x2a2a2a,h=.62
    for(let i=0;i<p.length;i++){
      const a=p[i],post=i%20===0
      fine.block([a.x,a.y+.55,a.z],post?.06:.018,h+(post?.12:0)+(i%2?.05:0),post?.06:.018,Math.atan2(a.ez,a.ex),finish.smooth,iron,{h:3,snow:post?1:0})
    }
    for(const y of [.68,1.1])for(let i=0;i+10<p.length+9;i+=10){
      const a=p[i],b=p[Math.min(p.length-1,i+10)]
      if(a!==b)fine.beam([a.x,a.y+y,a.z],[b.x,b.y+y,b.z],.03,.03,finish.smooth,iron,{h:3,snow:1})
    }
    block(1)
    return
  }
  // Boards or pickets nailed to two rails between posts.
  const picket=kind==='pickets',h=picket?1.05+.15*r():1.45+.3*r(),tint=[0x9c8a74,0xb09a7c,0x87765f,0x8c7258,0x7f8a78][Math.floor(r()*5)],paint=r()<.3?0xb9bfae:tint
  const p=march(k,line,picket?.17:.21),wide=picket?.092:.198,batch=picket?fine:o
  p.forEach((a,i)=>{
    if(i===p.length-1)return
    const b=p[i+1],n=facing(a,side),t=wide/Math.max(.01,Math.hypot(b.x-a.x,b.z-a.z)),lean=.03*(r()-.5),top=a.y+h+.07*(r()-.5)*(r()<.1?4:1),low=a.y+.05
    const q={x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t},tone=shade(paint,.78+.44*r()),k0=r()*7
    const P=(c,y,l=0)=>[c.x+n[0]*.02+a.ex*l,y,c.z+n[2]*.02+a.ez*l]
    const shape=picket?[P(a,low),P(q,low),P(q,top-.07,lean),[(a.x+q.x)/2+a.ex*lean+n[0]*.02,top,(a.z+q.z)/2+a.ez*lean+n[2]*.02],P(a,top-.07,lean)]:[P(a,low),P(q,low),P(q,top,lean),P(a,top,lean)]
    const skin=shape.map((v,j)=>[(v[1]-low)+k0,j===0||j>2&&j===shape.length-1?0:wide])
    for(const s of [1,-1])batch.face(shape,n.map(v=>v*s),skin,finish.planks,tone,{h:v=>v[1]-a.y,decay:.2})
  })
  const posts=march(k,line,2.3)
  for(let i=0;i<posts.length;i++){
    const a=posts[i],n=facing(a,side),turn=Math.atan2(a.ez,a.ex),c=[a.x-n[0]*.09,a.y-.3,a.z-n[2]*.09]
    o.block(c,.11,h+.36,.11,turn,finish.planks,shade(tint,.8),{h:1,snow:1})
    o.block([c[0],a.y+h+.05,c[2]],.13,.09,.13,turn,finish.snow,0xffffff,{h:4})
    const b=posts[i+1]
    if(!b)continue
    for(const y of [.32,h-.28])o.beam([a.x-n[0]*.045,a.y+y,a.z-n[2]*.045],[b.x-n[0]*.045,b.y+y,b.z-n[2]*.045],.05,.09,finish.planks,shade(tint,.85),{h:2,snow:1})
  }
  if(!picket)ledge(o,posts.map(a=>({...a})),h+.0,.035,.075,true)
  block(h-.2)
}
// A thin roll of snow on a narrow edge.
function ledge(o,row,y,half,depth,follow=false){
  const at=(a,d,h)=>[a.x-a.ez*d,(follow?a.y+y:y)+h,a.z+a.ex*d]
  const fine=[]
  for(let i=0;i<row.length;i++){
    fine.push(row[i])
    const a=row[i],b=row[i+1]
    if(b)for(const t of [.25,.5,.75])fine.push({x:mix(a.x,b.x,t),z:mix(a.z,b.z,t),y:mix(a.y??0,b.y??0,t),ex:a.ex,ez:a.ez})
  }
  const lies=a=>.55+.7*noise(a.x*1.9,a.z*1.9)
  o.sheet([[-1.25,-.015],[-1.3,depth*.5],[-.5,depth],[.5,depth],[1.3,depth*.5],[1.25,-.015]].map(([d,h])=>fine.map(a=>at(a,d*half,h*lies(a)))),[0,1,0],finish.snow,0xffffff,{h:4})
}

// Two pillars and a pair of leaves; in the old streets a tiled roof too.
function gate(k,line,kind,r,side,old){
  const {w,o,fine}=k,a=line[0],b=line.at(-1),l=Math.hypot(b[0]-a[0],b[1]-a[1])
  if(l<1)return
  const ex=(b[0]-a[0])/l,ez=(b[1]-a[1])/l,n=[ez*side,0,-ex*side],turn=Math.atan2(ez,ex)
  const y=Math.max(k.ground(a[0],a[1]),k.ground(b[0],b[1])),masonry=kind!=='boards'&&kind!=='pickets',h=old?2.35:masonry?1.85:1.55,thick=masonry?.4:.16
  const plaster=[0xdcc796,0xe2dac6,0xcdb27e,0xd8d4c6][Math.floor(r()*4)],timber=[0x8a6440,0x6f4a30,0x59705c,0x7d3329,0x6d7f8a][Math.floor(r()*5)]
  for(const [p,q] of [[a,1],[b,-1]]){
    const c=[p[0]+ex*thick/2*q,y-1,p[1]+ez*thick/2*q]
    o.block(c,thick,h+1.2,thick,turn,masonry?finish.plaster:finish.planks,masonry?plaster:0x8c7a63,{h:v=>v[1]-y,decay:.25})
    if(masonry)o.block([c[0],y+h+.2,c[2]],thick+.14,.09,thick+.14,turn,finish.smooth,0xb0a894,{h:4,under:true})
    o.block([c[0],y+h+(masonry?.29:.2),c[2]],thick+.1,.15,thick+.1,turn,finish.snow,0xffffff,{h:4})
  }
  const at=(u,yy,d)=>[a[0]+ex*u+n[0]*d,yy,a[1]+ez*u+n[2]*d],u0=thick,u1=l-thick,m=(u0+u1)/2
  for(const [p,q] of [[u0,m-.01],[m+.01,u1]])for(const s of [1,-1]){
    const d=.03*s
    o.face([at(p,y+.06,d),at(q,y+.06,d),at(q,y+h-.12,d),at(p,y+h-.12,d)],n.map(v=>v*s),[[0,0],[0,q-p],[h,q-p],[h,0]],finish.planks,timber,{h:v=>v[1]-y,decay:.15})
    for(const yy of [.16,h-.38])fine.beam(at(p+.04,y+yy,.05*s),at(q-.04,y+yy,.05*s),.04,.13,finish.planks,shade(timber,.85),{h:2,snow:1})
  }
  ledge(o,[0,1].map(t=>{const p=at(mix(u0,u1,t),y+h-.12,0);return {x:p[0],z:p[2],y:p[1],ex,ez}}),0,.045,.08,true)
  if(old){
    const e=y+h+.34,rise=.62,over=.55
    for(const s of [1,-1]){
      o.face([at(-.15,e,over*s),at(l+.15,e,over*s),at(l+.15,e+rise,0),at(-.15,e+rise,0)],[n[0]*s*.7,.72,n[2]*s*.7],[[0,0],[l,0],[l,.85],[0,.85]],finish.scales,[.9,.66,.55],{h:4,snow:.5})
      o.face([at(-.15,e-.02,over*s),at(l+.15,e-.02,over*s),at(l+.15,e+rise-.06,0),at(-.15,e+rise-.06,0)],[-n[0]*s*.7,-.72,-n[2]*s*.7],[[0,0],[l,0],[l,.85],[0,.85]],finish.planks,0x6d5640,{h:4})
    }
    for(const u of [-.02,l+.02])o.face([at(u,e,-over),at(u,e,over),at(u,e+rise,0)],[ex*(u<1?-1:1),0,ez*(u<1?-1:1)],[[0,0],[1,0],[.5,.6]],finish.planks,0x84694e,{h:4})
    o.beam(at(.1,y+h+.24,0),at(l-.1,y+h+.24,0),.2,.2,finish.planks,0x6d5640,{h:4})
    const row=[...Array(7)].map((_,i)=>{const p=at(mix(-.17,l+.17,i/6),0,0);return p})
    o.sheet([[-1.05,-.03],[-1.08,.12],[-.5,.5*rise+.16],[0,rise+.17],[.5,.5*rise+.16],[1.08,.12],[1.05,-.03]].map(([d,yy])=>row.map((p,i)=>[p[0]+n[0]*d*over,e+yy+.05*noise(i*.9+l*3,d*2),p[2]+n[2]*d*over])),[0,1,0],finish.snow,0xffffff,{h:4})
    if(r()<.6)lantern(k,at(l/2,y+h+.12,.34),{size:.7,power:.8,reach:6.5})
  }
  const p=side<0?[b,a]:[a,b]
  hard(w,p[0],p[1],{thick:.2,height:h-.2,material:'wood'})
}
