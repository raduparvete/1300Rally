import {fieldPose} from './offroad.js'
import * as T from 'three'
import {clamp,stagePoint} from './stages.js'
import {boreView,held} from './tunnelBore.js'

// Camera distances in metres. The focal length is a 36 mm-wide sensor
// equivalent with a 16:9 crop. Aim and orbit follow the road at the tyres.
const rad=Math.PI/180
// The wheels, physical chassis, cameras and the replay scout share this
// projected road frame. A slide rotates the directions of grade and camber.
export function placeCar(car,v,track=v.track){
  const p=fieldPose(v,stagePoint(track,v.s,v.offset))
  if(v.excursion){
    const f=v.excursion
    car.quaternion.copy(f.rotation)
    car.position.copy(f.centre).negate().applyQuaternion(f.rotation).add(f.location)
    p.x=car.position.x;p.y=car.position.y;p.z=car.position.z
    return p
  }
  const a=Math.sin(v.yaw),b=Math.cos(v.yaw)
  const grade=Math.atan(p.slope*b+p.bank*a)
  const cross=Math.atan(p.bank*b-p.slope*a)
  car.position.set(p.x,p.y+.012,p.z)
  car.rotation.set(grade,-p.heading-v.yaw,cross,'YXZ')
  return p
}
// Rear three-quarter perspective calibrated against the owner's 1280 × 858
// photograph. The lens conversion preserves framing at this image height.
export function rearStudy(){
  return new OrbitShot({angle:24.9042,elevation:10.4527,roll:3.5303,radius:2.2143,height:.8549,
    pan:1.4714,focal:828.465*20.25/858,depth:false,levelWithCar:true})
}
export class OrbitShot{
  constructor(options={}){
    this.reset()
    Object.assign(this,options)
    this.target=new T.Vector3()
    this.horizon=new T.Vector3()
    this.offset=new T.Vector3()
  }
  reset(){
    this.angle=-152
    this.elevation=3.5
    this.radius=6.9
    this.height=.776
    this.focal=43
    this.pan=0
    this.roll=0
    this.frameX=this.frameY=.5
    this.depth=true
    this.focus=0
    this.levelWithCar=false
  }
  place(c,car,vehicle,world){
    const a=rad*this.angle,el=rad*this.elevation,r=this.radius
    this.target.set(0,this.height,this.pan).applyQuaternion(car.quaternion).add(car.position)
    this.offset.set(Math.sin(a)*Math.cos(el),Math.sin(el),Math.cos(a)*Math.cos(el))
      .multiplyScalar(r).applyQuaternion(car.quaternion)
    c.position.copy(this.target).add(this.offset)
    const inside=boreView(held,c.position,car.position,vehicle,world)
    if(inside)c.position.lerp(held,inside)
    const floor=world?.ground?.(c.position.x,c.position.z)
    if(Number.isFinite(floor))c.position.y=Math.max(floor+.19,c.position.y)
    if(this.levelWithCar)c.up.set(0,1,0).applyQuaternion(car.quaternion)
    c.lookAt(this.target)
    if(this.levelWithCar)c.up.set(0,1,0)
    c.rotateZ(this.roll*rad)
    c.fov=2*Math.atan(10.125/clamp(this.focal,this.replayLens?1:16,190))/rad
    this.focus=this.depth?c.position.distanceTo(this.target):0
  }
}

// A pan from a fixed point beside the road. The tripod is anchored to
// the same terrain triangles as the scenery, even on a cut hillside.
export class TripodShot extends OrbitShot{
  constructor({station,side,rise,...options}){
    super(options)
    this.station=station
    this.side=side
    this.rise=rise
  }
  anchor(out,track,world){
    const q=stagePoint(track,this.station,this.side)
    const terrain=world?.ground?.(q.x,q.z)
    return out.set(q.x,Math.max(q.y+this.rise,Number.isFinite(terrain)?terrain+.17:-Infinity),q.z)
  }
  place(c,car,vehicle,world){
    this.anchor(c.position,vehicle.track,world)
    this.target.set(0,this.height,this.pan).applyQuaternion(car.quaternion).add(car.position)
    c.lookAt(this.target)
    c.rotateZ(this.roll*rad)
    c.fov=2*Math.atan(10.125/clamp(this.focal,16,190))/rad
    this.focus=this.depth?c.position.distanceTo(this.target):0
  }
}

// Shift the optical centre without yawing the lens away from the car.
// The next regular camera update restores a centred projection.
export function frameSubject(camera,shot){
  if(!(shot instanceof OrbitShot)||shot.frameX===.5&&shot.frameY===.5)return
  const m=camera.projectionMatrix
  m.elements[8]=1-2*shot.frameX
  m.elements[9]=2*shot.frameY-1
  camera.projectionMatrixInverse.copy(m).invert()
}
