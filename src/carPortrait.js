import * as T from 'three'
import {lens,frameLens} from './roadCamera.js'

// The car of the loading screen is the driveable car, photographed from the
// side with its own paint while a menu picture or the garage is on screen.
// The body and the two near wheels are kept apart, so that the wheels can
// turn. Everything happens within one frame and is never seen.
const drawable=o=>o.isMesh||o.isPoints||o.isLine||o.isSprite
const ground=.4,sharpest=230
const pictures=new Map()
const key=car=>car.id+'/'+(car.livery?.id??'')
export const portrait=car=>car&&pictures.get(key(car))

const sheet=(w,h)=>{
  const canvas=document.createElement('canvas')
  canvas.width=Math.max(1,Math.round(w));canvas.height=Math.max(1,Math.round(h))
  return [canvas,canvas.getContext('2d')]
}

export function takePortrait(view,mark=()=>{}){
  const car=view.car,root=view.ext?.root
  if(!car||!root||pictures.has(key(car)))return portrait(car)
  let scene=root
  while(scene.parent)scene=scene.parent
  if(!scene.isScene||!root.visible)return
  const {dynamics:d}=car,r=view.r,gl=r.domElement
  const near=root.children.filter(o=>/ right$/.test(o.name))
  if(near.length!==2)return
  // The outer side of the near tyres is the plane in which a metre is a metre.
  const face=Math.max(...near.map(o=>o.position.x))+(d.tyreWidth??.17)/2
  const half=d.halfLength+.45,top=2.1
  const aspect=gl.width/gl.height,wide=Math.max(half,(top+ground)*aspect/2)
  const camera=view.portraitCamera??=new T.PerspectiveCamera()
  camera.position.set(face+lens.away,lens.height,0)
  camera.rotation.set(0,Math.PI/2,0)
  camera.updateMatrixWorld()
  frameLens(camera,-wide,wide,-ground,2*wide/aspect-ground,.5,40)

  const own=new Set(),others=[],lights=[]
  root.traverse(o=>own.add(o))
  scene.traverse(o=>{
    if(o.isLight)lights.push([o,o.intensity,o.color.clone(),o.groundColor?.clone(),o.position.clone()])
    else if(drawable(o)&&!own.has(o))others.push([o,o.layers.mask])
  })
  const rubber=[]
  for(const hub of near)hub.traverse(o=>{if(drawable(o))rubber.push([o,o.renderOrder])})
  const {background,environmentIntensity}=scene
  const shown=root.children.map(o=>[o,o.visible]),pose=[root.position.clone(),root.quaternion.clone()]
  const target=r.getRenderTarget(),clear=r.getClearColor(new T.Color()),alpha=r.getClearAlpha()
  const px=Math.min(sharpest,gl.width/(2*wide)),w=2*half*px,h=(top+ground)*px
  const from=[(wide-half)*gl.width/(2*wide),gl.height-(top+ground)*gl.width/(2*wide),2*half*gl.width/(2*wide),(top+ground)*gl.width/(2*wide)]
  // The same kind of picture as the menu's, so that no shader has to change.
  const buffer=view.direct.samples!=null||view.optics&&view.quality!=='low'?lensBuffer(view):null
  let body,arch,full,wheels
  const expose=()=>{
    r.setRenderTarget(null);r.setClearColor(0,0);r.clear()
    view.direct.draw(r,scene,camera,true,buffer)
    const [canvas,ctx]=sheet(w,h)
    ctx.drawImage(gl,...from,0,0,canvas.width,canvas.height)
    return canvas
  }
  const colour=()=>{for(const [o,order] of rubber){o.renderOrder=order;for(const m of [o.material].flat())m.colorWrite=true}}
  try{
    for(const [o] of others)o.layers.mask=0
    scene.background=null
    moonlight(scene,lights)
    root.position.set(0,0,0);root.quaternion.identity()
    view.ext.update({steer:0,heave:d.rideLift||0,occupied:true})
    root.updateMatrixWorld(true)
    r.shadowMap.autoUpdate=true
    full=expose()
    r.shadowMap.autoUpdate=false
    for(const o of near)o.visible=false
    body=expose()
    for(const o of near)o.visible=true
    // Draw the wheels first and without colour. They leave a hole in the
    // body wherever they stand in front of it, and the wings stay whole.
    for(const [o] of rubber){o.renderOrder=-100;for(const m of [o.material].flat())m.colorWrite=false}
    arch=expose()
    colour()
    for(const o of root.children)if(!near.includes(o))o.visible=false
    wheels=expose()
  }finally{
    colour()
    for(const [o,on] of shown)o.visible=on
    for(const [o,mask] of others)o.layers.mask=mask
    for(const [o,intensity,color,groundColor,position] of lights){
      o.intensity=intensity;o.color.copy(color);o.position.copy(position)
      if(groundColor)o.groundColor.copy(groundColor)
    }
    scene.background=background
    scene.environmentIntensity=environmentIntensity
    root.position.copy(pose[0]);root.quaternion.copy(pose[1])
    root.updateMatrixWorld(true)
    r.shadowMap.autoUpdate=true
    r.setRenderTarget(target);r.setClearColor(clear,alpha)
    buffer?.setSize(1,1)
  }
  mark('pictures')
  // Points of the car, in metres from the middle of the picture and the road.
  const spot=(x,y,z)=>{
    const p=new T.Vector3(x,y,z).applyMatrix4(camera.matrixWorldInverse).applyMatrix4(camera.projectionMatrix)
    return {x:p.x*wide,y:(p.y+1)/2*(2*wide/aspect)-ground}
  }
  const turning=near.map(o=>{
    const radius=d.wheelRadius??o.position.y,at=spot(face,o.position.y,o.position.z)
    const rim=spot(face,o.position.y+radius,o.position.z).y-at.y
    return {...at,radius:rim,picture:rolling(wheels,(at.x+half)*px,(top-at.y)*px,rim*px*1.03)}
  })
  const lamp=car.headlights?.find(p=>p[0]>0),tail=car.rearLights?.tail
  const shot={
    half,top,ground,px,body,arch,wheels:turning,
    mirrored:mirrored(full,px),
    lamp:lamp?spot(lamp[0],lamp[1],lamp[2]):{x:half-.5,y:.6},
    tail:tail?spot(tail[0],tail[1],tail[2]):{x:.5-half,y:.6}
  }
  mark('parts')
  // A handful of cars is enough. The oldest leaves first.
  pictures.set(key(car),shot)
  if(pictures.size>6)pictures.delete(pictures.keys().next().value)
  return shot
}
function lensBuffer(view){
  return view.portraitBuffer??=new T.WebGLRenderTarget(1,1,{samples:4,resolveDepthBuffer:false,
    type:view.support.hdr?T.HalfFloatType:T.UnsignedByteType})
}
// Cold light from above and behind, and a little warmth off the lit road.
function moonlight(scene,lights){
  scene.environmentIntensity=.24
  for(const [o] of lights){
    if(o.isDirectionalLight){
      o.intensity=o===lights.find(l=>l[0].isDirectionalLight)[0]?1.9:0
      o.color.set(0xb9cdf2)
      o.position.set(5.5,8.5,3.2)
    }else if(o.isHemisphereLight){
      o.intensity=.5
      o.color.set(0x8ea6cc);o.groundColor.set(0x6b5a43)
    }else o.intensity*=.3
  }
}
// One wheel on its own, blurred over the angle it turns while a shutter is
// open. Its hub is the middle of the picture.
function rolling(source,x,y,r){
  const size=Math.ceil(2*r),[canvas,ctx]=sheet(size,size)
  const copies=14,arc=.42
  ctx.translate(size/2,size/2)
  ctx.beginPath();ctx.arc(0,0,r,0,7);ctx.clip()
  for(let i=0;i<copies;i++){
    ctx.save()
    ctx.globalAlpha=1/(i+1)
    ctx.rotate(arc*(i/(copies-1)-.5))
    ctx.drawImage(source,-x,-y)
    ctx.restore()
  }
  return canvas
}
// The car upside down on the wet road, softer the further it is from it.
function mirrored(full,px){
  const w=full.width,h=full.height,[small,s]=sheet(w/7,h/4)
  s.translate(0,small.height);s.scale(1,-1)
  s.drawImage(full,0,0,small.width,small.height)
  return small
}
