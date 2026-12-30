import {racing} from './soundProfile.js'
import {hash} from './variation.js'
import {clamp} from './stages.js'
import {smooth} from './surface.js'
import {exhaustLayout} from './exhaustDamage.js'

const tau=Math.PI*2
const sat=x=>clamp(x,0,1)

// Seconds a flame stays lit, and how far a pop throws the pipe. A chuff
// comes through the silencer, so it only pushes out a puff of smoke.
const kinds={
  report:{life:.112,kick:1,flame:1},
  spark:{life:.07,kick:.62,flame:.72},
  burble:{life:.061,kick:.5,flame:.55},
  cut:{life:.078,kick:.55,flame:.7},
  chuff:{life:.055,kick:.42,flame:0}
}

// Find each crack inside a recording. A flame lit when the clip starts would
// lead the bang by its run-in, and a burble holds several cracks of its own.
const block=.002,known=new WeakMap()
export function cracks(buffer){
  if(!buffer?.getChannelData)return [[0,1]]
  const old=known.get(buffer)
  if(old)return old
  const x=buffer.getChannelData(0),n=Math.max(1,Math.round(buffer.sampleRate*block))
  const level=new Float32Array(Math.floor(x.length/n))
  let top=0
  for(let i=0;i<level.length;i++){
    let sum=0
    for(let k=i*n;k<i*n+n;k++)sum+=x[k]*x[k]
    top=Math.max(top,level[i]=Math.sqrt(sum/n))
  }
  let list=[],last=-99
  for(let i=0;i<level.length&&top>0;i++){
    if(i-last<20||level[i]<.42*top)continue
    let before=Infinity
    for(let k=2;k<=8;k+=3)before=Math.min(before,i<k?0:Math.max(level[i-k],level[i-k-1]||0,level[i-k+1]||0))
    if(level[i]<2.3*before)continue
    let peak=i
    for(let k=i;k<Math.min(level.length,i+5);k++)if(level[k]>level[peak])peak=k
    list.push([peak*block,level[peak]/top])
    last=i
  }
  if(!list.length)list=[[Math.max(0,level.indexOf(top))*block,1]]
  if(list.length>6)list=list.sort((a,b)=>b[1]-a[1]).slice(0,6).sort((a,b)=>a[0]-b[0])
  known.set(buffer,list)
  return list
}

export const pipeClock=v=>v.track.id==='workshop'?v.elapsed:v.wiper?.clock??v.elapsed

// One car's exhaust as the cameras see it. The mixer reports every pop it
// plays, on the car's own clock, so slow motion and a paused frame keep the
// flame and the bang together. The rest is a silencer hung in rubber that
// the engine, the road and those same pops shake. Nothing here feeds back
// into the 120 Hz vehicle.
export class Tailpipe{
  constructor(){
    this.pose={lift:0,swing:0}
    this.lag=0
    this.clear()
  }
  clear(){
    this.clock=null
    this.pops=[]
    this.lift=this.liftRate=this.swing=this.swingRate=0
    this.turn=this.serial=0
    this.pose.lift=this.pose.swing=0
  }
  // `loud` is the level before the camera's distance and bulkhead, `pace`
  // the seconds of car time in one second of the recording.
  fire(kind,loud,buffer,at,pace=1){
    const form=kinds[kind]
    if(!form||!(loud>0)||!Number.isFinite(at))return
    for(const [t,share] of cracks(buffer)){
      const power=(1-Math.exp(-1.15*loud))*share
      if(power<.035)continue
      this.pops.push({kind,at:at+t*pace+this.lag,power,life:form.life*(.8+.4*power),
        flame:power*form.flame,seed:hash(++this.serial*37+at*120),fresh:true,age:-1})
    }
    if(this.pops.length>40)this.pops.splice(0,this.pops.length-40)
  }
  step(v,profile){
    const now=pipeClock(v),dt=now-this.clock
    if(this.clock==null||dt<0||dt>.34){
      this.clear()
      this.clock=now
      this.wasCut=v.limiting
      this.bumps=v.bumpCount
      this.height=null
      return this.pose
    }
    if(!dt)return this.pose
    this.clock=now
    const c=v.condition,tail=c?.tail,form=exhaustLayout(v.spec)
    const lever=Math.max(.3,Math.hypot(form.tip[0]-form.hinge[0],form.tip[2]-form.hinge[2]))
    const race=racing(profile)
    const running=c?.failure?0:sat(v.rpm/500)
    // The limiter leaves raw mixture in the pipe. It lights when the spark
    // comes back, which is also when the note does.
    if(this.wasCut&&!v.limiting&&running)this.fire('cut',race?.72:.3,null,now)
    this.wasCut=v.limiting

    // Tired rubber lets the silencer move further. A pipe that already
    // trails on the road belongs to the contact solver.
    const slack=(tail?.broken?.4:1+1.1*(tail?.strain||0))/lever
    const load=v.gas*(v.clutch>.015?.15:1)*running
    // Springs carry the body over a bump. The can hangs on behind it.
    const height=v.excursion?null:v.heave-form.tip[2]*((v.pitch||0)+(v.kickPitch||0))
    if(height!=null&&this.height!=null){
      const speed=(height-this.height)/dt
      if(this.climb!=null)this.liftRate+=clamp(speed-this.climb,-.42,.42)*1.7*slack
      this.climb=speed
    }else this.climb=null
    this.height=height
    if(v.bumpCount>this.bumps){
      const e=v.knocks?.[(v.bumpCount-1)%v.knocks.length]
      const blow=(e?.level??v.bumpLevel??0)*(e?.front?.45:1)
      this.liftRate-=.95*blow*slack
      this.swingRate+=.7*blow*(e?.side??0)*slack
    }
    this.bumps=v.bumpCount

    for(const p of this.pops){
      p.age=now-p.at
      if(!p.fresh||p.age<0)continue
      p.fresh=false
      // Even at 30 frames a second the flash gets more than one of them.
      if(p.age>.3*p.life){p.at=now-.3*p.life;p.age=.3*p.life}
      p.born=true
      const kick=p.power*kinds[p.kind].kick*slack
      this.liftRate-=(1.6+1.1*p.seed)*kick
      this.swingRate+=3.4*(hash(p.seed*911)-.5)*kick
    }
    this.pops=this.pops.filter(p=>p.age<.4)

    // Two lightly damped swings, 8.5 Hz up and down and 6.3 Hz across. The
    // motor rocks on its mounts as the throttle opens and pulls the pipe.
    const n=Math.max(1,Math.ceil(dt*240)),h=dt/n
    const restLift=-.0085*load*slack,restSwing=.0055*load*slack-.0007*(v.ay||0)*slack
    for(let i=0;i<n;i++){
      this.liftRate+=h*((restLift-this.lift)*2852-13.4*this.liftRate)
      this.lift+=h*this.liftRate
      this.swingRate+=h*((restSwing-this.swing)*1567-10.6*this.swingRate)
      this.swing+=h*this.swingRate
    }
    this.lift=clamp(this.lift,-.055,.045);this.swing=clamp(this.swing,-.05,.05)

    // Each turn of the crank at tickover shows as its own shudder. By 1800
    // the eye only gets a buzz, faster than the display could follow.
    this.turn+=dt*v.rpm/60
    const idle=v.spec.idle,slow=1-smooth(idle*1.12,idle+870,v.rpm)
    const cam=Math.floor(this.turn/2),uneven=.55+.9*hash(cam*13+7)
    const beat=(.6*Math.sin(tau*this.turn*.5)+.45*Math.sin(tau*this.turn))*uneven
    const tick=Math.round(now*120)
    const buzz=k=>2*hash(tick*k+k)-1
    const lumpy=race?1.35:1
    const shiver=running*slack*(slow*.0078*lumpy*beat+(1-slow)*(.0016+.0034*load)*buzz(3)*(v.limiting?2:1))
    const sideways=running*slack*(slow*.0043*lumpy*Math.sin(tau*this.turn*.5+1.3)*uneven+
      (1-slow)*(.001+.002*load)*buzz(5))
    const down=this.lift+shiver
    this.pose.lift=tail?.touch?Math.min(0,down):down
    this.pose.swing=this.swing+sideways
    this.running=running;this.load=load;this.slow=slow;this.race=race
    return this.pose
  }
}
