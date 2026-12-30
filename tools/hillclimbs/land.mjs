// Bakes what surrounds a hillclimb: the hills, the ground cover and the skyline.
//   node tools/hillclimbs/land.mjs <costila|poiana> <downloads folder>
// Reads the same downloads as route.mjs, and the road that it wrote.
import {writeFileSync} from 'node:fs'
import {closest,inside} from '../sighisoara/frame.mjs'
import {surveyedRoad} from '../../src/surveyedRoad.js'
import {elements,frame,heights} from './places.mjs'

const [,,id,dir]=process.argv,out='public/topography/'+id
const at=frame(id),surface=heights(dir,at)
const {route}=await import(`../../src/route/${id}.js`)
const road=surveyedRoad(route),line=[...road.entry.toReversed().slice(0,-1),...road.points,...road.exit.slice(1)]
const roadY=p=>p.y+route.altitude+route.datum
const mix=(a,b,t)=>a+(b-a)*t,clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x))
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
const hash=(i,j)=>{const s=Math.sin(i*127.1+j*311.7)*43758.5453;return s-Math.floor(s)}
const noise=(x,z)=>{const i=Math.floor(x),j=Math.floor(z),u=x-i,v=z-j,a=u*u*(3-2*u),b=v*v*(3-2*v);return mix(mix(hash(i,j),hash(i+1,j),a),mix(hash(i,j+1),hash(i+1,j+1),a),b)}
const features=elements(dir,id,'features')
const rings=e=>e.type==='way'?[e.geometry]:(e.members||[]).filter(m=>m.role!=='inner'&&m.geometry).map(m=>m.geometry)
const shapes=(key,test)=>features.filter(e=>test.test(e.tags?.[key]||'')).flatMap(rings).filter(g=>g?.length>1).map(g=>g.filter(Boolean).map(at.toLocal))
const box=ring=>[Math.min(...ring.map(p=>p[0])),Math.max(...ring.map(p=>p[0])),Math.min(...ring.map(p=>p[1])),Math.max(...ring.map(p=>p[1]))]

// --- Ground cover ------------------------------------------------------
// 0 open ground, 1 forest, 2 low scrub, 3 bare rock, 4 built over.
const N=640,cells=new Uint8Array(N*N).fill(at.trees?1:0),cellAt=(x,z)=>[Math.floor(x/10+N/2),Math.floor((z+864)/10+N/2)]
function paint(ring,value){
  const [x0,x1,z0,z1]=box(ring),[i0,j0]=cellAt(x0,z0),[i1,j1]=cellAt(x1,z1)
  for(let j=Math.max(0,j0);j<=Math.min(N-1,j1);j++)for(let i=Math.max(0,i0);i<=Math.min(N-1,i1);i++)
    if(inside(ring,(i+.5-N/2)*10,(j+.5-N/2)*10-864))cells[j*N+i]=value
}
if(at.trees){
  for(const g of shapes('landuse',/^(meadow|grass|farmland|recreation_ground|quarry|cemetery|allotments|village_green|brownfield)$/))paint(g,0)
  for(const g of shapes('natural',/^(grassland|heath|bare_rock|scree)$/))paint(g,0)
  for(const g of shapes('leisure',/^(park|pitch|garden|playground|sports_centre)$/))paint(g,0)
  for(const g of shapes('landuse',/^(residential|industrial|commercial|retail|construction|railway|military)$/))paint(g,4)
  for(const g of shapes('landuse',/^forest$/))paint(g,1)
  for(const g of shapes('natural',/^wood$/))paint(g,1)
}else{
  for(const g of shapes('natural',/^(scrub)$/))paint(g,2)
  for(const g of shapes('landuse',/^forest$/))paint(g,1)
  for(const g of shapes('natural',/^wood$/))paint(g,1)
}
const cover=(x,z)=>{const [i,j]=cellAt(x,z);return i<0||j<0||i>=N||j>=N?+at.trees:cells[j*N+i]}
const tall=at.trees?[0,17,0,0,7.5]:[0,0,0,0,0]
const canopy=(x,z)=>{let s=0;for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)s+=tall[cover(x+i*16,z+j*16)];return s/9}

// --- Hills -------------------------------------------------------------
const kernel=[],reach=at.trees?2:1
for(let i=-reach;i<=reach;i++)for(let j=-reach;j<=reach;j++)if(i*i+j*j<6)kernel.push([i*12,j*12,Math.exp(-(i*i+j*j)/(at.trees?2.4:1.1))])
const total=kernel.reduce((s,r)=>s+r[2],0)
const bare=(x,z)=>kernel.reduce((s,[u,v,w])=>s+w*(surface(x+u,z+v)-canopy(x+u,z+v)),0)/total
const visible=line.filter((p,i)=>i%8===0).map(p=>({x:p.x,z:p.z,lift:roadY(p)-bare(p.x,p.z)}))
const cliffs=shapes('natural',/^cliff$/).map(g=>({g,b:box(g)}))
const side=577,data=Buffer.alloc(side*side*2),grid=new Float32Array(side*side)
for(let j=0;j<side;j++)for(let i=0;i<side;i++)grid[j*side+i]=bare((i-288)*16,(j-288)*16-864)
if(!at.trees){
  // The tile rounds off the edge of the plateau. Where the ground breaks
  // away, put back part of what the averaging took.
  const soft=grid.slice(),value=(i,j)=>soft[clamp(j,0,side-1)*side+clamp(i,0,side-1)]
  for(let j=0;j<side;j++)for(let i=0;i<side;i++){
    let mean=0,n=0,low=1e9,high=-1e9
    for(let u=-3;u<=3;u++)for(let v=-3;v<=3;v++)if(u*u+v*v<11){const h=value(i+u,j+v);mean+=h;n++;low=Math.min(low,h);high=Math.max(high,h)}
    mean/=n
    const h=value(i,j),slope=Math.hypot(value(i+1,j)-value(i-1,j),value(i,j+1)-value(i,j-1))/32
    const x=(i-288)*16,z=(j-288)*16-864
    // More of it where a cliff is mapped.
    let near=1e9
    for(const {g,b} of cliffs)if(x>b[0]-90&&x<b[1]+90&&z>b[2]-90&&z<b[3]+90)
      for(let k=1;k<g.length;k++){const c=closest(g[k-1],g[k],x,z);near=Math.min(near,Math.hypot(c[0]-x,c[1]-z))}
    const strength=.9*smooth(.5,1.1,slope)+1.5*(1-smooth(20,85,near))
    grid[j*side+i]=clamp(h+strength*(h-mean),low-6,high+6)
  }
}
for(let j=0;j<side;j++)for(let i=0;i<side;i++){
  const x=(i-288)*16,z=(j-288)*16-864
  let sum=0,weight=0,least=1e9
  for(const p of visible){const r=(p.x-x)**2+(p.z-z)**2,w=1/(r+500)**2;sum+=w*p.lift;weight+=w;least=Math.min(least,r)}
  const off=Math.sqrt(least)
  grid[j*side+i]+=sum/weight*(1-smooth(at.trees?60:30,at.trees?380:170,off))
  // The tile measures the crowns, so the soil lies below it. Without this
  // the road's own correction would lift the slope that falls away from it.
  if(at.trees&&off<420){
    const roof=surface(x,z)-.62*canopy(x,z)*smooth(6,44,off)
    grid[j*side+i]=mix(Math.min(grid[j*side+i],roof),grid[j*side+i],smooth(300,420,off))
  }
}
for(let k=0;k<grid.length;k++)data.writeUInt16LE(clamp(Math.round((grid[k]-route.datum)*8),0,65535),k*2)
writeFileSync(out+'.bin',data)
const height=(x,z)=>{const u=clamp(x/16+288,0,575.99),v=clamp((z+864)/16+288,0,575.99),i=Math.floor(u),j=Math.floor(v),k=j*side+i;return mix(mix(grid[k],grid[k+1],u-i),mix(grid[k+side],grid[k+side+1],u-i),v-j)}

// First byte: how much grows on a cell. Second: how brightly it reflects.
const land=Buffer.alloc(N*N*2)
for(let j=0;j<N;j++)for(let i=0;i<N;i++){
  const x=(i+.5-N/2)*10,z=(j+.5-N/2)*10-864,kind=cells[j*N+i],n=noise(x*.021,z*.023),m=noise(x*.09,z*.08)
  const slope=Math.hypot(height(x+12,z)-height(x-12,z),height(x,z+12)-height(x,z-12))/24,y=height(x,z)
  let leaf,light
  if(at.trees){
    const crag=smooth(1.02,1.55,slope+.5*(n-.5))
    leaf=kind===1?.9+.09*n:kind===4?.42+.1*m:.62+.12*n;light=kind===1?.13+.16*m:kind===4?.36:.45+.15*m
    leaf=mix(leaf,.36+.2*m,crag);light=mix(light,.42,crag)
  }else{
    // Grass on the plateau, thin and stony towards the summits, juniper on
    // the ledges below it, spruce from about 1,700 m down.
    const crag=smooth(.72,1.2,slope+.45*(n-.5)),worn=smooth(2280,2500,y)*(.4+.6*n)
    leaf=.56+.12*n-.16*worn;light=.42+.18*m
    const juniper=Math.max(kind===2?.8:0,(1-smooth(1960,2150,y+130*(n-.5)))*smooth(.34,.62,m))
    leaf=mix(leaf,.78,juniper);light=mix(light,.24,juniper)
    const spruce=Math.max(kind===1?1:0,1-smooth(1610,1770,y+150*(n-.5)))
    leaf=mix(leaf,.95,spruce);light=mix(light,.12+.08*m,spruce)
    leaf=mix(leaf,.2+.16*m,crag);light=mix(light,.5+.2*n,crag)
  }
  land[2*(j*N+i)]=Math.round(255*clamp(leaf));land[2*(j*N+i)+1]=Math.round(255*clamp(light))
}
writeFileSync(out+'-land.bin',land)

// --- Skyline -----------------------------------------------------------
{
  const bearings=896,bands=64,ring=Buffer.alloc(bearings*(bands+1)*2)
  for(let j=0;j<=bands;j++)for(let i=0;i<bearings;i++){
    const a=i*Math.PI*2/bearings,r=3300+27700*(j/bands)**1.5
    ring.writeUInt16LE(Math.round(4*Math.max(0,surface(Math.sin(a)*r,-864-Math.cos(a)*r)-route.datum)),(j*bearings+i)*2)
  }
  writeFileSync(out+'-ridges.bin',ring)
}
let low=1e9,high=0
for(const h of grid){low=Math.min(low,h);high=Math.max(high,h)}
console.log(`${id}: ground from ${low.toFixed(0)} to ${high.toFixed(0)} m, cover`,[0,1,2,3,4].map(k=>k+':'+(cells.filter(c=>c===k).length/N/N*100).toFixed(0)+'%').join(' '))
for(let s=0;s<=route.length;s+=250){
  const p=road.points[s],c=Math.cos(p.heading),q=Math.sin(p.heading)
  console.log(String(s).padStart(5),'road',roadY(p).toFixed(0),'ground across',[-120,-80,-50,-30,-15,0,15,30,50,80,120].map(d=>(height(p.x+c*d,p.z+q*d)-roadY(p)).toFixed(1).padStart(6)).join(''))
}
