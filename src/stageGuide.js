import {tr} from './language.js'
// The countdown and the full Controls page share the same bindings.
// Each action lists its primary keyboard key(s), then the standard pad.
const keys={
  gas:['W','RT'],brake:['S','LT'],steer:[['A','D'],'Left stick'],
  hand:['Space','A'],shift:[['Q','E'],['LB','RB']],camera:['C','X'],
  recover:['Backspace','Y'],restart:['R','View'],pause:['Esc','Menu']
}
const arrows={gas:'↑',brake:'↓',steer:['←','→']}
// Keys carry the names that are printed on them. The sticks have none.
const sticks=new Set(['Left stick','Right stick down','Left stick press','D-pad up','D-pad down','Right stick press'])
export const keyName=key=>sticks.has(key)?tr(key):key
export const controlRows=[
  ['Accelerate',keys.gas[0]+' / '+arrows.gas,keys.gas[1]],
  ['Brake · Hold for reverse in auto',keys.brake[0]+' / '+arrows.brake,keys.brake[1]],
  ['Steer',keys.steer[0].join(' ')+' / '+arrows.steer.join(' '),keys.steer[1]],
  ['Handbrake',...keys.hand],
  ['Shift down or up · Manual',...keys.shift.map(pair=>pair.join(' / '))],
  ['Switch view',keys.camera[0]+' · 1–4',keys.camera[1]],
  ['Look back · Hold','X','Right stick down'],
  ['Wipers · Auto, fast, off','V','Left stick press'],['Wash windscreen','J','D-pad up'],
  ['Rally lights','L','Right stick press'],['Beacon and siren · Miliția','N','D-pad down'],
  ['Recover to road · +5 s',...keys.recover],['Restart stage',...keys.restart],
  ['Pause',...keys.pause],['Sound / Fullscreen','M / F','—']
]

const navigation=[['camera','Camera'],['restart','Restart stage'],['recover','Recover','+5 s'],['pause','Pause']]
const battleNav=[['camera','Camera'],['restart','Restart battle'],['recover','Recover','2 s'],['pause','Pause']]
const driving=[['gas','Accelerate'],['brake','Brake'],['steer','Steer'],['hand','Handbrake']]
const manual=[...driving,['shift','Shift']]

export function guideMarkup(device,gears,battle=false){
  const gamepad=device==='pad'
  function hint([action,label,time]){
    const [keyboard,pad]=keys[action]
    const binding=gamepad?pad:device==='arrows'?(arrows[action]??keyboard):keyboard
    const buttons=Array.isArray(binding)?binding:[binding]
    const caps=buttons.map(key=>`<kbd${gamepad&&key.length===1?' class="padFace"':''}>${keyName(key)}</kbd>`).join('')
    return `<span>${caps}<span>${tr(label)}${time?` <b>${time}</b>`:''}</span></span>`
  }
  return `<div>${(battle?battleNav:navigation).map(hint).join('')}</div>
    <div>${(gears==='manual'?manual:driving).map(hint).join('')}</div>`
}

// The car can sit at the line while the player reads. Once moving, use
// simulation time and distance, so pause, replay and penalty time don't
// consume the hints. Only an actual stage restart can bring them back.
export class StageGuide {
  constructor(element){
    this.element=element
    this.visible=false
  }
  start(controls,settings,battle=false){
    if(battle!==this.battle)this.device=null
    this.battle=battle
    this.visible=true
    this.showBindings(controls,settings)
    this.element.setAttribute('aria-hidden','false')
  }
  showBindings(controls,settings){
    const {device}=controls,{transmission}=settings
    if(this.device===device&&this.transmission===transmission)return
    this.device=device
    this.transmission=transmission
    this.element.innerHTML=guideMarkup(device,transmission,this.battle)
  }
  update(vehicle,controls,settings){
    if(!this.visible)return
    if(vehicle.odometer>=20||(vehicle.odometer>=4&&vehicle.elapsed>=3)||vehicle.excursion||vehicle.retired){
      this.visible=false
      this.element.setAttribute('aria-hidden','true')
    }else this.showBindings(controls,settings)
  }
}
