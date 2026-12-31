import {aft} from './soundProfile.js'
import {hash,drift} from './takes.js'
import {bedGain} from './placeCues.js'
const sat=x=>Math.min(1,Math.max(0,x))

// A stereo recording for each stage. Keep it on the weather clock when slow
// motion or a trackside camera changes the car rate.
// The Păltiniș creek already follows the listener via waterSound.
export const landscapes={
  balea:'alp',transalpina:'pass',santa:'forest',brasov:'woods',
  apuseni:'pasture',bicaz:'gorge',dobrogea:'steppe',berca:'hills',sighisoara:'winter',vidraru:'beech',costila:'plateau',poiana:'october'
}
// At Vidraru the road leaves the trees for the open crest of the dam.
export const landscapeAt=(track,s=0)=>track.dam&&s>track.dam.crest[0]&&s<track.dam.crest[1]+8?'lake':landscapes[track.id]
// Wind keeps blowing in the rain. Birds, bells and crickets fall quiet.
const windy=new Set(['alp','pass','lake','beech','plateau'])

export function landscape(s,route){
  // Both ears start on one audio sample and share one rate from then on.
  function open(name){
    const pair=s.takes.places?.[name]?.[0]
    const now=s.renderTime??s.ctx.currentTime
    return pair?.map((buffer,i)=>s.loop(buffer,route(i?.93:-.93),now))
  }
  let previous,bed
  return (set,ear,inside,time,rain,speed)=>{
    const scene=landscapeAt(ear.track,ear.s)
    if(scene!==previous){
      if(bed)for(const voice of bed){
        set(voice.gain,0,.16)
        voice.stop?.((s.renderTime??s.ctx.currentTime)+1)
      }
      previous=scene
      bed=null
    }
    // The recording can arrive a moment after the stage.
    if(scene&&!bed)bed=open(scene)
    if(!bed)return
    // Nothing breaks the wind up there. It is the loudest thing around.
    const base=(scene==='lake'?1.55:1)*bedGain*(inside?.047:.121)*(1-.68*speed)*(1-.82*(ear.cover||0))
    const seed=7182+(ear.soundSeed||0)
    const sway=drift(time*.149+(ear.s||0)*.006,seed)
    const wind=windy.has(scene),weather=wind?.68+.44*rain:1-.74*rain
    // One slow rate for both ears holds the stereo image together. The gusts
    // lean from side to side without pitching the birds or insects hard.
    const rate=1+(wind?.094:.042)*(drift(time*.093,seed+83)-.5)
    for(let i=0;i<2;i++){
      set(bed[i].rate,rate,.44)
      set(bed[i].gain,base*weather*(.64+.52*(i?sway:1-sway)),.19)
    }
  }
}

// Thunder follows the same clock as the rain, so a replay hears the same
// storm. Heavy rain brings it closer. Far off, only the low roll arrives.
export function thunderSound(s){
  let last=-1
  return (v,inside,mic)=>{
    const t=v.wiper?.clock??v.elapsed,from=last
    last=t
    const rain=v.climate?.rain||0,claps=s.takes.places?.thunder
    if(!claps||rain<.4||v.track.id==='workshop'||t-from>.23||from<0||t<=from)return
    const slot=Math.floor(t/19),seed=(v.soundSeed||0)*3+v.track.length+slot*257
    const at=slot*19+2.5+13*hash(seed)
    if(!(from<at&&at<=t)||hash(seed+5)>.3+.55*rain)return
    const near=rain*hash(seed+9)**1.6
    const pair=claps[Math.floor(hash(seed+2)*claps.length)]
    const gain=(.2+.42*near)*(inside?.66:mic?.8:1)*(1-.55*(v.cover||0))
    const pitch=.82+.2*near+.09*hash(seed+7),side=hash(seed+4)<.5
    pair.forEach((buffer,i)=>s.hit(buffer,gain,pitch,0,(i===Number(side)?.92:-.92),s.weatherBus,0))
  }
}

// Place incidental details on the simulation clock. The same slice of time
// has the same candidates at 30, 60 or 120 fps, and a seek drops stale hits.
export function detailSound(s){
  const pick=s.sampler.pick,space=s.space
  let last=-1,previousGas=0,previousLoad=0,trimAt=-1,seatAt=-1,blipAt=-1
  const play=(name,seed,gain,pitch,lag,dest,pan=0,arch)=>{
    if(gain<=.001)return
    const clip=pick(name,seed)
    if(clip)s.hit(clip,gain,pitch,lag,pan,dest,.043,arch,seed)
  }
  function jounce(e,arch,amount,delay,inside,profile){
    if(!e||amount<.172)return
    const seed=1453*e.id+Math.floor(e.time*120)+(s.soundSeed||0)
    const r=hash(seed),flex=hash(seed+143)
    // Rubber and spring recovery lag the actual tyre strike. A second
    // wheel can compress before the loose interior trim has settled.
    if(r<.12+.39*amount)play(r<.21?'bush':'spring',seed,amount*(inside?.073:.109),
      .88+.28*flex,delay+.043+.071*flex,s.roadBus,0,arch)
    if(s.voices?.recoil||!inside||e.time-trimAt<.36||flex>.1+.43*amount)return
    trimAt=e.time
    const rear=!e.front&&profile.loadBay
    play(rear?'trim':r>.91?'keys':r>.43?'glove':'trim',seed,.092*amount,
      .93+.13*r,delay+.029+.061*r,rear?s.roadBus:space?.dash??s.roadBus,0,rear?arch:undefined)
  }
  function update(v,cam,mic,load,profile){
    const t=v.track.id==='workshop'?v.elapsed:v.wiper?.clock??v.elapsed
    const from=last,dt=t-from
    const inside=cam===0,failed=v.condition?.failure
    const pastGas=previousGas,pastLoad=previousLoad
    previousGas=v.gas;previousLoad=Math.abs(v.ay||0);last=t
    if(dt<0||dt>.23||from<0){
      seatAt=trimAt=blipAt=-1
      return
    }
    if(dt===0)return
    const index=Math.round(t*120)
    if(!profile.electric&&!s.voices?.pedal&&!failed&&pastGas<.54&&v.gas>=.54&&load>.34&&t-blipAt>.39){
      const size=sat((v.rpm-810)/3400)
      play('snort',index,(.058+.087*size)*(cam===1?1.31:inside?.91:.64),
        .76+.44*size,.007,s.inlet)
      blipAt=t
    }
    if(inside&&pastLoad<4.4&&previousLoad>=4.4&&t-seatAt>2.65){
      seatAt=t
      play('seat',index,.062,.93+.11*hash(index),.057,s.roadBus,v.ay>0?-.32:.32)
    }
    const rain=(v.climate?.rain||0)*(1-(v.cover||0))
    const speed=sat(v.speed/112)
    const detail=s.settings?.roadDetail??1
    // Stochastic sub-impacts complement the larger solver contacts.
    // The trigger is proportional to loose material moved by each tread.
    for(let i=Math.floor(from*25)+1;i<=Math.floor(t*25);i++){
      const seed=i*157+7141+(v.soundSeed||0),r=hash(seed),arch=Math.floor(hash(seed+9)*4),w=v.tyres[arch]
      const lag=s.renderTime!=null?i/25-t:Math.max(0,i/25-from)
      // Avoid peppering the entire road with ticks. A damp rut traps fines
      // and the physical arch hit already contains its own shower of chips.
      const near=v.elapsed-v.roadContacts?.archAt?.[arch>>1]<.18
      const c=w.snow,white=c?.5*(c.packed+c.loose)+.3*c.ice:0
      const loose=c?c.mud+(c.kind==='gravel'?c.bare:0)+white:w.loose
      const grit=detail&&!near&&!w.bare&&!v.excursion?
        loose*sat(w.normal)*(1-w.lift)*sat(Math.abs(w.speed)/28):0
      const scatter=(1-.7*(w.bed?.rut||0))*(1-.65*w.wet)
      if(r<.127*grit*scatter){
        const scale=.028+.078*hash(seed+16)**3
        const snowy=c&&hash(seed+33)*loose<white
        play(snowy?'clod':w.wet>.52?'stones':'grit',seed,detail*scale*(inside?1:.73)*(snowy?.8:1),
          .85+.33*hash(seed+27),lag+.029*hash(seed+26),s.contactBus,0,arch)
      }
      if(!mic&&rain>0&&hash(seed+108)<.109*rain)
        play('drops',seed,(inside?.061:.023)*(.37+.85*hash(seed+54)),.87+.28*hash(seed+71),
          lag+.036*hash(seed+229),space?.roof??s.weatherBus)
      if(!profile.electric&&failed&&speed<.12&&r<.043&&v.elapsed-v.condition.failedAt<24)
        play('ticking',seed,inside?.032:.081,.93,lag,s.roadBus,0,aft(profile)?1:0)
    }
    if(!mic&&v.track.id!=='workshop'&&!v.track.circuit&&speed<.23&&rain<.36&&!v.cover){
      // A call can fall anywhere inside the slot, with enough space on
      // either side for the preceding call to die away, even at low pitch.
      const slot=Math.floor(t/7)
      const seed=(v.soundSeed||0)+v.track.length+slot*191
      const at=slot*7+1.6+3.8*hash(seed+11)
      if(from<at&&at<=t&&hash(seed)<.73){
        // Jackdaws and ravens stay on the towers all winter.
        const alp=v.track.id==='transalpina'||v.track.id==='balea'||v.track.winter
        const gain=(inside?.038:.103)*(1-2.8*speed)*(.59+.56*hash(seed+17))
        play(alp?'raven':'bird',seed,gain,.91+.18*hash(seed+23),0,s.weatherBus,hash(seed+31)*1.6-.8)
      }
    }
  }
  return {jounce,update}
}
