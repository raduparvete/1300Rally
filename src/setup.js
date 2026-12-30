import {tr} from './language.js'
import {frictionOf,stockTyre,treadFactors,tyreKeys,tyreSets} from './tyreSets.js'
import {touring} from './runningGear.js'

// What the driver may change before a stage. Ride height is in millimetres
// from standard, the other figures are percent of the car's own parts. An
// anti-roll bar can be disconnected.
export const limits=Object.freeze({height:[-20,45,5],spring:[60,160,10],damper:[60,160,10],bar:[0,200,20]})
export const presets=Object.freeze({
  standard:{name:'Standard',height:0,spring:[100,100],damper:[100,100],bar:[100,100]},
  road:{name:'Road',height:-15,spring:[120,120],damper:[120,120],bar:[120,140]},
  gravel:{name:'Gravel',height:20,spring:[90,90],damper:[110,110],bar:[80,100]},
  snow:{name:'Snow',height:30,spring:[80,80],damper:[90,90],bar:[40,80]}
})
const pairs=['spring','damper','bar']
const suspension=({height,spring,damper,bar})=>({height,spring:[...spring],damper:[...damper],bar:[...bar]})
export const stockSetup=track=>({tyres:stockTyre(track),...suspension(presets.standard)})
export const sameSetup=(a,b)=>JSON.stringify(a)===JSON.stringify(b)

function rounded(value,[low,high,step],usual){
  const n=typeof value==='number'||typeof value==='string'&&value.trim()?Number(value):NaN
  return Number.isFinite(n)?Math.min(high,Math.max(low,Math.round(n/step)*step)):usual
}
// Read a setup from a save. Anything missing or damaged becomes standard.
export function cleanSetup(raw,track){
  const s=stockSetup(track),from=raw&&typeof raw==='object'?raw:{}
  if(tyreKeys.includes(from.tyres))s.tyres=from.tyres
  s.height=rounded(from.height,limits.height,0)
  for(const k of pairs)for(let i=0;i<2;i++)s[k][i]=rounded(from[k]?.[i],limits[k],100)
  return s
}
export const setupFor=(settings,carId,track)=>cleanSetup(settings?.setups?.[carId]?.[track.id],track)

// Build the car for one run. Everything after this reads the fitted spec,
// so the solver, the replay and the ghost need not know about setups.
export function fitSetup(spec,setup,track){
  const s=cleanSetup(setup,track)
  if(sameSetup(s,stockSetup(track)))return spec
  const k=spec.suspension||touring,lift=s.height/1000,base=spec.rideLift||0
  const axle=(a,i)=>({...a,spring:a.spring*s.spring[i]/100,bar:a.bar*s.bar[i]/100,
    compression:a.compression*s.damper[i]/100,rebound:a.rebound*s.damper[i]/100,
    ...(a.helper?{helper:a.helper*s.spring[i]/100}:{})})
  return {...spec,setup:s,tyreSet:s.tyres,rideLift:base+lift,cgHeight:spec.cgHeight+lift,
    // The arms and their stops stay where they are. A raised body starts
    // further from the bump rubbers and nearer to full droop.
    suspension:{...k,front:axle(k.front,0),rear:axle(k.rear,1),jounce:k.jounce+lift,droop:Math.max(.028,k.droop-lift)}}
}
export function presetOf(setup){
  const mine=JSON.stringify(suspension(setup))
  return Object.keys(presets).find(k=>JSON.stringify(suspension(presets[k]))===mine)
}
// The rows of the setup screen, from top to bottom. A pair has one row for
// each axle.
export const tuneRows=[['height','Ride height'],['spring:0','Front springs'],['spring:1','Rear springs'],
  ['damper:0','Front shock absorbers'],['damper:1','Rear shock absorbers'],
  ['bar:0','Front anti-roll bar'],['bar:1','Rear anti-roll bar']]
export const setupKeys=['tyres','preset',...tuneRows.map(([key])=>key)]
const barAt=(spec,i)=>(spec.suspension||touring)[i?'rear':'front'].bar

// One press on a row. The lists go round, the figures stop at their limits.
export function tune(setup,key,step,track,spec){
  const next=cleanSetup(setup,track),turn=(list,now)=>list[((now<0?(step>0?-1:0):now)+step+list.length)%list.length]
  if(key==='tyres')next.tyres=turn(tyreKeys,tyreKeys.indexOf(next.tyres))
  else if(key==='preset'){
    const keys=Object.keys(presets)
    Object.assign(next,suspension(presets[turn(keys,keys.indexOf(presetOf(next)))]))
  }else if(key==='height')next.height=rounded(next.height+step*limits.height[2],limits.height,0)
  else{
    const [name,axle]=key.split(':')
    if(name==='bar'&&!barAt(spec,+axle))return next
    next[name][axle]=rounded(next[name][axle]+step*limits[name][2],limits[name],100)
  }
  return next
}
export const withPreset=(setup,name,track)=>({...cleanSetup(setup,track),...suspension(presets[name])})
export function tuneValue(setup,key,spec){
  if(key==='height')return (setup.height>0?'+':setup.height<0?'−':'')+Math.abs(setup.height)+' mm'
  const [name,axle]=key.split(':'),n=setup[name][axle]
  if(name==='bar'&&!barAt(spec,+axle))return 'Not fitted'
  return name==='bar'&&!n?'Off':n+'%'
}

// Peak grip of a set on what this stage is made of, in g.
export function gripOn(spec,track,set){
  const only=kind=>({bare:0,packed:0,loose:0,slush:0,ice:0,mud:0,wet:1,[kind]:1})
  if(track.winter)return [['Packed snow','packed'],['Slush','slush'],['Ice','ice'],['Wet cobbles','bare'],['Snowy mud','mud']]
    .map(([name,kind])=>[name,frictionOf(spec,set,{...only(kind),kind:'setts'})])
  const t=treadFactors(track,set),loose=track.surface==='gravel'
  const dry=loose?spec.gravel*t.gravel:spec.asphalt*t.asphalt
  return [[loose?'Dry gravel':'Dry asphalt',dry],
    [loose?'Wet gravel':'Wet asphalt',dry*(1-(loose?.13:.23)*t.drainage)],['Verge',.48*t.verge*(spec.verge??1)]]
}
export const setupName=setup=>tr(tyreSets[setup.tyres].name+' tyres')+' · '+tr(presets[presetOf(setup)]?.name??'Custom')
