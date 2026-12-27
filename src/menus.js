import {outputs} from './acoustics.js'
import {resolutions,aaModes} from './graphics.js'
import {controlRows} from './stageGuide.js'
import {inspection} from './service.js'
import {serviceTime} from './damage.js'
import {icon,flag,badge,wordmark} from './icons.js'
import {stages} from './stages.js'
import {eventPhoto,roadSurvey,bindSurvey,distance,stageNumber} from './itinerary.js'
import {forecastControl} from './forecastControl.js'
import {forecastLabel} from './forecast.js'
import {localWeather} from './climate.js'
import {recordKey,rallyKey,rallyTime,difference,time} from './timing.js'
export {time}
export const km=t=>distance(t.length)
const options=rows=>`<div class="options">${rows.map(([act,name,i])=>`<button data-act="${act}" data-option><span>${icon(i)}${name}</span>${icon('go')}</button>`).join('')}</div>`
const header=(name,sub='')=>`<header>${badge}<h2>${name}</h2>${sub?`<p>${sub}</p>`:''}</header>`
export function home(car,lightMode=false){
  const events=[['trial','Time trial','time'],['rally','Full rally','rally'],['battle','Rally battle','battle'],['garage','Garage','garage'],['settings','Settings','settings']]
  const tag=car?.livery?.year||car?.number
  return `<section class="startLine">
    <h1 aria-label="1300Rally">${wordmark}</h1>
    ${car?`<button class="entrant" data-act="garage" aria-label="Inspect ${car.name} in the garage">
      <b class="${car.livery?.year?'year':''}">${tag}</b>
      <span><strong>${car.name}</strong><small>${car.livery?.name||car.era}  &nbsp;·&nbsp; ${car.power}</small></span>
    </button>`:''}
    <nav class="opening" aria-label="Main menu">
      ${events.map(([act,name,i])=>`<button data-act="${act}" data-option>
       ${icon(i)}<span>${name}</span>${icon('go')}</button>`).join('')}
    </nav>
    ${lightMode?'<button data-act="reload" data-option class="lighter">Light mode · Restore standard graphics</button>':''}
  </section>`
}
export function filmScreen(kind,v,index,car,score){
  const start=kind==='start',t=v.track
  const subtitle=start?`<b>${km(t)}</b> &nbsp; / &nbsp; ${t.surface} &nbsp; / &nbsp; ${t.startAltitude} m`:
    `<b>${score.rallyBest?'Rally best':score.best&&!score.complete?'Personal best':score.complete?'Combined time':'Stage time'}</b> &nbsp; / &nbsp; #${car.number} &nbsp; ${car.name}`
  const kicker=start?stageNumber(index)+' &nbsp; / &nbsp; '+t.region:
    score.complete?'Raliul Carpaților &nbsp; / &nbsp; Finish':stageNumber(index)+' &nbsp; / &nbsp; '+t.name
  return `<div class="raceFilm ${kind}">
    <div class="caption"><p><i></i>${kicker}</p>
      <h2>${start?t.name:time(score.complete?score.total:v.time)}</h2>
      <small>${subtitle}</small>
    </div>
    <div class="shutter"></div>
    <div class="filmProgress"></div>
    <button class="skipFilm" data-act="skip" title="Skip (Enter, Space or Esc)"><kbd>Enter</kbd> Skip ${icon('go')}</button>
  </div>`
}
function paintDial(car,keys=false,pad=false){
  if(!(car?.liveries?.length>1))return ''
  return `<nav class="paintDial" aria-label="Change livery">
      <button aria-label="Previous livery" aria-keyshortcuts="Q" data-act="cycle:-1" title="Previous livery (Q)">${icon('left')}${keys?'<kbd>'+(pad?'LB':'Q')+'</kbd>':''}</button>
      <span id="paintReadout" aria-live="polite">${paintReadout(car)}</span>
      <button aria-label="Next livery" aria-keyshortcuts="E" data-act="cycle:1" title="Next livery (E)">${keys?'<kbd>'+(pad?'RB':'E')+'</kbd>':''}${icon('right')}</button>
    </nav>`
}
export function controlsFooter(kind,full,car,retired=false,pad=false){
  const cap=(key,button)=>pad?`<kbd class="${button.length===1?'padFace':'padButton'}">${button}</kbd>`:key?`<kbd>${key}</kbd>`:''
  const confirm=cap('Enter','A'),cancel=cap('Esc','B'),bumpers=cap('Q','LB')+cap('E','RB')
  const highlights=`<button class="hint" data-act="highlights" aria-keyshortcuts="H">${cap('H',kind==='pause'?'Y':'X')} Highlights</button>`
  const help=`<button class="hint" data-act="controls">${pad?cap('',kind==='stages'||kind==='battle'?'View':'X'):icon('keys')} Controls</button>`
  const back=`<button class="hint" data-act="back">${cancel} Back</button>`
  const nav=`<span class="hint"><kbd>↑</kbd><kbd>↓</kbd> Navigate</span><span class="hint">${confirm} Select</span>`
  if(kind==='battle')return `<aside>${back}
    <button class="hint launchHint" data-act="launch">${confirm} Start battle</button>
    <button class="hint viewHint" data-act="gridView" aria-keyshortcuts="C">${cap('C','X')} Car view</button>
    <span class="hint pickHint"><kbd>↑</kbd><kbd>↓</kbd> Circuit</span>
    <span class="hint pickHint"><kbd>←</kbd><kbd>→</kbd> Car</span>
    <span class="hint difficultyHint">${bumpers} Difficulty</span></aside>${help}`
  if(kind==='podium')return `<aside>${nav}</aside><aside>${highlights}<button class="hint" data-act="back">${cancel} Battle setup</button></aside>`
  if(kind==='home')return `<aside><span class="hint">${pad?'<kbd>Left stick</kbd><kbd>D-pad</kbd>':'<kbd>←</kbd><kbd>→</kbd>'} Navigate</span><span class="hint">${confirm} Select</span></aside><aside><button class="hint" data-act="credits">${cap('','Y')}Credits</button>${help}</aside>`
  if(kind==='garage'){
    const change=car.liveries?.length>1
    return `<aside class="garageKeys">${back}<span class="hint"><kbd>↑</kbd><kbd>↓</kbd> Car</span>
      ${change?'<span class="hint liveryKeys">'+bumpers+' Livery</span>':''}
      ${pad?'<span class="hint">'+cap('','X')+' Camera</span>':''}
      <button id="panelSwitch" data-act="panel" class="hint" aria-keyshortcuts="H" hidden>${cap('H','Y')}<span></span></button>
    </aside>
    ${paintDial(car)}
    <span class="hint garageMouse">${pad?'<kbd>←</kbd><kbd>→</kbd> Rotate':icon('mouse')+' Drag to rotate · Scroll to zoom'}</span>`
  }
  if(kind==='stages')return `<aside>${back}<span class="hint"><kbd>↑</kbd><kbd>↓</kbd> ${full?'Preview':'Stage'}</span><span class="hint">${confirm} Start</span></aside>${paintDial(car,true,pad)}<aside>${pad?'<button class="hint" data-act="chooseCar">'+cap('','Y')+' Garage</button>':''}${help}</aside>`
  if(kind==='settings')return `<aside>${back}<span class="hint moveHint"><kbd>↑</kbd><kbd>↓</kbd> Navigate</span><span class="hint"><kbd>←</kbd><kbd>→</kbd> Adjust</span><span class="hint sectionHint">${bumpers} Section</span></aside>${help}`
  if(kind==='controls'||kind==='credits'||kind==='error')return back
  if(kind==='results')return `<aside>${nav}</aside><aside>${highlights}
    ${full?'<button class="hint" data-act="details">'+cap('S','Y')+' <span>Stage sectors</span></button>':''}
    <button class="hint" data-act="finishPhoto"><kbd>K</kbd> Save photo</button></aside>`
  if(kind==='pause')return `<aside>${nav}</aside><aside>${retired?highlights:''}${help}</aside>`
  return ''
}
export function creditsScreen(){
  return `<section class="page creditsPage">
    ${header('Credits')}
    <div class="sources" tabindex="0">
      <article><h3>Car &amp; stages</h3>
        <p>Eight Dacias on six roads inspired by Romania. The 1300 draws on period photos, the 1973 <i>Motor</i> road test and FIA form 630. R100 and the Renault 807-20 Gordini conversion are fictional entries. A preserved 1976 Break inspired the wagon. The 1410 Sport is a late long-door coupé. The 1100 S uses the 1971 rear-engined competition tune.</p>
        <p>In the 1304 Papuc, the driver engages the front axle on loose or wet ground at low speed. Rear drive resumes at 40 km/h or when you pull the handbrake. The 1304 workshop manual supplied the axle weights and ratios. The fictional 1304 R pairs a 133 PS K4M RS with full-time four-wheel drive. Its hydraulic handbrake releases the rear drive. Chassis tuning and power curves are estimates.</p>
        <p>Body and headlamp profiles adapted from <a href="https://sketchfab.com/3d-models/renault-12-f8c26a68a3dd45b492d6d9a33cda6fcd" target="_blank" rel="noopener noreferrer">Renault 12</a> by boitaloran, <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>. We rescaled the sections and reshaped them for the Dacia.</p>
        <p>Spectator heads use reworked profiles and textures from Grab3D’s <a href="https://grab3d.com/models/anatomy/human-head/" target="_blank" rel="noopener noreferrer">Human Head</a> and <a href="https://grab3d.com/models/characters/woman-base-character/" target="_blank" rel="noopener noreferrer">Woman Base Mesh</a> (CC0).</p>
        <p>Poly Haven provided the CC0 environment maps, texture scans and rock models.</p>
      </article>
      <article><h3>Sound</h3>
        <p>Effects created with ElevenLabs Sound Effects v3 and OpenAI Sound, then edited for 1300Rally. The engine notes follow the crankshaft through recorded rev sweeps, as interpretations of the period cars.</p>
        <p>Engine speed, wheel contact and the weather control the mix. Pace notes are visual only.</p>
      </article>
      <article><h3>Technology</h3>
        <p>Three.js · WebGL 2 · Web Audio</p>
        <p><a href="https://github.com/raduparvete/1300Rally" target="_blank" rel="noopener noreferrer">Source code</a> (MIT) · <a href="https://github.com/raduparvete/1300Rally/blob/main/ASSETS.md" target="_blank" rel="noopener noreferrer">Original assets and credits</a> (CC BY 4.0)</p>
        <p>Replay clips use WebCodecs and <a href="https://github.com/Vanilagy/mediabunny/releases/tag/v1.66.8" target="_blank" rel="noopener noreferrer">Mediabunny</a> (MPL 2.0).</p>
        <p>Barlow and Barlow Condensed by the Barlow Project Authors. Archivo Black by the Archivo Black Project Authors.</p>
      </article>
      <article class="surveyCredit"><h3>Mountain terrain</h3>
        <p>Contains modified Copernicus Sentinel data 2024.</p>
        <p>GLO-30 elevation data produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA&#59; all rights reserved.</p>
      </article>
    </div>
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

export function previewStage(ui,idx,full,records,dynamic=false){
  const t=stages[idx],boxes=ui.querySelectorAll('.specialStage')
  const container=ui.querySelector('.roadSurvey')
  if(container.dataset.stage===t.id&&container.dataset.dynamic===String(dynamic))return
  container.dataset.stage=t.id
  container.dataset.dynamic=String(dynamic)
  boxes.forEach((b,j)=>b.setAttribute('aria-pressed',j===idx))
  ui.querySelectorAll('.stagePhoto').forEach((el,i)=>el.classList.toggle('show',idx===i))
  container.classList.remove('inspectRoute')
  container.innerHTML=roadSurvey(t,dynamic?{rain:1,name:forecastLabel(t)}:undefined)
  bindSurvey(container,t)
  const best=records[full?rallyKey:recordKey(t)]
  ui.querySelector('.bestTime').textContent=best?time(full?rallyTime(best):best.time):'No time yet'
}

export function stagesScreen(full,records,car,dynamic=false) {
  const total=distance(stages.reduce((m,t)=>m+t.length,0))
  const hint=full?`All ${stages.length} stages in order · ${total}`:'Choose a stage'
  return `<section class="itinerary">
    <div class="stageShots">${stages.map(t=>photograph(t,car)).join('')}</div>
    ${header(full?'Full rally':'Time trial',hint)}
    <nav class="stagesList" aria-label="${full?'Preview a stage':'Choose a stage'}">
      ${stages.map((t,i)=>`<button class="specialStage" data-act="stage:${i}" data-option>
        <span class="serial"><small>SS</small>${String(i+1).padStart(2,'0')}</span>
        <span class="stageLabel"><strong>${t.name}</strong><span>${t.region}</span></span>
        <b>${km(t)}</b>
      </button>`).join('')}
    </nav>
    ${forecastControl(dynamic)}
    <div class="roadSurvey"></div>
    <div class="signOn">
      <button class="entryLine" data-act="chooseCar" aria-label="Change car, ${car.name}, ${car.power}">${flag} <b>${car.name}</b> <span>#${car.number}</span></button>
      <div class="personalBest"><span>${full?'Rally best':'Personal best'}</span><b class="bestTime"></b></div>
      <button class="gold" data-act="start"><span>${full?'Start rally':'Start stage'} ${icon('go')}</span></button>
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
export function garageScreen(car,choices,angle=0){
  const picker=choices.length>1?`<nav class="carPicker" aria-label="Car">${choices.map(c=>
    `<button data-act="model:${c.id}" aria-pressed="${c.id===car.id}">${c.trim}<small>${c.power}</small></button>`).join('')}</nav>`:''
  const spec=car.livery.family?car.era+' · '+car.livery.name:car.engineCode||car.livery.name
  const views=[['Orbit',0],['Front',1],['Side',2],['Rear',3],['Rear ¾',5],...(car.estate?[['Load bay',8]]:car.pickup?[['Tailgate',8]]:[]),['Interior',4],['Engine',6],['Underside',7]]
  const {frontShare,mass}=car.dynamics
  const motor=car.engineCode||(car.trim==='R100'?'Twin carburettors':'810-99')
  const share=(frontShare*100).toFixed(1),back=((1-frontShare)*100).toFixed(1)
  const paint=car.liveries?.length>1?`<nav class="liveries" aria-label="Livery">${car.liveries.map(entry=>
    `<button data-act="paint:${entry.id}" aria-label="${entry.number} ${entry.name}" title="${entry.name}" aria-pressed="${entry===car.livery}">
      ${swatch(entry)}<span>${entry.name}</span>
    </button>`).join('')}</nav>`:''
  return `<section class="garageTop">${header('Garage')}</section>${picker}
    <nav class="angles" aria-label="Garage view">${views.map(([label,i])=>`<button data-act="angle:${i}" aria-pressed="${i===angle}"${i>=4?' data-detail':''}>${label}</button>`).join('')}</nav>
    <div class="garageInfo${car.livery.family?' series':''}${car.liveries?.length>4?' fleet':''}"><span>${flag} <b id="entryNumber">#${car.number}</b> <span id="specName">${spec}</span></span><h2>${car.name}</h2>
      ${paint}
      <div class="garageStats">${[['Engine',car.engine],['Power',car.power],['Drive',car.layout],['Gearbox',car.gears],['With crew',car.weight]].map(([k,v])=>`<span><small>${k}</small>${v}</span>`).join('')}</div>
    </div>
    <div class="benchInfo">
      <div class="engineReadout"><strong>${motor}</strong><span>${car.engine} · ${car.power}</span>
        <div class="benchNeedle"><i id="tachBar"></i></div><b id="benchRpm">0</b> rpm
        <span><kbd>W</kbd> Rev</span></div>
      <div class="chassisReadout"><strong>Axle loads</strong>
        <span>Front &nbsp; ${share}% · ${Math.round(mass*frontShare)} kg</span>
        <span>Rear &nbsp; ${back}% · ${Math.round(mass*(1-frontShare))} kg</span>
        <span><kbd>A</kbd><kbd>D</kbd> Steer &nbsp;<kbd>S</kbd> Test suspension</span></div>
      <div class="benchPan"><kbd>←</kbd><kbd>→</kbd> Pan</div>
    </div>`
}
export function pauseScreen(track,ready,v,driving=true){
  if(track.circuit)return `<section class="pane">${header('Paused',track.name+' · Rally battle')}${options([
    ['resume','Resume','play'],['photo','Photo mode','camera'],
    ...(ready?[['replay','Instant replay','movie']]:[]),
    ...(driving?[['recover','Recover · 2 s hold','recover']]:[]),
    ['restart','Restart battle','restart'],['battle','Battle setup','battle'],
    ['settings','Settings','settings'],['home','Main menu','home']
  ])}</section>${inspection(v)}`
  if(v?.retired)return `<section class="pane retirement">${header('Retired',v.condition.failure)}${options([
    ['restart','Restart stage','restart'],
    ...(ready?[['replay','Instant replay','movie']]:[]),['photo','Photo mode','camera'],
    ['home','Main menu','home']
  ])}</section>${inspection(v)}`
  const cost=v?serviceTime(v.condition):0
  return `<section class="pane">${header('Paused',track.name)}${options([
  ['resume','Resume','play'],['photo','Photo mode','camera'],...(ready?[['replay','Instant replay','movie']]:[]),
  ...(driving?[['recover','Recover +5 s','recover']]:[]),
  ...(cost?[['service','Service +'+cost+' s','wrench']]:[]),
  ['restart','Restart stage','restart'],
  ['settings','Settings','settings'],['home','Main menu','home']
])}</section>${v?inspection(v):''}`}
const levels=[0,.1,.2,.3,.4,.5,.6,.7,.8,.9,1]
const displayRows=[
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
  ['weatherVolume','Weather & ambience',levels]
]
export const settingsRows=[...displayRows,...drivingRows,...soundRows]
export function settingValue(value){
  if(value==='msaa2')return 'MSAA 2×'
  if(value==='msaa4')return 'MSAA 4×'
  if(value==='taa')return 'TAA'
  if(typeof value==='boolean')return value?'On':'Off'
  return typeof value==='number'?Math.round(100*value)+'%':value
}
export function settingsScreen(settings){
  const group=(title,rows)=>`<div class="settingGroup" role="group" aria-label="${title}">
    <h3>${title}</h3>
    ${rows.map(([name,label])=>`<div data-option class="setting" data-setting="${name}">
      <span>${label}${name==='resolution'?'<small id="outputSize"></small>':name==='antialias'?'<small id="aaSupport"></small>':name==='fps'?'<kbd>I</kbd>':''}</span>
      <button aria-label="Decrease ${label}" data-act="dec:${name}">${icon('left')}</button>
      <b aria-live="polite">${settingValue(settings[name])}</b>
      <button aria-label="Increase ${label}" data-act="inc:${name}">${icon('right')}</button>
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
  return `<section class="page guide">${header('Controls')}<table><thead><tr><th>Action</th><th>Keyboard</th><th>Gamepad</th></tr></thead><tbody>
    ${rows.map(row=>`<tr>${row.map(v=>`<td>${v}</td>`).join('')}</tr>`).join('')}
    </tbody></table><p>Shift down from first at a stop to reverse in manual. ${battle?'Recovery leaves damage in place. T opens replay. Q and E switch drivers. V saves a clip.':'B cycles time gap, ghost and off. T opens replay, where V saves a clip.'} G toggles hands. H hides the HUD. O opens photo mode. K saves a photo.</p></section>`
}
function splitTable(v,score,stagesShown){
  const times=stagesShown?score.times:score.sectors
  const compare=stagesShown?score.reference:score.previousSectors
  const boundaries=[0,...v.track.splits,v.track.length]
  const labels=stagesShown?stages.map(t=>t.name):times.map((_,i)=>'Sector '+(i+1))
  const numbers=stagesShown?stages.map((_,i)=>stageNumber(i)):times.map((_,i)=>distance(boundaries[i+1]-boundaries[i]))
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
    <thead><tr><th>${stagesShown?'Stage':'Sector'}</th><th>Time</th>
    <th>${ref?(stagesShown?'vs rally best':'vs best'):'Cumulative'}</th></tr></thead>
    <tbody>${rows.join('')}</tbody></table>`
}
function resultClock(total,previous,label,type){
  const delta=(Math.round(total*1000)-Math.round(previous*1000))/1000
  const color=delta<-.0005?'faster':delta>.0005?'slower':''
  const gap=Number.isFinite(delta)?`<b class="${color}">${difference(delta)}</b>`:''
  return `<div class="resultScore ${type}">
    <div class="resultTime">${time(total)}</div><div class="resultTag">${label}${gap}</div>
  </div>`
}
export function legWeather(track,dynamic){
  return `<span>Next · ${track.name}</span>${forecastControl(dynamic)}
    <span>${dynamic?forecastLabel(track):localWeather(track).name}</span>`
}
export function resultsScreen(v,full,score,idx,top,dynamic=!!v.climate?.dynamic){
  const more=full&&!score.complete
  const t=v.track
  const event=full?'Full rally · ':'Time trial · '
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
    ${more&&stages[idx+1]?`<div class="legWeather">${legWeather(stages[idx+1],dynamic)}</div>`:''}
    <div class="finishStats">
      ${v.penalty?`<span><small>Penalties</small>+${v.penalty} <i>s</i></span>`:''}
      <span><small>Stage average</small>${(t.length*3.6/v.time).toFixed(1)} <i>km/h</i></span>
      <span><small>Top speed</small>${Math.round(top)} <i>km/h</i></span>
    </div>
  </section>`
}
export function loadingScreen(track,i,car){
  return `${track?`<div class="stageShots loadingShot">${photograph(track,car)}</div>`:''}<section class="loading">${badge}<h2>${track?track.name:'Garage'}</h2>
    <div class="loadingBar"></div><p role="status">${track?`Loading ${stageNumber(i)} · ${km(track)} · ${track.surface}`:'Loading '+car.name}</p></section>`
}
export function errorScreen(issue,lightMode){
  const normal=['reload',lightMode?'Standard mode':'Reload game','restart']
  const light=['light',lightMode?'Retry light mode':'Start light mode','play']
  return `<section class="pane problem" role="alert">
    ${header(issue.title,issue.advice)}
    <p id="diagnosis"></p>
    ${options(lightMode?[normal,light]:[light,normal])}
  </section>`
}
