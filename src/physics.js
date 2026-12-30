import {reachWater} from './immersion.js'
import {fitCarrier,moveCarrier} from './carrier.js'
import {kegLoad,moveKegs,recoverLoad} from './kegLoad.js'
import {fitBeacon} from './beacon.js'
import {leavingDeck} from './bridge.js'
import {audience,scatter} from './scatter.js'
import {moveDebris} from './debris.js'
import {moveShed} from './droppedWheel.js'
import {movePanels} from './droppedPanel.js'
import {collide} from './scenery.js'
import {terrainFrame,moveField,wrapStation} from './offroad.js'
import {leaveRoad,stepExcursion} from './excursion.js'
import {freshCondition,conditionStep} from './damage.js'
import {groundContact} from './metalContact.js'
import {consumeFuel} from './mass.js'
import {clamp, mix} from './stages.js'
import {RoadFilm} from './roadFilm.js'
import {RoadContacts} from './roadContacts.js'
import {RoadHistory,recordRoad} from './roadHistory.js'
import {WiperDrive} from './wipers.js'
import {localWeather,onGlass} from './climate.js'
import {updateConditions} from './forecast.js'
import {damageSites,coverAt} from './surface.js'
import {sampleFilm} from './hydrology.js'
import {newTyres,followRoad} from './suspension.js'
import {railSections,resolveVerge} from './edges.js'
import {rideState,settleRide} from './runningGear.js'
import {steeringRatio,steerRack,rackLoad} from './rack.js'
import {tyreForces} from './tyres.js'
import {stockTyre,treadFactors} from './tyreSets.js'
import {ploughSnow} from './snowContact.js'
import {stageMotor} from './driveline.js'
import {freshTurbo,spoolUp} from './turbo.js'
import {holdThrottle,steady} from './arcade.js'
const tau=Math.PI*2
export const stepSize=1/120
export {steeringRatio}
const damp=(a,b,k,dt)=>mix(a,b,1-Math.exp(-k*dt))
export const neutralInput=()=>({gas:0,brake:0,turn:0,hand:false,shift:0,analog:false})

// Four tyre patches, a sprung chassis and planar dynamics in the road frame.
// Progress is actual distance driven projected onto the local centerline.
export class Vehicle {
  constructor(track,spec,climate=localWeather(track),course=null,livery=null){
    this.course=course
    this.carrier=livery?.rack?fitCarrier():null
    this.kegs=livery?.kegs?kegLoad():null
    if(livery?.beacons)this.beacon=fitBeacon(livery)
    this.audience=audience(course?.crowd)
    this.barriers=Object.freeze([])
    this.cleared=new Set()
    this.debris=new Map()
    this.wreckage=Object.freeze([])
    this.track=track
    this.spec={...spec}
    this.litres=spec.loads?.litres??0
    this.tyreSet=spec.tyreSet??stockTyre(track)
    this.tread=treadFactors(track,this.tyreSet)
    this.climate=climate.plan?{...climate}:climate
    this.rails=railSections(track)
    this.damage=damageSites(track,climate.dynamic||climate.wetness>0)
    this.wiper=new WiperDrive(onGlass(climate),!!track.winter)
    this.film=new RoadFilm(track.winter)
    this.history=new RoadHistory(track)
    this.condition=freshCondition()
    this.lights=true
    this.elapsed=0; this.penalty=0; this.splits=[]; this.impact=0
    this.recover(0)
  }
  recover(s,offset=0){
    if(this.kegs)recoverLoad(this)
    if(this.track.circuit)s=wrapStation(this.track,s)
    this.film.surges=[]
    this.film.splash=0
    // Keep the dents through recovery, but leave the blow at the crash.
    this.recoveredAtStrike=this.condition.serial
    this.roadContacts=new RoadContacts()
    Object.assign(this,{s,field:null,excursion:null,offset,yaw:0,u:0,v:0,rate:0,steer:0,aim:0,rackRate:0,feedback:0,gas:0,brake:0,
      drive:{coupled:!!this.spec.centreDiff},shaftForce:0,limiting:false,gear:1,rpm:this.condition.failure?0:this.spec.idle,roll:0,pitch:0,heave:0,spin:0,revWait:0,
      shiftWait:0,oldGear:1,brakeReach:0,shiftQueue:0,clutch:0,ax:0,ay:0,impact:0,slip:0,gravel:0,shake:0,wheelSlip:0,
      bump:0,bumpSide:0,bumpCount:0,bumpLevel:0,knocks:Array(8),wheelDrop:[0,0,0,0],
      wheelSpin:[0,0,0,0],wheelSteer:[0,0,0,0],waterByWheel:[0,0,0,0],
      ride:rideState(this.spec),tyres:newTyres(this.spec,this.climate,this.tyres),roughness:0,puddle:0,shoulder:0,lockup:0,scrub:0,
      impactCount:0,contactSurface:null,hitSide:0,scrape:0,handbrake:false,draft:0,
      kickRoll:0,kickPitch:0,rollRate:0,pitchRate:0,odometer:this.odometer||0},this.spec.turbo&&freshTurbo())
    conditionStep(this,0)
    groundContact(this,0)
    if(this.track.points){
      const p=this.track.sample(s)
      followRoad(this,p,0)
      settleRide(this,p)
    }
  }
  get speed(){return (this.excursion?.velocity.length()??Math.hypot(this.u,this.v))*3.6}
  get cover(){return coverAt(this.track,this.s)}
  get wetness(){return sampleFilm(this.track,this.s,this.offset,this.climate.wetness,this.climate)}
  get time(){return this.elapsed+this.penalty}
  get finished(){return !this.track.circuit&&this.s>=this.track.length&&!this.condition.failure}
  get retired(){return !!this.condition.failure&&(this.excursion?!!this.excursion.stranded:this.condition.still>.92)}
  get view(){
    const ratio=this.spec.steeringRatio||steeringRatio
    return {field:this.field,audience:this.audience,wreckage:this.wreckage,debris:this.debris,barriers:this.barriers,excursion:this.excursion,litres:this.litres,condition:this.condition,steer:this.steer,spin:this.spin,brake:this.brake,gear:this.gear,rpm:this.rpm,
      fourWheelDrive:!!this.drive.coupled,countdown:this.countdown,
      carrier:this.carrier,kegs:this.kegs,roll:this.roll+this.kickRoll,pitch:this.pitch+this.kickPitch,heave:this.heave,speed:this.speed,
      shiftWait:this.shiftWait,oldGear:this.oldGear,brakeReach:this.brakeReach,
      lift:this.spec.rideLift||0,lateral:this.ay,forward:this.ax,turnRate:this.rate,shakeSpeed:this.shake,
      tyres:this.tyres,wheelSpin:this.wheelSpin,wheelSteer:this.wheelSteer,odometer:this.odometer,
      wheelDrop:this.wheelDrop,steeringAngle:this.steer*ratio,steeringSpeed:this.rackRate*ratio,
      throttle:this.gas,time:this.elapsed,penalty:this.penalty,slip:this.slip,lights:this.lights,handbrake:this.handbrake,
      history:this.history,film:this.film,parkedFor:this.wiper.clock-this.wiper.parkedAt,period:this.wiper.duration,
      rain:onGlass(this.climate),rainClock:this.wiper.clock,sweep:this.wiper.turns,screen:this.wiper,cover:this.cover,
      ...this.spec.turbo&&{boost:this.boost},...this.beacon!=null&&{beacon:this.beacon}}
  }
  stage(gas,dt){
    stageMotor(this,gas,dt)
    if(this.spec.turbo)spoolUp(this,dt,.3)
    this.wiper.step(dt,0)
  }
  change(gear){
    if(gear===this.gear || gear===0 || gear>this.spec.ratios.length || gear< -1)return
    if(gear<0 && this.u>1 || gear>0 && this.u< -1)return
    if(gear>0 && this.wheelRpm(this.u,gear)>this.spec.redline+250)return
    this.oldGear=this.gear; this.gear=gear; this.shiftWait=.45; this.clutch=.23
  }
  wheelRpm(u,gear){
    const c=this.spec
    return Math.abs(u)*c.finalDrive*(gear<0?c.reverse:c.ratios[gear-1])*60/(tau*c.wheelRadius)
  }
  advance(input,settings={},dt=stepSize){
    if(this.finished||this.retired)return
    const c=this.spec, track=this.track, centre=track.sample(this.s)
    const a=Math.abs(this.u)
    this.elapsed+=dt
    updateConditions(this)
    if(this.excursion)this.history.land(this.elapsed)
    this.handbrake=!!input.hand
    this.brakeReach=clamp(this.brakeReach+(this.handbrake?6.5:-5.2)*dt,0,1)
    this.wiper.step(dt,this.u,this.cover)
    conditionStep(this,dt)
    if(c.turbo)spoolUp(this,dt)
    if(this.carrier)moveCarrier(this,dt)
    if(this.kegs)moveKegs(this,dt)
    if(!this.sharedWorld){
      moveDebris(this,dt)
      if(this.condition.shed)moveShed(this,dt)
      if(this.condition.panels)movePanels(this,dt)
    }
    this.impact=Math.max(0,this.impact-2.7*dt)
    if(this.excursion){
      stepExcursion(this,input,dt)
      if(!this.sharedWorld)scatter(this,dt)
      consumeFuel(this,dt)
      groundContact(this,dt)
      return
    }
    const p=terrainFrame(this,centre,dt)
    if(this.field&&(leavingDeck(this)||reachWater(this)||this.field.rough>.665||this.field.air>.83||Math.abs(this.ride.roll)>1.03)){
      leaveRoad(this,Math.sign(this.offset)||1)
      stepExcursion(this,input,dt)
      if(!this.sharedWorld)scatter(this,dt)
      consumeFuel(this,dt)
      groundContact(this,dt)
      return
    }
    followRoad(this,p,dt)
    if(this.field)this.field.air=this.tyres.some(t=>t.normal>.02)?0:this.field.air+dt
    this.shiftWait=Math.max(0,this.shiftWait-dt);this.clutch=Math.max(0,this.clutch-dt)
    const auto=settings.transmission!=='manual'
    const failed=this.condition.failure
    if(failed)this.shiftQueue=0
    else if(auto){
      this.shiftQueue=0
      if(this.gear>0 && a<.28 && input.brake>.2 && !input.gas){
        this.revWait+=dt
        if(this.revWait>.42)this.change(-1)
      } else {
        this.revWait=0
        if(this.gear===-1 && this.u>-.3 && input.gas>.05)this.change(1)
      }
      if(this.gear>0 && !this.shiftWait){
        const rpm=this.wheelRpm(a,this.gear)
        const spinning=this.wheelSlip>.43&&this.rpm>c.redline-420&&rpm>(c.shift?c.redline*.657:3710)
        // In the snow, Arcade eases the pedal for the driver. That is no reason
        // to change up early.
        const pedal=c.arcade&&track.winter?Math.max(this.gas,input.gas):this.gas
        const up=pedal>.72?(c.shift?.full??5150):(c.shift?.part??4290)
        const down=pedal>.5?(c.shift?.down??2540):(c.shift?.light??1840)
        if(spinning||rpm>up)this.change(this.gear+1)
        else if(rpm<down&&this.gear>1)this.change(this.gear-1)
      }
    }else{
      // One early press can follow the active shift. Let the lever finish
      // its stroke and reconnect the clutch before starting the next one.
      if(input.shift)this.shiftQueue=input.shift
      if(this.shiftQueue&&this.shiftWait<=.001){
        const step=this.shiftQueue
        this.shiftQueue=0
        this.change(this.gear===1&&step<0?-1:this.gear===-1&&step>0?1:this.gear+step)
      }
    }
    const rev=this.gear===-1
    // A key is all or nothing. In a tuned car it presses the pedal down more
    // slowly, so that taps meter the power. It always comes up at once.
    let foot=auto&&rev?input.brake:input.gas
    if(c.arcade)foot*=holdThrottle(this)
    this.gas=damp(this.gas,foot,c.pedal&&!input.analog&&foot>this.gas?c.pedal:14,dt)
    this.brake=damp(this.brake,auto&&rev?input.gas:input.brake,22,dt)
    if(failed){
      // Driver disengages the dead engine and brakes to a halt. Preserve
      // momentum and steering, including the pull from a torn brake line.
      this.gas=0
      this.brake=Math.max(this.brake,clamp((this.elapsed-this.condition.failedAt-.32)*.76,0,1))
    }
    steerRack(this,input,settings,dt)
    const {acc,lat,yaw}=tyreForces(this,input.hand,p,dt)
    rackLoad(this,dt)
    const prevU=this.u
    this.u=clamp(this.u+dt*(acc+this.v*this.rate),-11,c.maxVelocity??49)
    const stopForce=this.brake*c.mass*c.brake+(input.hand?c.mass*4.4:0)
    if((prevU*this.u<=0||a<.09)&&Math.abs(this.shaftForce)<stopForce+80){
      this.u=0
      if(a<.09)for(const t of this.tyres)t.speed=0
    }
    this.rate+=dt*(yaw/c.inertia-this.rate*(input.hand?.06:.49))
    this.v+=dt*(lat-this.u*this.rate)
    if(c.arcade)steady(this,dt)
    const kinetic=clamp((Math.hypot(a,this.v)-1.5)/3,0,1)
    const slowRate=Math.tan(this.steer)*this.u/c.wheelbase
    this.rate=clamp(mix(slowRate,this.rate,kinetic),-2.31,2.31)
    this.v=mix(slowRate*c.wheelbase*c.frontShare,this.v,kinetic)
    // u, v belong to the CG, but track position and mesh are at the axle
    // midpoint. Account for the lateral velocity difference while yawing.
    const middle=this.v-(c.frontShare-.5)*c.wheelbase*this.rate
    if(this.field)moveField(this,centre,middle,dt)
    else{
      const ds=(this.u*Math.cos(this.yaw)-middle*Math.sin(this.yaw))/Math.max(.7,1-p.curvature*this.offset)
      const side=this.u*Math.sin(this.yaw)+middle*Math.cos(this.yaw)
      this.offset+=side*dt
      this.yaw+=dt*(this.rate-p.curvature*ds)
      this.yaw=Math.atan2(Math.sin(this.yaw),Math.cos(this.yaw))
      const min=track.entryLimit??-4
      if(track.circuit)this.s=wrapStation(track,this.s+ds*dt)
      else{
        this.s=clamp(this.s+ds*dt,min,track.length)
        if(this.s<=min&&ds<0)this.u=0
      }
    }
    resolveVerge(this,dt)
    if(track.winter)ploughSnow(this,dt)
    collide(this)
    if(!this.sharedWorld)scatter(this,dt)
    if(this.condition.failure&&this.condition.still>.38){
      this.u=this.v=this.rate=0
      for(const t of this.tyres)t.speed=0
    }
    this.ax=damp(this.ax,acc,10,dt);this.ay=damp(this.ay,lat,9,dt)
    this.ride.ax=acc;this.ride.ay=lat
    consumeFuel(this,dt)
    groundContact(this,dt)
    this.film.advance(this,dt)
    recordRoad(this,dt)
    this.roadContacts.step(this,dt)
    this.spin+=this.u*dt/c.wheelRadius
    this.odometer+=this.speed*dt/3.6
    if(!track.circuit&&this.s>=track.splits[this.splits.length])this.splits.push(this.time)
  }
}
