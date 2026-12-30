import {tr,decimal} from './language.js'
import {tyreSets,tyreKeys,stockTyre} from './tyreSets.js'
import {fitArcade} from './arcade.js'
import {gripOn,presetOf,presets,setupKeys,setupName,tuneRows,tuneValue} from './setup.js'
import {icon,badge} from './icons.js'
import {eventPhoto,stageNumber} from './itinerary.js'
import {carTitle} from './carGroups.js'

// A strip of each tread, seen from the front. The blocks follow the moulds
// in cars/treads.js.
const strip=(n,row)=>Array.from({length:n},(_,i)=>row(i)).join('')
const slab=(x,y,w,h,turn=0)=>`<rect x="${x-w/2}" y="${y-h/2}" width="${w}" height="${h}" rx=".5"${turn?` transform="rotate(${turn} ${x} ${y})"`:''}/>`
const drawings={
  road:strip(8,i=>[8,15,22,29,36].map((x,j)=>slab(x,4+i*7+(j%2)*2.4,5.6,5.9,j===2?8:(j-2)*5)).join('')),
  gravel:strip(5,i=>slab(i%2?19:25,5+i*12,10.5,8.6,i%2?16:-16)+[9.5,34.5].map((x,j)=>slab(x,-1+i*12+(j?1.5:0),8.4,8,j?-9:9)).join('')),
  snow:strip(6,i=>[[8,0,8],[15.6,3,24],[22-3.1,6,33],[22+3.1,6,-33],[28.4,3,-24],[36,0,-8]].map(([x,d,a])=>
    [-2.8,0,2.8].map(k=>slab(x,2+i*10+d+k,5.4,2,a)).join('')).join('')),
  studded:strip(6,i=>[[8,0,8],[15.6,3,24],[22-3.1,6,33],[22+3.1,6,-33],[28.4,3,-24],[36,0,-8]].map(([x,d,a])=>slab(x,2+i*10+d,5.4,7.2,a)).join(''))+
    `<g class="pins">${strip(6,i=>[[8,0],[15.6,3],[28.4,3],[36,0],[i%2?19:25,6]].map(([x,d])=>`<circle cx="${x}" cy="${2+i*10+d}" r="1.15"/>`).join(''))}</g>`
}
const treadArt=set=>`<svg class="treadArt" aria-hidden="true" viewBox="0 0 44 56"><defs><clipPath id="tread-${set}"><rect x="3" y="0" width="38" height="56" rx="9"/></clipPath></defs>
  <g clip-path="url(#tread-${set})"><rect width="44" height="56" class="carcass"/>${drawings[set]}</g></svg>`

const advice={
  tyres:'',
  preset:'Four starting points. Every figure below can still be changed.',
  height:'A higher car clears banks, ruts and stones. A lower one leans less and corners harder.',
  'spring:0':'Stiffer holds the nose up in a corner. Softer keeps the front tyres on rough ground.',
  'spring:1':'Stiffer helps the car turn. Softer calms the tail and finds traction.',
  'damper:0':'Stiffer settles the nose sooner. Softer soaks up sharp edges.',
  'damper:1':'Stiffer settles the tail sooner. Softer lets the rear wheels follow the road.',
  'bar:0':'Softer turns in better but leans more. Stiffer pushes wide.',
  'bar:1':'Stiffer brings the tail round. Softer keeps both rear wheels down.',
  weather:'The weather changes while you drive. These runs have their own best times.',
  copilot:'Reads the corners and reports on the car over the radio. He speaks Romanian only for now.'
}
// The run itself: these two rows stand below the car's own figures.
export const runKeys=['weather','copilot']
export const rowKeys=[...setupKeys,...runKeys]
export function setupHelp(setup,key,track,fixed=false){
  if(key==='weather'&&fixed)return tr('The weather stays as it is until this stage is over.')
  if(key!=='tyres')return tr(advice[key])
  const {note}=tyreSets[setup.tyres]
  return tr(note)+(setup.tyres===stockTyre(track)?' '+tr('Standard for this stage.'):'')
}

function gripTable(car,track,setup,easy){
  const spec=easy?fitArcade(car.dynamics):car.dynamics,full=.95*(spec.arcade?.grip??1)
  const usual=gripOn(spec,track,stockTyre(track))
  return gripOn(spec,track,setup.tyres).map(([name,g],i)=>{
    const change=g-usual[i][1],side=change>.004?'more':change<-.004?'less':''
    return `<div class="${side}"><span>${tr(name)}</span><i style="--grip:${(g/full).toFixed(3)};--usual:${(usual[i][1]/full).toFixed(3)}"></i><b>${decimal(g.toFixed(2))}</b></div>`
  }).join('')
}

const parts=setup=>setupName(setup).split(' · ')
export function setupChoice(setup){
  const [tyres,suspension]=parts(setup)
  return `<button type="button" class="setupChoice" data-act="setup" aria-keyshortcuts="U" aria-label="${tr('Tyres and suspension')}: ${tyres}, ${suspension}">
    ${icon('tyre')}<span>${tyres}</span><strong>${suspension}</strong><kbd>U</kbd>
  </button>`
}
// What the gold button does, by the way the screen was opened.
export const starts={stages:'Start stage',rally:'Start rally',pause:'Restart stage',again:'Retry stage',next:'Next stage',rallyAgain:'Retry rally'}
export function setupScreen({car,track,index,go}){
  const photo=eventPhoto(track,car)
  return `<section class="setupPage">
    <div class="stageShots setupShot">${photo?`<img class="stagePhoto show" draggable="false" alt="" src="${photo}">`:''}</div>
    <div class="setupPanel">
      <header>${badge}<h2>${tr('Setup')}</h2><p>${stageNumber(index)} · ${track.name} · ${carTitle(car)}</p></header>
      <div class="settingGroup" role="group" aria-label="${tr('Tyres')}">
        <h3>${tr('Tyres')}</h3>
        <div data-option class="setupPick tyrePick" data-tune="tyres">${tyreKeys.map(set=>
          `<button data-act="tyres:${set}" aria-pressed="false">${treadArt(set)}<span>${tr(tyreSets[set].name)}</span></button>`).join('')}</div>
      </div>
      <div class="settingGroup" role="group" aria-label="${tr('Suspension')}">
        <h3>${tr('Suspension')} <small id="presetName"></small></h3>
        <div data-option class="setupPick" data-tune="preset">${Object.entries(presets).map(([key,p])=>
          `<button data-act="preset:${key}" aria-pressed="false">${tr(p.name)}</button>`).join('')}</div>
        ${tuneRows.map(([key,label])=>`<div data-option class="setting" data-tune="${key}">
          <span>${tr(label)}</span>
          <button aria-label="${tr('Decrease {name}',{name:tr(label).toLowerCase()})}" data-act="less:${key}">${icon('left')}</button>
          <b aria-live="polite"></b>
          <button aria-label="${tr('Increase {name}',{name:tr(label).toLowerCase()})}" data-act="more:${key}">${icon('right')}</button>
        </div>`).join('')}
      </div>
      <div class="settingGroup runRows" role="group" aria-label="${tr('Stage')}">
        <h3>${tr('Stage')}</h3>
        ${[['weather','Dynamic weather','<kbd>W</kbd>'],['copilot','Co-driver',`<small>${tr('Romanian only for now')}</small>`]].map(([key,label,more])=>`<div data-option class="setting" data-tune="${key}">
          <span>${tr(label)}${more}</span>
          <button aria-label="${tr('Turn off: {name}',{name:tr(label).toLowerCase()})}" data-act="less:${key}">${icon('left')}</button>
          <b aria-live="polite"></b>
          <button aria-label="${tr('Turn on: {name}',{name:tr(label).toLowerCase()})}" data-act="more:${key}">${icon('right')}</button>
        </div>`).join('')}
      </div>
      <p class="setupHelp" aria-live="polite"></p>
    </div>
    <div class="signOn setupGrip">
      <h3>${tr('Grip')} <small>g</small></h3>
      <div class="gripTable"></div>
      <button class="gold" data-act="drive"><span>${tr(starts[go])} ${icon('go')}</span></button>
    </div>
  </section>`
}

// Refresh the figures in place, so focus and the highlighted row stay put.
export function showSetup(ui,{car,track,setup,key,easy=false,run={}}){
  const near=presetOf(setup)
  ui.querySelectorAll('[data-act^="tyres:"]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.act==='tyres:'+setup.tyres))
  ui.querySelectorAll('[data-act^="preset:"]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.act==='preset:'+near))
  ui.querySelector('#presetName').textContent=near?'':tr('Custom')
  for(const [row] of tuneRows){
    const el=ui.querySelector(`[data-tune="${row}"]`),text=tuneValue(setup,row,car.dynamics)
    const label=el.querySelector('b')
    const shown=/\d/.test(text)?text:tr(text)
    if(label.textContent!==shown)label.textContent=shown
    el.classList.toggle('missing',text==='Not fitted')
  }
  for(const row of runKeys){
    const el=ui.querySelector(`[data-tune="${row}"]`)
    el.querySelector('b').textContent=tr(run[row]?'On':'Off')
    el.classList.toggle('missing',row==='weather'&&!!run.fixed)
  }
  ui.querySelector('.gripTable').innerHTML=gripTable(car,track,setup,easy)
  ui.querySelector('.setupHelp').textContent=setupHelp(setup,key,track,run.fixed)
}
