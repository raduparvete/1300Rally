// The bare hillside under the town. The height tile measures roofs and tree
// tops as well, so take the lower ground around each sample where houses stand.
import {openTiff} from './tiff.mjs'
import {toWorld} from './frame.mjs'

export function hills(dir,houses){
  const dem=openTiff(dir+'/n46e024.tif'),cells=new Map()
  for(const b of houses){
    const c=b.ring.reduce((s,p)=>[s[0]+p[0]/b.ring.length,s[1]+p[1]/b.ring.length],[0,0]),k=Math.round(c[0]/60)+','+Math.round(c[1]/60)
    cells.set(k,(cells.get(k)||0)+b.area)
  }
  // Share of the ground under roofs, over about 180 m.
  function built(x,z){
    let sum=0
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)sum+=cells.get(Math.round(x/60)+i+','+(Math.round(z/60)+j))||0
    return Math.min(1,sum/9/900)
  }
  const surface=(x,z)=>{const p=toWorld(x,z);return dem.sample(p.lon,p.lat)}
  function terrain(x,z){
    const town=built(x,z)
    if(town<.04)return surface(x,z)
    const list=[]
    for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++)if(i*i+j*j<10)list.push(surface(x+i*9,z+j*9))
    list.sort((a,b)=>a-b)
    const low=(list[3]+list[5]+list[7]+list[9])/4
    // The slope itself must survive the filter.
    const mean=list.reduce((a,b)=>a+b)/list.length
    const fall=Math.min(5.5*town,Math.max(0,mean-low)*.75)
    return mean-fall*Math.min(1,town*1.6)
  }
  return {built,surface,terrain}
}
