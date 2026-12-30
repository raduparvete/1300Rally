import {tr} from '../language.js'
import {ReplaySession} from '../replayMenu.js'
import {ticksPerSecond as hz} from '../replay.js'
import {FieldAudio} from './sound.js'
import {colour,paintNumber} from './menu.js'

const caption=({index,car})=>'#'+car.number+' '+car.battleName+(index===0?' · You':'')

export class BattleReplay extends ReplaySession{
  constructor(session,audio,settings,toast,origin,selected,refresh){
    super(session.tape.reel(),session.view,audio,settings,toast,origin,selected)
    this.session=session
    this.ink=this.view.world.paths.capture()
    this.fieldAudio=new FieldAudio()
    this.refresh=refresh
  }
  driverPicker(){
    const t=this.tape
    return `<nav class="followBattle" aria-label="${tr('Replay driver')}">
      <div class="battlePaint">
        ${t.entries.map(e=>{
          const {index,car}=e
          const expired=e.outAt!=null&&(e.outAt+1.55)*hz<=t.start
          return `<button data-act="tape:seat-${index}" aria-pressed="${index===t.seat}"
            title="${caption(e)}" aria-label="${tr('Follow {car}',{car:caption(e)})}" ${expired?'disabled':''}
            style="${colour(car)}">${paintNumber(car)}</button>`
        }).join('')}
      </div>
      <div class="driverReadout"><kbd>Q</kbd><b></b><kbd>E</kbd></div>
    </nav>`
  }
  bind(ui){
    this.picker=ui.querySelector('.followBattle')
    this.readout=this.picker.querySelector('b')
    super.bind(ui)
  }
  updateTime(){
    super.updateTime()
    if(!this.readout)return
    const e=this.reader.field.player
    const action=e.status==='winner'?tr('Winner'):e.status==='eliminated'?tr('Out'):e.status==='retired'?tr('Retired'):tr('P{n}',{n:e.place})
    const label=caption(e)+' · '+action
    if(this.readout.textContent!==label)this.readout.textContent=label
  }
  key(code,shift){
    if(this.closing)return
    if(this.desk)return super.key(code,shift)
    const size=this.tape.entries.length
    if(code==='KeyQ'||code==='KeyE'||code==='BracketLeft'||code==='BracketRight'){
      const direction=code==='KeyE'||code==='BracketRight'?1:-1
      const start=this.request?.seat??this.tape.seat
      for(let i=1;i<=size;i++){
        const seat=(start+direction*i+size)%size
        const exit=this.tape.entries[seat].outAt
        if(exit==null||(exit+1.55)*hz>this.tape.start)return this.follow(seat)
      }
    }
    if(code.startsWith('seat-'))return this.follow(Number(code.slice(5)))
    if(!this.loading)return super.key(code,shift)
  }
  jump(index){
    const moment=this.moments[index]
    if(moment&&moment.seat!==this.tape.seat)return this.follow(moment.seat,moment)
    return super.jump(index)
  }
  follow(seat,moment){
    if(!this.tape.entries[seat]||seat===this.tape.seat&&!this.loading)return
    this.request={seat,moment}
    if(!this.loading){
      this.stopSound()
      this.picker?.setAttribute('aria-busy','true')
      this.loading=this.switchCar().catch(async error=>{
        console.warn('Replay driver unavailable',error)
        if(this.closing)return
        await this.mount(this.reader.field)
        this.toast(tr('Could not load this car'))
        this.seek=true
      }).finally(()=>{
        this.request=this.loading=null
        this.picker?.removeAttribute('aria-busy')
        if(!this.closing)this.refresh()
      })
    }
    return this.loading
  }
  async mount(field){
    const {view,session}=this
    const car=field.player.car
    await session.pack.prepare(field)
    session.pack.detach()
    if(view.car!==car){
      await view.setCar(car)
      // Use the existing weather and scenery, including the circuit's
      // physical obstacle map. Only exchange the high-detail subject.
      await view.race(session.race.track,view.climate)
    }
    session.pack.bind(view,field)
  }
  async switchCar(){
    const original=this.tape
    do{
      const current=this.request
      const tape=original.battle.reel(current.seat)
      if(tape.available<=0)return
      const reader=tape.reader()
      // Visit the approach to a car's exit when following it from a
      // later lap. A paused moment pin always means the exact hit tick.
      const position=this.position>tape.tick?Math.max(tape.start,tape.tick-hz*6):this.position
      const car=reader.atTick(position)
      await this.mount(reader.field)
      if(this.closing)return
      if(current!==this.request)continue
      this.tape=tape
      this.reader=reader
      this.moments=tape.moments.select(tape.start,tape.tick)
      this.director=this.view.director(tape)
      this._vehicle=car
      this.tick=Math.round(position)
      this.goto(position)
      if(current.moment){
        const index=this.moments.indexOf(current.moment)
        if(index!==-1)super.jump(index)
        else this.goto(current.moment.tick)
      }
      return
    }while(true)
  }
  draw(dt){
    if(!this.closing&&!this.loading)super.draw(dt)
  }
  async close(){
    this.closing=true
    super.close()
    await this.loading
    await this.mount(this.session.race)
    this.view.world.paths.restore(this.ink)
    this.restoreChase()
    this.view.budget.step=this.quality
    this.view.budget.restart()
  }
}
