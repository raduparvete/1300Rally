// Bakes what surrounds the Sighișoara road: hills, land cover and the town.
//   node tools/sighisoara/town.mjs <downloads folder>
// Reads the same downloads as route.mjs. Writes three files that the game
// loads: a 16 m height grid, a 10 m cover grid and the mapped outlines.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {hills} from './hills.mjs'
import {buildings,elements,toLocal,closest,inside} from './frame.mjs'
import {route} from '../../src/route/sighisoara.js'
import {surveyedRoad} from '../../src/surveyedRoad.js'

const dir=process.argv[2],out='public/topography'
mkdirSync(out,{recursive:true})
const houses=buildings(dir),{built,surface,terrain}=hills(dir,houses)
const road=surveyedRoad(route),line=[...road.entry.toReversed().slice(0,-1),...road.points,...road.exit.slice(1)]

// --- Hills -------------------------------------------------------------
// The grid every stage uses: 577 samples 16 m apart, centred on (0, -864),
// in eighths of a metre above sea level. The road shares its datum.
{
  const side=577,data=Buffer.alloc(side*side*2),rings=[]
  for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)if(i*i+j*j<6)rings.push([i*11,j*11,Math.exp(-(i*i+j*j)/2.6)])
  const total=rings.reduce((a,r)=>a+r[2],0)
  for(let j=0;j<side;j++)for(let i=0;i<side;i++){
    const x=(i-288)*16,z=(j-288)*16-864,town=built(x,z)
    let h
    if(town<.01)h=surface(x,z)
    else{
      const soft=rings.reduce((a,[u,v,w])=>a+w*terrain(x+u,z+v),0)/total,t=Math.min(1,town*9)
      h=surface(x,z)*(1-t)+soft*t
    }
    data.writeUInt16LE(Math.round((h-route.datum)*8),(j*side+i)*2)
  }
  writeFileSync(out+'/sighisoara.bin',data)
}

// --- Land cover --------------------------------------------------------
// 640 cells of 10 m. The first byte is how thickly trees stand, the second
// how much of the ground is town (255), field (128) or rough grass (0).
const features=elements(dir,'features')
const kinds={forest:[250,0],wood:[240,0],scrub:[135,0],orchard:[95,40],wetland:[70,0],cemetery:[80,190],allotments:[45,150],
  farmland:[4,128],meadow:[6,0],grassland:[8,0],park:[70,200],plant_nursery:[60,120]}
{
  const N=640,cover=new Uint8Array(N*N*2),order=['farmland','meadow','grassland','wetland','orchard','allotments','plant_nursery','scrub','cemetery','park','forest','wood']
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){
    const town=built((i+.5-320)*10,(j+.5-320)*10-864)
    cover[2*(j*N+i)]=Math.round(34*Math.min(1,town*3));cover[2*(j*N+i)+1]=Math.round(255*Math.min(1,town*3.2))
  }
  for(const kind of order)for(const e of features){
    const t=e.tags||{}
    if(!e.geometry||![t.landuse,t.natural,t.leisure].includes(kind))continue
    const ring=e.geometry.map(toLocal)
    const xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1]),index=(v,c)=>Math.max(0,Math.min(N-1,Math.floor((v-c)/10+320)))
    for(let j=index(Math.min(...zs),-864);j<=index(Math.max(...zs),-864);j++)for(let i=index(Math.min(...xs),0);i<=index(Math.max(...xs),0);i++){
      const x=(i+.5-320)*10,z=(j+.5-320)*10-864
      if(!inside(ring,x,z))continue
      const k=2*(j*N+i),town=cover[k+1]/255
      cover[k]=Math.round(kinds[kind][0]*(1-.75*town));cover[k+1]=Math.max(kinds[kind][1],kind==='park'||kind==='cemetery'?0:Math.round(255*town))
    }
  }
  writeFileSync(out+'/sighisoara-land.bin',cover)
}

// --- Town --------------------------------------------------------------
const near=(ring,limit)=>{
  let best=limit
  for(let i=0;i<line.length;i+=2)for(let k=0;k<ring.length;k++){
    const a=ring[k],b=ring[(k+1)%ring.length]
    if(Math.abs(a[0]-line[i].x)>best+80&&Math.abs(b[0]-line[i].x)>best+80)continue
    const c=closest(a,b,line[i].x,line[i].z);best=Math.min(best,Math.hypot(c[0]-line[i].x,c[1]-line[i].z))
  }
  return best
}
// Drop points that lie on a straight wall.
function tidy(ring,slack=.14){
  let list=ring.slice(),again=true
  while(again&&list.length>4){
    again=false
    for(let i=0;i<list.length&&list.length>4;i++){
      const a=list[(i+list.length-1)%list.length],p=list[i],b=list[(i+1)%list.length],c=closest(a,b,...p)
      if(Math.hypot(c[0]-p[0],c[1]-p[1])<slack||Math.hypot(a[0]-p[0],a[1]-p[1])<.3){list.splice(i,1);again=true;i--}
    }
  }
  return list
}
const pack=points=>points.map(([x,z],i)=>i?[Math.round(x*10)-Math.round(points[i-1][0]*10),Math.round(z*10)-Math.round(points[i-1][1]*10)]:[Math.round(x*10),Math.round(z*10)]).flat()
// The citadel, seen from its towers. North is up on the map, z points south.
const citadel=[[118,-48],[104,-150],[60,-176],[-10,-214],[-48,-236],[-108,-116],[-180,18],[-196,60],[-206,172],[-150,206],[-96,176],[-22,114],[6,72],[34,34],[70,0]].map(([x,z])=>[x+200,z-1164])
// Old streets below the hill where houses stand wall to wall.
const list=[],centre=ring=>ring.reduce((s,p)=>[s[0]+p[0]/ring.length,s[1]+p[1]/ring.length],[0,0])
for(const b of houses){
  if(b.area<9||b.tags.barrier==='city_wall')continue
  const t=b.tags,c=centre(b.ring)
  const zone=t.man_made==='tower'||t.historic==='tower'?6:inside(citadel,...c)?0:t.building==='apartments'||t.building==='dormitory'?3:
    /industrial|hospital|train_station|retail|office|commercial|school|public/.test(t.building)||b.area>900?4:t.building==='garage'||b.area<26?5:t.historic?1:2
  list.push([b.id,zone,Math.round(Number(t['building:levels'])||0),...pack(tidy(b.ring))])
}
const wide={trunk:85,primary:80,secondary:72,tertiary:64,trunk_link:55,unclassified:50,residential:48,living_street:44,pedestrian:46,service:34,track:28,steps:20,footway:18,path:13}
const kindOf=t=>t.highway==='steps'?4:/sett|paving|paved/.test(t.surface)?1:/cobble|pebble/.test(t.surface)?2:/unpaved|ground|gravel|dirt|grass|compacted|sand|rock/.test(t.surface)||/track|path/.test(t.highway)?3:0
const streets=[]
for(const e of elements(dir,'roads')){
  const t=e.tags||{},w=wide[t.highway]
  if(!w||!e.geometry||t.tunnel||t.indoor)continue
  const points=e.geometry.map(toLocal)
  if(near(points,1201)>1200)continue
  streets.push([kindOf(t),Number(t.width)?Math.round(Number(t.width)*10):w,...pack(points)])
}
const walls=[],water=[],streams=[]
let park
for(const e of features){
  const t=e.tags||{}
  if(!e.geometry)continue
  const points=e.geometry.map(toLocal)
  if(t.leisure==='park'&&t.name==='Hermann Oberth')park=pack(points.slice(0,-1))
  if(/wall/.test(t.barrier||''))walls.push([t.barrier==='city_wall'?55:Math.round((Number(t.height)||2.4)*10),...pack(points)])
  else if(t.barrier==='fence')walls.push([12,...pack(points)])
  else if(t.natural==='water'&&near(points,1501)<1500)water.push(pack(points.slice(0,-1)))
  else if(t.waterway==='stream'&&!t.tunnel&&near(points,1001)<1000)streams.push([Math.round((Number(t.width)||2.2)*10),...pack(points)])
}
const town={
  license:'Outlines of buildings, walls, streets and water © OpenStreetMap contributors, Open Database License 1.0, https://www.openstreetmap.org/copyright. This adapted database stays under the same license.',
  units:'Decimetres, x east and z south. The first point is absolute, the rest are steps.',
  buildings:list,walls,streets,water,streams,park
}
writeFileSync(out+'/sighisoara-town.json',JSON.stringify(town).replace(/\],\[/g,'],\n['))
const count=k=>list.filter(b=>b[1]===k).length
console.log('buildings',list.length,'by zone',[0,1,2,3,4,5,6].map(count).join(' '),'walls',walls.length,'streets',streets.length,'water',water.length,'streams',streams.length)
// Which outlines reach into the lane a car needs?
const inLane=[]
for(const b of houses){
  let from=1e9,to=-1e9
  for(let i=0;i<line.length;i++)for(const d of [-1.9,0,1.9]){
    const p=line[i],x=p.x+Math.cos(p.heading)*d,z=p.z+Math.sin(p.heading)*d
    if(Math.abs(b.ring[0][0]-x)<90&&Math.abs(b.ring[0][1]-z)<90&&inside(b.ring,x,z)){from=Math.min(from,p.s);to=Math.max(to,p.s)}
  }
  if(to>=from)inLane.push(`${b.id} ${from}–${to} ${b.tags.name||''}`)
}
console.log('in the lane:\n '+inLane.join('\n '))
