import {hash} from './variation.js'

// The compressor whistles with the speed of its own wheel, never with the
// road, and only carries when it moves air. Shutting the throttle on a full
// manifold opens the dump valve.
export class TurboSound {
  constructor(){this.high=0;this.ventedAt=-Infinity;this.time=null}
  update(s,set,v,cam,field,fade=1){
    const takes=s.takes
    if(!takes?.spool||!v.spec.turbo)return
    // A bigger wheel turns slower and sings lower.
    const {peak,size=1}=v.spec.turbo,to=s.space?.inlet??s.engineBus
    this.spool??=s.loop(takes.spool[0].buffer,to,s.renderTime??s.ctx.currentTime)
    const wheel=v.turbine,fill=v.boost/peak
    const place=cam===0?1:cam===1?1.1:.62+.3*field.front
    const level=place*field.inlet*fade
    set(this.spool.rate,field.source*(.62+.98*wheel)/size,.03)
    set(this.spool.gain,.46*level*wheel**2.2*(.3+.7*fill),.04)
    const t=v.track.id==='workshop'?v.elapsed:v.wiper?.clock??v.elapsed,dt=t-this.time
    if(this.time==null||dt<0||dt>.34){this.high=v.boost;this.ventedAt=-Infinity;this.time=t;return}
    if(!dt)return
    this.time=t
    this.high=Math.max(v.boost,this.high-dt*2.2)
    const shut=v.gas<.3||v.clutch>.015
    if(!v.condition?.failure&&shut&&this.high>.35&&v.boost<.8*this.high&&t-this.ventedAt>.24){
      const seed=Math.round(t*120)*31+(v.soundSeed||0),full=this.high/peak
      s.hit(s.sampler?.pick('dumpValve',seed)??takes.dumpValve[0].buffer,.74*level*full**1.3*(v.gas<.3?1:.62),(1.16-.24*full+.08*hash(seed))/size,.004,0,to,.03,undefined,seed)
      this.ventedAt=t;this.high=0
    }
  }
  rest(set){if(this.spool)set(this.spool.gain,0,.04)}
}
