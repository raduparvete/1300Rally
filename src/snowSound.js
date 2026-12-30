// How a winter road sounds under a tyre. The shares of snow, slush, ice and
// bare ground are the ones that decide the grip, so a black patch goes quiet
// under the wheel that finds it.
const sat=x=>Math.min(1,Math.max(0,x))
const stoneSize={cobbles:.0092,setts:.0046}

// What a tyre still touches of the road below. Snow lies between the stones
// and damps them, but a thin layer lets the larger ones through.
const throughSnow=c=>sat(c.stones/stoneSize[c.kind])*(c.bare+.4*(1-c.bare))
export const isPaved=c=>c.kind in stoneSize

// Levels for one wheel. `drive` carries its load, speed and contact.
export function winterRoll(c,drive,speed,rough,studs){
  const fast=sat(speed/95),stone=isPaved(c)?drive*throughSnow(c):0
  const hard=c.kind==='gravel'?0:c.bare
  return {
    cobble:c.kind==='cobbles'?stone*(.27+.13*rough+.07*fast):0,
    setts:c.kind==='setts'?stone*(.19+.09*rough+.05*fast):0,
    // Packed snow creaks under load. Powder only hisses, more as it deepens.
    crunch:drive*(c.packed*(.14+.055*rough)+.04*c.loose+.03*c.ice),
    powder:drive*c.loose*(.045+.17*fast)*(.5+.5*sat(c.depth/.08)),
    slush:drive*c.slush*(.17+.43*fast),
    studStone:studs?drive*hard*(.17+.13*fast):0,
    studIce:studs?drive*(c.ice+.36*c.packed)*(.13+.08*fast):0
  }
}

// The take behind each level, how its rate follows speed, and whether it is
// heard through the arch liner or straight off the hub, as studs are. The
// coarse stone of a mountain road comes from tyreSound.js.
const rolling={
  cobble:['cobble',.8,.3],setts:['setts',.8,.32],crunch:['snowRoll',.76,.36],powder:['powder',.82,.3],
  slush:['slush',.8,.32],studStone:['studStone',.8,.3,true],studIce:['studIce',.76,.34,true],
  scree:['scree',.68,.42]
}

// One wheel's winter voices. Nothing opens until its surface is first heard,
// so the other stages carry no extra sources.
export function winterWheel(sound,i){
  const space=sound.space,tread=space?.treads?.[i]??space?.wheels?.[i]??sound.roadBus
  const voices={}
  return function update(patch,gain,speed,stretch,move){
    for(const name in rolling){
      const [take,base,rise,hub]=rolling[name],bank=sound.takes[take]
      if(!bank){
        // The next stage has no snow and its recordings are gone.
        voices[name]?.stop?.()
        delete voices[name]
        continue
      }
      const level=(patch[name]||0)*gain
      if(level<1e-4&&!voices[name]?.sounding)continue
      const {buffer}=bank[i%bank.length]
      const voice=voices[name]??=sound.loop(buffer,hub?space?.wheels?.[i]??tread:tread,now(sound),buffer.duration*((.157+i*.281)%1))
      move(voice,level<1e-4?0:level,(base+rise*sat(speed/115))*stretch,.034)
    }
  }
}

// Ploughing along a bank: the bumper and sill push snow on the side it lies.
export function snowPlough(sound){
  const voices=[]
  return function update(v,inside,move){
    const force=sat(v.plough||0),bank=sound.takes.plough
    if(!bank){
      for(const voice of voices)voice?.stop?.()
      voices.length=0
      return
    }
    for(let i=0;i<2;i++){
      const level=(v.ploughSide>0)===!!i&&force>.015?Math.sqrt(force)*(inside?.5:.44):0
      if(!level&&!voices[i]?.sounding)continue
      const {buffer}=bank[i%bank.length]
      voices[i]??=sound.loop(buffer,sound.space?.wheels?.[i*2]??sound.roadBus,now(sound),buffer.duration*(.2+.4*i))
      move(voices[i],level,.8+.34*sat(v.speed/70),level?.019:.06)
    }
  }
}
export const now=sound=>sound.renderTime??sound.ctx?.currentTime??0

// A sliding tyre. It planes across packed snow, scours loose snow and is all
// but silent on ice. Rubber is only heard on what lies bare.
export function winterSlide(c,power,wet){
  const gravel=c.kind==='gravel',hard=gravel?0:c.bare
  return {
    hard,stones:gravel?c.bare:0,mud:c.mud,
    wet:power*(hard*wet*.54+.42*c.slush),
    snow:power*(.46*c.packed+.52*c.loose+.17*c.slush),
    ice:power*.36*c.ice
  }
}
