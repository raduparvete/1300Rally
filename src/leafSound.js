import {leafCover} from './world/poiana/sites.js'
import {now} from './snowSound.js'
const sat=x=>Math.min(1,Math.max(0,x))

// Dry leaves sucked up behind the car: one voice under each flank. Only the
// stage that has them loads their recording.
export function leafRush(sound){
  const voices=[]
  return function update(v,inside,move){
    const bank=v.track.id==='poiana'?sound.takes.litter:null
    if(!bank){
      for(const voice of voices)voice?.stop?.()
      voices.length=0
      return
    }
    const wet=sat(v.wetness??v.climate?.wetness??0),draught=sat((v.speed-16)/84)**1.3
    const lying=sat(leafCover(Math.max(0,v.s)).thick)*(1-.85*wet)*(v.excursion?0:1)
    const level=lying*draught*(inside?.1:.2)
    for(let i=0;i<2;i++){
      if(!level&&!voices[i]?.sounding)continue
      const {buffer}=bank[i%bank.length]
      voices[i]??=sound.loop(buffer,sound.space?.wheels?.[i*2+1]??sound.roadBus,now(sound),buffer.duration*(.13+.47*i))
      move(voices[i],level,.84+.3*sat(v.speed/110),.12)
    }
  }
}
