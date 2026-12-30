// Sculpts the Sphinx and Babele and writes them as meshes.
//   node tools/hillclimbs/rocks.mjs [coarser, such as 2]
// The shapes are solids described in metres, traced by eye from photographs
// (links in public/topography/credits.txt). Each rock has its own frame: u to
// the right as the usual photograph shows it, v up, t towards the viewer.
import {writeFileSync} from 'node:fs'
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads'

const clamp=(x,a=0,b=1)=>x<a?a:x>b?b:x,mix=(a,b,t)=>a+(b-a)*t
const smooth=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)}
const hash=(x,y,z)=>{let h=Math.imul(x,374761393)^Math.imul(y,668265263)^Math.imul(z,1274126177);h=Math.imul(h^(h>>>13),1103515245);return((h^(h>>>16))>>>0)/4294967296}
function noise(x,y,z){
  const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z);x-=i;y-=j;z-=k
  x=x*x*(3-2*x);y=y*y*(3-2*y);z=z*z*(3-2*z)
  const f=(a,b)=>mix(hash(i,j+a,k+b),hash(i+1,j+a,k+b),x)
  return mix(mix(f(0,0),f(1,0),y),mix(f(0,1),f(1,1),y),z)
}
// Smooth union and cut.
const join=(a,b,k)=>{const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k*.25}
const cut=(a,b,k)=>-join(-a,b,k)
const ball=(p,c,r,round=1)=>{
  const x=(p[0]-c[0])/r[0],y=(p[1]-c[1])/r[1],z=(p[2]-c[2])/r[2],n=2/round
  return ((Math.abs(x)**n+Math.abs(y)**n+Math.abs(z)**n)**(1/n)-1)*Math.min(...r)
}
// A slab that leans by "tilt" along u and "roll" along t.
function slab(p,c,r,tilt=0,roll=0,round=.45){
  let x=p[0]-c[0],y=p[1]-c[1],z=p[2]-c[2]
  const a=Math.cos(tilt),b=Math.sin(tilt);[x,y]=[x*a+y*b,y*a-x*b]
  const e=Math.cos(roll),f=Math.sin(roll);[z,y]=[z*e+y*f,y*e-z*f]
  const n=2/.62,k=(Math.abs(x/r[0])**n+Math.abs(z/r[2])**n)**(1/n)
  // Thin towards the rim.
  const thick=r[1]*(1-round*clamp(k)**3),side=(k-1)*Math.min(r[0],r[2]),flat=Math.abs(y)-thick
  return side>0&&flat>0?Math.hypot(side,flat):Math.max(side,flat)
}
// A loose block: broken along flat faces, its edges worn.
function block(p,c,r,seed){
  const away=Math.hypot(p[0]-c[0],p[1]-c[1],p[2]-c[2])-Math.max(...r)
  if(away>.5)return away
  const x=(p[0]-c[0])/r[0],y=(p[1]-c[1])/r[1],z=(p[2]-c[2])/r[2]
  let far=-1
  for(let i=0;i<13;i++){
    const up=2*(i+.5)/13-1+.3*(hash(i,seed,5)-.5),a=i*2.39996+1.3*hash(i,seed,6),l=Math.sqrt(Math.max(0,1-up*up))
    far=join(far*-1,-(x*Math.cos(a)*l+y*up+z*Math.sin(a)*l-(.72+.24*hash(i,seed,7))),.10)*-1
  }
  return far*Math.min(...r)-.05*(noise(p[0]*2.3+seed,p[1]*2.3,p[2]*2.3)-.5)-.035*(noise(p[0]*6,p[1]*6,p[2]*6)-.5)
}
// Joints: thin winding cracks where a slow noise crosses its middle value.
const joints=(a,b,c,wide)=>Math.exp(-(((noise(a,b,c)-.5)/wide)**2))
// Values given at some heights, joined by a monotone curve.
function curve(list){
  return v=>{
    if(v<=list[0][0])return list[0][1]
    let i=1
    while(i<list.length-1&&v>list[i][0])i++
    const [a,b]=[list[i-1],list[i]]
    if(v>=b[0])return b[1]
    const slope=(p,q)=>(q[1]-p[1])/(q[0]-p[0]),m=slope(a,b)
    const l=i>1?slope(list[i-2],a):m,r=i<list.length-1?slope(b,list[i+1]):m
    const blend=(p,q)=>p*q<=0?0:2*p*q/(p+q),h=b[0]-a[0],t=(v-a[0])/h
    const ta=blend(l,m)*h,tb=blend(m,r)*h
    return a[1]*(2*t**3-3*t*t+1)+ta*(t**3-2*t*t+t)+b[1]*(3*t*t-2*t**3)+tb*(t**3-t*t)
  }
}
// A solid given by its outline: at each height from "front" to "back" along u,
// "half" deep to both sides of the middle line.
function outline({front,back,half,mid=()=>0,low,high,round=2.5}){
  return p=>{
    const [u,v,t]=p,y=clamp(v,low,high),a=(back(y)-front(y))/2,c=(back(y)+front(y))/2,b=half(y)
    const k=(Math.abs((u-c)/a)**round+Math.abs((t-mid(y))/b)**round)**(1/round)
    const side=(k-1)*Math.min(a,b)*.92,over=Math.max(v-high,low-v)
    return side>0&&over>0?Math.hypot(side,over):Math.max(side,over)
  }
}
// Beds of sandstone and conglomerate weather back by different amounts. The
// soft ones leave dark grooves.
function beds(s,seed,size){
  const k=Math.floor(s/size),f=s/size-k
  const a=hash(k,seed,1),b=hash(k+1,seed,1),edge=.18
  const face=f>1-edge?mix(a,(a+b)/2,smooth(1-edge,1,f)):f<edge?mix((a+hash(k-1,seed,1))/2,a,smooth(0,edge,f)):a
  const groove=hash(k,seed,2)>.58?Math.exp(-(((f-.02)/.10)**2)):0
  return face-.5-.55*groove
}
const weather=(p,s,{coarse=.13,fine=.05,seed=1,soft=1}={})=>{
  const [u,v,t]=p,w=noise(u*.55+seed,v*.4,t*.55)
  // No bed runs all the way round. Each one thins out and starts again.
  const lens=.10+1.5*smooth(.40,.78,noise(u*.55+7,v*1.5,t*.55+seed)),bent=s+.85*(noise(u*.17+seed,v*.12,t*.17)-.5)
  return -coarse*soft*lens*beds(bent+.22*(w-.5),seed,.43)-fine*soft*(.3+lens*.7)*beds(bent+.2*(noise(u*1.3,v,t*1.3)-.5),seed+9,.135)
    -.22*(noise(u*.75,v*.9,t*.75+seed)-.5)-.10*(noise(u*1.9,v*2.6,t*1.9+seed)-.5)-.05*(noise(u*4.3,v*6.1,t*4.3)-.5)
}

// ---- The Sphinx. Its face looks to the left, 8 m from the ledge to the cap.
const head=outline({low:1.42,high:7.86,round:3.0,
  front:curve([[1.42,1.75],[1.6,1.05],[1.75,.58],[1.95,.38],[2.25,.31],[2.52,.27],[2.68,.36],[2.86,.17],[3.02,.10],[3.18,.13],[3.3,.27],[3.44,.10],[3.62,.02],
    [3.85,.05],[4.0,.19],[4.16,.13],[4.45,.01],[4.8,-.03],[5.05,.07],[5.25,.26],[5.6,.33],[5.95,.24],[6.15,.10],[6.38,.17],[6.6,.44],[6.9,.83],[7.15,1.2],[7.4,1.42],[7.86,1.52]]),
  back:curve([[1.42,7.0],[2.2,7.1],[3.2,7.08],[3.9,6.92],[4.6,6.7],[5.3,6.42],[5.95,6.1],[6.22,5.85],[6.4,5.25],[6.8,5.02],[7.05,4.86],[7.3,4.45],[7.55,3.7],[7.86,2.7]]),
  half:curve([[1.42,2.0],[1.9,2.5],[2.8,2.75],[4,2.8],[5,2.62],[5.9,2.28],[6.6,1.86],[7.2,1.5],[7.86,1.15]]),
  mid:curve([[1.4,0],[7.9,-.12]])})
const trunk=outline({low:-1.2,high:2.75,round:2.3,
  front:curve([[-1.2,1.2],[0,2.3],[.7,2.85],[1.35,2.95],[1.6,4.4],[2.0,6.0],[2.4,7.1],[2.75,7.7]]),
  back:curve([[-1.2,13.4],[-.3,12.6],[.3,11.9],[.9,11.35],[1.3,11.0],[1.7,10.6],[2.05,9.8],[2.4,9.2],[2.75,8.5]]),
  half:curve([[-1.2,4.3],[0,3.6],[.9,3.15],[1.6,2.8],[2.3,2.2],[2.75,1.5]])})
function sphinx(p){
  const [u,v,t]=p,s=v+.075*(u-3)+.03*t
  // Head.
  // The features of the face stay clear of the weathering.
  const face=smooth(.2,2.2,u)
  let a=head(p)+weather(p,s,{coarse:.03+.045*face,fine:.018+.017*face,seed:3})*(.55+.45*face)
  // Eyes in the shade of the brow, one on each side of the bridge of the nose.
  a=cut(a,ball(p,[.68,5.50,1.72],[.50,.66,.86]),.12)
  a=cut(a,ball(p,[.30,5.60,-1.5],[.62,.62,.66]),.16)
  // The small hole beside the nose, and the long joint behind the cheek.
  a=cut(a,ball(p,[.10,4.22,1.35],[.26,.17,.34]),.08)
  a=cut(a,ball(p,[2.55,2.35,2.62],[.10,.95,.50]),.10)
  // Shade under the chin and where the head sits on the body.
  a=cut(a,ball(p,[4.4,1.52,2.65],[2.3,.17,.95]),.12)
  // Flat stone on the crown, leaning back.
  let d=join(a,slab(p,[3.02,7.70,0],[1.62,.21,1.42],-.265,.03)+.35*weather(p,s,{seed:5}),.07)
  // Neck: a rounded stone below the chin.
  d=join(d,ball(p,[2.05,.55,.35],[1.15,.78,1.65],.72)+.6*weather(p,s,{seed:6}),.18)
  // Body: beds that run down towards the back, with open joints.
  const run=v+.27*(u-6)-.10*t+.35*Math.sin(u*.55+.7)
  let body=trunk(p)+weather(p,run,{coarse:.17,fine:.06,seed:11})
  body=cut(body,slab(p,[6.4,1.12,2.9],[1.7,.11,1.0],-.16),.1)
  body=cut(body,slab(p,[4.6,.62,3.3],[1.5,.10,.8],-.05),.1)
  body=cut(body,slab(p,[8.8,.72,3.2],[1.9,.09,.9],-.24),.1)
  d=join(d,body,.16)
  // The two shoulders behind the head.
  let back=join(ball(p,[7.62,4.35,-.35],[.92,1.28,1.45],.74),ball(p,[7.95,3.15,-.2],[1.18,1.0,1.75],.72),.35)
  back=cut(back,ball(p,[7.0,3.9,.95],[.16,1.1,.8]),.2)
  d=join(d,back+weather(p,s,{coarse:.085,fine:.035,seed:17}),.12)
  // Single blocks: on the back, on the ledge and at the foot of the neck.
  const loose=[[[9.25,2.62,.75],[.78,.52,.68]],[[6.55,2.10,2.35],[.50,.36,.5]],[[5.05,.28,3.75],[1.30,.34,.8]],[[7.0,.70,3.5],[.95,.44,.75]],
    [[-.55,.35,.5],[1.0,1.05,.95]],[[-1.25,-.1,1.45],[.6,.5,.55]],[[-3.6,-.1,-1.4],[2.2,.85,1.9]],[[-3.3,.58,-1.6],[2.3,.30,1.8]],[[13.9,-.45,-1.2],[1.05,1.1,1.0]],
    [[10.9,1.62,-.9],[1.2,.5,1.5]],[[15.2,-1.45,2.4],[.95,.7,.9]],[[1.2,-1.05,8.3],[.5,.36,.45]],[[-5.6,-1.35,.9],[1.3,.8,1.1]],[[-4.3,-1.35,3.4],[.8,.5,.7]]]
  loose.forEach(([c,r],i)=>{d=join(d,block(p,c,r,31+i),.05)})
  // The smooth ledge below, with long flowing joints.
  const reach=ball(p,[4.7,-3.05,.9],[11.4,3.15,9.6],1)
  const flow=v*1.15+.14*u+.34*Math.sin(u*.33+t*.28)+.20*t
  const ledge=reach+.07*joints(flow*.8,u*.16,t*.16,.045)*smooth(.35,.6,noise(u*.3+9,2,t*.3))+.05*joints(flow*1.9+4,u*.24,t*.2,.06)+.16*(noise(u*.42,v,t*.42)-.5)+.05*(noise(u*1.6,v*2,t*1.6)-.5)-.06*beds(flow+.3*noise(u*.35,2,t*.35),31,.37)*smooth(.25,.6,noise(u*.5+3,1,t*.5))
  return join(d,ledge,.28)
}

// ---- Babele. Two large mushrooms on one ledge, seen from the west.
const stemA=outline({low:-1.5,high:3.0,round:2.3,
  front:curve([[-1.5,-4.5],[-.6,-4.0],[0,-3.72],[.5,-3.42],[1.1,-3.24],[1.7,-3.16],[2.2,-3.28],[2.6,-3.6],[3.0,-3.95]]),
  back:curve([[-1.5,.4],[-.6,-.05],[0,-.2],[.6,-.36],[1.3,-.42],[1.9,-.44],[2.4,-.36],[3.0,-.22]]),
  half:curve([[-1.5,2.2],[-.6,1.75],[.3,1.45],[1.2,1.22],[1.9,1.2],[2.5,1.4],[3.0,1.65]])})
const stemB=outline({low:-1.5,high:4.35,round:2.4,
  front:curve([[-1.5,-.5],[-.6,-.12],[0,-.02],[.6,.02],[1.1,-.06],[1.55,.02],[1.95,-.13],[2.25,-.02],[2.7,.12],[2.95,.36],[3.3,.52],[4.35,.60]]),
  back:curve([[-1.5,4.0],[-.6,3.55],[0,3.35],[.6,3.18],[1.5,3.02],[2.4,2.92],[3.2,2.9],[3.8,3.02],[4.35,3.3]]),
  half:curve([[-1.5,2.0],[-.6,1.7],[.5,1.5],[1.6,1.42],[2.6,1.3],[3.4,1.16],[4.35,1.2]])})
function babele(p){
  const [u,v,t]=p,s=v-.05*u+.05*t
  let a=stemA(p)+weather(p,s,{coarse:.075,fine:.04,seed:41})
  // The hollow below the cap on the side of the viewer.
  a=cut(a,ball(p,[-1.35,2.25,1.75],[.95,.72,.62]),.3)
  // Its cap is broad and rounded, thick at the left and flat on top.
  let cap=join(slab(p,[-2.15,3.22,.05],[1.95,.40,1.80],-.03,.05,.55),ball(p,[-2.7,2.98,-.1],[1.55,.62,1.55],.8),.3)
  cap=join(cap,ball(p,[-.62,2.55,-.55],[.78,.26,.8],.7),.12)
  let d=join(a,cap+.75*weather(p,s*.8,{coarse:.10,fine:.03,seed:43}),.14)
  let b=stemB(p)+weather(p,s,{coarse:.12,fine:.045,seed:47})
  b=cut(b,ball(p,[.55,3.05,1.35],[.7,.10,.6]),.08)
  // A long thin slab leans up and far out over the right side.
  let top=slab(p,[2.32,4.52,.05],[2.18,.36,1.42],.235,-.05,.62)
  top=join(top,ball(p,[3.45,3.82,-.45],[.55,.30,.62],.7),.08)
  d=join(d,join(b,top+.55*weather(p,s,{coarse:.07,fine:.025,seed:51}),.12),.1)
  // The third one, stubby and joined to the back of the first.
  let c=outlineC(p)+weather(p,s,{coarse:.12,fine:.05,seed:57})
  c=join(c,slab(p,[-2.4,2.42,-3.55],[1.5,.34,1.35],.10,.12,.6)+.6*weather(p,s,{coarse:.08,fine:.03,seed:59}),.12)
  d=join(d,c,.16)
  // The table of rock to the right, and the ledge that carries all of them.
  const table=ball(p,[3.55,-.52,.65],[2.75,.62,1.95],.42)+weather(p,v+.04*u,{coarse:.16,fine:.05,seed:61})
  d=join(d,table,.1)
  const ledge=ball(p,[.4,-4.05,-.3],[7.8,3.05,7.0],.80)
  const flow=v*1.2+.10*u-.06*t+.22*Math.sin(u*.5+t*.4)
  d=join(d,ledge+.09*joints(flow*.9,u*.2,t*.2,.05)+.07*joints(flow*2.1+7,u*.3,t*.24,.05)+.12*(noise(u*.5,v,t*.5)-.5)-.11*beds(flow+.5*noise(u*.4,3,t*.4),67,.46)*smooth(.25,.65,noise(u*.45,1,t*.45+4))-.028*beds(flow*1.1,71,.13)+.30*(noise(u*.33+5,v*.5,t*.33)-.5),.22)
  return d
}
const outlineC=outline({low:-.6,high:2.3,round:2.2,mid:()=>-3.5,
  front:curve([[-.6,-3.9],[.4,-3.4],[1.2,-3.2],[2.3,-3.4]]),back:curve([[-.6,-1.0],[.4,-1.4],[1.2,-1.55],[2.3,-1.35]]),half:curve([[-.6,1.4],[.6,1.05],[1.4,.95],[2.3,1.15]])})
// The pale limestone blocks that lie on the ledge of Babele.
function pale(p){
  const [u,v,t]=p,rough=.10*(noise(u*1.6,v*1.6,t*1.6)-.5)+.05*(noise(u*5,v*5,t*5)-.5)
  let d=ball(p,[-.95,-.42,2.95],[1.28,.90,1.02],.70)
  d=cut(d,slab(p,[-.80,.35,3.2],[.05,.7,1.0],.25),.06)
  d=Math.min(d,ball(p,[3.75,.16,.45],[1.05,.36,.75],.72),block(p,[-3.6,-1.0,2.6],[.62,.42,.5],3),block(p,[-2.9,-1.35,3.7],[.5,.34,.46],4))
  return d+rough
}

// ---- Meshing: one vertex per cell that the surface passes through.
const size=([lo,hi],h)=>lo.map((a,i)=>Math.ceil((hi[i]-a)/h)+1)
const B=6
// Look at every sixth point first. Fill in the rest only near the surface.
function measure(solid,[lo,hi],h,field,from,to){
  const n=size([lo,hi],h),at=(i,j,k)=>(k*n[1]+j)*n[0]+i,point=(i,j,k)=>[lo[0]+i*h,lo[1]+j*h,lo[2]+k*h]
  for(let k=from;k<to;k+=B)for(let j=0;j<n[1];j+=B)for(let i=0;i<n[0];i+=B){
    const c=solid(point(i+B/2,j+B/2,k+B/2)),near=Math.abs(c)<B*h*.87+.6
    for(let q=k;q<Math.min(k+B,n[2]);q++)for(let r=j;r<Math.min(j+B,n[1]);r++)for(let m=i;m<Math.min(i+B,n[0]);m++)
      field[at(m,r,q)]=near?solid(point(m,r,q)):c
  }
}
function mesh(field,[lo,hi],h){
  const n=size([lo,hi],h),at=(i,j,k)=>(k*n[1]+j)*n[0]+i
  const ids=new Int32Array(field.length).fill(-1),pos=[],faces=[]
  const corners=[[0,0,0],[1,0,0],[0,1,0],[1,1,0],[0,0,1],[1,0,1],[0,1,1],[1,1,1]],edges=[[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]]
  for(let k=0;k<n[2]-1;k++)for(let j=0;j<n[1]-1;j++)for(let i=0;i<n[0]-1;i++){
    const f=corners.map(([a,b,c])=>field[at(i+a,j+b,k+c)])
    let sum=[0,0,0],m=0
    for(const [a,b] of edges)if(f[a]<0!==f[b]<0){
      const t=f[a]/(f[a]-f[b]);m++
      for(let q=0;q<3;q++)sum[q]+=mix(corners[a][q],corners[b][q],t)
    }
    if(!m)continue
    ids[at(i,j,k)]=pos.length
    pos.push([lo[0]+(i+sum[0]/m)*h,lo[1]+(j+sum[1]/m)*h,lo[2]+(k+sum[2]/m)*h])
  }
  const quad=(a,b,c,d,flip)=>{
    if(Math.min(a,b,c,d)<0)return
    if(flip)[b,d]=[d,b]
    const D=(p,q)=>Math.hypot(pos[p][0]-pos[q][0],pos[p][1]-pos[q][1],pos[p][2]-pos[q][2])
    D(a,c)<D(b,d)?faces.push([a,b,c],[a,c,d]):faces.push([b,c,d],[b,d,a])
  }
  for(let k=1;k<n[2]-1;k++)for(let j=1;j<n[1]-1;j++)for(let i=1;i<n[0]-1;i++){
    const here=field[at(i,j,k)]<0
    if(here!==field[at(i+1,j,k)]<0)quad(ids[at(i,j-1,k-1)],ids[at(i,j,k-1)],ids[at(i,j,k)],ids[at(i,j-1,k)],!here)
    if(here!==field[at(i,j+1,k)]<0)quad(ids[at(i-1,j,k-1)],ids[at(i-1,j,k)],ids[at(i,j,k)],ids[at(i,j,k-1)],!here)
    if(here!==field[at(i,j,k+1)]<0)quad(ids[at(i-1,j-1,k)],ids[at(i,j-1,k)],ids[at(i,j,k)],ids[at(i-1,j,k)],!here)
  }
  return {pos,faces}
}
// Drop what lies under the ground.
function trim({pos,faces},floor){
  const keep=faces.filter(f=>f.some(k=>pos[k][1]>floor(pos[k][0],pos[k][2])-.35))
  const used=new Map(),out=[],index=[]
  for(const f of keep)for(const k of f){if(!used.has(k)){used.set(k,out.length);out.push(pos[k])}index.push(used.get(k))}
  return {pos:out,index}
}
// Which way each point faces, and its share of the sky and the bright ground.
const rays=[]
for(let i=0;i<24;i++){const y=(i+.5)/24,a=i*2.39996,r=Math.sqrt(1-y*y);rays.push([Math.cos(a)*r,y,Math.sin(a)*r])}
function light(solid,points){
  const e=.045
  return points.map(p=>{
    const g=[0,1,2].map(q=>{const a=[...p],b=[...p];a[q]+=e;b[q]-=e;return solid(a)-solid(b)}),l=Math.hypot(...g)||1,n=g.map(x=>x/l)
    let seen=0,all=0
    for(const d of rays){
      const f=d[0]*n[0]+d[1]*n[1]+d[2]*n[2],dir=f<0?d.map((x,q)=>x-2*f*n[q]):d,w=.25+Math.abs(f)
      all+=w
      let open=1
      for(const r of [.14,.34,.75,1.5,2.7])if(solid([p[0]+n[0]*.05+dir[0]*r,p[1]+n[1]*.05+dir[1]*r,p[2]+n[2]*.05+dir[2]*r])<0){open=smooth(0,3,r)*.7;break}
      seen+=w*open*(dir[1]>-.1?1:.45)
    }
    return [...n,clamp(seen/all*1.12)]
  })
}
// Where a car would hit: round posts just inside the foot of the rock.
function posts(solid,[lo,hi],floor,step=.9){
  const list=[]
  const hit=(u,t)=>{const y=floor(u,t);return [.45,.75,1.1].some(q=>solid([u,y+q,t])<0)}
  for(let u=lo[0];u<=hi[0];u+=step)for(let t=lo[2];t<=hi[2];t+=step){
    if(!hit(u,t))continue
    if([[step,0],[-step,0],[0,step],[0,-step]].every(([a,b])=>hit(u+a,t+b)))continue
    const y=floor(u,t);let top=y+.6
    while(solid([u,top,t])<0&&top<y+3)top+=.2
    list.push([u,t,.5,top-y])
  }
  return list
}
const rocks=[
  {name:'sphinx',solid:sphinx,box:[[-7.4,-2.6,-9],[16.8,8.6,11]],h:.16},
  {name:'babele',solid:babele,box:[[-8,-3.2,-8.2],[8.8,5.6,7.4]],h:.14},
  {name:'pale',solid:pale,box:[[-4.6,-2.2,-.8],[5.2,1.0,4.6]],h:.11}
]
if(!isMainThread){
  parentPort.on('message',({rock,h,field,from,to,points})=>{
    const {solid,box}=rocks[rock]
    if(field)measure(solid,box,h,new Float32Array(field),from,to)
    parentPort.postMessage(points?light(solid,points):null)
  })
}else{
  const coarse=+(process.argv[2]||1),pool=Array.from({length:7},()=>new Worker(new URL(import.meta.url))),idle=[...pool],queue=[]
  const next=()=>{while(idle.length&&queue.length){const w=idle.pop(),[job,ok]=queue.shift();w.once('message',m=>{idle.push(w);ok(m);next()});w.postMessage(job)}}
  const run=job=>new Promise(ok=>{queue.push([job,ok]);next()})
  // The ground around the rocks, from the finished terrain.
  const {stages}=await import('../../src/stages.js'),{build}=await import('../../test/stageWorld.js'),{babele:at,sphinx:there}=await import('../../src/world/bucegi/sites.js')
  const world=build(stages.find(t=>t.id==='costila'),false)
  const done=await Promise.all(rocks.map(async({name,solid,box,h},rock)=>{
    h*=coarse
    const n=size(box,h),shared=new SharedArrayBuffer(n[0]*n[1]*n[2]*4),jobs=[]
    for(let k=0;k<n[2];k+=B)jobs.push(run({rock,h,field:shared,from:k,to:Math.min(k+B,n[2])}))
    await Promise.all(jobs)
    const site=name==='sphinx'?there:at,floor=(u,t)=>{const [x,z]=site.place(u,t);return world.ground(x,z)-site.y}
    const m=trim(mesh(new Float32Array(shared),box,h),floor),bumpers=posts(solid,box,floor),parts=[]
    for(let i=0;i<m.pos.length;i+=600)parts.push(run({rock,points:m.pos.slice(i,i+600)}))
    const facing=(await Promise.all(parts)).flat()
    const head=new Uint32Array([m.pos.length,m.index.length,bumpers.length])
    const p=new Int16Array(m.pos.length*3),f=new Int8Array(m.pos.length*4)
    m.pos.forEach((q,i)=>{for(let k=0;k<3;k++)p[3*i+k]=Math.round(q[k]*1000);for(let k=0;k<4;k++)f[4*i+k]=Math.round(facing[i][k]*127)})
    console.log(name,m.pos.length,'points',m.index.length/3,'triangles',bumpers.length,'posts')
    return Buffer.concat([head,Float32Array.from(bumpers.flat()),Uint32Array.from(m.index),f,p,new Uint8Array(p.byteLength%4)].map(a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength)))
  }))
  const all=Buffer.concat(done)
  writeFileSync('public/topography/costila-rocks.bin',all)
  console.log((all.length/1e6).toFixed(2),'MB')
  for(const w of pool)w.terminate()
}
