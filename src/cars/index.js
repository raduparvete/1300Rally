import {inSteps} from '../steps.js'
import {hipster} from './hipster/index.js'
import {raidPickup} from './raid/index.js'
import {loganCupa} from './logan/cupa.js'
import {wildCars} from './wild/index.js'
import {patrols,lastSaloon} from './saloons.js'
import {weigh} from '../mass.js'
import {sport,eleven,pickup,logan,m461} from './lineup.js'
import {touring,roughRoad,tarmac,estate} from '../runningGear.js'
import {backPanel,fittedLamp} from './dacia1300/rear.js'
import {breakLights,loadBay} from './dacia1300/breakProfile.js'
import {breakEntries,breakFinish} from './dacia1300/breakEntries.js'
import {headlampCentre} from './dacia1300/bonnet.js'
// The car ID owns the physics and records. Cosmetic entries share that ID.
const originals=[headlampCentre(-1),headlampCentre(1)]
const entries=[
  {id:'ivory',name:'Carpathian ivory',number:'17',colour:'#f3e8d5',accent:'#c61c12',
    headlights:[...originals,[-.101,.484,-2.123],[.101,.484,-2.123],[-.294,.483,-2.118],[.294,.483,-2.118]]},
  {id:'tour',name:'Tour yellow',number:'11',colour:'#efad22',accent:'#191d1b',
    headlights:[...originals,[-.21,.538,-2.137],[.21,.538,-2.137],[-.359,.261,-2.10],[.359,.261,-2.10]]},
  // The owner's 1970 saloon. It runs in the same class and keeps the
  // same drivetrain. Only the road trim and light hardware change.
  {id:'ruby',year:1970,name:'Carmin 1970',number:'70',colour:'#d8091c',accent:'#fff7db',
    roadTrim:true,headlights:originals},
  ...patrols(originals)
]
// Additional cars need a stable ID for results, a tuning profile and two view factories.
const standard = {
  id:'1300-17', name:'Dacia 1300', trim:'1300', number:'17', era:'1970s', layout:'FWD',
  engine:'1,289 cc', power:'54 PS', gears:'4-speed', weight:Math.round(weigh().mass)+' kg',
  liveries:entries,livery:entries[0],headlights:entries[0].headlights,
  rearLights:{tail:fittedLamp(backPanel.tail),stop:fittedLamp(backPanel.stop),reverse:fittedLamp(backPanel.reverse)},
  dynamics:{
    suspension:touring,...weigh(),track:1.312, wheelRadius:.29, tyreWidth:.155,
    ratios:[3.61,2.26,1.48,1.03], finalDrive:3.78, reverse:3.55, efficiency:.77,
    idle:875, redline:5650, torque:[[0,48],[1200,74],[2100,86],[3200,94],[4200,86],[5250,72.2],[6000,50]],
    wheelInertia:.83, flywheelInertia:.113, gearEfficiency:[.887,.86,.824,.788],
    halfWidth:.818, halfLength:2.17,
    drag:.434, maxSteer:3.5*Math.PI/20,steeringRatio:20, brake:8.7, frontStiffness:46800, rearStiffness:40500,
    asphalt:.91, gravel:.67,
  },
  sound:{cylinders:4, exhaustHz:410, warmth:1.08},
  exterior:(entry=entries[0])=>import('./dacia1300/exterior.js').then(m=>inSteps(m.exteriorSteps(entry))),
  cockpit:(entry=entries[0])=>import('./dacia1300/cockpit.js').then(m=>inSteps(m.cockpitSteps(entry))),
  hood:{eye:[0,1.14,-.715],tilt:.083},
  chase:{height:1.802, distance:6.84},
}

// Original privateer build. The larger twin-carb four and five-speed box
// are period-inspired, with our own 74.6 kW curve and rally gearing.
// Keep the two classes independent even when using the same body tooling.
const cobalt={
  id:'cobalt',name:'Albastru Carpați',number:'8',colour:'#073575',accent:'#faf6de',
  works:true,headlights:entries[0].headlights
}
const r100={
  ...standard,id:'1300-r100',name:'Dacia 1300 R',trim:'R100',number:cobalt.number,
  engine:'1,565 cc',power:'100 hp',gears:'5-speed',weight:Math.round(weigh('r100').mass)+' kg',
  liveries:[cobalt],livery:cobalt,headlights:cobalt.headlights,
  dynamics:{
    ...standard.dynamics,suspension:roughRoad,...weigh('r100'),steeringRatio:16.5,
    idle:1110,redline:6780,launchRise:2725,
    torque:[[0,43],[1100,65],[2100,89],[3200,108],[3950,121],
      [4700,129],[5350,126.5],[5800,121],[6250,113.95],[6800,94],[7200,74]],
    // Close set on the right of FIA form 630, p. 9, with the short crown wheel.
    ratios:[43/14,38/17,37/22,35/27,32/31],finalDrive:33/8,reverse:37/12,
    flywheelInertia:.089,wheelInertia:.88,efficiency:.84,
    gearEfficiency:[.868,.865,.861,.852,.84],clutchCapacity:192,
    shift:{full:6490,part:5080,down:3210,light:2190},
    // Preload (N m) and fractional locking under power on the front axle.
    differential:{preload:11,drive:.23,coast:.048},
    tyreWidth:.175,brake:9.25,frontStiffness:50800,rearStiffness:43700,
    drag:.453,asphalt:.944,gravel:.684
  },
  sound:{cylinders:4,exhaustHz:537,warmth:1.26,twinCarbs:true},
  exterior:()=>standard.exterior(cobalt),
  cockpit:()=>standard.cockpit(cobalt)
}

// Dacia shell with a Renault 12 Gordini 807-20 road-spec swap. Peak
// figures use DIN metric horsepower. Intervening torques are interpolated,
// not a recorded dyno trace. Standard tooth counts from FIA 630 p. 9.
const bleu={
  id:'bleu',name:'Bleu Gordini',number:'12',colour:'#166cd8',accent:'#faf6de',
  works:true,gordini:true,headlights:originals
}
const gordini={
  ...r100,id:'1300-807',name:'Dacia 1300 G',trim:'Gordini',number:bleu.number,
  engine:'1,565 cc',power:'113 PS',weight:Math.round(weigh('gordini').mass)+' kg',engineCode:'Gordini 807-20',
  liveries:[bleu],livery:bleu,headlights:bleu.headlights,
  dynamics:{
    ...standard.dynamics,suspension:tarmac,...weigh('gordini'),steeringRatio:18,
    idle:1000,redline:6500,launchRise:2580,
    torque:[[0,48],[1000,63],[1850,90],[2850,108],[3500,122],
      [4100,135],[4500,14.3*9.80665],[5000,139],[5500,137],[6000,131.4],
      [6250,113*735.49875*30/(Math.PI*6250)],[6500,119],[7000,89]],
    ratios:[47/13,42/18,37/23,34/28,29/31],finalDrive:34/9,reverse:37/12,
    maxVelocity:58,flywheelInertia:.095,wheelInertia:.865,efficiency:.84,
    gearEfficiency:[.873,.868,.857,.848,.84],clutchCapacity:207,
    shift:{full:6330,part:4930,down:2980,light:2140},
    tyreWidth:.175,brake:9.44,frontStiffness:50800,rearStiffness:44350,
    drag:.449,asphalt:.944,gravel:.684
  },
  sound:{cylinders:4,exhaustHz:594,warmth:1.32,twinCarbs:true,weber:true},
  exterior:()=>standard.exterior(bleu),
  cockpit:()=>standard.cockpit(bleu)
}
const fleet=breakEntries(originals,entries[0].headlights)
const wagon={
  ...standard,id:'1300-break',name:'Dacia 1300 Break',trim:'Break',number:fleet[0].number,
  weight:Math.round(weigh('break').mass)+' kg',liveries:fleet,livery:fleet[0],estate:true,
  rearLights:breakLights,headlights:fleet[0].headlights,
  sound:{...standard.sound,loadBay},
  dynamics:{
    ...standard.dynamics,...weigh('break'),suspension:estate,
    halfLength:2.2,drag:.452,estate:true
  },
  chase:{height:1.923,distance:7.17},
  exterior:(entry=fleet[0])=>breakFinish(entry).then(standard.exterior),
  cockpit:(entry=fleet[0])=>breakFinish(entry).then(standard.cockpit)
}
export const cars=[standard,r100,gordini,wagon,sport,eleven,pickup,raidPickup,logan,loganCupa,...wildCars({wagon}),lastSaloon({standard}),m461]

// The electric drive uses its own motor and cabin instead of the combustion car builders.
export const rallyCars=[...cars,hipster]

const versions=new WeakMap()
export function stepLivery(car,step){
  const list=car.liveries
  if(!(list?.length>1))return car
  return inLivery(car,list[(list.indexOf(car.livery)+step+list.length)%list.length].id)
}
export function inLivery(car,id){
  const base=rallyCars.find(c=>c.id===car.id)||car
  const livery=base.liveries?.find(item=>item.id===id)
  if(!livery||livery===base.livery)return base
  if(!versions.has(livery))versions.set(livery,{
    ...base,livery,number:livery.number,headlights:livery.headlights||base.headlights,
    chase:livery.chase??base.chase,
    // The siren belongs to the lamps on the roof, so it comes with the livery.
    ...livery.beacons&&{sound:{...base.sound,siren:true}},
    exterior:()=>base.exterior(livery),cockpit:()=>base.cockpit(livery)
  })
  return versions.get(livery)
}
