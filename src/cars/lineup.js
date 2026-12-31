import {inSteps} from '../steps.js'
import {weigh} from '../mass.js'
import {coupe,swingAxle,utility,family} from '../runningGear.js'

// All hard points are metres about the axle midpoint. The crew and 18 L
// of stage petrol come from weigh(). Road and competition paint share the
// same running gear and timing class for each of the three bodies.
const pair=(x,y,z)=>[[-x,y,z],[x,y,z]]
const watts=(w,rpm)=>w*30/(Math.PI*rpm)
function model(id,name,trim,era,engine,engineCode,power,layout,lights,rearLights,finishes,dynamics,sound,hood,chase){
  const key=dynamics.loads.key
  const liveries=finishes.map(e=>({...e,family:key,model:name,headlights:key==='eleven'&&!e.roadTrim?
    [...lights,...pair(.57,.34,-1.892)]:lights}))
  const livery=liveries[0]
  return {id,name,trim,era,engine,engineCode,power,layout,gears:dynamics.ratios.length+'-speed',
    weight:Math.round(dynamics.mass)+' kg',liveries,livery,number:livery.number,headlights:lights,rearLights,
    // Four lamps side by side share one veil of glare, so each adds less.
    lampGlow:key==='sport'?{colour:0xffe6ae,strength:.46}:key==='eleven'?{colour:0xffe6ae,strength:.6}:{colour:0xffeccb,strength:.85},
    dynamics,sound,hood,chase,pickup:!!dynamics.pickup,rearEngine:!!dynamics.rearEngine,
    exterior:(e=livery)=>import('./dacia1300/exterior.js').then(m=>inSteps(m.exteriorSteps(e))),
    cockpit:(e=livery)=>import('./dacia1300/cockpit.js').then(m=>inSteps(m.cockpitSteps(e)))}
}

// 1988, long doors and the later five-speed option. Peak figures follow
// the 65 PS / 100 Nm specification. Intermediate torques are estimates.
export const sport=model('1410-sport','Dacia 1410 Sport','1410 Sport','1988','1,397 cc','1.4 · Sport','65 PS','FWD',
  [...pair(.603,.6335,-1.814),...pair(.433,.6335,-1.85)],
  {stop:[.594,.547,2.07],tail:[.43,.547,2.082],reverse:[.422,.624,2.088]},[
    {id:'galben',name:'Galben',number:'88',year:1988,colour:'#ffce21',accent:'#262522',roadTrim:true,registration:'1-AG-1410'},
    {id:'brasov',name:'Brașov',number:'14',colour:'#ece9d9',accent:'#1e5197',registration:'2-BV-1414'},
    {id:'sprint',name:'Sprint',number:'25',colour:'#d72918',accent:'#242225',registration:'1-IL-2525'}
  ],{
    ...weigh('sport'),suspension:coupe,track:1.312,wheelRadius:.286,tyreWidth:.165,
    halfWidth:.812,halfLength:2.075,driven:'front',
    // The first release used the saloon's 2,440 mm between the hubs.
    timingClass:'1410-sport-2240',
    ratios:[42/11,38/17,34/23,29/28,31/36],finalDrive:34/9,reverse:40/13,
    idle:900,redline:5920,launchRise:2240,
    torque:[[0,43],[1200,75],[2100,91],[3300,100],[4300,95.3],[5100,88.9],
      [5500,watts(65*735.49875,5500)],[5900,72],[6450,49]],
    flywheelInertia:.108,wheelInertia:.85,efficiency:.795,gearEfficiency:[.887,.862,.84,.817,.795],
    clutchCapacity:151,shift:{full:5430,part:4380,down:2630,light:1900},
    drag:.399,maxSteer:.54,steeringRatio:18.4,brake:8.97,frontStiffness:49300,rearStiffness:41300,
    asphalt:.931,gravel:.668
  },{cylinders:4,exhaustHz:475,warmth:1.105},{eye:[0,1.135,-.61],tilt:.081},{height:1.758,distance:6.62})

// 1971 1100 S. The related Weber 688-09 is rated at 60 gross but
// 53 PS DIN installed. Use that as a proxy at the flywheel and apply
// gearbox losses separately. The FRAS 8:33 option gives a longer final.
export const eleven=model('1100-s','Dacia 1100 S','1100 S','1971','1,108 cc','688-09 · Weber','53 PS','RWD',
  [...pair(.483,.655,-1.8),...pair(.218,.643,-1.818)],
  {stop:[.42,.689,1.965],tail:[.382,.689,1.966],reverse:[.522,.319,2.002]},[
    {id:'canar',name:'Portocaliu',number:'71',year:1971,colour:'#e46221',accent:'#181b21',roadTrim:true,registration:'1-AG-1100'},
    {id:'argedava',name:'Argedava',number:'16',colour:'#166399',accent:'#faf4dd',registration:'1-B-1611'},
    {id:'vultur',name:'Vulturul',number:'33',colour:'#f4ecd8',accent:'#c81911',registration:'2-PH-3300'}
  ],{
    ...weigh('eleven'),suspension:swingAxle,track:1.238,wheelRadius:.289,tyreWidth:.145,
    halfWidth:.745,halfLength:2.01,driven:'rear',rearEngine:true,rearDiscs:true,coldPressure:[1.55,1.91],
    timingClass:'1100-s-din',ratios:[3.61,2.25,1.48,1.03],finalDrive:33/8,reverse:3.08,
    idle:960,redline:6210,launchRise:2430,
    torque:[[0,37],[1200,56],[2140,73.5],[3000,81],[3850,78.5],[4560,75],[5000,71.5],
      [5375,69.1],[5500,watts(53*735.49875,5500)],[5700,64.9],[6000,58],[6500,43]],
    flywheelInertia:.102,wheelInertia:.696,efficiency:.85,gearEfficiency:[.873,.854,.842,.85],
    clutchCapacity:128,shift:{full:5560,part:4310,down:2670,light:1960},
    drag:.446,maxSteer:.562,steeringRatio:17.2,brake:8.99,brakeBias:.552,
    frontStiffness:33600,rearStiffness:48400,asphalt:.903,gravel:.664
  },{cylinders:4,exhaustHz:495,warmth:.987,rearEngine:true},{eye:[0,1.131,-.7],tilt:.089},{height:1.823,distance:6.485})

// 2005 saloon in 1.6 MPI trim. Engine, gears, weight and turning circle
// from table 1.1 of the workshop manual. 64 kW at 5,500 and 128 Nm at
// 3,000 rpm are published, the torques between them are estimates.
export const logan=model('logan','Dacia Logan 1.6 MPI','Logan','2005','1,598 cc','K7M · MPI','87 PS','FWD',
  pair(.6,.708,-1.899),
  {stop:[.644,.985,2.02],tail:[.644,.905,2.03],reverse:[.652,.785,2.05]},[
    {id:'pasiune',name:'Roșu Pasiune',number:'05',year:2005,colour:'#bd121d',accent:'#d9d9d6',roadTrim:true,registration:'AG 05 LGN'},
    {id:'platina',name:'Gri Platină',number:'16',year:2005,colour:'#a9adb0',accent:'#33373b',metallic:true,roadTrim:true,registration:'AG 16 MPI'},
    {id:'bleumarin',name:'Bleumarin',number:'04',year:2005,colour:'#1b2740',accent:'#c9ccd0',roadTrim:true,registration:'AG 04 MIO'}
  ],{
    ...weigh('logan'),suspension:family,track:1.475,wheelRadius:.308,tyreWidth:.185,
    halfWidth:.868,halfLength:2.124,driven:'front',coldPressure:[2,2],
    ratios:[3.727,2.048,1.393,1.029,.795],finalDrive:4.214,reverse:3.545,
    idle:750,redline:6000,launchRise:2150,maxVelocity:58,
    torque:[[0,62],[1000,97],[1500,109],[2000,117.5],[2500,124.6],[3000,128],[3500,127],[4000,124.4],
      [4600,120],[5100,115.4],[5500,watts(64000,5500)],[5900,99],[6400,72]],
    flywheelInertia:.12,wheelInertia:1.06,efficiency:.89,gearEfficiency:[.9,.91,.915,.92,.915],
    clutchCapacity:196,shift:{full:5560,part:3740,down:2360,light:1680},
    drag:.44,maxSteer:.605,steeringRatio:16.6,brake:9.12,brakeBias:.66,
    frontStiffness:57200,rearStiffness:50900,asphalt:.944,gravel:.664
  },{cylinders:4,exhaustHz:380,warmth:1,logan:'road'},{eye:[0,1.215,-.79],tilt:.092},{height:1.94,distance:6.98})

// Single cab, 106-10 petrol, 51 C box, 9x41 final drive, 175 R14 C.
// In normal use the propshaft turns the rear axle. The rally driver
// engages the front coupling on slippery ground at low speed.
export const pickup=model('1304-4x4','Dacia 1304 Papuc','1304 4×4','2002','1,557 cc','106-10 · 51 C','68 PS','4×4',
  pair(.505,.712,-2.126),
  {stop:[.713,1.016,2.398],tail:[.713,.774,2.409],reverse:[.713,.932,2.402]},[
    {id:'molid',name:'Verde forestier',number:'02',year:2002,colour:'#285845',accent:'#efe8d2',roadTrim:true,registration:'AG 04 UAP'},
    {id:'asistenta',name:'Asistență',number:'44',colour:'#ec5420',accent:'#faf2d9',registration:'BV 44 RAL'},
    {id:'bucegi',name:'Bucegi',number:'52',colour:'#e8ebdf',accent:'#123d79',registration:'PH 52 MTN'}
  ],{
    ...weigh('pickup'),suspension:utility,track:1.327,wheelRadius:.315,tyreWidth:.175,
    halfWidth:.818,halfLength:2.383,driven:'4x4',pickup:true,coldPressure:[2.15,2.25],
    ratios:[42/11,38/17,34/23,29/28,29/38],finalDrive:41/9,reverse:40/13,
    idle:825,redline:5500,launchRise:1770,
    torque:[[0,63],[1000,90],[1600,105],[2500,115],[3400,112],[4300,105],[5000,watts(50000,5000)],[5500,82],[6000,54]],
    flywheelInertia:.125,wheelInertia:1.178,efficiency:.78,gearEfficiency:[.856,.838,.816,.802,.78],
    clutchCapacity:179,shift:{full:5030,part:3760,down:2290,light:1670},
    drag:.562,maxSteer:.522,steeringRatio:19.1,brake:8.37,brakeBias:.648,
    frontStiffness:52300,rearStiffness:45700,asphalt:.881,gravel:.701
  },{cylinders:4,exhaustHz:363,warmth:1.205},{eye:[0,1.25,-.85],tilt:.096},{height:2.01,distance:7.356})

// 1964–69 M461. Factory dimensions and M-207 rating from arom461.ro/m461.html.
// Intermediate torque, high-range gearing, damping and axle loads are game estimates.
export const m461=model('aro-m461','ARO IMS M461','M461','1968','2,512 cc','M-207','70 PS','4×4',
  pair(.47,.823,-1.695),
  {stop:[.671,1.021,1.875],tail:[.671,1.021,1.875],reverse:[.671,.904,1.847]},[
    {id:'muscel',model:'ARO IMS M461',name:'Transmisiuni',number:'61',year:1968,colour:'#515738',accent:'#d4bd87',roadTrim:true,radio:true,registration:'CARPATI'},
    {id:'campulung',model:'ARO IMS M461',name:'Câmpulung',number:'46',colour:'#b9381e',accent:'#ffeed0',registration:'2-AG-461'}
  ],{
    ...weigh('m461'),track:1.4,wheelRadius:.371,tyreWidth:.178,driven:'4x4',
    halfWidth:.855,halfLength:1.927,coldPressure:[1.85,2],
    suspension:{...utility,
      front:{mass:58,spring:33500,compression:1590,rebound:2810,bar:4850,centre:.343},
      rear:{...utility.rear,mass:60,spring:32900,compression:1470,rebound:2600,centre:.351},
      rollInertia:682,pitchInertia:2010,beamInertia:48,camberGain:.06,jounce:.128,droop:.148},
    ratios:[4.28,2.47,1.53,1],finalDrive:5.14,reverse:5.12,
    idle:720,redline:4180,launchRise:1320,
    torque:[[0,72],[900,119],[1550,146],[2200,157],[2700,162.3],[3200,149],
      [3600,135.6],[3800,watts(70*735.49875,3800)],[4200,96],[4650,57]],
    flywheelInertia:.128,wheelInertia:1.93,efficiency:.79,gearEfficiency:[.845,.83,.811,.79],
    clutchCapacity:254,shift:{full:3830,part:2870,down:1760,light:1280},
    drag:1.32,maxSteer:.465,steeringRatio:21,brake:7.38,brakeBias:.61,
    frontStiffness:64800,rearStiffness:61500,asphalt:.833,gravel:.738
  },{cylinders:4,exhaustHz:285,warmth:.91,m207:true},{eye:[0,1.52,-.65],tilt:.124},{height:2.47,distance:7.36})
