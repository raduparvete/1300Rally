import {clamp,mix} from './stages.js'
import {sectionOf} from './hubs.js'
import {smooth} from './surface.js'

// Each tyre leaves a short drainage history sampled every 25 cm. This runs
// in the simulation. The graphics trail can be off, or rendered at 30 Hz.
const stride=4,size=32,mask=size-1
export const drainageTrail=()=>new Float64Array(stride*size)

function clearedDepth(t,leading,now,width){
  if(!leading.trail||t.station==null)return 0
  const trail=leading.trail
  // Above 108 km/h the leading wheel travels more than one 25 cm
  // cell per step. Interpolate the actual bracketing tracks instead of
  // repeatedly losing rear traction in the empty cells.
  const centre=Math.round(t.station*4)
  let back=-1,ahead=-1,lo=.54,hi=.54
  for(let bin=centre-2;bin<=centre+2;bin++){
    const i=(bin&mask)*stride
    const age=now-trail[i+2]
    if(age<0||age>.85||trail[i+2]===0)continue
    const d=trail[i]-t.station
    if(d<=0&&-d<lo){lo=-d;back=i}
    if(d>=0&&d<hi){hi=d;ahead=i}
  }
  if(lo+hi>.54){
    if(Math.min(lo,hi)>.19)return 0
    back=ahead=lo<hi?back:ahead
  }
  const f=back===ahead?0:lo/(lo+hi)
  const delta=t.across-mix(trail[back+1],trail[ahead+1],f)
  const age=now-mix(trail[back+2],trail[ahead+2],f)
  const depth=mix(trail[back+3],trail[ahead+3],f)
  return depth*(1-smooth(.012,width*1.12,Math.abs(delta)))*(1-smooth(.1,.85,age))
}

function mark(t,now,speed,depth){
  if(t.station==null||speed<1||(!depth&&!t.trail))return
  const trail=t.trail??=drainageTrail()
  const i=(Math.round(t.station*4)&mask)*stride
  trail[i]=t.station
  trail[i+1]=t.across
  trail[i+2]=now
  trail[i+3]=depth*smooth(1,9,speed)*(.55-.18*t.loose-.17*t.lift)
}

// Partial water support reduces the available contact load AND the slope
// of the force/slip curve. The fit is for the game's narrow road tyres,
// not a measured Dacia tyre. All velocities are m/s and depth is in mm.
export function displaceWater(v,t,oppositeAxle,vx,vy,dt){
  const depth=t.depth
  const speed=Math.hypot(vx,vy)
  const width=sectionOf(v.spec,t.front)??.155
  const trailing=t.front!==(v.u>=0)
  const cleared=depth&&trailing?clearedDepth(t,oppositeAxle,v.elapsed,width):0
  const film=t.freeDepth=Math.max(.0,depth-cleared)
  const ratio=t.load/(v.spec.mass*9.81*.25)
  const gravel=t.loose
  const pressure=clamp(1+.108*(ratio-1),.84,1.14)*Math.sqrt(1+Math.max(0,t.pressureRatio-1.024))
  const velocity=speed/(pressure*(1+.085*gravel))
  const head=1-Math.exp(-film*.34)
  const wedge=smooth(3.6,25.9,velocity)
  const target=(.96-.10*gravel)*wedge*head
  // Water arrives under the leading edge quickly. Rubber recontacts the road
  // progressively as the wedge collapses, including during an emergency stop.
  const tau=target>t.lift?.01+.125/Math.max(4,speed):.038+.066*smooth(3,19,speed)
  t.lift=mix(t.lift,target,1-Math.exp(-dt/tau))
  if(t.lift<1e-6)t.lift=0
  if(!trailing)mark(t,v.elapsed,speed,film)
  // Momentum spent throwing aside a section of water. Apply it at the
  // contact, so a single flooded wheel produces the correct yaw moment.
  const section=width*.001*Math.min(film,16)
  t.waterDrag=Math.min(.235*t.load,500*section*speed*speed*(1.17-.23*gravel))
  t.wash=clamp(t.waterDrag/235,0,1.45)
  return smooth(0,1.65,film)
}
