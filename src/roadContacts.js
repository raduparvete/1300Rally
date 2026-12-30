import {clamp} from './stages.js'
import {hash as scatter} from './variation.js'
import {FloorDebris,debrisMaterial} from './floorDebris.js'

// The solver owns the contact times. The mixer can miss a frame, switch
// microphones or go back to a checkpoint without throwing different stones.
const sat=x=>clamp(x,0,1)

export class RoadContacts{
  constructor(){
    this.events=[]
    this.floor=new FloorDebris()
    this.count=0
    this.archAt=[-1,-1]
    this.waterAt=[-1,-1]
    this.brushAt=[-1,-1]
    this.touch=[null,null]
    this.air=[0,0]
    this.screenLoad=0
    this.screenAt=-1
    this.bankAt=-1
    this.bankFrom=-1
    this.bankPeak=0
    this.bankLoad=0
  }
  fork(){
    const log=Object.assign(Object.create(RoadContacts.prototype),this)
    log.floor=this.floor.fork()
    for(const k of ['events','archAt','waterAt','brushAt','touch','air'])log[k]=this[k].slice()
    return log
  }
  add(at,kind,side,front,force,material){
    const id=++this.count
    const seed=scatter(Math.round(at*120)*3571+id*197+Math.round(side*53))
    if(this.events.length===16)this.events.shift()
    // Tape checkpoints share completed contacts but never their list.
    this.events.push(Object.freeze({at,kind,side,front,force:sat(force),seed,material}))
  }
  // One arrival for each axle. A short gap in tyre load over a road
  // joint is already audible via the suspension and isn't a jump.
  land(v,axle,dt){
    const l=v.tyres[axle],r=v.tyres[axle+2]
    const sum=l.normal+r.normal
    if(sum<.075){
      this.air[axle]+=dt
      return
    }
    const hang=this.air[axle]
    this.air[axle]=0
    if(hang<.082||l.bare&&r.bare)return
    const fall=Math.max(0,-v.shake)
    this.add(v.elapsed,'landing',(r.normal-l.normal)/sum,!axle,.13+.98*hang+.151*fall)
  }
  wheel(v,t,i,dt){
    if(t.bare||t.normal<.1||v.excursion){
      t.scoop=0
      t.wave=0
      return
    }
    const along=Math.abs(t.vx??v.u)
    const slip=Math.min(31,Math.abs((t.vx??v.u)-t.speed))
    const speed=Math.hypot(along,t.vy||0)
    const at=v.elapsed,k=i>>1
    // Same threshold as the spray fan. Keep the pressure peak for the
    // first few ticks of a crossing. Long pools have one leading edge.
    const head=t.freeDepth>1.3&&along>5.4&&t.wash>.16?
      Math.min(1.35,t.wash)*Math.sqrt(1-Math.exp(-.157*(t.freeDepth-1.3))):0
    if(head>0&&!t.wave)t.waveAt=at
    if(t.wave>=0)t.wave=Math.max(t.wave,head)
    if(t.wave>0&&(!head||at-t.waveAt>=.033)){
      if(t.wave>.077&&at-this.waterAt[k]>.185){
        const force=.13+.81*t.wave
        this.add(at,'water',t.side,t.front,force,debrisMaterial(t,'water'))
        v.film.deposits.strike(i,'water',force)
        this.waterAt[k]=at
      }
      t.wave=-1
    }
    if(!head)t.wave=0

    // A tyre leaving a cut keeps throwing material until its tread
    // coating wears off. Revving with the clutch open throws nothing.
    const dirt=Math.max(t.loose,.72*(t.coating||0))
    const drive=speed+.76*slip
    if(drive<3.1||dirt<.04){
      t.scoop=0
      return
    }
    const load=sat((t.normal-.09)*1.48)*(1-.9*t.lift)
    const dist=dt*drive*load*dirt
    const entering=t.shoulder>.28&&t.scoop<=.28
    t.scoop=t.shoulder
    t.gritRun+=dist*(1+.93*t.shoulder+.56*sat((slip+Math.abs(t.vy||0))/7))
    if(!entering&&t.gritRun<t.gritGap||at-this.archAt[k]<.135)return
    if(load<.19)return
    const seed=scatter(((t.station??v.s)*47|0)+i*1301+this.count*3191+v.track.length)
    const damp=sat(.74*t.wet+.56*t.water+.36*t.shoulder*t.wet)
    const mud=damp>.17&&(entering||seed<damp*.91)
    const force=(.23+.72*sat((drive-2)/24)+.19*sat(slip/9))*(.58+.42*load)*(.65+.35*dirt)
    const hit=force*(entering?1.27:.66+.5*seed)
    const kind=mud?'mud':'stone'
    this.add(at,kind,t.side,t.front,hit,debrisMaterial(t,kind))
    v.film.deposits.strike(i,mud?'mud':'stone',hit)
    t.gritGap=7.6+55*scatter((seed*16384)|0)
    t.gritRun=0
    this.archAt[k]=at
  }
  // Each fresh bite into a snow bank, logged at its peak a moment after the
  // bumper goes in. The load then follows the snow, so brushing along the
  // bank stays one long sound until the car suddenly digs deeper.
  bank(v,dt){
    const force=v.plough||0,at=v.elapsed
    if(this.bankFrom<0&&force>this.bankLoad+.12&&at-this.bankAt>.34)this.bankFrom=at
    if(this.bankFrom>=0){
      this.bankPeak=Math.max(this.bankPeak,force)
      if(at-this.bankFrom<.05)return
      this.add(at,'bank',v.ploughSide,v.u>=0,this.bankPeak,'snow')
      this.bankLoad=this.bankPeak
      this.bankAt=at;this.bankFrom=-1;this.bankPeak=0
    }
    this.bankLoad+=(force-this.bankLoad)*(1-Math.exp(-4.4*dt))
  }
  step(v,dt){
    if(v.track.winter)this.bank(v,dt)
    this.land(v,0,dt)
    this.land(v,1,dt)
    for(let i=0;i<4;i++)this.wheel(v,v.tyres[i],i,dt)
    this.floor.step(v,this.events)
  }
  // Battle only. Incoming debris belongs to the following windscreen,
  // even when that car's own tyres are perfectly clean.
  screen(v,dt,amount,side,water){
    if(amount<.011){
      this.screenLoad=0
      return
    }
    this.screenLoad+=dt*amount*Math.min(36,v.u)
    if(this.screenLoad<.61||v.elapsed-this.screenAt<.28)return
    this.screenLoad=0
    this.screenAt=v.elapsed
    this.add(v.elapsed,water?'mist':'grit',side,true,Math.sqrt(amount)*1.26)
  }
}
