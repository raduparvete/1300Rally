import {clamp,smooth} from '../core.js'

// The mapped town as baked by tools/sighisoara/town.mjs. Outlines, walls,
// streets and water are © OpenStreetMap contributors under the Open Database
// License 1.0. All positions are in track metres, x east and z south.
const points=list=>{
  const out=[]
  let x=0,z=0
  for(let i=0;i<list.length;i+=2)out.push([(x+=list[i])/10,(z+=list[i+1])/10])
  return out
}
export const zones={citadel:0,old:1,house:2,flats:3,large:4,shed:5,tower:6}
export function signedArea(ring){
  let a=0
  for(let i=0,j=ring.length-1;i<ring.length;j=i++)a+=ring[j][0]*ring[i][1]-ring[i][0]*ring[j][1]
  return a/2
}
export function readTown(bytes){
  const data=typeof bytes==='string'?JSON.parse(bytes):JSON.parse(new TextDecoder().decode(bytes))
  if(!data.license?.includes('OpenStreetMap'))throw Error('Missing town map')
  const buildings=data.buildings.map(([id,zone,levels,...list])=>{
    const ring=points(list)
    // Walk every outline the same way round, with the outside on the left
    // of each edge as seen on the map.
    if(signedArea(ring)<0)ring.reverse()
    let x=0,z=0,r=0
    for(const p of ring){x+=p[0]/ring.length;z+=p[1]/ring.length}
    for(const p of ring)r=Math.max(r,Math.hypot(p[0]-x,p[1]-z))
    return {id,zone,levels,ring,x,z,r,area:signedArea(ring)}
  })
  return {
    buildings,
    walls:data.walls.map(([height,...list])=>({height:height/10,points:points(list)})),
    streets:data.streets.map(([kind,width,...list])=>({kind,width:width/10,points:points(list)})),
    water:data.water.map(points),
    streams:data.streams.map(([width,...list])=>({width:width/10,points:points(list)})),
    park:points(data.park)
  }
}

export function closest(a,b,x,z){
  const dx=b[0]-a[0],dz=b[1]-a[1]
  const t=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1))
  return {x:a[0]+dx*t,z:a[1]+dz*t,t}
}
export function within(ring,x,z){
  let odd=false
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const a=ring[i],b=ring[j]
    if(a[1]>z!==b[1]>z&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])odd=!odd
  }
  return odd
}

// Find what stands near a point without walking the whole town.
export function lookup(list,cell=40){
  const cells=new Map(),key=(i,j)=>i*65536+j
  for(const o of list){
    for(let i=Math.floor((o.x-o.r)/cell);i<=Math.floor((o.x+o.r)/cell);i++)
      for(let j=Math.floor((o.z-o.r)/cell);j<=Math.floor((o.z+o.r)/cell);j++){
        const k=key(i,j)
        if(!cells.has(k))cells.set(k,[])
        cells.get(k).push(o)
      }
  }
  return (x,z,reach=0)=>{
    if(!reach)return cells.get(key(Math.floor(x/cell),Math.floor(z/cell)))||[]
    const found=new Set()
    for(let i=Math.floor((x-reach)/cell);i<=Math.floor((x+reach)/cell);i++)
      for(let j=Math.floor((z-reach)/cell);j<=Math.floor((z+reach)/cell);j++)
        for(const o of cells.get(key(i,j))||[])found.add(o)
    return [...found]
  }
}

// What the ground between the houses is used for, drawn once from the map.
// Red marks carriageways, green paths and squares, blue the strip along the
// walls and alpha whether the paving is stone.
export function* townMap(town,box=[-960,-1580,740,-330],pitch=.8){
  const [x0,z0,x1,z1]=box,width=Math.ceil((x1-x0)/pitch),height=Math.ceil((z1-z0)/pitch)
  const data=new Uint8Array(width*height*4)
  const strip=(list,half,soft,mark)=>{
    for(let n=1;n<list.length;n++){
      const a=list[n-1],b=list[n],reach=half+soft,dx=b[0]-a[0],dz=b[1]-a[1],span=dx*dx+dz*dz||1,limit=reach*reach*1.001
      const i0=Math.max(0,Math.floor((Math.min(a[0],b[0])-reach-x0)/pitch)),i1=Math.min(width-1,Math.ceil((Math.max(a[0],b[0])+reach-x0)/pitch))
      const j0=Math.max(0,Math.floor((Math.min(a[1],b[1])-reach-z0)/pitch)),j1=Math.min(height-1,Math.ceil((Math.max(a[1],b[1])+reach-z0)/pitch))
      for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
        const x=x0+(i+.5)*pitch,z=z0+(j+.5)*pitch,t=clamp(((x-a[0])*dx+(z-a[1])*dz)/span)
        const u=a[0]+dx*t-x,v=a[1]+dz*t-z
        if(u*u+v*v>limit)continue
        const d=Math.hypot(u,v)
        if(d<reach)mark(4*(i+j*width),1-smooth(half-soft*.5,reach,d))
      }
    }
  }
  const raise=(k,v)=>{if(v>data[k])data[k]=v}
  for(const {kind,width:wide,points} of town.streets){
    yield
    const drive=kind<4&&wide>2.4
    strip(points,wide/2,drive?1.1:.7,(k,t)=>{
      raise(k+(drive?0:1),Math.round(255*t))
      if(t>.5)data[k+3]=kind===0?0:kind===3?70:255
    })
  }
  // A paved and swept strip runs along the front of every house.
  for(const b of town.buildings){
    if(b.x<x0-40||b.x>x1+40||b.z<z0-40||b.z>z1+40)continue
    yield
    const ring=[...b.ring,b.ring[0]]
    strip(ring,.5,b.zone===5?1.2:2.4,(k,t)=>raise(k+2,Math.round(255*t)))
    const j0=Math.max(0,Math.floor((b.z-b.r-z0)/pitch)),j1=Math.min(height-1,Math.ceil((b.z+b.r-z0)/pitch))
    const i0=Math.max(0,Math.floor((b.x-b.r-x0)/pitch)),i1=Math.min(width-1,Math.ceil((b.x+b.r-x0)/pitch))
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++)
      if(within(b.ring,x0+(i+.5)*pitch,z0+(j+.5)*pitch))data[4*(i+j*width)+2]=255
  }
  return {data,width,height,frame:[x0,z0,1/(width*pitch),1/(height*pitch)]}
}
