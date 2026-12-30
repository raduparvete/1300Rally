import {clamp,mix} from './stages.js'

// Arcade: the same car and the same solver, with four aids and more grip.
// Every aid runs only for a car fitted here. Without `spec.arcade` nothing
// in this file is called, and Simulation drives exactly as it always did.
export const arcade=Object.freeze({
  grip:1.3,       // every surface, snow and ice included
  verge:1.6,      // grass and earth beside the road, so the car climbs back
  abs:1.25,       // brake slip a wheel may reach, as a share of its peak
  traction:.86,   // throttle taken back while the driven wheels spin
  turnIn:2.4,     // rad/s² with which the car follows the front wheels
  cornering:1.08, // share of the tyres' grip it may ask for in a bend
  drift:.11,      // rad of slide left alone before it is caught
  catching:4.2,   // m/s² against a slide that goes beyond that
  handbrake:1.25, // share of a rear tyre's grip, so it lets go in any car
  flick:2.5,      // rad/s the tail swings at first
  widest:.95,     // rad of slide where the swing ends
  swing:8,        // rad/s² towards that
  lock:1.9        // slip a front tyre can use before it only scrubs
})

// Snow and ice follow, because their figures scale with these two.
export function fitArcade(spec){
  return {...spec,asphalt:spec.asphalt*arcade.grip,gravel:spec.gravel*arcade.grip,
    verge:arcade.verge,arcade}
}

// ABS. Hold the brake just below the force that would stop the wheel, with
// what cornering already takes from the tyre left to it. The handbrake is
// outside it, and always strong enough to lock the rear wheels.
export function holdBrake(t,k,hand){
  if(hand&&!t.front)return Math.max(t.brake,t.muN*k.handbrake)
  const length=Math.hypot(k.abs,t.lateral)
  return Math.min(t.brake,t.muN*k.abs*Math.tanh(length)/length)
}

// Traction control. The last tick's wheelspin eases the pedal.
export function holdThrottle(v){
  const cut=v.spec.arcade.traction
  if(!v.track.winter)return 1-cut*clamp(v.wheelSlip*1.6,0,1)
  // A tyre in snow pulls hardest with about twice the wheelspin it needs on
  // tarmac. Allow that while the front wheels point ahead. Turned, they need
  // their grip to steer, so the limit for tarmac holds.
  const turned=clamp((Math.abs(v.steer)-.06)/.1,0,1)
  let spin=0
  for(const t of v.tyres){
    if(!t.normalizer)continue
    const peak=1.68/(t.roadSpeed*t.normalizer)
    spin=Math.max(spin,(Math.abs(t.speed)-Math.abs(t.vx))/t.roadSpeed/mix(peak,Math.min(peak,.11),turned))
  }
  // At a crawl the wheels may spin freely, to scrape down to the road.
  const moving=clamp((Math.abs(v.u)-mix(3,1,turned))/mix(5,2,turned),0,1)
  return 1-cut*clamp((spin-.84)/2.14,0,1)*moving
}

// Steering help. Turn the front wheels only as far as they still pull the
// car round. In a slide this lets them point where the car is going.
export function usefulLock(v,target){
  const way=Math.sign(target)
  if(!way||v.u<5)return target
  let path=0,reach=0
  for(let i=0;i<4;i+=2){
    const t=v.tyres[i]
    if(!(Math.abs(t.lateral)>.02))return target
    path+=.5*(t.angle+t.sideslip)
    reach+=.5*v.spec.arcade.lock*Math.abs(t.flex/t.lateral)
  }
  const wish=Math.abs(target)
  return way*Math.min(wish,Math.max(way*path+reach,.2*wish))
}

// Stability control. Help the car round as far as the front wheels ask and
// the tyres can hold, and catch the tail. While the handbrake is pulled it
// lets the tail swing instead, the same way in every car, and never past
// the point where letting go still saves it.
export function steady(v,dt){
  const {arcade:k,wheelbase}=v.spec
  if(v.u<4)return
  let grip=0,down=0
  for(const t of v.tyres){grip+=t.grip/4;down+=t.muN>1?.25:0}
  if(v.brakeReach&&Math.abs(v.steer)>.02){
    const way=Math.sign(v.steer),slide=-way*Math.atan2(v.v,v.u),pull=k.swing*down*v.brakeReach*dt
    v.rate+=clamp(way*k.flick*(1-slide/k.widest)-v.rate,-pull,pull)
  }
  const hold=down*(1-v.brakeReach)
  if(!hold)return
  const most=k.cornering*grip*9.81/v.u
  const wish=clamp(v.u*Math.tan(v.steer)/wheelbase,-most,most)
  v.rate+=clamp(wish-v.rate,-k.turnIn*hold*dt,k.turnIn*hold*dt)
  const past=Math.abs(v.v)-k.drift*v.u
  if(past>0)v.v-=Math.sign(v.v)*Math.min(past,k.catching*hold*dt)
}
