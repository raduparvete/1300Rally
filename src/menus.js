import {tr,decimal,languages} from './language.js'
import game from '../package.json' with {type:'json'}
import {credits} from './credits.js'
import {surfaceName} from './surfaces.js'
import {outputs} from './acoustics.js'
import {resolutions,aaModes} from './graphics.js'
import {controlRows,keyName} from './stageGuide.js'
import {inspection} from './service.js'
import {serviceTime} from './damage.js'
import {icon,flag,badge,wordmark} from './icons.js'
import {stages,rallyStages} from './stages.js'
import {eventPhoto,roadSurvey,bindSurvey,distance,stageKind,stageNumber} from './itinerary.js'
import {forecastControl} from './forecastControl.js'
import {carLists,carLine,carFigures} from './carMenu.js'
import {carTitle} from './carGroups.js'
import {powerText,engineSize} from './power.js'
import {drivingControl,modeName,modeTable} from './drivingMenu.js'
import {setupName,stockSetup} from './setup.js'
import {forecastLabel} from './forecast.js'
import {localWeather} from './climate.js'
import {recordKey,rallyKey,rallyTime,difference,time} from './timing.js'
export {time}
export const km=t=>distance(t.length)
const options=rows=>`<div class="options">${rows.map(([act,name,i,values])=>`<button data-act="${act}" data-option><span>${icon(i)}${tr(name,values)}</span>${icon('go')}</button>`).join('')}</div>`
const header=(name,sub='')=>`<header>${badge}<h2>${tr(name)}</h2>${sub?`<p>${sub}</p>`:''}</header>`
export function home(car,lightMode=false){
  const events=[['trial','Time trial','time'],['rally','Full rally','rally'],['battle','Rally battle','battle'],['garage','Garage','garage'],['settings','Settings','settings']]
  const tag=car?.livery?.year||car?.number
  return `<section class="startLine">
    <h1 aria-label="1300Rally">${wordmark}</h1>
    ${car?`<button class="entrant" data-act="garage" aria-label="${tr('Inspect {car} in the garage',{car:carTitle(car)})}">
      <b class="${car.livery?.year?'year':''}">${tag}</b>
      <span><strong>${carTitle(car)}</strong><small>${car.battle?car.name:car.livery?.name||tr(car.era)}  &nbsp;·&nbsp; ${powerText(car)}</small></span>
    </button>`:''}
    <nav class="opening" aria-label="${tr('Main menu')}">
      ${events.map(([act,name,i])=>`<button data-act="${act}" data-option>
       ${icon(i)}<span>${tr(name)}</span>${icon('go')}</button>`).join('')}
    </nav>
    ${lightMode?`<button data-act="reload" data-option class="lighter">${tr('Light mode · Restore standard graphics')}</button>`:''}
  </section>`
}
export function filmScreen(kind,v,index,car,score){
  const start=kind==='start',t=v.track
  const subtitle=start?`<b>${km(t)}</b> &nbsp; / &nbsp; ${tr(surfaceName(t)).toLowerCase()} &nbsp; / &nbsp; ${t.startAltitude} m`:
    `<b>${tr(score.rallyBest?'Rally best':score.best&&!score.complete?'Personal best':score.complete?'Combined time':'Stage time')}</b> &nbsp; / &nbsp; #${car.number} &nbsp; ${carTitle(car)}`
  const kicker=start?stageNumber(index)+' &nbsp; / &nbsp; '+tr(t.region):
    score.complete?'Raliul Carpaților &nbsp; / &nbsp; '+tr('Finish'):stageNumber(index)+' &nbsp; / &nbsp; '+t.name
  return `<div class="raceFilm ${kind}">
    <div class="caption"><p><i></i>${kicker}</p>
      <h2>${start?t.name:time(score.complete?score.total:v.time)}</h2>
      <small>${subtitle}</small>
    </div>
    <div class="shutter"></div>
    <div class="filmProgress"></div>
    <button class="skipFilm" data-act="skip" title="${tr('Skip (Enter, Space or Esc)')}"><kbd>Enter</kbd> ${tr('Skip')} ${icon('go')}</button>
  </div>`
}
function paintDial(car,keys=false,pad=false){
  if(!(car?.liveries?.length>1))return ''
  return `<nav class="paintDial" aria-label="${tr('Change livery')}">
      <button aria-label="${tr('Previous livery')}" aria-keyshortcuts="Q" data-act="cycle:-1" title="${tr('Previous livery (Q)')}">${icon('left')}${keys?'<kbd>'+(pad?'LB':'Q')+'</kbd>':''}</button>
      <span id="paintReadout" aria-live="polite">${paintReadout(car)}</span>
      <button aria-label="${tr('Next livery')}" aria-keyshortcuts="E" data-act="cycle:1" title="${tr('Next livery (E)')}">${keys?'<kbd>'+(pad?'RB':'E')+'</kbd>':''}${icon('right')}</button>
    </nav>`
}
export function controlsFooter(kind,full,car,retired=false,pad=false){
  const cap=(key,button)=>pad?`<kbd class="${button.length===1?'padFace':'padButton'}">${button}</kbd>`:key?`<kbd>${key}</kbd>`:''
  const confirm=cap('Enter','A'),cancel=cap('Esc','B'),bumpers=cap('Q','LB')+cap('E','RB')
  const highlights=`<button class="hint" data-act="highlights" aria-keyshortcuts="H">${cap('H',kind==='pause'?'Y':'X')} ${tr('Highlights')}</button>`
  const help=`<button class="hint" data-act="controls">${pad?cap('',['cars','stages','battle','setup'].includes(kind)?'View':'X'):icon('keys')} ${tr('Controls')}</button>`
  const back=`<button class="hint" data-act="back">${cancel} ${tr('Back')}</button>`
  const nav=`<span class="hint"><kbd>↑</kbd><kbd>↓</kbd> ${tr('Navigate')}</span><span class="hint">${confirm} ${tr('Select')}</span>`
  if(kind==='battle')return `<aside>${back}
    <button class="hint launchHint" data-act="launch">${confirm} ${tr('Start battle')}</button>
    <button class="hint viewHint" data-act="gridView" aria-keyshortcuts="C">${cap('C','X')} ${tr('Car view')}</button>
    <span class="hint pickHint"><kbd>↑</kbd><kbd>↓</kbd> ${tr('Circuit')}</span>
    <span class="hint pickHint"><kbd>←</kbd><kbd>→</kbd> ${tr('Car')}</span>
    <span class="hint difficultyHint">${bumpers} ${tr('Difficulty')}</span></aside>${help}`
  if(kind==='podium')return `<aside>${nav}</aside><aside>${highlights}<button class="hint" data-act="back">${cancel} ${tr('Battle setup')}</button></aside>`
  if(kind==='mode')return `<aside><span class="hint">${pad?`<kbd>${tr('Left stick')}</kbd><kbd>D-pad</kbd>`:'<kbd>←</kbd><kbd>→</kbd>'} ${tr('Change')}</span><span class="hint">${confirm} ${tr('Select')}</span></aside>
    <div class="gameUpdates">
      <a href="https://x.com/theducuraducu" target="_blank" rel="noopener noreferrer">${tr('Follow me on X {handle} for the latest updates',{handle:'<strong>@theducuraducu</strong>'})}</a>
      <span>${tr('v.{version}',{version:game.version.replace(/\.0$/,'')})}</span>
    </div>
    <aside><span class="hint">${tr('You can change this on the stage list')}</span></aside>`
  if(kind==='home')return `<aside><span class="hint">${pad?`<kbd>${tr('Left stick')}</kbd><kbd>D-pad</kbd>`:'<kbd>←</kbd><kbd>→</kbd>'} ${tr('Navigate')}</span><span class="hint">${confirm} ${tr('Select')}</span></aside><aside><button class="hint" data-act="credits">${cap('','Y')}${tr('Credits')}</button>${help}</aside>`
  if(kind==='cars')return `<aside>${back}<span class="hint"><kbd>←</kbd><kbd>→</kbd> ${tr('Category')}</span><span class="hint"><kbd>↑</kbd><kbd>↓</kbd> ${tr('Car')}</span><span class="hint">${confirm} ${tr('Stage')}</span></aside>${paintDial(car,true,pad)}<aside>${help}</aside>`
  if(kind==='garage'){
    const change=car.liveries?.length>1
    return `<aside class="garageKeys">${back}<span class="hint"><kbd>↑</kbd><kbd>↓</kbd> ${tr('Car')}</span>
      ${change?'<span class="hint liveryKeys">'+bumpers+` ${tr('Livery')}</span>`:''}
      ${pad?'<span class="hint">'+cap('','X')+` ${tr('Camera')}</span>`:''}
      <button id="panelSwitch" data-act="panel" class="hint" aria-keyshortcuts="H" hidden>${cap('H','Y')}<span></span></button>
      <button id="doorSwitch" data-act="doors" class="hint" aria-keyshortcuts="D" aria-pressed="false">${cap('D','View')}<span>${tr('Open doors')}</span></button>
    </aside>
    ${paintDial(car)}
    <span class="hint garageMouse">${pad?`<kbd>←</kbd><kbd>→</kbd> ${tr('Rotate')}`:icon('mouse')+' '+tr('Drag to rotate · Scroll to zoom')}</span>`
  }
  if(kind==='stages')return `<aside>${back}<span class="hint"><kbd>↑</kbd><kbd>↓</kbd> ${tr(full?'Preview':'Stage')}</span><span class="hint">${confirm} ${tr('Setup')}</span></aside>${paintDial(car,true,pad)}<aside>${pad?'<button class="hint" data-act="chooseCar">'+cap('','Y')+` ${tr('Car')}</button>`:''}${help}</aside>`
  if(kind==='setup')return `<aside>${back}<span class="hint moveHint"><kbd>↑</kbd><kbd>↓</kbd> ${tr('Navigate')}</span><span class="hint"><kbd>←</kbd><kbd>→</kbd> ${tr('Adjust')}</span>
    <span class="hint sectionHint">${bumpers} ${tr('Tyres')}</span><button class="hint" data-act="standard" aria-keyshortcuts="R">${cap('R','X')} ${tr('Standard setup')}</button></aside>${help}`
  if(kind==='settings')return `<aside>${back}<span class="hint moveHint"><kbd>↑</kbd><kbd>↓</kbd> ${tr('Navigate')}</span><span class="hint"><kbd>←</kbd><kbd>→</kbd> ${tr('Adjust')}</span><span class="hint sectionHint">${bumpers} ${tr('Section')}</span></aside>${help}`
  if(kind==='controls'||kind==='credits'||kind==='error')return back
  if(kind==='results')return `<aside>${nav}</aside><aside>${highlights}
    ${full?'<button class="hint" data-act="details">'+cap('S','Y')+` <span>${tr('Stage sectors')}</span></button>`:''}
    <button class="hint" data-act="finishPhoto"><kbd>K</kbd> ${tr('Save photo')}</button></aside>`
  if(kind==='pause')return `<aside>${nav}</aside><aside>${retired?highlights:''}${help}</aside>`
  return ''
}
export function creditsScreen(){
  return `<section class="page creditsPage">
    ${header('Credits')}
    <div class="sources" tabindex="0">${credits()}</div>
  </section>`
}
function photograph(t,car){
  const src=eventPhoto(t,car)
  return src?`<img class="stagePhoto" draggable="false" alt="" src="${src}">`:'<div class="stagePhoto"></div>'
}

// Swap the in-game photos in place. Keep the driver's selected stage,
// inspected corner, scroll position and current best on screen.
export function previewLivery(ui,car){
  ui.querySelectorAll('.stageShots img').forEach((photo,i)=>{
    const src=eventPhoto(stages[i],car)
    if(src)photo.src=src
  })
  ui.querySelector('.entryLine span:last-child').textContent='#'+car.number
}

export function previewStage(ui,idx,full,records,dynamic=false,easy=false){
  const t=stages[idx],boxes=ui.querySelectorAll('.specialStage')
  const best=records[full?rallyKey:recordKey(t)]
  ui.querySelector('.bestTime').textContent=best?time(full?rallyTime(best):best.time):tr('No time yet')
  ui.querySelector('.bestMode').textContent=modeName(easy)
  const container=ui.querySelector('.roadSurvey')
  if(container.dataset.stage===t.id&&container.dataset.dynamic===String(dynamic))return
  container.dataset.stage=t.id
  container.dataset.dynamic=String(dynamic)
  boxes.forEach((b,j)=>b.setAttribute('aria-pressed',j===idx))
  ui.querySelectorAll('.stagePhoto').forEach((el,i)=>el.classList.toggle('show',idx===i))
  container.classList.remove('inspectRoute')
  container.innerHTML=roadSurvey(t,dynamic?{[t.winter?'snow':'rain']:1,name:forecastLabel(t)}:undefined)
  bindSurvey(container,t)
}

export function stagesScreen(full,records,car,dynamic=false,settings=null) {
  const list=full?rallyStages:stages,easy=settings?.driving==='arcade'
  const total=distance(rallyStages.reduce((m,t)=>m+t.length,0))
  const hint=full?tr('All {n} stages in order · {total}',{n:rallyStages.length,total}):tr('Choose a stage')
  return `<section class="itinerary">
    <div class="stageShots">${list.map(t=>photograph(t,car)).join('')}</div>
    ${header(full?'Full rally':'Time trial',hint)}
    <nav class="stagesList${full?'':' withClimbs'}" aria-label="${tr(full?'Preview a stage':'Choose a stage')}">
      ${list.map((t,i)=>`${t.hillclimb&&!list[i-1].hillclimb?`<h3 class="stageGroup">${tr('Hillclimb')}</h3>`:''}<button class="specialStage" data-act="stage:${i}" data-option>
        <span class="serial"><small>${tr(stageKind(t))}</small>${String(t.number).padStart(2,'0')}</span>
        <span class="stageLabel"><strong>${t.name}</strong><span>${tr(t.region)}</span></span>
        <b>${km(t)}</b>
      </button>`).join('')}
    </nav>
    ${drivingControl(easy)}
    <div class="roadSurvey"></div>
    <div class="signOn">
      <button class="entryLine" data-act="chooseCar" aria-label="${tr('Change car, {car}, {power}',{car:carTitle(car),power:powerText(car)})}">${flag} <b${carTitle(car).length>17?' class="long"':''}>${carTitle(car)}</b> <span>#${car.number}</span></button>
      <div class="personalBest"><span>${tr(full?'Rally best':'Personal best')} <span class="bestMode">${modeName(easy)}</span></span><b class="bestTime"></b></div>
      <button class="gold" data-act="start"><span>${tr('Setup')} ${icon('go')}</span></button>
    </div>
  </section>`
}
function chipColour(hex){
  const [r,g,b]=hex.slice(1).match(/../g).map(s=>parseInt(s,16))
  return .3*r+.59*g+.11*b>133?'#151920':'#fff9e8'
}
function swatch(entry){
  return `<i style="--base:${entry.colour};--mark:${entry.accent};--ink:${chipColour(entry.colour)}">${entry.number}</i>`
}
export function paintReadout({livery}){
  return `${swatch(livery)}<b>${livery.name}</b>`
}
export function garageScreen(car,angle=0){
  const views=[['Orbit',0],['Front',1],['Side',2],['Rear',3],['Rear ¾',5],...(car.estate?[['Load bay',8]]:car.pickup?[['Tailgate',8]]:[]),['Interior',4],[car.electric?'Motor':'Engine',6],['Underside',7]]
  const {frontShare,mass}=car.dynamics
  const motor=car.electric?tr('Single reduction'):car.engineCode||(car.trim==='R100'?tr('Twin carburettors'):'810-99')
  const share=decimal((frontShare*100).toFixed(1)),back=decimal(((1-frontShare)*100).toFixed(1))
  const paint=car.liveries?.length>1?`<nav class="liveries" aria-label="${tr('Livery')}">${car.liveries.map(entry=>
    `<button data-act="paint:${entry.id}" aria-label="${entry.number} ${entry.name}" title="${entry.name}" aria-pressed="${entry===car.livery}">
      ${swatch(entry)}<span>${entry.name}</span>
    </button>`).join('')}</nav>`:''
  return `<section class="garageTop">${header('Garage')}</section>${carLists(car)}
    <nav class="angles" aria-label="${tr('Garage view')}">${views.map(([label,i])=>`<button data-act="angle:${i}" aria-pressed="${i===angle}"${i>=4?' data-detail':''}>${tr(label)}</button>`).join('')}</nav>
    <div class="garageInfo${car.livery.family?' series':''}${car.liveries?.length>4?' fleet':''}"><span>${flag} <b id="entryNumber">#${car.number}</b> <span id="specName">${carLine(car)}</span></span><h2>${carTitle(car)}</h2>
      ${paint}
      <div class="garageStats">${carFigures(car)}</div>
    </div>
    <div class="benchInfo">
      <div class="engineReadout"><strong>${motor}</strong><span>${engineSize(car)} · ${powerText(car)}</span>
        <div class="benchNeedle"><i id="tachBar"></i></div><b id="benchRpm">0</b> ${tr('rpm')}
        <span><kbd>W</kbd> ${tr('Rev')}</span></div>
      <div class="chassisReadout"><strong>${tr('Axle loads')}</strong>
        <span>${tr('Front')} &nbsp; ${share}% · ${Math.round(mass*frontShare)} kg</span>
        <span>${tr('Rear')} &nbsp; ${back}% · ${Math.round(mass*(1-frontShare))} kg</span>
        <span><kbd>A</kbd><kbd>D</kbd> ${tr('Steer')} &nbsp;<kbd>S</kbd> ${tr('Test suspension')}</span></div>
      <div class="benchPan"><kbd>←</kbd><kbd>→</kbd> ${tr('Pan')}</div>
    </div>`
}
export function pauseScreen(track,ready,v,driving=true){
  if(track.circuit)return `<section class="pane">${header('Paused',track.name+' · '+tr('Rally battle'))}${options([
    ['resume','Resume','play'],['photo','Photo mode','camera'],
    ...(ready?[['replay','Instant replay','movie']]:[]),
    ...(driving?[['recover','Recover · 2 s hold','recover']]:[]),
    ['restart','Restart battle','restart'],['battle','Battle setup','battle'],
    ['settings','Settings','settings'],['home','Main menu','home']
  ])}</section>${inspection(v)}`
  if(v?.retired)return `<section class="pane retirement">${header('Retired',tr(v.condition.failure))}${options([
    ['restart','Restart stage','restart'],
    ...(ready?[['replay','Instant replay','movie']]:[]),['photo','Photo mode','camera'],
    ['home','Main menu','home']
  ])}</section>${inspection(v)}`
  const cost=v?serviceTime(v.condition):0
  return `<section class="pane">${header('Paused',track.name)}${options([
  ['resume','Resume','play'],['photo','Photo mode','camera'],...(ready?[['replay','Instant replay','movie']]:[]),
  ...(driving?[['recover','Recover +5 s','recover']]:[]),
  ...(cost?[['service','Service +{n} s','wrench',{n:cost}]]:[]),
  ['setup','Tyres &amp; suspension','tyre'],['restart','Restart stage','restart'],
  ['settings','Settings','settings'],['home','Main menu','home']
])}</section>${v?inspection(v):''}`}
const levels=[0,.1,.2,.3,.4,.5,.6,.7,.8,.9,1]
const displayRows=[
  ['language','Language',Object.keys(languages)],
  ['quality','Graphics',['low','medium','auto','high']],
  ['resolution','Resolution',resolutions],
  ['antialias','Anti-aliasing',aaModes],
  ['fps','FPS counter',[false,true]],
  ['shake','Camera motion',[0,.5,1]],
  ['blur','Motion blur · Auto / High',[0,.5,1]]
]
const drivingRows=[
  ['transmission','Gearbox',['automatic','manual']],
  ['sensitivity','Steering sensitivity',[.7,.85,1,1.15,1.3]],
  ['vibration','Controller vibration',[0,.35,.65,1]],
  ['comparison','Best run · B',['off','delta','ghost']],
  ['films','Stage movies',['both','finish','off']]
]
const soundRows=[
  ['output','Audio output',outputs],
  ['volume','Master volume',levels],
  ['engineVolume','Engine & gearbox',levels],
  ['roadVolume','Tyres & suspension',levels],
  ['roadDetail','Surface detail',[0,.25,.5,.75,1,1.25,1.5]],
  ['underbodyVolume','Underbody debris',[0,.25,.5,.75,1,1.25,1.5]],
  ['weatherVolume','Weather & ambience',levels],
  ['copilot','Co-driver',[false,true]],
  ['copilotVolume','Co-driver volume',[0,.25,.5,.75,1,1.25,1.5]]
]
export const settingsRows=[...displayRows,...drivingRows,...soundRows]
export function settingValue(value){
  if(value==='msaa2')return 'MSAA 2×'
  if(value==='msaa4')return 'MSAA 4×'
  if(value==='taa')return 'TAA'
  if(Object.hasOwn(languages,value))return languages[value]
  if(typeof value==='boolean')return tr(value?'On':'Off')
  return typeof value==='number'?Math.round(100*value)+'%':/\d/.test(value)?value:tr(value)
}
export function settingsScreen(settings){
  const group=(title,rows)=>`<div class="settingGroup" role="group" aria-label="${tr(title)}">
    <h3>${tr(title)}</h3>
    ${rows.map(([name,label])=>`<div data-option class="setting" data-setting="${name}">
      <span>${tr(label)}${name==='resolution'?'<small id="outputSize"></small>':name==='antialias'?'<small id="aaSupport"></small>':name==='fps'?'<kbd>I</kbd>':''}</span>
      <button aria-label="${tr('Decrease {name}',{name:tr(label)})}" data-act="dec:${name}">${icon('left')}</button>
      <b aria-live="polite">${settingValue(settings[name])}</b>
      <button aria-label="${tr('Increase {name}',{name:tr(label)})}" data-act="inc:${name}">${icon('right')}</button>
    </div>`).join('')}
  </div>`
  return `<section class="pane settingsPage">${header('Settings')}
    <div class="settingsRows">
      <div>${group('Display',displayRows)}${group('Driving',drivingRows)}</div>
      ${group('Sound',soundRows)}
    </div>
  </section>`
}
export function controlsScreen(battle=false){
  const rows=battle?controlRows.map(([name,...rest])=>[name.replace('Restart stage','Restart battle').replace('Recover to road · +5 s','Recover · 2 s hold'),...rest]):controlRows
  return `<section class="page guide${battle?'':' withModes'}">${header('Controls')}<table><thead><tr><th>${tr('Action')}</th><th>${tr('Keyboard')}</th><th>${tr('Gamepad')}</th></tr></thead><tbody>
    ${rows.map(([name,...keys])=>`<tr><td>${tr(name)}</td>${keys.map(v=>`<td>${keyName(v)}</td>`).join('')}</tr>`).join('')}
    </tbody></table><p>${tr('Shift down from first at a stop to reverse in manual.')} ${tr(battle?'Recovery leaves damage in place. T opens replay. Q and E switch drivers. V saves a clip.':'B cycles time gap, ghost and off. T opens replay, where V saves a clip.')} ${tr('G toggles hands. H hides the HUD. O opens photo mode. K saves a photo.')}</p>${battle?'':modeTable()}</section>`
}
function splitTable(v,score,stagesShown){
  const times=stagesShown?score.times:score.sectors
  const compare=stagesShown?score.reference:score.previousSectors
  const boundaries=[0,...v.track.splits,v.track.length]
  const labels=stagesShown?rallyStages.map(t=>t.name):times.map((_,i)=>tr('Sector {n}',{n:i+1}))
  const numbers=stagesShown?rallyStages.map((_,i)=>stageNumber(i)):times.map((_,i)=>distance(boundaries[i+1]-boundaries[i]))
  const ref=compare.length>0
  let sum=0
  const rows=labels.map((label,i)=>{
    const x=times[i]
    if(x===undefined)return `<tr class="upcoming"><th><span>${label}</span><small>${numbers[i]}</small></th><td>—</td><td>—</td></tr>`
    const delta=x-compare[i]
    sum+=x
    const state=delta<-.0005?'faster':delta>.0005?'slower':''
    return `<tr><th><span>${label}</span><small>${numbers[i]}</small></th>
      <td>${time(x)}</td><td class="${state}">${ref?difference(delta):time(sum)}</td></tr>`
  })
  return `<table class="splits ${stagesShown?'legs':'sectors'}">
    <thead><tr><th>${tr(stagesShown?'Stage':'Sector')}</th><th>${tr('Time')}</th>
    <th>${tr(ref?(stagesShown?'vs rally best':'vs best'):'Cumulative')}</th></tr></thead>
    <tbody>${rows.join('')}</tbody></table>`
}
function resultClock(total,previous,label,type){
  const delta=(Math.round(total*1000)-Math.round(previous*1000))/1000
  const color=delta<-.0005?'faster':delta>.0005?'slower':''
  const gap=Number.isFinite(delta)?`<b class="${color}">${difference(delta)}</b>`:''
  return `<div class="resultScore ${type}">
    <div class="resultTime">${time(total)}</div><div class="resultTag">${tr(label)}${gap}</div>
  </div>`
}
export function legWeather(track,dynamic){
  return `<span>${tr('Next')} · ${track.name}</span>${forecastControl(dynamic)}
    <span>${tr(dynamic?forecastLabel(track):localWeather(track).name)}</span>`
}
export function resultsScreen(v,full,score,idx,top,dynamic=!!v.climate?.dynamic){
  const more=full&&!score.complete
  const t=v.track
  const event=tr(full?'Full rally':t.hillclimb?'Hillclimb':'Time trial')+' · '+(v.spec?.arcade?modeName(true)+' · ':'')
  return `<section class="pane resultsPage">
    ${header(score.complete?'Rally complete':'Stage complete',event+stageNumber(idx)+' · '+t.name)}
    ${full?resultClock(score.total,score.target,score.rallyBest?'New rally best':'Combined time','legs'):''}
    ${resultClock(v.time,score.previous?.time,score.best?'New stage best':'Stage time','sectors')}
    <div class="scoreTables">
      ${full?splitTable(v,score,true):''}
      ${splitTable(v,score,false)}
    </div>
    ${options([more?['next',v.condition&&serviceTime(v.condition)?'Next stage · damaged':'Next stage','go']:['again',full?'Retry rally':'Retry stage','restart'],
    ['replay','Stage replay','movie'],['select','Stage select','rally'],['home','Main menu','home']])}
    <div class="nextLeg">
      ${more&&stages[idx+1]?`<div class="legWeather">${legWeather(stages[idx+1],dynamic)}</div>`:''}
      <div class="legSetup"></div>
    </div>
    <div class="finishStats">
      <span class="usedSetup"><small>${tr('Setup')}</small>${setupName(v.spec?.setup??stockSetup(t))}</span>
      ${v.penalty?`<span><small>${tr('Penalties')}</small>+${v.penalty} <i>s</i></span>`:''}
      <span><small>${tr('Stage average')}</small>${decimal((t.length*3.6/v.time).toFixed(1))} <i>km/h</i></span>
      <span><small>${tr('Top speed')}</small>${Math.round(top)} <i>km/h</i></span>
    </div>
  </section>`
}
export function loadingScreen(track,i,car){
  return `<section class="loading">${badge}<h2>${track?track.name:tr('Garage')}</h2>
    <div class="loadingBar"><i></i></div><p role="status">${tr('Loading {what}',{what:track?`${stageNumber(i)} · ${km(track)} · ${tr(surfaceName(track)).toLowerCase()}`:carTitle(car)})}</p></section>`
}
export function errorScreen(issue,lightMode){
  const normal=['reload',lightMode?'Standard mode':'Reload game','restart']
  const light=['light',lightMode?'Retry light mode':'Start light mode','play']
  return `<section class="pane problem" role="alert">
    ${header(issue.title,tr(issue.advice))}
    <p id="diagnosis"></p>
    ${options(lightMode?[normal,light]:[light,normal])}
  </section>`
}
