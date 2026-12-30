// Deterministic driver for the survey page and stage-length regression tests.
// Only feeds the pedal and steering inputs available to a human player.
import {clamp} from '../src/stages.js'
import {Vehicle,neutralInput,stepSize} from '../src/physics.js'
import {readSurvey,waterSurvey} from '../src/hydrology.js'
import {roadWater} from '../src/surface.js'
import {snowAt,newSnow} from '../src/snow.js'
import {frictionOf} from '../src/tyreSets.js'

const found=newSnow(),surveys=new WeakMap()
// On snow, read the grip under both wheel tracks ahead and drive to it.
function winterInput(car,target){
  const track=car.track,half=car.spec.track*.5
  // The road does not change. Look at each three metres of it only once.
  let survey=surveys.get(car)
  if(!survey)surveys.set(car,survey=new Map())
  const grip=at=>{
    const key=Math.round(at/3),s=3*key
    if(survey.has(key))return survey.get(key)
    // Allow for running half a metre wide of the tracks, into the loose.
    let sum=0,low=9
    for(const x of [-half-.45,-half,half,half+.45]){
      const mu=frictionOf(car.spec,car.tyreSet,snowAt(track,s,x,found))
      sum+=mu;low=Math.min(low,mu)
    }
    survey.set(key,.15*sum+.4*low)
    return survey.get(key)
  }
  const p=track.sample(car.s+Math.max(1.8,car.u*.46))
  const head=Math.max(1.5,car.u*.8)
  let desired=target
  for(let d=0;d<=head+Math.max(20,car.u*car.u/1.6);d+=3){
    const s=car.s+d,q=track.sample(s),mu=grip(s)
    const side=Math.max(.35,9.81*(.66*mu-.35*Math.abs(q.bank)))
    const brake=Math.max(.12,9.81*(.6*mu+.9*Math.min(0,q.slope)))
    desired=Math.min(desired,Math.sqrt(side/Math.max(.0006,Math.abs(q.curvature))+2*brake*Math.max(0,d-head)))
  }
  desired=Math.max(2.4,desired-Math.min(3,Math.abs(car.offset)*.9+Math.abs(car.yaw)*5))
  const understeer=clamp(1-4.6*Math.abs(car.tyres[0].sideslip||0),.25,1)
  // Ask the front wheels for the angle that follows the road, with the
  // stick's own curve taken out, so a hairpin is neither cut nor run wide.
  const angle=Math.atan(car.spec.wheelbase*p.curvature)-1.1*car.yaw-Math.atan(1.15*car.offset/(2.6+car.u))-
    .16*(car.rate-car.u*p.curvature)-.024*car.v
  const share=clamp(angle/Math.min(car.spec.maxSteer,(car.spec.steerReach??1)*(.048+25/(42+car.u*car.u))),-1,1)
  const turn=clamp(Math.sign(share)*(Math.sqrt(.2025+2.2*Math.abs(share))-.45)/1.1,-understeer,understeer)
  const slope=Math.max(0,track.sample(car.s).slope)
  return {...neutralInput(),analog:true,turn,
    gas:clamp((desired-car.u)*.42+2.6*slope,0,1)*clamp(1-1.5*car.wheelSlip,.12,1),
    brake:clamp((car.u-desired)*.2,0,.5)*(1-.75*car.lockup)}
}

export function driverInput(car,target=19){
  if(car.track.winter)return winterInput(car,target)
  const p=car.track.sample(car.s+Math.max(3,car.u*.49))
  // The survey driver brakes before flooded bends. Only the inspection
  // tool uses this driver. The aids of Arcade are in src/arcade.js.
  const wet=car.climate.wetness
  let lateral=car.track.surface==='gravel'?3.94-.44*clamp((target-19)/6,0,1):4.08
  if(wet&&car.track.points){
    const survey=waterSurvey(car.track),half=car.spec.track*.5
    let water=car.puddle
    for(let i=1;i<=5;i++){
      const s=car.s+car.u*.26*i
      water=Math.max(water,roadWater(readSurvey(survey,s,-half),wet),roadWater(readSurvey(survey,s,half),wet))
    }
    lateral-=wet*(car.track.surface==='gravel'?.61:.18)+.58*water
  }
  // A pair of look-ahead samples can miss a short bend at high speed.
  // Limit approach speed to what can be shed before each point, allowing
  // for pedal response and for cornering grip once the brakes are released.
  let desired=target
  const fast=clamp((target-19)/5,0,1)
  const gravel=car.track.surface==='gravel'
  const cornerLimit=(gravel?19.36:21.15)+3.25*(1-wet)
  const brake=gravel?2.74:2.91
  const head=Math.max(2,car.u*1.03+fast*.045)
  for(let d=head;d<=head+Math.max(14,car.u*car.u/5);d+=4){
    const q=car.track.sample(car.s+d)
    const safe=lateral/Math.max(.0005,Math.abs(q.curvature))
    // On a very open bend the static lateral limit ignores transient
    // grip loss from puddles and bumps. Enter with steering in reserve.
    const loaded=clamp(Math.abs(q.curvature)*265,0,1)
    const cap=cornerLimit+1.4*(1-loaded)
    if(loaded>.21)desired=Math.min(desired,Math.sqrt(cap*cap+2*brake*(d-head)))
    desired=Math.min(desired,Math.sqrt(safe+2*brake*(d-head)))
  }
  // Reduce lateral gain and damp side slip at speed, keeping the test
  // driver from alternating between opposite locks on a wet straight.
  const high=fast*clamp((car.u-12)/12,0,1)
  const turn=clamp(16*p.curvature-5.7*car.yaw-(.56-.248*high)*car.offset-(.99+.321*high)*(car.rate-car.u*p.curvature)-.087*high*car.v,-1,1)
  if(fast>0)desired-=fast*Math.min(2.6,Math.abs(car.offset)*.82+Math.abs(car.yaw)*4.2)
  // The tuned cars spin their wheels in any gear. Ease off until they grip.
  const hold=car.spec.wild?clamp(1-1.5*car.wheelSlip,.12,1)*clamp(1.15-2.2*Math.abs(car.yaw),.1,1):1
  return {...neutralInput(),analog:true,turn,gas:clamp((desired-car.u)*.7,0,1)*hold,brake:clamp((car.u-desired)*.65,0,1)}
}

// A person at the keyboard: every key fully down or up, a reaction time,
// and taps where the bend needs less than a held key gives. It judges the
// speed for a bend by eye, from the kind of road alone.
const judged=track=>track.winter?.32:track.surface==='gravel'?.45:.55
export class KeyboardDriver{
  constructor(car,{reaction=.2,nerve=1}={}){
    this.car=car
    this.wait=Math.round(reaction/stepSize)
    this.grip=judged(car.track)*nerve
    this.seen=[]
  }
  input(){
    const v=this.car,t=v.track,a=Math.abs(v.u),c=v.spec,g=9.81*this.grip
    let safe=36
    for(let d=0;d<=110;d+=5){
      const bend=Math.max(.0006,Math.abs(t.sample(v.s+d).curvature))
      safe=Math.min(safe,Math.sqrt(g/bend+1.5*g*Math.max(0,d-a*.5)))
    }
    const ahead=t.sample(v.s+Math.max(3,v.u*.55)).curvature
    const lock=Math.min(c.maxSteer,(c.steerReach??1)*(.048+25/(42+v.u*v.u)))
    const wheel=Math.atan(c.wheelbase*ahead)-v.yaw-Math.atan(v.offset/(3+a))-.12*(v.rate-v.u*ahead)
    this.seen.push({steer:wheel/lock,over:v.u-safe})
    const {steer,over}=this.seen.length>this.wait?this.seen.shift():this.seen[0]
    // Hold the key until the wheels are where they should be, let go to
    // straighten up, press the other key only when that is not enough.
    const more=steer-v.aim/lock,same=more*steer>0
    const turn=Math.abs(steer)<.12?0:Math.abs(more)<.1&&Math.abs(steer)<.6?(same?Math.sign(steer):0):
      same||Math.abs(more)>.35?Math.sign(more):0
    return {...neutralInput(),turn,gas:over<0?1:0,brake:over>1.2?1:0}
  }
}

// Drive a whole stage with the keys. Like a player, it goes back to the road
// with Backspace, for five seconds, when the car is stuck, over the edge,
// far off the road or facing the wrong way.
export function driveStage(track,spec,options={}){
  const v=new Vehicle(track,spec),driver=new KeyboardDriver(v,options),half=track.width*.5
  const settings={transmission:'automatic',sensitivity:1}
  let resets=0,spins=0,wide=0,still=0,spun=false,out=false
  const places=[]
  for(let i=0;i<120*(options.limit??900)&&!v.finished&&!v.retired;i++){
    v.advance(driver.input(),settings)
    still=v.time>3&&Math.abs(v.u)<.6?still+1:0
    const off=Math.abs(v.offset)>half-.3
    if(off&&!out)wide++
    out=off
    const round=Math.abs(v.yaw)>1.1
    if(round&&!spun)spins++
    spun=round
    if(still>240||v.excursion||Math.abs(v.offset)>half+4||Math.abs(v.yaw)>2.4){
      places.push(Math.round(v.s))
      v.recover(Math.max(0,v.s))
      v.penalty+=5
      driver.seen.length=0
      still=0;resets++
    }
  }
  return {vehicle:v,time:v.time,finished:v.finished,resets,spins,wide,places}
}
