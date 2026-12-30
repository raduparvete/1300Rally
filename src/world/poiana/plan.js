import * as T from 'three'
import {clamp,smooth} from '../core.js'
import {within} from '../sighisoara/town.js'
import {walled} from './sites.js'

// The town as seen from straight above, drawn once from the map. Red marks
// carriageways, green paths, yards and squares, blue the houses, and alpha how
// far a tree has to stay away.
const pitch=2,x0=-760,z0=-2300,wide=1600,deep=1470
export const planFrame=[x0,z0,1/(wide*pitch),1/(deep*pitch)]
function edge(x,z){
  let best=Infinity
  for(let i=0;i<walled.length;i++){
    const a=walled[i],b=walled[(i+1)%walled.length],dx=b[0]-a[0],dz=b[1]-a[1],t=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz))
    best=Math.min(best,Math.hypot(a[0]+dx*t-x,a[1]+dz*t-z))
  }
  return best
}
export function drawPlan(town,taken=[]){
  const data=new Uint8Array(wide*deep*4)
  const strip=(a,b,half,soft,channel,value,keep)=>{
    const dx=b[0]-a[0],dz=b[1]-a[1],span=dx*dx+dz*dz||1,reach=half+Math.max(soft,keep)
    const i0=Math.max(0,Math.floor((Math.min(a[0],b[0])-reach-x0)/pitch)),i1=Math.min(wide-1,Math.ceil((Math.max(a[0],b[0])+reach-x0)/pitch))
    const j0=Math.max(0,Math.floor((Math.min(a[1],b[1])-reach-z0)/pitch)),j1=Math.min(deep-1,Math.ceil((Math.max(a[1],b[1])+reach-z0)/pitch))
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
      const x=x0+(i+.5)*pitch,z=z0+(j+.5)*pitch,t=clamp(((x-a[0])*dx+(z-a[1])*dz)/span)
      const d=Math.hypot(a[0]+dx*t-x,a[1]+dz*t-z)
      if(d>reach)continue
      const k=4*(j*wide+i),v=Math.round(value*(1-smooth(half-.6,half+soft,d)))
      if(v>data[k+channel])data[k+channel]=v
      if(d<half+keep)data[k+3]=Math.max(data[k+3],255)
    }
  }
  for(const {kind,width,points} of town.streets){
    const drive=kind<3&&width>3
    for(let i=1;i<points.length;i++)strip(points[i-1],points[i],width/2,drive?1.4:1,drive?0:1,drive?255:kind===3?170:220,drive?1.4:.2)
  }
  for(const b of [...town.buildings,...taken]){
    if(b.x<x0||b.x>x0+wide*pitch||b.z<z0||b.z>z0+deep*pitch)continue
    const {ring}=b
    for(let i=0;i<ring.length;i++)strip(ring[i],ring[(i+1)%ring.length],.3,b.zone===2?2.4:3.6,1,b.zone===2?120:210,2.3)
    const i0=Math.max(0,Math.floor((b.x-b.r-x0)/pitch)),i1=Math.min(wide-1,Math.ceil((b.x+b.r-x0)/pitch))
    const j0=Math.max(0,Math.floor((b.z-b.r-z0)/pitch)),j1=Math.min(deep-1,Math.ceil((b.z+b.r-z0)/pitch))
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++)if(within(ring,x0+(i+.5)*pitch,z0+(j+.5)*pitch)){const k=4*(j*wide+i);data[k+2]=255;data[k+3]=255}
  }
  // Inside the town walls every square and yard is paved. The edge is soft,
  // for the gardens and the moat outside.
  const [left,right]=[0,1].map(k=>[Math.min,Math.max].map(f=>f(...walled.map(p=>p[k])))),soft=26
  for(let j=Math.floor((right[0]-z0)/pitch);j<(right[1]-z0)/pitch;j++)for(let i=Math.floor((left[0]-x0)/pitch);i<(left[1]-x0)/pitch;i++){
    const x=x0+(i+.5)*pitch,z=z0+(j+.5)*pitch
    if(!within(walled,x,z))continue
    const k=4*(j*wide+i)+1
    data[k]=Math.max(data[k],Math.round(252*smooth(0,soft,edge(x,z))))
  }
  const at=(x,z)=>{const i=Math.floor((x-x0)/pitch),j=Math.floor((z-z0)/pitch);return i<0||j<0||i>=wide||j>=deep?-1:4*(j*wide+i)}
  return {data,
    // No tree and no bush on a street or against a wall.
    taken:(x,z)=>{const k=at(x,z);return k>=0&&data[k+3]>0},
    street:(x,z)=>{const k=at(x,z);return k<0?0:data[k]/255},
    paved:(x,z)=>{const k=at(x,z);return k<0?0:Math.max(data[k],data[k+1],data[k+2])/255}
  }
}
export function planTexture(plan){
  if(plan.texture)return plan.texture
  const map=new T.DataTexture(plan.data,wide,deep,T.RGBAFormat)
  map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;map.generateMipmaps=true;map.needsUpdate=true
  map.name='Plan of the town'
  return plan.texture=map
}
