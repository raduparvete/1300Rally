import {tr,decimal} from './language.js'
import {flag,icon} from './icons.js'
import {clamp} from './stages.js'
import {time} from './timing.js'
import {views,insideMode} from './drivingViews.js'
import {stageNumber} from './itinerary.js'
import {activeMoment,replayReader,ticksPerSecond} from './replay.js'
import {saveFrame} from './photo.js'
import {ClipDesk} from './clipDesk.js'
import {saveChase} from './chaseClearance.js'
import {momentText} from './momentText.js'

const cameras=[...views,'Director']
const rates=[.25,.5,1,1.5,2]
const director=cameras.length-1
const seekDistance=5*ticksPerSecond
const number=t=>time(t/ticksPerSecond).slice(0,-1)
const button=(code,art,title)=>`<button data-act="tape:${code}" title="${tr(title)}" aria-label="${tr(title)}">${icon(art)}</button>`

export function replayFooter(){
  return `<aside>
    <button class="hint" data-act="back"><kbd>Esc</kbd> ${tr('Back')}</button>
    <span class="hint"><kbd>Space</kbd> ${tr('Play / pause')}</span>
    <span class="hint"><kbd>Shift</kbd> + <kbd>←</kbd><kbd>→</kbd> ${tr('Frame')}</span>
  </aside><aside>
    <span class="hint"><kbd>↑</kbd><kbd>↓</kbd> ${tr('Speed')}</span>
    <button class="hint" data-act="tape:KeyC"><kbd>C</kbd> ${tr('Camera')}</button>
    <button class="hint" data-act="tape:KeyH"><kbd>H</kbd> ${tr('Hide')}</button>
    <button class="hint" data-act="tape:KeyK"><kbd>K</kbd> ${tr('Photo')}</button>
    <button class="hint" data-act="tape:KeyV"><kbd>V</kbd> ${tr('Save clip')}</button>
  </aside>`
}

function markers(tape){
  const marks=[]
  const track=tape.chapters[0].state.track
  if(tape.battle){
    const crossings=tape.entries[tape.seat].crossings
    for(let i=1;i<crossings.length;i++){
      const tick=Math.round(crossings[i]*ticksPerSecond)
      if(tick>tape.start&&tick<=tape.tick)marks.push([tick,tr('Lap')+' '+i])
    }
  }else for(const [index,s] of track.splits.entries()){
    const mark=tape.trace.find(p=>p.s>=s)
    if(mark&&mark.tick>tape.start)marks.push([mark.tick,tr('Split {n}',{n:index+1})])
  }
  if(tape.resultTick>tape.start)marks.push([tape.resultTick,tr(tape.retired?'Retirement':'Finish')])
  for(const tick of tape.cuts)if(tick>tape.start)marks.push([tick,tr('Recovery'),true])
  return marks.map(([tick,label,recovered])=>{
    const f=100*(tick-tape.start)/(tape.tick-tape.start)
    return `<i class="${recovered?'recovered':'sector'}" title="${label}" style="left:${f}%"></i>`
  }).join('')
}

function momentPins({moments,tape}){
  return moments.map(({label,tick},i)=>{
    const f=100*(tick-tape.start)/(tape.tick-tape.start)
    const text=tr('{moment} at {time}',{moment:momentText(label),time:number(tick)})
    return `<button data-act="tape:moment-${i}" class="momentPin" style="left:${f}%" aria-label="${text}"
      data-edge="${f<18?'start':f>82?'end':'middle'}"></button>`
  }).join('')
}
function momentControls(moments){
  if(!moments.length)return ''
  return `<div class="momentControls">
    <button data-act="tape:KeyJ" aria-label="${tr('Previous moment (J)')}" title="${tr('Previous moment (J)')}">${icon('left')}<kbd>J</kbd></button>
    <span>${tr('Moments')}</span>
    <button data-act="tape:KeyL" aria-label="${tr('Next moment (L)')}" title="${tr('Next moment (L)')}"><kbd>L</kbd>${icon('right')}</button>
  </div>`
}

export function replayScreen(session,stageIndex){
  const {tape,vehicle}=session
  return `<section class="replay">
    <div class="replayHeader">
      <h2>${tr('Replay')}</h2>
      <p>${flag} ${tape.battle?tr('Rally battle'):stageNumber(stageIndex)} · ${vehicle.track.name}</p>
      <span class="replaySpeed"></span>
      <span class="momentLabel"></span>
    </div>
    ${session.driverPicker?.()??''}
    <div class="transport">
      <div class="scrub">
        <div class="scrubLine">${markers(tape)}</div>
        <input aria-label="${tr('Replay position')}" type="range" min="${tape.start}" max="${tape.tick}" value="${session.tick}" step="1">
        ${momentPins(session)}
      </div>
      <div class="playback">
        ${button('KeyR','restart','Restart replay (R)')}
        ${button('ArrowLeft','minusFive','Back five seconds (←)')}
        <button data-act="tape:Space" class="runTape"></button>
        ${button('ArrowRight','plusFive','Forward five seconds (→)')}
        <span class="replayTime"><b></b> / ${number(tape.tick)}</span>
        ${momentControls(session.moments)}
        <button data-act="tape:rate" class="rate" title="${tr('Change playback speed (↑ ↓)')}"></button>
        <button data-act="tape:KeyC" class="switchLens" title="${tr('Change camera (C or 1–5)')}">${icon('movie')} <b></b></button>
        <button class="gold" data-act="photo" title="${tr('Open photo mode (O)')}"><span>${icon('camera')} ${tr('Photo mode')}</span></button>
      </div>
    </div>
  </section>`
}

// A session owns its reader. Neither stepping through the tape nor closing a
// photo taken from it can write into the stage being timed.
export class ReplaySession{
  constructor(tape,view,audio,settings,toast,origin,selected){
    this.origin=origin
    this.selected=selected
    this.tape=tape
    this.moments=tape.moments.select(tape.start,tape.tick)
    this.target=-1
    this.view=view
    this.settings=settings
    this.toast=toast
    this.audio=audio
    this.reader=replayReader(tape)
    this.director=view.director(tape)
    if(!tape.battle)this.ink=view.world?.paths?.capture?.()
    this.restoreChase=saveChase(view)
    this.quality=view.budget.step
    this.index=director
    this.rateIndex=rates.indexOf(1)
    this.playing=true
    this.position=this.tick=origin==='pause'?Math.max(tape.start,tape.tick-15*ticksPerSecond):tape.start
    this._vehicle=this.reader.atTick(this.tick)
    this.seek=true
  }
  get vehicle(){return this._vehicle}
  get rate(){return rates[this.rateIndex]}
  bind(ui){
    this.slider=ui.querySelector('.scrub input')
    this.progress=ui.querySelector('.scrubLine')
    this.shown=ui.querySelector('.replayTime b')
    this.camera=ui.querySelector('.switchLens b')
    this.play=ui.querySelector('.runTape')
    this.speed=ui.querySelector('.replaySpeed')
    this.label=ui.querySelector('.momentLabel')
    this.pins=ui.querySelectorAll('.momentPin')
    this.current=-1
    this.speedButton=ui.querySelector('.rate')
    this.slider.addEventListener('pointerdown',()=>this.pause())
    this.slider.addEventListener('input',()=>{
      this.pause()
      this.goto(Number(this.slider.value))
    })
    this.dirty=true
    this.update()
  }
  update(){
    if(!this.play)return
    this.play.innerHTML=icon(this.playing?'pause':'play')
    this.play.title=tr(this.playing?'Pause replay (Space)':'Play replay (Space)')
    this.play.setAttribute('aria-label',this.play.title)
    this.camera.textContent=tr(cameras[this.index])
    this.speedButton.textContent=decimal(this.rate)+'×'
    this.speedButton.setAttribute('aria-label',tr('Playback speed {n}×',{n:decimal(this.rate)}))
    this.updateTime()
  }
  updateTime(){
    if(!this.play)return
    const t=this.tick,v=this.vehicle
    this.slider.value=t
    this.shown.textContent=number(t)
    this.slider.setAttribute('aria-valuetext',number(t))
    this.progress.style.setProperty('--played',(t-this.tape.start)*100/(this.tape.tick-this.tape.start)+'%')
    const race=this.reader.source
    const location=this.tape.battle?tr('Lap')+' '+race.lap+' / '+race.lastLap:
      t>=this.tape.resultTick?tr(this.tape.retired?'Retired':'Finish'):Math.round(v.s)+' m'
    const reading=Math.round(v.speed)+' km/h  ·  '+(v.gear===-1?'R':v.gear)+'  ·  '+location
    if(this.speed.textContent!==reading)this.speed.textContent=reading
    // Close shunts can fall inside one label's linger time. At each pin
    // show the corresponding event even if the previous one is still hot.
    const i=activeMoment(this.moments,t)
    if(i!==this.current){
      this.pins[this.current]?.removeAttribute('aria-current')
      this.pins[i]?.setAttribute('aria-current','true')
      this.label.textContent=momentText(this.moments[i]?.label||'')
      this.current=i
    }
  }
  stopSound(){
    this.audio.stop()
    this.fieldAudio?.dispose()
  }
  pause(){
    if(!this.playing)return
    this.playing=false
    this.dirty=true
    this.stopSound()
    this.update()
  }
  goto(position){
    this.target=-1
    this.position=clamp(Math.round(position),this.tape.start,this.tape.tick)
    this.seek=true
    this.stopSound()
  }
  jump(index){
    const m=this.moments[index]
    if(!m)return
    // At playback speed show the approach, staying on this side of a
    // recovery. In a paused session select the exact simulation step.
    const start=this.tape.cuts.findLast(t=>t<=m.tick)??this.tape.start
    this.goto(this.playing?Math.max(start,m.tick-1.5*ticksPerSecond):m.tick)
    this.target=index
  }
  cycle(direction){
    const a=this.moments,n=a.length
    if(!n)return
    const t=Math.round(this.position),active=a[this.target]
    // Repeated presses during the approach advance to a different event.
    if(active&&t<=active.tick+1.4*ticksPerSecond)return this.jump((this.target+n+direction)%n)
    const i=direction>0?a.findIndex(m=>m.tick>t):a.findLastIndex(m=>m.tick<t)
    this.jump(i>=0?i:(direction>0?0:n-1))
  }
  key(code,shift=false){
    const t=this.tape
    if(this.desk)return this.desk.key(code)
    if(code==='KeyV'){
      this.pause()
      this.draw(0)
      this.desk=new ClipDesk(this)
      return
    }
    if(code==='KeyH')document.body.classList.toggle('noFrame')
    else if(code==='KeyJ'||code==='KeyL')this.cycle(code==='KeyJ'?-1:1)
    else if(code.startsWith('moment-'))this.jump(Number(code.slice(7)))
    else if(code==='KeyK')this.capture=true
    else if(code==='KeyR'||code==='Home'||code==='End'){
      if(code==='KeyR')this.playing=true
      this.goto(code==='End'?t.tick:t.start)
    }else if(code==='Space'||code==='Enter'){
      if(this.playing){this.pause();return}
      if(this.position>=t.tick)this.goto(t.start)
      this.audio.unlock()
      this.playing=true
    }else if(code==='ArrowLeft'||code==='ArrowRight'){
      if(shift)this.pause()
      const amount=shift?1:seekDistance
      this.goto(this.position+(code==='ArrowLeft'?-amount:amount))
    }else if(code==='ArrowUp'||code==='ArrowDown'||code==='rate'){
      const index=this.rateIndex
      this.rateIndex=code==='rate'?(index+1)%rates.length:clamp(index+(code==='ArrowUp'?1:-1),0,rates.length-1)
    }else if(code==='KeyC'||/^Digit[1-5]$/.test(code)){
      this.index=code==='KeyC'?(this.index+1)%cameras.length:+code.at(-1)-1
      this.view.chaseHeading=null
      this.dirty=true
    }else return
    this.update()
  }
  draw(dt){
    if(this.desk?.working)return
    if(!this.playing&&!this.seek&&!this.dirty&&!this.capture&&!this.settle)return
    const t=this.tape
    if(this.playing&&!this.seek)this.position=Math.min(t.tick,this.position+dt*ticksPerSecond*this.rate)
    const previous=this.tick
    this.tick=Math.round(this.position)
    const change=this.tick-previous
    const cut=this.seek||t.cuts.some(at=>at>previous&&at<=this.tick)
    if(cut){
      this.stopSound()
      this.view.preroll(t,this.tick,this.reader)
    }
    const v=this._vehicle=change||cut?this.reader.atTick(this.tick):this.vehicle
    if(this.position>=t.tick)this.pause()
    // After a cut, fill one nine-sample temporal cycle on the still pose.
    // The car, spray, shutter and replay clock all stay on the same step.
    if(this.playing||this.view.quality!=='high'||this.view.aa?.temporal===false)this.settle=0
    else if(cut||this.dirty)this.settle=9
    if(!change&&!this.dirty&&!this.capture&&!cut&&!this.settle)return
    if(this.settle)this.settle--
    const {mode,shot}=this.index===director?this.director.at(this.tick):{mode:this.index}
    if(this.previousShot!==shot||this.dirty)this.view.frame=0
    this.previousShot=shot
    this.reader.present?.(this.view)
    this.view.draw(v,mode,cut?0:change/ticksPerSecond,this.settings.shake,shot,this.playing?dt:0)
    this.seek=this.dirty=false
    if(this.playing){
      const inside=v.excursion?2:insideMode(mode),mic=v.excursion?null:shot?.mic
      this.audio.update(v,this.view.car.sound,inside,mic,this.rate,this.view)
      this.fieldAudio?.update(this.audio,this.view,inside===0,this.rate,mic)
    }
    this.updateTime()
    if(this.capture&&!this.settle){
      this.capture=false
      saveFrame(this.view.r.domElement,v.track.name+' '+Math.round(v.s)+'m Replay',
        ok=>this.toast(tr(ok?'Photo captured':'Capture unavailable')))
    }
  }
  close(){
    this.desk?.close()
    this.pause()
    document.body.classList.remove('noFrame')
    if(!this.tape.battle){
      const {retired,tick,resultTick}=this.tape
      this.view.preroll(this.tape,retired?tick:resultTick??tick)
      if(this.ink)this.view.world.paths.restore(this.ink)
    }
    this.restoreChase()
    this.view.budget.step=this.quality
    this.view.budget.restart()
  }
}
