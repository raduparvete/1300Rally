// Writes the footpaths and other tracks around a hillclimb, as the map has them.
//   node tools/hillclimbs/trails.mjs costila <downloads folder>
import {writeFileSync} from 'node:fs'
import {elements,frame} from './places.mjs'
const [,,id,dir]=process.argv,at=frame(id)
const {route}=await import(`../../src/route/${id}.js`),{surveyedRoad}=await import('../../src/surveyedRoad.js')
const road=surveyedRoad(route),line=[...road.entry,...road.points,...road.exit].filter((_,i)=>i%6===0)
const reach=(x,z)=>line.reduce((m,p)=>Math.min(m,(p.x-x)**2+(p.z-z)**2),1e12)**.5
// Drop points that a straight line would pass within 0.3 m of.
function thin(list){
  if(list.length<3)return list
  const [a,b]=[list[0],list.at(-1)],dx=b[0]-a[0],dz=b[1]-a[1],n=Math.hypot(dx,dz)||1
  let far=0,k=0
  for(let i=1;i<list.length-1;i++){
    const t=Math.max(0,Math.min(1,((list[i][0]-a[0])*dx+(list[i][1]-a[1])*dz)/n**2)),d=Math.hypot(list[i][0]-a[0]-t*dx,list[i][1]-a[1]-t*dz)
    if(d>far){far=d;k=i}
  }
  return far<.3?[a,b]:[...thin(list.slice(0,k+1)),...thin(list.slice(k)).slice(1)]
}
const tracks=[],paths=[]
for(const e of elements(dir,id,'roads')){
  const kind=e.tags?.highway
  if(!/^(path|footway|track|service)$/.test(kind))continue
  // Keep the runs of points that come within sight of the road.
  let run=[]
  const flush=()=>{if(run.length>1)(/path|footway/.test(kind)?paths:tracks).push(thin(run).flat().map(v=>+v.toFixed(1)));run=[]}
  for(const p of e.geometry.filter(Boolean).map(at.toLocal))reach(...p)<620?run.push(p):flush()
  flush()
}
const list=l=>'[\n'+l.map(p=>'  '+JSON.stringify(p)).join(',\n')+'\n]'
writeFileSync(`src/route/${id}-trails.js`,`// Written by tools/hillclimbs/trails.mjs from OpenStreetMap, x and z in metres.
// © OpenStreetMap contributors, https://www.openstreetmap.org/copyright (ODbL)
export const tracks=${list(tracks)}
export const paths=${list(paths)}
`)
console.log(tracks.length,'tracks',paths.length,'paths')
