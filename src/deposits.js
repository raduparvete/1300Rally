// Residue belongs to the vehicle. Tyre order is LF, LR, RF, RR.
// Integrate the supply against the still exposed area, and wash off only
// what's already there. A stationary car can dry or rinse, never throw.
const sat=x=>Math.max(0,Math.min(1,x))
const settle=(amount,supply,rinse)=>sat(amount+(1-amount)*supply-amount*rinse)
export class Deposits{
  constructor(){
    this.dust=[0,0,0,0]
    this.mud=[0,0,0,0]
    this.silt=[0,0,0,0]
    this.grit=[0,0,0,0]
    this.damp=[0,0,0,0]
    this.burst=[0,0,0,0]
    // Snow that has caked on, whatever lies below it.
    this.snow=[0,0,0,0]
    // Dry and wet spray in pairs, first left then right.
    this.nose=[0,0,0,0]
    // Cleared paths through the remaining coat. They survive drying until
    // fresh material fills them, even after a camera change or replay seek.
    this.runoff=[0,0,0,0]
    this.scour=[0,0,0,0]
  }
  fork(){
    const copy=new Deposits()
    for(const key of Object.keys(copy))copy[key]=this[key].slice()
    return copy
  }
  snapshot(){
    // Detached panels keep a plain, immutable record across replay and service.
    const copy={}
    for(const key of Object.keys(this))copy[key]=Object.freeze(this[key].slice())
    return Object.freeze(copy)
  }
  // Rain arrives from above, tyre spray and river water from below.
  // Both doses are integrated over this step. Loose material goes first,
  // then the clay softens as the panel wets through.
  rinse(i,rain,splash){
    const flow=rain+splash
    if(flow<=0)return 0
    const damp=this.damp[i]
    this.damp[i]+=sat(5*splash)*(1-damp)
    const dust=this.dust[i]*sat(2.65*flow)
    this.dust[i]-=dust
    // A little dust binds as paste under the first drops. A sheet of
    // clean water carries it away instead of painting the car brown.
    const paste=dust*.22*rain/flow
    this.mud[i]=settle(this.mud[i],paste,sat(flow*(.57+.43*damp)))
    this.silt[i]*=1-sat(1.94*flow)
    this.grit[i]*=1-sat(1.38*flow)
    this.burst[i]*=1-sat(1.23*flow)
    this.snow[i]*=1-sat(1.1*flow)
    this.runoff[i]+=sat(1.85*rain)*(1-this.runoff[i])
    this.scour[i]+=sat(2.16*splash)*(1-this.scour[i])
    // Only the front contact patches feed the nose. A rear wheel must
    // not rinse the wet half of a bonnet on the other end of the car.
    if(i%2===0){
      this.nose[i]*=1-sat(2.8*rain+1.15*splash)
      this.nose[i+1]*=1-sat(1.8*rain+.83*splash)
    }
    return sat(flow)
  }
  redeposit(i,amount){
    const left=1-sat(amount)
    this.runoff[i]*=left
    this.scour[i]*=left
  }
  wheel(i,t,thrown,water,spin,rain,dt){
    const dist=t.bare||t.normal<.1?0:dt*thrown
    // Clean snow leaves no stain. Only the mud and gravel in it do.
    const bed=t.snow
    const loose=bed?sat(bed.mud+(bed.kind==='gravel'?.8*bed.bare:0)+.08*bed.slush):sat(Math.max(t.loose,.72*(t.coating||0)))
    const slip=sat((spin+Math.abs(t.vy||0))*.13)
    const cut=t.shoulder
    // The pressure uses the free depth left by the leading wheel. The
    // short water tail is weaker than a loaded tyre cutting a deep pool.
    const pool=sat((t.wash||0)*Math.max(t.water||0,water))
    const wet=sat(t.wet*(1+.48*cut)+.58*water)
    const turn=dist*(1+.64*slip+.86*cut)
    const fines=turn*loose
    const spray=dist*(.0017*wet+.0036*water+.029*pool)
    const moisture=sat(rain+spray*4/Math.max(.0001,dt))
    const damp=this.damp[i]
    this.damp[i]=sat(damp+(moisture-damp)*dt*(moisture>damp?1.72:.028+.013*thrown/22))
    const shower=rain*(.045+.05*rain)*(dt+.015*dist)
    const sheet=dist*(.019*water+.144*pool)*(1-loose)
    const wash=this.rinse(i,shower,sheet)
    const dry=(1-wet)*(1-wet)
    const dust=(.0032*fines+.00015*dist)*dry
    const clay=fines*(.0029*wet+.005*water+.018*pool)
    // A wet road carries a thin film of grit. Only dirty spray carries
    // heavy sediment. A clear pool must not add a permanent brown fan.
    const silt=loose*spray+(1-loose)*dist*.0017*t.wet*(1-water)*(1-.86*rain)
    const grit=fines*(.00125+.003*slip)
    this.dust[i]=settle(this.dust[i],dust,dist*.000092)
    this.mud[i]=settle(this.mud[i],clay,dist*.00014)
    this.silt[i]=settle(this.silt[i],silt,.00054*dist)
    this.grit[i]=settle(this.grit[i],grit,.00031*dist)
    this.burst[i]=settle(this.burst[i],.13*fines*pool,.00032*dist)
    this.redeposit(i,dust+clay+silt+grit)
    if(bed){
      const powder=dist*(bed.loose+.36*bed.packed)*(.0028+.0046*slip)*(i%2?1.55:1)
      this.snow[i]=settle(this.snow[i],powder,dist*(.0010*bed.slush+.0002*bed.bare))
    }
    return wash
  }
  // A bank bursts over the nose and packs the arch on the side that hit it.
  pack(side,force,dt){
    for(const i of [0,2])this.snow[i]=settle(this.snow[i],dt*force*((i?side:-side)>0?5.4:2.3),0)
  }
  // Strong short bursts share their timing and side with the arch sounds.
  strike(i,kind,force){
    // Water mass and sediment are already integrated by wheel(). The
    // leading edge of a wave only leaves an immediate wet sheen.
    if(kind==='water'){
      this.damp[i]=settle(this.damp[i],force*.68,0)
      return
    }
    const layer=kind==='mud'?this.mud:this.grit
    layer[i]=settle(layer[i],force*.049,0)
    this.redeposit(i,force*.049)
    // Occasional high fans reach the waist and backlight. Smaller dry
    // impacts stay near the road even when the arches are saturated.
    const lift=kind==='mud'?.17:.036
    this.burst[i]=settle(this.burst[i],force*force*lift,0)
  }
  plume(side,dry,wet,dt){
    for(let i=0;i<4;i+=2){
      const amount=dt*(1+(i?side:-side)*.87)
      const mist=amount*wet
      this.nose[i]=settle(this.nose[i],amount*dry*1.27,mist*2.7)
      this.nose[i+1]=settle(this.nose[i+1],mist*(.12+1.56*sat(8*dry)),mist*1.31)
    }
  }
}
