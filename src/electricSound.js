// Mechanical shaft, four pole pairs, inverter harmonics and reduction mesh.
// No idle loop. Torque excites the electrical orders, regeneration brings
// out the higher whine, and the reduction gear keeps turning on overrun.
const orders=[1,4,8,16,21]
export function motorMix(rpm,load,regen,pace=1){
  const turn=rpm/60*pace, moving=Math.min(1,rpm/560)
  const levels=[.043+.038*load,.046+.085*load,.023+.03*load+.044*regen,
    .008+.018*load+.015*regen,.008+.01*load]
  return orders.map((order,i)=>{
    const hz=turn*order
    return {hz:Math.max(18,hz),level:levels[i]*moving*Math.min(1,hz/70)/(1+(hz/1800)**2)}
  })
}
export function electricDrive(sound){
  const {ctx}=sound
  const voices=orders.map(()=>{
    const oscillator=ctx.createOscillator(),amp=ctx.createGain()
    amp.gain.value=0
    oscillator.connect(amp).connect(sound.evBus)
    oscillator.start()
    return {frequency:oscillator.frequency,gain:amp.gain}
  })
  return {
    rest(set){for(const v of voices)set(v.gain,0,.012)},
    drive(set,v,load,cam,field){
      const regen=v.drive?.kilowatts<0?1-load:0
      const mix=motorMix(v.rpm,load,regen,field.source)
      const level=v.condition?.failure?0:cam===1?1.55:cam===0?1.3:1.42
      voices.forEach(({frequency,gain},i)=>{
        set(frequency,mix[i].hz,.028)
        set(gain,level*mix[i].level,.046)
      })
    }
  }
}
