import {inSteps} from '../steps.js'
import {cars} from '../cars/index.js'
import {applyFuel} from '../mass.js'

// Fictional contact-racing conversions. Keep the donor shell, hard points,
// driven wheels, axle bias and motor sound, but give each car a distinct
// power band, gearing, cage weight, paint scheme and competition number.
// ps, rpm at peak power, target redline speed (km/h), reinforcement (kg).
const conversions={
  '1300-17':   ['Scânteia','17','#c71a17','#fff2d6',128,6500,153,54],
  '1300-r100': ['Fulger',  '08','#073b9a','#ffbf13',133,6860,158,47],
  '1300-807':  ['Vifor',   '12','#66c8c0','#08263d',134,6720,162,43],
  '1300-break':['Baricada','31','#104735','#f3c53a',136,6040,149,73],
  '1410-sport':['Săgeata', '14','#77152e','#e3b264',131,6980,164,45],
  '1100-s':    ['Viespea', '33','#ffb615','#19191a',108,7220,151,46],
  '1304-4x4':  ['Fierar',  '44','#f6f1dc','#0b5161',156,5760,148,80],
  'aro-m461':  ['Carpați',  '61','#a72c1d','#f6dfaf',201,5060,146,76],
  '1304-r':    ['Vulcan',  '93','#f44510','#17191d',164,6920,156,56],
  'logan':     ['Berbecul','27','#3b4147','#d8ef2a',146,6340,157,56],
  'logan-cupa':['Zimbrul', '99','#41217a','#f3f0ea',149,6420,159,52]
}

// Loads are net of stripped trim. Include the mass and yaw moment of the
// steel end guards, front sump plate, side tubes and cabin cage. The same
// moments are used when the fuel load is recalculated by the 120 Hz solver.
function reinforce(c,kg){
  const loads={...c.loads}
  const ends=c.halfLength-.14
  const nose=c.rearEngine?1:-1
  loads.dryMass+=kg
  loads.moment+=kg*.10*nose*ends
  loads.vertical+=kg*(.48*.435+.52*.765)
  loads.polar+=kg*(.4*(ends*ends+.18)+.6*(c.halfWidth**2+.23))
  return loads
}

function prepare(c,ps,peak,top,kg){
  const truck=c.pickup,light=c.rearEngine
  const torqueAtPeak=ps*735.49875*30/(Math.PI*peak)
  const redline=peak+480
  // The working pickup and estate pull from low rpm. The full-time 4x4
  // runs a hotter cam and taller opening pair, trading launch for top end.
  const pull=c.raid?.66:truck?.96:c.estate?.92:light?.71:.82
  const torque=[[0,.38],[.16,.60],[.32,pull],[.51,pull+.21],[.73,1.135],
    [.88,1.088],[1,1],[redline/peak,.879],[1.16,.62]]
    .map(([rpm,nm])=>[Math.round(rpm*peak),nm*torqueAtPeak])
  const ratios=c.estate?[2.62,1.84,1.41,1.055]:c.raid?[2.76,2.03,1.625,1.238,.96]:
    c.ratios.length===4?[3.08,2.035,1.442,1.055]:
    truck?[3.28,2.20,1.625,1.238,.96]:[3.25,2.28,1.731,1.36,1.073]
  const finalDrive=redline*Math.PI*2*c.wheelRadius*.06/(top*ratios.at(-1))
  const s=c.suspension,rate=1+kg/c.mass
  const brace=a=>({...a,spring:a.spring*rate*1.08,compression:a.compression*rate*1.12,
    rebound:a.rebound*rate*1.09,bar:a.bar*1.12})
  const d={
    ...c,loads:reinforce(c,kg),battle:true,armour:kg/60,torque,ratios,finalDrive,redline,
    suspension:{...s,front:brace(s.front),rear:brace(s.rear),rollInertia:s.rollInertia*rate,
      pitchInertia:s.pitchInertia*rate},
    idle:Math.round(.16*peak),launchRise:Math.round(peak*.42),clutchCapacity:Math.round(1.59*torqueAtPeak),
    flywheelInertia:light?.078:truck?.109:.091,
    gearEfficiency:ratios.map((_,i)=>(truck?.856:.885)-.009*i),
    shift:{full:peak+220,part:Math.round(.81*peak),down:Math.round(.49*peak),light:Math.round(.35*peak)},
    // The Break carries less weight over its driven wheels than the saloons.
    differential:c.estate?{preload:18,drive:.36,coast:.048}:
      c.differential||{preload:light?6:11,drive:light?.14:.24,coast:.048},
    tyreWidth:Math.max(c.tyreWidth,light?.165:truck?.195:.185),
    asphalt:c.estate?1.02:truck?.951:light?.956:.979,
    gravel:c.estate?.805:truck?.792:light?.750:.768,
    brake:truck?9.42:9.66,steeringRatio:Math.min(c.steeringRatio,16.3),
    frontStiffness:c.frontStiffness*rate*1.055,rearStiffness:c.rearStiffness*rate*1.08,
    drag:c.drag+.035
  }
  applyFuel(d,d.loads.litres)
  return d
}

export const battleCars=cars.filter(c=>!c.stageOnly).map(base=>{
  const [name,number,colour,accent,ps,peak,top,kg]=conversions[base.id]
  const dynamics=prepare(base.dynamics,ps,peak,top,kg)
  // A car sold only in road trim lends its first paint job instead.
  const donor=base.liveries.find(e=>!e.roadTrim)||{...base.liveries[0],roadTrim:false}
  const id='battle-'+base.id
  const livery={...donor,id,name,number,colour,accent,model:base.name,
    battle:true,design:base.id,tyreWidth:dynamics.tyreWidth,registration:'AG '+number+' BTL'}
  return {...base,id,battle:true,baseId:base.id,battleName:name,number,livery,liveries:[livery],
    headlights:livery.headlights,dynamics,power:ps+' PS',weight:Math.round(dynamics.mass)+' kg',
    exterior:()=>import('../cars/dacia1300/exterior.js').then(m=>inSteps(m.exteriorSteps(livery))),
    cockpit:()=>import('../cars/dacia1300/cockpit.js').then(m=>inSteps(m.cockpitSteps(livery))),
    rival:()=>import('../cars/battle/rival.js').then(m=>inSteps(m.rivalSteps(livery,dynamics)))}
})
// The Battle version of a car, or of the car it was built from. A Battle car
// brings itself.
export const battleDonor=car=>battleCars.find(c=>c.id===car.id||c.baseId===(car.donor??car.id))
