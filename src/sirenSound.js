import {beaconOn} from './beacon.js'

// The loudspeaker between the blue lamps. It stands outside: the crew hear it
// through the roof, a tripod by the road hears it come and go with the car.
export class SirenSound{
  update(s,set,v,cam,field){
    const take=s.takes?.siren?.[0]
    if(!take||!beaconOn(v)){this.rest(s,set);return}
    const now=s.renderTime??s.ctx.currentTime
    if(!this.voice){
      this.skin??=s.filter('lowpass',9000,.5)
      this.skin.connect(s.roadBus)
      // The wail starts at the bottom when the key is pressed. A replay that
      // begins later joins it where the clock of the car says.
      const since=v.wiper?.clock??0,length=take.buffer.duration
      this.voice=s.loop(take.buffer,this.skin,now,length?since%length:0)
    }
    const inside=cam===0
    set(this.skin.frequency,inside?1500+5200*(field.opening||0):9000,.06)
    set(this.voice.rate,field.source,.03)
    // The horn points ahead, so it is loudest in front of the car.
    set(this.voice.gain,inside?.17+.08*(field.opening||0):cam===1?.13:.1*(1+.4*(field.front||0)),.045)
  }
  rest(s,set){
    if(!this.voice)return
    const now=s.renderTime??s.ctx.currentTime
    set(this.voice.gain,0,.03)
    this.voice.stop(now+.2)
    this.voice=null
  }
}
