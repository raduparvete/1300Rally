import {clamp} from './stages.js'
import {smooth} from './surface.js'
import {touring} from './runningGear.js'
import {usefulLock} from './arcade.js'

export const steeringRatio=20

// The driver aims the wheel. The column has inertia and a finite grip
// against the aligning torque coming from the two front uprights. Neither
// the course curvature nor the car's offset is available to this function.
export function steerRack(v,input,settings,dt){
  const c=v.spec,k=c.suspension||touring
  const bind=v.condition?.rack||0
  const ratio=c.steeringRatio||steeringRatio,handLimit=10.3/ratio*(1-.63*bind)
  // Wide tyres on a long wheelbase need more angle to work: `steerReach`.
  const max=Math.min(c.maxSteer,(c.steerReach??1)*(.048+25/(42+v.u*v.u)))*(1-.32*bind)
  const turn=input.analog?input.turn*(.45+.55*Math.abs(input.turn)):input.turn
  let target=clamp(turn*max*(settings.sensitivity||1),-c.maxSteer,c.maxSteer)
  if(c.arcade)target=usefulLock(v,target)
  const returning=!turn||turn*v.steer<0
  const speed=returning?handLimit:8.7/ratio
  const aim=(target-v.aim)*(1-Math.exp(-dt*(returning?13.5:input.analog?20:9.2)))
  v.aim+=clamp(aim,-speed*dt,speed*dt)
  const deflection=clamp(k.compliance*v.feedback,-.23,.23)/ratio
  const error=v.aim+deflection-v.steer
  v.rackRate+=dt*(error*2000-v.rackRate*74)
  v.rackRate=clamp(v.rackRate,-handLimit,handLimit)
  v.steer=clamp(v.steer+dt*v.rackRate,-c.maxSteer,c.maxSteer)
}

// Positive rack torque turns right. The pneumatic trail shrinks towards
// the sliding limit, so effort builds and then falls away understeering.
// Scrub radius also feeds split braking and one-sided water drag back
// through the hands. Units at the driver end of the column are N m.
export function rackLoad(v,dt){
  const k=v.spec.suspension||touring
  let torque=0
  for(let i=0;i<4;i+=2){
    const t=v.tyres[i]
    const loaded=t.muN>1
    const used=loaded?Math.hypot(t.fx,t.fy)/t.muN:0
    const trail=.032*(1-smooth(.34,1,used))*(1-t.lift)*Math.sign(t.vx)
    const kick=clamp(t.stroke,-1.7,1.7)*11+clamp(t.normal-1,-1,2.4)*7.5
    t.aligning=loaded?-t.fy*(k.trail+trail)-t.side*((t.fx-t.waterDrag*Math.sign(t.vx))*k.scrubRadius+kick):0
    torque+=t.aligning
  }
  torque=clamp(torque/(v.spec.steeringRatio||steeringRatio),-16,16)*smooth(.32,4.2,Math.abs(v.u))
  v.feedback+=(torque-v.feedback)*(1-Math.exp(-dt*38))
}
