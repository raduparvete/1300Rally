import {waterSound} from './world/cindrel.js'
import {cascadeSound} from './world/torrent.js'
import {gateClips} from './loadBaySound.js'
import {electricDrive} from './electricSound.js'
import {powertrain} from './engineSound.js'
import {modelledPowertrain} from './motorSound.js'
import {passingSound} from './passingSound.js'
import {cabinRecoil} from './cabinRecoil.js'
import {powerEvents} from './powerSound.js'
import {tyreVoices} from './surfaceSound.js'
import {cabinAir} from './cabinSound.js'
import {landscape,detailSound,thunderSound} from './soundscape.js'
import {underbodyMix} from './underbodySound.js'

export function loadVoices(sound,clips){
  const takes=sound.takes
  const start=sound.ctx.currentTime+.019
  let electric
  const motor=sound.modelled?modelledPowertrain(sound):powertrain(sound,clips,start)
  const surface=tyreVoices(sound,clips,start)
  const route=pan=>{
    if(!sound.ctx.createStereoPanner)return sound.weatherBus
    const f=sound.ctx.createStereoPanner()
    f.pan.value=pan;f.connect(sound.weatherBus)
    return f
  }
  // The roof pair starts on one audio sample. Weather bypasses the vehicle
  // compressor, engine modulation, wheel speed and camera Doppler.
  const pair=(name,pan,a,b=a,offset=0)=>[-1,1].map((side,i)=>
    sound.loop(takes?.[name]?.[i].buffer??(i?b:a),route(side*pan),start,takes?.[name]?0:i*offset))
  const rain=pair('rain',1,clips.rain,clips.rainR)
  const outer=pair('outer',.8,clips.rainOuter,clips.rainOuter,3.825)
  const air=cabinAir(sound,clips,start,route)
  const stream=pair('stream',.91,clips.brook,clips.brook,3.101)
  const falls=pair('falls',.91,clips.cascade,clips.cascade,3.892)
  const outside=takes&&landscape(sound,route)
  const details=takes&&detailSound(sound)
  const thunder=takes&&thunderSound(sound)
  const passing=sound.modelled&&sound.space?passingSound(sound,takes?.wind?.[1].buffer??clips.air,start):null
  return {
    clips,motor,engine:motor.engine,gate:gateClips(clips),surface,jounce:details?.jounce,
    underbody:takes?.flint&&underbodyMix(sound),
    recoil:takes?.bodyFlex&&cabinRecoil(sound),
    pedal:takes?.draw&&powerEvents(sound),
    drive(set,v,crank,load,cam,shift,mic,field,profile,open,startFade,view){
      passing?.(set,v,cam===0,cam,mic,field,view,sound.renderTime??sound.ctx.currentTime)
      if(profile.electric){
        electric??=electricDrive(sound)
        electric.drive(set,v,load,cam,field)
      }else{
        electric?.rest(set)
        motor.drive(set,v,crank,load,cam,shift,field,profile,startFade)
      }
      surface.drive(set,v,cam,mic,field)
      const interior=cam===0,hood=cam===1
      const listener=mic?.listener,ear=listener||v
      const speed=mic?0:Math.min(v.speed/125,1)
      const shower=Math.sqrt(v.climate?.rain||0)
      outside?.(set,ear,interior,v.wiper?.clock??v.elapsed,shower,speed)
      details?.update(v,cam,mic,load,profile)
      thunder?.(v,interior,mic)
      for(let i=0;i<2;i++){
        const cover=1-(ear.cover||0)*(i?.92:.72)
        set(rain[i].gain,cover*shower*(mic?0:interior?.126:hood?.075:.039),.097)
        set(outer[i].gain,cover*shower*(interior?.102:hood?.154:.163),.141)
      }
      air.drive(set,v,cam,mic,speed,open,field)
      const {left,right}=waterSound(ear)
      const waterLevel=(interior?.174:hood?.33:.38)*(1-.26*speed)
      set(stream[0].gain,left*waterLevel,.075)
      set(stream[1].gain,right*waterLevel,.075)
      const fall=cascadeSound(ear)
      const wash=(interior?.222:hood?.428:.51)*(1-.14*speed)
      set(falls[0].gain,fall.left*wash,.103)
      set(falls[1].gain,fall.right*wash,.103)
    },
    wipe(v,cam){
      const forward=v.wiper.strokes%2!==0
      const wet=v.wiper.turns<v.wiper.washTo?1:
        Math.min(1,v.climate.rain*(1-(v.cover||0))*(1+Math.abs(v.u)*.019))
      const dt=v.wiper.duration*.5
      // A blade that carries snow drags and scrunches instead of squeaking.
      const load=v.wiper.snowy?v.wiper.ahead:0
      const clip=sound.sampler?.pick(load>.06?'snowWipe':wet<.21?'drywipe':'wiper',v.wiper.strokes)??(forward?clips.swish:clips.return)
      const strength=(cam===0?.081:cam===1?.037:.012)*(load>.06?1+1.9*Math.min(1,load):1)
      sound.hit(clip,strength*(1-.38*wet),clip.duration/dt,0,forward?-.14:.13,sound.weatherBus,0)
      if(!forward)sound.hit(clips.park,strength*.57,1,dt-.049,.11,sound.weatherBus,0)
      else if(v.wiper.mode!==1)sound.hit(clips.relay,strength*.23,1,0,-.16,sound.weatherBus,0)
    }
  }
}
