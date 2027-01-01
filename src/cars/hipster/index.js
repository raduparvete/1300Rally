import {weigh} from '../../mass.js'
import {touring} from '../../runningGear.js'

const headlights=[[-.531,.91,-1.46],[.531,.91,-1.46]]
const fjord={id:'fjord',name:'Hipster Concept',year:2025,number:'25',colour:'#7295af',accent:'#ab457b',headlights}

// Concept dimensions from Dacia. Mass, reduction, power curve and grip are
// game tuning. Hold constant torque at launch, then about 45 kW to the cut.
const dynamics={
  ...weigh('hipster',0),electric:true,suspension:touring,track:1.326,
  wheelRadius:.319,tyreWidth:.193,halfWidth:.775,halfLength:1.5,driven:'front',
  ratios:[1],finalDrive:9.6,reverse:1,efficiency:.93,
  idle:0,redline:9300,torque:[[0,108],[3850,108],[4800,89.5],[6000,71.6],[7600,56.5],[9000,47.74],[9300,0]],
  regen:17,flywheelInertia:.025,wheelInertia:.94,
  drag:.46,maxSteer:.56,steeringRatio:14.5,brake:9.1,
  frontStiffness:48700,rearStiffness:42500,asphalt:.94,gravel:.69
}
export const hipster={
  id:'hipster',stageOnly:true,donor:'logan',name:'Dacia Hipster',trim:'Hipster',era:'2025',number:fjord.number,
  electric:true,engine:'Electric',power:'45 kW',gears:'Single speed',layout:'FWD',
  weight:Math.round(dynamics.mass)+' kg',dynamics,liveries:[fjord],livery:fjord,headlights,
  rearLights:{tail:[.604,1.165,1.434],stop:[.604,1.313,1.434],reverse:[.604,1.235,1.434]},
  hood:{eye:[0,1.16,-.69],tilt:.1},chase:{height:1.95,distance:5.95},
  sound:{electric:true,cylinders:0},
  exterior:()=>import('./exterior.js').then(m=>m.createExterior(fjord)),
  cockpit:()=>import('./cockpit.js').then(m=>m.createCockpit())
}
