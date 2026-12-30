import {clamp} from './stages.js'
import {stubRadius} from './hubs.js'
import {parts} from './parts.js'

// Rates at the wheel, in SI units. The Dacia has an independent wishbone
// front end and a rigid, non-driven rear axle with trailing links. These
// are game setups, chosen by ride frequency, stance and axle balance.
export const touring={
  front:{mass:31.2,spring:21000,compression:956,rebound:1750,bar:6950,centre:.094},
  rear: {mass:28.7,spring:14600,compression:722,rebound:1420,bar:1190,centre:.196},
  rollInertia:293,pitchInertia:991,tyreRate:161000,
  jounce:.075,droop:.093,antiDive:.123,beamInertia:19.2,
  trail:.025,scrubRadius:.029,camberGain:.81,compliance:.058,tyreResponse:.298
}
// The Break carries most of its added load behind the back seats. The
// firmer rear coils and longer dampers keep the laden ride frequencies
// close to the saloon's while the roof and hatch add roll/pitch inertia.
export const estate={
  ...touring,
  rear:{...touring.rear,mass:29.3,spring:17300,compression:836,rebound:1650,bar:1370},
  rollInertia:324,pitchInertia:1137,beamInertia:19.7,droop:.103
}
export const tarmac={
  ...touring,
  front:{mass:32.7,spring:25300,compression:1190,rebound:2220,bar:8560,centre:.082},
  rear: {mass:29.3,spring:18900,compression:917,rebound:1620,bar:3240,centre:.19},
  rollInertia:282,pitchInertia:1021,tyreRate:177000,
  jounce:.061,droop:.084,antiDive:.16,beamInertia:20.1,
  trail:.028,scrubRadius:.034,camberGain:.95,compliance:.044,tyreResponse:.266
}
export const roughRoad={
  ...tarmac,
  front:{mass:32.9,spring:22900,compression:1230,rebound:2020,bar:6380,centre:.106},
  rear: {mass:29.6,spring:16500,compression:977,rebound:1580,bar:2680,centre:.21},
  jounce:.094,droop:.103,tyreRate:169000,tyreResponse:.27
}
export const coupe={
  ...tarmac,
  front:{mass:31.6,spring:23300,compression:1080,rebound:1960,bar:7770,centre:.086},
  rear:{mass:28.6,spring:16800,compression:825,rebound:1530,bar:2220,centre:.184},
  rollInertia:266,pitchInertia:925,tyreRate:168000,beamInertia:19,
  jounce:.062,droop:.081,tyreResponse:.272,compliance:.051
}
// Rear half-shafts pivot inboard on the 1100. As the wheel rises the
// outer end of its shaft rises too, changing camber on that side only.
export const swingAxle={
  ...touring,
  front:{mass:25.8,spring:14600,compression:697,rebound:1305,bar:5660,centre:.097},
  rear:{mass:27.3,spring:20700,compression:915,rebound:1700,bar:0,centre:.298},
  swingLength:.521,rearStatic:.022,camberGain:.72,trail:.028,scrubRadius:.023,
  rollInertia:229,pitchInertia:817,tyreRate:149000,jounce:.074,droop:.072,
  antiDive:.077,tyreResponse:.282,compliance:.068
}
// Reinforced front and live rear with a pair of longitudinal leaf packs.
// The helper leaves pick up progressively beyond 45 mm bump travel.
export const utility={
  ...touring,
  front:{mass:38.2,spring:26700,compression:1250,rebound:2060,bar:8680,centre:.126},
  rear:{mass:49.3,spring:31300,compression:1130,rebound:1940,bar:0,centre:.302,
    helper:17800,friction:118},
  rollInertia:391,pitchInertia:1653,tyreRate:213000,jounce:.114,droop:.136,beamInertia:30.3,
  antiDive:.094,tyreResponse:.328,trail:.031,scrubRadius:.038,camberGain:.74,compliance:.06
}

// The Logan rides on struts and a torsion beam: soft springs, long travel
// and a front roll centre close to the road, so it leans before it slides.
export const family={
  ...touring,
  front:{mass:33.4,spring:20800,compression:1010,rebound:1870,bar:7900,centre:.071},
  rear:{mass:27.2,spring:18100,compression:826,rebound:1540,bar:3100,centre:.128},
  rollInertia:352,pitchInertia:1312,tyreRate:187000,beamInertia:15.8,
  jounce:.083,droop:.101,antiDive:.098,trail:.024,scrubRadius:.013,camberGain:.42,compliance:.054,tyreResponse:.281
}

// Coordinates relative to the tangent plane at the centre of the wheelbase,
// positive up. Body modes are integrated about the sprung centre of mass.
// The assembly starts in equilibrium, so spring forces are increments over
// static preload. No separate weight transfer multiplier is applied to tyres.
export function rideState(c){
  const k=c.suspension||touring
  const sprung=c.mass-2*(k.front.mass+k.rear.mass)
  const share=(c.mass*c.frontShare-2*k.front.mass)/sprung
  return {sprung,share,offset:(.5-share)*c.wheelbase,
    height:0,velocity:0,roll:0,pitch:0,ax:0,ay:0,base:0,
    beamRatio:k.swingLength?1:k.rear.mass*c.track*c.track*.5/k.beamInertia}
}

// Progressive rubber bump stops and the much softer extension stops.
// Damper bleed flattens the curve beyond the low-speed piston regime.
export function supportForce(travel,velocity,axle,k){
  const knee=.155,rate=velocity>0?axle.compression:axle.rebound
  const bleed=Math.abs(velocity)/(1+Math.abs(velocity)/knee)
  const damper=rate*(.61*velocity+.69*Math.sign(velocity)*bleed)
  const stop=Math.max(0,travel-k.jounce),limit=Math.min(0,travel+k.droop)
  const leaf=axle.helper?axle.helper*Math.max(0,travel-.045)+axle.friction*Math.tanh(velocity*27):0
  return axle.spring*travel+damper+stop*(58000+stop*3100000)+limit*(83700-limit*2400000)+leaf
}

const tyreRate=(t,k)=>k.tyreRate*(.54+.46*t.pressureRatio)
function wheelLoss(t,radius){
  if(t.bare)return radius-stubRadius
  if(!t.flat&&!t.rim&&!t.armLoss)return 0
  return (t.flat||0)*(.047+.004*Math.cos(t.spin*2))
    +(t.rim||0)*.012*(1-Math.cos(t.spin))+.038*(t.armLoss||0)**3
}

// Place a newly aligned car on its four contact patches before the first
// frame. At rest the only load above static preload is a diagonal pair
// opposed by the other diagonal. Solve that twist using the compliance
// of the tyre, spring and anti-roll bar, leaving a plane under the body.
export function settleRide(v,p){
  const c=v.spec,k=c.suspension||touring,r=v.ride
  const hubs=v.wheelDrop
  const compliance=v.tyres.map((t,i)=>{
    const axle=t.front?k.front:k.rear
    hubs[i]=t.road-wheelLoss(t,c.wheelRadius)
    return 1/tyreRate(t,k)+1/(axle.spring+2*axle.bar)
  })
  const twist=(hubs[0]+hubs[3]-hubs[1]-hubs[2])/compliance.reduce((a,b)=>a+b)
  const body=v.tyres.map((t,i)=>{
    const load=i===0||i===3?twist:-twist
    const mount=hubs[i]-load*compliance[i]
    hubs[i]-=load/tyreRate(t,k)
    t.spring=mount
    t.compression=hubs[i]-mount
    t.restLoad=.5*c.mass*9.81*(t.front?c.frontShare:1-c.frontShare)
    t.vertical=t.peakLoad=t.restLoad+load
    return mount
  })
  const front=(body[0]+body[2])*.5,rear=(body[1]+body[3])*.5
  v.heave=(front+rear)*.5+(c.rideLift||0)
  r.height=front*r.share+rear*(1-r.share)
  v.pitch=r.pitch=(front-rear)/c.wheelbase
  v.roll=r.roll=(body[0]-body[2])/c.track
  // Match the zero-speed road-frame accelerations returned by tyreForces.
  v.ax=r.ax=-9.81*p.slope
  v.ay=r.ay=-9.81*p.bank
  alignWheels(v,k)
}

function alignWheels(v,k){
  const r=v.ride
  const beamTilt=Math.atan2(v.wheelDrop[3]-v.wheelDrop[1],v.tyres[3].arm-v.tyres[1].arm)
  for(const t of v.tyres){
    t.normal=t.bare?0:t.vertical/t.restLoad
    const rear=k.swingLength?
      -r.roll+t.side*(k.rearStatic+Math.asin(clamp(t.compression/k.swingLength,-.29,.29))):beamTilt
    t.camber=(t.front?clamp(-r.roll+t.side*k.camberGain*t.compression,-.19,.19):rear)+(t.bent||0)
    t.lastRoad=t.road
  }
}

// Solve the seven vertical degrees of freedom together. Ground forces can
// only push a tyre. A wheel which leaves the ground still spins and the
// damper slows its extension until it touches down again.
export function solveRide(v,p,dt){
  if(!(dt>0))return
  const c=v.spec,k=c.suspension||touring,r=v.ride
  const wheels=v.tyres,hubs=v.wheelDrop
  const n=4,h=dt/n,L=c.wheelbase,B=c.track
  const down=c.mass*9.81
  const verticalSpeed=v.u*Math.cos(v.yaw)-v.v*Math.sin(v.yaw)
  const grade=!v.field&&v.track.points?(v.track.sample(v.s+1).slope-v.track.sample(v.s-1).slope)*.5:0
  r.base=clamp(grade*verticalSpeed*verticalSpeed,-21,23)
  const bankAccel=9.81*(p.bank*Math.cos(v.yaw)-p.slope*Math.sin(v.yaw))
  const slopeAccel=9.81*(p.slope*Math.cos(v.yaw)+p.bank*Math.sin(v.yaw))
  const lateral=r.ay+bankAccel,longitudinal=r.ax+slopeAccel
  const corner=c.mass*lateral,braking=c.mass*longitudinal*c.cgHeight
  const rollCentre=c.frontShare*k.front.centre+(1-c.frontShare)*k.rear.centre
  // Wings push on the sprung body over each axle with the square of the
  // air speed. Only cars that have them carry a downforce in their setup.
  // A torn-off spoiler or wing takes most of its share along.
  const air=c.downforce&&v.u>0?v.u*v.u:0,gone=air&&v.condition?.missing||0
  const lead=air?c.downforce.front*(gone&parts.front?.3:1):0,trail=air?c.downforce.rear*(gone&parts.wing?.12:1):0
  const press=(lead+trail)*air
  const noseDown=air?L*((1-r.share)*lead-r.share*trail)*air:0
  const rollMoment=-corner*(c.cgHeight-rollCentre)
  const pitchMoment=braking*(1-k.antiDive)
  for(const t of wheels){
    const axle=t.front?k.front:k.rear
    const weight=t.front?c.frontShare:1-c.frontShare
    t.restLoad=.5*weight*down
    t.lever=L*(t.front?1-r.share:-r.share)-t.setback
    t.geometric=-corner*t.side*weight*axle.centre/B+(t.front?-1:1)*.5*k.antiDive*braking/L
    t.bedRate=(t.road-t.lastRoad)/dt
    // Hub travel evolves at 480 Hz. Wheel spin, rim and puncture damage
    // change only between solves, so this radius is fixed for all four steps.
    t.radiusLoss=wheelLoss(t,c.wheelRadius)
    t.vertical=0
    t.peakLoad=0
  }
  for(let j=1;j<=n;j++){
    // The pair of arms on an anti-roll bar see relative wheel travel,
    // including the movement of the chassis mounts above them.
    for(let i=0;i<4;i++){
      const t=wheels[i]
      t.spring=r.height+r.pitch*t.lever-r.roll*t.arm
      t.damper=r.velocity+v.pitchRate*t.lever-v.rollRate*t.arm
      t.compression=hubs[i]-t.spring
      t.stroke=t.velocity-t.damper
    }
    let lift=0,pitch=pitchMoment
    for(let i=0;i<4;i++){
      const t=wheels[i],a=t.front?k.front:k.rear
      const torsion=a.bar*(t.compression-wheels[i^2].compression)
      const stroke=t.stroke*(1-.81*(t.damperLoss||0))
      // The battle conversions have hydraulic bump stops. Dissipate
      // landing energy near full compression, especially when the light
      // nose of a rear-engined car touches down before the rear axle.
      const cushion=c.battle?clamp(2*t.compression/k.jounce-1,0,1)*stroke*
        (stroke>0?5450:2360):0
      const force=supportForce(t.compression,stroke,a,k)+torsion+cushion
      lift+=force
      t.linkForce=force
      pitch+=t.lever*force
      const height=t.lastRoad+t.bedRate*h*j-t.radiusLoss
      const reaction=t.restLoad+(height-hubs[i])*tyreRate(t,k)
      const load=reaction<=0?0:Math.max(0,reaction+clamp((t.bedRate-t.velocity)*287,-1020,1020))
      t.vertical+=load/n
      t.peakLoad=Math.max(t.peakLoad,load)
      t.acceleration=(load-t.restLoad-force-t.geometric)/a.mass-r.base
    }
    if(air){
      lift-=press
      pitch-=noseDown
    }
    // Pair each left/right contribution so identical tyres stay exactly aligned.
    const roll=rollMoment-(wheels[0].arm*wheels[0].linkForce+wheels[2].arm*wheels[2].linkForce)
      -(wheels[1].arm*wheels[1].linkForce+wheels[3].arm*wheels[3].linkForce)
    r.velocity+=h*(lift/r.sprung-r.base)
    r.height+=h*r.velocity
    v.rollRate+=h*roll/k.rollInertia
    v.pitchRate+=h*pitch/k.pitchInertia
    r.roll+=h*v.rollRate
    r.pitch+=h*v.pitchRate
    // Resolve the common vertical acceleration and the angular acceleration
    // of the rear beam separately. The mass between its hubs matters.
    const left=wheels[1],right=wheels[3]
    const beam=.5*(left.acceleration-right.acceleration)*(r.beamRatio-1)
    left.acceleration+=beam
    right.acceleration-=beam
    for(let i=0;i<4;i++){
      const t=wheels[i]
      t.velocity+=h*t.acceleration
      hubs[i]+=h*t.velocity
    }
  }
  alignWheels(v,k)
  // Keep the low-frequency attitude and short impacts separately available
  // to cameras. Their sum is exactly the integrated body orientation.
  const blend=1-Math.exp(-dt*8.6)
  v.roll+=(r.roll-v.roll)*blend
  v.pitch+=(r.pitch-v.pitch)*blend
  v.kickRoll=r.roll-v.roll
  v.kickPitch=r.pitch-v.pitch
  v.heave=r.height+r.offset*r.pitch+(c.rideLift||0)
  v.shake=clamp(r.velocity-(v.field?.referenceRate||0),-2.95,2.95)
}
