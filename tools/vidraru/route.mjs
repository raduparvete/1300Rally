// Turns the mapped line of the DN7C into the driven road of the Vidraru stage.
//   node tools/vidraru/route.mjs <downloads folder> [--dry]
// The folder holds osm/roads.json and osm/features.json from the Overpass
// queries in queries.txt, and dem/n45e024.tif, a Copernicus height tile.
import {writeFileSync} from 'node:fs'
import {crest,elements,heights,toLocal,waterLevel} from './frame.mjs'
import {bearings,relax,resample} from './line.mjs'

const dir=process.argv[2],dry=process.argv.includes('--dry')
const ways=new Map(elements(dir,'roads').map(e=>[e.id,e])),surface=heights(dir)
// The DN7C in driving order, from the gorge up to the lake.
const order=[336270715,336270714,365383080,304288131,304288132,619456811,361312668,299843802,299843801,299714947,299714948,
  86100334,86100333,705113138,361312666,130908705,130908704,259206056,812713909]
const same=(a,b)=>Math.abs(a.lat-b.lat)<1e-6&&Math.abs(a.lon-b.lon)<1e-6
const mapped=[],marks=[]
let end=ways.get(order[1]).geometry
end=[end[0],end.at(-1)].some(q=>same(q,ways.get(order[0]).geometry.at(-1)))?ways.get(order[0]).geometry[0]:ways.get(order[0]).geometry.at(-1)
let run=0
for(const id of order){
  const way=ways.get(id),g=same(way.geometry[0],end)?way.geometry:way.geometry.toReversed()
  if(!same(g[0],end))throw Error('The mapped road has a gap at way '+id)
  const from=run
  for(const p of g){
    const q=toLocal(p),last=mapped.at(-1)
    if(last){const d=Math.hypot(q[0]-last[0],q[1]-last[1]);if(d<.05)continue;run+=d}
    mapped.push(q)
  }
  end=g.at(-1)
  marks.push({id,from,to:run,tunnel:!!way.tags.tunnel,bridge:!!way.tags.bridge})
}
const mark=id=>marks.find(m=>m.id===id)
// Metres along the mapped line where the clock starts and stops.
const start=430,finish=4395,lead=245
const raw=resample(mapped).slice(start-lead,finish+lead+1),N=raw.length
const onMap=i=>i+start-lead

// Round the corners between the mapped points, then open the few that are
// tighter than the real bend can be driven.
const tightest=1/14.6,stiff=raw.map(()=>1500),hold=raw.map((_,i)=>i<2||i>N-3?1e6:1)
let path=raw
for(let round=0;round<500;round++){
  path=relax(raw,hold,stiff)
  let sharp=0
  for(let k=3;k<N-3;k++){
    const [a,b,c]=[path[k-3],path[k],path[k+3]],ux=b[0]-a[0],uz=b[1]-a[1],vx=c[0]-b[0],vz=c[1]-b[1]
    const bend=2*Math.abs(Math.atan2(ux*vz-uz*vx,ux*vx+uz*vz))/(Math.hypot(ux,uz)+Math.hypot(vx,vz))
    if(bend<tightest)continue
    sharp++
    for(let j=Math.max(2,k-18);j<Math.min(N-2,k+19);j++)stiff[j]=Math.min(2e5,stiff[j]*(1+.03*(1-Math.abs(j-k)/19)))
  }
  if(!sharp)break
}
const line=resample(path),n=line.length,origin=[]
{
  let k=0
  for(const p of line){
    let best=1e9,at=k
    for(let j=Math.max(0,k-6);j<Math.min(N,k+14);j++){const d=Math.hypot(raw[j][0]-p[0],raw[j][1]-p[1]);if(d<best){best=d;at=j}}
    k=at;origin.push({k:onMap(k),d:best})
  }
}
const station=m=>{let best=0;for(let i=0;i<n;i++)if(Math.abs(origin[i].k-m)<Math.abs(origin[best].k-m))best=i;return best}
const heading=bearings(line)

// The height tile measures tree tops and blurs the gorge. A road built on a
// slope lies near the lower readings around it. Ignore the tile where it
// cannot see the road at all: in the tunnels, on the bridges and the dam.
// The second tunnel opens straight onto the crest, which is 305 m long.
const dam=[mark(86100333).to+2,mark(86100333).to+307]
const hidden=m=>marks.some(t=>(t.tunnel||t.bridge)&&m>t.from-22&&m<t.to+22)||m>dam[0]-34&&m<dam[1]+40
const ground=line.map(([x,z],i)=>{
  const h=heading[i],list=[]
  for(const d of [-20,-10,0,10,20])list.push(surface(x+Math.cos(h)*d,z+Math.sin(h)*d))
  const low=list.sort((a,b)=>a-b)[1]-7
  // The lakeside road never comes down to the water.
  return origin[i].k>dam[1]?Math.max(low,waterLevel+7.5):low
})
const level=line.map((_,i)=>{const m=origin[i].k;return m>dam[0]-3&&m<dam[1]+3})
let raise=ground.map(v=>[v])
{
  const stiffness=origin.map(o=>o.k<dam[0]?6e7:1.6e7)
  let weight=line.map((_,i)=>level[i]?1e6:hidden(origin[i].k)?1e-4:1)
  const target=ground.map((v,i)=>[level[i]?crest:v])
  // Trees only ever add height, so readings above the road count for less.
  for(let round=0;round<30;round++){
    raise=relax(target,weight,stiffness)
    weight=weight.map((w,i)=>level[i]||hidden(origin[i].k)?w:target[i][0]>raise[i][0]?.16:1)
  }
}
raise=raise.map(v=>v[0])
// Limit the climb and the descent as the road was built.
const steep=[-.078,.092]
{
  const pin=level.map((v,i)=>v?crest:raise[i]),cut=Float64Array.from(pin),fill=Float64Array.from(pin)
  for(let i=1;i<n;i++){cut[i]=Math.min(cut[i],cut[i-1]+steep[1]);fill[i]=Math.max(fill[i],fill[i-1]+steep[0])}
  for(let i=n-2;i>=0;i--){cut[i]=Math.min(cut[i],cut[i+1]-steep[0]);fill[i]=Math.max(fill[i],fill[i+1]-steep[1])}
  raise=pin.map((_,i)=>level[i]?crest:(cut[i]+fill[i])/2)
}
{
  const target=raise.map(v=>[v]),weight=level.map(v=>v?1e6:1)
  raise=relax(target,weight,line.map(()=>3e4)).map(v=>v[0])
}
// Old tarmac on a slope settles in long, shallow waves. The dam does not.
raise=raise.map((y,i)=>{
  const m=origin[i].k,quiet=Math.max(0,Math.min(1,Math.max(dam[0]-m,m-dam[1])/40))
  return y+quiet*(.2*Math.sin(i/33)+.06*Math.sin(i/12.3+1))
})
const first=origin.findIndex(o=>o.k===start),last=station(finish),length=last-first
// Put the start line on a whole metre.
const datum=raise[first]%1
raise=raise.map(v=>v-datum)
// Heights in the game count from the start line.
const raiseBase=raise[first]
const base=Math.floor(Math.min(...raise)/10)*10
const curve=line.map((_,i)=>{const a=Math.max(0,i-2),b=Math.min(n-1,i+2);return (heading[b]-heading[a])/(b-a)})
const at=m=>station(m)-first
const span=m=>({from:at(m.from),to:at(m.to)})
const tunnels=[299714948,86100333].map(id=>span(mark(id)))
const bridges=[361312668,299843801].map(id=>span(mark(id)))
// The crest road follows a circle until it turns off onto the east bank.
function circle(points){
  const m=[[0,0,0,0],[0,0,0,0],[0,0,0,0]]
  for(const [x,z] of points){const row=[x,z,1],r=x*x+z*z;for(let i=0;i<3;i++){for(let j=0;j<3;j++)m[i][j]+=row[i]*row[j];m[i][3]+=row[i]*r}}
  for(let i=0;i<3;i++)for(let j=0;j<3;j++)if(j!==i){const f=m[j][i]/m[i][i];for(let k=i;k<4;k++)m[j][k]-=f*m[i][k]}
  const [x,z,c]=m.map((r,i)=>r[3]/r[i])
  return {x:x/2,z:z/2,radius:Math.sqrt(c+x*x/4+z*z/4)}
}
const bank=at(dam[0]),arch=circle(line.slice(first+bank+27,first+bank+257))
const wall={from:bank+8,to:bank+260,crest:[bank,at(dam[1])],water:+(waterLevel-datum-raiseBase).toFixed(2),...Object.fromEntries(Object.entries(arch).map(([k,v])=>[k,+v.toFixed(2)]))}
{
  const grade=raise.map((y,i)=>i?y-raise[i-1]:0),radii=curve.map((k,i)=>[1/Math.max(1e-4,Math.abs(k)),i-first])
  const sharp=radii.filter((r,i)=>i>2&&i<n-3&&r[0]<26&&[1,2,3].every(k=>r[0]<=radii[i-k][0]&&r[0]<=radii[i+k][0]))
  console.log(`length ${length} m, ${first} m before and ${n-1-last} m after`)
  console.log('tunnels',JSON.stringify(tunnels),'bridges',JSON.stringify(bridges),'dam',JSON.stringify(wall))
  console.log('corners under 26 m:',sharp.map(r=>`${r[1]}:${r[0].toFixed(1)}`).join(' '))
  const off=origin.map((o,i)=>[o.d,i-first]).filter(v=>v[0]>1.5)
  console.log(`furthest from the mapped line ${Math.max(...origin.map(o=>o.d)).toFixed(1)} m, over 1.5 m at`,off.filter((v,i)=>!i||v[1]-off[i-1][1]>4).map(v=>v[1]).join(' '))
  console.log(`grade ${Math.min(...grade).toFixed(3)} to ${Math.max(...grade).toFixed(3)}, height ${raise[first].toFixed(1)} to ${raise[last].toFixed(1)}, base ${base}`)
  console.log(`heading ${Math.min(...heading).toFixed(2)} to ${Math.max(...heading).toFixed(2)}`)
  if(dry)for(let i=0;i<n;i+=50)console.log(String(i-first).padStart(5),'road',raise[i].toFixed(1),'tile',surface(...line[i]).toFixed(0),'grade',(10*(raise[Math.min(n-1,i+10)]-raise[i])).toFixed(1).padStart(5),'x',line[i][0].toFixed(0),'z',line[i][1].toFixed(0))
}
const pack=(list,scale,Type)=>Buffer.from(new Type(list.map(v=>Math.round(v*scale))).buffer).toString('base64')
// The mapped points, for the test that compares the road with the map.
if(!dry)writeFileSync('tools/vidraru/road.json',JSON.stringify(mapped.map(p=>p.map(v=>+v.toFixed(2)))).replaceAll('],[','],\n[')+'\n')
if(!dry)writeFileSync('src/route/vidraru.js',`// Generated by tools/vidraru/route.mjs. Do not edit by hand.
// Line, tunnels, bridges and dam: © OpenStreetMap contributors, Open
// Database License 1.0, https://www.openstreetmap.org/copyright
// Heights adapted from Copernicus WorldDEM-30, see topography/credits.txt.
export const route={
  // The arrays begin this many metres before the start.
  origin:[${line[0].map(v=>v.toFixed(3))}],lead:${first},length:${length},altitude:${raise[first].toFixed(0)},datum:${datum.toFixed(3)},
  // One bearing per metre, in 1/5000 rad.
  bearings:'${pack(heading,5000,Int16Array)}',
  // Height above ${base} m every 4 m, in centimetres.
  base:${base},heights:'${pack(raise.filter((_,i)=>i%4===0).concat(raise.at(-1)).map(v=>v-base),100,Uint16Array)}',
  tunnels:${JSON.stringify(tunnels)},
  bridges:${JSON.stringify(bridges)},
  dam:${JSON.stringify(wall)}
}
`)
