import {clamp} from './stages.js'
import {responses} from './cabinMotion.js'
import {parts} from './battle/breakage.js'
import {hash} from './variation.js'

// A glancing impact can have a small delta-v and still deliver a hard
// local blow. The body coordinates follow the camera when it turns.
export function impactPosition(k,field){
  const across=field?.across??1,along=field?.along??0
  const side=Math.abs(k.x)>.12?clamp(k.x/.57,-1,1):0
  const end=clamp(-k.z/1.49,-1,1)
  const row=k.z<-.75?0:k.z>.75?4:2
  return {pan:.94*clamp(side*across+end*along,-1,1),row,index:row+Number(k.x>0)}
}

// Low-frequency floor motion arrives through the body just after the
// pressure front, with a bias towards the side that took the hit.
function floorPressure(s,k,seed,scale,pitch,lag,pan){
  if(!s.frameBus)return
  const strength=scale**1.25*(k.breakaway?.72:1)
  s.hit(s.sampler.pick('floorThud',seed+641),1.43*strength,pitch,responses.shock.peak+lag,pan*.86,s.frameBus,0)
}

function barrierSound(s,k,severity,lag,inside,mic){
  if(!s.takes?.sillBlow||!s.level||s.muted||s.settings?.roadVolume===0)return false
  const metal=k.material==='steel',wood=['timber','wood','tree','post','sign'].includes(k.material)
  const rock=['rock','stone','concrete'].includes(k.material)
  if(!metal&&!wood&&!rock&&!k.carContact)return false
  const {pan,index,row}=impactPosition(k,s.field)
  const seed=Math.round(k.at*120)+k.id*1177
  const scale=clamp(.76*severity+.24*k.closing/8,.04,1)**.79
  const near=inside&&!mic
  const rails=s.space?.floor
  const pitch=1.09-.23*scale+.12*hash(seed+9)
  // The door skin couples directly into the cabin on the struck side.
  // Keep the contact point in 3D for the rail, debris and external mics.
  function fire(name,gain,tune,delay,direct=false,slot=index){
    const clip=s.sampler.pick(name,seed+Math.round(delay*1000))
    const volume=gain*scale
    const place=rails&&(!direct||!near)
    if(place&&Math.abs(k.x)<=.12){
      for(const i of [row,row+1])s.hit(clip,volume*.58,tune,delay+lag,0,rails[i],0)
    }else if(place)s.hit(clip,volume,tune,delay+lag,0,rails[slot],0)
    else s.hit(clip,volume,tune,delay+lag,mic?0:pan,s.roadBus,0)
  }
  // From the seat, the struck side arrives as one heavy blow through the
  // shell. Outside, the sill rings behind the obstacle's own sound.
  const surface=k.carContact?'carAttack':metal?'railAttack':wood?'woodAttack':'rockAttack'
  fire(surface,near?1.9:1.85,pitch,0,true)
  if(!k.breakaway||k.delta>1.3){
    // It goes around the vehicle compressor, so it lands at full weight.
    if(near&&s.takes.blow)
      s.hit(s.sampler.pick('blow',seed+91),1.65*scale**1.15,pitch*.94,.006+lag,pan*.9,s.frameBus??s.roadBus,0)
    else fire('sillBlow',near?1.74:.95,pitch*.89,.009,true)
    fire('beamBlow',near?.81:.59,pitch*.94,.027,false,2+index%2)
    if(near)floorPressure(s,k,seed,scale,pitch,lag,pan)
    if(near&&!s.voices?.recoil&&scale>.36)fire('doorShake',.44,.95+.17*hash(seed+5),responses.shock.rebound,false,2+index%2)
  }
  if((metal||rock)&&Math.abs(k.along)>3.8&&!k.breakaway)
    fire(metal?'railTear':'rockTear',.61,clamp(.69+.024*Math.abs(k.along),.76,1.31),.053)
  if(k.breakaway||scale>.64)fire('fixings',.42,1.01,.087+.048*hash(seed+3))
  // A hard hit throws stones, splinters and trim into the air. They come
  // down around the car while the shell is still moving.
  if(s.takes.debris&&(k.breakaway||scale>.52))
    fire('debris',(near?1.7:2.4)*clamp((scale-.3)*1.7,.3,1),(wood?1.12:metal?1.2:.97)+.14*hash(seed+13),.05+.05*hash(seed+17))
  return true
}

// Each side has a leading water entry. A wave thrown by the other side
// can arrive a few ticks later. Use the same history on low frame rates and
// in slow motion. Suppress little secondary hits under a much louder one.
export function splashSounds(s,v,inside,mic){
  const clips=s.voices?.clips,hits=v.excursion?.splashes
  const last=s.lastSplashTime
  s.lastSplashTime=v.elapsed
  if(!hits||!clips||!(v.elapsed>last)||v.elapsed-last>.21)return
  let first
  for(let i=0;i<hits.length;i++){
    const h=hits[i],k=h.strength
    if(h.at<=last||h.at>v.elapsed||k<.235)continue
    let shadow=0
    for(let j=i-1;j>=0;j--){
      const prev=hits[j],gap=h.at-prev.at
      if(gap>.43)break
      const overlap=prev.side===h.side?1:.53
      shadow=Math.max(shadow,prev.strength*(1-gap/.43)*overlap)
    }
    if(k<shadow*.86)continue
    first??=h.at
    const pan=h.side*(mic?.11:inside?.49:.56)*(s.field?.across??1)
    const delay=h.at-first,level=(inside?.69:1)*(.13+.69*k)/(1+shadow*1.1)
    const plunge=-h.vy>3.7&&k>.81&&shadow<.36
    const clip=plunge?clips.plunge:k>.56?clips.slap:clips.runback
    s.hit(clip,level,1.11-.18*k,delay,pan)
    if(shadow<.39&&k>.72){
      s.hit(clips.bow,.76*level,1.31-.23*k,delay+.043,-.68*pan)
    }
  }
}

// Trigger from accepted contact records, not from frame-rate peaks of the
// camera kick. The next update may follow several physics steps or a seek.
export function contactSounds(s,v,inside,mic){
  const c=v.condition
  if(!c)return
  const clips=s.voices?.clips
  const panScale=(mic?.12:inside?.72:.58)*(s.field?.across??1)
  const continuous=v.elapsed>s.lastPanelTime&&v.elapsed-s.lastPanelTime<.2
  const missing=c.missing||0,tail=c.tail
  let broken=0
  if(c.corners)for(let i=0;i<4;i++)if(c.corners[i].pane>.61)broken|=1<<i
  if(c.rearScreen>.61)broken|=16
  if(c.leftQuarter>.61)broken|=32
  if(c.rightQuarter>.61)broken|=64
  if(clips&&continuous){
    const snap=v.kegs?.loose.find(b=>b.roof&&b.at>s.lastPanelTime&&b.at<=v.elapsed)
    if(snap){
      const pan=snap.side*panScale
      s.hit(clips.snap,.39,1.21,0,pan)
      s.hit(clips.bolt,.25,1.35,.03,pan)
    }
    const shattered=broken&~s.lastGlass
    if(shattered){
      const side=Number(!!(shattered&76))-Number(!!(shattered&35))
      const pan=side*panScale
      const tune=shattered&16?.87:shattered&96?1.39:shattered&10?1.21:1.08
      s.hit(clips.glass,shattered&96?.36:.46,tune+.043*side,.009,pan,s.roadBus,0)
      s.hit(clips.glassTail,inside?.39:.24,1.01-.075*side,.054,pan*.68,s.roadBus,0)
    }
    if(tail?.hit>s.lastPipe&&v.elapsed-s.pipeAt>.117){
      s.hit(clips.ring,.12+.17*tail.scrape,1.29,.004,tail.x*panScale)
      s.pipeAt=v.elapsed
    }
    // FieldAudio handles all six cars on the circuit. A Battle car on a
    // stage drives alone.
    const lost=missing&~s.lastMissing
    if(lost&&!v.track?.circuit){
      const pitch=lost&(parts.bonnet|parts.boot)?.81:1.04
      s.hit(clips.bolt,.49,pitch,.024)
      if(!c.panels?.some(b=>b.knocks&&(lost&b.bit)))s.hit(clips.ring,.31,pitch,.147)
    }
  }else if(!continuous)s.pipeAt=-Infinity
  s.lastPanelTime=v.elapsed
  s.lastGlass=broken
  s.lastMissing=missing
  s.lastPipe=tail?.hit||0
  if(s.doorAngles)for(let i=0;i<4;i++){
    const door=c.doors?.[i],angle=door?.angle||0
    const prev=s.doorAngles[i]
    if(clips&&continuous&&door?.loose){
      const pan=(i<2?-1:1)*panScale
      if(angle>.028&&!prev)s.hit(clips.loose,.29,.88,0,pan)
      if(angle<.11&&prev>=.11&&Math.abs(door.rate)>.32)
        s.hit(clips.strike,.12+Math.min(.25,Math.abs(door.rate)*.06),.8,0,pan)
    }
    s.doorAngles[i]=angle
  }
  const rack=v.carrier
  if(clips&&rack?.releasedAt!=null&&v.elapsed-rack.releasedAt<.15&&s.lastRack!==rack.releasedAt){
    const pan=rack.side*panScale
    s.hit(clips.bolt,.67,1.14,0,pan)
    s.hit(clips.ring,.34,1.38,.056,pan)
  }
  s.lastRack=rack?.releasedAt
  if(c.serial!==s.lastStrike){
    for(const k of c.events){
      if(k.id<=s.lastStrike||k.id<=v.recoveredAtStrike||k.at>v.elapsed||v.elapsed-k.at>.19)continue
      const pan=clamp(k.x*1.24,-1,1)*panScale
      const metal=k.material==='steel',soft=k.material==='earth'||k.material==='bale'
      const brittle=k.material==='wood'||k.material==='post'||k.material==='sign'
      const severity=Math.min(1,k.delta*.106+.25*k.stress+(k.breakaway?Math.min(k.material==='post'?.17:.32,k.closing*.016):0))
      const lag=s.renderTime!=null?k.at-v.elapsed:0
      const level=(.088+.95*severity)*(soft?.68:1)
      const body=soft?clips.earth:severity<.46?clips.dent:s.crash
      const corner=Math.abs(k.x)>.16?(k.x>0?2:0)+(k.z>0?1:0):undefined
      s.duck?.(.2+.72*severity,Math.max(0,lag))
      const local=barrierSound(s,k,severity,lag,inside,mic)
      if(!local){
        s.hit(body,level*(brittle?.38:.72),metal?1.18:soft?.91:.89,lag,pan,s.roadBus,.053,corner,k.id)
        s.hit(s.tyre,level*.48,.86,.036+lag,pan,s.roadBus,.053,corner,k.id)
      }
      if(metal&&!local){
        s.hit(clips.ring,level*(k.breakaway?.69:.52),k.breakaway?.84:1.04,lag,pan,s.roadBus,.053,corner,k.id)
        s.hit(clips.bolt,level*(k.breakaway?.96:.48),k.breakaway?.86:.72,.034+lag,pan)
      }
      if(brittle||k.breakaway)s.hit(clips.snap,level*1.28,brittle?.66:.83,.011+lag,pan)
      if(brittle&&k.breakaway)s.hit(clips.split,level*.84,.76,.019+lag,pan)
      if(k.depth>.053&&!soft)s.hit(clips.bodyIn,level*.88,.82+severity*.2,lag,pan)
      if(k.glass){
        s.hit(clips.glass,.46+.43*severity,k.z>0?1.34:1.05,.014+lag,pan)
        s.hit(clips.glassTail,level*.58,.97+Math.abs(k.x)*.18,.068+lag,pan)
      }else if(c.screen>s.lastScreen+.06)s.hit(clips.crack,level*.96,.84,.013+lag,pan)
    }
  }
  s.lastStrike=c.serial
  s.lastScreen=c.screen
  // A tyre lets go with one bang. A pinhole only hisses.
  s.holes??=[]
  for(let i=0;i<4;i++){
    const hole=c.corners?.[i].puncture||0,grown=hole-(s.holes[i]??hole)
    s.holes[i]=hole
    if(!continuous||grown<.24||v.tyres[i].bare||!s.takes?.burst)continue
    s.duck?.(.34*hole,0)
    const seed=i*47+Math.round(v.elapsed*120),pan=(i<2?-1:1)*panScale
    s.hit(s.sampler.pick('burst',seed),(inside?1.7:1.9)*(.5+.5*hole),1.04-.1*hole,0,pan,s.roadBus,.04,i)
    // Inside, the pressure wave also lifts the floor.
    if(inside&&s.takes.floorThud)s.hit(s.sampler.pick('floorThud',seed),.9*hole,1.12,.004,pan*.6,s.frameBus??s.roadBus,0)
  }
  // A collapsed carcass slaps the road once per revolution, with the
  // velocity and phase of that wheel. Avoid playing a burst after seeking.
  for(let i=0;i<4;i++){
    const t=v.tyres[i],turn=Math.floor((v.wheelSpin[i]||0)/(2*Math.PI))
    if(!t.bare&&t.normal>.08&&!v.excursion&&t.flat>.11&&Math.abs(t.speed)>1.3&&turn!==s.turns[i]&&Math.abs(turn-s.turns[i])===1){
      const pace=Math.abs(t.speed),flap=s.sampler?.pick('flap',i*131+turn)
      s.hit(flap??s.tyre,t.flat*clamp(.05+.023*pace,.05,.36)*(flap?1.3:1),flap?.84+.011*Math.min(pace,26):.76,.006,(i<2?-1:1)*panScale,s.roadBus,.053,i)
    }
    s.turns[i]=turn
  }
}
