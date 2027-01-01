import {aft,racing} from './soundProfile.js'
import {contactSounds,splashSounds} from './impactSound.js'
import {FailureSound,LoosePanels} from './failureSound.js'
import {orientSound,roadSounds} from './contactSound.js'
import {engineCover,drivelineSounds} from './engineSound.js'
import {createReflections,updateReflections} from './roadsideSound.js'
import {fieldMix} from './fieldSound.js'
import {LoadBaySound,loadKnock,hatchGap,hatchContact} from './loadBaySound.js'
import {CrowdSound} from './crowdSound.js'
import {Workroom} from './workroomSound.js'
import {LandmarkSound} from './landmarkSound.js'
import {bedGain} from './placeCues.js'
import {loadVoices} from './recordings.js'
import {carAcoustics,tripodAxis} from './acoustics.js'
import {fetchBank,fetchRoom,fetchTakes,hash,sampler} from './takes.js'
import {loadMotor} from './motorSound.js'
import {TurboSound} from './turboSound.js'
import {SirenSound} from './sirenSound.js'

const clamp=x=>Math.max(0,Math.min(1,x))

// A pair of mics fixed on a verge. Only the approaching source changes
// pitch. The weather, torrent and reflected field stay around the listener.
export function perspective(mic,rate=1){
  if(!mic)return {gain:1,pan:0,hz:21000,source:rate,echo:1,delay:0,front:0}
  const {distance:d,radial,front,pan}=mic
  const gain=1.48/(1+(d/10)**1.39)**.78
  return {gain,pan:.72*pan,hz:1740+11700/(1+(d/17)**1.44),
    source:rate*343/(343-radial),delay:d/(343*rate),front,
    echo:Math.min(1.11,1.3*Math.sqrt(gain))}
}

// Direction of the inlet sound relative to the engine.
// The exhaust still leaves at the back on all cars. Looking across
// the 1100's luggage lid puts two bulkheads between the mic and the inlet.
function enginePosition(field,cam,profile,mic,lid,radiator){
  field.inlet=1
  field.tone=1
  field.pipe=1
  field.vent=1
  if(cam==='engine')return
  const facing=mic?-field.front:.77
  // Steam follows the radiator: in the nose of the Coastă, behind the cab of the Vârf.
  if(radiator==='bed'||profile.rearEngine&&radiator!=='nose')
    field.vent=cam===1?.29:cam===0?.84:1+.46*facing
  if(!aft(profile))return
  if(profile.engineAt&&(cam===0||cam===1)){
    // The Maxi was mixed at both seats as if its motor sat in the nose. It is
    // nearer to the driver and further from the bonnet: turn the head, not the level.
    field.inlet=cam===1?1.43:.73
  }else if(cam===1){
    field.inlet=.36
    field.tone=.54
    field.pipe=.83
  }else if(cam===0){
    field.inlet=1.16
    field.tone=.91
    field.pipe=1.06
  }else{
    // A cover on a prop never shuts.
    const opening=clamp(Math.max(lid,profile.lid||0)/.46)
    field.inlet=(.57+.31*facing)/(.57+.31*field.front)*(1+.15*opening)
    field.tone=1+.19*facing+.17*opening
  }
}

export class Sound {
  constructor(){this.ctx=null;this.level=.72;this.muted=false;this.running=false}

  // The title screen and the garage need a few seconds of sound. Recordings
  // are shared by gameplay and offline highlights.
  prepare(){
    return this.opening??=Promise.all([fetchBank('clips'),fetchRoom()]).then(([clips,room])=>{
      this.clips=clips
      this.shop=room
      this.sampler=sampler(room,clips)
    }).catch(error=>{
      this.opening=null
      console.warn('Game sound unavailable',error)
    })
  }

  // The car, the road and what stands beside this one track. The voices need
  // an audio context as well, so they wait for the first key or click.
  load(track,profile=null){
    this.wanted=track;this.wantedCar=profile
    return this.pending=this.prepare().then(()=>this.join())
  }
  async join(){
    if(!this.ctx||!this.wanted||!this.clips)return
    if(this.ctx.audioWorklet)await (this.loading??=loadMotor(this.ctx).then(ok=>{
      this.modelled=ok
      this.voicing.gain.value=ok?5.5:0
      this.mix(this.settings)
    }))
    const takes=await fetchTakes(this.wanted,!this.modelled,this.wantedCar)
    if(this.voices)return
    try{
      this.takes=takes
      const clips=takes||this.modelled?this.clips:{...this.clips,...await fetchBank('crank')}
      if(this.voices)return
      this.voices=loadVoices(this,clips)
      this.tyre=clips.tyre
      this.clunk=clips.clunk
      this.crash=clips.crash
    }catch(error){console.warn('Game sound unavailable',error)}
  }

  unlock(offline=null){
    if(!this.ctx){
      const Context=globalThis.AudioContext||globalThis.window?.AudioContext||globalThis.window?.webkitAudioContext
      if(!offline&&!Context)return
      const ctx=this.ctx=offline||new Context()
      this.master=ctx.createGain()
      this.master.gain.value=this.muted?0:this.level
      // Catch exceptional peaks (a collision at full volume). Keep the
      // normal range linear so a rising exhaust cannot modulate the rain.
      const safety=ctx.createWaveShaper()
      safety.curve=Float32Array.from({length:4097},(_,i)=>{
        const x=i/2048-1
        return Math.abs(x)<=.81?x:Math.sign(x)*(.81+.17*Math.tanh((Math.abs(x)-.81)/.17))
      })
      this.master.connect(safety).connect(ctx.destination)
      this.bus=ctx.createGain();this.bus.gain.value=0
      this.cabin=this.filter('lowpass',5500,.1)
      this.bus.connect(this.cabin).connect(this.master)

      // Only compress the vehicle and its reflections. The stereo roof
      // recording enters downstream alongside the other ambient sounds.
      this.vehicleBus=ctx.createGain()
      const limiter=ctx.createDynamicsCompressor()
      // Slow enough to let a stone or a gear lever through untouched. The
      // difference between coasting and full throttle must survive.
      limiter.threshold.value=-13;limiter.ratio.value=2
      limiter.attack.value=.018;limiter.release.value=.24;limiter.knee.value=12
      const softClip=ctx.createWaveShaper()
      softClip.curve=Float32Array.from({length:4097},(_,i)=>{
        const x=i/2048-1,a=Math.abs(x)
        return a<=.62?x:Math.sign(x)*(.62+.33*Math.tanh((a-.62)/.33))
      })
      softClip.oversample='2x'
      const rumbleCut=this.filter('highpass',32,.6)
      // The empty saloon body booms as the firing rate crosses its first
      // air mode. Clear the low mids so the tyres and gears stay distinct.
      this.boom=this.filter('peaking',86,.85);this.boom.gain.value=0
      const clear=this.filter('peaking',235,.75);clear.gain.value=-2.6
      const presence=this.filter('highshelf',2100,.5);presence.gain.value=3.2
      this.vehicleBus.connect(rumbleCut).connect(this.boom).connect(clear).connect(presence).connect(limiter).connect(softClip).connect(this.bus)
      this.direct=ctx.createGain()
      this.air=this.filter('lowpass',21000,.11)
      this.direct.connect(this.air)
      this.stereo=ctx.createStereoPanner?.()
      if(this.stereo)this.air.connect(this.stereo).connect(this.vehicleBus)
      else this.air.connect(this.vehicleBus)
      this.ignition=ctx.createGain()
      this.engineBus=ctx.createGain()
      // A hard blow pushes the motor and the weather down for a moment, as
      // it does to an ear. The impact itself needs no extra level.
      this.shade=ctx.createGain()
      // Bring forward the bite between the low orders and the gear teeth.
      // Off for the recorded engines, which were mixed without it.
      this.voicing=this.filter('peaking',980,.42);this.voicing.gain.value=0
      this.engineBus.connect(this.ignition).connect(this.voicing).connect(this.shade).connect(this.direct)
      this.evBus=ctx.createGain();this.evBus.connect(this.shade)
      this.roadBus=ctx.createGain();this.roadBus.connect(this.direct)
      // Short, peak-controlled body resonances bypass the engine compressor.
      // They still pass through the cabin, mute, road fader and final limiter.
      this.frameBus=ctx.createGain();this.frameBus.connect(this.bus)
      // Bring out short arch and glass transients through the cabin
      // filter without brightening the whole road or ducking the motor.
      this.contactBus=this.filter('peaking',1870,.78)
      this.contactBus.gain.value=2.7
      this.contactBus.connect(this.roadBus)
      this.weatherBus=ctx.createGain()
      const ambient=ctx.createGain()
      ambient.gain.value=1.42
      this.weatherBus.connect(ambient).connect(this.bus)
      this.mix(this.settings)
      this.echo=createReflections(this)
      this.space=carAcoustics(this)
      this.pipe=this.filter('lowpass',660,1)
      // Keep the low exhaust pulses audible under the mechanical noise.
      const body=this.filter('peaking',108,.82)
      body.gain.value=1.5
      const edge=this.filter('peaking',740,.69)
      edge.gain.value=1.9
      this.pipe.connect(body).connect(edge).connect(this.space?.pipe??this.engineBus)
      this.inlet=this.filter('lowpass',1800,.5)
      const throat=this.filter('peaking',1080,.76)
      throat.gain.value=2.2
      this.inlet.connect(throat).connect(this.space?.inlet??this.engineBus)
    }
    if(!offline&&(this.ctx.state==='suspended'||this.ctx.state==='interrupted'))this.ctx.resume().catch(()=>{})
    if(this.voices)return
    if(this.wanted)return this.pending=this.join()
    return this.prepare()
  }

  // Impacts lower the continuous sound briefly instead of piling on top.
  duck(amount,delay=0){
    const gain=this.shade?.gain
    if(!gain||!(amount>.04))return
    const at=(this.renderTime??this.ctx.currentTime)+Math.max(0,delay)
    gain.setTargetAtTime(1-Math.min(.8,amount),at,.005)
    gain.setTargetAtTime(1,at+.11,.19)
  }

  filter(type,hz,q){
    const f=this.ctx.createBiquadFilter()
    f.type=type;f.frequency.value=hz;f.Q.value=q
    return f
  }

  loop(buffer,dest,start=0,offset=0){
    const c=this.ctx,src=c.createBufferSource(),gain=c.createGain()
    src.buffer=buffer;src.loop=true;gain.gain.value=0
    src.connect(gain).connect(dest);src.start(start,offset)
    // A sound that has left the memory must not live on in a silent source.
    return {gain:gain.gain,rate:src.playbackRate,stop:(at=c.currentTime)=>{
      src.onended=()=>{src.disconnect();gain.disconnect()}
      src.stop(at)
    }}
  }

  hit(buffer,level,pitch,delay=0,pan=0,dest=this.roadBus,variation=.053,arch,seed=this.eventSeed){
    if(!buffer||this.muted||!this.level||level<=0)return
    const c=this.ctx,src=c.createBufferSource(),g=c.createGain()
    const key=(seed||0)+Math.round(pan*883+delay*3571+pitch*73)
    src.buffer=this.sampler?.replace(buffer,key)??buffer
    src.playbackRate.value=pitch*(1+variation*(hash(key)-.5)*2)*(this.field?.source??1)
    g.gain.value=level;src.connect(g)
    if(this.space&&arch!=null){
      g.connect((dest===this.contactBus?this.space.contacts:this.space.wheels)[arch])
    }else if(pan&&c.createStereoPanner){
      const side=c.createStereoPanner()
      side.pan.value=pan
      g.connect(side).connect(dest)
    }else g.connect(dest)
    if(this.impulses){
      this.impulses.add(src)
      src.onended=()=>this.impulses.delete(src)
    }
    src.start(Math.max(0,(this.renderTime??c.currentTime)+delay/(this.speed??1)+(this.field?.delay??0)))
    return src
  }

  mix(settings={}){
    // With a full-range cabin, gravel under the floor stands level with the
    // motor and the wind joins in at speed.
    const trim=this.modelled?{engine:.72,road:1.75,weather:2.7,frame:1.35}:null
    for(const channel of ['engine','ev','road','weather','frame']){
      const gain=this[channel+'Bus']?.gain
      if(!gain)continue
      const fader=channel==='ev'?'engine':channel
      const value=(settings[(fader==='frame'?'road':fader)+'Volume']??1)*(trim?.[fader]??1)
      if(this.running)gain.setTargetAtTime(value,this.ctx.currentTime,.018)
      else {
        gain.cancelScheduledValues?.(this.ctx.currentTime)
        gain.value=value
      }
    }
  }

  set(muted,level,settings){
    this.muted=muted;this.level=level;this.settings=settings
    if(this.master){
      this.master.gain.setTargetAtTime(muted?0:level,this.ctx.currentTime,.01)
      this.mix(settings)
    }
  }

  // The garage stays audible with the engine off. Replay speed, Doppler,
  // distance delays and the vehicle low-pass must not carry into the garage.
  latch(cue,pan=0){
    const clip=this.clips?.[cue]
    if(!this.ctx||this.muted||!this.level||!clip)return
    const c=this.ctx,src=c.createBufferSource(),g=c.createGain()
    src.buffer=clip
    // Doors come in twos and fours, so each is a little quieter than a lid.
    const door=cue.endsWith('Door')?.72:1
    g.gain.value=door*(cue.startsWith('lift')?.275:.425)*(this.settings?.roadVolume??1)
    src.connect(g)
    if(pan&&c.createStereoPanner){
      const side=c.createStereoPanner()
      side.pan.value=pan
      g.connect(side).connect(this.master)
    }else g.connect(this.master)
    src.start()
  }

  // A lamp hums, somebody puts a spanner down and rain falls on the roof
  // while the car stands in the garage. The car's own mix is silent here.
  room(open,cam){
    if(open===!!this.shed){this.shed?.hands.update(this,cam);return}
    const c=this.ctx,t=c?.currentTime
    if(!open){
      this.shed.gain.gain.setTargetAtTime(0,t,.12)
      for(const node of this.shed.nodes)node.stop(t+.9)
      const hands=this.shed.hands;this.shed.nodes[0].onended=()=>hands.end()
      this.shed=null
      return
    }
    const pair=this.shop?.places.workroom?.[0]
    if(!pair||!this.master||!c.createStereoPanner)return
    const gain=c.createGain()
    gain.gain.value=0
    gain.gain.setTargetAtTime(bedGain*.32*(this.settings?.weatherVolume??1),t,.7)
    gain.connect(this.master)
    const nodes=pair.map((buffer,i)=>{
      const node=c.createBufferSource(),side=c.createStereoPanner()
      node.buffer=buffer;node.loop=true
      side.pan.value=i?.95:-.95
      node.connect(side).connect(gain)
      node.start(t+.05)
      return node
    })
    this.shed={gain,nodes,hands:new Workroom(this,gain)}
  }

  ui(cue){
    const clip=this.clips?.[cue]
    if(!this.ctx||!clip||this.muted||!this.level)return
    const c=this.ctx,src=c.createBufferSource(),g=c.createGain()
    src.buffer=clip
    // Clock and stopwatch bypass the moving car, including slow replay.
    const clock=cue==='count'||cue==='green'
    g.gain.value=clock?.49:cue==='watch'?.42:cue==='confirm'?.194:.158
    if(cue==='green')src.playbackRate.value=1.28
    src.connect(g).connect(this.master)
    src.start()
  }

  stop(){
    if(!this.ctx||!this.running)return
    this.running=false
    this.panelMix?.dispose()
    this.panelMix=null
    for(const src of this.impulses||[])src.stop(this.ctx.currentTime+.036)
    this.impulses?.clear()
    this.voices?.underbody?.stop()
    this.voices?.pedal?.reset()
    this.voices?.recoil?.reset()
    this.voices?.motor?.rest?.()
    this.siren?.rest(this,(p,x,d)=>p.setTargetAtTime(x,this.ctx.currentTime,d))
    this.crowd?.clear()
    this.landmarks?.clear(this.ctx.currentTime+.036)
    this.bus.gain.setTargetAtTime(0,this.ctx.currentTime,.014)
  }

  update(vehicle,profile,cam,mic=null,rate=1,view=null){
    if(!this.ctx||!this.voices)return
    const field=this.field=perspective(mic,rate)
    if(this.space&&view?.ext?.root?.quaternion&&view.cam?.matrixWorld)field.axis=tripodAxis(mic)
    orientSound(field,vehicle,view,mic)
    enginePosition(field,cam,profile,mic,vehicle.condition?.trunk||0,vehicle.spec?.radiatorAt)
    const workshop=cam==='engine'
    if(!workshop)engineCover(vehicle,profile,field,cam)
    if(workshop)cam=1
    const t=this.renderTime??this.ctx.currentTime
    this.eventSeed=Math.round(vehicle.elapsed*120)
    const {rpm,gas,gear,impact,clutch=0,bump=0}=vehicle
    const inside=cam===0,hood=cam===1
    const set=(p,x,d=.035)=>p.setTargetAtTime(x,t,d)
    this.speed=rate
    // Wireless headphones can play a fifth of a second late. Hold the flames
    // back as long, less the frame or so the display itself takes.
    this.tail=workshop?null:view?.tailpipe
    if(this.tail)this.tail.lag=this.renderTime!=null?0:rate*Math.min(.3,Math.max(0,(this.ctx.outputLatency||0)-.016))
    if(this.direct){
      set(this.direct.gain,field.gain,.018)
      set(this.air.frequency,field.hz,.022)
      if(this.stereo)set(this.stereo.pan,field.axis?0:field.pan,.016)
    }
    if(!this.running||this.soundSeed!==vehicle.soundSeed){
      this.soundSeed=vehicle.soundSeed
      this.sampler?.clear(this.soundSeed)
      this.voices.pedal?.reset()
      this.voices.recoil?.reset()
      this.voices.underbody?.stop()
      this.impulses??=new Set()
      this.lastHit=impact;this.lastGear=gear;this.lastBump=vehicle.bumpCount
      this.gearTime=-Infinity
      this.lastSwipe=vehicle.wiper?.strokes
      this.lastWash=vehicle.wiper?.washes
      this.lastCrash=vehicle.impactCount
      this.lastSplashTime=vehicle.elapsed
      this.contactClock=vehicle.elapsed
      this.lastRack=vehicle.carrier?.releasedAt
      this.lastStop=vehicle.condition?.trunkStop
      this.lastLoadKnock=-Infinity
      this.lastStrike=vehicle.condition?.serial||0;this.lastScreen=vehicle.condition?.screen||0
      this.lastPanelTime=-Infinity
      this.doorAngles=[0,0,0,0]
      this.turns=[NaN,NaN,NaN,NaN]
      this.holes=[]
      this.trouble?.reset();this.panels?.reset()
      this.lastGas=gas
      this.lastFailure=vehicle.condition?.failure
      this.running=true;set(this.bus.gain,1,.025)
      this.keyTurn=workshop?t:-Infinity
      if(workshop&&!profile.electric){
        const starter=profile.rearEngine||racing(profile)?'fire':'start'
        this.hit(this.voices.clips[starter],this.modelled?.4:.67,1,0,0,this.space?.inlet??this.engineBus,0)
      }
    }
    const damage=vehicle.condition
    const bay=profile.loadBay,open=bay?hatchGap(damage):0
    field.bay=!!bay
    const seated=inside&&!!bay
    if(seated&&!this.bay&&this.direct&&this.ctx.createBiquadFilter)this.bay=new LoadBaySound(this,bay)
    this.bay?.update(set,seated,open)
    if(this.ignition){
      // A stalled vehicle still has tyre noise and the roof keeps drumming.
      const failed=damage?.failure
      set(this.ignition.gain,profile.electric?0:failed?clamp(rpm/Math.max(800,vehicle.spec.idle*1.35))*.66:1,.025)
      if(failed&&!this.lastFailure){
        this.hit(this.clunk,.38,.72,.01,-.19)
        this.hit(this.tyre,.16,.71,.12,-.19)
      }
      this.lastFailure=failed
    }
    if(!workshop){
      if(!profile.electric)(this.trouble??=new FailureSound(this)).update(set,vehicle,rpm,inside)
      ;(this.panels??=new LoosePanels()).update(this,vehicle,inside)
    }
    const competition=racing(profile)
    const rev=competition?clamp((rpm-1060)/5720):clamp((rpm-850)/4800)
    const shift=clamp((clutch-.015)/.08)
    const load=gas*(1-.88*shift)*(vehicle.limiting||rpm>(vehicle.spec?.redline||5650)?.22:1)
    // The vehicle sets one common crank speed for the entire powertrain.
    const crank=Math.max(50,rpm*profile.cylinders*.25)
    const startFade=workshop?clamp((t-this.keyTurn-.53)*1.44+gas):1
    this.voices.drive(set,vehicle,crank,load,cam,shift,mic,field,profile,open,startFade,view)
    if(!mic&&vehicle.wiper?.strokes>this.lastSwipe)this.voices.wipe(vehicle,cam)
    if(!mic&&vehicle.wiper?.washes>this.lastWash)
      this.hit(this.voices.clips.washer,inside?.12:hood?.067:.024,1,0,-.08,this.weatherBus,0)
    this.lastWash=vehicle.wiper?.washes
    if(view?.cam&&this.ctx.createBiquadFilter&&!workshop){
      this.crowd??=new CrowdSound()
      this.crowd.update(this,vehicle,view.cam,inside)
      this.landmarks??=new LandmarkSound()
      this.landmarks.update(this,vehicle,view.cam,inside)
    }
    if(this.echo)updateReflections(this,vehicle,field,inside,hood,mic,set)
    this.space?.update(vehicle,profile,cam,mic,view,t,set,field)
    set(this.cabin.frequency,this.modelled?inside?13500+4000*(field.opening||0):18000:
      inside?5750+open*1290+3370*(field.opening||0):hood?12300:mic?11100:9600,.085)
    if(this.boom&&this.modelled)set(this.boom.gain,inside?6.5-4*(field.opening||0):hood?3:2,.1)
    if(!profile.electric)set(this.pipe.frequency,(profile.exhaustHz+590*rev+1470*load+755)*profile.warmth)
    set(this.inlet.frequency,(1240+1810*rev+2540*load)*field.tone*(profile.weber?1.54:competition?1.27:1))
    if(!profile.electric&&this.voices.pedal)this.voices.pedal.update(vehicle,profile,cam,field)
    else if(!profile.electric&&!damage?.failure&&this.lastGas>.44&&gas<=.44&&rev>.49&&!shift){
      const level=(competition?.213:.096)*(.62+.38*rev)*(inside?.77:1)
      this.hit(this.voices.clips.overrun,level,1.02,.04,-.18,this.pipe)
    }
    if(profile.turbo)(this.turbo??=new TurboSound()).update(this,set,vehicle,cam,field,startFade)
    else this.turbo?.rest(set)
    if(profile.siren&&!workshop)(this.siren??=new SirenSound()).update(this,set,vehicle,cam,field)
    else this.siren?.rest(this,set)
    if(!profile.electric&&!workshop)drivelineSounds(this,vehicle,inside)
    if(!profile.electric&&!this.voices.pedal&&this.lastGear!==gear){
      const clips=this.voices.clips
      this.hit(gear<this.lastGear?clips.lever:clips.shift,inside?.41:.184,1,0,this.space?0:.24,this.space?.shift??this.engineBus)
      this.hit(this.tyre,inside?.126:.088,1.24,.148,0,this.engineBus)
    }
    if(vehicle.bumpCount>this.lastBump){
      // Play each axle's own contact and preserve spacing when a slow video
      // frame straddles two or more strikes.
      const events=vehicle.knocks||[]
      const first=Math.max(this.lastBump,vehicle.bumpCount-Math.max(events.length,1))
      const begin=events[first%events.length]?.time??0
      for(let i=first;i<vehicle.bumpCount;i++){
        const e=events[i%events.length]
        const pan=(e?.side??vehicle.bumpSide??0)*(inside?.55:.35)*field.across
        const arch=e?(e.side>0?2:0)+(e.front?0:1):undefined
        const intensity=e?.level??vehicle.bumpLevel??bump
        const delay=!e?0:this.renderTime!=null?e.time-vehicle.elapsed:Math.max(0,Math.min(.15,e.time-begin))
        if(bay)loadKnock(this,e,open,pan,delay,inside)
        if(e?.joint){
          this.hit(this.voices.clips.joint,intensity*.44,e.front?1.32:1.04,delay,pan,this.roadBus,.053,arch)
          this.hit(this.clunk,intensity*.241,e.front?1.77:1.56,delay+.011,pan,this.roadBus,.053,arch)
        }else{
          // A tyre can cross a small rut without hitting the bump stop.
          // Preserve each axle onset and let larger compressions hit deeper.
          const hard=clamp((intensity-.16)*1.6)
          const tone=(e?.front?1.05:.89)*(1-.14*hard)
          this.hit(this.tyre,intensity*(.67+.27*hard),tone,delay,pan,this.roadBus,.081,arch)
          if(hard>0)this.hit(e?.front?this.clunk:this.voices.clips.drop,intensity*.24*hard,
            1.16-.16*hard,delay+.041-.023*hard,pan,this.roadBus,.074,arch)
        }
        this.voices.jounce?.(e,arch,intensity,delay,inside,profile)
      }
    }
    splashSounds(this,vehicle,inside,mic)
    roadSounds(this,vehicle,cam,mic)
    this.voices.recoil?.update(vehicle,inside,mic)
    if(bay&&damage)hatchContact(this,vehicle,inside)
    // FieldAudio collects all six donors together in Battle. Rally only
    // needs a separate positional return after the first part comes off.
    const cargo=vehicle.kegs?.loose
    const panels=view&&!vehicle.track?.circuit&&(damage?.panels||cargo?.length)
    const gap=vehicle.elapsed-this.lastPanelTime
    if(this.panelMix&&(!panels||gap<0||gap>.23)){
      this.panelMix.dispose(t)
      this.panelMix=null
    }
    if(panels&&gap>0&&gap<=.23){
      this.panelMix??=fieldMix(this)
      this.panelMix.listen(view,mic)
      this.panelMix.panels(vehicle,this.lastPanelTime,inside)
      if(cargo?.length)this.panelMix.panels(vehicle,this.lastPanelTime,inside,cargo)
      this.panelMix.playPanels(rate,t)
    }
    if(damage)contactSounds(this,vehicle,inside,mic)
    else if(vehicle.impactCount>this.lastCrash||impact>this.lastHit+.14){
      const pan=vehicle.hitSide*.58,level=Math.max(.19,impact)
      this.hit(this.crash,level,vehicle.contactSurface==='steel'?1.23:.86,0,pan)
      this.hit(this.tyre,level*.49,.74,.075,pan)
      if(vehicle.contactSurface==='steel')this.hit(this.clunk,level*.55,1.8,.048,pan)
    }
    this.lastGas=gas;this.lastCrash=vehicle.impactCount;this.lastSwipe=vehicle.wiper?.strokes
    this.lastHit=impact;this.lastGear=gear;this.lastBump=vehicle.bumpCount
  }
}
