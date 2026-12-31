import {tr,counted,decimal,language} from '../language.js'
import {badge,icon} from '../icons.js'
import {time,weatherKey} from '../timing.js'
import {forecastControl} from '../forecastControl.js'
import {forecastLabel} from '../forecast.js'
import {difficulties} from './classification.js'
import {battleTracks} from './tracks.js'
import {battleCars} from './cars.js'
import {powerText} from '../power.js'

export const battleKey=({car,track,difficulty,dynamic})=>`battle.${track.recordsId}.${car.id}.${difficulty}${weatherKey(dynamic)}`
export function recordBattle(race,previous){
  const me=race.player,win=me.status==='winner'
  const lap=Math.min(me.bestLap,previous.lap??Infinity)
  return {runs:(previous.runs||0)+1,wins:(previous.wins||0)+Number(win),best:Math.min(me.place,previous.best??6),
    lap:Number.isFinite(lap)?lap:null}
}
// Echo the actual quarter-panel stripes on the picker and replay buttons.
// The black numbers on the four light paints also read on the podium.
const trims={
  '1300-17':'<path d="M56 70 Q83 48 90 0 H102 Q94 53 73 70Z M80 70 Q96 46 100 19 V33 Q96 54 85 70Z"/>',
  '1300-r100':'<path d="M55 70 Q72 62 77 30 Q80 8 100 5 V26 Q94 26 90 49 L82 70Z"/><path fill="#f77d14" d="M65 70 Q76 60 81 33 Q85 14 100 13 V29 L85 70Z"/><path fill="#d82d12" d="M75 70 L87 33 Q91 20 100 20 V29 Q96 30 93 40 L84 70Z"/>',
  '1300-807':'<path d="M56 70 L78 27 82 34 92 11 102 29 V70Z"/><path fill="#fff6df" d="M68 47 L78 27 82 34 92 11 102 29 92 23 84 47 78 39Z"/>',
  '1300-break':'<path d="M57 70 Q73 66 73 46 V0 H82 V46 Q82 62 72 70Z M96 0H99V70H96Z"/><path fill="#fff6df" d="M81 70Q88 60 88 46V0H92V46 Q92 60 86 70Z"/>',
  '1410-sport':'<path fill="#b6333a" d="M57 70 88 0H100L69 70Z"/><path fill="#de5525" d="M67 70 98 0H100V19L79 70Z"/><path d="M77 70 100 17V43L88 70Z"/>',
  '1100-s':'<path d="M71 0H86V70H71Z M90 0H95V70H90Z"/>',
  '1304-4x4':'<path d="M56 70 86 32V0H100V70Z"/><path fill="#cc301c" d="M56 60 76 32V0H81V34L60 60Z"/>',
  'aro-m461':'<path d="M50 70 86 0H100L64 70Z"/><path d="M70 70 100 12V26L78 70Z"/>',
  '1304-r':'<path d="M58 70 100 17V70Z"/><path fill="#ffd156" d="M65 53 100 8V13L65 58Z"/>',
  logan:'<path d="M58 70 Q60 24 100 14 V30 Q74 38 73 70Z"/><path fill="#fff6df" d="M78 70 Q80 43 100 37 V42 Q85 47 83 70Z"/>',
  'logan-cupa':'<path fill="#8a68cf" d="M52 70 66 44 68 52 80 28 82 37 100 12V70Z"/><path d="M60 70 72 53 74 60 86 40 88 49 100 32V70Z"/>'
}
export const colour=car=>{
  const {colour,accent}=car.livery
  const darkInk=['1300-807','1100-s','1304-4x4','1304-r'].includes(car.baseId)
  return `--coat:${colour};--trim:${accent};--number:${darkInk?'#101519':'#fff9e9'}`
}
export const paintNumber=car=>`<svg viewBox="0 0 100 70" preserveAspectRatio="none" aria-hidden="true">${trims[car.baseId]||''}</svg><strong>${car.number}</strong>`
const road=track=>track.surface==='gravel'?'Dry gravel':'Wet asphalt'
const km=track=>decimal((track.length/1000).toFixed(2))+' km'
const drive=car=>car.dynamics.driven==='rear'?'RWD':car.dynamics.driven==='4x4'?'4×4':'FWD'
const ordinal=n=>language()==='ro'?'locul '+n:n+(['','st','nd','rd'][n]||'th')
const finished=n=>language()==='ro'?'Locul '+n:ordinal(n)+' place'
const plots=new WeakMap()

// The selector and race map use the same survey as the wheels, in metres.
// Both courses are roughly square. Place the timing stripe perpendicular
// to the straight rather than marking it as another car.
export function routePlot(track){
  if(plots.has(track))return plots.get(track)
  const points=track.points.filter((_,i)=>!(i%5))
  const xs=points.map(p=>p.x),zs=points.map(p=>p.z)
  const x=Math.min(...xs),z=Math.min(...zs)
  const w=Math.max(...xs)-x,h=Math.max(...zs)-z
  const size=Math.max(w,h)+62
  const box=`${x+(w-size)/2} ${z+(h-size)/2} ${size} ${size}`
  const path='M'+points.map(p=>p.x.toFixed(1)+' '+p.z.toFixed(1)).join('L')+'Z'
  const plot={box,path}
  plots.set(track,plot)
  return plot
}
function stamp(t){
  const {box,path}=routePlot(t)
  return `<svg class="routeStamp" viewBox="${box}" aria-hidden="true">
    <path d="${path}" fill="none" stroke="currentColor" stroke-width="16" stroke-linejoin="round"/>
    <path d="M-25 0h50" stroke="currentColor" stroke-width="15"/>
    <circle r="13" fill="currentColor"/>
  </svg>`
}
export function loadingBattle(){
  return `<section class="loading">${badge}<h2>${tr('Rally battle')}</h2>
    <div class="loadingBar"><i></i></div><p role="status">${tr('Preparing the starting grid')}</p></section>`
}
export function battleMenu({track,car,difficulty,dynamic=false},record,easy=false){
  return `<section class="battleSetup">
    <div class="battleBrief">${badge}
      <h2>${tr('Rally <em>Battle</em>')}</h2>
      <p>${tr('Six cars. Last each lap is out.')}<br>${tr('Push rivals off the road. Keep your car running.')}${easy?`<br>${tr('Always driven in Simulation.')}`:''}</p>
    </div>
    <div class="battlePicks">
      <nav class="circuitPick" aria-label="${tr('Circuit')}">
      ${battleTracks.map((t,i)=>`<button data-act="circuit:${i}" aria-pressed="${track===t}">
        ${stamp(t)}<span><b>${t.name}</b><small>${tr(dynamic?forecastLabel(t):road(t))} &nbsp; / &nbsp; ${km(t)}</small></span>
        ${icon('check')}</button>`).join('')}
      </nav>
      ${forecastControl(dynamic)}
      <nav class="battlePace" aria-label="${tr('AI difficulty')}">
        ${difficulties.map((level,i)=>`<button data-act="strength:${i}" aria-pressed="${i===difficulty}">${tr(level)}</button>`).join('')}
      </nav>
      <button class="gold launchBattle" data-act="launch" aria-keyshortcuts="Enter">
        <span>${tr('Press {key} to start',{key:'<kbd>Enter</kbd>'})}</span>${icon('go')}
      </button>
    </div>
    <div class="battleGarage">
      <div class="battleCar" style="${colour(car)}" aria-live="polite">
        <button data-act="choose:-1" aria-label="${tr('Previous car')}">${icon('left')}</button>
        <div><h3>${car.battleName}</h3>
          <p>${car.name} &nbsp;·&nbsp; ${powerText(car)} &nbsp;·&nbsp; ${car.weight} &nbsp;·&nbsp; ${tr(drive(car))}</p></div>
        <button data-act="choose:1" aria-label="${tr('Next car')}">${icon('right')}</button>
      </div>
      <nav class="battlePaint" aria-label="${tr('Battle cars')}">
        ${battleCars.map((c,i)=>`<button style="${colour(c)}" aria-label="${c.name} · ${c.battleName} · ${c.number}" title="${c.name} · ${c.battleName}" aria-pressed="${car===c}" data-act="machine:${i}">${paintNumber(c)}</button>`).join('')}
      </nav>
      ${record.runs?`<span class="battleRecord">${tr('Best')} ${ordinal(record.best)} &nbsp; / &nbsp; ${counted(record.wins,'win','wins')}${record.lap?' &nbsp; / &nbsp; '+tr('Lap')+' '+time(record.lap):''}</span>`:''}
    </div>
  </section>`
}
// The reason names a lap or a failure. Both are kept in English.
const reasonText=({reason})=>{
  const lap=/^Last on lap (\d+)$/.exec(reason)
  return lap?tr('Last on lap {n}',{n:lap[1]}):tr(reason||'Last car standing')
}
export function headline(entry){
  return entry.status==='winner'?'Victory':entry.status==='retired'?'Retired':'Eliminated'
}
export function battleFilm(race,start){
  const {track,player:me}=race
  const title=start?track.name:tr(headline(me))
  return `<div class="raceFilm battleReel ${start?'start':'finish'}">
    <div class="caption"><p><i></i>${tr('Rally Battle')} &nbsp; / &nbsp; ${start?tr(track.region):track.name}</p>
      <h2>${title}</h2>
      <small><b>${start?'#'+me.car.number+' '+me.car.battleName:finished(me.place)}</b> &nbsp; / &nbsp; ${start?tr(me.vehicle?.climate?.dynamic?forecastLabel(track):road(track))+' &nbsp; / &nbsp; '+km(track):reasonText(me)}</small>
    </div><div class="filmProgress"></div>
    <button class="skipFilm" data-act="skip"><kbd>Enter</kbd> ${tr('Skip')} ${icon('go')}</button>
  </div>`
}
export function podium(race,record){
  const {track,player:me,difficulty}=race
  const field=race.order.map(e=>{
    const verdict=e.status==='eliminated'?tr('Out · L{n}',{n:e.outLap}):tr(e.status==='retired'?'Retired':e.status==='winner'?'Winner':'Racing')
    return `<li style="${colour(e.car)}" class="${e===me?'local':''}">
      <small>${e.place}</small><b>${e.car.number}</b><strong>${e===me?tr('You'):e.car.battleName}</strong><span>${verdict}</span>
    </li>`
  }).join('')
  return `<section class="battleResult">
    <div class="battleSummary">${badge}
      <p class="roundTitle">${track.name} &nbsp; / &nbsp; ${tr(difficulties[difficulty])}</p>
      <h2>${tr(headline(me))}</h2>
      <p class="battleReason"><b>${finished(me.place)}</b> &nbsp;·&nbsp; ${reasonText(me)}</p>
      <dl>
        <div><dt>${tr('Race time')}</dt><dd>${time(race.time)}</dd></div>
        <div><dt>${tr('Best lap')}</dt><dd>${Number.isFinite(me.bestLap)?time(me.bestLap):'—'}</dd></div>
        <div><dt>${tr('Top speed')}</dt><dd>${Math.round(me.topSpeed)} <small>km/h</small></dd></div>
        <div><dt>${tr('Contacts')}</dt><dd>${me.contacts}</dd></div>
      </dl>
      <div class="options">
        <button data-act="rematch" data-option><span>${icon('restart')}${tr('Rematch')}</span>${icon('go')}</button>
        <button data-act="replay" data-option><span>${icon('movie')}${tr('Watch replay')}</span>${icon('go')}</button>
        <button data-act="battle" data-option><span>${icon('battle')}${tr('Battle setup')}</span>${icon('go')}</button>
        <button data-act="home" data-option><span>${icon('home')}${tr('Main menu')}</span>${icon('go')}</button>
      </div>
    </div>
    <div class="battleStandings"><h3>${tr(race.over?'Final order':'Order at exit')}</h3>
      <ol>${field}</ol>
      <p>${me.car.battleName} &nbsp; / &nbsp; ${counted(record.runs,'start','starts')} &nbsp; / &nbsp; ${counted(record.wins,'win','wins')}</p>
    </div>
  </section>`
}
