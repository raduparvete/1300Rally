import {Vehicle,stepSize} from './physics.js'
import {clamp} from './stages.js'
import {engineTorque} from './driveline.js'
import {solveRide} from './runningGear.js'
import {spoolUp,turboTorque} from './turbo.js'
import {steerRack} from './rack.js'
import {frontAngle} from './tyres.js'

// A stationary car, clutch open. W feeds the carburettor, A/D wind the
// actual rack, S raises alternate pads underneath the tyres. The pads
// feed road height to the same 120 Hz suspension solver used on a stage.
const floor={id:'workshop',length:12,width:5,surface:'tarmac'}
const flat={bank:0,slope:0}
const phase=[0,2.1,Math.PI,Math.PI+2.1]
export class Workshop {
  constructor(car){
    this.car=car
    this.v=new Vehicle(floor,car.dynamics,{air:18,wetness:0,rain:0})
    this.v.gear=0
    this.remainder=this.angle=this.travel=0
  }
  step(input,dt){
    const v=this.v,c=v.spec
    v.elapsed+=dt
    v.gas+=(input.gas-v.gas)*(1-Math.exp(-dt*11))
    const omega=v.rpm*Math.PI/30
    const throttle=clamp(v.gas+Math.max(0,c.idle-v.rpm)*.0035,0,1)
    if(v.rpm>=c.redline)v.limiting=true
    else if(v.rpm<c.redline-210)v.limiting=false
    if(c.turbo)spoolUp(v,dt,.5)
    const combustion=v.limiting?0:engineTorque(v.rpm,c.torque)*throttle*(c.turbo?turboTorque(v,v.rpm):1)
    const friction=(omega-c.idle*Math.PI/30)*(.063+.000052*omega+.16*(1-v.gas))
    const torque=combustion-friction+(c.electric?0:1.4*Math.sin(this.angle*2))
    v.rpm=clamp(v.rpm+dt*torque*30/(Math.PI*c.flywheelInertia),c.idle*.91,c.redline+70)
    this.angle=(this.angle+omega*dt)%(4*Math.PI*53)
    this.travel+=(input.brake-this.travel)*(1-Math.exp(-dt*6))
    steerRack(v,input,{},dt)
    for(let i=0;i<4;i++){
      const t=v.tyres[i]
      t.lastRoad=t.road
      t.road=this.travel*(.046*Math.sin(v.time*4.4+phase[i])+.011*Math.sin(v.time*9.5+phase[i]))
      v.wheelSteer[i]=t.front?frontAngle(c,Math.tan(v.steer),t.side):0
    }
    solveRide(v,flat,dt)
  }
  update(input,delta){
    this.remainder+=Math.min(.2,delta)
    while(this.remainder>=stepSize){
      this.step(input,stepSize)
      this.remainder-=stepSize
    }
    return {...this.v.view,crank:this.angle,lights:false,occupied:false}
  }
}
