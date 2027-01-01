import {scrapeChatter} from './cabinMotion.js'
import {drift} from './takes.js'
import {slidingSound} from './slideSound.js'
import {snowPlough,winterRoll,winterWheel} from './snowSound.js'
import {leafRush} from './leafSound.js'
const sat=x=>Math.min(1,Math.max(0,x))

// Work and velocity are measured independently at each contact patch. A
// locked wheel still slides down the road, but its tread stops turning.
export function patchSound(t,speed,wet,soil,tail,texture,studs=false){
  const support=t.bare?0:Math.sqrt(sat(t.normal*.94))
  const motion=sat(speed/10)
  const rolling=sat(Math.abs(t.speed)/34)
  const fast=sat(speed/135)
  const air=1-.92*sat(t.lift)
  // Under snow only the ground that shows through sounds like the road.
  const c=t.snow,open=c?c.bare+c.mud:1
  const dirt=c?(c.mud+(c.kind==='gravel'?c.bare:0))/Math.max(open,1e-6):sat(t.loose)
  const shoulder=c?0:sat(t.shoulder)
  const water=sat(t.wet*.67+.33*wet)
  const skin=sat(((t.skin??21)-12)/70)
  const rough=sat(Math.abs(t.velocity)*.23+texture*.59+soil*.18)
  const drive=Math.sqrt(rolling)*support*air
  // Cobbles and setts have recordings of their own in place of the asphalt.
  const paved=c&&(c.kind==='cobbles'||c.kind==='setts')?.22:1
  const road=drive*open*paved*(1-.88*dirt)*(1-.68*water)
  const stone=drive*open*dirt*(1-.64*shoulder)*(1-.22*water)
  const slip=Math.sqrt(sat((t.slipWork||0)/12300))*support*air
  const brake=sat((Math.abs(t.vx||0)-Math.abs(t.speed))/Math.max(4,Math.abs(t.vx||0)))
  const heat=sat(((t.rotor??24)-45)/255)
  const pad=sat((t.brakeWork||0)/9200)*sat(rolling*13)*(1-.66*water)
  const skid=slip*open*(1-.92*dirt)*(1-.64*water)
  const fan=(.73*t.wash+.27*tail)*motion*support
  const patch={
    asphalt:road*(.161-.077*rough),
    coarse:road*(.062+.17*rough),
    gravel:stone*(.13+.078*rough+.036*soil),
    grass:drive*shoulder*(.107+.105*rough),
    spray:(fan*.201+.126*drive*open*water)*(.76+.31*fast),
    rub:skid*(.24-.136*slip),
    sing:skid*sat((slip-.34)*1.6)*(1-brake)*(.135+.064*skin),
    lock:skid*brake*.23,
    friction:pad*(.033+.061*heat)*(t.front?1:.56)*(1-.52*fast),
    // A hot disc runs a little out of true and catches the pads every turn.
    pads:pad*(.38+.36*heat)*(t.front?1:.56)*(1-.4*fast)*(1+(.1+.3*heat)*Math.sin(t.spin||0)),
    pitch:.88+.16*heat+.13*rolling,
    skid:slip*open*dirt*(.193+.52*brake),
    rate:.625+.57*rolling+.048*rough,
    note:.74+.14*fast+.13*slip+.101*skin-.083*support,
    bump:drive*(.081+.104*rough+.068*dirt*open)*(c?.55+.45*open:1)
  }
  return c?Object.assign(patch,winterRoll(c,drive,speed,rough,studs)):patch
}

// Lightweight Hipster floor and unlined wheel arches. Boost coarse tread,
// stone scatter and floor resonance without boosting rain or skid squeal.
export function surfaceGain(v){
  if(!v.spec?.electric)return 1
  return 1.24+.51*sat((v.roughness||0)+.62*(v.gravel||0))
}

// Separate sections of the recordings run on independent clocks. Fader
// motion follows surface, load and slip, without resetting a take on entry.
export function rollingSound(sound,clips,start){
  const a=sound.takes
  const slides=a.sideRub&&slidingSound(sound,start)
  const make=(key,i,to,offset=0)=>{
    const bank=a[key],buffer=bank[i%bank.length].buffer
    return sound.loop(buffer,to,start,buffer.duration*offset)
  }
  const wheels=Array.from({length:4},(_,i)=>{
    const to=sound.space?.treads?.[i]??sound.space?.wheels[i]??sound.roadBus
    const voices={}
    const add=(name,key,j=i)=>voices[name]=make(key,j,to,(.157+i*.281)%1)
    add('asphalt','tread')
    add('coarse','coarse')
    add('gravel','gravel')
    add('spray',a.wetArch?'wetArch':'spray')
    add('rub','rub')
    add('sing','sing')
    add('lock','lock')
    // Pads are bolted to the strut, so they skip the muffling of the arch.
    if(a.pads)voices.pads=make('pads',i,sound.space?.wheels[i]??to,(.157+i*.281)%1)
    else add('brake','brake')
    add('skid','skid')
    add('grass','grass')
    if(a.hardpan){
      add('hardpan','hardpan')
      add('riprap','riprap')
      add('softRut','softRut',i>>1)
    }
    return voices
  })
  // Snow, ice, studs and cobbles. Silent and empty away from the winter stage.
  const winter=wheels.map((_,i)=>winterWheel(sound,i)),plough=snowPlough(sound),leaves=leafRush(sound)
  const floor=make('floor',0,sound.roadBus)
  // Stones drum on the floor pan separately under each side of the car.
  const chips=[0,1].map(i=>make('chips',i,sound.space?.wheels[2*i]??sound.roadBus,i*.41))
  const surge=[0,1].map(i=>make('surge',i,sound.space?.wheels[2*i]??sound.roadBus,i*.47))
  const drag=a.drag?make('drag',0,sound.space?.belly??sound.roadBus):sound.loop(clips.drag,sound.roadBus,start)
  // The door skin has its own sound against a rail, a rock face or a fence,
  // on the side that touches. A dragging exhaust stays under the floor.
  const scrapes=a.railScrape&&Object.fromEntries(['rail','rock','wood'].map((name,i)=>
    [name,make(name+'Scrape',0,sound.space?.door??sound.roadBus,i*.31)]))
  // A punctured tyre hisses at its own wheel. No sources until one leaks.
  const leaks=[]
  const steam=sound.loop(a.leak?.[1]?.buffer??clips.steam,sound.space?.vent??sound.roadBus,start)
  const panel=sound.loop(clips.panel,sound.roadBus,start)
  const trim=make('chatter',0,sound.space?.dash??sound.roadBus)
  const bay=make('drum',0,sound.space?.wheels[3]??sound.roadBus)
  function drive(set,v,cam,mic,field,ground,hot){
    const time=v.elapsed,speed=v.speed,inside=cam===0
    const wet=v.wetness??0
    const loose=v.gravel||0,rough=v.roughness||0
    const tread=surfaceGain(v)
    const fast=sat(speed/120)
    const fieldRate=field.source
    slides?.update(v,cam,mic,field,set)
    const move=(voice,level,rate,lag=.038)=>{
      if(!level&&!voice.sounding)return
      voice.sounding=level>0
      set(voice.gain,level,lag)
      if(!level)return
      set(voice.rate,fieldRate*rate,.049)
    }
    const fall=v.excursion
    const churn=fall?.waterLoad?Math.sqrt(fall.waterLoad)*sat(fall.currentSpeed/5):0
    let low=0
    const scatter=[0,0]
    for(let i=0;i<4;i++){
      const wheel=v.tyres[i],voices=wheels[i]
      // The rear axle crosses the same changes in surface as the front.
      // Keep that colour in road coordinates, independent of frame time.
      const distance=wheel.station??v.s
      const tint=drift(distance*.13,8107+(i>>1)*733)
      const patch=patchSound(wheel,speed,wet,rough,v.waterByWheel[i],tint,v.tyreSet==='studded')
      const stretch=.95+.016*i+.049*drift(time*.71+i,773+(v.soundSeed||0))
      const note=patch.note*stretch,rate=patch.rate*stretch
      const gain=inside?1.06:cam===1?(wheel.front?1.31:.64):.96
      move(voices.asphalt,patch.asphalt*gain,rate)
      move(voices.coarse,patch.coarse*gain*tread,.79+.23*rate)
      const rut=sat(wheel.bed?.rut??0),wetStone=sat(wheel.wet+.31*(wheel.wash||0))
      const grit=patch.gravel*gain*tread
      move(voices.gravel,grit*(voices.riprap?.54:1),.71+.35*rate+.045*tint)
      if(voices.riprap){
        const packed=sat(.18+.69*rut+.21*tint)
        move(voices.hardpan,grit*packed*(1-.79*wetStone),.69+.38*rate-.11*tint)
        // The plateau road is broken limestone. Its own recording takes over
        // most of the loose stone, at the same loudness.
        const own=sound.takes.scree?.82:0,open=(1-packed)*(1-.68*wetStone)
        patch.scree=patch.gravel*open*1.35*own
        move(voices.riprap,grit*open*(1-own),.55+.53*rate+.09*tint)
        move(voices.softRut,grit*wetStone*(.74+.26*rut),.62+.42*rate)
      }
      move(voices.grass,patch.grass*gain,rate)
      move(voices.spray,patch.spray*gain,.7+.39*rate,.029)
      // Once the load-driven slide voices are available, keep only a
      // little of the old squeal. Stacking takes of different pitched
      // squeals at each wheel sounds like a chord on a long handbrake turn.
      move(voices.rub,patch.rub*gain*(slides?.74:1),note,.024)
      move(voices.sing,patch.sing*gain*(slides?.24:1),note*(i%2?.978:1.034),.027)
      move(voices.lock,patch.lock*gain*(slides?.61:1),note*.94,.016)
      if(voices.pads)move(voices.pads,patch.pads*gain,(.8+.3*patch.pitch*sat(Math.abs(wheel.speed)/22))*stretch,.018)
      else move(voices.brake,patch.friction*gain,patch.pitch*stretch,.022)
      move(voices.skid,patch.skid*gain,.81+.32*note)
      winter[i](patch,gain*(.86+.28*tint),speed,stretch,move)
      low+=patch.bump*tread
      scatter[i>>1]+=tread*patch.gravel*(.7+.66*tint)*(1-.68*rut)*(1-.76*wetStone)
    }
    for(let i=0;i<4;i++){
      const corner=v.condition?.corners?.[i],hole=corner?.puncture||0,left=corner?.air??1
      const flow=hole>0&&left>.05&&!v.tyres[i].bare?hole*(.091+.0077*Math.abs(v.tyres[i].speed||0)+.35*hole):0
      if(!flow&&!leaks[i])continue
      leaks[i]??=sound.loop(a.leak?.[0].buffer??clips.steam,sound.space?.wheels[i]??sound.roadBus,
        sound.renderTime??sound.ctx?.currentTime??start,i*.63)
      move(leaks[i],(flow&&.09+.5*sat(1.5*flow))*Math.sqrt(left)*(inside?.8:1),.78+.34*left,.05)
    }
    plough(v,inside,move)
    leaves(v,inside,move)
    const texture=drift(v.s*.071,2001)
    move(floor,(.084+.092*rough)*low*(inside?1:.64),.72+.29*fast+.068*texture)
    for(let i=0;i<2;i++)move(chips[i],(.117+.132*texture)*scatter[i]*(inside?1:.85),.91+.11*fast+.074*texture)
    for(let i=0;i<2;i++){
      const wash=Math.hypot(v.tyres[i*2].wash,v.tyres[i*2+1].wash)*.71
      move(surge[i],(.29*ground*wash*sat(speed/12)+.54*churn)*(inside?.84:1),.78+.38*fast-.071*wash,.023)
    }
    const c=v.condition,pipe=c?.tail?.scrape||0,grinding=Math.max(pipe,c?.grinding||0)
    const slide=(v.scrape||0)*sat(speed/10)
    const metal=v.contactSurface==='steel'
    if(scrapes){
      const wood=['wood','timber','tree','post','sign','bale'].includes(v.contactSurface)
      const against=metal?'rail':wood?'wood':'rock'
      for(const name in scrapes)move(scrapes[name],name===against?slide*(metal?1.12:1):0,.72+.42*fast,.02)
    }
    move(drag,Math.max(scrapes?0:slide*(metal?.54:.38),grinding*(inside?.36:.5)*(1-.42*loose)),
      .65+.52*fast+(metal?.2:0),.02)
    const shake=ground*rough*sat(speed/12)
    const rub=inside&&c?scrapeChatter(v):0
    const flex=inside?.12*slide+.22*Math.abs(rub):.27*slide
    move(panel,(flex+tread*shake*.088+pipe*.112)*(inside?.9:.41),.96+.06*fast+.035*rub)
    const resonance=Math.exp(-(((v.rpm-2680)/310)**2))
    move(trim,inside?(.082*shake+.043*resonance*low)*(.56+.66*drift(time*1.63,81)):0,.95+.11*fast)
    move(bay,inside&&field.bay?.126*shake+.053*low:0,.83+.17*fast)
    move(steam,hot*field.vent*(inside?.042:cam===1?.127:.052),1)
  }
  return {drive,wheels}
}
