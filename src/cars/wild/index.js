import {sport,pickup,eleven} from '../lineup.js'
import {maxiSpec,lupSpec,varfSpec,coastaSpec} from './setup.js'
import {stance} from './stance.js'

// Tuned versions of the game's own Dacias. None of them ever existed. They run
// on the stages only, with times of their own. In Rally Battle the car they were
// built from takes their place.
const name='Dacia 1410 Maxi'
const liveries=[
  {id:'haiduc',name:'Haiduc',number:'85',colour:'#f3f0e6',accent:'#d8231c',detail:'#f7a81b',wheels:0xc99b3f,skirt:'#d8231c',registration:'1-AG-2600'},
  {id:'balaur',name:'Balaur',number:'62',colour:'#0c6b45',accent:'#f4efdf',detail:'#ffc81e',wheels:0xe9e6db,skirt:'#f4efdf',registration:'2-BV-1985'}
].map(e=>({...e,family:'sport',model:name,wild:'maxi',headlights:sport.headlights}))

export const maxi={
  ...sport,id:'1410-maxi',name,trim:'1410 Maxi',era:'Group B',wild:'maxi',engineAt:maxiSpec.engineAt,donor:sport.id,stageOnly:true,
  number:liveries[0].number,liveries,livery:liveries[0],layout:'RWD',
  engine:'1,397 cc',engineCode:'1.4 Turbo',power:'260 PS',gears:'5-speed',
  weight:Math.round(maxiSpec.mass)+' kg',dynamics:maxiSpec,sound:{...sport.sound,turbo:'maxi',engineAt:maxiSpec.engineAt},
  exterior:(e=liveries[0])=>sport.exterior(e),
  cockpit:(e=liveries[0])=>sport.cockpit(e),
  chase:{height:1.79,distance:6.9}
}

// Nobody looks twice at these two. Everything that would tell sits low down or
// under the bonnet.
const lupLiveries=[
  {id:'navetistul',name:'Navetistul',number:'84',colour:'#7e949e',accent:'#e4e0d2',wing:{side:1,colour:'#56788c'},registration:'3-AG-1984'},
  {id:'bunicul',name:'Bunicul',number:'79',colour:'#c4ae84',accent:'#e9dfc6',registration:'2-IS-1979'}
]
function lupFrom(wagon){
  const liveries=lupLiveries.map(e=>({...e,estate:true,roadTrim:true,rack:true,wild:'lup',
    headlights:wagon.liveries.find(w=>w.roadTrim).headlights}))
  const dynamics=lupSpec(wagon.dynamics)
  return {
    ...wagon,id:'1300-break-lup',name:'Dacia 1300 Break Lup',trim:'Break Lup',era:'1980s',wild:'lup',
    donor:wagon.id,stageOnly:true,number:liveries[0].number,liveries,livery:liveries[0],headlights:liveries[0].headlights,
    layout:'4×4',engine:'1,998 cc',engineCode:'2.0 16V',power:'197 PS',gears:'5-speed',
    weight:Math.round(dynamics.mass)+' kg',dynamics,
    sound:{...wagon.sound,sixteenValve:true,sleeper:true},
    exterior:(e=liveries[0])=>wagon.exterior(e),
    cockpit:(e=liveries[0])=>wagon.cockpit(e)
  }
}

// Vârf is Romanian for a summit. Both cars wear the lines of a hiking map and
// the number of the peak they are named after, in tens of metres over 2,500.
const varfName='Dacia 1304 Vârf'
const varfLiveries=[
  {id:'moldoveanu',name:'Moldoveanu',number:'44',colour:'#f5bd12',accent:'#15181c',detail:'#e2341d',peak:2544,lines:'#4a3312',label:'#fff8e8',foot:'#f5bd12',tints:[[2190,'#f2a11d'],[2330,'#ea7420'],[2440,'#d8341f']],wheels:0x24272a,skirt:'#15181c',registration:'AG 44 VRF'},
  {id:'negoiu',name:'Negoiu',number:'35',colour:'#118a94',accent:'#f3f1e4',detail:'#ff6b1f',peak:2535,lines:'#0a4650',label:'#0c3b46',foot:'#f3f1e4',tints:[[2190,'#3aa9a4'],[2330,'#9fd0bd'],[2440,'#f3f1e4']],wheels:0xf0eee4,skirt:'#0c3b46',registration:'SB 35 VRF'}
].map(e=>({...e,family:'pickup',model:varfName,wild:'varf',headlights:pickup.headlights}))
export const varf={
  ...pickup,id:'1304-varf',name:varfName,trim:'1304 Vârf',era:'Hillclimb',wild:'varf',donor:pickup.id,stageOnly:true,
  number:varfLiveries[0].number,liveries:varfLiveries,livery:varfLiveries[0],layout:'4×4',
  engine:'1,998 cc',engineCode:'2.0 Turbo 16V',power:'280 PS',gears:'5-speed',
  weight:Math.round(varfSpec.mass)+' kg',dynamics:varfSpec,sound:{...pickup.sound,sixteenValve:true,turbo:'varf'},
  exterior:(e=varfLiveries[0])=>pickup.exterior(e),
  cockpit:(e=varfLiveries[0])=>pickup.cockpit(e),
  chase:{height:2.05,distance:7.45}
}

// Coastă is a hillside. "Viteză în coastă" is the Romanian name for hillclimbing,
// and both cars are named after a climb. Its road winds up their flanks.
const coastaName='Dacia 1100 S Coastă'
const coastaLiveries=[
  {id:'feleac',name:'Feleac',number:'18',colour:'#7fbfe0',accent:'#fbf8ee',detail:'#e23b2a',road:'#fbf8ee',line:'#2a3540',ink:'#1d3a55',wheels:0xd9d6cc,skirt:'#e23b2a',registration:'2-CJ-1970'},
  {id:'rasnov',name:'Râșnov',number:'27',colour:'#a9c71f',accent:'#17301f',detail:'#f6f1dd',road:'#17301f',line:'#f0d53a',ink:'#17301f',wheels:0xc7a04a,skirt:'#17301f',registration:'3-BV-1972'}
].map(e=>({...e,family:'eleven',model:coastaName,wild:'coasta',headlights:eleven.headlights}))
export const coasta={
  ...eleven,id:'1100-s-coasta',name:coastaName,trim:'1100 S Coastă',era:'Hillclimb',wild:'coasta',donor:eleven.id,stageOnly:true,
  number:coastaLiveries[0].number,liveries:coastaLiveries,livery:coastaLiveries[0],layout:'RWD',
  engine:'1,796 cc',engineCode:'1.8 • 2 × Weber 45',power:'180 PS',gears:'5-speed',
  weight:Math.round(coastaSpec.mass)+' kg',dynamics:coastaSpec,sound:{...eleven.sound,race:'coasta',lid:stance.coasta.lidProp},
  exterior:(e=coastaLiveries[0])=>eleven.exterior(e),
  cockpit:(e=coastaLiveries[0])=>eleven.cockpit(e),
  chase:{height:1.84,distance:6.6}
}
// The Break itself is built next to the saloon and handed over from there.
export const wildCars=({wagon})=>[maxi,lupFrom(wagon),varf,coasta]
