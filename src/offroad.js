import {isGravel} from './surfaces.js'
import {clamp,mix} from './stages.js'
import {smooth,deckAt,roadHeight} from './surface.js'
import {noise} from './noise.js'

const wrap=angle=>Math.atan2(Math.sin(angle),Math.cos(angle))
export const wrapStation=(track,s)=>s-track.length*Math.floor(s/track.length)
const fore=(v,t)=>(t.front?.5:-.5)*v.spec.wheelbase-t.setback
const roadSpeed=(v,slope,bank)=>slope*(v.u*Math.cos(v.yaw)-v.v*Math.sin(v.yaw))+
  bank*(v.v*Math.cos(v.yaw)+v.u*Math.sin(v.yaw))

// The longitudinal coordinate remains useful for split timing, but road
// normals intersect on the inside of a hairpin. Once the tyres reach the
// verge, own an independent world position and integrate it in metres.
function enter(v,p){
  const co=Math.cos(p.heading),si=Math.sin(p.heading)
  const baseRate=roadSpeed(v,p.slope,p.bank)
  v.ride.velocity+=baseRate
  for(const t of v.tyres)t.velocity+=baseRate
  v.field={x:p.x+co*v.offset,z:p.z+si*v.offset,heading:p.heading+v.yaw,
    y:p.y+p.bank*v.offset,grade:p.slope*Math.cos(v.yaw)+p.bank*Math.sin(v.yaw),
    cross:p.bank*Math.cos(v.yaw)-p.slope*Math.sin(v.yaw),
    slope:p.slope,bank:p.bank,referenceRate:baseRate,from:v.s,along:0,missed:false,
    rough:0,air:0}
}

// Rebase all seven vertical degrees of freedom together. While off the
// road the velocities are inertial. A step in terrain height must load the
// springs, never translate the car vertically in a single frame.
function rebase(v,y,grade,cross){
  const f=v.field,r=v.ride
  const dy=f.y-y,dp=f.grade-grade,dr=cross-f.cross
  r.height+=dy-dp*r.offset
  r.pitch+=dp
  r.roll+=dr
  v.roll+=dr;v.pitch+=dp
  v.heave+=dy
  for(let i=0;i<4;i++){
    const t=v.tyres[i],lift=dy+fore(v,t)*dp-t.arm*dr
    v.wheelDrop[i]+=lift
    t.lastRoad+=lift
  }
  f.y=y;f.grade=grade;f.cross=cross
}
export function terrainFrame(v,p,dt){
  const track=v.track,half=track.width*.5
  if(!track.points)return p
  if(!v.field&&Math.abs(v.offset)<half-.51)return p
  if(!v.field)enter(v,p)
  const f=v.field
  const co=Math.cos(v.yaw),si=Math.sin(v.yaw)
  const grade=p.slope*co+p.bank*si,cross=p.bank*co-p.slope*si
  const reference=p.y+p.bank*v.offset
  if(Math.abs(v.offset)<half-.77&&Math.abs(f.along)<.1&&!f.missed){
    rebase(v,reference,grade,cross)
    const rate=roadSpeed(v,p.slope,p.bank)
    v.ride.velocity-=rate
    for(const t of v.tyres){t.velocity-=rate;t.soil=0}
    v.field=null
    return p
  }
  const ca=Math.cos(f.heading),sa=Math.sin(f.heading)
  let height=0,slope=0,bank=0
  for(const t of v.tyres){
    const l=fore(v,t)
    const x=f.x+ca*t.arm+sa*l,z=f.z+sa*t.arm-ca*l
    const a=co*l-si*t.arm,d=v.offset+co*t.arm+si*l
    const raw=v.s+f.along+a/Math.max(.7,1-p.curvature*v.offset)
    const s=track.circuit?wrapStation(track,raw):raw
    const q=track.sample(s)
    const verge=Math.max(0,Math.abs(d)-half,Math.abs(f.along)-1.4)
    const deck=deckAt(track,s)
    // Same shoulder falloff and buried outer strip as the rendered road.
    const blend=smooth(.5,2.22,verge)*(1-deck)
    const ground=v.course?.ground?.(x,z)??q.y+q.bank*d-.048*verge
    const base=q.y+q.bank*d
    const edge=base+roadHeight(clamp(d,-half,half),s,half,isGravel(track,s),track)-.028*verge
    const bridge=v.course?.deck
    const kerb=bridge&&deck>0?deck*bridge.rise*smooth(bridge.kerb-.17,bridge.kerb+.06,Math.abs(d)):0
    const bed=kerb>0?mix(edge,base+bridge.rise,kerb/bridge.rise):
      blend>0?Math.max(ground,mix(edge,ground-.04,blend)):edge
    const soil=clamp(smooth(.74,2.1,verge)*(1-deck),0,1)
    t.soil=soil
    t.soilHeight=bed+soil*(.019*(noise(2.4*x,2.4*z)-.5)+.011*(noise(7*x,7*z)-.5))
    const y=mix(base,bed,blend)
    height+=y*.25
    slope+=y*(t.front?1:-1)*.5/v.spec.wheelbase
    bank+=y*t.side*.5/v.spec.track
  }
  const join=Math.max(smooth(half-.5,half+.96,Math.abs(v.offset)),smooth(.11,2,Math.abs(f.along)))
  f.rough=Math.hypot(slope,bank)*join
  const y=mix(reference,height,join)
  const rise=mix(grade,clamp(slope,-.7,.7),join),tilt=mix(cross,clamp(bank,-.65,.65),join)
  f.referenceRate=mix(f.referenceRate,(y-f.y)/dt,1-Math.exp(-dt*17))
  rebase(v,y,rise,tilt)
  f.slope=rise*co-tilt*si
  f.bank=tilt*co+rise*si
  return {...p,y:y-f.bank*v.offset,slope:f.slope,bank:f.bank}
}

export function fieldPose(v,p){
  const f=v.field
  if(!f)return p
  p.x=f.x;p.z=f.z;p.y=f.y
  p.slope=f.slope;p.bank=f.bank
  return p
}

export function moveField(v,p,transverse,dt){
  const f=v.field
  const co=Math.cos(f.heading),si=Math.sin(f.heading)
  const forward=v.u/Math.hypot(1,f.grade),right=transverse/Math.hypot(1,f.cross)
  const dx=(si*forward+co*right)*dt,dz=(-co*forward+si*right)*dt
  f.x+=dx;f.z+=dz
  f.heading+=v.rate*dt
  const track=v.track,L=track.length
  // Local projection, bounded by actual travel per step. No jumping to
  // an adjacent loop, even if a different strip of asphalt is closer.
  const limit=Math.hypot(dx,dz)*1.57+.00001
  let s=v.s
  for(let i=0;i<2;i++){
    const along=(f.x-p.x)*Math.sin(p.heading)-(f.z-p.z)*Math.cos(p.heading)
    s=clamp(s+along/Math.max(.63,1-p.curvature*v.offset),v.s-limit,v.s+limit)
    p=track.sample(track.circuit?s:clamp(s,track.entryLimit??-4,L))
  }
  v.offset=(f.x-p.x)*Math.cos(p.heading)+(f.z-p.z)*Math.sin(p.heading)
  f.along=(f.x-p.x)*Math.sin(p.heading)-(f.z-p.z)*Math.cos(p.heading)
  v.yaw=wrap(f.heading-p.heading)
  if(track.circuit){
    v.s=wrapStation(track,s)
    return
  }
  if(s>=L&&(Math.abs(v.offset)>track.width*.5+.09||f.missed))f.missed=true
  if(s<L-.35)f.missed=false
  v.s=clamp(s,track.entryLimit??-4,f.missed?L-.05:L)
}

export function moveAcross(v,delta){
  v.offset+=delta
  if(v.field){
    const angle=v.track.sample(v.s).heading
    v.field.x+=Math.cos(angle)*delta
    v.field.z+=Math.sin(angle)*delta
  }
}
