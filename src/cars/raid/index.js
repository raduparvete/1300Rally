import {pickup} from '../lineup.js'
import {raidSpec} from './setup.js'

const name='Dacia 1304 R'
export const pod=[-.317,-.137,.137,.317].map(x=>[x,.734,-2.311+.27*x*x+.13*x**4])
const headlights=[...pickup.headlights,...pod]
const liveries=[
  {id:'jar',name:'Jar',number:'93',colour:'#f4460c',accent:'#12263a',detail:'#ffe1a0',registration:'AG 93 RLY'},
  {id:'viscol',name:'Viscol',number:'36',colour:'#f2f1e8',accent:'#174aa1',detail:'#ea311f',registration:'BV 36 RLY'},
  {id:'corb',name:'Corb',number:'58',colour:'#19222c',accent:'#ffc227',detail:'#f4401e',registration:'CJ 58 RLY'}
].map(e=>({...e,family:'pickup',model:name,raid:true,headlights}))

// The stock pickup still owns its own coupling, paint and times.
export const raidPickup={
  ...pickup,id:'1304-r',name,trim:'1304 R',era:'Rally raid',raid:true,
  number:liveries[0].number,liveries,livery:liveries[0],headlights,
  engine:'1,598 cc',engineCode:'K4M RS · 16V',power:'133 PS',
  weight:Math.round(raidSpec.mass)+' kg',dynamics:raidSpec,
  lampGlow:{colour:0xffe6bd,strength:.48},
  sound:{...pickup.sound,exhaustHz:521,warmth:1.21,sixteenValve:true},
  exterior:(e=liveries[0])=>pickup.exterior(e),
  cockpit:(e=liveries[0])=>pickup.cockpit(e),
  chase:{height:2.104,distance:7.485}
}
