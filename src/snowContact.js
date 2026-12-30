import {snowAt,bankHeight,newSnow} from './snow.js'
import {frictionOf,tyreSets} from './tyreSets.js'

const clamp=(x,a,b)=>x<a?a:x>b?b:x
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)}

// Snow a wheel has already been through. The powder is squeezed into a firm
// track and slush is pushed aside, so the next pass rolls easier.
export function press(c,cut){
  const packed=.84*cut*c.loose,squeezed=.38*cut*c.slush
  c.loose-=packed;c.packed+=packed
  c.slush-=squeezed;c.bare+=squeezed
  c.depth*=1-.86*cut
  return c
}
// A wheel spinning on the spot melts and scrapes its way down to the road.
// It takes a few seconds, and is lost again within a metre or two.
function scrapeThrough(t,c,rolled,dt){
  const slip=Math.max(0,Math.abs(t.speed||0)-Math.abs(t.vx||0))
  t.dig=clamp((t.dig||0)*(1-Math.min(1,.75*rolled))+(slip>1.2?.062*Math.min(slip,9)*dt:0),0,1)
  if(t.dig<.02)return
  const through=t.dig*(1-smooth(.09,.2,c.depth))
  const loose=.92*through*c.loose,packed=.78*through*c.packed,slush=.6*through*c.slush,ice=.3*through*c.ice
  c.loose-=loose;c.packed-=packed;c.slush-=slush;c.ice-=ice
  c.bare+=loose+packed+slush+ice
  c.depth*=1-through
}
const stones={cobbles:.0092,setts:.0046}

// Everything under one wheel on a winter road. Look a tread length ahead for
// earlier tracks, or a slow wheel would find only the one it is making.
export function snowUnder(v,t,s,x,dt=0){
  const c=snowAt(v.track,s,x,t.snow??=newSnow())
  const cut=v.history?.pressed(s+(v.u<0?-.26:.26),x)??0
  if(cut)press(c,cut)
  scrapeThrough(t,c,Math.hypot(v.u,v.v)*dt,dt)
  c.bank=bankHeight(v.track,s,x)
  c.stones=(stones[c.kind]||0)*(1-.86*smooth(.002,.034,c.firm))
  return c
}

// The shape of the friction curve on snow: how much slip the peak needs,
// what is left beyond it, how directly it answers and what it costs to roll.
export function snowTyre(t,spec,key,speed){
  const c=t.snow,set=tyreSets[key]
  const hard=c.bare*(c.kind==='gravel'?0:1),stony=c.bare-hard
  // Slush floats the tread off the road as speed rises, like deep water.
  const float=1-.3*c.slush*smooth(11,31,speed)
  t.grade=frictionOf(spec,key,c)*float
  t.peak=.11*hard+.185*stony+.135*c.packed+.24*c.loose+.16*c.slush+.052*c.ice+.21*c.mud
  // A locked wheel piles up loose snow and digs through mud. It polishes ice.
  t.fall=.14*c.bare+.24*c.packed-.16*c.loose+.08*c.slush+set.iceFall*c.ice-.05*c.mud
  t.bite=(hard+.807*stony+(.62*c.packed+.52*c.loose+.6*c.slush+.36*c.ice+.58*c.mud)*set.snowStiffness)
  t.roll=.014*(1+stony)+.007*c.packed+.02*c.slush+.024*c.mud
  t.plough=.82*c.depth+.0003*c.depth*speed*speed+.36*c.bank
}

// The bumpers and sills push through what the wheels cannot roll over. Each
// probe has a width, a height above the ground and a place on the car.
const probes=[
  [-.62,2.02,.23,.42],[0,2.06,.22,.8],[.62,2.02,.23,.42],
  [-.74,.4,.2,.3],[.74,.4,.2,.3],[-.62,-1.96,.27,.42],[.62,-1.96,.27,.42]
]
export function ploughSnow(v,dt){
  const track=v.track,c=v.spec,half=track.width*.5
  v.plough=(v.plough||0)*Math.exp(-dt*9)
  const reach=Math.abs(v.offset)+2.3*Math.abs(Math.sin(v.yaw))+.8
  if(v.excursion||reach<half-1.5&&!v.field)return
  const co=Math.cos(v.yaw),si=Math.sin(v.yaw),bend=Math.max(.7,1-track.sample(v.s).curvature*v.offset)
  let fx=0,fy=0,yaw=0,most=0,side=0
  for(const [x,f,clear,width] of probes){
    const d=v.offset+x*co+f*si,s=v.s+(f*co-x*si)/bend
    const bank=bankHeight(track,s,d),loose=Math.abs(d)>half?snowAt(track,s,d,under).level:0
    const deep=clamp(bank+.8*loose-clear-Math.max(-.06,v.heave),0,.42)
    if(deep<=0)continue
    const lever=f-(c.frontShare-.5)*c.wheelbase
    const vf=v.u-v.rate*x,vs=v.v+v.rate*lever,speed=Math.hypot(vf,vs)
    if(speed<.05)continue
    // Old ploughed snow is firm. Add the momentum given to what it throws.
    const force=deep*width*(11500+165*speed*speed)*clamp(speed/1.2,0,1)
    let px=-force*vf/speed,py=-force*vs/speed
    // The face of the ridge leans outwards and turns the car back a little.
    const out=Math.sign(d),push=.34*force*clamp(out*(vf*si+vs*co)/speed+.25,0,1)
    px-=push*out*si;py-=push*out*co
    fx+=px;fy+=py;yaw+=lever*py-x*px
    if(deep*speed>most){most=deep*speed;side=out}
  }
  if(!most)return
  // Never more than what stops the car within this step.
  const force=Math.hypot(fx,fy),speed=Math.hypot(v.u,v.v)
  const k=Math.min(1,.45*c.mass*speed/dt/Math.max(1,force),c.mass*17/Math.max(1,force))
  v.u+=k*fx/c.mass*dt;v.v+=k*fy/c.mass*dt
  v.rate=clamp(v.rate+k*yaw/c.inertia*dt,-2.31,2.31)
  v.plough=Math.max(v.plough,clamp(most/3.6,0,1));v.ploughSide=side
}
const under=newSnow()
