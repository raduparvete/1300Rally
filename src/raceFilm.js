import {Vector3 as V} from 'three'
import {OrbitShot} from './photography.js'
import {RallyTape,TapeReader,forkVehicle,ticksPerSecond} from './replay.js'
import {clamp,mix} from './stages.js'
import {neutralInput} from './physics.js'
import {insideMode} from './drivingViews.js'
import {tyreSets} from './tyreSets.js'

const hz=ticksPerSecond
const sat=x=>clamp(x,0,1)
const ease=x=>sat(x)**2*(3-2*sat(x))
const ramp=(a,b,x)=>ease((x-a)/(b-a))
const pi=Math.PI
const manual={transmission:'manual',sensitivity:1}
const sec=t=>Math.round(t*hz)
const approachEnd=4.88
export const startLength=8.24
export const finishLength=6.62

// Let loose bodywork finish its flight behind the retirement menu.
// The menu remains interactive and neither a replay nor a photograph
// shares this reader. Manual pauses never start a retirement shot.
export class RetirementRoll{
  constructor(tape,v){
    this.tape=tape.reel(v)
    this.reader=new TapeReader(this.tape)
    this.position=this.tape.resultTick
    this.reader.atTick(this.position)
  }
  get vehicle(){return this.reader.vehicle}
  get playing(){return this.reader.tick<this.tape.tick}
  finish(){
    this.position=this.tape.tick
    this.reader.atTick(this.position)
  }
  render(view,audio,mode,settings,dt){
    if(!this.playing)return
    const rate=.5,from=this.reader.tick
    this.position=Math.min(this.tape.tick,this.position+Math.min(dt,.13)*rate*hz)
    const v=this.reader.atTick(this.position)
    const change=this.reader.tick-from
    if(!change)return
    view.draw(v,mode,change/hz,settings.shake,null,dt)
    if(!this.playing||settings.muted||settings.volume===0)audio.stop()
    else audio.update(v,view.car.sound,v.excursion?2:insideMode(mode),null,rate,view)
  }
}

// Run the actual tyres, gearbox and springs on the untimed approach.
// After the car stops, line the take up with the start mark. The player's
// condition, tyre temperatures, fuel, clock and rally tape are untouched.
function arrival(car){
  // The car stops where it stops, and the film moves that place to the line.
  // Out of a bend it has to set off from the right spot, or it would steer
  // round a bend that lies somewhere else.
  const bent=bendBefore(car.track)
  let run=rollUp(car,-28,bent)
  if(bent)for(let i=0;i<3&&Math.abs(run.adjust)>.02;i++)run=rollUp(car,run.from-run.adjust,bent)
  return run
}
function bendBefore(track){
  for(let s=-28;s<0;s+=2)if(Math.abs(track.sample(s).curvature||0)>.03)return true
  return false
}
function rollUp(car,from,bent){
  const v=forkVehicle(car)
  v.track={...car.track,entryLimit:-80,measuredRoad:car.track}
  v.recover(from)
  // On snow a tyre with little bite needs a slower approach to stop in time.
  const pace=7.6*(v.track.winter?Math.min(1,(tyreSets[v.spec.tyreSet]??tyreSets.snow).packed/.26):1)
  v.u=pace
  v.rpm=v.wheelRpm(v.u,1)
  for(const t of v.tyres)t.speed=v.u
  const tape=new RallyTape()
  const input={...neutralInput(),analog:true}
  for(let i=0;i<sec(approachEnd);i++){
    const t=i/hz
    const target=pace*(1-ramp(1.34,4.14,t))
    input.gas=sat(.115+.31*(target-v.u))*(1-ramp(1.18,1.93,t))
    input.brake=clamp((v.u-target)*.46+(.17+.49*sat((t-3.54)*1.4))*ramp(1.39,2.1,t),0,.76)
    if(bent){
      const k=v.track.sample(v.s+.12*v.u).curvature
      input.turn=clamp(16*k-3.4*v.yaw-.5*v.offset-.6*(v.rate-v.u*k),-1,1)
    }else input.turn=clamp(-v.yaw*1.6-v.offset*.35,-.3,.3)
    tape.advance(v,input,manual)
  }
  return {reader:new TapeReader(tape),adjust:v.s,from}
}

// Before the flag, time ramps into a low tracking shot. The kinks in
// playback rate are on the camera cuts, never partway through a pan.
const finishAt=2.92
export function finishClock(seconds){
  if(seconds<1.6)return {source:(seconds-1.6)*.92+(1.6-finishAt)*.43,rate:.92}
  if(seconds<3.86)return {source:(seconds-finishAt)*.43,rate:.43}
  return {source:(3.86-finishAt)*.43+(seconds-3.86)*.89,rate:.89}
}
const position=new V(),velocity=new V(),line=new V(),heading=new V()
const stageAngles={
  transalpina:{side:1,crane:1.1,far:1.06,front:1},
  balea:{side:-1,crane:1,far:1,front:1},
  santa:{side:1,crane:.38,far:.56,front:-1},
  bicaz:{side:1,crane:.66,far:.71,front:-1},
  dobrogea:{side:-1,crane:1.06,far:1.18,front:1},
  apuseni:{side:-1,crane:.74,far:.87,front:-1},
  vidraru:{side:1,crane:.52,far:.66,front:1},
  sighisoara:{side:1,crane:.41,far:.55,front:1},
  costila:{side:-1,crane:1.04,far:1.08,front:1},
  poiana:{side:1,crane:.48,far:.61,front:1}
}
const pan=(a,b,t)=>mix(a,b,t*.53+.47*ease(t))
const angle=(degrees)=>degrees*pi/180

// Roll, framing, lens and focus are animated independently. The operator
// moves in the road frame for a pass and in the car frame for a dolly.
class CameraMove extends OrbitShot{
  constructor(kind,cut,track){
    super()
    this.track=track
    this.setting=stageAngles[track.id]||stageAngles.balea
    this.start=kind==='start'
    this.cut=cut
    this.broadcast=true
    this.mic={}
  }
  place(c,car,v,world){
    const t=this.phase,kind=this.cut
    const {side:k,crane,far,front}=this.setting
    this.aperture=kind===0?.34:this.start&&kind===2?.94:.73
    const slim=sat((1.6-c.aspect)/.84)
    const p=v.track.sample(v.s)
    const lock=(x,y,z)=>this.target.set(x,y,z).applyQuaternion(car.quaternion).add(car.position)
    const rig=(x,y,z)=>c.position.set(x,y,z).applyQuaternion(car.quaternion).add(car.position)
    const tripod=(s,d,h)=>{
      const b=v.track.sample(s)
      c.position.set(b.x+Math.cos(b.heading)*d,b.y+b.bank*d+h,b.z+Math.sin(b.heading)*d)
    }
    let roll=0,lens=35,focalShift=0
    this.frameX=this.frameY=.5
    if(this.start&&kind===0){
      // Flying descent behind the approach car, with the control in view.
      const distance=pan(14,8,t)*(.72+.28*far)
      tripod(v.s-distance,k*pan(8.8,-1.7,t)*crane,pan(8.7,2.27,t)*crane+1.18)
      lock(0,pan(.91,1.22,t),-pan(4.2,1.98,t))
      this.frameX=.63-.077*t-.085*slim
      this.frameY=.509
      lens=pan(20.3,21.8,t)
      roll=k*pan(-2.2,.18,t)
    }else if(this.start&&kind===1){
      // Low front dolly as the car dips under braking.
      rig(front*pan(3.06,2.04,t),pan(.53,.87,t),-pan(6.7,5.32,t))
      lock(0,.727,-.64)
      lens=pan(38,32.4,t)
      roll=front*pan(-1.5,.51,t)
      this.frameX=pan(.573,.48,t)
    }else if(this.start&&kind===2){
      // Drift from the leading headlamp to the number on the door.
      rig(front*pan(1.15,1.82,t),pan(.744,.99,t),pan(-2.87,-1.76,t))
      lock(front*pan(.514,.754,t),pan(.642,.73,t),pan(-2.045,-.65,t))
      focalShift=pan(-.075,.012,t)
      lens=pan(33.7,31.6,t)
      roll=front*pan(-2,-.68,t)
    }else if(this.start){
      const theta=angle(k*pan(43,2.4,t))
      const d=pan(5.2,6.12,t)
      rig(d*Math.sin(theta),pan(.97,2.12,t),d*Math.cos(theta))
      lock(0,pan(.75,1.14,t),pan(.49,-1.62,t))
      focalShift=pan(-.77,-2.31,t)
      lens=pan(32,23,t)
      this.frameY=.515
    }else if(kind===0){
      // Approach as actually driven, with the camera above the timing lane.
      const d=pan(9.8,7.44,t)
      tripod(v.s-d,-k*pan(4.3,1.7,t)*far,pan(3.82,2.52,t)*crane+1.06)
      lock(0,1.09,-1.77)
      lens=pan(20.25,22.64,t)
      focalShift=-1.98
    }else if(kind===1){
      // A fixed operator just beyond the line pans after the car. Stand on
      // the outside of its actual line so a wide finish can't clip the lens.
      const d=this.track.width*.5+.46
      tripod(this.track.length+3.46,this.passSide*d,pan(.83,.56,t))
      lock(0,.745,0)
      const r=c.position.distanceTo(this.target)
      lens=clamp(5.33*r,15,88)
      roll=this.passSide*pan(-.78,.74,t)
    }else{
      const a=angle(-k*pan(54,5.8,t)),d=pan(6.2,10.2,t)
      rig(Math.sin(a)*d,pan(.92,3.3,t),Math.cos(a)*d)
      lock(0,.862,pan(.83,-.5,t))
      focalShift=pan(-.6,-1.72,t)
      lens=pan(29,30,t)
      this.frameX=pan(.529,.668,t)-.141*slim
      roll=k*pan(-1.54,0,t)
    }
    if(world?.ground)c.position.y=Math.max(c.position.y,world.ground(c.position.x,c.position.z)+.203)
    c.lookAt(this.target)
    c.rotateZ(angle(roll))
    lens*=Math.min(1,.17+c.aspect*.545)
    // Keep the side-on body within the sensor on tall screens. As it
    // turns away the near pair of corners can be closer than the centre.
    if(!this.start&&kind===1){
      c.updateMatrixWorld()
      for(let i=0;i<8;i++){
        const point=position.set(i&1?.813:-.813,i&2?1.44:.052,i&4?2.16:-2.16)
          .applyQuaternion(car.quaternion).add(car.position).applyMatrix4(c.matrixWorldInverse)
        const extent=Math.max(Math.abs(point.x)/c.aspect,Math.abs(point.y)*1.23)
        lens=Math.min(lens,-point.z*9.24/Math.max(.01,extent))
      }
    }
    c.fov=2*Math.atan(10.125/lens)*180/pi
    this.focus=c.position.distanceTo(this.target)+focalShift
    const d=line.subVectors(c.position,car.position).length()
    line.normalize()
    velocity.set(v.v,0,-v.u).applyQuaternion(car.quaternion)
    const mic=this.mic
    mic.radial=!this.start&&kind===1?velocity.dot(line):0
    mic.distance=d
    mic.pan=!this.start&&kind===1?this.passSide*(line.z*Math.cos(p.heading)-line.x*Math.sin(p.heading)):0
    mic.front=heading.set(0,0,-1).applyQuaternion(car.quaternion).dot(line)
    const side=position.subVectors(c.position,car.position)
    mic.listener={track:this.track,s:v.s,offset:v.offset+side.x*Math.cos(p.heading)+side.z*Math.sin(p.heading),
      yaw:Math.atan2(-line.x,line.z)-p.heading,cover:v.cover}
  }
}

const introCuts=[0,2.77,4.78,6.12,startLength]
const outroCuts=[0,1.6,3.86,finishLength]
export class RaceFilm{
  constructor(kind,car,tape){
    this.kind=kind
    this.start=kind==='start'
    this.cuts=this.start?introCuts:outroCuts
    this.length=this.cuts.at(-1)
    this.shots=this.cuts.slice(1).map((_,i)=>new CameraMove(kind,i,car.track))
    this.clock=0
    if(this.start){
      const inroad=arrival(car)
      this.reader=inroad.reader
      this.adjust=inroad.adjust
    }else{
      this.shots[1].passSide=Math.abs(car.offset)>.3?-Math.sign(car.offset):this.shots[1].setting.side
      this.reader=new TapeReader(tape.reel(car))
      this.end=tape.tick
      this.earliest=tape.cuts.at(-1)??tape.start
    }
  }
  sample(t){
    t=clamp(t,0,this.length)
    let cut=0
    while(cut+2<this.cuts.length&&t>=this.cuts[cut+1])cut++
    const shot=this.shots[cut]
    shot.phase=(t-this.cuts[cut])/(this.cuts[cut+1]-this.cuts[cut])
    let v,tick,rate=1
    if(this.start){
      tick=sec(Math.min(t,approachEnd))
      v=forkVehicle(this.reader.atTick(tick))
      v.s-=this.adjust
      if(t>=approachEnd){
        v.wiper.step(t-approachEnd,0)
        v.elapsed=t
        v.gas=.54*ramp(5.46,5.75,t)*(1-ramp(5.8,6.25,t))+.31*ramp(6.65,6.86,t)*(1-ramp(6.91,7.19,t))
        v.rpm=v.spec.electric?0:v.spec.idle+1550*ramp(5.5,5.98,t)*(1-ramp(6,6.66,t))+860*ramp(6.7,7.06,t)*(1-ramp(7.11,7.8,t))
        v.brake=.72*(1-ramp(7.55,7.92,t))
      }
    }else{
      const clock=finishClock(t)
      rate=clock.rate
      tick=Math.max(this.earliest,this.end+sec(clock.source))
      v=this.reader.atTick(tick)
    }
    const card=this.start?ramp(.16,.67,t)*(1-ramp(2.42,2.77,t)):ramp(3.92,4.33,t)*(1-ramp(6.14,6.58,t))
    const fade=this.start?1-ramp(0,.35,t):ramp(6.36,6.62,t)
    return {v,shot,tick,cut,rate,card,fade}
  }
  render(view,audio,ui,dt){
    const t=this.clock
    const {v,shot,rate,card,fade,tick}=this.sample(t)
    const cut=this.shot!==shot
    this.shot=shot
    if(!this.start&&!this.primed){
      view.preroll(this.reader.tape,tick)
      this.primed=true
    }
    if(cut)view.frame=0
    view.draw(v,2,cut?0:dt*rate,.55,shot,dt)
    audio.update(v,view.car.sound,2,shot.mic,rate,view)
    const css=ui.style
    css.setProperty('--card',card.toFixed(3))
    css.setProperty('--iris',fade.toFixed(3))
    css.setProperty('--sweep',sat(t/this.length).toFixed(4))
    this.clock+=Math.min(.1,dt)
    return this.clock>=this.length
  }
}
