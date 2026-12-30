import {clamp,stagePoint} from './stages.js'
import {sectionOf} from './hubs.js'
import {Deposits} from './deposits.js'

// Each stamp is a small section of the side wave leaving a tyre. Keep
// the launch in road space at the solver rate, independent of frame time.
export const surgeLife=.38
function eject(v,t,dt){
  const speed=Math.abs(t.vx)
  if(!(t.wash>.16&&t.normal>.1&&t.freeDepth>1.3&&speed>5.4&&t.station!=null))return
  const side=t.side
  const offset=side*((sectionOf(v.spec,t.front)??.155)*.5+.013)
  const p=stagePoint(v.track,t.station,t.across,.019)
  const angle=v.yaw+t.angle,h=p.heading+angle
  const cx=Math.cos(h),cz=Math.sin(h)
  const a=Math.sin(angle),b=Math.cos(angle)
  const pitch=b*p.slope+a*p.bank,cross=b*p.bank-a*p.slope
  const ahead=dt*t.vx*.48+.048*Math.sign(t.vx)
  const head=1-Math.exp(-.157*(t.freeDepth-1.3))
  const pressure=Math.min(1.35,(t.wash-.16)*.88)*Math.sqrt(head)
  // Only free water is available to the following axle. A sliding
  // wheel sends the larger fan to the outside of its path.
  const out=clamp(speed*(.164+.212*head)+.48*side*t.vy,1.12,11)
  return Object.freeze({
    x:p.x+cx*offset+cz*ahead,y:p.y+pitch*ahead+cross*offset,z:p.z+cz*offset-cx*ahead,
    at:v.elapsed-.5*dt,angle:h,side,pitch,cross,out,pressure,run:t.vx,span:dt*speed
  })
}

// The four values refer to the arches in wheel order. Film is a fraction
// of saturated coverage, not a distance counter. Rearward overspray from
// the driven wheels also settles at the backs of the sills.
export class RoadFilm{
  constructor(winter=false){
    this.deposits=new Deposits()
    // Nobody arrives at a winter start with a clean tail.
    if(winter)this.deposits.snow=[.08,.15,.08,.15]
    this.arch=[.094,.12,.094,.12]
    this.rear=.095
    this.water=[0,0,0,0]
    this.surges=[]
    this.splash=0
  }
  // River samples follow the rotating shell. Wash only the quadrant in
  // the current, independently of tyre contact or a missing wheel.
  immerse(i,dose){
    const wash=this.deposits.rinse(i,0,dose)
    this.arch[i]*=1-wash
    this.rear*=1-wash*(i%2?.42:.08)
  }
  advance(v,dt,rolling=!v.excursion){
    const fan=this.surges
    let first=0
    while(first<fan.length&&v.elapsed-fan[first].at>surgeLife)first++
    if(first)fan.splice(0,first)
    const speed=rolling?Math.hypot(v.u,v.v):0
    const sheet=clamp(speed/17,0,1)
    const rain=v.climate.rain*(1-v.cover)
    let wake=0,rinse=0,soil=0,clear=0
    for(let i=0;i<4;i++){
      const tyre=v.tyres[i],previous=this.arch[i]
      const loaded=rolling&&!tyre.bare&&tyre.normal>=.1
      const surge=loaded&&eject(v,tyre,dt)
      if(surge)fan.push(surge)
      const contact=loaded?clamp(tyre.normal*1.27,0,1):0
      const water=v.waterByWheel[i]
      const spin=Math.min(31,Math.abs(tyre.speed-(tyre.vx??v.u)))
      const thrown=(speed+.76*spin)*contact*(.42+.58*sheet)
      const wash=this.deposits.wheel(i,tyre,thrown,water,spin,rain,dt)
      const bed=tyre.snow
      const dirt=bed?clamp(bed.mud+(bed.kind==='gravel'?.8*bed.bare:0)+.1*bed.slush,0,1):tyre.loose
      const mud=dirt*(.84+.53*water+.46*tyre.wet)
      const flux=thrown*(.00108*mud+.000071*(1-water)+.00158*tyre.shoulder)
      this.arch[i]=clamp(previous*(1-wash)+dt*flux*(1-previous),0,1)
      const damp=clamp((water+.27*tyre.wet)*sheet*contact,0,1)
      this.water[i]+=dt*(damp-this.water[i])*(damp>this.water[i]?9.6:1.04)
      wake+=flux*(tyre.front?.072:.34)
      rinse+=wash*(tyre.front?.08:.42)
      if(tyre.front){
        // Most of the wheel spray goes behind the car. Cutting a soft
        // shoulder throws a heavier wave up the sides and over the nose.
        const cut=tyre.shoulder*(.0038+.009*water)
        const mist=tyre.loose*(.00036+.0017*tyre.wet+.0021*water)
        const wave=thrown*sheet*(tyre.wash||0)*water
        soil+=thrown*sheet*(cut+mist)+.010*wave*tyre.loose
        clear+=wave*(1-tyre.loose)
      }
    }
    if(v.plough>.02){
      this.deposits.pack(v.ploughSide||1,v.plough,dt)
      soil+=4.2*v.plough*sheet
    }
    v.wiper?.rinse(.028*clear*dt)
    v.wiper?.deposit(soil*dt)
    this.rear=clamp(this.rear*(1-rinse)+dt*wake*(1-this.rear),0,1)
    // The displaced water crests a little after the contact pressure peaks.
    let crest=0
    for(const q of fan){
      const age=(v.elapsed-q.at)/surgeLife
      crest+=q.pressure*q.span*age*(1-age)**3
    }
    this.splash=crest
  }
}
