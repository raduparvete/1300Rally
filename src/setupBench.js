import {Workshop} from './workshop.js'
import {fitSetup} from './setup.js'

// The car on the workshop floor with the setup being tried. The same
// 480 Hz suspension as on a stage carries it, so a new spring or shock
// absorber can be seen working after a push on the wing.
export class SetupBench{
  constructor(car){
    this.car=car
    this.lift=0
  }
  fit(setup,track,key){
    const last=this.bench?.v
    this.bench=new Workshop({...this.car,dynamics:fitSetup(this.car.dynamics,setup,track)})
    const v=this.bench.v
    if(last){
      // Carry the movement over. A change never makes the body jump.
      Object.assign(v.ride,{height:last.ride.height,velocity:last.ride.velocity,roll:last.ride.roll,pitch:last.ride.pitch})
      v.rollRate=last.rollRate;v.pitchRate=last.pitchRate
      v.steer=last.steer;v.aim=last.aim
      for(let i=0;i<4;i++){
        v.wheelDrop[i]=last.wheelDrop[i]
        v.tyres[i].velocity=last.tyres[i].velocity
        v.tyres[i].lastRoad=last.tyres[i].lastRoad
      }
      if(key==='bar:0'||key==='bar:1')v.rollRate-=.62
      else if(key==='spring:0'||key==='damper:0')this.push(-.42,-.3)
      else if(key==='spring:1'||key==='damper:1')this.push(-.42,.3)
      else if(key==='preset')this.push(-.46,0)
    }else this.lift=v.spec.rideLift||0
  }
  push(drop,pitch){
    const {ride}=this.bench.v
    ride.velocity+=drop
    this.bench.v.pitchRate+=pitch
  }
  update(dt,close){
    const {bench}=this,target=bench.v.spec.rideLift||0
    // The collars wind up or down over about half a second.
    this.lift+=(target-this.lift)*(1-Math.exp(-dt*6.5))
    const state=bench.update({turn:close?-.72:-.2,gas:0,brake:0},dt)
    return {...state,heave:state.heave-target+this.lift,lift:0}
  }
}
