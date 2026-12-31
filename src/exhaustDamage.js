import {isGravel} from './surfaces.js'
import {Vector3} from 'three'
import {noise} from './noise.js'
import {clamp} from './stages.js'
import {smooth,deckAt,roadHeight,jointHeight,hollowDepth} from './surface.js'
import {snowAt,newSnow} from './snow.js'

// Coordinates in the sprung shell, metres. The renderers and the contact
// solver use the same bend, rolled lip and lowest points on the rear can.
function layout(hinge,tip,radius,pads=[],transverse=false){
  return {hinge,tip,radius,transverse,pads:[[tip[0],tip[1]-radius,tip[2]],...pads]}
}
const saloon=layout([-.303,.314,1.409],[-.478,.251,2.257],.029,[[-.478,.207,2.069]])
// The Lup's pipe is half as wide again and comes out where the Break's does.
const lup=layout(saloon.hinge,[-.478,.247,2.262],.043,[saloon.pads[1]])
const works=layout(saloon.hinge,saloon.tip,.034,[saloon.pads[1]])
const eleven=layout([.286,.3,1.799],[-.437,.287,2.013],.0255,[[-.294,.234,1.799]],true)
const pickup=layout([-.306,.413,1.56],[-.388,.28,2.342],.025,[[-.369,.268,2.171]])
const raid=layout(pickup.hinge,pickup.tip,.033,[pickup.pads[1]])
// Behind the left rear wheel of the Logan, with the mouth in the bumper's notch.
const logan=layout([-.4,.29,1.3],[-.4,.35,2.082],.0215,[[-.447,.25,1.62]])
// The cup car has one wide pipe without a silencer box behind the axle's end.
const cupa=layout([-.4,.29,1.3],[-.409,.343,2.104],.0375,[[-.447,.25,1.62]])
// The Sport's floor is the saloon's, 201 mm shorter between the wheels.
export const sportPoint=([x,y,z])=>[x,y,z-.1005]
export const muscelPoint=([x,y,z])=>[x+.19,y+.012,z-.314]
const muscel=layout(muscelPoint(saloon.hinge),muscelPoint(saloon.tip),.029,[muscelPoint(saloon.pads[1])])
const sport=layout(sportPoint(saloon.hinge),sportPoint(saloon.tip),saloon.radius,[sportPoint(saloon.pads[1])])

// One wide pipe in the middle of the 1410 Maxi's tail.
const maxi=layout([0,.33,1.53],[0,.318,2.178],.047,[[0,.225,1.86]])

// Out through the left sill of the Vârf, ahead of the rear wheel. It hangs from
// its inner end, like the 1100's, and answers to blows on that side.
const side={...layout([-.34,.25,.3],[-.898,.268,.725],.038,[[-.6,.22,.655]],true),side:true}

// Straight back from the collector of the 1100 S Coastă, right of the plate.
const coasta=layout([.25,.318,1.8],[.268,.304,2.09],.045,[[.262,.255,2.03]])

export function exhaustLayout(spec={}){
  const key=spec.family||spec.loads?.key
  if(spec.wild==='maxi')return maxi
  if(spec.wild==='lup')return lup
  if(spec.wild==='varf')return side
  if(spec.wild==='coasta')return coasta
  if(spec.rearEngine||key==='eleven')return eleven
  if(spec.pickup||key==='pickup')return spec.raid?raid:pickup
  if(key==='m461')return muscel
  if(key==='sport')return sport
  if(key==='logan')return spec.cup?cupa:logan
  return spec.works||key==='r100'||key==='gordini'?works:saloon
}

// Keep this state flat. Rally snapshots copy the angular velocities as
// well as the pose so scrubbing through a bounce never replays the strike.
export function freshExhaust(){
  return {strain:0,broken:false,angle:0,omega:0,bend:0,pan:0,sway:0,shock:0,load:0,travel:0,drop:0,work:0,
    touch:false,scrape:0,speed:0,hit:0,x:0,y:0,z:0}
}

function state(c){
  if(c.tail?.strain==null)c.tail=freshExhaust()
  return c.tail
}

function stretch(c,t,amount,bend){
  if(amount<=0)return
  t.strain=Math.min(1,t.strain+amount)
  t.bend=clamp(t.bend+bend*Math.min(amount,1),-.24,.16)
  t.sway=clamp(t.sway+bend*14*Math.min(1,amount),-2.4,2.4)
  if(t.strain===1)t.broken=true
  // A cracked joint leaks even if the bumper absorbed the rest of the blow.
  c.exhaust=Math.max(c.exhaust||0,.42*t.strain)
}

// A pipe in the sill only feels what happens next to it.
const alongside=(form,z)=>1-smooth(.3,.8,Math.abs(z-form.tip[2]))
export function exhaustReach(spec,x,z,rear){
  const form=exhaustLayout(spec)
  return form.side?alongside(form,z)*(1-smooth(.22,1.12,Math.abs(x-form.tip[0]))):rear*(x<.02?1:.33)
}

export function hitExhaust(v,{x,y,z,load,closing,delta,bottom}){
  const c=v.condition,t=state(c)
  const form=exhaustLayout(v.spec),[left]=form.tip
  const rear=form.side?alongside(form,z):smooth(v.spec.halfLength-1.05,v.spec.halfLength-.14,z)
  const near=1-smooth(.22,1.12,Math.abs(x-left))
  const low=Math.min(bottom,1-smooth(.42,.85,y))
  const blow=.79*load+.21*Math.min(closing,delta*2)
  const work=Math.max(0,(blow-1.9)/5.2)**1.63*rear*low*(form.side?near:.27+.82*near)
  if(work<.016)return
  stretch(c,t,work,form.transverse?.115:clamp((left-x)*.26-.056,-.18,.15))
  t.omega=clamp(t.omega-.89*work,-2.1,2.1)
}

function bottomOut(v,t,dt){
  // The wheel load peaks several ticks before the rear springs bottom.
  // Capture both peaks but only charge the difference within one shock.
  // Gravel can spike wheel load without much motion of the body mounts.
  // Require the sprung end of the rear damper to be falling fast as well.
  const travel=v.spec.suspension?.jounce
  if(!travel||t.broken||v.excursion)return
  if(t.shock){
    t.shock=Math.max(0,t.shock-dt)
    if(!t.shock)t.load=t.travel=t.drop=t.work=0
  }
  let load=t.load,stroke=t.travel,drop=t.drop
  for(let i=1;i<4;i+=2){
    const w=v.tyres[i]
    if(!w.restLoad)continue
    load=Math.max(load,w.peakLoad/w.restLoad)
    stroke=Math.max(stroke,w.compression/travel)
    drop=Math.max(drop,(v.field?.referenceRate||0)-w.damper)
  }
  // Large unsprung mass can delay the tyre load peak. Retain the approach
  // speed for the few ticks between touchdown and load reaching the body.
  if(load<=3.2){
    t.drop=drop>3?drop-4*dt:0
    return
  }
  t.load=load
  t.travel=stroke
  t.drop=drop
  if(!t.shock)t.shock=.21
  const work=1.32*smooth(1,1.34,stroke)*smooth(4.05,8.05,load)*smooth(3,4.52,drop)
  if(work>.046&&work>t.work){
    stretch(v.condition,t,work-t.work,-.06)
    t.omega-=1.38*(work-t.work)
    t.work=work
  }
}

// Rotate the hinged part, then the sprung chassis about its 442 mm axis.
// The 1100 has a transverse can held at its right end. On a Papuc only
// the pipe aft of the live axle drops. +Z points out the rear of the car.
function probe(v,t,form,point){
  const [a,b,c]=form.hinge
  const dx=point[0]-a,dy=point[1]-b,dz=point[2]-c
  const ca=Math.cos(t.angle),sa=Math.sin(t.angle)
  const x=form.transverse?dx*ca-dy*sa:dx
  const z=form.transverse?dz:dz*ca+dy*sa
  const y=b+dy*ca+(form.transverse?dx:-dz)*sa-.442
  const cp=Math.cos(t.pan),sp=Math.sin(t.pan)
  const rx=a+cp*x+sp*z,rz=c+cp*z-sp*x
  const roll=(v.roll||0)+(v.kickRoll||0),pitch=(v.pitch||0)+(v.kickPitch||0)
  const ry=y*Math.cos(roll)-rx*Math.sin(roll)
  return {x:rx*Math.cos(roll)+y*Math.sin(roll),
    y:.442+v.heave+ry*Math.cos(pitch)-rz*Math.sin(pitch),
    z:rz*Math.cos(pitch)+ry*Math.sin(pitch),lever:Math.max(.22,form.transverse?-x:z)}
}

const under=newSnow()
// Clearance relative to the root frame used by placeCar(). Subtract
// grade and crossfall once, then add the actual cambers, ruts and lips.
function gap(v,q,p){
  const f=v.excursion,track=v.track,field=v.field
  if(f){
    const world=new Vector3(q.x,q.y,q.z).sub(f.centre).applyQuaternion(f.rotation).add(f.location)
    const terrain=v.course?.ground?.(world.x,world.z)
    return Number.isFinite(terrain)?world.y-terrain:Infinity
  }
  if(!track.points)return q.y+.012
  const sin=Math.sin(v.yaw),cos=Math.cos(v.yaw)
  const ds=-q.z*cos-q.x*sin,across=q.x*cos-q.z*sin
  const start=v.s+(field?.along||0),side=v.offset+across
  let bend=p.curvature||0,raw=start+ds/Math.max(.7,1-bend*v.offset),d=side-.5*bend*ds*ds
  if(track.winter){
    // Follow the arc to the tail. In a ten-metre street corner on a steep
    // hill the flat estimate would put the pipe inside the road.
    bend=track.sample(start+.5*ds).curvature||0
    const arc=Math.abs(bend)>1e-4
    raw=start+(arc?Math.atan2(bend*ds,1-bend*side)/bend:ds)
    d=arc?(1-Math.hypot(1-bend*side,bend*ds))/bend:side
  }
  const s=track.circuit?raw-Math.floor(raw/track.length)*track.length:raw,half=track.width*.5
  const r=track.sample(s),off=Math.max(0,Math.abs(d)-half,Math.abs(field?.along||0)-1.4)
  const gravel=isGravel(track,s)
  let road=r.y+d*r.bank+roadHeight(clamp(d,-half,half),s,half,gravel,track)+jointHeight(track,s)-.028*off
  // The same fine aggregate sampled at the tyres makes an unloaded pipe
  // skip intermittently, particularly over the coarse gravel.
  const chatter=(noise(s*4.8,d*2.7)-.5)*(gravel?.0087:.0017)
  const stones=(noise(s*2.12,d*1.83)-.5)*(gravel?.013:.001)
  road+=(chatter+stones)*(track.circuit?smooth(0,.35,Math.min(s,track.length-s)):1)
  for(const pit of v.damage){
    if(Math.abs(s-pit.s)>pit.b*1.52||Math.abs(d-pit.d)>pit.a*1.52)continue
    const cut=hollowDepth(pit,d,s,gravel)
    road+=cut.lip-cut.depth
  }
  // A loose pipe ploughs through powder and slides on the firm snow below.
  if(track.winter)road+=snowAt(track,s,d,under).firm
  if(field){
    const bridge=v.course?.deck
    const deck=deckAt(track,s)
    if(deck&&bridge){
      road+=(r.y+d*r.bank+bridge.rise-road)*deck*smooth(bridge.kerb-.17,bridge.kerb+.06,Math.abs(d))
    }
    if(off>.5&&deck<1){
      const co=Math.cos(field.heading),si=Math.sin(field.heading)
      const ground=v.course?.ground?.(field.x+co*q.x-si*q.z,field.z+si*q.x+co*q.z)??r.y+r.bank*d-.048*off
      road+=(ground-road)*smooth(.5,2.22,off)*(1-deck)
    }
  }
  const base=field||p
  const plane=(field?field.y:p.y+p.bank*v.offset)+ds*base.slope+across*base.bank
  return q.y+.012+plane-road
}

export function stepExhaust(v,dt){
  const t=state(v.condition)
  if(!dt){
    t.omega=t.sway=t.speed=t.scrape=t.shock=t.load=t.travel=t.drop=t.work=0
    t.angle=t.broken?.20:.151*t.strain**2
    t.pan=t.bend
    t.touch=false
    return
  }
  bottomOut(v,t,dt)
  if(!t.strain)return
  const form=exhaustLayout(v.spec),f=v.excursion
  const up=f?1-2*(f.rotation.x**2+f.rotation.z**2):1
  const old=t.angle,loose=t.broken,flex=loose?1:t.strain*.28
  const acceleration=form.transverse?v.ax:-v.ay
  t.sway+=((t.bend-t.pan)*49-5.8*t.sway+flex*acceleration*.76)*dt
  t.pan=clamp(t.pan+t.sway*dt,-.31,.24)
  const gravity=up*9.81+(f?0:clamp(v.ride?.base||0,-10,17))
  const torque=loose?1.82*gravity*Math.cos(old)-10*old-3.1*t.omega:
    330*(.151*t.strain**2-old)-18*t.omega
  t.omega=clamp(t.omega+dt*torque,-5,5)
  t.angle=clamp(old+dt*t.omega,-.117,.87)
  const touching=t.touch
  t.touch=false
  t.speed=t.scrape=0
  if(up<.25)return
  const p=v.track.sample(v.s)
  let point,correction=0
  for(const pad of form.pads){
    const q=probe(v,t,form,pad)
    const push=-gap(v,q,p)/q.lever
    if(push>correction){point=pad;correction=push}
  }
  if(!point)return
  t.angle=Math.max(-.117,t.angle-correction)
  let q=probe(v,t,form,point)
  // The linear projection assumes a tangent plane. On a bank or a kerb a
  // large correction can lift the lip past the edge and into open air.
  if(correction>.01||f){
    const error=gap(v,q,p)
    if(error>.006)return
    if(error<-.002){
      t.angle=Math.max(-.117,t.angle+error/q.lever)
      q=probe(v,t,form,point)
      if(gap(v,q,p)>.006)return
    }
  }
  const knock=Math.max(correction*q.lever/dt,touching?0:t.omega*q.lever)
  const rise=(t.angle-old)/dt
  t.omega=clamp((touching?rise:Math.min(0,rise))-(knock>.45?.18*knock/q.lever:0),-3.4,2.5)
  t.touch=true
  t.x=q.x;t.y=q.y;t.z=q.z
  const arm=q.z-(v.spec.cgZ||0)
  const x=v.v-v.rate*arm,forward=v.u-v.rate*q.x
  t.speed=Math.hypot(x,forward)
  t.scrape=smooth(.45,5,t.speed)*(.43+.57*smooth(.06,1.4,knock))
  if(!touching&&knock>.29&&t.speed>.65)t.hit++
  // Sliding metal resists local motion, including a small yaw moment at
  // the offset tip. React only on the road, never propel a stationary car.
  if(t.scrape&&!f){
    const impulse=(26+48*t.scrape)*dt/t.speed
    v.u-=forward*impulse/v.spec.mass
    v.v-=x*impulse/v.spec.mass
    v.rate+=(arm*x+q.x*forward)*impulse/v.spec.inertia
  }
}
