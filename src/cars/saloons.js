import {weigh} from '../mass.js'
import {headlamps,rearLamps} from './cn4/datum.js'

// Patrol cars of the Miliția, two more liveries of the 1300. They drive like it
// and share its times. Lamps, radio, siren and uniforms come with the paint.
export const patrols=headlights=>[
  // After an archive photograph of a patrol car beside a road in the seventies.
  {id:'militia-arhiva',name:'Miliția 1974',year:1974,number:'74',colour:'#eeece2',lower:'#111a33',lettering:'#0d0f14',
    beacons:2,registration:'1-B-278'},
  // The later traffic cars, with one tall lamp and a lighter blue.
  {id:'militia-circulatie',name:'Circulația 1978',year:1978,number:'78',colour:'#f0f0ea',lower:'#0e5a9f',lettering:'#0f4f92',
    beacons:1,registration:'1-AG-143'}
].map(e=>({...e,accent:e.lower,militie:true,roadTrim:true,headlights}))

const late=[
  {id:'rosu-cn4',name:'Roșu',number:'01',colour:'#a5141c',registration:'AG 01 CNP'},
  {id:'alb-cn4',name:'Alb',number:'99',colour:'#eceae3',registration:'CJ 08 UNT'},
  {id:'gri-cn4',name:'Gri metalizat',number:'04',colour:'#8d9296',metallic:true,registration:'B 04 DAC'}
].map(e=>({...e,year:2001,accent:'#2b2d30',cn4:true,roadTrim:true,headlights:headlamps}))

// NG gearbox, fifth and final drive of the later saloons. 1.6 with one
// injector: 50 kW at 5,000 rpm and 120 N m, flat from 2,400.
const lateRunning=touring=>({
  ...touring,...weigh('cn4'),
  ratios:[42/11,38/17,34/23,29/28,31/36],finalDrive:34/9,reverse:40/13,
  idle:850,redline:5550,launchRise:1800,maxVelocity:52,
  torque:[[0,60],[1000,91],[1600,108],[2400,118],[3000,120],[3600,116.5],[4300,107.5],[5000,50000*30/(Math.PI*5000)],[5500,82],[6000,54]],
  flywheelInertia:.12,wheelInertia:.87,efficiency:.8,gearEfficiency:[.876,.856,.838,.82,.805],
  clutchCapacity:180,shift:{full:5150,part:3720,down:2290,light:1670},
  tyreWidth:.165,drag:.421,brake:8.75,frontStiffness:48300,rearStiffness:42000,asphalt:.918,gravel:.667
})

// The later 1310 kept the doors, roof, glass and wheelbase of the 1300, so it
// dents, opens and gets dirty like the first one. It runs on the stages only.
// In Rally Battle the 1300 takes its place.
export function lastSaloon({standard}){
  const dynamics=lateRunning(standard.dynamics)
  return {
    ...standard,id:'1310-cn4',donor:standard.id,stageOnly:true,number:late[0].number,liveries:late,livery:late[0],
    name:'Dacia 1310 CN4',trim:'1310 CN4',era:'2001',headlights:headlamps,rearLights:rearLamps,
    engine:'1,557 cc',engineCode:'1.6 SPI',power:'68 PS',gears:'5-speed',weight:Math.round(dynamics.mass)+' kg',
    dynamics,sound:{cylinders:4,exhaustHz:372,warmth:1.16},
    exterior:(e=late[0])=>standard.exterior(e),
    cockpit:(e=late[0])=>standard.cockpit(e)
  }
}
