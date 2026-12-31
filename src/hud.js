import {tr,decimal} from './language.js'
import {warning} from './damage.js'
import {time,difference} from './timing.js'
import {clamp,paceNotes} from './stages.js'
import {waterCall} from './hydrology.js'
import {stageNumber} from './itinerary.js'
const $=id=>document.getElementById(id)
export function setText(el,txt){if(el.textContent!==String(txt))el.textContent=txt}
let last='',until=0
const washShown=new WeakSet()
export function washHint(wiper,device){
  if(wiper.cleared<.21||wiper.washes||washShown.has(wiper)||performance.now()<until)return
  washShown.add(wiper)
  feedback((device==='pad'?'D-pad ↑':'J')+'   ·   '+tr('Wash windscreen'),3.3)
}
export function feedback(str,secs=1.6){
  setText($('feedback'),str);until=performance.now()+secs*1000
}
function noteHTML(n,water) {
  const d=n.hairpin?'M8 36V15C8 2 31 2 31 15V31m-8-7 8 8 8-8':n.severity<=3?
    'M8 36V19Q8 11 16 11H36m-9-8 9 8-9 8':'M9 36V28Q9 22 15 17L31 5M19 4h13v13'
  const color=['','#ff6751','#ff9055','#ffbd2c','#fce96f','#8adb7f','#58ddbd'][n.severity]
  const change=n.modifier?`<span class="bendChange">${tr(n.modifier)}</span>`:''
  const hazard=water?`<span class="bendChange waterCall">${tr('Water')}</span>`:''
  return `<div class="note" style="--note:${color}"><svg viewBox="0 0 42 42" style="transform:scaleX(${n.dir==='right'?1:-1})"><path d="${d}" stroke="currentColor" fill="none" stroke-width="5" stroke-linejoin="round"/></svg><b>${n.severity}</b>${change}${hazard}<small></small></div>`
}
export function showHUD(v,index,pb){
  $('routelabel').innerHTML=`<span>${stageNumber(index)}</span> ${v.track.name}`
  setText($('timingSub'),pb?tr('Best')+'  '+time(pb.time):stageNumber(index)+'   /   '+decimal((v.track.length/1000).toFixed(2))+' km')
  $('progress').querySelectorAll('i').forEach((el,i)=>el.style.left=v.track.splits[i]*100/v.track.length+'%')
  feedback('');last='x';drawHUD(v)
}
export function drawHUD(v,reference=null){
  const delta=$('comparison')
  const active=reference&&v.s>1
  delta.hidden=!active
  if(active){
    const gap=reference.delta(v.s,v.time)
    const direction=Math.abs(gap)<.005?0:Math.sign(gap)
    setText($('gap'),difference(gap,2))
    setText($('standing'),tr(direction===0?'Level':direction===1?'Behind':'Ahead'))
    delta.className=direction===0?'':direction===1?'slower':'faster'
    delta.lastElementChild.style.transform='scaleX('+clamp(gap*.5,-1,1)+')'
  }
  setText($('timer'),time(v.time));setText($('speed'),Math.round(v.speed))
  setText($('mechanical'),tr(warning(v.condition)))
  const transfer=$('driveMode')
  if(transfer){
    transfer.hidden=v.spec.driven!=='4x4'
    if(!transfer.hidden){
      setText(transfer,v.drive.coupled?'4×4':v.spec.centreDiff?tr('FWD'):'4×2')
      transfer.className=v.drive.coupled?'locked':''
    }
  }
  setText($('gear'),v.gear===-1?'R':v.spec.electric?'D':v.gear)
  $('bar').style.transform='scaleX('+Math.max(0,v.s/v.track.length)+')'
  const rev=v.rpm/v.spec.redline
  const t=$('tach').firstElementChild
  t.style.width=Math.min(100,rev*100)+'%';t.style.backgroundColor=rev>.89?'#ff513c':'var(--gold)'
  const notes=paceNotes(v.track,v.s,Math.max(0,v.u))
  const water=notes.map(n=>{
    const sheet=waterCall(v.track,n,v.climate.wetness,v.climate)
    return sheet&&v.s<=sheet[0]+sheet[2]
  })
  const key=notes.map((n,i)=>n.s+(water[i]?'w':'')).join('/')
  if(last!==key){
    last=key;$('pace').innerHTML=notes.map((n,i)=>noteHTML(n,water[i])).join('')
  }
  notes.forEach((n,i)=>setText($('pace').children[i].lastElementChild, v.s>=n.s-4?tr('Now'):Math.ceil((n.s-v.s)/5)*5+' m'))
  if(performance.now()>until)setText($('feedback'),'')
}
