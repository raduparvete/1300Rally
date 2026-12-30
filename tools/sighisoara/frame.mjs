import {readFileSync} from 'node:fs'
// The town in metres: x east, z south. The origin sits so that the 9.2 km
// height grid used by every stage is centred between the hill and the town.
const R=6371008.8,rad=Math.PI/180,lat0=46.2192,lon0=24.7925
export const shift=[200,-1164]
const east=R*rad*Math.cos(lat0*rad),north=R*rad
export const toLocal=p=>[(p.lon-lon0)*east+shift[0],-(p.lat-lat0)*north+shift[1]]
export const toWorld=(x,z)=>({lon:lon0+(x-shift[0])/east,lat:lat0-(z-shift[1])/north})
export const elements=(dir,name)=>JSON.parse(readFileSync(`${dir}/${name}.json`)).elements
export function inside(poly,x,z){
  let hit=false
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const [ax,az]=poly[i],[bx,bz]=poly[j]
    if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)hit=!hit
  }
  return hit
}
export function closest(a,b,x,z){
  const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)))
  return [a[0]+dx*t,a[1]+dz*t]
}
// Outlines as open rings, clockwise seen from above (x east, z south).
export function buildings(dir){
  const list=[]
  for(const e of elements(dir,'buildings')){
    const rings=e.type==='way'?[e.geometry]:(e.members||[]).filter(m=>m.role==='outer'&&m.geometry).map(m=>m.geometry)
    for(const g of rings){
      if(!g||g.length<4)continue
      let p=g.map(toLocal)
      const a=p[0],b=p.at(-1)
      if(Math.hypot(a[0]-b[0],a[1]-b[1])<.05)p=p.slice(0,-1)
      let area=0
      for(let i=0;i<p.length;i++){const [x,z]=p[i],[u,v]=p[(i+1)%p.length];area+=x*v-u*z}
      if(area<0)p.reverse()
      list.push({id:e.id,ring:p,area:Math.abs(area/2),tags:e.tags||{}})
    }
  }
  return list
}
