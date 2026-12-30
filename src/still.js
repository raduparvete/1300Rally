import {Vector3} from 'three'
import {tr} from './language.js'
import {OrbitShot,frameSubject} from './photography.js'
import {clamp} from './stages.js'
import {PhotoFilm,cameraRay,pupil} from './film.js'
import {saveFrame} from './photo.js'

export const compositions=[
  {name:'Front',angle:-155,elevation:2.4,radius:7.7,focal:45},
  {name:'Rear',angle:27,elevation:6,radius:7.94,focal:44},
  {name:'Profile',angle:-88,elevation:1.55,radius:8.9,focal:51},
  {name:'Overhead',angle:148,elevation:48,radius:13.9,focal:42},
  {name:'Close-up',angle:-158,elevation:4,height:.62,pan:-1.64,radius:4.7,focal:78}
]
export const lensSettings=[
  {id:'focal',label:'Lens',values:[16,20,24,28,32,35,38,40,42,44,45,48,50,51,55,60,65,70,75,78,80,85,90,100,110,120,135,150],format:v=>v+' mm'},
  {id:'aperture',label:'Aperture',values:[1.2,1.4,1.8,2,2.8,4,5.6,8,11,16,0],format:v=>v?'ƒ/'+v:'All in focus'},
  {id:'shutter',label:'Shutter',values:[0,2000,1000,500,250,125,80,60,40,30],format:v=>v?'1/'+v:'Freeze'},
  {id:'ev',label:'Exposure',values:Array.from({length:13},(_,i)=>(i-6)/3),format:v=>(v>0?'+':'')+v.toFixed(1)+' EV'},
  {id:'roll',label:'Roll',values:Array.from({length:51},(_,i)=>i-25),format:v=>(v>0?'+':'')+v+'°'}
]
export const presets=['Car','Near side','Far side','Landscape']
export function focusPlane(depth,index){
  if(index===3)return 90
  return Math.max(.61,depth+(index===1?-.86:index===2?.86:0))
}

export const samples=41
const clearances=[
  [1,0,1],[-1,0,1],[1,8,1],[-1,8,1],[1,0,.68],[-1,0,.68],
  [1,16,1],[-1,16,1],[1,1,.42],[-1,1,.42],[1,25,.64],[-1,25,.64],
  [1,-3,.34],[-1,-3,.34]
]
// Check the roofline, both ends and the cabin. The same plan can be
// scored for moving trackside cameras without querying the GPU.
export function bodyTargets(car,spec){
  const x=spec.halfWidth*.83,z=spec.halfLength*.818
  return [[0,.77,0],[0,.54,z],[0,.54,-z],[0,1.27,.26],
    [x,.51,z],[-x,.51,z],[x,.51,-z],[-x,.51,-z],[x,.48,0],[-x,.48,0]]
    .map(p=>new Vector3(...p).applyQuaternion(car.quaternion).add(car.position))
}
export function obstacles(eye,points,blocked,cutoff=Infinity){
  let score=0
  for(let i=0;i<points.length&&score<cutoff;i++)if(blocked(eye,points[i]))score+=i<4?3:1
  return score
}
// The photograph integrates wheel rotation and body movement around a
// frozen instant. Only a short-lived render pose changes, never the solver.
export function exposePose(v,view,car,delta){
  if(!delta)return
  const dx=v.v*delta,dz=-v.u*delta
  car.translateX(dx)
  car.translateZ(dz)
  car.rotateY(-v.rate*delta)
  view.wheelSpin=v.wheelSpin.map((spin,i)=>spin+v.tyres[i].speed*delta/v.spec.wheelRadius)
  if(v.wiper.running)view.sweep=clamp(view.sweep+delta/v.wiper.duration,Math.floor(view.sweep),Math.floor(view.sweep)+1)
}

export class Still extends OrbitShot{
  constructor(hdr){
    super()
    this.hdr=hdr
    this.film=hdr?new PhotoFilm():null
    this.done=0
    this.dirty=true
    this.ev=0
    this.aperture=2.8
    this.shutter=125
    this.targetPlane=0
    this.setPose(0)
  }
  setPose(index){
    this.index=(index+compositions.length)%compositions.length
    this.replayLens=false
    this.reset()
    Object.assign(this,compositions[this.index])
    this.findAngle=true
    this.depth=false
    this.targetPlane=0
    this.invalidate()
  }
  fromTripod(shot,c,car){
    // Keep the frame the player stopped on. Convert the fixed pan back
    // into the local orbit, so arrow keys and dragging still work.
    const eye=c.position.clone().sub(shot.target).applyQuaternion(car.quaternion.clone().invert())
    this.angle=Math.atan2(eye.x,eye.z)*180/Math.PI
    this.radius=eye.length()
    this.elevation=Math.asin(eye.y/this.radius)*180/Math.PI
    this.height=shot.height;this.pan=shot.pan
    this.roll=shot.roll;this.frameX=shot.frameX;this.frameY=shot.frameY
    const scale=c.aspect<1.38?1.38/c.aspect:1
    this.focal=shot.focal*scale
    this.replayLens=true
    this.findAngle=false
    this.invalidate()
  }
  change(id,steps){
    if(id==='pose'){this.setPose(this.index+steps);return}
    if(id==='focus'){
      this.targetPlane=(this.targetPlane+steps+presets.length)%presets.length
    }else{
      const data=lensSettings.find(item=>item.id===id)
      if(!data)return
      let k=data.values.indexOf(this[id])
      if(k<0){
        const n=data.values.findIndex(v=>v>this[id])
        k=(n<0?data.values.length:n)-(steps>0?1:0)
      }
      this[id]=data.values[clamp(k+steps,0,data.values.length-1)]
    }
    if(id==='ev')this.dirty=true
    else this.invalidate()
  }
  get progress(){return this.done/samples}
  get controls(){
    const data=this.hdr?lensSettings:lensSettings.filter(({id})=>!['aperture','shutter'].includes(id))
    const descriptors=data.map(({id,label,format,values})=>({
      id,label,text:format(id==='focal'?Math.round(this[id]):this[id]),first:this[id]===values[0],last:this[id]===values.at(-1)
    }))
    if(this.hdr)descriptors.splice(2,0,{id:'focus',label:'Focus',text:presets[this.targetPlane]})
    return [{id:'pose',label:'Camera',text:this.replayLens?'Replay':compositions[this.index].name},...descriptors]
  }
  orbit(dx,dy,pan=false){
    if(pan){
      this.frameX=clamp(this.frameX+dx,.108,.892)
      this.frameY=clamp(this.frameY+dy,.125,.875)
    }else{
      this.angle=(this.angle+dx*248)%360
      this.elevation=clamp(this.elevation+dy*101,-12,84)
    }
    this.invalidate()
  }
  dolly(d){
    this.radius=clamp(this.radius*Math.exp(d),2.72,this.replayLens?96:24)
    this.invalidate()
  }
  invalidate(){
    if(this.film)this.film.samples=0
    this.done=0
    this.dirty=true
  }
  avoidObstacles(c,car,v,world){
    const {angle,radius,elevation,focal}=this
    const points=bodyTargets(car,v.spec)
    const lenses=lensSettings[0].values
    let best,cost=Infinity
    for(const [side,rise,fraction] of clearances){
      this.angle=side*angle
      this.elevation=clamp(elevation+rise,-12,84)
      this.radius=Math.max(2.94,radius*fraction)
      super.place(c,car,v,world)
      const score=obstacles(c.position,points,world.blocked,cost)
      if(score>=cost)continue
      const f=focal*this.radius/radius
      this.focal=lenses.reduce((a,b)=>Math.abs(a-f)<Math.abs(b-f)?a:b)
      cost=score
      best={angle:this.angle,elevation:this.elevation,radius:this.radius,focal:this.focal}
      if(score===0)break
    }
    Object.assign(this,best)
  }
  place(c,car,v,world){
    if(this.findAngle&&world?.blocked)this.avoidObstacles(c,car,v,world)
    this.findAngle=false
    super.place(c,car,v,world)
    // Keep an identical horizontal composition on a narrow monitor.
    if(c.aspect<1.38)c.fov=2*Math.atan(Math.tan(c.fov*Math.PI/360)*1.38/c.aspect)*180/Math.PI
    this.focusDepth=focusPlane(c.position.distanceTo(this.target),this.targetPlane)
  }
  expose(camera,car,v,view,canvas){
    const ray=this.ray
    // Truck with the car during exposure. Yaw, individual tyre speeds and
    // the travel of rain through the view remain visible in the image.
    camera.position.sub(car.position)
    exposePose(v,view,car,ray.time)
    camera.position.add(car.position)
    frameSubject(camera,this)
    pupil(camera,ray,this.focusDepth,canvas.width,canvas.height)
  }
  capture(){
    this.requested=true
  }
  draw(renderer,vehicle,toast){
    const r=renderer.r,canvas=r.domElement
    let complete=this.done>=samples
    if(!this.dirty&&!this.requested&&complete)return
    if(!complete||!this.hdr){
      if(this.film)this.film.size(canvas.width,canvas.height)
      this.ray=cameraRay(this.done,this.focal,this.aperture,this.shutter)
      const exposure=r.toneMappingExposure
      if(!this.hdr)r.toneMappingExposure*=Math.pow(2,this.ev)
      try{
        renderer.draw(vehicle,2,0,0,this)
      }finally{r.toneMappingExposure=exposure}
      this.done=this.hdr?this.film.samples:samples
      complete=this.done>=samples
    }
    this.film?.show(r,renderer.cam,this.ev)
    this.dirty=false
    if(complete&&this.requested){
      this.requested=false
      const label=vehicle.track.name+' '+Math.round(vehicle.s)+'m '+Math.round(this.focal)+'mm'
      saveFrame(canvas,label,ok=>toast(tr(ok?'Photo captured':'Capture unavailable')))
    }
  }
  dispose(){
    this.film?.dispose()
  }
}
