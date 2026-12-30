import {logan} from '../lineup.js'
import {cupSpec} from './setup.js'
import {cupLiveries} from './liveries.js'

// The road car's rally sister: same body, own weight, gearing, handling and times.
const name='Dacia Logan Cupa'
const liveries=cupLiveries.map(e=>({...e,family:'logan',model:name,cup:true,headlights:logan.headlights}))
export const loganCupa={
  ...logan,id:'logan-cupa',name,trim:'Logan Cupa',era:'2010',cup:true,
  number:liveries[0].number,liveries,livery:liveries[0],
  engineCode:'K7M · Cupa',power:'95 PS',weight:Math.round(cupSpec.mass)+' kg',dynamics:cupSpec,
  sound:{...logan.sound,exhaustHz:500,warmth:1.15,logan:'cupa'},
  exterior:(e=liveries[0])=>logan.exterior(e),
  cockpit:(e=liveries[0])=>logan.cockpit(e)
}
