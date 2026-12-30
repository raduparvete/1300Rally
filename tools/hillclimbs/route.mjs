// Turns the mapped line of a hillclimb into the driven road.
//   node tools/hillclimbs/route.mjs <costila|poiana> <downloads folder> [--dry]
// The folder holds <place>/roads.json from the queries in queries.txt and
// dem/n45e025.tif, a Copernicus height tile.
import {writeFileSync} from 'node:fs'
import {bearings,relax,resample} from '../vidraru/line.mjs'
import {elements,frame,heights} from './places.mjs'

const [,,id,dir]=process.argv,dry=process.argv.includes('--dry')
const at=frame(id),surface=heights(dir,at)
const ways=new Map(elements(dir,id,'roads').map(e=>[e.id,e.geometry.map(at.toLocal)]))
const gap=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),nearest=(list,q)=>list.reduce((k,p,i)=>gap(p,q)<gap(list[k],q)?i:k,0)
// Where two ways meet: the vertex of the first that lies on the second.
const meeting=(a,b)=>a.reduce((best,p,i)=>{const d=gap(p,b[nearest(b,p)]);return d<best[0]?[d,i]:best},[1e9,0])[1]
const parts=at.ways.map(w=>{
  const way=ways.get(w.id??w)
  if(!way)throw Error('Missing way '+(w.id??w))
  if(w.to)return {way,cut:meeting(way,ways.get(w.to)),keep:'before'}
  if(w.from)return {way,cut:meeting(way,ways.get(w.from)),keep:'after'}
  return {way}
})
const mapped=[]
parts.forEach(({way,cut,keep},i)=>{
  let g=way
  const next=parts[i+1]?.way
  if(!mapped.length){if(gap(g[0],next[nearest(next,g[0])])<gap(g.at(-1),next[nearest(next,g.at(-1))]))g=g.toReversed()}
  else if(keep==='before'){
    const from=nearest(g,mapped.at(-1));g=from<=cut?g.slice(from,cut+1):g.slice(cut,from+1).reverse()
  }else if(keep==='after'){
    const ahead=[g.slice(cut),g.slice(0,cut+1).reverse()]
    g=ahead.find(l=>gap(l.at(-1),next[nearest(next,l.at(-1))])<.5)
  }else if(gap(g[0],mapped.at(-1))>gap(g.at(-1),mapped.at(-1)))g=g.toReversed()
  if(mapped.length&&gap(g[0],mapped.at(-1))>.5)throw Error(`The mapped road has a gap of ${gap(g[0],mapped.at(-1)).toFixed(1)} m at way ${at.ways[i].id??at.ways[i]}`)
  for(const p of g)if(!mapped.length||gap(p,mapped.at(-1))>.05)mapped.push(p)
})
// Metres along the mapped line where the clock starts and stops, and the
// untimed road at both ends.
const all=resample(mapped),lead=245
const start=nearest(all,at.toLocal({lat:at.start[0],lon:at.start[1]})),finish=nearest(all,at.toLocal({lat:at.finish[0],lon:at.finish[1]}))
if(start<lead)throw Error('Only '+start+' m before the start')
if(all.length-1-finish<lead)console.log('Only',all.length-1-finish,'m after the finish: the last bearing is carried on')
while(all.length-1-finish<lead){const [a,b]=all.slice(-2);all.push([2*b[0]-a[0],2*b[1]-a[1]])}
const raw=all.slice(start-lead,finish+lead+1),N=raw.length

// Round the corners between the mapped points, then open the few that are
// tighter than the car can be driven through.
const tightest=1/at.tightest,stiff=raw.map(()=>at.trees?900:260),hold=raw.map((_,i)=>i<2||i>N-3?1e6:1)
const bend=(path,k,r=3)=>{
  const [a,b,c]=[path[k-r],path[k],path[k+r]],ux=b[0]-a[0],uz=b[1]-a[1],vx=c[0]-b[0],vz=c[1]-b[1]
  return 2*Math.atan2(ux*vz-uz*vx,ux*vx+uz*vz)/(Math.hypot(ux,uz)+Math.hypot(vx,vz))
}
let path=raw
for(let round=0;round<900;round++){
  path=relax(raw,hold,stiff)
  let sharp=0
  for(let k=3;k<N-3;k++){
    if(Math.abs(bend(path,k))<tightest)continue
    sharp++
    for(let j=Math.max(2,k-14);j<Math.min(N-2,k+15);j++)stiff[j]=Math.min(2e5,stiff[j]*(1+.03*(1-Math.abs(j-k)/15)))
  }
  if(!sharp)break
}
const line=resample(path),n=line.length,origin=[]
{
  let k=0
  for(const p of line){
    let best=1e9,near=k
    for(let j=Math.max(0,k-6);j<Math.min(N,k+16);j++){const d=gap(raw[j],p);if(d<best){best=d;near=j}}
    k=near;origin.push({k:k+start-lead,d:best})
  }
}
const station=m=>{let best=0;for(let i=0;i<n;i++)if(Math.abs(origin[i].k-m)<Math.abs(origin[best].k-m))best=i;return best}
const heading=bearings(line)
// A road on a slope lies near the middle of the readings around it. Under
// trees the tile shows their tops, so there the lower readings count.
const ground=line.map(([x,z],i)=>{
  const h=heading[i],list=[]
  for(const d of at.trees?[-20,-10,0,10,20]:[-6,0,6])list.push(surface(x+Math.cos(h)*d,z+Math.sin(h)*d))
  list.sort((a,b)=>a-b)
  return at.trees?list[1]-4:list[1]
})
let raise=ground.map(v=>[v])
{
  const target=ground.map(v=>[v]),stiffness=line.map(()=>at.follow)
  let weight=line.map(()=>1)
  for(let round=0;round<(at.trees?30:1);round++){
    raise=relax(target,weight,stiffness)
    if(at.trees)weight=weight.map((w,i)=>target[i][0]>raise[i][0]?.16:1)
  }
}
raise=raise.map(v=>v[0])
{
  const [down,up]=at.climb,cut=Float64Array.from(raise),fill=Float64Array.from(raise)
  for(let i=1;i<n;i++){cut[i]=Math.min(cut[i],cut[i-1]+up);fill[i]=Math.max(fill[i],fill[i-1]+down)}
  for(let i=n-2;i>=0;i--){cut[i]=Math.min(cut[i],cut[i+1]-down);fill[i]=Math.max(fill[i],fill[i+1]-up)}
  raise=relax(raise.map((_,i)=>[(cut[i]+fill[i])/2]),line.map(()=>1),line.map(()=>2e4)).map(v=>v[0])
}
// Long, shallow waves that a road builder never quite gets rid of.
{const [a,p,b,q]=at.waves;raise=raise.map((y,i)=>y+a*Math.sin(i/p)+b*Math.sin(i/q+1))}
const first=station(start),last=station(finish),length=last-first
const datum=raise[first]%1
raise=raise.map(v=>v-datum)
const base=Math.floor(Math.min(...raise)/10)*10
{
  const grade=raise.map((y,i)=>i?y-raise[i-1]:0)
  const radius=line.map((_,i)=>i>3&&i<n-4?1/Math.max(1e-4,Math.abs(bend(line,i))):1e4)
  const sharp=[];for(let i=4;i<n-4;i++)if(radius[i]<26&&[1,2,3,4].every(k=>radius[i]<=(radius[i-k]??1e4)&&radius[i]<=(radius[i+k]??1e4)))sharp.push([i-first,radius[i]])
  console.log(`${id}: length ${length} m, ${first} m before and ${n-1-last} m after`)
  console.log('corners under 26 m:',sharp.map(r=>`${r[0]}:${r[1].toFixed(1)}`).join(' '))
  const off=origin.map((o,i)=>[o.d,i-first])
  console.log(`furthest from the mapped line ${Math.max(...off.map(o=>o[0])).toFixed(1)} m, on the course ${Math.max(...off.filter(o=>o[1]>=0&&o[1]<=length).map(o=>o[0])).toFixed(1)} m at`,off.filter(v=>v[0]>1.5).filter((v,i,l)=>!i||v[1]-l[i-1][1]>4).map(v=>v[1]).join(' '))
  const lift=raise.map((y,i)=>y+datum-ground[i]);console.log(`road against ground ${Math.min(...lift).toFixed(1)} to ${Math.max(...lift).toFixed(1)}`)
  console.log(`grade ${Math.min(...grade.slice(1)).toFixed(3)} to ${Math.max(...grade).toFixed(3)}, height ${raise[first].toFixed(1)} to ${raise[last].toFixed(1)}, base ${base}`)
  console.log(`x ${Math.min(...line.map(p=>p[0])).toFixed(0)}..${Math.max(...line.map(p=>p[0])).toFixed(0)} z ${Math.min(...line.map(p=>p[1])).toFixed(0)}..${Math.max(...line.map(p=>p[1])).toFixed(0)}, heading ${Math.min(...heading).toFixed(2)} to ${Math.max(...heading).toFixed(2)}`)
  if(dry)for(let i=0;i<n;i+=50)console.log(String(i-first).padStart(5),'road',raise[i].toFixed(1),'tile',surface(...line[i]).toFixed(0),'grade',(10*(raise[Math.min(n-1,i+10)]-raise[i])).toFixed(1).padStart(5),'x',line[i][0].toFixed(0),'z',line[i][1].toFixed(0))
}
const pack=(list,scale,Type)=>Buffer.from(new Type(list.map(v=>Math.round(v*scale))).buffer).toString('base64')
if(!dry){
  // The mapped points, for the test that compares the road with the map.
  writeFileSync(`tools/hillclimbs/${id}-road.json`,JSON.stringify(raw.filter((_,i)=>i%5===0).map(p=>p.map(v=>+v.toFixed(2)))).replaceAll('],[','],\n[')+'\n')
  writeFileSync(`src/route/${id}.js`,`// Generated by tools/hillclimbs/route.mjs. Do not edit by hand.
// Line: © OpenStreetMap contributors, Open Database License 1.0,
// https://www.openstreetmap.org/copyright
// Heights adapted from Copernicus WorldDEM-30, see topography/credits.txt.
export const route={
  // The arrays begin this many metres before the start.
  origin:[${line[0].map(v=>v.toFixed(3))}],lead:${first},length:${length},altitude:${raise[first].toFixed(0)},datum:${datum.toFixed(3)},
  // One bearing per metre, in 1/5000 rad.
  bearings:'${pack(heading,5000,Int16Array)}',
  // Height above ${base} m every 4 m, in centimetres.
  base:${base},heights:'${pack(raise.filter((_,i)=>i%4===0).concat(raise.at(-1)).map(v=>v-base),100,Uint16Array)}'
}
`)
}
