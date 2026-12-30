import {battleTracks} from './tracks.js'
import {raceWeather} from '../forecast.js'
import {battleCars,battleDonor} from './cars.js'
import {BattleRace} from './race.js'
import {BattleTape} from './tape.js'
import {BattleHud} from './hud.js'
import {Pack} from './pack.js'
import {FieldAudio} from './sound.js'
import {GridLens} from './camera.js'
import {difficulties} from './classification.js'
import {battleKey,battleMenu,recordBattle,podium} from './menu.js'

export class BattleSession{
  constructor(view,store,get,donor,element){
    this.view=view
    this.store=store
    this.get=get
    const saved=get('battle.setup')
    const car=battleCars.find(c=>c.id===saved.car)??battleDonor(donor)??battleCars[0]
    const track=battleTracks.find(t=>t.id===saved.track)??battleTracks[0]
    const difficulty=Number.isInteger(saved.difficulty)&&difficulties[saved.difficulty]?saved.difficulty:1
    this.options={car,track,difficulty,dynamic:!!saved.dynamic,seed:Math.floor(Math.random()*4294967296)}
    this.hud=new BattleHud(element)
    this.pack=new Pack()
    this.sound=new FieldAudio()
    this.grid=new GridLens()
    this.result=new GridLens(true)
  }
  setup(){
    this.hud.clear()
    const {car,track,difficulty,dynamic}=this.options
    this.store('battle.setup',{car:car.id,track:track.id,difficulty,dynamic})
    return battleMenu(this.options,this.get(battleKey(this.options)),this.get('settings').driving==='arcade')
  }
  choose(type,arg){
    const value=Number(arg),{car,track,difficulty}=this.options
    const next={...this.options}
    if(type==='machine')next.car=battleCars[value]
    if(type==='choose')next.car=battleCars[(battleCars.indexOf(car)+value+battleCars.length)%battleCars.length]
    if(type==='circuit')next.track=battleTracks[value]
    if(type==='strength')next.difficulty=value
    if(type==='weather')next.dynamic=!next.dynamic
    if(next.car===car&&next.track===track&&next.difficulty===difficulty&&next.dynamic===this.options.dynamic)return false
    this.options=next
    return true
  }
  // Serialize asset uploads. Rapid left/right selections only prepare the
  // final grid, and Start waits for that exact set of chassis and scenery.
  preview(at=()=>{}){
    if(!this.loading){
      document.body.classList.add('gridBusy')
      this.loading=this.prepare(at).finally(()=>{
        document.body.classList.remove('gridBusy')
        this.loading=null
      })
    }
    return this.loading
  }
  async prepare(at){
    const view=this.view
    do{
      const pick=this.options
      if(this.ready?.car===pick.car&&this.ready.track===pick.track&&this.ready.dynamic===pick.dynamic&&this.race?.preview&&this.pack.view===view)return
      this.pack.detach()
      await view.setCar(pick.car)
      if(this.options!==pick)continue
      await view.race(pick.track,raceWeather(pick.track,pick.dynamic),at)
      if(this.options!==pick)continue
      const race=this.create(pick,true)
      await this.pack.prepare(race)
      if(this.options!==pick)continue
      this.pack.bind(view,race)
      await view.warm()
      if(this.options!==pick)continue
      this.race=race
      this.ready=pick
      this.grid.age=0
      this.draw(0)
      return
    }while(true)
  }
  create(pick,preview=false){
    return new BattleRace({...pick,preview,course:this.view.world.course,climate:this.view.climate})
  }
  draw(dt,finished=false){
    const lens=finished?this.result:this.grid
    lens.advance(dt)
    const v=this.race.player.vehicle
    if(!finished){
      for(const entry of this.race.entries)entry.vehicle.wiper.step(dt,0)
    }
    this.view.draw(v,2,dt,0,lens)
  }
  start(){
    this.tape=new BattleTape()
    this.scorecard=null
    this.race=this.create(this.options)
    this.pack.bind(this.view,this.race)
    this.race.player.vehicle.countdown=3
    this.hud.start(this.race)
    return this.race.player.vehicle
  }
  score(){
    if(!this.scorecard){
      const key=battleKey(this.options)
      const result=recordBattle(this.race,this.get(key))
      this.store(key,result)
      this.scorecard=result
    }
    this.draw(0,true)
    return podium(this.race,this.scorecard)
  }
  dispose(){
    this.sound.dispose()
    this.pack.dispose()
    this.hud.clear()
  }
}
