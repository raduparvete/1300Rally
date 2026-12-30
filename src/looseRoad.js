import {isGravel} from './surfaces.js'
import {clamp} from './stages.js'
import {wrapStation} from './offroad.js'
import {roadGrid} from './roadGrid.js'
import {liaisonLength} from './liaison.js'

// Spans run from the earlier row to the later row. A binary search of
// their oriented lines finds the triangle under a part without tracing
// every road triangle, including at the uneven edges of a pothole.
function height(a,b,ends,x,z){
  let left=0,right=ends.length/2-1
  while(left+1<right){
    const mid=(left+right)>>1,i=3*ends[mid*2],j=3*ends[mid*2+1]
    if((b[j]-a[i])*(z-a[i+2])>=(b[j+2]-a[i+2])*(x-a[i]))left=mid
    else right=mid
  }
  const i=3*ends[left*2],j=3*ends[left*2+1]
  const first=ends[right*2]!==ends[left*2]
  const c=first?a:b,k=first?i+3:j+3
  const bx=b[j]-a[i],bz=b[j+2]-a[i+2],cx=c[k]-a[i],cz=c[k+2]-a[i+2]
  const det=bx*cz-bz*cx,dx=x-a[i],dz=z-a[i+2]
  const u=(dx*cz-dz*cx)/det,v=(dz*bx-dx*bz)/det
  // The tangent estimate can straddle a row boundary. Retry on the
  // requested side, but stop at the two outer edges of the entire strip.
  if(first&&u< -1e-8)return -Infinity
  if(!first&&u+v>1+1e-8)return Infinity
  if(v< -1e-8||u< -1e-8||u+v>1+1e-8)return NaN
  return a[i+1]+u*(b[j+1]-a[i+1])+v*(c[k+1]-a[i+1])
}

// Damage surveys are immutable and shared by replay forks. Keep only the
// strips and rows ever reached by loose bodies. Float32 rounding here is
// the same as writing position attributes, even in a headless simulation.
const surfaces=new WeakMap()
function roadSurface(track,damage,ground){
  const key=damage||track
  let cache=surfaces.get(key)
  if(!cache||cache.track!==track)surfaces.set(key,cache={track,profiles:new WeakMap()})
  const saved=cache.profiles.get(ground||track)
  if(saved)return saved
  const grid=roadGrid(track,damage||[]),strips=[],rows=new Map(),vertex={}
  grid.strips((start,end)=>strips.push({start,end}))
  strips.sort((a,b)=>a.start-b.start)
  const start=strips[0].start,end=strips[strips.length-1].end
  let current
  function row(s){
    if(track.circuit&&s===track.length)s=0
    let data=rows.get(s)
    if(data)return data
    const frame=grid.row(s),columns=frame.columns
    const pos=new Float32Array(columns.length*3)
    let j=0
    for(const d of columns){
      grid.vertex(frame,d,ground,vertex)
      pos[j++]=vertex.x;pos[j++]=vertex.y;pos[j++]=vertex.z
    }
    data={columns,pos}
    rows.set(s,data)
    return data
  }
  function sample(s,x,z){
    // At either end of a liaison, project onto the last triangle first.
    // Its actual edges, rather than a rounded station, bound the road.
    if(!track.circuit)s=clamp(s,start,end-1e-6)
    for(let n=0;n<5;n++){
      if(track.circuit){
        s=wrapStation(track,s)
        // A tiny negative projection at the stripe can round to a full lap.
        if(s===track.length)s=0
      }
      if(!current||s<current.start||s>=current.end){
        current=strips.find(q=>s>=q.start&&s<q.end)
        if(!current)return NaN
        current.stations??=grid.section(current.start,current.end).rows
      }
      const list=current.stations
      let a=0,b=list.length-1
      while(a+1<b){
        const mid=(a+b)>>1
        if(list[mid]<=s)a=mid
        else b=mid
      }
      const first=row(list[a]),second=row(list[b])
      first.ends??=grid.join(first.columns,second.columns)
      const y=height(first.pos,second.pos,first.ends,x,z)
      if(y===-Infinity)s=list[a]-1e-6
      else if(y===Infinity)s=list[b]
      else return y
    }
    return NaN
  }
  cache.profiles.set(ground||track,sample)
  return sample
}

export function contactCourse(v,k,ground){
  // The rendered triangle strips follow the actual surveyed limits,
  // even when a closing shot permits the car to coast beyond the line.
  const track=v.track.measuredRoad??v.track,half=track.width*.5
  const surface=!!track.points
  let s=k.s,p=track.sample(s),si=Math.sin(p.heading),co=Math.cos(p.heading),sample
  const overpass=v.course?.deck
  const course={get gravel(){return isGravel(track,s)},get station(){return s},get sample(){return p},ground(x,z){
    let dx=x-p.x,dz=z-p.z,run=dx*si-dz*co
    if(Math.abs(run)>1.15){
      s+=run/clamp(1-(p.curvature||0)*(dx*co+dz*si),.55,1.55)
      if(track.circuit)s=wrapStation(track,s)
      else s=clamp(s,track.entryLimit??(surface?-liaisonLength:0),track.length+(surface?liaisonLength:0))
      p=track.sample(s)
      si=Math.sin(p.heading);co=Math.cos(p.heading)
      dx=x-p.x;dz=z-p.z
      run=dx*si-dz*co
    }
    const cross=dx*co+dz*si,d=Math.abs(cross)
    course.onRoad=d<half+.38&&Math.abs(run)<2
    if(surface&&d<half+2.55&&Math.abs(run)<2){
      // The shoulder was graded against bare earth. Keep a roadside
      // boulder at its own footprint instead of baking it into the road.
      sample??=roadSurface(track,v.damage,v.course?.terrain??ground)
      const station=s+run/clamp(1-(p.curvature||0)*cross,.55,1.55)
      const y=sample(station,x,z)
      if(Number.isFinite(y))return d>half&&ground?Math.max(y,ground(x,z)):y
    }
    if(ground&&(surface||!course.onRoad))return ground(x,z)
    return p.y+(p.bank||0)*cross+(p.slope||0)*run
  },deck:overpass,onRoad:true}
  return course
}
