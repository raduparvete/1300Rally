// Bakes what surrounds the Vidraru road: hills, the gorge, the lake shore and
// the ground cover.
//   node tools/vidraru/land.mjs <downloads folder>
// Reads the same downloads as route.mjs. Writes the 16 m height grid, the
// 10 m cover grid and the outline of the water that the game loads.
import {writeFileSync} from 'node:fs'
import {closest,inside} from '../sighisoara/frame.mjs'
import {crest,elements,foot,heights,lakeId,riverIds,streamId,toLocal,waterLevel} from './frame.mjs'
import {route} from '../../src/route/vidraru.js'
import {surveyedRoad} from '../../src/surveyedRoad.js'

const dir=process.argv[2],out='public/topography',surface=heights(dir)
const road=surveyedRoad(route),line=[...road.entry.toReversed().slice(0,-1),...road.points,...road.exit.slice(1)]
const mix=(a,b,t)=>a+(b-a)*t,clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x))
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
const hash=(i,j)=>{const s=Math.sin(i*127.1+j*311.7)*43758.5453;return s-Math.floor(s)}
const noise=(x,z)=>{const i=Math.floor(x),j=Math.floor(z),u=x-i,v=z-j,a=u*u*(3-2*u),b=v*v*(3-2*v);return mix(mix(hash(i,j),hash(i+1,j),a),mix(hash(i,j+1),hash(i+1,j+1),a),b)}

const {dam,tunnels,bridges,altitude,datum}=route
const features=elements(dir,'features'),lake=elements(dir,'lake').find(e=>e.id===lakeId).geometry.map(toLocal)
const box=ring=>[Math.min(...ring.map(p=>p[0])),Math.max(...ring.map(p=>p[0])),Math.min(...ring.map(p=>p[1])),Math.max(...ring.map(p=>p[1]))]

// --- Trees -------------------------------------------------------------
// Everything is forest unless the map says otherwise.
const N=640,wood=new Uint8Array(N*N).fill(1),cellAt=(x,z)=>[Math.floor(x/10+N/2),Math.floor((z+864)/10+N/2)]
function paint(ring,value){
  const [x0,x1,z0,z1]=box(ring),[i0,j0]=cellAt(x0,z0),[i1,j1]=cellAt(x1,z1)
  for(let j=Math.max(0,j0);j<=Math.min(N-1,j1);j++)for(let i=Math.max(0,i0);i<=Math.min(N-1,i1);i++)
    if(inside(ring,(i+.5-N/2)*10,(j+.5-N/2)*10-864))wood[j*N+i]=value
}
const open=/^(meadow|grass|grassland|residential|farmland|bare_rock|scree|quarry|industrial|heath|recreation_ground|commercial|retail|construction)$/
for(const e of features)if(e.geometry?.length>3&&(open.test(e.tags?.landuse||'')||open.test(e.tags?.natural||'')))paint(e.geometry.map(toLocal),0)
paint(lake,2)
const cover=(x,z)=>{const [i,j]=cellAt(x,z);return i<0||j<0||i>=N||j>=N?1:wood[j*N+i]}
const canopy=(x,z)=>{let s=0;for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)s+=cover(x+i*16,z+j*16)===1;return 16.5*s/9}

// --- Rivers ------------------------------------------------------------
// The tile is far too coarse for the floor of the gorge. Cut it along the
// mapped rivers, from the foot of the dam to where the two gorges meet.
const way=id=>features.find(e=>e.id===id).geometry.map(toLocal)
const argesParts=riverIds.map(way)
function course(points,heightsAt){
  let run=0
  const list=points.map((p,i)=>{if(i)run+=Math.hypot(p[0]-points[i-1][0],p[1]-points[i-1][1]);return {p,run}})
  return {list,floor:heightsAt,length:run}
}
const arc=(x,z)=>Math.hypot(x-dam.x,z-dam.z)-dam.radius
const joined=argesParts.flat().filter(([x,z])=>z>dam.z-dam.radius-30&&z<1700).sort((a,b)=>0)
const stan=way(streamId)
const meeting=[stan[0],stan.at(-1)].sort((a,b)=>a[0]-b[0]).at(-1)
// Order the points of the Argeș downstream, starting on the dam.
const arges=(()=>{
  const start=joined.reduce((a,b)=>Math.abs(arc(...b))+Math.abs(b[1]-dam.z+dam.radius)<Math.abs(arc(...a))+Math.abs(a[1]-dam.z+dam.radius)?b:a)
  const way1=argesParts.find(w=>w.includes(start)),k=way1.indexOf(start)
  const down=way1.slice(k),up=way1.slice(0,k+1).reverse()
  const path=(down.at(-1)?.[1]??-1e9)>(up.at(-1)?.[1]??-1e9)?down:up
  for(const other of argesParts)if(other!==way1){
    const tail=path.at(-1),d=p=>Math.hypot(p[0]-tail[0],p[1]-tail[1])
    if(d(other[0])<30)path.push(...other.slice(1));else if(d(other.at(-1))<30)path.push(...other.toReversed().slice(1))
  }
  return path
})()
const along=(points,q)=>{let run=0,best=1e9,at=0;for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],c=closest(a,b,...q),d=Math.hypot(c[0]-q[0],c[1]-q[1]),l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(d<best){best=d;at=run+Math.hypot(c[0]-a[0],c[1]-a[1])}run+=l}return {d:best,run:at}}
const confluence=along(arges,meeting).run,low=foot-20
const argesFloor=r=>r<confluence?mix(foot,low,r/confluence):low-(r-confluence)*.0125
// The stream falls from the hairpin bridge to the river.
const turn=road.points[Math.round((bridges[0].from+bridges[0].to)/2)],up=stan[0][0]>stan.at(-1)[0]?stan:stan.toReversed()
const bridgeRun=along(up,[turn.x,turn.z]).run,sill=turn.y+altitude+datum-6.5
const stanFloor=r=>r<bridgeRun?mix(low,sill,(r/bridgeRun)**.8):sill+(r-bridgeRun)*.075

const roadY=p=>p.y+altitude+datum
const hidden=s=>tunnels.some(t=>s>t.from-4&&s<t.to+4)||s>dam.from-6&&s<dam.to+4||bridges.some(b=>s>b.from-3&&s<b.to+3)
// Bare ground: the tile without its trees, softened over a few readings.
const rings=[]
for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)if(i*i+j*j<6)rings.push([i*12,j*12,Math.exp(-(i*i+j*j)/2.4)])
const total=rings.reduce((s,r)=>s+r[2],0)
const bare=(x,z)=>rings.reduce((s,[u,v,w])=>s+w*(surface(x+u,z+v)-canopy(x+u,z+v)),0)/total
const visible=line.filter((p,i)=>i%8===0&&!hidden(p.s)).map(p=>({x:p.x,z:p.z,lift:roadY(p)-bare(p.x,p.z)}))
const bores=line.filter((p,i)=>i%4===0&&tunnels.some(t=>p.s>=t.from&&p.s<=t.to))

const side=577,data=Buffer.alloc(side*side*2),shoreBox=box(lake),grid=new Float32Array(side*side)
const argesBox=box(arges.filter(p=>p[1]<2600)),stanBox=box(up)
const near=(b,x,z,m)=>x>b[0]-m&&x<b[1]+m&&z>b[2]-m&&z<b[3]+m
for(let j=0;j<side;j++)for(let i=0;i<side;i++){
  const x=(i-288)*16,z=(j-288)*16-864
  let h=bare(x,z)
  // Lift or lower the slope so that it meets the road.
  let sum=0,weight=0,least=1e9
  for(const p of visible){const r=(p.x-x)**2+(p.z-z)**2,w=1/(r+900)**2;sum+=w*p.lift;weight+=w;least=Math.min(least,r)}
  h+=sum/weight*(1-smooth(60,420,Math.sqrt(least)))
  const gorge=arc(x,z)<4||z>dam.z
  // Walls of about 50 degrees, broken by spurs and side gullies.
  const wall=(d,floor,rough)=>floor+Math.max(0,d-9)*(1.12+.5*noise(x*.011+7,z*.013)+.22*rough)
  if(near(argesBox,x,z,240)){const q=along(arges,[x,z]);if(q.d<230)h=Math.min(h,wall(q.d,argesFloor(q.run),noise(x*.05,z*.05)))}
  if(near(stanBox,x,z,150)){const q=along(up,[x,z]);if(q.d<140)h=Math.min(h,wall(q.d,stanFloor(q.run),noise(x*.05+3,z*.05)))}
  // Enough rock over the tunnels to hold them, falling steeply to the river.
  for(const p of bores){
    const d=Math.hypot(p.x-x,p.z-z)
    if(d<120)h=Math.max(h,roadY(p)+13+5*noise(x*.03,z*.03)-1.75*Math.max(0,d-15))
  }
  // Full lake. The mapped outline is the 830 m contour.
  if(near(shoreBox,x,z,90)&&!gorge){
    let d=1e9
    for(let k=1;k<lake.length;k++){
      const a=lake[k-1]
      if(Math.abs(a[0]-x)>d+60||Math.abs(a[1]-z)>d+60)continue
      const c=closest(a,lake[k],x,z);d=Math.min(d,Math.hypot(c[0]-x,c[1]-z))
    }
    if(inside(lake,x,z))h=Math.min(h,waterLevel-.7-.62*Math.min(d,70))
    else if(d<90)h=Math.max(h,waterLevel+.5+.42*Math.min(d,30))
  }
  grid[j*side+i]=h
}
for(let k=0;k<grid.length;k++)data.writeUInt16LE(Math.max(0,Math.round((grid[k]-datum)*8)),k*2)
writeFileSync(out+'/vidraru.bin',data)

// --- Ground cover ------------------------------------------------------
// First byte: how green a cell is. Second: how brightly it reflects.
const at=(x,z)=>{const u=clamp(x/16+288,0,575.99),v=clamp((z+864)/16+288,0,575.99),i=Math.floor(u),j=Math.floor(v),k=j*side+i;return mix(mix(grid[k],grid[k+1],u-i),mix(grid[k+side],grid[k+side+1],u-i),v-j)}
const land=Buffer.alloc(N*N*2)
for(let j=0;j<N;j++)for(let i=0;i<N;i++){
  const x=(i+.5-N/2)*10,z=(j+.5-N/2)*10-864,kind=wood[j*N+i],n=noise(x*.021,z*.023),m=noise(x*.09,z*.08)
  const slope=Math.hypot(at(x+12,z)-at(x-12,z),at(x,z+12)-at(x,z-12))/24
  const crag=smooth(1.02,1.55,slope+.5*(n-.5))
  let leaf=kind===1?.9+.09*n:kind===2?.1:.66+.1*n,light=kind===1?.13+.16*m:kind===2?.2:.45+.15*m
  if(kind!==2){leaf=mix(leaf,.36+.2*m,crag);light=mix(light,.42,crag)}
  land[2*(j*N+i)]=Math.round(255*clamp(leaf));land[2*(j*N+i)+1]=Math.round(255*clamp(light))
}
writeFileSync(out+'/vidraru-land.bin',land)

// --- Shore -------------------------------------------------------------
// Drop points that lie on a line, in decimetres from one to the next.
function simplify(points,slack){
  if(points.length<3)return points
  let far=0,k=0
  for(let i=1;i<points.length-1;i++){const c=closest(points[0],points.at(-1),...points[i]),d=Math.hypot(c[0]-points[i][0],c[1]-points[i][1]);if(d>far){far=d;k=i}}
  return far<slack?[points[0],points.at(-1)]:[...simplify(points.slice(0,k+1),slack).slice(0,-1),...simplify(points.slice(k),slack)]
}
const half=Math.floor(lake.length/2),outline=[...simplify(lake.slice(0,half+1),2.2).slice(0,-1),...simplify(lake.slice(half),2.2).slice(0,-1)]
const flow=(path,floor,step=14)=>{
  const list=[]
  let run=0,next=0
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i],l=Math.hypot(b[0]-a[0],b[1]-a[1])
    while(next<=run+l){const t=(next-run)/l;list.push([mix(a[0],b[0],t),floor(next)-datum-altitude,mix(a[1],b[1],t)].map(v=>+v.toFixed(1)));next+=step}
    run+=l
  }
  return list
}
writeFileSync(out+'/vidraru-water.json',JSON.stringify({
  credit:'Outlines © OpenStreetMap contributors, Open Database License 1.0',
  level:waterLevel-datum-altitude,
  shore:outline.map(p=>p.map(v=>Math.round(v))),
  arges:flow(arges,argesFloor).filter(p=>p[2]<2300),stan:flow(up,stanFloor)
}))
console.log('shore',outline.length,'points, arges',arges.length,'confluence at',confluence.toFixed(0),'m, stream bridge at',bridgeRun.toFixed(0),'m, sill',sill.toFixed(1))
let least=1e9,whereS=0;for(const p of road.points)for(let k=1;k<lake.length;k++){const c=closest(lake[k-1],lake[k],p.x,p.z),d=Math.hypot(c[0]-p.x,c[1]-p.z);if(d<least&&(p.s>3000||p.s<2600)){least=d;whereS=p.s}}
console.log('road nearest to the shore',least.toFixed(0),'m at',whereS)
for(const s of [0,300,600,900,1200,1500,1700,1861,1960,2064,2200,2400,2500,2566,2620,2675,2690,2750,2812,2870,2938,2990,3100,3300,3500,3700,3900]){
  const p=road.points[s],c=Math.cos(p.heading),q=Math.sin(p.heading)
  console.log(String(s).padStart(5),'road',roadY(p).toFixed(0),'ground across',[-120,-80,-50,-30,-15,0,15,30,50,80,120].map(d=>(at(p.x+c*d,p.z+q*d)-roadY(p)).toFixed(0).padStart(5)).join(''))
}

// --- Skyline -----------------------------------------------------------
// What stands beyond the driven valley, up to the ridge of the Făgăraș
// 26 km away. Rings of bare heights around the lake, in quarter metres.
{
  const bearings=896,bands=64,ring=Buffer.alloc(bearings*(bands+1)*2)
  for(let j=0;j<=bands;j++)for(let i=0;i<bearings;i++){
    const a=i*Math.PI*2/bearings,r=3300+27700*(j/bands)**1.5
    ring.writeUInt16LE(Math.round(4*Math.max(0,surface(Math.sin(a)*r,-864-Math.cos(a)*r)-datum)),(j*bearings+i)*2)
  }
  writeFileSync(out+'/vidraru-ridges.bin',ring)
}
