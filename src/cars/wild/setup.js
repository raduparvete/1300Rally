import {weigh,applyFuel} from '../../mass.js'
import {coupe,estate,utility,swingAxle} from '../../runningGear.js'
import {sport,pickup,eleven} from '../lineup.js'
import {stance} from './stance.js'

// Weights are estimates in kg and metres, each part at its own mount:
// kg, height, station (+aft), mean squared distance about that station.
function convert(key,rows,tank,litres=18,crew=150){
  const spec=weigh(key,litres,crew),loads=spec.loads
  for(const [kg,y,z,radius2] of rows){
    loads.dryMass+=kg
    loads.moment+=kg*z
    loads.vertical+=kg*y
    loads.polar+=kg*(z*z+radius2)
  }
  if(tank)loads.tank=tank
  applyFuel(spec,loads.litres)
  return spec
}

// The 1410 Sport's engine and gearbox leave the nose. A tuned four stands behind
// the seats and drives the rear wheels through a transaxle behind it.
const maxiParts=[
  [-116,.477,-1.4685,.049],[-39,.304,-.9155,.039], // engine and gearbox out
  [-21,.33,-1.05,.42],                             // front half-shafts, exhaust front end
  [-18,.62,.75,.19],[-9,.5,1.75,.12],              // rear bench, spare wheel
  [-41,.52,.05,.6],                                // trim, carpets, front seats
  [-29,.62,0,2.6],                                 // bumpers, glass, thinner skins
  [143,.5,.79,.055],                               // engine with its turbocharger
  [61,.33,1.19,.05],                               // five-speed transaxle, limited slip
  [15,.42,-1.72,.21],[8,.4,-1.2,.3],               // radiator, oil cooler and pipes
  [22,.31,1.12,.55],                               // rear arms, shafts and discs
  [47,.86,.12,.72],                                // cage and bulkhead
  [19,.55,.06,.19],                                // two buckets
  [27,.55,0,2.05],                                 // arches, skirts, spoiler and wing
  [15,.3,0,2.02]                                   // wider wheels and tyres
]
const watts=(ps,rpm)=>ps*735.49875*30/(rpm*Math.PI)

// The Break keeps its nose-heavy layout. A 2.0 16V four from a Clio RS goes in
// front, a five-speed box with a centre differential behind it, and a driven
// axle takes the place of the plain rear beam.
const lupParts=[
  [-113,.477,-1.569,.049],[131,.487,-1.561,.052], // old engine out, new one in
  [-35,.304,-1.042,.039],[58,.302,-.96,.058],     // gearbox with centre differential
  [9,.292,.12,.44],                               // two propeller shafts and their bearing
  [43,.291,1.221,.17],                            // rear axle with differential, less the beam
  [18,.29,0,1.93],                                // larger discs, callipers and drums
  [31,.42,.08,1.13],                              // seam welds, tower braces, axle mounts
  [21,.29,0,1.94]                                 // wider wheels and tyres
]
export const lupSuspension={
  ...estate,
  front:{...estate.front,mass:34.6,spring:30200,compression:1420,rebound:2540,bar:7600},
  rear:{...estate.rear,mass:49.5,spring:27800,compression:1390,rebound:2480,bar:5200},
  rollInertia:348,pitchInertia:1251,beamInertia:28.4,tyreRate:189000,tyreResponse:.262,
  // Shorter bump rubbers take up part of the lost travel.
  jounce:.05,droop:.112,antiDive:.14,compliance:.046
}
// Renault gives 197 PS at 7,250 rpm and 215 Nm for the engine. The curve in
// between, the gears and the differentials are estimates for this car.
export function lupSpec(base){
  const {track,radius,tyre,halfWidth,drop}=stance.lup,weights=convert('break',lupParts)
  return {
    ...base,...weights,cgHeight:weights.cgHeight-drop,rideLift:-drop,
    wild:'lup',suspension:lupSuspension,timingClass:'1300-break-lup',
    track,wheelRadius:radius,tyreWidth:tyre,halfWidth,coldPressure:[1.95,2.05],maxVelocity:60,
    idle:900,redline:7500,launchRise:3300,
    torque:[[0,60],[1000,112],[1800,146],[2600,169],[3500,189],[4500,207],[5500,215],[6200,211],
      [6800,201.5],[7250,watts(197,7250)],[7600,171],[8000,120]],
    ratios:[3.09,1.95,1.42,1.13,.94],finalDrive:4.11,reverse:3.2,
    flywheelInertia:.094,wheelInertia:1.12,efficiency:.82,gearEfficiency:[.855,.85,.846,.84,.834],
    clutchCapacity:305,shift:{full:7180,part:5000,down:2950,light:2200},
    driven:'4x4',centreDiff:{preload:28,drive:.32,coast:.1},
    differential:{preload:10,drive:.18,coast:.05},rearDiff:{preload:18,drive:.32,coast:.12},
    drag:.487,steeringRatio:17,brake:9.9,
    // The front brakes do most of the work, so the tail stays put when the
    // driver brakes in a fast bend. The handbrake is there to bring it round.
    brakeBias:.72,rearGrip:1.04,
    frontStiffness:64000,rearStiffness:56500,asphalt:1.01,gravel:.735
  }
}

export const maxiSuspension={
  ...coupe,
  front:{...coupe.front,spring:30500,compression:1540,rebound:2720,bar:11000},
  rear:{...coupe.rear,spring:38500,compression:1830,rebound:3240,bar:5500},
  tyreRate:213000,tyreResponse:.238,compliance:.036,jounce:.06,droop:.085
}
export const maxiSpec={
  ...sport.dynamics,...convert('sport',maxiParts,{z:.03,y:.22,capacity:50}),
  wild:'maxi',engineAt:stance.maxi.engineAt,suspension:maxiSuspension,timingClass:'1410-maxi',
  track:stance.maxi.track,wheelRadius:stance.maxi.radius,
  tyreWidth:stance.maxi.tyre,rearTyreWidth:stance.maxi.rearTyre,
  halfWidth:stance.maxi.halfWidth,halfLength:2.17,coldPressure:[1.9,2],
  driven:'rear',maxVelocity:64,downforce:{front:.31,rear:.55},
  ratios:[2.6,1.78,1.35,1.1,.93],finalDrive:4.22,reverse:3.1,
  idle:1150,redline:7200,launchRise:4100,
  torque:[[0,58],[1500,108],[2500,152],[3300,200],[4000,246],[4750,280],[5500,291],
    [6000,290],[6500,watts(260,6500)],[6900,252],[7200,226],[7600,160]],
  turbo:{peak:1.5,range:[1400,3500]},
  flywheelInertia:.082,wheelInertia:1.18,efficiency:.86,gearEfficiency:[.885,.88,.875,.87,.865],
  clutchCapacity:430,clutchSlip:2.7,shift:{full:6850,part:5200,down:2900,light:2300},
  // A soft lock lets the inside wheel spin first and warn the driver. The
  // wide rear tyres hold on for longer than those in front, so the car
  // pushes a little before the tail comes round.
  differential:{preload:10,drive:.12,coast:.06},rearGrip:1.2,pedal:3,
  drag:.52,maxSteer:.52,steeringRatio:14.6,brake:10.3,brakeBias:.57,
  frontStiffness:69000,rearStiffness:118000,asphalt:1.06,gravel:.742
}

// The 1304 4×4 with everything off that a mountain doesn't ask for. Its 1.6
// makes way for a two-litre turbo. Radiator, battery and fuel cell move on to
// the bed, or the nose would carry far too much of it.
const varfParts=[
  [-122,.551,-1.686,.049],[149,.532,-1.63,.06],    // old engine out, turbo engine in
  [-16,.6,-1.99,.05],[8,.42,-2.1,.12],             // radiator out of the nose, intercooler in
  [15,.33,-.95,.18],                               // stronger gearbox, centre differential
  [-24,.52,-.35,4.4],                              // bumpers and their irons
  [-42,.85,-.14,.42],[17,.52,.03,.19],             // bench, trim, side glass; two buckets
  [-46,.8,-1.32,.24],[-31,.86,-.35,.21],           // wings and bonnet, doors, now composite
  [-43,.71,1.5,.31],[-18.5,.319,1.79,.061],        // steel tub and tailgate, spare wheel
  [41,.93,.31,.86],                                // cage with its stays to the bed
  [32,.36,-.1,2.7],[12,1.52,1.98,.25],             // arches, sills and splitter; wing
  [23,.9,.86,.12],[27,.79,1.26,.07],               // radiator with fans and water; battery, cell
  [16,.31,0,2.4]                                   // brakes, wider wheels and tyres
]
export const varfSuspension={
  ...utility,
  front:{mass:37.5,spring:38500,compression:1880,rebound:3310,bar:13800,centre:.092},
  rear:{mass:44.8,spring:36000,compression:1720,rebound:3040,bar:7400,centre:.178},
  rollInertia:352,pitchInertia:1490,beamInertia:35,tyreRate:224000,tyreResponse:.232,
  jounce:.07,droop:.088,antiDive:.17,camberGain:.95,compliance:.034,trail:.027,scrubRadius:.029
}
// Renault's two-litre turbo gives 275 PS and 360 Nm in the Mégane RS Trophy.
// This one has a little more of both. The rest of the car is made up.
export const varfSpec={
  ...pickup.dynamics,...convert('pickup',varfParts,{z:1.26,y:.8,capacity:45}),
  wild:'varf',radiatorAt:'bed',suspension:varfSuspension,timingClass:'1304-varf',rideLift:-stance.varf.drop,
  track:stance.varf.track,wheelRadius:stance.varf.radius,tyreWidth:stance.varf.tyre,
  halfWidth:stance.varf.halfWidth,halfLength:2.43,coldPressure:[1.85,1.85],
  maxVelocity:64,downforce:{front:.52,rear:.86},
  ratios:[2.92,1.98,1.47,1.16,.95],finalDrive:4.1,reverse:3.2,
  idle:1050,redline:6900,launchRise:3700,
  torque:[[0,70],[1500,148],[2200,213],[2800,292],[3300,349],[3800,374],[4500,378],[5100,366],
    [5600,348],[6000,watts(280,6000)],[6400,302],[6900,258],[7300,170]],
  turbo:{peak:1.6,range:[1500,3600],size:1.16},
  flywheelInertia:.088,wheelInertia:1.31,efficiency:.83,gearEfficiency:[.862,.857,.852,.847,.841],
  clutchCapacity:560,clutchSlip:2.2,shift:{full:6500,part:4900,down:2850,light:2250},
  driven:'4x4',centreDiff:{preload:30,drive:.34,coast:.11},
  differential:{preload:12,drive:.2,coast:.06},rearDiff:{preload:20,drive:.32,coast:.12},
  rearGrip:1.05,pedal:3,
  drag:.71,maxSteer:.5,steerReach:1.15,steeringRatio:14.4,brake:10.6,brakeBias:.62,
  frontStiffness:92000,rearStiffness:89000,asphalt:1.08,gravel:.755
}
varfSpec.cgHeight-=stance.varf.drop

// The 1100 S for the hills. The engine stays behind the axle and grows from 1.1
// to 1.8 litres. Everything that can stand in the nose moves there to hold the
// front wheels down: radiator, battery and oil cooler.
const coastaParts=[
  [-98,.477,1.508,.049],[117,.47,1.49,.056],       // old engine out, 1.8 with two Webers in
  [-33,.304,.925,.039],[43,.31,.94,.05],           // five-speed transaxle, limited slip
  [-10,.56,1.78,.05],[17,.31,-1.72,.09],           // radiator out of the tail, a wider one in the nose
  [8,.27,-.1,.95],                                 // two water pipes under the floor
  [-15,.6,1.4,.04],[13,.52,-1.32,.05],             // battery to the front
  [-14,.41,-1.456,.05],[-13,.42,0,3.6],            // spare wheel, bumpers and their irons
  [-58,.55,.18,.44],[16,.5,-.06,.19],              // seats, trim and carpets; two buckets
  [-46,.68,.05,1.2],                               // aluminium doors and lids, plastic windows
  [33,.8,.05,.55],                                 // cage
  [17,.42,0,1.75],[9,.29,0,1.35]                   // arches and spoiler; wheels, tyres, brakes
]
export const coastaSuspension={
  ...swingAxle,
  front:{...swingAxle.front,mass:26.4,spring:23500,compression:1130,rebound:2080,bar:9800},
  rear:{...swingAxle.rear,mass:30.8,spring:33500,compression:1490,rebound:2710,centre:.245},
  rearStatic:.034,tyreRate:187000,tyreResponse:.236,jounce:.05,droop:.06,compliance:.042,rollInertia:221,pitchInertia:801
}
// Alpine's 1.8 rally engine is quoted with 176 hp at 7,200 rpm and 195 Nm at
// 5,000. This one is a little stronger on top. All the rest is made up.
export const coastaSpec={
  ...eleven.dynamics,...convert('eleven',coastaParts),
  wild:'coasta',radiatorAt:'nose',suspension:coastaSuspension,timingClass:'1100-s-coasta',rideLift:-stance.coasta.drop,
  track:stance.coasta.track,wheelRadius:stance.coasta.radius,tyreWidth:stance.coasta.tyre,rearTyreWidth:stance.coasta.rearTyre,
  halfWidth:stance.coasta.halfWidth,halfLength:1.965,coldPressure:[1.6,1.9],maxVelocity:60,
  ratios:[2.75,1.94,1.49,1.2,.985],finalDrive:33/8,reverse:3.08,
  idle:1200,redline:7800,launchRise:4300,
  torque:[[0,40],[1500,78],[2500,106],[3300,130],[4000,156],[4600,179],[5100,193],[5500,195],[6100,190.5],
    [6700,183.5],[7200,watts(180,7200)],[7600,159],[8100,118]],
  flywheelInertia:.068,wheelInertia:.94,efficiency:.87,gearEfficiency:[.89,.886,.882,.878,.874],
  clutchCapacity:268,shift:{full:7450,part:5400,down:3300,light:2600},
  differential:{preload:10,drive:.16,coast:.07},rearGrip:1.2,pedal:3,
  drag:.6,maxSteer:.52,steeringRatio:14.2,brake:10.2,brakeBias:.55,
  frontStiffness:60000,rearStiffness:88000,asphalt:1.05,gravel:.745
}
coastaSpec.cgHeight-=stance.coasta.drop
