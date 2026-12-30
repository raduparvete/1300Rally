import {tr} from './language.js'
import {arcade} from './arcade.js'
import {icon,wordmark} from './icons.js'

// The two ways to drive. The figures of Arcade come from the table that the
// car is fitted with, so this comparison cannot promise anything else.
export const drivingModes=[
  {id:'arcade',name:'Arcade',icon:'keys',device:'Playing with a keyboard? This is your best option.',aids:arcade,
    note:'The car turns in when you ask, and slides are easy to catch.'},
  {id:'simulation',name:'Simulation',icon:'pad',device:'Playing with a controller? This is your best option.',
    note:'You brake, balance and catch the car yourself.'}
]
const on=x=>x?'On':'Off'
const shown=value=>/\d/.test(value)?value:tr(value)
export const rowsOf=({aids:k})=>[
  ['ABS',on(k?.abs)],
  ['Traction control',on(k?.traction)],
  ['Stability control',on(k?.turnIn&&k.catching)],
  ['Steering help',on(k?.lock)],
  ['Grip',k?`+${Math.round(k.grip*100-100)}%`:'Realistic'],
  ['Damage',k?'Dents only':'Can end a run']
]
export const modeName=easy=>drivingModes[easy?0:1].name

// The first time the device in use decides, then the last choice.
export const startMode=(saved,device)=>drivingModes.some(m=>m.id===saved)?saved:device==='pad'?'simulation':'arcade'

export function modeScreen(){
  return `<section class="startLine driveChoice">
    <h1 aria-label="1300Rally">${wordmark}</h1>
    <h2 id="driveQuestion">${tr('How do you want to drive?')}</h2>
    <nav class="driveModes" aria-labelledby="driveQuestion">
      ${drivingModes.map(mode=>`<button data-act="mode:${mode.id}" data-option>
        <span class="modeBrief"><strong>${mode.name}</strong>
          <span class="modeDevice">${icon(mode.icon)}${tr(mode.device)}</span>
          <span class="modeNote">${tr(mode.note)}</span></span>
        <span class="modeAids">${rowsOf(mode).map(([name,value])=>
          `<span${value==='Off'?' class="without"':''}><span>${tr(name)}</span> <b>${shown(value)}</b></span>`).join(' ')}</span>
      </button>`).join('')}
    </nav>
  </section>`
}

export function drivingControl(easy=false){
  return `<button type="button" class="drivingChoice" data-act="mode" aria-pressed="${easy}" aria-keyshortcuts="D">
    ${icon('wheel')}<span>${tr('Driving')}</span><strong>${modeName(easy)}</strong><kbd>D</kbd>
  </button>`
}
export function showDriving(ui,easy){
  const button=ui.querySelector('.drivingChoice')
  button.setAttribute('aria-pressed',easy)
  button.querySelector('strong').textContent=modeName(easy)
}

// The same comparison as a table, for the controls page.
export function modeTable(){
  const [easy,real]=drivingModes.map(rowsOf)
  return `<table class="modeTable"><thead><tr><th>${tr('Driving')}</th>${drivingModes.map(m=>`<th>${m.name}</th>`).join('')}</tr></thead><tbody>
    <tr><td>${tr('Choose it if you play with')}</td><td>${tr('A keyboard')}</td><td>${tr('A controller')}</td></tr>
    ${easy.map(([name,value],i)=>`<tr><td>${tr(name)}</td><td>${shown(value)}</td><td>${shown(real[i][1])}</td></tr>`).join('')}
  </tbody></table>`
}
