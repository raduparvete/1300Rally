import {aft,racing} from './soundProfile.js'
import {cues} from './soundBank.js'
import {parts} from './parts.js'
import {drift} from './takes.js'
import {meshSound} from './powerSound.js'

const ramp=(x,a,b)=>Math.max(0,Math.min(1,(x-a)/(b-a)))
const intake=new Set(['followers','valveTrain','ram','mechanical','twins','cam','rocker','barrel','bell','trumpet',
  'rear','rearFan','sixteen','breather','snorkel','bellmouth','fanIdle','rockers','intakeCase'])

// The air cleaner is loudest as the throttle first opens. Once manifold
// pressure catches up the steady intake follows load. Sample the pedal,
// not the temporary ignition cut or the ratio change during a shift.
function induction(){
  let last,previous,pressure=0,seed
  return (v,t)=>{
    const dt=t-last
    if(!(dt>=0&&dt<=.21)||v.soundSeed!==seed||v.clutch>.01||v.condition?.failure)pressure=0
    else if(dt>0){
      const decay=Math.exp(-dt/.145)
      pressure=pressure*decay+Math.max(0,v.gas-previous)*.145*(1-decay)/dt
      pressure=Math.min(pressure,v.gas)
    }
    previous=v.gas;last=t;seed=v.soundSeed
    return pressure
  }
}

// Crossfade neighbouring speed ranges. The dominant exhaust takes keep
// their individual firing differences. Avoid stacking several copies of
// the same fundamental, especially the short fallback clips.
function recordedMotor(w,v,profile,crank,load,shift,sport,draw,pulse,tilt,opening){
  const idle=ramp(crank,940,1380)
  const low=ramp(crank,1560,2160)
  const mid=ramp(crank,2110,2920)
  const upper=ramp(crank,3480,4510)
  const high=ramp(crank,4510,5630)
  const free=ramp(crank,5420,6820)
  const drive=ramp((v.shaftForce||0)*(v.gear<0?-1:1)/v.spec.mass,.15,3.8)
  const push=load*(.75+.25*drive)
  const drag=(1-load)**2*(1-shift)*ramp(crank,1470,2410)
  const tappets=(1-.64*load)*(1-.3*shift)*(.85+.34*pulse)
  const induction=load**1.48*(.77+.39*drive)+opening*1.35
  const body=.67+.32*push-.18*drag
  const lowBand=Math.sqrt(idle*(1-low))
  const roadBand=Math.sqrt(low*(1-mid))
  const working=Math.sqrt(mid*(1-upper))
  const top=Math.sqrt(upper*(1-high))
  const full=Math.sqrt(high)
  const rough=.19+.57*tilt+.24*drive
  w.tickover=.83*Math.sqrt(1-idle)
  w.fanIdle=(.37+.16*draw)*(1-idle)
  w.breather=(.23+.16*pulse)*(1-idle)
  w.followers=.13*tappets*(1-idle)
  w.lug=(.84+.13*push)*Math.sqrt(idle*(1-mid))
  w.manifold=(.29+.48*push)*lowBand
  w.advance=.19*lowBand*(1-load)
  w.road=body*.87*roadBand
  w.ram=.22*roadBand*load
  w.valveTrain=.15*tappets*idle*(1-mid)
  w.intakeCase=lowBand*(.12+.57*induction)
  w.rockers=.23*tappets*low*(1-upper)
  w.rocker=.23*tappets*mid*(1-.73*high)
  // Two long, differently paced recordings share the middle register.
  // Changes in shaft torque bring forward the rougher of the two.
  w.primary=.94*working*body*Math.sqrt(1-rough*.87)
  w.secondary=.94*working*body*Math.sqrt(rough*.87)
  w.rasp=.48*working*push*(.51+.74*pulse)
  w.thrum=.53*Math.sqrt(mid*(1-high))*(.78+.38*push+.22*draw)
  w.torque=working*(.15+.18*push)
  w.hard=(.24+.51*push)*upper**.5*(1-high)*(.76+.41*draw)
  w.collector=.47*top*push*(.54+.7*tilt)
  w.bark=(.28+.28*push)*top
  w.valveFloat=(.51+.24*push)*Math.sqrt(upper)*(1-.57*high)
  w.openPipe=full*(.61+.28*push)*(1-.39*free)
  w.hotPipe=full*(.21+.34*push)*(.63+.57*draw)
  w.pull=.19*full*(1-tilt)
  w.header=full*(.12+.19*sport)*tilt
  w.wail=free*(.24+.51*sport)*load
  w.liftOff=.22*drag*mid
  w.coasting=drag*(.62+.23*tilt)*(1-.54*high)
  // The intake colour changes with throttle opening. Preserve a little
  // rocker and manifold noise on a closed throttle.
  w.snorkel=(.08+.43*induction)*low*(1-.8*mid)*(1-upper)
  w.barrel=(.12+.53*induction)*Math.sqrt(mid)*(1-high)
  w.bell=.26*induction*working*(.64+.65*draw)
  w.bellmouth=.29*induction*Math.sqrt(upper)*(1-.61*free)
  w.mechanical=.19*(1-.42*load)*working
  w.twins=(.19+.45*sport)*full*induction
  w.cam=.25*sport*low*load*(1-upper)
  w.race=.36*sport*roadBand*push
  w.trumpet=profile.twinCarbs?sport*(.07+.44*induction)*mid:0
  w.sixteen=profile.sixteenValve?(.17+.46*induction)*mid:0
  w.rearFan=profile.rearEngine?(.22+.28*load)*idle*(1-mid):0
  w.rear=profile.rearEngine?(.26+.26*load)*mid*(1-.81*high):0
  w.truck=v.spec.pickup&&!sport?(.21+.35*load)*mid*(1-.65*high):0
}

// The 1100 and the Maxi lose their engine cover at the opposite end.
export function engineCover(v,profile,field,cam){
  const behind=aft(profile),mask=behind?parts.boot:parts.bonnet
  if(!(v.condition?.missing&mask))return
  const exposed=cam===0?.34:cam===1&&behind?.13:1
  field.inlet*=1+.44*exposed
  field.tone*=1+.51*exposed
  field.vent*=1+.47*exposed
}

// Take up the clearance once as the differential swaps from reverse
// torque to drive or back. Ignore oscillations around zero shaft load.
export function drivelineSounds(s,v,inside){
  const at=v.elapsed,clips=s.voices.clips
  // At high refresh or in slow motion several renders can share a tick.
  if(at===s.gearTime)return
  const continuous=at>s.gearTime&&at-s.gearTime<.21
  const force=v.shaftForce/v.spec.mass
  const sign=force>.51?1:force<-.36?-1:0
  if(!continuous){
    s.torqueSide=sign
    s.lastLash=at
  }else if(!v.condition?.failure){
    if(v.drive?.coupled!==s.coupled&&v.spec.driven==='4x4'&&v.speed>2){
      s.hit(clips.catch,inside?.148:.082,v.drive.coupled?.77:1.04,.01,.09,s.engineBus,0)
      s.lastLash=at
    }
    if(v.gear!==s.lastGear||v.clutch>.01||v.limiting){
      s.torqueSide=0
      s.lastLash=at
    }else if(sign){
      if(s.torqueSide===-sign&&at-s.lastLash>.39&&v.speed>9){
        const gain=(inside?.091:.048)*(1+(v.condition?.gearbox||0))
        s.hit(clips.loose,gain,sign===1?.83:1.13,.004,-.11,s.engineBus,0)
        s.lastLash=at
      }
      s.torqueSide=sign
    }
  }
  s.gearTime=at
  s.coupled=v.drive?.coupled
}

// Match the differential input to the average tread speed on its two
// outputs. A locked front axle must go quiet even while the car slides.
function outputSpeed(v){
  const [lf,lr,rf,rr]=v.tyres
  const axle=v.spec.driven
  const speed=axle==='4x4'&&v.drive.coupled?(lf.speed+lr.speed+rf.speed+rr.speed)*.25:
    axle==='rear'||(axle==='4x4'&&!v.spec.centreDiff)?(lr.speed+rr.speed)*.5:(lf.speed+rf.speed)*.5
  return Math.abs(speed)*v.spec.finalDrive/(2*Math.PI*v.spec.wheelRadius)
}

// Keep one mean firing rate (rpm / 30 Hz). The long takes retain the
// small timing differences between cylinders within each recording.
export function powertrain(sound,clips,start){
  const engine=[]
  const extra=sound.takes
  const opening=induction()
  const add=(name,buffer,rpm)=>{
    const air=intake.has(name)
    const voice=sound.loop(buffer,air?sound.inlet:sound.pipe,start)
    voice.rate.value=875/rpm
    engine.push({...voice,rpm,name,air})
  }
  if(extra){
    for(const [name,items] of Object.entries(extra)){
      // The landscapes sit in the same library but are pairs, not takes.
      if(name==='places')continue
      for(const {buffer,rpm} of items)if(rpm)add(name,buffer,rpm)
    }
  }else{
    for(const [name,[,,firings]] of Object.entries(cues)){
      if(firings)add(name,clips[name],30*firings/clips[name].duration)
    }
  }
  const weights={}
  const box=sound.space?.shift??sound.engineBus
  const gears=sound.loop(extra?.cog[0].buffer??clips.gears,box,start)
  const trailing=extra&&sound.loop(extra.coastgear[0].buffer,box,start)
  const breath=extra&&sound.loop(extra.vacuum[0].buffer,sound.inlet,start)
  const mesh=extra?.jetAir&&meshSound(sound,start,box)
  function drive(set,v,crank,load,cam,shift,field,profile,startFade=1){
    const interior=cam===0,hood=cam===1
    const race=racing(profile)
    const sport=profile.weber?1:profile.sixteenValve?.64:race?.75:profile.rearEngine?.17:0
    const pickup=v.spec.pickup
    const idle=ramp(crank,920,1450)
    const mid=ramp(crank,1670,3250)
    const upper=ramp(crank,3290,5060)
    const high=ramp(crank,3950,6100)
    const clock=v.track.id==='workshop'?v.elapsed:v.wiper?.clock??v.elapsed
    const seed=v.soundSeed||0
    const draw=drift(clock*.79+crank/1304,147+seed)
    const pulse=drift(clock*3.71+crank/1130,873+seed)
    const pressure=extra?opening(v,clock):0
    if(extra){
      const tilt=drift(clock*.33+crank/1730,4021+seed)
      recordedMotor(weights,v,profile,crank,load,shift,sport,draw,pulse,tilt,pressure)
    }else{
      const lower=ramp(crank,1200,2030)
      const onCam=ramp(crank,2390,4480)
      // Loud induction masks the quiet tappets on a throttle blip. Keep
      // them on the idle and cruise bands where the recorded timbre fits.
      const valve=(1-.70*load)*(1-.47*shift)*(profile.rearEngine?1.19:pickup?.78:1)
      const throttle=.39+.61*load
      const coast=(1-load)*ramp(crank,2100,3860)*(1-shift)
      // Let the exhaust keep its low orders as the intakes open up.
      // The extra inlet on the twin-carb cars comes in under load.
      weights.tickover=.76*(1-idle)**.63
      weights.advance=(.18+.47*idle)*(1-lower)**.65
      weights.road=(.29*idle+.5*lower)*(1-.91*mid)*(1-.98*upper)
      weights.hard=.79*mid*(1-upper)**.67*(1-.46*coast)
      weights.pull=.78*upper**.73*(1-.36*coast)*(1-.46*sport*high)
      weights.liftOff=.52*coast
      weights.followers=valve*.156*(1-ramp(crank,1070,1610))
      weights.valveTrain=valve*.104*idle*(1-ramp(crank,1940,3100))
      weights.ram=(.19+.32*load+.15*sport)*lower*(1-onCam)**.75
      weights.mechanical=(.29+.29*load+.16*sport)*mid*(1-.86*high)
      weights.twins=(.08+.77*sport)*throttle*(.21*upper+.79*high)
    }
    if(profile.m207){
      weights.tickover*=1.2
      weights.followers*=1.35
      weights.truck=(.2+.47*load)*ramp(crank,960,1950)
      weights.hard*=.66
    }
    const pipe=(hood?.58:interior?.79:1.04-.35*field.front)*field.pipe*(pickup?1.11:1)
      *(1+.72*(v.condition?.exhaust||0))
    const inlet=(hood?1.31:interior?.78:.47+.39*field.front)*field.inlet*(pickup&&!race?.72:1)
    const volume=startFade*(1-.25*shift)*(.56+.174*load+.066*mid)*(1-.09*high*sport)
    const wander=.69*(drift(clock*1.41,985+seed)-.5)+.31*(pulse-.5)
    const firing=crank*(extra?1+wander*(.005+.023*(1-idle)):1)
    for(const voice of engine){
      const speed=firing/voice.rpm
      set(voice.rate,field.source*speed,.014)
      // Let the recorded timbre retire before a speed change makes a
      // valve sound like a whistle or a low growl like a tape slowdown.
      const fit=extra?ramp(speed,.56,.81)*(1-ramp(speed,1.27,1.71)):1
      const gain=fit*weights[voice.name]*volume*(voice.air?inlet:pipe)
      set(voice.gain,gain,voice.air?.014:.026)
    }

    // Gear mesh follows shaft speed, even when the clutch is released.
    const shaft=outputSpeed(v)
    mesh?.(set,v,field,cam,shaft,load,shift,sport,inlet,draw,mid,upper,pulse,startFade,pressure)
    const reverse=v.gear<0
    set(gears.rate,field.source*Math.min(3.2,.21+shaft*(reverse?.096:.03)),.023)
    set(gears.gain,ramp(shaft,.55,9.3)*(reverse?.184:.043+.077*load+.021*sport)
      *(mesh?.12:.35)*(pickup?1.23:1)*(1+1.14*(v.condition?.gearbox||0))
      *(interior?1:hood?.69:.36)*(1-.7*shift),.038)
    if(extra){
      const linked=1-shift,gear=Math.max(1,v.gear)
      const drag=ramp(shaft,2,17)*(1-load)*linked
      set(trailing.rate,field.source*Math.min(3.1,.23+shaft*.027),.024)
      set(trailing.gain,drag*(interior?.062:.029)*(1.12-.097*gear+.28*sport),.064)
      set(breath.rate,field.source*(.68+.46*mid+.18*upper+.04*draw),.05)
      set(breath.gain,volume*inlet*load**1.5*(.032+.052*mid+.026*sport),.021)
    }
  }
  return {engine,drive}
}
