// Turns the mapped street line into the driven road of the Sighișoara stage.
//   node tools/sighisoara/route.mjs <downloads folder>
// The folder holds roads.json, buildings.json and features.json from the
// Overpass queries in queries.txt, and n46e024.tif, a Copernicus height tile.
import {readFileSync,writeFileSync} from 'node:fs'
import {hills} from './hills.mjs'
import {buildings,elements,toLocal,closest} from './frame.mjs'

const dir=process.argv[2]
// One node inside the Clock Tower only marks where two map objects meet. The
// real passage is straight.
const mapped=JSON.parse(readFileSync(new URL('./streets.json',import.meta.url))).map(([lon,lat])=>toLocal({lon,lat}))
  .filter(p=>Math.hypot(p[0]-264.7,p[1]+1172.9)>1.6)
// The line runs on over the junction and the bridge on the Târnava Mare. The
// approach comes gently round the plateau, where the map has no more track.
mapped.push([641.1,-1321.6],[644.1,-1355.3],[645.1,-1389.5],[647.4,-1434.6],[649.1,-1457.1],[657.7,-1483.7],[680.9,-1553],[696.4,-1599.7])
// The finish leaves a straight of 150 m before the corner at the junction.
const lead=240,finish=3812
const house=buildings(dir),{terrain}=hills(dir,house)

// Streets in driving order, by distance along the mapped line.
const streets=[
  [0,'gravel','Platoul Breite'],[620,'gravel','Drumul Breite'],[1817,'asphalt','Strada Vasile Lucaciu'],
  [1975,'asphalt','Strada Ilarie Chendi'],[2338,'asphalt','Strada Vârtej'],[2444,'setts','Strada Vârtej'],
  [2655,'setts','Strada Anton Pann'],[2848,'cobbles','Strada Zidul Cetății'],[3209,'setts','Piața Cetății'],
  [3275,'setts','Piața Muzeului'],[3326,'setts','Strada Turnului'],[3420,'setts','Strada Hermann Oberth'],
  [3467,'setts','Piața Hermann Oberth'],[3538,'asphalt','Piața Hermann Oberth'],[3627,'asphalt','Strada 1 Decembrie 1918']
]
// Where the street runs under a building: along the mapped line, clear
// width left and right of the car, clear height.
const gates=[
  [3107,3116,'Tailors’ Tower',1.72,1.72,3.5],[3182,3201,'Strada Zidul Cetății',1.85,1.85,3.2],
  [3306,3326,'Clock Tower',1.9,1.9,3.9],[3357,3363,'Strada Turnului',2.05,2.05,3.6]
]

function resample(line,step){
  const out=[line[0].slice()]
  let left=step
  for(let i=1;i<line.length;i++){
    let [ax,az]=line[i-1]
    const [bx,bz]=line[i]
    let d=Math.hypot(bx-ax,bz-az)
    while(d>=left){
      ax+=(bx-ax)*left/d;az+=(bz-az)*left/d;d-=left
      out.push([ax,az]);left=step
    }
    left-=d
  }
  return out
}
// Three corners are sharper on the map than any car can turn. Drive an arc
// between the two streets instead: wide on the way in, wide on the way out.
// Each entry is [last metre of the first leg, first metre of the second,
// radius, room taken on the outside].
function sweep(line,from,to,radius,wide){
  const unit=(a,b)=>{const d=Math.hypot(b[0]-a[0],b[1]-a[1]);return [(b[0]-a[0])/d,(b[1]-a[1])/d]}
  const u=unit(line[from-9],line[from]),v=unit(line[to],line[to+9])
  const turn=Math.sign(u[0]*v[1]-u[1]*v[0])
  // Positive is right. Both legs move to the outside of the corner.
  const side=(d,k)=>[-d[1]*k*turn,d[0]*k*turn]
  const a=side(u,-wide),b=side(v,-wide)
  const p=[line[from][0]+a[0],line[from][1]+a[1]],q=[line[to][0]+b[0],line[to][1]+b[1]]
  const det=u[0]*v[1]-u[1]*v[0],t=((q[0]-p[0])*v[1]-(q[1]-p[1])*v[0])/det
  const corner=[p[0]+u[0]*t,p[1]+u[1]*t]
  const angle=Math.acos(u[0]*v[0]+u[1]*v[1]),back=radius*Math.tan(angle/2)
  const start=[corner[0]-u[0]*back,corner[1]-u[1]*back],end=[corner[0]+v[0]*back,corner[1]+v[1]*back]
  const n=side(u,radius),centre=[start[0]+n[0],start[1]+n[1]],arc=[]
  for(let i=0;i<=40;i++){
    const w=turn*angle*i/40,x=start[0]-centre[0],z=start[1]-centre[1]
    arc.push([centre[0]+x*Math.cos(w)-z*Math.sin(w),centre[1]+x*Math.sin(w)+z*Math.cos(w)])
  }
  // Ease over to the outside before the arc and back again after it.
  const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)},reach=26
  const before=line.slice(0,from+1).map((p,k)=>{const w=ease((k-from+reach)/reach);return [p[0]+a[0]*w,p[1]+a[1]*w]})
  const after=line.slice(to).map((p,k)=>{const w=ease((reach-k)/reach);return [p[0]+b[0]*w,p[1]+b[1]*w]})
  const ahead=q=>(q[0]-start[0])*u[0]+(q[1]-start[1])*u[1],past=q=>(q[0]-end[0])*v[0]+(q[1]-end[1])*v[1]
  while(before.length>2&&ahead(before.at(-1))>-.5)before.pop()
  while(after.length>2&&past(after[0])<.5)after.shift()
  return [...before,...arc,...after]
}
const plain=resample(mapped,1)
let bent=plain
for(const c of [[1968,1983,10.4,2.5],[1806,1824,10.4,1.9],[1076,1104,10.4,.9]])bent=sweep(bent,...c)
const from=bent[0],away=Math.atan2(bent[14][1]-from[1],bent[14][0]-from[0]),approach=[]
for(let i=1,x=from[0],z=from[1],a=away;i<=lead;i++){
  x-=Math.cos(a);z-=Math.sin(a);a-=.0032*Math.sin(i/76);approach.unshift([x,z])
}
const raw=[...approach,...resample(bent,1)],N=raw.length
// Stations below are metres along the mapped line, before those arcs.
const onMap=raw.map((p,i)=>{if(i<lead)return i-lead;let best=0,d=1e9;for(let k=0;k<plain.length;k++){const e=(plain[k][0]-p[0])**2+(plain[k][1]-p[1])**2;if(e<d){d=e;best=k}}return best})

// Walls within reach of the street. Leave out the ones it passes through.
const walls=[]
const crosses=(a,b,c,d)=>{
  const o=(p,q,r)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0])
  return o(a,b,c)*o(a,b,d)<0&&o(c,d,a)*o(c,d,b)<0
}
const lines=[...house.map(b=>[...b.ring,b.ring[0]]),
  ...elements(dir,'features').filter(e=>/wall/.test(e.tags?.barrier||'')&&e.geometry).map(e=>e.geometry.map(toLocal))]
for(const ring of lines)for(let i=1;i<ring.length;i++){
  const a=ring[i-1],b=ring[i]
  let near=Infinity
  for(let k=0;k<N;k+=3){const c=closest(a,b,...raw[k]);near=Math.min(near,Math.hypot(c[0]-raw[k][0],c[1]-raw[k][1]))}
  if(near>18)continue
  let cut=false
  for(let k=1;k<N&&!cut;k++)cut=crosses(a,b,raw[k-1],raw[k])
  if(!cut)walls.push([a,b])
}
const close=raw.map(p=>walls.filter(([a,b])=>{const c=closest(a,b,...p);return Math.hypot(c[0]-p[0],c[1]-p[1])<11}))
const gateAt=k=>gates.some(g=>onMap[k]>g[0]-4&&onMap[k]<g[1]+4)

// Smallest bending that still follows the target: (I + D'WD) p = target,
// where D takes second differences. Solved directly, five bands wide.
function relax(target,stiffness){
  const n=target.length,a=new Float64Array(n).fill(1),b=new Float64Array(n),c=new Float64Array(n)
  for(let i=1;i<n-1;i++){
    const w=stiffness[i]
    a[i-1]+=w;a[i]+=4*w;a[i+1]+=w;b[i-1]-=2*w;b[i]-=2*w;c[i-1]+=w
  }
  a[0]+=1e7;a[1]+=1e4;a[n-1]+=1e7;a[n-2]+=1e4
  const rhs=target.map((p,i)=>{const k=i===0||i===n-1?1e7:i===1||i===n-2?1e4:0;return [p[0]*(1+k),p[1]*(1+k)]})
  const d=new Float64Array(n),l=new Float64Array(n),m=new Float64Array(n)
  for(let i=0;i<n;i++){
    d[i]=a[i]-(i>0?l[i-1]**2*d[i-1]:0)-(i>1?m[i-2]**2*d[i-2]:0)
    l[i]=(b[i]-(i>0?l[i-1]*m[i-1]*d[i-1]:0))/d[i]
    m[i]=c[i]/d[i]
  }
  for(let i=0;i<n;i++)for(let k=0;k<2;k++)rhs[i][k]-=(i>0?l[i-1]*rhs[i-1][k]:0)+(i>1?m[i-2]*rhs[i-2][k]:0)
  for(let i=n-1;i>=0;i--)for(let k=0;k<2;k++)
    rhs[i][k]=rhs[i][k]/d[i]-(i<n-1?l[i]*rhs[i+1][k]:0)-(i<n-2?m[i]*rhs[i+2][k]:0)
  return rhs
}
// A car needs room: keep the centreline this far from any wall if it fits.
const room=2.75,tightest=1/9.6
const stiff=raw.map((_,k)=>gateAt(k)?90:onMap[k]>1050&&onMap[k]<1160?420:onMap[k]<1740?5200:onMap[k]<2980?900:300),push=raw.map(()=>[0,0])
let path=raw
for(let round=0;round<400;round++){
  path=relax(raw.map((p,k)=>[p[0]+push[k][0],p[1]+push[k][1]]),stiff)
  for(let k=0;k<N;k++){
    if(onMap[k]<1700||gateAt(k))continue
    let fx=0,fz=0
    for(const [a,b] of close[k]){
      const c=closest(a,b,...path[k]),dx=path[k][0]-c[0],dz=path[k][1]-c[1],d=Math.hypot(dx,dz)
      if(d>=room||d<1e-6)continue
      fx+=dx/d*(room-d);fz+=dz/d*(room-d)
    }
    push[k][0]+=.6*fx-.02*push[k][0];push[k][1]+=.6*fz-.02*push[k][1]
  }
  // Stiffen the line around a corner until a car on full lock gets round it.
  let sharp=0
  for(let k=3;k<N-3;k++){
    const [a,b,c]=[path[k-3],path[k],path[k+3]]
    const ux=b[0]-a[0],uz=b[1]-a[1],vx=c[0]-b[0],vz=c[1]-b[1]
    const bend=2*Math.abs(Math.atan2(ux*vz-uz*vx,ux*vx+uz*vz))/(Math.hypot(ux,uz)+Math.hypot(vx,vz))
    if(bend<tightest)continue
    sharp++
    for(let j=Math.max(2,k-16);j<Math.min(N-2,k+17);j++)stiff[j]=Math.min(9000,stiff[j]*(1+.02*(1-Math.abs(j-k)/17)))
  }
  if(!sharp&&round>60)break
}
// Equal steps of one metre, measured along the relaxed line.
const line=resample(path,1),n=line.length
const originOf=[]
{
  let k=0
  for(const p of line){
    let best=1e9,at=k
    for(let j=Math.max(0,k-6);j<Math.min(N,k+14);j++){const d=Math.hypot(raw[j][0]-p[0],raw[j][1]-p[1]);if(d<best){best=d;at=j}}
    k=at;originOf.push({k:onMap[k],d:best})
  }
}
const station=m=>{let best=0;for(let i=0;i<n;i++)if(Math.abs(originOf[i].k-m)<Math.abs(originOf[best].k-m))best=i;return best}
const heading=[]
for(let i=0;i<n-1;i++){
  let h=Math.atan2(line[i+1][0]-line[i][0],line[i][1]-line[i+1][1])
  if(i)h=heading[i-1]+Math.atan2(Math.sin(h-heading[i-1]),Math.cos(h-heading[i-1]))
  heading.push(h)
}
heading.push(heading.at(-1))

// Room on both sides, out to the first façade or wall.
function free(i,side){
  const h=(heading[Math.max(0,i-1)]+heading[i])/2,dx=Math.cos(h)*side,dz=Math.sin(h)*side,[x,z]=line[i]
  let best=25
  for(const [a,b] of walls){
    const ex=b[0]-a[0],ez=b[1]-a[1],det=ex*dz-ez*dx
    if(Math.abs(det)<1e-9)continue
    const t=(ex*(a[1]-z)-ez*(a[0]-x))/det,u=(dx*(a[1]-z)-dz*(a[0]-x))/det
    if(t>0&&t<best&&u>=0&&u<=1)best=t
  }
  return best
}
const rooms=line.map((_,i)=>{
  const k=originOf[i].k,g=gates.find(g=>k>=g[0]-1&&k<=g[1]+1)
  return g?[g[3],g[4]]:[free(i,-1),free(i,1)]
})

// Bare ground under the road, smoothed over a few houses in town.
let raise=line.map(([x,z])=>terrain(x,z))
const blur=(a,r)=>a.map((_,i)=>{
  let s=0,w=0
  for(let k=-3*r;k<=3*r;k+=2){const j=Math.max(0,Math.min(a.length-1,i+k)),q=Math.exp(-k*k/(2*r*r));s+=q*a[j];w+=q}
  return s/w
})
// Roofs still show through in the lower town, where the real streets are
// close to level. Average those over more houses than the citadel hill.
const reach=k=>k<1700?19:k<2980?40:k<3440?17:62
{
  const radius=blur(originOf.map(o=>reach(o.k)),24)
  raise=raise.map((_,i)=>{
    let s=0,w=0
    const r=radius[i]
    for(let k=-Math.ceil(3*r);k<=3*r;k+=2){const j=Math.max(0,Math.min(n-1,i+k)),q=Math.exp(-k*k/(2*r*r));s+=q*raise[j];w+=q}
    return s/w
  })
}
// A level deck from bank to bank. The tile shows the water below it.
{
  const near=z=>{let best=0;for(let i=n-420;i<n;i++)if(Math.abs(line[i][1]-z)<Math.abs(line[best][1]-z)||!best)best=i;return best}
  const a=near(-1372),b=near(-1452)
  for(let i=a;i<=b;i++)raise[i]=raise[a]+(raise[b]-raise[a])*(i-a)/(b-a)
}
// Limit the climb and the descent as a road would be built. The mean of the
// highest profile below the ground and the lowest one above it moves the
// least earth.
const steep=[-.142,.098]
{
  const cut=Float64Array.from(raise),fill=Float64Array.from(raise)
  for(let i=1;i<n;i++){cut[i]=Math.min(cut[i],cut[i-1]+steep[1]);fill[i]=Math.max(fill[i],fill[i-1]+steep[0])}
  for(let i=n-2;i>=0;i--){cut[i]=Math.min(cut[i],cut[i+1]-steep[0]);fill[i]=Math.max(fill[i],fill[i+1]-steep[1])}
  const ground=raise
  raise=raise.map((_,i)=>(cut[i]+fill[i])/2)
  const moved=raise.map((y,i)=>y-ground[i])
  console.log('earth moved every 50 m:',moved.filter((_,i)=>i%50===0).map(v=>v.toFixed(0)).join(' '))
}
const height=blur(raise,9)

// Put the start line on a whole metre. The hills use the same datum.
const datum=height[originOf.findIndex(o=>o.k===0)]%1
for(let i=0;i<n;i++)height[i]-=datum

const curve=line.map((_,i)=>{const a=Math.max(0,i-2),b=Math.min(n-1,i+2);return (heading[b]-heading[a])/(b-a)})
const start=originOf.findIndex(o=>o.k===0),end=station(finish),length=end-start
const report=[],sharp=[]
for(let i=start;i<end;i++)if(Math.abs(curve[i])>1/17&&[1,2,3].every(k=>Math.abs(curve[i])>=Math.abs(curve[i-k])&&Math.abs(curve[i])>=Math.abs(curve[i+k])))sharp.push(`${i-start}:${(1/curve[i]).toFixed(1)}`)
report.push('corners under 17 m: '+sharp.join(' '))
report.push(`length ${length} m with ${start} m before and ${n-1-end} m after`)
report.push(`furthest from the mapped line ${Math.max(...originOf.slice(start,end).map(o=>o.d)).toFixed(1)} m`)
const grade=height.map((y,i)=>i?y-height[i-1]:0)
report.push(`grade ${Math.min(...grade).toFixed(3)} to ${Math.max(...grade).toFixed(3)}, height ${height[start].toFixed(1)} to ${height[end].toFixed(1)}`)
const tight=rooms.map((r,i)=>[Math.min(...r),i]).filter(r=>r[0]<2.3)
report.push('narrower than 2.3 m on one side: '+tight.filter((t,i)=>!i||t[1]-tight[i-1][1]>4).map(t=>`${t[1]-start}(${t[0].toFixed(2)})`).join(' '))
console.log(report.join('\n'))
if(process.argv[3]==='--dry')for(let i=0;i<n;i+=100)console.log(String(i-start).padStart(5),height[i].toFixed(1),'grade',(100*(height[Math.min(n-1,i+10)]-height[i])/10).toFixed(1).padStart(6),'room',rooms[i].map(v=>v.toFixed(1)).join(' | '),'radius',(1/Math.max(1e-4,Math.abs(curve[i]))).toFixed(0))
if(process.argv[4])writeFileSync(process.argv[4],JSON.stringify({line,raw,walls,heading,rooms,start,end}))
const pack=(list,scale,Type)=>Buffer.from(new Type(list.map(v=>Math.round(v*scale))).buffer).toString('base64')
const sections=streets.map(([m,kind,name],i)=>[i?station(m)-start:0,i+1<streets.length?station(streets[i+1][0])-start:length,kind,name])
const passages=gates.map(([a,b,name,left,right,h])=>({from:station(a)-start,to:station(b)-start,name,left,right,height:h}))
if(process.argv[3]!=='--dry')writeFileSync('src/route/sighisoara.js',`// Generated by tools/sighisoara/route.mjs. Do not edit by hand.
// Street line and façades: © OpenStreetMap contributors, Open Database
// License 1.0, https://www.openstreetmap.org/copyright
// Heights adapted from Copernicus WorldDEM-30, see topography/credits.txt.
export const route={
  // The arrays begin this many metres before the start.
  origin:[${line[0].map(v=>v.toFixed(3))}],lead:${start},length:${length},altitude:${Math.round(height[start])},datum:${datum.toFixed(3)},
  // One bearing per metre, in 1/5000 rad.
  bearings:'${pack(heading,5000,Int16Array)}',
  // Height above sea level every 4 m, in centimetres.
  heights:'${pack(height.filter((_,i)=>i%4===0).concat(height.at(-1)),100,Uint16Array)}',
  // Room left and right of the centreline every 2 m, in decimetres. 250 is open.
  room:'${Buffer.from(Uint8Array.from(rooms.filter((_,i)=>i%2===0).concat([rooms.at(-1)]).flatMap(r=>r.map(v=>Math.min(250,Math.round(v*10)))))).toString('base64')}',
  sections:${JSON.stringify(sections)},
  passages:${JSON.stringify(passages)}
}
`)
