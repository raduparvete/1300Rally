import {radiatorPlume} from './damage.js'
import {rollingSound,surfaceGain} from './tyreSound.js'

const ramp=(x,low,high)=>Math.min(1,Math.max(0,(x-low)/(high-low)))
const looseContact=t=>(t.loose||0)*(1-t.lift)*ramp(t.normal,0,.52)

// Keep the coarse ground bed, gravel strikes and each side of a sheet of
// water independent. A wheel can spin above the road without touching it.
export function groundSound(v){
  let load=0
  for(const t of v.tyres)load+=ramp(t.normal,0,.72)*.25
  return Math.sqrt(load)*(1-ramp(v.excursion?.waterLoad||0,0,.26))
}

export function tyreVoices(s,clips,start){
  if(s.takes){
    const mix=rollingSound(s,clips,start)
    return {drive(set,v,cam,mic,field){
      mix.drive(set,v,cam,mic,field,groundSound(v),v.condition?radiatorPlume(v.condition):0)
    }}
  }
  const loop=(key,dest=s.roadBus,offset=0)=>s.loop(clips[key],dest,start,offset)
  const road=loop('tarmac'),hiss=loop('rubber'),damp=loop('damp')
  const scrub=loop('scrub'),locked=loop('lockup'),grind=loop('grind')
  const stones=loop('stones'),steam=loop('steam'),drag=loop('drag'),panel=loop('panel')
  const sprayBands=[-1,1].map((side,i)=>{
    const pan=s.ctx.createStereoPanner?.()
    if(pan)pan.connect(s.roadBus)
    const bus=pan||s.roadBus
    return {side,pan:pan?.pan,spray:loop('spray',bus,i*2.07),
      surge:loop('surge',bus,i*3.47),chips:loop('chips',bus,i*4.282)}
  })

  function drive(set,v,cam,mic,field){
    const inside=cam===0,hood=cam===1
    const speed=v.speed,moving=ramp(speed,0,10),fast=ramp(speed,0,125)
    const wet=v.wetness??v.climate?.wetness??0
    const rough=v.roughness||0,loose=v.gravel||0
    const tread=surfaceGain(v)
    const fall=v.excursion,ground=groundSound(v)
    const churn=fall?.waterLoad?ramp(Math.sqrt(fall.waterLoad)*fall.currentSpeed/5,0,1):0
    const spin=ramp(v.wheelSlip||0,0,.77)
    let support=0
    for(let i=0;i<2;i++){
      const front=v.tyres[2*i],rear=v.tyres[2*i+1]
      support+=(front.lift+rear.lift)*.25
      const {spray,surge,chips,pan,side}=sprayBands[i]
      const tail=Math.hypot(v.waterByWheel[2*i],v.waterByWheel[2*i+1])*.707
      const flow=Math.hypot(front.wash,rear.wash)*.707
      const fan=ground*moving*(.38*tail+.62*Math.sqrt(flow))+.89*churn
      if(pan)set(pan,mic?0:side*(field.across??1)*(inside?.66:hood?.55:.41),.02)
      set(spray.gain,fan*(.21+.38*fast),flow>.05?.012:.108)
      set(spray.rate,(.77+.42*fast+.07*fan)*field.source)
      set(surge.gain,(ground*moving*flow+1.13*churn)*(inside?.59:.51),flow+churn>.03?.008:.074)
      set(surge.rate,(.79+.41*fast-.08*flow)*field.source)
      // Debris belongs to the arch that threw it. Its pitch stays fixed
      // with speed, independent of how fast the engine is turning.
      const grit=.56*looseContact(front)+.44*looseContact(rear)
      set(chips.rate,field.source,.04)
      set(chips.gain,tread*ground*grit*ramp(speed,1,16)*(.108+.082*fast+.11*spin+.12*rough),.043)
    }

    const contact=ground*(1-.91*support)
    const rolling=contact*Math.sqrt(fast),pitch=(.68+.54*fast)*field.source
    set(road.gain,tread*rolling*(.24+.148*rough)*(1-.79*loose))
    set(road.rate,pitch,.062)
    set(hiss.gain,rolling*.104*(1-.79*loose)*(1-.65*wet))
    set(hiss.rate,pitch,.062)
    set(damp.gain,rolling*wet*.184*(1-.69*loose))
    set(damp.rate,pitch,.066)
    set(stones.rate,field.source,.07)
    set(stones.gain,tread*ground*loose*ramp(speed,1,25)*(.217+.15*fast+.19*rough)*(inside?.8:1),.061)

    // Start with coarse friction. A loaded tyre starts to sing as lateral
    // slip rises. A locked wheel has a lower, rougher sliding sound.
    const lock=v.lockup||0,slip=Math.max(v.slip,(v.wheelSlip||0)*.81,v.scrub||0,lock)
    const effort=ramp(slip,.037,1)*moving*contact
    const bite=(1-.95*loose)*(1-.56*wet)
    set(grind.gain,Math.sqrt(effort)*(.132+.093*loose+.041*fast),.032)
    set(grind.rate,field.source*(.74+.39*fast+.12*spin),.058)
    set(scrub.gain,effort*bite*(1-.62*lock)*(.142+.254*fast),.029)
    set(scrub.rate,field.source*(.728+.14*fast+.105*effort),.042)
    set(locked.gain,lock*contact*bite*moving*(.178+.24*fast),.021)
    set(locked.rate,field.source*(.86+.25*fast),.046)

    const sliding=(v.scrape||0)*moving
    const steel=v.contactSurface==='steel',c=v.condition
    const pipe=c?.tail?.scrape||0,grinding=Math.max(pipe,c?.grinding||0)
    const pitchScale=grinding>sliding?.93+.32*ramp(c?.tail?.speed||speed/3.6,1,25):
      (steel?1.09:v.contactSurface==='rock'?.78:.57)*(.76+.38*fast)
    set(drag.gain,Math.max(sliding*(steel?.57:.33),grinding*(inside?.28:.4)*(1-.37*loose)),.015)
    set(drag.rate,field.source*pitchScale)
    set(panel.gain,(sliding*.31+tread*ground*moving*rough*.184+pipe*.108)*(inside?1:.45))
    set(panel.rate,field.source)
    set(steam.gain,radiatorPlume(v)*field.vent*(inside?.042:hood?.134:.093),.055)
    set(steam.rate,field.source)
  }
  return {drive,road,hiss,damp,grind,scrub,locked,sprayBands}
}
