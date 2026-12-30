// Bakes the mapped town beside a hillclimb: outlines, streets and city walls.
//   node tools/hillclimbs/town.mjs poiana <downloads folder>
// Writes the format that src/world/sighisoara/town.js reads. Houses that no
// place on the road can see are left out.
import {readFileSync,writeFileSync} from 'node:fs'
import {closest,inside} from '../sighisoara/frame.mjs'
import {surveyedRoad} from '../../src/surveyedRoad.js'
import {rangeSampler} from '../../src/world/relief.js'
import {elements,frame} from './places.mjs'

const [,,id,dir]=process.argv,out='public/topography/'+id
const at=frame(id),{route}=await import(`../../src/route/${id}.js`),{stages}=await import('../../src/stages.js')
const road=surveyedRoad(route),line=[...road.entry.toReversed().slice(0,-1),...road.points,...road.exit.slice(1)]
const track=stages.find(t=>t.id===id),hills=rangeSampler(new Uint8Array(readFileSync(out+'.bin')).buffer,track.startAltitude)
const rings=e=>(e.type==='way'?[e.geometry]:(e.members||[]).filter(m=>m.role!=='inner'&&m.geometry).map(m=>m.geometry)).filter(Boolean).map(g=>g.filter(Boolean).map(at.toLocal))
const centre=ring=>ring.reduce((s,p)=>[s[0]+p[0]/ring.length,s[1]+p[1]/ring.length],[0,0])
const area=ring=>Math.abs(ring.reduce((s,p,i)=>{const q=ring[(i+1)%ring.length];return s+p[0]*q[1]-q[0]*p[1]},0)/2)
const reach=(ring,limit)=>{
  let best=limit
  const [cx,cz]=centre(ring),r=Math.max(...ring.map(p=>Math.hypot(p[0]-cx,p[1]-cz)))
  for(let i=0;i<line.length;i+=2){
    const p=line[i]
    if(Math.hypot(p.x-cx,p.z-cz)>best+r)continue
    for(let k=0;k<ring.length;k++){const c=closest(ring[k],ring[(k+1)%ring.length],p.x,p.z);best=Math.min(best,Math.hypot(c[0]-p.x,c[1]-p.z))}
  }
  return best
}
// Is any of it in view from the road? The hills decide, not the trees.
const cell=12,known=new Map(),land=(x,z)=>{
  const i=Math.round(x/cell),j=Math.round(z/cell),k=i*100003+j
  if(!known.has(k))known.set(k,hills(i*cell,j*cell))
  return known.get(k)
}
const eyes=line.filter((p,i)=>i%30===0)
function seen([x,z],top){
  for(const p of eyes){
    const d=Math.hypot(p.x-x,p.z-z)
    if(d>3000)continue
    const y=p.y+1.6
    let clear=true
    for(let q=24;q<d-20&&clear;q+=24){const k=q/d;clear=land(p.x+(x-p.x)*k,p.z+(z-p.z)*k)<=y+(top-y)*k}
    if(clear)return true
  }
  return false
}
function tidy(ring,slack){
  let list=ring.slice(),again=true
  if(Math.hypot(list[0][0]-list.at(-1)[0],list[0][1]-list.at(-1)[1])<.05)list.pop()
  while(again&&list.length>4){
    again=false
    for(let i=0;i<list.length&&list.length>4;i++){
      const a=list[(i+list.length-1)%list.length],p=list[i],b=list[(i+1)%list.length],c=closest(a,b,...p)
      if(Math.hypot(c[0]-p[0],c[1]-p[1])<slack||Math.hypot(a[0]-p[0],a[1]-p[1])<.3){list.splice(i,1);again=true;i--}
    }
  }
  return list
}
// The same for a line, which keeps its two ends.
const thin=points=>points.filter((p,i)=>{
  if(!i||i===points.length-1)return true
  const c=closest(points[i-1],points[i+1],...p)
  return Math.hypot(c[0]-p[0],c[1]-p[1])>.25
})
const pack=points=>points.map(([x,z],i)=>i?[Math.round(x*10)-Math.round(points[i-1][0]*10),Math.round(z*10)-Math.round(points[i-1][1]*10)]:[Math.round(x*10),Math.round(z*10)]).flat()

// The old town within its walls, and the Schei quarter outside the gate.
const oldTown=[[1060,-830],[1050,-950],[1130,-1080],[1190,-1200],[1290,-1310],[1480,-1400],[1720,-1380],[1860,-1330],[1990,-1120],[1890,-1030],[1600,-830],[1475,-715],[1300,-505],[1230,-600],[1110,-750]]
const list=[],tally={}
for(const e of elements(dir,id,'buildings'))for(const g of rings(e)){
  if(g.length<4)continue
  const t=e.tags||{},c=centre(g),size=area(g)
  if(size<9||Math.abs(c[0])>2650||c[1]<-3400||c[1]>1500)continue
  const d=reach(g,2600)
  if(size<24&&d>220||size<45&&d>900||d>=2600)continue
  if(d>260&&!seen(c,hills(...c)+9))continue
  const old=inside(oldTown,...c)
  const zone=t.man_made==='tower'||t.historic==='castle'||t.historic==='city_gate'?6:t.building==='garage'||t.building==='garages'||size<30?5:
    /apartments|dormitory|hotel/.test(t.building)||t.tourism==='hotel'?3:/industrial|hospital|retail|office|commercial|school|public|university|college|government/.test(t.building)||size>900?4:old?1:2
  tally[zone]=(tally[zone]||0)+1
  list.push([e.id,zone,Math.round(Number(t['building:levels'])||0),...pack(tidy(g,d<150?.14:d<700?.35:.7))])
}
const wide={trunk:85,primary:80,secondary:72,tertiary:64,trunk_link:55,primary_link:50,secondary_link:50,unclassified:50,residential:48,living_street:44,pedestrian:46,service:34,track:28,steps:20,footway:18,path:13}
const kindOf=t=>t.highway==='steps'?4:/sett|paving|paved/.test(t.surface)?1:/cobble|pebble/.test(t.surface)?2:/unpaved|ground|gravel|dirt|grass|compacted|sand|rock/.test(t.surface)||/track|path/.test(t.highway)?3:0
const streets=[],courseWays=new Set(at.ways.map(q=>q.id??q))
for(const e of elements(dir,id,'roads')){
  const t=e.tags||{},w=wide[t.highway]
  if(!w||!e.geometry||t.tunnel||t.indoor||courseWays.has(e.id))continue
  const points=e.geometry.map(at.toLocal),c=centre(points)
  if(Math.abs(c[0])>2500||c[1]<-3000||c[1]>1200)continue
  const d=reach(points,1801)
  if(d>1800||/footway|path|steps|service/.test(t.highway)&&d>320)continue
  streets.push([kindOf(t),Math.round((Number(t.width)||0)*10)||w,...pack(thin(points))])
}
// The course is driven road from 182 m before the start. Below that its
// street runs on as part of the town, down to the first junction.
{
  const below=elements(dir,id,'roads').find(e=>e.id===(at.ways[0].id??at.ways[0])).geometry.map(at.toLocal),end=road.entry[178],from=[end.x,end.z]
  const back=p=>(p[0]-end.x)*-Math.sin(end.heading)+(p[1]-end.z)*Math.cos(end.heading)
  const rest=below.filter(p=>back(p)>0).sort((a,b)=>back(a)-back(b))
  if(rest.length)streets.push([0,Math.round(track.width*10),...pack([from,...rest])])
}
const walls=[]
for(const e of elements(dir,id,'features')){
  const t=e.tags||{}
  if(!e.geometry||t.barrier!=='city_wall'&&t.barrier!=='wall')continue
  const points=e.geometry.map(at.toLocal)
  if(reach(points,1500)<1500)walls.push([t.barrier==='city_wall'?75:24,...pack(points)])
}
writeFileSync(out+'-town.json',JSON.stringify({
  license:'Outlines of buildings, walls and streets © OpenStreetMap contributors, Open Database License 1.0, https://www.openstreetmap.org/copyright. This adapted database stays under the same license.',
  units:'Decimetres, x east and z south. The first point is absolute, the rest are steps.',
  buildings:list,walls,streets,water:[],streams:[],park:[]
}).replace(/\],\[/g,'],\n['))
console.log('buildings',list.length,JSON.stringify(tally),'streets',streets.length,'walls',walls.length)
