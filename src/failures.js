import {clamp} from './stages.js'
import {smooth} from './surface.js'

// Failure calibration is for the game. A steel wheel can buckle without
// losing the upright. A torn inner joint interrupts drive to both wheels.
export const wheelPositions=['front left','rear left','front right','rear right']
export function newSystems(){
  return {
    rack:0,gearbox:0,sump:0,oil:1,pressure:1,bearings:0,boiling:0,
    shellWork:0,roof:0,aperture:0,latch:0,boot:0,grille:0,
    lid:0,lidRate:0,trunk:0,trunkRate:0,frontHang:0,frontRate:0,backHang:0,backRate:0,
    trunkStop:-1,trunkSpeed:0,
    rearScreen:0,rearCrack:0,leftPane:0,rightPane:0,leftQuarter:0,rightQuarter:0,
    intakeWater:0,failure:'',failedAt:null,still:0
  }
}
const limit=x=>clamp(x,0,1)
function stop(v,reason){
  const c=v.condition
  // Nothing ends a run in Arcade.
  if(c.failure||v.spec.arcade)return
  c.failure=reason
  c.failedAt=v.elapsed
  c.power=0
  v.shaftForce=v.gas=0
  v.limiting=false
  if(v.drive)v.drive.kilowatts=0
}
export function loadUpright(v,i,speed,z,nx,nz){
  const c=v.condition,w=c.corners[i]
  const front=i%2===0
  const side=i<2?-1:1
  const axle=front?-.5:.5
  const direct=1-smooth(.22,.91,Math.abs(z-axle*v.spec.wheelbase))
  const lateral=Math.abs(nx)
  const rim=smooth(4.5,17,speed)*(.56+.44*direct)
  const link=smooth(7.5,18.3,speed)*(.68+.32*direct)
  w.rim=limit(w.rim+rim*.81)
  w.arm=limit(w.arm+link*(.86+.25*lateral))
  w.setback=clamp(w.setback+nz*link*.103,-.129,.129)
  w.hose=limit(w.hose+smooth(8.9,17.4,speed)*(.56+.55*direct))
  if(front)c.rack=limit(c.rack+(.18+.41*lateral)*link)
  if(v.spec.driven==='4x4'||front!==(v.spec.driven==='rear')){
    const plunge=limit(-side*nx)*direct
    w.joint=limit(w.joint+smooth(10.2,18.4,speed)*(.54+.62*plunge))
  }
  if(w.joint>=1)stop(v,'Driveshaft broken')
  if(w.arm>=1||speed>18.6){
    w.arm=1
    stop(v,'Collapsed '+wheelPositions[i]+' suspension')
  }
}

export function loadBody(v,x,y,z,ny,nz,speed,closing,delta,breakaway){
  const c=v.condition
  const low=1-smooth(.24,.56,y)
  const front=smooth(.98,1.96,-z),middle=v.spec.engineAt==='middle',rearMotor=v.spec.rearEngine||middle
  const centre=1-smooth(.24,.8,Math.abs(x))
  const engineEnd=rearMotor?smooth(.88,1.82,z):front
  const towards=limit(rearMotor?-nz:nz)
  const end=(.65+.35*centre)*towards*engineEnd
  const upward=limit(ny)*low
  // Only impacts under the power unit can drain the sump. The 1100
  // carries the longitudinal four behind the rear axle, the 1410 Maxi
  // has it between the seats and that axle.
  const pan=smooth(.33,1,rearMotor?z:-z)*centre
  if(!v.spec.arcade){
    if(!v.spec.electric)c.sump=limit(c.sump+pan*(upward*smooth(2.6,9.3,speed)+
      low*engineEnd*towards*smooth(8.9,17,speed)*.79))
    c.gearbox=limit(c.gearbox+(end*.68+upward*pan*.56)*smooth(8.45,19,speed))
  }
  c.grille=limit(c.grille+front*smooth(4,13,speed)*(.53+.47*centre))
  c.latch=limit(c.latch+front*smooth(6,15.7,speed)*(.5+.5*centre))
  const rear=smooth(1.09,2,z)
  const estate=!!v.spec.estate
  const gate=estate?rear*(.28+.72*Math.max(limit(-nz),smooth(1.71,2.13,z))):rear
  c.boot=limit(c.boot+gate*smooth(6.6,16.3,speed))
  const hit=smooth(4.5,15,speed)*(1-smooth(.61,.93,y))
  if(hit){
    for(let i=0;i<4;i++){
      const sign=i<2?-1:1,w=c.corners[i]
      const overlap=1-smooth(.14,1.18,Math.abs(x-.48*sign))
      w.mount=limit(w.mount+hit*overlap*(i%2?rear:front))
    }
    c.lidRate+=front*hit*2.65
    c.trunkRate+=gate*hit*(estate?1.54:2.3)
    c.frontRate+=front*hit*2
    c.backRate+=rear*hit*2
  }
  // Accumulate upper shell distortion from separate roof landings. Track
  // upper window frames separately from impacts below the sill.
  const roof=smooth(.94,1.23,y)
  c.roof=limit(c.roof+roof*smooth(4.5,15,speed)*(.73+.4*limit(-ny)))
  c.aperture=limit(c.aperture+(1-front)*smooth(.13,.74,Math.abs(x))*
    smooth(.26,1,y)*smooth(4,13,speed))
  // Approximate plastic work from the normal impulse and mean closing
  // speed during a crush. Ignore the elastic part and loose scenery.
  if(!breakaway)c.shellWork+=.5*v.spec.mass*closing*delta*smooth(1.7,5.1,speed)
  const left=x<0,pane=left?'leftPane':'rightPane'
  const glass=smooth(7,15,speed)*(1-.91*front)*(1-.82*rear)*
    smooth(.32,.68,Math.abs(x))*(.24+.84*smooth(.28,.92,y))
  // Transfer strain into the adjacent window in a strike on the B-pillar.
  const forward=1-smooth(-.04,.49,z)
  const f=c.corners[left?0:2],r=c.corners[left?1:3]
  // The door skin transfers a side blow into the threaded foot below
  // the quarter light. A moving car sweeps the housing along the flank.
  // Keep the first bend direction on repeat hits until roadside service.
  const support=smooth(.44,.77,Math.abs(x))*smooth(.32,.68,y)*
    (1-smooth(1.09,1.31,y))*(1-smooth(.16,.59,Math.abs(z+.627)))
  if(support>0){
    const bend=support*smooth(1.87,10.64,speed)*(.32+.68*(1-Math.abs(ny)))
    const direction=Math.sign(f.mirror)||(v.u<-.72||Math.abs(v.u)<.72&&nz<-.32?-1:1)
    f.mirror=direction*limit(Math.abs(f.mirror)+bend*(1-.46*Math.abs(f.mirror)))
  }
  const quarter=left?'leftQuarter':'rightQuarter'
  const back=estate?smooth(.856,1.31,z):0
  if(back){
    const strain=smooth(6.7,14.4,speed)*smooth(.33,.675,Math.abs(x))*
      (.27+.83*smooth(.28,.92,y))*(1-.68*smooth(1.69,2.14,z))
    c[quarter]=limit(c[quarter]+strain*back)
  }
  const door=glass*(1-.94*back)
  f.pane=limit(f.pane+door*(.17+.83*forward))
  r.pane=limit(r.pane+door*(1-.83*forward))
  c[pane]=Math.max(f.pane,r.pane,c[quarter])
  // Black louvres stand in for the rear screen of the 1410 Maxi.
  const cross=middle?0:smooth(8.7,18,speed)*(.84*gate+.69*roof*(estate?smooth(1.25,1.82,z):1))
  if(cross>0&&c.rearScreen<.11)c.rearCrack=clamp(x,-.57,.57)
  c.rearScreen=limit(c.rearScreen+cross)
  if(c.motor>=1||speed*end>=18.6)stop(v,'Engine block damaged')
  if(c.gearbox>=1)stop(v,'Transmission failure')
  if(c.roof>=1)stop(v,'Roof structure collapsed')

}

// Reservoir fractions and oil pressure are separate. A roll can uncover
// the pickup even with an intact sump. Brief pressure dips are reversible,
// bearing damage from sustained starvation is cumulative.
// Hinge angle in radians, loose bracket travel in metres. Integrating
// them with the chassis keeps secondary movement identical in a replay.
export function loosePanels(v,dt){
  const c=v.condition
  if(!c.serial||!dt)return
  const heave=clamp((v.shake||0)+(v.bump||0)*.36,-.7,.7)
  const speed=Math.min(1,Math.abs(v.u)/35)
  const wind=speed*speed*(.078+.018*Math.sin(v.elapsed*24)+.011*Math.cos(v.elapsed*39))
  const lift=smooth(.15,.94,c.latch)*(.125+wind-.046*heave)
  c.lidRate+=((lift-c.lid)*193-c.lidRate*7.7)*dt
  c.lid=clamp(c.lid+c.lidRate*dt,0,.285)
  const loose=smooth(.41,.89,c.boot)
  // The roof-hinged hatch moves less in the slipstream and has greater
  // inertia and damping than the horizontal boot panel.
  const angle=loose*(v.spec.estate?.079+wind*.13+.038*heave:.095+wind*.36+.052*heave)
  c.trunkRate+=((angle-c.trunk)*(v.spec.estate?91:166)-c.trunkRate*(v.spec.estate?8.3:6.1))*dt
  if(v.spec.estate&&c.trunk>0&&c.trunkRate<-.105&&c.trunk+c.trunkRate*dt<=0){
    c.trunkStop=v.elapsed
    c.trunkSpeed=-c.trunkRate
  }
  c.trunk=clamp(c.trunk+c.trunkRate*dt,0,.24)
  const hang=(i)=>Math.max(c.corners[i].mount,c.corners[i+2].mount)**2
  c.frontRate+=((hang(0)*(.217+.05*heave)-c.frontHang)*159-c.frontRate*5.7)*dt
  c.frontHang=clamp(c.frontHang+dt*c.frontRate,0,.29)
  c.backRate+=((hang(1)*(.239+.06*heave)-c.backHang)*122-c.backRate*5.9)*dt
  c.backHang=clamp(c.backHang+dt*c.backRate,0,.314)
}

// A roll may uncover the pickup with an intact sump. Brief oil pressure
// dips reverse, bearing damage from sustained starvation accumulates.
export function runSystems(v,dt){
  const c=v.condition
  if(!c.failure&&!v.spec.electric){
    if(!v.excursion&&c.intakeWater)aspirate(v,0,dt)
    const q=v.excursion?.rotation
    const vertical=q?1-2*(q.x*q.x+q.z*q.z):1
    const rev=limit(v.rpm/v.spec.redline)
    if(c.sump)c.oil=limit(c.oil-c.sump*dt*(.036+.035*rev+.021*v.gas))
    const supply=smooth(.015,.36,c.oil)*smooth(-.17,.54,vertical)
    c.pressure+=(supply-c.pressure)*(1-Math.exp(-dt*(supply<c.pressure?5.8:2.1)))
    if(c.pressure<.58){
      c.bearings=limit(c.bearings+dt*(1-smooth(.04,.58,c.pressure))*(.145+.49*rev+.23*v.gas))
      if(c.bearings>=1)stop(v,'Engine seized · oil starvation')
    }
    if(c.temperature>118){
      c.boiling=limit(c.boiling+dt*smooth(118,138,c.temperature)*(.027+.057*rev))
      if(c.boiling>=1||c.motor>=1)stop(v,'Engine seized · overheating')
    }
  }
  if(c.failure){
    c.pressure=Math.max(0,c.pressure-3*dt)
    c.still=!v.excursion&&v.speed<1.6?c.still+dt:0
    return 0
  }
  return (1-.4*c.bearings)*(1-.32*c.gearbox)*(1-.27*c.boiling)
}

// The inlet must stay under while the engine is drawing air. A momentary
// splash drains away, sustained ingestion is terminal for this run.
export function aspirate(v,depth,dt){
  const c=v.condition
  if(c.failure||v.spec.electric)return
  const flow=smooth(.008,.107,depth)*Math.min(3,v.rpm/v.spec.idle)
  c.intakeWater=limit(c.intakeWater+dt*(flow*4.65-(depth<=.008?1.6:0)))
  if(c.intakeWater===1)stop(v,'Engine flooded · water in intake')
}

export function checkFrame(v){
  if(v.condition.shellWork>182000)stop(v,'Chassis buckled')
}
export function failureWarning(c){
  if(c.failure)return c.failure
  if(c.intakeWater>.2)return 'Water in intake'
  if(c.pressure<.56)return 'Oil pressure low'
  if(c.temperature>110)return 'Engine hot'
  if(c.sump>.12)return 'Oil leak'
  if(c.corners.some(w=>w.hose>.84))return 'Brake line failure'
  return ''
}
