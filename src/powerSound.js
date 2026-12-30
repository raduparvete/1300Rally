import {racing} from './soundProfile.js'
import {hash} from './variation.js'

const sat=x=>Math.min(1,Math.max(0,x))

// The gearbox input follows the engaged ratio. The differential still
// turns during a shift, even when the clutch has disconnected the engine.
export function meshSound(s,start,box){
  const voice=(name,i=0,dest=box)=>s.loop(s.takes[name][i].buffer,dest,start)
  const low=voice('lowMesh'),high=voice('highMesh'),reverse=voice('idler')
  const over=voice('backDrive'),race=voice('closeBox'),bearing=voice('inputShaft')
  const air=voice('jetAir',0,s.inlet),roar=voice('jetAir',1,s.inlet)
  return (set,v,field,cam,shaft,load,shift,sport,inlet,draw,mid,upper,pulse,fade,pressure=0)=>{
    const g=v.gear,ratio=g<0?v.spec.reverse:v.spec.ratios[g-1]||0
    const input=shaft*ratio
    // The final drive reverses the sign of shaft force in reverse.
    const force=(g<0?-1:1)*(v.shaftForce||0)/v.spec.mass
    const torque=sat(force*.37),drag=sat(-force*1.6)
    const coupled=(1-shift)*sat(shaft/5.5)
    // Keep the teeth well under the exhaust. Any louder and their note,
    // which climbs with road speed, passes for a turbo.
    const body=(cam===0?.3:cam===1?.24:.14)*(1+.63*(v.condition?.gearbox||0))
    const bite=body*coupled*(.23+.49*torque+.38*load)*(1-.74*drag)
    const whir=.24+input*.0139
    const play=(voice,level,rate,release=.044)=>{
      set(voice.rate,field.source*Math.min(3.2,rate),.021)
      set(voice.gain,level,release)
    }
    // One main gear pair at a time. Let the close-ratio set replace
    // part of the production whine, and the coast faces take over on lift.
    const production=g>0?bite*(1-.64*sport):0
    const blend=g===1?1:g===2?.79:g===3?.14:0
    play(low,.179*production*blend,whir*1.24)
    play(high,.144*production*(1-blend),.15+input*.015+shaft*.003)
    play(race,g>0?.135*bite*sport:0,whir)
    play(reverse,g<0?.254*bite:0,.23+.023*input)
    play(over,.121*coupled*body*(.16*(1-load)+.89*drag),.29+input*.015+.002*shaft)
    play(bearing,.041*body*sat(v.rpm/810)*(.84-.54*load+.28*shift),.66+v.rpm*.000154)

    // Let the same pressure change that opens the intake briefly
    // bring the jet air forward. Leave only a quiet hiss at equilibrium.
    const burst=sat((pressure-.08)*1.76)
    const breath=fade*inlet*load**1.64*(.16+.183*mid+.056*upper+.051*sport)*(.12+.68*burst)
    play(air,breath*(1.17-.56*draw),.63+.29*mid+.17*upper+.135*pulse,.017)
    play(roar,breath*(.39+.65*draw+.31*sport),.79+.26*mid+.21*upper+.06*draw,.028)
  }
}

// Track a throttle stroke over several frames. An automatic gear change
// reduces engine load without moving the pedal. It mustn't fake a lift.
export function powerEvents(s){
  let last,low,high,gas,gear,clutch,opened,lifted,heated,trail,engaging,drawing,closed
  function reset(){
    last=undefined
    trail=engaging=null
    drawing=false
    opened=lifted=closed=-Infinity
    heated=0
  }
  reset()
  function update(v,profile,cam,field){
    const t=v.track.id==='workshop'?v.elapsed:v.wiper?.clock??v.elapsed
    const dt=t-last,now=v.gas
    if(dt===0)return
    const quiet=s.muted||!s.level||s.settings?.engineVolume===0
    if(!(dt>0&&dt<=.22)||v.condition?.failure){
      reset()
      last=t;low=high=gas=now;gear=v.gear;clutch=v.clutch
      return
    }
    const inside=cam===0,hood=cam===1
    const race=racing(profile)
    const rev=sat((v.rpm-v.spec.idle)/(v.spec.redline-v.spec.idle))
    const strength=sat((v.rpm-1560)/(v.spec.redline*.75-1560))
    const at=Math.round(t*120)+v.gear*4721+(v.soundSeed||0)
    const r=n=>hash(at+n*1171)
    const box=s.space?.shift??s.engineBus
    const open=s.space?.pipe??s.pipe
    // Big carburettors and a short pipe crackle. A road car only mutters.
    // The Logans are fuel-injected: no gulp, and the catalyst keeps it quiet.
    const injected=!!profile.logan,cup=profile.logan==='cupa'
    const crack=race?1.9:cup?.95:injected?.24:.85
    const intake=(inside?1.03:hood?1.28:.65+.27*field.front)*field.inlet
    const exhaust=(inside?.93:hood?.69:1.27-.42*field.front)*field.pipe*(race?1.22:1)
    const mechanical=inside?.81:hood?.49:.31
    function hit(name,level,pitch,delay,to,salt){
      const seed=at+salt*191
      const clip=s.sampler.pick(name,seed)
      level*=.88+.23*r(salt)
      pitch*=.91+.18*r(salt+1)
      const sent=quiet?null:s.hit(clip,level,pitch,delay,0,to,0,undefined,seed)
      // The visible pipe answers the very recording that plays, silenced
      // or not. Its strength leaves out where the listener happens to sit.
      if(to===open||to===s.pipe)
        s.tail?.fire(name,level/exhaust,sent?.buffer??clip,t+delay,(s.speed??1)/(pitch*(field.source||1)))
    }
    const opening=(now-gas)/dt
    const change=gear!==v.gear
    const shifting=change||v.clutch>.015
    heated+=(now*(.22+.78*rev)-heated)*(1-Math.exp(-dt*(now>.52?3.7:1.32)))
    if(change){
      trail=null
      const backwards=v.gear<0||gear<0
      const down=v.gear<gear&&!backwards
      const cross=!backwards&&Math.ceil(gear/2)!==Math.ceil(v.gear/2)
      const span=Math.max(.12,v.clutch||.23)
      const snap=.82+.17*rev+.16*r(1)
      hit('withdraw',.31*mechanical,snap,0,box,8)
      if(cross)hit('gateOver',.28*mechanical,1.14*snap,.22*span,box,14)
      if(down||(!backwards&&r(6)<.39))
        hit('synchronizer',mechanical*(down?.254:.132),.76+.56*rev,.32*span,box,15)
      hit(backwards?'reverseSlot':v.gear%2?'gateIn':'gateBack',.55*mechanical,snap,
        span*(.46+.19*r(3)),box,10)
      if(!down&&!backwards&&rev>.61&&gas>.66&&r(79)<(race?.83:.44))
        hit(race?'report':'chuff',(race?.62*rev:.34)*exhaust,.92+.2*rev,.043,race?open:s.pipe,30)
      engaging={intensity:.24+.21*rev+.09*gas,at:t}
    }
    if(engaging&&!change&&clutch>.066&&v.clutch<=.066){
      hit('plate',engaging.intensity*mechanical,.86+.18*now,.004,box,32)
      if(now>.46&&r(42)<.62)hit('driveKnock',.19*mechanical,1.07,.041,box,33)
      engaging=null
    }
    if(engaging&&t-engaging.at>.35)engaging=null
    // Retain a short pedal range, even if an input arrives late. The
    // envelope measures how abruptly the throttle plate was opened.
    low=Math.min(now,low+dt*.54)
    high=Math.max(now,high-dt*.42)
    // One intake accent per continuous stroke, even on a long roll-on.
    if(opening<.42)drawing=false
    if(!drawing&&!shifting&&now>.42&&now-low>.255&&opening>.83&&t-opened>.29){
      const jab=sat(.32+opening*.118+(now-low)*.29)
      const gain=intake*jab*(.71+.28*rev)
      const snap=opening>3.5
      if(snap&&!profile.sixteenValve&&r(51)<.74)
        hit('butterfly',.096*gain,1.09,.001,s.inlet,11)
      hit(profile.twinCarbs||profile.race?'chokes':'draw',gain*(race?.222:injected?cup?.085:.05:.201),.77+.39*rev,.004,s.inlet,4)
      if(snap&&r(52)<.81)
        hit('tipIn',gain*(.105+.072*r(12)),.89+.31*rev,.016+.033*r(7),s.space?.inlet??s.inlet,5)
      opened=t;low=now;drawing=true
    }
    if(now>.32||shifting||v.rpm<1580)trail=null
    // The pedal can close while the box is still between two gears. Keep
    // that lift until the clutch is home, then let the pipe answer it.
    const shut=now<.39&&high-now>.29&&opening<-.67
    if(shut&&shifting)closed=t
    const late=!shifting&&now<.2&&t-closed<.42
    if(now>.39||late)closed=-Infinity
    if(!shifting&&(shut||late)&&strength>.074&&t-lifted>.39){
      const fuel=sat(.11+.44*heated+.41*strength+.15*(high-now))
      const weight=(.42+.41*fuel)*exhaust
      // Only a quick closure after a loaded pull leaves enough hot
      // mixture for sharp afterfire. A small roll-off just murmurs.
      if(heated>.21&&fuel>.48&&(late||high-now>.4&&opening<-1.65)){
        const strong=r(18)<(race?.71:.33)*fuel
        // A bang leaves the tail pipe at full bandwidth. Only the soft
        // murmurs still come through the silencer.
        hit(strong?'report':'chuff',weight*(strong?crack*1.1:1)*(.57+.37*strength),.74+.37*rev,.021+.032*r(2),strong?open:s.pipe,17)
        if(r(8)<.19+.57*fuel)
          hit('burble',weight*crack*(.62+.4*r(9)),.79+.35*rev,.04+.06*r(11),open,18)
        // Let the crack pass the main pipe's low-pass at the rear emitter.
        hit('spark',weight*crack*(.62+.6*fuel),.89+.26*rev,.03+.065*r(20),open,20)
        trail={next:t+.105+.106*r(23),value:fuel,left:Math.floor(fuel*(1.1+3.1*r(24)+(race?1.6:0)))}
      }else{
        hit(r(16)<fuel?'burble':'chuff',weight*(.16+.24*heated),.74+.33*rev,.038+.056*r(2),s.pipe,17)
        trail=null
      }
      lifted=t;high=now
    }
    if(trail&&t>=trail.next){
      if(trail.left>0){
        trail.left--
        const sharp=r(36)<.62
        hit(sharp?'spark':'chuff',exhaust*trail.value*(sharp?crack*.9:.44),.76+.38*r(25),
          .006,sharp?open:s.pipe,37)
        trail.value*=.69+.17*r(26)
        trail.next=t+.045+.168*r(27)
      }else trail=null
    }
    last=t;gas=now;gear=v.gear;clutch=v.clutch
  }
  return {update,reset}
}
