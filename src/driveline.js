import {isGravel} from './surfaces.js'
import {clamp,mix} from './stages.js'
import {smooth} from './surface.js'
import {turboTorque} from './turbo.js'

const rpmPerRad=30/Math.PI

export function engineTorque(rpm,t){
  for(let i=1;i<t.length;i++) if(t[i][0]>=rpm) {
    const [x,y]=t[i-1]
    return mix(y,t[i][1],(rpm-x)/(t[i][0]-x))
  }
  return t.at(-1)[1]
}

// The starter holds the car with the clutch open until GO. The driver
// can bring the revs up in advance, under a modest launch throttle.
export function stageMotor(v,gas,dt){
  if(v.condition?.failure){v.rpm=v.gas=0;return}
  v.gas=mix(v.gas,gas,1-Math.exp(-11*dt))
  if(v.spec.electric){v.rpm=0;return}
  const target=v.spec.idle+v.gas*(v.spec.launchRise??2060)
  const delta=(target-v.rpm)*(1-Math.exp(-(target>v.rpm?6.2:3.1)*dt))
  v.rpm+=clamp(delta,-3900*dt,5600*dt)
}

// The Papuc normally powers its live rear axle. Model the driver using
// the front coupling for low speed, low grip sections. Only engage with
// the axle speeds matched, release at 40 km/h or on the handbrake. Two
// thresholds keep the dog clutch from hunting near the speed limit.
export function selectDrive(v,hand){
  const c=v.spec
  if(c.driven!=='4x4')return c.driven
  const d=v.drive,t=v.tyres,speed=Math.hypot(v.u,v.v)
  // A hydraulic handbrake opens the competition rear take-off. Keep
  // driving the front axle so the driver can pull out of a hairpin.
  if(c.centreDiff){
    d.coupled=!hand
    return hand?'front':'4x4'
  }
  // Snow lets the axles slip against each other, so the coupling can stay in
  // for longer than on a hard road.
  const snow=v.track.winter?30/3.6:0
  if(hand||speed>=40/3.6+snow)d.coupled=false
  else if(!d.coupled&&speed<34/3.6+snow){
    const lowGrip=!!snow||isGravel(v.track,v.s)||t.some(w=>w.loose>.4||w.wet>.15||w.water>.15)
    const mismatch=Math.abs(t[0].speed+t[2].speed-t[1].speed-t[3].speed)*.5
    d.coupled=lowGrip&&mismatch<.85
  }
  return d.coupled?'4x4':'rear'
}

// The final drive sees the mean tread speed of each powered axle.
export function prepareDrive(v,wheelMass,dt,drive=selectDrive(v,v.handbrake)){
  const c=v.spec
  const all=drive==='4x4',i=drive==='rear'?1:0
  const left=v.tyres[i],right=v.tyres[i+2]
  const ratio=c.finalDrive*(v.gear<0?-c.reverse:c.ratios[v.gear-1])/c.wheelRadius
  const speed=all?(left.speed+right.speed+v.tyres[1].speed+v.tyres[3].speed)*.25:
    (left.speed+right.speed)*.5
  const roadRpm=speed*ratio*rpmPerRad
  const damage=v.condition,rpm=c.electric?Math.abs(roadRpm):v.rpm
  let plate,torque
  if(c.electric){
    // Fixed reduction. Keep rotor speed signed so regeneration also
    // opposes rollback. Taper launch torque as the tyres break loose.
    const slip=(Math.abs(speed)-Math.abs(v.u))/Math.max(3,Math.abs(v.u))
    const traction=1-.78*smooth(.12,.43,slip)
    const regen=(1-v.gas)*c.regen*smooth(0,500,rpm)*Math.sign(roadRpm)
    torque=v.gas*traction*(damage?.power??1)*engineTorque(rpm,c.torque)-regen
    plate=damage?.failure?0:350
  }else{
    const engagement=1-smooth(0,.162,v.clutch)
    const throttle=v.gas*(.03+.97*engagement)
    // Start with a slipping clutch. The throttle pedal sets launch revs,
    // then the clutch takes the full load once the road catches up.
    const launch=clamp((rpm-c.idle)/((175+1370*v.gas)*(c.clutchSlip??1)),0,1.36)
    const catchUp=smooth(c.idle-100,c.idle+980,roadRpm)
    const capacity=mix(104*launch,145,catchUp)*engagement*((c.clutchCapacity??145)/145)*
      (1-.55*(damage?.gearbox||0))
    plate=damage?.failure?0:capacity*smooth(c.idle-154,c.idle,rpm)
    if(rpm>c.redline)v.limiting=true
    if(rpm<c.redline-174)v.limiting=false
    const drag=(6+rpm*.0024)*smooth(c.idle,c.idle+550,rpm)
    const power=v.limiting?0:throttle*(v.condition?.power??1)
    torque=power*engineTorque(rpm,c.torque)*(c.turbo?turboTorque(v,rpm):1)-(1-power)*drag
  }
  const flywheel=c.flywheelInertia??.105
  // Correcting one rad/s of difference requires this angular impulse.
  // Transmission losses act on the output when driving, input on overrun.
  const k=ratio/((all?4:2)*wheelMass)
  const eff=c.gearEfficiency?.[v.gear-1]??c.efficiency
  const d=v.drive
  d.omega=(c.electric?roadRpm:rpm)/rpmPerRad
  d.kilowatts=torque*d.omega/1000
  d.invI=1/flywheel
  d.ratio=ratio
  d.forward=k*eff;d.reverse=k/eff
  d.feed=torque*dt/flywheel
  d.limit=plate*dt
  d.massForward=1/(d.invI+ratio*d.forward)
  d.massReverse=1/(d.invI+ratio*d.reverse)
  d.sum=0
  d.plates=damage?.failure?null:c.differential
  d.centre=all?c.centreDiff:null
  d.rearPlates=all?c.rearDiff:null
  d.step=dt/(wheelMass*c.wheelRadius)
}

// A clutch pack exchanges equal impulses. Its preload is in N m at
// the differential. Torque-dependent locking differs on and off power.
// Stop at equal speed rather than expending energy to reverse the slip.
function plateLimit(p,step,delta,drive){
  return p.preload*step+.5*Math.abs(delta)*(drive?p.drive:p.coast)
}
function balance(left,right,limit){
  const transfer=clamp(.5*(left.speed-right.speed),-limit,limit)
  left.speed-=transfer
  right.speed+=transfer
}

export function linkDrive(d,left,right,rearLeft,rearRight){
  // With the dog clutch engaged, tie the mean speeds of the two axles.
  // This constraint survives an open main clutch or a stopped engine.
  // Equal and opposite impulses conserve momentum and dissipate wind-up
  // through the tyre patches. Left/right speed differences remain free.
  if(rearLeft&&!d.centre){
    const equalize=((left.speed+right.speed)-(rearLeft.speed+rearRight.speed))*.25
    left.speed-=equalize;right.speed-=equalize
    rearLeft.speed+=equalize;rearRight.speed+=equalize
  }
  d.omega+=d.feed
  const shaft=d.centre&&rearLeft?(left.speed+right.speed+rearLeft.speed+rearRight.speed)*.25:
    (left.speed+right.speed)*.5
  const diff=d.omega-shaft*d.ratio
  const j=diff>=0?Math.min(d.limit,diff*d.massForward):Math.max(-d.limit,diff*d.massReverse)
  d.omega-=j*d.invI
  const delta=j*(j>=0?d.forward:d.reverse)
  left.speed+=delta;right.speed+=delta
  if(rearLeft){rearLeft.speed+=delta;rearRight.speed+=delta}
  if(d.centre&&rearLeft){
    // Both axle means are free to turn at different rates. Divide the
    // centre preload between two wheels and use total axle drive torque.
    const limit=plateLimit(d.centre,d.step*.5,2*delta,j>=0)
    const transfer=clamp((left.speed+right.speed-rearLeft.speed-rearRight.speed)*.25,-limit,limit)
    left.speed-=transfer;right.speed-=transfer
    rearLeft.speed+=transfer;rearRight.speed+=transfer
    if(d.rearPlates)balance(rearLeft,rearRight,plateLimit(d.rearPlates,d.step,delta+transfer,j>=0))
    if(d.plates)balance(left,right,plateLimit(d.plates,d.step,delta-transfer,j>=0))
  }else if(d.plates)balance(left,right,plateLimit(d.plates,d.step,delta,j>=0))
  d.sum+=j
}

export function readDrive(v,dt){
  const c=v.spec,d=v.drive
  // Idle governor and safety cut. Mechanical over-speed on a downshift is
  // checked separately, before the gear can be selected.
  if(v.condition?.failure){
    v.shaftForce=d.sum=d.limit=d.kilowatts=0
    v.rpm=Math.max(0,v.rpm-dt*(1800+v.rpm*4))
    return
  }
  v.rpm=clamp((c.electric?Math.abs(d.omega):d.omega)*rpmPerRad,c.idle,c.redline+510)
  v.shaftForce=d.sum*d.ratio/dt
}
