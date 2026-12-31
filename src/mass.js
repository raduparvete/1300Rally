import {parts} from './parts.js'

// Coordinates use the same metre frame as the 3D model (nose at -Z).
// FIA 5496 p.2 gives 860 kg with spare and fluids, no petrol or tools.
// The Renault 12 saloon's 525/375 kg running-order split is the reference
// for the longitudinal moment, not a measured weight of a rally Dacia.
export const wheelbase=2.441
export const tank={z:1.695,y:.315,capacity:50}
const fuelKg=.743
const stockMotor={block:113,gearbox:35,gearZ:-1.042,extras:0,rideHeight:0}
// Net change after removing the boot, parcel shelf and rear screen, then
// adding the glazed hatch, long roof, extended floor and cargo framing.
// Scale to 960 kg in running order. The service book's 520/425 axle
// weights are a proxy for the split. Height and radii are estimated.
const estateBody={kg:960-860-tank.capacity*fuelKg,z:1.04,y:.932,radius2:.79}
// The last 1310: 940 kg ready to drive. What the later bumpers, dash, seats
// and injection add lies all over the car, a little ahead of its middle.
const lateMotor={...stockMotor,block:122,gearbox:39}
const lateTrim={kg:940-860-tank.capacity*fuelKg-(lateMotor.block-stockMotor.block)-(lateMotor.gearbox-stockMotor.gearbox),
  z:-.12,y:.561,radius2:1.24}
// Distinct shell datums, measured from the middle of the wheelbase. Curb
// mass includes fuel, no crew. The 1304 workshop table gives 600/480 kg.
// The 1100 S uses the 1100's mass and Renault 8 rear bias as a proxy.
// Fuel heights, unladen CG heights and shell yaw radii are estimated.
const sportShell={kg:900,front:.589,height:.484,wheelbase:2.24,yawRadius:.998,
  tank:{z:1.533,y:.367,capacity:50},crewZ:.013,crewY:.741}
const elevenShell={kg:760,front:.375,height:.491,wheelbase:2.27,yawRadius:.981,
  tank:{z:.883,y:.599,capacity:38},crewZ:-.063,crewY:.748}
// Logan 1.6 MPI: 980 kg ready to drive, workshop manual table 1.1. No axle
// weights are published. A front-drive saloon like this carries about 60 %
// on the front wheels. The tank sits ahead of the rear beam.
const loganShell={kg:980,front:.604,height:.527,wheelbase:2.63,yawRadius:1.137,
  tank:{z:.872,y:.327,capacity:50},crewZ:-.12,crewY:.742}
const pickupShell={kg:1080,front:600/1080,height:.592,wheelbase:2.675,yawRadius:1.239,
  tank:{z:.706,y:.346,capacity:50},crewZ:-.196,crewY:.844}
export const installations={
  standard:stockMotor,
  hipster:{shell:{kg:805,front:.54,height:.48,wheelbase:2.24,yawRadius:.87,
    tank:{z:0,y:0,capacity:0},crewZ:.02,crewY:.758},
    block:50,gearbox:18,blockZ:-1.08,gearZ:-.95},
  m461:{shell:{kg:1550,front:.54,height:.735,wheelbase:2.335,yawRadius:1.067,
    tank:{z:.83,y:.48,capacity:70},crewZ:.136,crewY:1.026},
    block:178,gearbox:72,blockZ:-1.22,gearZ:-.614},
  sport:{shell:sportShell,block:116,gearbox:39,blockZ:-1.4685,gearZ:-.9155},
  eleven:{shell:elevenShell,block:98,gearbox:33,blockZ:1.508,gearZ:.925},
  pickup:{shell:pickupShell,block:122,gearbox:47,blockZ:-1.686,gearZ:-1.127},
  // Engine and gearbox side by side across the car, ahead of the wheels.
  logan:{shell:loganShell,block:109,gearbox:34,blockZ:-1.522,gearZ:-1.446},
  break:{...stockMotor,body:estateBody},
  cn4:{...lateMotor,body:lateTrim},
  r100:{block:123,gearbox:42,gearZ:-1.013,extras:6,rideHeight:.003},
  gordini:{block:117,gearbox:42,gearZ:-1.013,extras:2,rideHeight:-.016}
}
const blockZ=-1.569
const blockY=.477
const stock=installations.standard
const baseMass=860-stock.block-stock.gearbox
const fullMass=860+tank.capacity*fuelKg
const baseZ=fullMass*(.5-525/900)*wheelbase-tank.capacity*fuelKg*tank.z-
  stock.block*blockZ-stock.gearbox*stock.gearZ
const baseY=860*.504-stock.block*blockY-stock.gearbox*.304
const shellYaw=858
const square=x=>x*x

// Calibrate the bare body's moment to the factory curb split before
// replacing full fuel with the actual stage fill and adding both seats.
function weighShell(key,e,litres,crew){
  const s=e.shell,t=s.tank,f=t.capacity*fuelKg
  const dryMass=s.kg-f+crew
  const moment=s.kg*(.5-s.front)*s.wheelbase-f*t.z+s.crewZ*crew
  const vertical=s.kg*s.height-f*t.y+s.crewY*crew
  const bare=s.kg-f-e.block-e.gearbox
  const polar=bare*square(s.yawRadius)+e.block*(square(e.blockZ)+.049)+
    e.gearbox*(square(e.gearZ)+.039)+crew*(square(.35)+square(s.crewZ)+.056)
  const loads={key,dryMass,moment,vertical,polar,crew,litres,tank:t}
  const out={loads,wheelbase:s.wheelbase}
  applyFuel(out,litres)
  return out
}

// Include the two strapped-in occupants at the actual seating stations.
// Yaw inertia uses the parallel-axis theorem about the loaded centre.
// Component weights, heights, polar radii and fuel flow are estimates.
export function weigh(key='standard',litres=18,crew=150){
  const e=installations[key]
  if(e.shell)return weighShell(key,e,Math.max(0,Math.min(litres,e.shell.tank.capacity)),crew)
  const body=e.body
  const dryMass=baseMass+e.block+e.gearbox+e.extras+crew+(body?.kg||0)
  const moment=baseZ+e.block*blockZ+e.gearbox*e.gearZ-e.extras*1.72-.077*crew+(body?body.kg*body.z:0)
  const vertical=baseY+e.block*blockY+.304*e.gearbox+e.extras*.26+.759*crew+dryMass*e.rideHeight+
    (body?body.kg*body.y:0)
  const polar=shellYaw+e.block*(square(blockZ)+.049)+e.gearbox*(square(e.gearZ)+.039)+
    e.extras*(square(1.72)+.14)+crew*(square(.35)+square(.077)+.056)+
    (body?body.kg*(square(body.z)+body.radius2):0)
  const loads={key,dryMass,moment,vertical,polar,crew,litres}
  const out={loads,wheelbase}
  applyFuel(out,litres)
  return out
}

// Approximate assembly masses in kg including the competition tubes,
// the Break's window glass, the pickup latch and the Raid winch guard.
export function assemblyMass(d,bit){
  if(special[d.wild])return special[d.wild][bit]
  if(bit===parts.front)return (d.raid?25:9)+(d.battle?6:0)
  if(bit===parts.back)return (d.pickup?12:7)+(d.battle?6:0)
  if(bit===parts.bonnet)return d.rearEngine?10:14
  if(bit===parts.boot)return d.pickup?15:d.estate?23:10
  return bit===parts.wing?4:6
}

// Thin composite panels. The rear lid of the 1410 Maxi takes the louvres along,
// the front of the 1304 Vârf its splitter.
const special={
  maxi:{[parts.front]:9,[parts.back]:6,[parts.bonnet]:9,[parts.boot]:13,[parts.wing]:8},
  varf:{[parts.front]:11,[parts.back]:8,[parts.bonnet]:8,[parts.boot]:7,[parts.wing]:12},
  coasta:{[parts.front]:6,[parts.back]:4,[parts.bonnet]:7,[parts.boot]:6}
}

// Rest stations measured from the donor meshes, rounded for the fittings
// and brackets. Each tuple is [Z aft, Y up, local squared yaw radius] in
// metres and m². A bent or open lid still leaves with the same mass.
const saloon={
  [parts.front]:[-2.04,.43,.12],[parts.back]:[2.163,.441,.217],
  [parts.bonnet]:[-1.512,.857,.226],[parts.boot]:[1.931,.86,.193],
  [parts.wing]:[2.09,.995,.186],rail:[0,.327,.228,.841],
  push:[-2.095,.358,.268],guard:[2.263,.391,.265]
}
const pickup={
  [parts.front]:[-2.136,.488,.258],[parts.back]:[2.215,.555,.539],
  [parts.bonnet]:[-1.724,.922,.209],[parts.boot]:[2.365,.909,.13],
  [parts.wing]:[2.41,1.146,.201],rail:[0,.381,.257,.851],
  push:[-2.11,.299,.262],guard:[2.44,.371,.287]
}
const stations={
  gordini:{...saloon,[parts.front]:[-2.005,.396,.19]},
  break:{...saloon,[parts.back]:[2.189,.44,.224],[parts.boot]:[2.069,.833,.135],
    [parts.wing]:[1.862,1.46,.138]},
  sport:{
    [parts.front]:[-1.878,.459,.25],[parts.back]:[2.01,.46,.308],
    [parts.bonnet]:[-1.397,.873,.231],[parts.boot]:[1.868,.822,.197],
    [parts.wing]:[1.947,1.026,.186],rail:[0,.327,.196,.841],
    push:[-1.97,.442,.268],guard:[2.13,.415,.265]
  },
  eleven:{
    [parts.front]:[-1.821,.387,.201],[parts.back]:[1.961,.427,.218],
    [parts.bonnet]:[-1.314,.854,.295],[parts.boot]:[1.649,.903,.165],
    [parts.wing]:[1.871,1.024,.167],rail:[0,.298,.228,.777],
    push:[-1.875,.358,.223],guard:[2.061,.391,.222]
  },
  maxi:{[parts.front]:[-1.76,.337,.295],[parts.back]:[1.813,.326,.305],[parts.bonnet]:[-1.416,.832,.219],
    [parts.boot]:[1.545,.98,.246],[parts.wing]:[1.99,1.19,.215]},
  varf:{...pickup,[parts.front]:[-2.198,.368,.205],[parts.back]:[2.177,.361,.32],[parts.bonnet]:[-1.716,.922,.171],
    [parts.boot]:[2.365,.908,.087],[parts.wing]:[2.038,1.53,.367]},
  coasta:{[parts.front]:[-1.741,.307,.24],[parts.back]:[1.966,.4,.147],[parts.bonnet]:[-1.338,.851,.282],
    [parts.boot]:[1.654,1.017,.137]},
  pickup,raid:{...pickup,[parts.front]:[-2.042,.458,.221],[parts.back]:[2.22,.543,.521]}
}

const sheet=parts.front|parts.back|parts.bonnet|parts.boot
const competition=sheet|parts.left|parts.right|parts.wing
// Rebuild from the intact moments in stable bit order. A replay fork can
// share this immutable snapshot until a different set of panels departs.
// Wheels are unsprung: their hub and tyre share a per-axle mass in solveRide.
// Removing that mass here alone would incorrectly lighten the sprung body.
export function refreshMass(v){
  const c=v.spec
  if(!c.loads)return
  const bits=v.condition.missing&(c.battle?competition:c.downforce?sheet|parts.wing:sheet)
  if(bits===(c.loads.missing||0))return
  const intact=c.loads.intact||Object.freeze({...c.loads})
  const m={...intact,intact,missing:bits,lateral:0}
  const shape=stations[special[c.wild]?c.wild:c.raid?'raid':intact.key]||saloon
  function remove(kg,[z,y,r2,width=0],side=0){
    const x=side*width
    m.dryMass-=kg
    m.moment-=kg*z
    m.vertical-=kg*y
    m.lateral-=kg*x
    m.polar-=kg*(z*z+x*x+r2)
  }
  for(let mask=bits;mask;mask&=mask-1){
    const bit=mask&-mask,kg=assemblyMass(c,bit)
    const guard=c.battle&&(bit===parts.front?shape.push:bit===parts.back?shape.guard:null)
    if(guard)remove(6,guard)
    remove(kg-(guard?6:0),shape[bit]||shape.rail,bit===parts.left?-1:1)
  }
  const oldZ=c.cgZ,r=v.ride,offset=r?.offset
  c.loads=bits?Object.freeze(m):intact
  applyFuel(c,v.litres??intact.litres)
  if(!r||!c.suspension)return
  sprung(c,r)
  // Maintain the axle midpoint velocity and each suspension mount's
  // position as the reference moves. Never apply a second impact impulse.
  if(!v.excursion){
    v.v+=(oldZ-c.cgZ)*v.rate
    r.height+=(offset-r.offset)*r.pitch
    r.velocity+=(offset-r.offset)*v.pitchRate
  }
}

// Height in the body's own frame, which a raised suspension carries along.
export const bodyCentre=c=>(c.cgHeight??.5)-(c.rideLift||0)

export function applyFuel(c,litres){
  const {dryMass,moment,vertical,polar}=c.loads
  const t=c.loads.tank||tank
  const f=Math.max(0,Math.min(t.capacity,litres))*fuelKg
  const mass=c.mass=dryMass+f
  const z=c.cgZ=(moment+t.z*f)/mass
  c.frontShare=.5-z/(c.wheelbase||wheelbase)
  c.cgHeight=(vertical+t.y*f)/mass+(c.rideLift||0)
  c.cgX=(c.loads.lateral||0)/mass
  c.inertia=polar+f*(square(t.z)+.093)-mass*(square(z)+square(c.cgX))
}

// Integrate fuel use from positive engine work plus carburettor idle flow.
// The short special stages always start with sufficient petrol. Updating
// moments on the same tick as the solver makes replay independent of FPS.
export function consumeFuel(v,dt){
  const c=v.spec
  if(c.electric||!c.loads||v.condition?.failure)return
  const power=Math.max(0,v.drive.kilowatts||0)
  v.litres=Math.max(0,v.litres-dt*(.94+.412*power)/3600)
  applyFuel(c,v.litres)
  sprung(c,v.ride)
}

function sprung(c,r){
  const k=c.suspension
  r.sprung=c.mass-2*(k.front.mass+k.rear.mass)
  r.share=(c.mass*c.frontShare-2*k.front.mass)/r.sprung
  r.offset=(.5-r.share)*c.wheelbase
}
