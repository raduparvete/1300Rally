import {weigh,applyFuel} from '../../mass.js'
import {family} from '../../runningGear.js'
import {logan} from '../lineup.js'

// From the road car to the car of the one-make cup. The class asks for at least
// 1,020 kg without the crew, one spare wheel and no ballast. The weights of the
// single parts are estimates in kg and metres, each at its own mount.
const conversion=[
  // kg, height, station (+aft), mean squared distance about that station
  [-26,.6,.02,.17],    // front seats
  [-18,.62,.87,.19],   // rear bench and its belts
  [-15,.35,-.05,.55],  // carpets and deadening
  [-10,.98,.2,.75],    // headlining, pillar covers, parcel shelf
  [-3,.42,0,2.3],      // wheel covers and rubbing strips
  [-17,.36,1.65,.05],  // spare wheel out of its well
  [17,.46,.72,.05],    // and strapped down behind the seats
  [68,.93,.22,.8],     // cage with its plates
  [26,.55,.06,.19],    // two buckets on their frames
  [6,.86,.2,.17],      // belts
  [10,.42,.3,.1],      // extinguishers
  [22,.24,-1.5,.12],   // sump guard
  [14,.5,.1,1.5]       // cut-off wiring, trip meter, mudflaps, wider pipe
]
export function weighCupa(litres=18,crew=150){
  const spec=weigh('logan',litres,crew),loads=spec.loads
  for(const [kg,y,z,radius2] of conversion){
    loads.dryMass+=kg
    loads.moment+=kg*z
    loads.vertical+=kg*y
    loads.polar+=kg*(z*z+radius2)
  }
  applyFuel(spec,loads.litres)
  return spec
}

// Gas dampers and stiffer springs on the standard mounts. A stiff bar at the back
// and a soft one in front keep the outer front tyre from being overloaded, so the
// nose turns in. Spacers of 10 mm under
// the rear springs give back the travel that the cage and the spare wheel take.
export const cupSuspension={
  ...family,
  front:{...family.front,spring:31500,compression:1720,rebound:2980,bar:3400},
  rear:{...family.rear,spring:27200,compression:1390,rebound:2380,bar:10600},
  tyreRate:205000,tyreResponse:.246,compliance:.039,camberGain:.47,droop:.108
}

// The sealed standard engine gives about 95 PS at 5,500 rpm and 145 Nm at 3,000
// with its own exhaust and mapping. The gears stay, the final drive is 14×63. A
// 190 mm competition tyre of the road car's height serves both surfaces.
const rated=95*735.49875*30/(Math.PI*5500)
export const cupSpec={
  ...logan.dynamics,...weighCupa(),cup:true,suspension:cupSuspension,
  finalDrive:63/14,idle:820,redline:6100,launchRise:2400,tyreWidth:.19,coldPressure:[1.9,1.9],
  torque:[[0,70],[1000,110],[1500,123.5],[2000,133],[2500,141],[3000,145],[3500,143.8],[4000,140],
    [4600,134],[5100,127],[5500,rated],[5900,107],[6400,78]],
  clutchCapacity:214,shift:{full:5720,part:4200,down:2700,light:1850},
  drag:.456,brake:9.42,brakeBias:.64,
  frontStiffness:60400,rearStiffness:54600,asphalt:.985,gravel:.722
}
