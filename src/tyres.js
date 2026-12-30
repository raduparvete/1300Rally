import {gripSurface} from './surfaces.js'
import {clamp,mix} from './stages.js'
import {heatWheel} from './rubber.js'
import {touring} from './runningGear.js'
import {smooth} from './surface.js'
import {selectDrive,prepareDrive,linkDrive,readDrive} from './driveline.js'
import {displaceWater} from './displacement.js'
import {snowTyre} from './snowContact.js'
import {holdBrake} from './arcade.js'

const g=9.81
const signedBrake=(x,b)=>Math.sign(x)*Math.max(0,Math.abs(x)-b)

// Ackermann steering. Use this same relationship for stationary views as
// for the angles used by the tyre solver during a corner.
export function frontAngle(spec,tangent,side,hub){
  const arm=hub?.arm??side*.5*spec.track
  const base=spec.wheelbase-(hub?.setback||0)
  return Math.atan(base*tangent/(spec.wheelbase-arm*tangent))
}

// The four tyres have independent angular velocities. Wheel speed is stored
// as m/s at the tread, which keeps the traction and brake requests in newtons.
function patchSpeed(t,ds){
  const slip=t.speed-t.vx
  // Update the contact patch inside the wheel-speed substeps, including
  // during a gear change. A short viscous term damps carcass oscillation.
  t.shear+=(slip-t.shear)*t.applyShear
  const x=(slip*.42+t.shear*.58)*t.normalizer
  const length=Math.sqrt(x*x+t.lateral*t.lateral)
  const friction=t.muN*(1-t.fall*smooth(3,10,length))
  const scale=length>1e-5?friction*Math.tanh(length)/length:friction
  t.fx+=x*scale
  t.fy+=t.lateral*scale
  // A friction brake can hold the wheel still, never drive it backwards.
  const before=t.speed-x*scale*ds
  t.speed=signedBrake(before,t.brake*ds)
  t.brakeWork+=.5*(before*before-t.speed*t.speed)/ds
  t.slipWork+=Math.max(0,scale*(x*slip-t.lateral*t.vy))
  t.slip=Math.max(t.slip,Math.abs(slip)/t.roadSpeed)
}

export function tyreForces(v,hand,p,dt){
  const c=v.spec
  const down=c.mass*g,k=c.suspension||touring
  const h=c.track*.5
  const tan=Math.tan(v.steer)
  const a=Math.abs(v.u)
  const wheelMass=(c.wheelInertia??.83)/(c.wheelRadius*c.wheelRadius)
  const foot=v.brake*c.mass*c.brake,tread=v.tread
  const drive=selectDrive(v,hand),all=drive==='4x4',rear=drive==='rear'
  const frontBrake=c.brakeBias==null?.34:.5*c.brakeBias
  const rearBrake=c.brakeBias==null?.16:.5*(1-c.brakeBias)
  let steps=2
  const first=!v.tyres[0].rolling
  let x=0,y=0,slide=0,scrub=0,powerSlip=0,drag=0,lockup=0
  for(let i=0;i<4;i++){
    const t=v.tyres[i],front=t.front
    const axle=(front?1-c.frontShare:-c.frontShare)*c.wheelbase-t.setback
    const staticShare=front?c.frontShare:1-c.frontShare
    t.load=.5*t.normal*down*staticShare
    const ratio=t.load/(down*.5*staticShare)
    const dirt=t.loose
    const soil=t.soil||0,surface=gripSurface(v.track,t.station??v.s)
    const marked=(t.tracked||0)*(1-t.shoulder)*(surface==='gravel'?.045:.14+.078*t.wet)
    const snow=t.snow
    if(snow)snowTyre(t,c,v.tyreSet,a)
    const grade=snow?t.grade:mix(c[surface]*tread[surface],(.48-(.031+.086*t.wet)*soil)*tread.verge*(c.verge??1),t.shoulder)*(1-marked)
    const align=(front?frontAngle(c,tan,t.side,t)
      *(1-.66*(t.armLoss||0)**2):0)+(t.toe||0)
    const sin=Math.sin(align),cos=Math.cos(align)
    const longitudinal=v.u-t.arm*v.rate,transverse=v.v+axle*v.rate
    const vx=longitudinal*cos+transverse*sin
    const vy=transverse*cos-longitudinal*sin
    const film=t.bare?0:displaceWater(v,t,v.tyres[i^1],vx,vy,dt)
    const wetLoss=snow?0:(.194+.073*smooth(6,29,a)-.105*dirt)*t.wet*tread.drainage
    const patch=(1-t.lift)*(1-.095*film)
    const flat=t.flat||0
    t.grip=grade*(1-.67*flat)*t.compound*(front?1:c.rearGrip??1)*(1-wetLoss)*patch*(1-clamp(.088*(ratio-1),-.08,.09))
    const stiffness=(front?c.frontStiffness:c.rearStiffness)*.5*ratio**.78
      *(snow?t.bite:1-.193*dirt-.124*t.wet)*(.8+.2*t.pressureRatio)*(1-.76*flat)*patch**1.19
    t.angle=align;t.cos=cos;t.sin=sin
    t.vx=vx;t.vy=vy
    if(!t.rolling){
      t.speed=vx
      t.rolling=true
    }
    t.muN=t.load*t.grip
    t.roadSpeed=Math.max(3.9,Math.abs(vx))
    const slipPeak=(snow?t.peak:mix(.11,.185,t.loose))+.022*film+.088*t.lift
    t.normalizer=1.68/(t.roadSpeed*slipPeak)
    t.sideslip=Math.atan2(vy,t.roadSpeed)
    // Relaxation distance, measured in metres of ground passing the tread.
    // The loaded outside tyre takes longer to establish a new slip angle.
    // Airborne tyres release their shear before the next touchdown.
    t.trailLength=k.tyreResponse*clamp(.62+.38*ratio,.61,1.45)*(1+.18*dirt+.29*t.lift)
    t.relax=(t.roadSpeed+Math.abs(vy)*.57)/t.trailLength
    if(t.muN>0){
      const alpha=t.sideslip+t.camber*.072*smooth(.75,4,a)
      t.flex+=(alpha-t.flex)*(1-Math.exp(-t.relax*dt))
      t.lateral=-stiffness*t.flex/t.muN
    }else{
      t.lateral=t.shear=t.flex=0
    }
    // A torn hydraulic hose leaves the cable-operated rear brake usable.
    t.brake=t.bare?0:((front?frontBrake:rearBrake)*foot*(1-(t.hose||0))+(!front&&hand?.32*down:0))*(1-t.fade)
    if(c.arcade&&!t.bare)t.brake=holdBrake(t,c.arcade,hand)
    t.brakeWork=t.slipWork=0
    t.fx=t.fy=t.slip=0
    steps=Math.max(steps,Math.ceil(dt*t.muN*t.normalizer/wheelMass))
  }
  // Start a flying test or replay on a matched shaft. A standing start
  // instead preserves the actual revs built up during the countdown.
  if(first&&a>2&&!v.condition?.failure)v.rpm=clamp(v.wheelRpm(a,v.gear),c.idle,c.redline)
  const [lf,lr,rf,rr]=v.tyres
  const left=rear?lr:lf,right=rear?rr:rf
  for(const t of v.tyres)t.applyShear=t.muN>0?1-Math.exp(-t.relax*2.15*dt/steps):0
  const ds=dt/steps/wheelMass
  prepareDrive(v,wheelMass,dt/steps,drive)
  for(let n=0;n<steps;n++){
    patchSpeed(lf,ds);patchSpeed(rf,ds)
    patchSpeed(lr,ds);patchSpeed(rr,ds)
    linkDrive(v.drive,left,right,all?lr:null,all?rr:null)
  }
  readDrive(v,dt)
  let displacedMoment=0
  for(let i=0;i<4;i++){
    const t=v.tyres[i],{cos,sin,front,vx,vy,loose:dirt}=t
    if(t.bare){
      // The brake backing plate drags across the road in the direction
      // of local motion. The failed upright can no longer steer or roll.
      const drag=.37*t.vertical/Math.max(1.3,Math.hypot(vx,vy))
      t.bodyX=-drag*(vx*cos-vy*sin)
      t.bodyY=-drag*(vy*cos+vx*sin)
      t.speed=t.slip=t.grip=0
      v.wheelSteer[i]=t.angle
      x+=t.bodyX;y+=t.bodyY
      displacedMoment+=t.side*t.inset*t.bodyX-t.setback*t.bodyY
      continue
    }
    t.fx/=steps;t.fy/=steps
    t.brakeWork/=steps;t.slipWork/=steps
    heatWheel(t,dt)
    t.spin+=t.speed*dt/(c.wheelRadius-.046*(t.flat||0))
    v.wheelSpin[i]=t.spin
    v.wheelSteer[i]=t.angle
    const water=t.waterDrag/Math.max(.5,Math.hypot(vx,vy))
    const soilDrag=t.snow?t.plough:t.shoulder*(.067+(t.soil||0)*(.01+.031*t.wet))
    const flatDrag=((t.flat||0)*.117+soilDrag+.215*(t.armLoss||0)**3)*t.load*clamp(vx/2,-1,1)
    t.bodyX=(t.fx-water*vx-flatDrag)*cos-(t.fy-water*vy)*sin
    t.bodyY=(t.fy-water*vy)*cos+(t.fx-water*vx-flatDrag)*sin
    displacedMoment+=t.side*t.inset*t.bodyX-t.setback*t.bodyY
    x+=t.bodyX;y+=t.bodyY
    if((all||front!==rear)&&Math.abs(t.speed)>Math.abs(vx))powerSlip=Math.max(powerSlip,t.slip)
    if(Math.abs(t.speed)<Math.abs(vx))lockup=Math.max(lockup,t.slip)
    slide=Math.max(slide,Math.abs(t.sideslip))
    scrub+=t.slipWork
    drag+=t.load*(t.snow?t.roll:.014+.014*dirt+.013*t.shoulder)
  }
  // Sum equal and opposite moments before the two axle contributions so a
  // straight, level run stays exactly centred, even over long integrations.
  const yaw=c.wheelbase*((lf.bodyY+rf.bodyY)*(1-c.frontShare)-(lr.bodyY+rr.bodyY)*c.frontShare)
    +h*((lf.bodyX-rf.bodyX)+(lr.bodyX-rr.bodyX))+displacedMoment
  const speedWeight=clamp((a-1)/3,0,1)
  const smoothRate=1-Math.exp(-dt*17)
  v.wheelSlip=mix(v.wheelSlip,clamp((powerSlip-.092)*2.65,0,1),smoothRate)
  v.lockup=mix(v.lockup,clamp((lockup-.134)*1.45,0,1)*speedWeight,smoothRate)
  v.slip=mix(v.slip,clamp(Math.max((slide-.056)*5.7,lockup*.8),0,1)*speedWeight,smoothRate)
  v.scrub=mix(v.scrub,clamp(scrub/29000,0,1),smoothRate)
  const forceX=x-Math.sign(v.u)*(drag+c.drag*a*a*(1-(v.draft||0)))
  const gs=g*(p.slope*Math.cos(v.yaw)+p.bank*Math.sin(v.yaw))
  const gb=g*(p.bank*Math.cos(v.yaw)-p.slope*Math.sin(v.yaw))
  return {acc:forceX/c.mass-gs,lat:y/c.mass-gb,yaw}
}
