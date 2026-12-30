import * as T from 'three'
import {TAU,clamp,mix,noise,point,random} from '../core.js'
import {finish,shade} from './masonry.js'
import {streetsOf} from './plots.js'
import {lantern,prism,revolve} from './shapes.js'
import {townSigns} from './signs.js'
import {hard} from './solid.js'
import {closest,lookup,within} from './town.js'
import {wallRun} from './walls.js'

// What stands in the streets: lamps on walls and posts, power lines in the
// suburbs, the park with its fountain, benches, firewood and the heaps that
// the snow plough leaves behind.
const iron=0x1b1a18,oak=0x7a5230,snowy=0xffffff
export function furniture(k){
  const site=surroundings(k)
  k.w.standing=[]
  statues(k)
  townSigns(k,site)
  streetLamps(k,site)
  powerLine(k,site)
  park(k,site)
  oldTree(k)
  planters(k)
  firewood(k)
  ploughed(k,site)
  culverts(k)
}
// Later planting keeps clear of everything that is set down here.
function stand({w},x,z,r){w.standing.push({x,z,r})}

function surroundings({w,track}){
  const walls=[],lane=streetsOf(w)
  for(const h of w.houses)if(h.walls&&h.d<60)for(const {wall} of h.walls)
    walls.push({wall,h,x:(wall.a[0]+wall.b[0])/2,z:(wall.a[1]+wall.b[1])/2,r:wall.length/2})
  const near=lookup(walls),houses=lookup(w.houses.map(({b})=>({ring:b.ring,x:b.x,z:b.z,r:b.r})))
  return {lane,
    // The first house wall sideways from the road: which, where and how far.
    facing(s,side,reach=10){
      const p=track.sample(s),c=Math.cos(p.heading)*side,n=Math.sin(p.heading)*side
      let best
      for(const {wall,h,x,z,r} of near(p.x+c*reach/2,p.z+n*reach/2,reach)){
        if(Math.hypot(x-p.x,z-p.z)>r+reach||c*wall.nx+n*wall.nz>-.5)continue
        const ax=wall.a[0]-p.x,az=wall.a[1]-p.z,det=c*wall.ez-n*wall.ex,d=(ax*wall.ez-az*wall.ex)/det,u=(ax*n-az*c)/det
        if(d>0&&d<Math.min(reach,best?.d??reach)&&u>0&&u<wall.length)best={wall,h,d,u}
      }
      return best
    },
    open(x,z,r){
      return !houses(x,z,r+1).some(h=>{
        if(Math.hypot(h.x-x,h.z-z)>h.r+r)return false
        if(within(h.ring,x,z))return true
        return h.ring.some((a,i)=>{const c=closest(a,h.ring[(i+1)%h.ring.length],x,z);return Math.hypot(c.x-x,c.z-z)<r})
      })
    }
  }
}

// Snow that lies in a soft cushion on a flat top. put(u,v,y) gives the
// world position of a point along, across and above it.
function cushion(o,put,length,depth,height,seed=0){
  const n=Math.max(2,Math.round(length/.34)),rows=[[-.5,0],[-.52,.4],[-.3,.92],[0,1],[.3,.92],[.52,.4],[.5,0]]
  o.sheet(rows.map(([v,h])=>Array.from({length:n+1},(_,i)=>{
    const u=(i/n-.5)*length,end=Math.min(1,Math.min(i,n-i)*.75+.3)
    return put(u,v*depth*(.97+.05*noise(u*3+seed,v*4)),h*height*end*(.72+.56*noise(u*2.3+seed,v*3+7)))
  })),[0,1,0],finish.snow,snowy,{h:4})
}
const frame=(x,y,z,heading)=>{const c=Math.cos(heading),s=Math.sin(heading);return (a,b,d)=>[x+c*a+s*d,y+b,z+s*a-c*d]}

// Lamps ----------------------------------------------------------------
function wallLamp(k,wall,u,y,{size=1,power=1,reach=9}={}){
  const {fine:o}=k,tip=wall.at(u,y+.06,.8)
  o.beam(wall.at(u,y-.62,.014),wall.at(u,y+.2,.014),.07,.028,finish.metal,iron,{h:5})
  o.beam(wall.at(u,y+.06,.01),tip,.034,.034,finish.metal,iron,{h:5,snow:1})
  o.beam(wall.at(u,y-.5,.02),wall.at(u,y-.2,.3),.024,.024,finish.metal,iron,{h:5})
  o.beam(wall.at(u,y-.2,.3),wall.at(u,y+.05,.6),.024,.024,finish.metal,iron,{h:5})
  lantern(k,tip,{size,power,reach,heading:Math.atan2(wall.nz,wall.nx)})
}
function postLamp(k,x,z,{height=3.7,heads=1,heading=0,power=1.1,reach=14}={}){
  const {o,fine,w}=k,y=k.ground(x,z)
  prism(o,[x,z],y-.3,.2,y+.36,.17,8,finish.metal,iron,{h:3,decay:.25})
  revolve(o,[x,z],y,[[.17,.36],[.12,.42],[.1,.62],[.125,.68],[.085,.76],[.058,1.5],[.05,height-.75],[.085,height-.7],[.085,height-.62],[.042,height-.55],[.036,height]],8,finish.metal,iron,{h:4})
  const c=Math.cos(heading),s=Math.sin(heading)
  if(heads===1){
    fine.beam([x-.34*c,y+height-.48,z-.34*s],[x+.34*c,y+height-.48,z+.34*s],.026,.026,finish.metal,iron,{h:5,snow:1})
    lantern(k,[x,y+height+.68,z],{power,reach,heading})
  }else for(const q of [-1,1]){
    fine.beam([x,y+height-.5,z],[x+.5*q*c,y+height-.12,z+.5*q*s],.034,.034,finish.metal,iron,{h:5,snow:1})
    lantern(k,[x+.52*q*c,y+height+.56,z+.52*q*s],{size:.95,power:power*.6,reach,heading})
  }
  if(w.nearest(x,z).d<17)w.course?.post({x,y:y-.2,z},.11,height,'steel')
  stand(k,x,z,.5)
}
function streetLamps(k,site){
  const {w,track}=k,half=track.width/2,placed=[]
  const apart=(x,z,d)=>k.lamps.every(l=>Math.hypot(l.x-x,l.z-z)>d)
  // Iron lanterns on the walls wherever the street is narrow.
  let side=1
  for(let s=2806;s<3412;s+=14.5){
    if(track.passages.some(p=>s>p.from-7&&s<p.to+7))continue
    search:for(const t of [0,2,-2,4,-4,6])for(const q of [side,-side]){
      const hit=site.facing(s+t,q,8.5)
      if(!hit||hit.d<half-.75||hit.u<.8||hit.u>hit.wall.length-.8||hit.wall.length<2.6)continue
      const {wall,u}=hit,y=wall.ground(u)+3.75,[x,,z]=wall.at(u,y,.8)
      if(!apart(x,z,9))continue
      if((hit.h.eave??99)<y+.4)continue
      wallLamp(k,wall,u,y,{reach:11})
      side=-q
      break search
    }
  }
  // Cast-iron posts on the squares and along the main street.
  for(let s=3158,q=1;s<track.length+170;s+=3){
    const step=s<3300?17:25
    if(s>3216&&s<3412)continue
    const last=placed.at(-1)
    if(last&&s-last.s<step)continue
    for(const g of [q,-q]){
      const room=track.room(s,g)
      if(room<5.4)continue
      const d=g*Math.min(room-1.15,half+(s<3300?4.6:3.1)),p=point(track.sample(s),d)
      if(!site.open(p.x,p.z,.7)||site.lane(p.x,p.z,-.35)&&s>3480&&g*d<half+2.4||!apart(p.x,p.z,10)||w.nearest(p.x,p.z).d<half+1.9)continue
      postLamp(k,p.x,p.z,{heads:s<3300?2:1,heading:track.sample(s).heading+Math.PI/2})
      placed.push({s,q:g});q=-g
      break
    }
  }
}

// Concrete poles with bare wires along the suburbs. A cable leads from
// each to the nearest eaves.
function powerLine(k,site){
  const {w,track,o,fine}=k,half=track.width/2,vec=p=>new T.Vector3(...p)
  const hang=(a,b,sag,gauge)=>{
    const l=[]
    for(let i=0;i<=12;i++){const p=vec(a).lerp(vec(b),i/12);p.y-=sag*4*(i/12)*(1-i/12);l.push(p)}
    w.cables?.run(l,gauge)
  }
  const homes=w.houses.filter(h=>h.d<24&&h.walls&&h.eave)
  let last=null,side=-1
  for(let s=872;s<2800;s+=33){
    let spot
    search:for(const q of [side,-side])for(const t of [0,3,-3,6,-6,9,-9]){
      if(track.room(s+t,q)<half+2)continue
      const d=q*(half+1.38),p=point(track.sample(s+t),d)
      if(!site.open(p.x,p.z,.45)||site.lane(p.x,p.z,-.3))continue
      spot={s:s+t,q,x:p.x,z:p.z};break search
    }
    if(!spot){last=null;continue}
    side=spot.q
    const {x,z}=spot,h=track.sample(spot.s).heading,y=k.ground(x,z),top=y+8.5,c=Math.cos(h),n=Math.sin(h)
    prism(o,[x,z],y-.5,.205,top,.12,4,finish.smooth,0xb4aea2,{turn:h+Math.PI/4,decay:.35,cap:true})
    const across=(a,up)=>[x+c*a,up,z+n*a]
    o.beam(across(-.72,top-.42),across(.72,top-.42),.09,.1,finish.smooth,0xa9a398,{h:8,snow:1})
    const ends=[-.66,-.3,.3,.66].map(a=>across(a,top-.24))
    for(const p of ends)prism(fine,[p[0],p[2]],p[1]-.14,.028,p[1]+.02,.045,6,finish.glazed,0xd9d7cd,{h:8})
    // The lamp leans out over the road.
    const out=-spot.q,arm=across(out*1.25,top-.95),head=(a,up)=>across(out*a,top-up)
    fine.beam(across(0,top-1.35),arm,.05,.05,finish.metal,0x7d8184,{h:7,snow:1})
    fine.beam(head(1.15,.94),head(1.72,.9),.2,.07,finish.smooth,0x8b8f91,{h:7,snow:1})
    fine.beam(head(1.24,.985),head(1.64,.955),.13,.02,finish.flame,0xffffff,{h:7,decay:.8})
    k.lamps.push({x:arm[0],y:arm[1],z:arm[2],power:1.05,reach:17})
    w.course?.post({x,y:y-.2,z},.17,8,'concrete')
    stand(k,x,z,.6)
    if(last&&Math.hypot(last.x-x,last.z-z)<56)ends.forEach((p,i)=>hang(last.ends[last.q===spot.q?i:3-i],p,.42+.12*(i%2),.013))
    const eaves=homes.map(e=>({e,d:Math.hypot(e.b.x-x,e.b.z-z)})).filter(e=>e.d<23).sort((a,b)=>a.d-b.d).slice(0,2)
    for(const {e} of eaves){
      let best=30,to
      for(const {wall} of e.walls)for(const u of [.6,wall.length-.6]){
        if((x-wall.a[0])*wall.nx+(z-wall.a[1])*wall.nz<1)continue
        const p=wall.at(u,e.eave-.3,.06),d=Math.hypot(p[0]-x,p[2]-z)
        if(d<best){best=d;to=p}
      }
      if(to)hang([x,top-.6,z],to,.22+.01*best,.016)
    }
    last={x,z,q:spot.q,ends}
  }
}

// Seats ----------------------------------------------------------------
export function bench(k,x,z,heading,length=1.85){
  const {fine:o,w}=k,y=k.ground(x,z),P=frame(x,y,z,heading)
  for(const a of [-length/2+.2,length/2-.2]){
    o.beam(P(a,-.1,.2),P(a,.43,.21),.05,.05,finish.metal,iron,{h:1})
    o.beam(P(a,-.1,-.2),P(a,.9,-.34),.05,.05,finish.metal,iron,{h:1})
    o.beam(P(a,.41,-.22),P(a,.41,.24),.045,.045,finish.metal,iron,{h:1})
    o.beam(P(a,.63,-.26),P(a,.63,.2),.045,.035,finish.metal,iron,{h:1,snow:1})
  }
  for(const d of [-.16,-.03,.1,.23])o.beam(P(-length/2,.45,d),P(length/2,.45,d),.1,.035,finish.planks,oak,{h:1,snow:1})
  for(const [up,d] of [[.62,-.27],[.76,-.305]])o.beam(P(-length/2,up,d),P(length/2,up,d),.035,.1,finish.planks,oak,{h:1,snow:1})
  cushion(o,(u,v,h)=>P(u,.465+h,.02+v),length*.97,.42,.13,x)
  if(w.nearest(x,z).d<15)w.course?.box({x,z,y},length,.55,.85,heading,'wood')
  stand(k,x,z,1.1)
}
function bin(k,x,z){
  const {fine:o}=k,y=k.ground(x,z)
  revolve(o,[x,z],y,[[.17,-.05],[.2,.05],[.23,.72],[.25,.76],[.22,.78]],10,finish.metal,0x2c3a2d,{h:1,decay:.3})
  revolve(o,[x,z],y,[[.245,.76],[.23,.86],[.13,.93],[.01,.95]],10,finish.snow,snowy,{h:2})
  stand(k,x,z,.4)
}
// A round concrete tub for flowers, asleep under the snow.
function tub(k,x,z,r=.46){
  const {o,w}=k,y=k.ground(x,z)
  revolve(o,[x,z],y,[[r*.86,-.1],[r,.5],[r*1.07,.52],[r*1.07,.62],[r*.9,.62]],14,finish.smooth,0xb9b2a4,{h:1,decay:.4})
  revolve(o,[x,z],y,[[r*1.04,.6],[r,.74],[r*.6,.87],[.02,.92]],14,finish.snow,snowy,{h:2})
  if(w.nearest(x,z).d<15)w.course?.post({x,y:y-.1,z},r*1.05,.9,'concrete')
  stand(k,x,z,r+.2)
}

// The park on Piața Hermann Oberth ---------------------------------------
function park(k,site){
  const {w,o,fine}=k,ring=w.town.park
  if(!ring?.length)return
  // Low iron rails round the lawns, open where a path comes in.
  const n=ring.length
  for(let i=0;i<n;i++){
    const a=ring[i],b=ring[(i+1)%n],l=Math.hypot(b[0]-a[0],b[1]-a[1]),m=Math.max(1,Math.round(l/1.9))
    let was
    for(let j=0;j<=m;j++){
      const x=mix(a[0],b[0],j/m),z=mix(a[1],b[1],j/m)
      if(site.lane(x,z,.5)||w.nearest(x,z).d<w.track.width/2+1.4){was=null;continue}
      const y=k.ground(x,z)
      fine.beam([x,y-.2,z],[x,y+.58,z],.035,.035,finish.metal,iron,{h:1})
      if(was){
        for(const h of [.3,.54])fine.beam([was[0],was[1]+h,was[2]],[x,y+h,z],.026,.026,finish.metal,iron,{h:1,snow:1})
        hard(w,[was[0],was[2]],[x,z],{thick:.05,height:.58,material:'steel'})
      }
      was=[x,y,z]
    }
  }
  // Lamps and benches along the paths across it.
  const r=random(2207)
  for(const {kind,width,points} of w.town.streets){
    if(kind!==1||width>3)continue
    let run=5,turn=1,lit=2
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i],l=Math.hypot(b[0]-a[0],b[1]-a[1])
      if(!within(ring,(a[0]+b[0])/2,(a[1]+b[1])/2)||l<4){run=5;continue}
      for(;run<l;run+=6.5){
        const x=mix(a[0],b[0],run/l),z=mix(a[1],b[1],run/l),ex=(b[0]-a[0])/l,ez=(b[1]-a[1])/l
        turn=-turn;lit++
        const out=(width/2+.75)*turn,q=[x-ez*out,z+ex*out]
        if(!within(ring,...q)||site.lane(...q,.2)||w.standing.some(s=>Math.hypot(s.x-q[0],s.z-q[1])<2.6))continue
        if(lit%3===0)postLamp(k,...q,{height:3.4,reach:12})
        else{
          bench(k,...q,Math.atan2(ez*turn,ex*turn)+Math.PI/2+Math.PI/2)
          if(r()<.5)bin(k,q[0]+ex*1.5,q[1]+ez*1.5)
        }
      }
      run-=l
    }
  }
  fountain(k,292,-996)
}
function fountain(k,x,z){
  const {o,fine}=k,y=k.ground(x,z),stone=0xb9b0a0
  revolve(o,[x,z],y,[[3.3,-.4],[3.3,.44],[3.44,.5],[3.44,.62],[3.06,.62],[3.04,.36]],28,finish.smooth,stone,{h:1,decay:.35})
  revolve(o,[x,z],y,[[3.42,.61],[3.36,.72],[3.14,.71],[3.05,.6]],28,finish.snow,snowy,{h:3})
  revolve(o,[x,z],y,[[3.05,.38],[2.2,.43],[1.1,.52],[.44,.7]],28,finish.snow,snowy,{h:3})
  revolve(o,[x,z],y,[[.5,.3],[.42,.62],[.27,.8],[.2,1.35],[.26,1.6],[.7,1.78],[.98,1.98],[1,2.06],[.9,2.06]],18,finish.smooth,stone,{h:2,decay:.3})
  revolve(o,[x,z],y,[[.99,2.05],[.9,2.17],[.4,2.3],[.16,2.32]],18,finish.snow,snowy,{h:4})
  revolve(o,[x,z],y,[[.16,2.3],[.1,2.5],[.14,2.62],[.3,2.7],[.28,2.76],[.02,2.86]],12,finish.smooth,stone,{h:3})
  const r=random(77)
  for(let i=0;i<26;i++){
    const a=TAU*(i+.6*r())/26,long=.16+.42*r()**2
    prism(fine,[x+.97*Math.cos(a),z+.97*Math.sin(a)],y+1.98-long,.004,y+1.99,.024,5,finish.ice,snowy,{h:4})
  }
  stand(k,x,z,4)
}
// The giant on Piața Cetății has an eight-sided seat round its trunk.
function oldTree(k){
  const [x,z]=[201,-1264],{o}=k,y=k.ground(x,z)
  const flat=(profile,kind,tint,h)=>revolve(o,[x,z],y,profile,8,kind,tint,{h,turn:TAU/16})
  flat([[.98,-.1],[.98,.36]],finish.planks,shade(oak,.6),1)
  flat([[1.46,.4],[1.46,.47],[.9,.47]],finish.planks,oak,1)
  flat([[1.45,.46],[1.42,.57],[1.2,.62],[.98,.56],[.9,.46]],finish.snow,snowy,3)
  stand(k,x,z,.4)
}
// A row of steel tubs keeps cars off the middle of Piața Cetății.
function planters(k){
  const {o,w,track}=k,steel=0x3e464d
  for(let s=3157;s<3184;s+=4.4){
    const p=point(track.sample(s),-(track.width/2+3.1)),y=k.ground(p.x,p.z)
    if(w.standing.some(q=>Math.hypot(q.x-p.x,q.z-p.z)<q.r+.8))continue
    revolve(o,[p.x,p.z],y,[[.5,-.1],[.52,.62],[.545,.63],[.545,.68],[.5,.68]],18,finish.smooth,steel,{h:1,decay:.15})
    revolve(o,[p.x,p.z],y,[[.53,.67],[.5,.8],[.3,.94],[.02,.98]],18,finish.snow,snowy,{h:2})
    w.course?.post({x:p.x,y:y-.1,z:p.z},.55,.95,'steel')
    stand(k,p.x,p.z,.7)
  }
}

// Bronze heads on stone plinths: Hermann Oberth, who went to school here,
// and Vlad Țepeș beside the monastery church.
function statues(k){
  for(const [x,z,turn,hat] of [[264.4,-1036.6],[270,-1242,2.4,true]]){
    const near=k.w.nearest(x,z)
    bust(k,x,z,turn??Math.atan2(-near.dx,near.dz),hat)
  }
}
// Each row: height, half width, depth in front and behind.
const chest=[[0,.12,.098,.066],[.01,.15,.112,.08],[.06,.2,.128,.094],[.12,.238,.134,.104],[.185,.252,.128,.105],[.228,.246,.112,.1],[.256,.218,.098,.094],[.282,.17,.088,.09],[.306,.122,.079,.085],[.33,.086,.071,.078],[.36,.07,.067,.074],[.42,.067,.066,.072]]
const skull=[[.405,.03,.062,.03],[.415,.052,.098,.055],[.445,.066,.106,.074],[.475,.073,.104,.086],[.505,.077,.1,.093],[.535,.08,.099,.098],[.565,.082,.102,.102],[.60,.082,.103,.104],[.635,.077,.095,.101],[.665,.062,.077,.085],[.688,.038,.046,.053],[.697,.008,.01,.012]]
const cap=[[.60,.090,.112,.112],[.605,.096,.118,.118],[.665,.099,.121,.121],[.67,.088,.108,.110],[.73,.078,.095,.1],[.765,.05,.06,.066],[.775,.01,.012,.012]]
function bust(k,x,z,heading,hat){
  const {o,w}=k,y=k.ground(x,z),stone=0xaaa499,bronze=0x71674f,size=1.36,at=1.6
  const block=(a,b,h0,h1,kind,tint,snow=0)=>o.block([x,y+h0,z],a,h1-h0,b,heading,kind,tint,{h:2,decay:.2,snow})
  block(1,1,-.3,.16,finish.smooth,shade(stone,.9),1)
  block(.6,.6,.16,1.48,finish.smooth,stone)
  block(.72,.72,1.48,1.6,finish.smooth,stone,.7)
  const c=Math.cos(heading),s=Math.sin(heading),n=28
  // Angles run from the face to the back of the head and round again.
  const press=(rows,kind,tint,{face=0,grow=0,lift=0}={})=>{
    const list=rows.map(([h,wide,front,back])=>Array.from({length:n+1},(_,i)=>{
      const a=TAU*i/n,near=Math.abs(a>Math.PI?a-TAU:a),bump=(at,reach)=>Math.max(0,1-((h-at)/reach)**2)
      // Shoulders are squarer than an egg. The head and neck are not.
      const square=h<.3&&!face?1+.16*Math.sin(2*a)**2:1
      let deep=Math.cos(a)*(Math.cos(a)>0?front:back)*square
      // The lapels of a coat meet in a point low on the chest.
      if(h<.3&&h>.05&&!face&&near<.9)deep+=.011*Math.max(0,1-Math.abs(near-.18-(h-.06)*2.4)/.2)
      // Nose, brows, sunken eyes, moustache and chin.
      if(face)deep+=face*Math.max(0,1-(near/.3)**2)*(.034*bump(.515,.035)+.016*bump(.545,.04)+.011*bump(.425,.03))
        +face*Math.max(0,1-((near-.36)/.3)**2)*(.011*bump(.575,.022)-.013*bump(.54,.022)+.012*bump(.478,.018))
      const u=(Math.sin(a)*wide*square+Math.sign(Math.sin(a))*grow*Math.abs(Math.sin(a)))*size,v=-(deep+Math.sign(deep)*grow*Math.abs(Math.cos(a)))*size
      return [x+c*u-s*v,y+at+(h+lift)*size,z+s*u+c*v]
    }))
    const mid=rows.reduce((q,r)=>q+r[0],0)/rows.length
    o.sheet(list,p=>[p[0]-x,(p[1]-y-at-mid*size)*.7,p[2]-z],kind,tint,{h:3,closed:true,at:[x,z],skin:(i,j)=>[j*.05,i*.05]})
  }
  press(chest,finish.metal,bronze)
  press(skull,finish.metal,bronze,{face:1})
  if(hat)press(cap,finish.metal,shade(bronze,.8))
  press((hat?cap.slice(3):skull.slice(-4)),finish.snow,snowy,{grow:.004,lift:.014})
  press([[.222,.243,.09,.08],[.256,.214,.082,.078],[.282,.166,.07,.072],[.31,.108,.05,.06]],finish.snow,snowy,{grow:.002,lift:.012})
  if(w.nearest(x,z).d<15)w.course?.box({x,z,y:y-.2},.62,.62,2.5,heading,'stone')
  stand(k,x,z,.8)
}

// Split logs against the end walls of the houses, under a strip of tin.
function firewood(k){
  const {w,track,o,fine}=k
  let last=0
  for(const h of w.houses){
    if(h.s<860||h.s>3010||h.d>17||h.style.garage||!h.walls||h.s-last<46&&h.s>last)continue
    const f=track.sample(h.s),r=random(h.b.id%99989)
    if(r()>.62)continue
    let best
    for(const {wall} of h.walls){
      // An end wall that a driver sees on the way in.
      if(wall.length<4||wall.nx*Math.sin(f.heading)-wall.nz*Math.cos(f.heading)>-.6)continue
      for(const u of [2,wall.length-2]){
        const p=wall.at(u,0,.35),d=w.nearest(p[0],p[2]).d
        if(!best||d<best.d)best={wall,u,d}
      }
    }
    if(!best||best.d<6||best.d>15)continue
    last=h.s
    const {wall,u}=best,long=2.1+1.4*r(),rows=6+Math.floor(3*r()),deep=.42,y=Math.min(wall.ground(clamp(u-long/2,0,wall.length)),wall.ground(clamp(u+long/2,0,wall.length)))
    const P=(a,b,d)=>wall.at(u+a,y+b,.06+d),facing=[wall.nx,0,wall.nz],tall=rows*.145
    for(let j=0;j<rows;j++)for(let i=0;i<long/.165;i++){
      const a=-long/2+(i+.5+(j%2?.5:0))*.165,b=.07+j*.142,q=.068+.02*r(),d=deep+.05*r(),turn=TAU*r(),sides=r()<.5?4:6
      if(a>long/2)continue
      const face=Array.from({length:sides},(_,m)=>{const t=turn+TAU*m/sides;return P(a+q*Math.cos(t),b+q*Math.sin(t),d)})
      fine.face(face,facing,face.map((_,m)=>[.5+.4*Math.cos(TAU*m/sides)*q*8,i+.4*Math.sin(TAU*m/sides)*q*8]),finish.smooth,shade([0xc79a64,0xb88650,0xd2ab78,0xa87646][Math.floor(4*r())],.9+.2*r()),{h:b+.3,decay:.5})
    }
    const back=[[-long/2,-.3],[long/2+.08,-.3],[long/2+.08,tall],[-long/2,tall]].map(([a,b])=>P(a,b,deep-.015))
    o.face(back,facing,[[0,0],[long,0],[long,tall],[0,tall]],finish.planks,0x33271b,{h:.6,decay:.4})
    for(const e of [-1,1]){
      const a=e*(long/2+(e>0?.08:0)),side=[P(a,-.3,0),P(a,-.3,deep),P(a,tall,deep),P(a,tall,0)]
      o.face(side,[wall.ex*e,0,wall.ez*e],[[0,0],[deep,0],[deep,tall],[0,tall]],finish.planks,0x5d452d,{h:.6})
      fine.beam(P(a+e*.05,-.2,deep-.05),P(a+e*.05,tall+.1,deep-.05),.07,.07,finish.planks,0x6b5135,{h:1})
    }
    const tin=[P(-long/2-.15,tall+.05,deep+.16),P(long/2+.22,tall+.05,deep+.16),P(long/2+.22,tall+.2,0),P(-long/2-.15,tall+.2,0)]
    o.face(tin,[wall.nx*.3,.95,wall.nz*.3],[[0,0],[long,0],[long,.6],[0,.6]],finish.metal,0x74787a,{h:2,snow:1})
    cushion(o,(a,v,b)=>P(a+.04,tall+.125-.26*v+b,(deep+.16)*(.5+v)),long+.32,deep+.2,.17,h.s)
    hard(w,...[-long/2,long/2+.08].map(a=>{const p=P(a,0,deep);return [p[0],p[2]]}),{thick:deep,height:tall,material:'wood'})
  }
}

// A broken piece of hard snow with flat faces.
const corners=(()=>{const g=(1+Math.sqrt(5))/2,l=Math.hypot(1,g);return [[-1,g,0],[1,g,0],[-1,-g,0],[1,-g,0],[0,-1,g],[0,1,g],[0,-1,-g],[0,1,-g],[g,0,-1],[g,0,1],[-g,0,-1],[-g,0,1]].map(p=>p.map(v=>v/l))})()
const facesOf=[[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]]
function clod(o,[x,y,z],size,tint,r){
  const turn=r()*TAU,c=Math.cos(turn),s=Math.sin(turn),long=1+.7*r(),flat=.6+.35*r()
  const p=corners.map(([a,b,d])=>{
    const g=size*(.72+.5*r()),u=a*g*long,v=d*g
    return [x+c*u-s*v,y+b*g*flat,z+s*u+c*v]
  })
  for(const f of facesOf){
    const [a,b,d]=f.map(i=>p[i]),u=b.map((v,i)=>v-a[i]),v=d.map((q,i)=>q-a[i])
    let n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]
    const l=Math.hypot(...n)||1,mid=[0,1,2].map(i=>(a[i]+b[i]+d[i])/3-[x,y,z][i]),out=n[0]*mid[0]+n[1]*mid[1]+n[2]*mid[2]<0?-1:1
    n=n.map(q=>q*out/l)
    o.face([a,b,d],n,[[a[0],a[2]],[b[0],b[2]],[d[0],d[2]]],finish.snow,tint,{h:.5,at:[x,z]})
  }
}
// What the plough pushed out of the way: a long, lumpy ridge with hard clods
// that broke off and rolled down its sides.
function heap(k,x,z,r,h,seed){
  const {o,fine,w}=k,near=w.nearest(x,z),turn=Math.atan2(near.dx,-near.dz),c=Math.cos(turn),s=Math.sin(turn)
  const sides=26,rings=10,base=k.ground(x,z),lie=random(Math.round(seed*97)+3)
  // Out from the middle by q and round by a, stretched along the road.
  const spot=(q,a)=>{
    const lump=.90+.30*(noise(seed+1.3*Math.cos(a),seed+7+1.3*Math.sin(a))-.5)
    const u=1.32*r*q*lump*Math.cos(a),v=.82*r*q*lump*Math.sin(a)
    const px=x+c*u-s*v,pz=z+s*u+c*v,up=Math.max(0,1-q**2.7)**.8
    const broken=.95*(noise(px*1.5+seed,pz*1.5)-.5)+.42*(noise(px*3.7,pz*3.7+seed)-.5)+.24*(noise(px*8.3+seed,pz*8.3)-.5)
    const floor=k.ground(px,pz)
    return [px,floor*(1-up)+base*up+h*Math.max(-.12,up*(.72+broken)+(q>.96?-.14:0)+.12*broken),pz]
  }
  const rows=Array.from({length:rings+1},(_,i)=>Array.from({length:sides+1},(_,j)=>spot(1.05*(1-i/rings)+.004,TAU*(j%sides)/sides)))
  o.sheet(rows,p=>[p[0]-x,.7*h,p[2]-z],finish.snow,0xe6e4e2,{h:.9,closed:true,at:[x,z],skin:(i,j)=>[j*r*TAU/sides,i*.22]})
  for(let i=0,n=9+Math.round(9*r);i<n;i++){
    const q=.7+.62*lie(),[px,py,pz]=spot(Math.min(1,q),TAU*lie()),size=.035+.11*lie()**2
    const out=Math.max(0,q-1)*1.6,ax=px+(px-x)*out,az=pz+(pz-z)*out,ay=out?k.ground(ax,az):py
    clod(fine,[ax,ay+size*.45,az],size,[0xdedcd8,0xc4bfb7,0xaba49a][Math.floor(lie()*3)],lie)
  }
  if(near.d<15)w.course?.post({x,y:base-.2,z},r*.72,h*.8,'earth')
  stand(k,x,z,r)
}
function ploughed(k,site){
  const {w,track}=k,half=track.width/2,r=random(6187)
  for(let s=1830;s<track.length+165;s+=s<3000?41:17)for(const side of [-1,1]){
    if(r()<.42)continue
    const size=.75+.95*r(),height=.45+.55*r(),room=track.room(s,side)
    if(room<half+2.2+size||track.passages.some(p=>s>p.from-12&&s<p.to+9))continue
    const d=side*Math.min(room-size-.35,half+1.75+size+2.6*r()),p=point(track.sample(s),d)
    if(w.nearest(p.x,p.z).d<half+1.45+size*.9||!site.open(p.x,p.z,size+.55)||site.lane(p.x,p.z,s<3400?.2:-1.2))continue
    if(w.standing.some(q=>Math.hypot(q.x-p.x,q.z-p.z)<q.r+size+.5))continue
    heap(k,p.x,p.z,size,height,s*.37+side)
  }
  // Tubs line the pavement of the main street.
  for(let s=3500;s<track.length+40;s+=31)for(const side of [-1,1]){
    const room=track.room(s,side)
    if(room<half+3)continue
    const p=point(track.sample(s+7*r()),side*Math.min(room-1.5,half+2.5))
    if(site.open(p.x,p.z,.9)&&w.nearest(p.x,p.z).d>half+1.7&&!w.standing.some(q=>Math.hypot(q.x-p.x,q.z-p.z)<q.r+1.2))tub(k,p.x,p.z)
  }
}

// Where a stream passes under the street, a low wall guards each side.
function culverts(k){
  const {w,track}=k,half=track.width/2
  const meets=(a,b,c,d)=>{
    const o=(p,q,r)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0])
    return o(a,b,c)*o(a,b,d)<0&&o(c,d,a)*o(c,d,b)<0
  }
  const road=[]
  for(let s=1790;s<track.length+4;s+=4){
    const p=track.sample(s)
    road.push([p.x,p.z])
  }
  for(const {points} of w.town.streams)for(let i=1;i<points.length;i++){
    const [a,b]=[points[i-1],points[i]]
    for(let n=1;n<road.length;n++){
      if(!meets(a,b,road[n-1],road[n]))continue
      const s=1786+4*n
      for(const side of [-1,1]){
        const line=[]
        for(let t=-3.6;t<=5.6;t+=1.15){const v=point(track.sample(s+t),side*(half+1.55));line.push([v.x,v.z])}
        wallRun(k,side<0?line:line.reverse(),{height:.82,thick:.34,kind:finish.rubble,tint:0xc4bcae,cope:'flat',decay:.4,snow:.2})
      }
    }
  }
}
