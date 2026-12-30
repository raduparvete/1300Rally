import {copyDebris,copyBox} from './debris.js'
import {copyLoad} from './kegLoad.js'
import {copyExcursion} from './excursion.js'
import {copyCondition} from './damage.js'
import {stepSize} from './physics.js'
import {coast} from './runOut.js'
import {MomentLog} from './moments.js'
import {clamp} from './stages.js'

// Retain the solver's exact input at 120 Hz, including analog values. A
// sparse set of checkpoints keeps arbitrary seeks cheap and deterministic.
// The director and the compact personal best line use 15 Hz landmarks.
export const ticksPerSecond=Math.round(1/stepSize)
const span=ticksPerSecond*2
const landmark=8
const snapshot=o=>Object.assign(Object.create(Object.getPrototypeOf(o)),o)
export function forkVehicle(v,world=null){
  const copy=snapshot(v)
  if(v.climate?.plan)copy.climate={...v.climate}
  copy.spec={...v.spec}
  copy.condition=copyCondition(v.condition)
  // When forking a pack, reuse the first independent fork's spectators
  // and loose props. Never borrow mutable objects from the live field.
  copy.audience=world?.audience&&world.audience!==v.audience?world.audience:v.audience?.map(a=>({...a}))
  copy.debris=world?.debris&&world.debris!==v.debris?world.debris:copyDebris(v.debris)
  copy.history=world?.history&&world.history!==v.history?world.history:v.history.fork()
  copy.carrier=v.carrier?{...v.carrier,body:v.carrier.body?copyBox(v.carrier.body):null}:null
  if(v.kegs)copy.kegs=copyLoad(v.kegs)
  copy.field=v.field?{...v.field}:null
  copy.excursion=copyExcursion(v.excursion)
  copy.drive={...v.drive}
  copy.ride={...v.ride}
  copy.wiper=snapshot(v.wiper)
  copy.film=snapshot(v.film)
  copy.film.deposits=v.film.deposits.fork()
  copy.film.arch=v.film.arch.slice()
  copy.film.water=v.film.water.slice()
  copy.film.surges=v.film.surges.slice()
  copy.roadContacts=v.roadContacts.fork()
  // Contact is a reference into the immutable list of holes. Retain its
  // identity across a seek so a wheel cannot hit the same lip twice.
  copy.tyres=v.tyres.map(t=>({...t,snow:t.snow&&{...t.snow},bed:{...t.bed},cut:{...t.cut},trail:t.trail?.slice()}))
  for(const name of ['splits','knocks','wheelDrop','wheelSpin','wheelSteer','waterByWheel'])
    copy[name]=v[name].slice()
  return copy
}
function pose(v,tick){
  return {s:v.s,offset:v.offset,yaw:v.yaw,u:v.u,v:v.v,penalty:v.penalty,tick,outside:!!(v.excursion||v.field),
    roll:v.roll+v.kickRoll,pitch:v.pitch+v.kickPitch,heave:v.heave,steer:v.steer,brake:v.brake}
}
function same(a,b){
  return a&&a.gas===b.gas&&a.brake===b.brake&&a.turn===b.turn&&
    a.hand===b.hand&&a.shift===b.shift&&a.analog===b.analog
}
function before(list,tick){
  let lo=0,hi=list.length
  while(lo+1<hi){
    const mid=(lo+hi)>>1
    if(list[mid].tick>tick)hi=mid
    else lo=mid
  }
  return lo
}

export {before as checkpointIndex,same as sameControls}
export function replayReader(tape){
  return tape.reader?.()??new TapeReader(tape)
}

export function sampleLine(trace,tick){
  if(!trace.length)return null
  const n=before(trace,tick),a=trace[n],b=trace[n+1]
  if(!b||a.penalty!==b.penalty)return a
  const f=clamp((tick-a.tick)/(b.tick-a.tick),0,1)
  const value=k=>a[k]+(b[k]-a[k])*f
  const angle=b.yaw-a.yaw
  const pose={s:value('s'),offset:value('offset'),u:value('u'),v:value('v'),penalty:a.penalty,
    yaw:a.yaw+Math.atan2(Math.sin(angle),Math.cos(angle))*f,tick}
  if(a.field&&b.field){
    const field=pose.field={}
    for(const k of ['x','y','z','slope','bank'])field[k]=a.field[k]+(b.field[k]-a.field[k])*f
  }else if(a.field||b.field)pose.field=a.field??b.field
  return pose
}

export function activeMoment(moments,tick){
  return moments.findLastIndex(m=>tick>=m.tick-.3*ticksPerSecond&&tick<m.tick+1.4*ticksPerSecond)
}

export class RallyTape{
  constructor(seconds=1800){
    this.limit=Math.max(2,seconds)*ticksPerSecond
    this.chapters=[]
    this.trace=[]
    this.tick=0
    this.topSpeed=0
    this.moments=new MomentLog(ticksPerSecond)
    this.cuts=[]
  }
  get start(){return this.chapters[0]?.tick??0}
  get duration(){return this.tick*stepSize}
  get available(){return (this.tick-this.start)*stepSize}
  mark(car){
    const head=this.chapters.at(-1)
    if(!head||head.state.penalty!==car.penalty)this.moments.reset(car)
    if(head&&head.state.penalty!==car.penalty)this.cuts.push(this.tick)
    if(head?.tick===this.tick)this.chapters.pop()
    this.chapters.push({tick:this.tick,state:forkVehicle(car),inputs:[]})
    if(this.trace.at(-1)?.tick===this.tick)this.trace.pop()
    this.trace.push(pose(car,this.tick))
    // Bound a forgotten tab or an unusually long drive. A normal stage
    // fits in the buffer many times over. Drop only complete chapters.
    if(this.tick-this.start>this.limit){
      while(this.chapters.length>1&&this.tick-this.chapters[1].tick>=this.limit)
        this.chapters.shift()
      const first=before(this.trace,this.start)
      if(first)this.trace.splice(0,first)
      this.cuts=this.cuts.filter(t=>t>=this.start)
      this.moments.trim(this.start)
    }
  }
  advance(v,input,settings={}){
    if(v.finished||v.retired)return
    let block=this.chapters.at(-1)
    if(!block||this.tick-block.tick>=span||block.state.lights!==v.lights||block.state.beacon!==v.beacon||
        block.state.wiper.mode!==v.wiper.mode||block.state.wiper.washes!==v.wiper.washes||block.state.penalty!==v.penalty){
      this.mark(v)
      block=this.chapters.at(-1)
    }
    const last=block.inputs.at(-1)
    if(!same(last,input)||last.sensitivity!==settings.sensitivity||last.transmission!==settings.transmission){
      block.inputs.push({...input,tick:this.tick,sensitivity:settings.sensitivity,transmission:settings.transmission})
    }
    // At the finish the solver clips the last movement to the line.
    // Keep the preceding tick so interpolation never brakes the ghost
    // early to account for the unused fraction of that last step.
    const approach=v.track.length-v.s<.8&&this.trace.at(-1)?.tick!==this.tick?pose(v,this.tick):null
    v.advance(input,settings)
    if(v.finished&&approach)this.trace.push(approach)
    this.tick++
    this.topSpeed=Math.max(this.topSpeed,v.speed)
    this.moments.observe(v,this.tick)
    if(block.state.penalty!==v.penalty)this.mark(v)
    else if(this.tick%landmark===0||v.finished)this.trace.push(pose(v,this.tick))
  }
  sample(tick){
    return sampleLine(this.trace,tick)
  }
  // Give the director and clip encoder a few seconds of run-out while
  // leaving the player's clock, checkpoints and personal line intact.
  reel(car){
    if(!car.finished&&!car.retired)return this
    const end=this.tick,stop=end+Math.round(3.35*ticksPerSecond)
    const chapters=this.chapters.filter(b=>b.tick<end)
    chapters.push({tick:end,state:forkVehicle(car),coast:true})
    const trace=this.trace.filter(p=>p.tick<end)
    const reel={start:this.start,tick:stop,resultTick:end,retired:car.retired,chapters,trace,
      available:(stop-this.start)*stepSize,cuts:this.cuts,moments:this.moments,sample:this.sample}
    const reader=new TapeReader(reel)
    for(let i=end;i<stop;i+=landmark)trace.push(pose(reader.atTick(i),i))
    trace.push(pose(reader.atTick(stop),stop))
    // Skipping a movie or returning from a replay can hold the settled
    // frame immediately without running the wreck through the solver again.
    chapters.push({tick:stop,state:reader.vehicle,inputs:[]})
    return reel
  }
}

export class TapeReader{
  constructor(tape){
    this.tape=tape
    this.tick=-1
  }
  atTick(tick){
    const tape=this.tape
    if(!tape.chapters.length)return null
    tick=clamp(Math.round(tick),tape.start,tape.tick)
    const block=tape.chapters[before(tape.chapters,tick)]
    if(this.chapter!==block||this.tick>tick){
      this.chapter=block
      this.tick=block.tick
      this.vehicle=forkVehicle(block.state)
      this.index=0
      this.previousYaw=this.vehicle.yaw
    }
    if(block.coast){
      while(this.tick<tick){
        this.previousYaw=coast(this.vehicle,stepSize,(this.tick-block.tick)/ticksPerSecond,this.previousYaw)
        this.tick++
      }
      return this.vehicle
    }
    const events=block.inputs
    while(this.tick<tick){
      if(events[this.index+1]?.tick<=this.tick)this.index++
      const e=events[this.index]
      this.vehicle.advance(e,e)
      this.tick++
    }
    return this.vehicle
  }
  at(seconds){return this.atTick(seconds*ticksPerSecond)}
}
