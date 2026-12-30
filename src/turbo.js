import {clamp,mix} from './stages.js'
import {smooth} from './surface.js'

// A turbocharger in two numbers: how fast its wheel turns, from 0 to 1, and
// the pressure in the manifold in bar. Exhaust gas has to spin the wheel up,
// which takes time at low revs. The throttle plate acts on the pressure at
// once: when it shuts, the dump valve lets the air out and the wheel runs on.
export const freshTurbo=()=>({turbine:0,boost:0})

// The pressure the engine settles at with its throttle wide open.
export const fullBoost=(c,rpm)=>c.turbo.peak*smooth(...c.turbo.range,rpm)

// `load` is the share of the exhaust the engine makes: all of it against the
// road, much less when it only turns itself.
export function spoolUp(v,dt,load=1){
  const c=v.spec,{peak}=c.turbo
  const working=!v.condition?.failure&&!v.limiting&&!v.excursion
  const plate=working?clamp(v.gas,0,1)*(1-smooth(0,.12,v.clutch||0)):0
  const flow=plate*load*v.rpm/c.redline
  const wish=Math.sqrt(plate*fullBoost(c,v.rpm)/peak*mix(.3,1,load))
  const rate=wish>v.turbine?15.5*flow**1.87:.5
  v.turbine+=(wish-v.turbine)*(1-Math.exp(-rate*dt))
  const pressure=Math.min(peak*v.turbine**2,fullBoost(c,v.rpm))*Math.min(1,plate*2.4)
  v.boost+=(pressure-v.boost)*(1-Math.exp(-(pressure>v.boost?24:19)*dt))
}

// The torque curve holds at full boost. With less pressure less air goes in.
export const turboTorque=(v,rpm)=>(1+.75*v.boost)/(1+.75*Math.max(v.boost,fullBoost(v.spec,rpm)))
