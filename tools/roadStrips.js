// Film the forest beside a straight road as long strips, for the loading
// screen. Each strip holds what stands at one depth and repeats without a
// visible seam. The light comes from behind, as from the car's own lamps; the
// loading screen lays the night over it.
//   roadStrips.html
//   await strips.film('near')        shows one strip
//   await strips.save('http://127.0.0.1:5215/')   sends all of them as PNG
import * as T from 'three'
import {layby} from '../src/title.js'
import {createWorld} from '../src/world/index.js'
import {crownLibrary} from '../src/world/conifers.js'
import {weatherProfiles} from '../src/climate.js'
import {setSunDisc,shadowKind} from '../src/world/shadow.js'
import {lightingMap} from '../src/lightingMap.js'
import {fitSurfaces} from '../src/surfaceFiles.js'
import {lens,frameLens,roadStrips,shrink} from '../src/roadCamera.js'

const scale=140,slice=.25
// The blur of the movement, the beam that falls on it and the light behind it.
const layers={
  far:{blur:3,sky:true,power:60,ahead:17,sun:6},
  middle:{blur:5,power:34,ahead:14,sun:6},
  near:{blur:8,power:15,ahead:9,sun:4},
  road:{blur:40,power:1.3,ahead:9,sun:.1,exposure:.9},
  front:{blur:60,power:1.6,ahead:9,sun:.3,exposure:.8}
}
for(const name in layers)Object.assign(layers[name],roadStrips[name])
const track=Object.assign(layby(),{
  length:70,clearView:x=>x< -2.6,
  sample:s=>({x:0,z:-s,y:0,heading:0,curvature:0,bank:0,slope:0})
})
const conditions={...weatherProfiles.santa,lamps:0,wind:0,sun:3.4,sunColor:0xffe3b8,sky:0x9db4d8,ground:0x55504a,bounce:.5,
  environment:.1,fog:0x0b1118,density:.011,leaf:.6,rain:0}
const renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true})
renderer.toneMapping=T.ACESFilmicToneMapping
renderer.toneMappingExposure=1.05
renderer.shadowMap.enabled=true
renderer.shadowMap.type=shadowKind
const scene=new T.Scene(),camera=new T.PerspectiveCamera()
let world,sun
async function open(){
  fitSurfaces(renderer)
  scene.environment=await lightingMap('/env/autumn.hdr')
  scene.environment.mapping=T.EquirectangularReflectionMapping
  scene.environmentIntensity=conditions.environment
  scene.fog=new T.FogExp2(conditions.fog,conditions.density)
  sun=new T.DirectionalLight(conditions.sunColor,conditions.sun)
  sun.castShadow=true
  Object.assign(sun.shadow.camera,{near:6,far:90,left:-30,right:30,top:26,bottom:-26})
  sun.shadow.mapSize.set(4096,4096)
  sun.shadow.normalBias=.014
  sun.shadow.bias=-.00006
  setSunDisc(sun,.024)
  scene.add(sun,sun.target,new T.HemisphereLight(conditions.sky,conditions.ground,conditions.bounce))
  world=await createWorld(scene,track,conditions,{trees:await crownLibrary()})
  await world.ready
  await world.prepare(renderer)
  scene.traverse(o=>{if(o.isMesh&&o.renderOrder===900)o.visible=false})
}
const ready=open()
// The beam leaves the road at an angle. Its shadows begin at the verge.
const from=[-.72,.17,.67]
const beam={power:9,ahead:9}
function aim(z,ahead=beam.ahead){
  world.lamps.lampFrame.value.makeTranslation(-.16,0,-z-ahead)
  world.lamps.lampPower.value=beam.power
  world.lamps.carOcclusion.value=0
  sun.target.position.set(9,0,z);sun.target.updateMatrixWorld()
  sun.position.set(9+22*from[0]/.9985,22*from[1],z+22*from[2])
}
// The car drives towards -z on its side of the road. The strips look across
// it to the right and are mirrored, so that the road runs to the right.
async function film(name,{z0=-10,winter=false}={}){
  await ready
  const {from,to,at,length,top,bottom,blur,sky,power,ahead}=layers[name]
  Object.assign(beam,{power,ahead});sun.intensity=layers[name].sun
  renderer.toneMappingExposure=layers[name].exposure??2
  const zoom=shrink(at)
  const over=Math.round(4/slice)*slice,total=length+over
  const wide=slice*zoom*scale,h=Math.round((top-bottom)*scale)
  const w=Math.round(length*zoom*scale),full=Math.round(total*zoom*scale)
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
  canvas.width=full;canvas.height=h
  // Draw every slice wider than needed, then keep its middle.
  const px=64,half=px/scale/2
  renderer.setPixelRatio(1);renderer.setSize(px,h,false)
  const near=lens.away+from,far=lens.away+to
  scene.background=sky?new T.Color(conditions.fog):null
  renderer.setClearColor(0,0)
  // The wheels nearest to the camera stand half a metre left of the middle.
  const x=-.5-lens.away
  for(let i=0;i<total/slice;i++){
    const z=z0+(i+.5)*slice
    camera.position.set(x,lens.height,z)
    camera.rotation.set(0,-Math.PI/2,0)
    camera.updateMatrixWorld()
    frameLens(camera,-half,half,bottom,top,near,far)
    aim(z)
    if(i%24===0){
      const eye=new T.PerspectiveCamera(60,1,.1,400)
      eye.position.set(2,1.4,z+3);eye.rotation.copy(camera.rotation);eye.updateMatrixWorld()
      world.update(0,0,eye,'high',null,{time:0},3,true)
      for(let k=0;k<2;k++)renderer.render(scene,camera)
    }
    renderer.shadowMap.autoUpdate=i%24===0
    renderer.clear();renderer.render(scene,camera)
    ctx.drawImage(renderer.domElement,(px-wide)/2,0,wide,h,i*wide,0,wide,h)
  }
  if(winter)snowOver(ctx,full,h,name)
  return close(canvas,w,full-w,blur)
}
// Winter: leaves, grass and the forest floor turn white, bark stays dark. The
// light and shade of the picture remain, so the snow lies where they fell.
function snowOver(ctx,w,h,name){
  const picture=ctx.getImageData(0,0,w,h),{data}=picture
  const ease=(a,b,v)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t)}
  const all=name==='road'||name==='front'
  for(let i=0;i<data.length;i+=4){
    const r=data[i],g=data[i+1],b=data[i+2],light=.3*r+.59*g+.11*b
    const leaf=ease(.72,.92,g/Math.max(1,r))*ease(.12,.4,(Math.max(r,g)-b)/Math.max(8,r,g))
    const snow=all?.93:leaf*.94
    // Fresh snow throws back more light than leaves do.
    const white=name==='front'?light*1.7:name==='road'?light*1.15+16:Math.min(244,light*1.55+7)
    data[i]=r+(white*.93-r)*snow
    data[i+1]=g+(white*.975-g)*snow
    data[i+2]=b+(Math.min(255,white*1.07)-b)*snow
  }
  ctx.putImageData(picture,0,0)
}
// Fade the end of a strip into its beginning, blur it along the road, mirror it.
function close(canvas,w,over,blur){
  const h=canvas.height
  const tile=document.createElement('canvas');tile.width=w;tile.height=h
  const ctx=tile.getContext('2d')
  ctx.drawImage(canvas,0,0)
  const end=document.createElement('canvas');end.width=over;end.height=h
  const e=end.getContext('2d')
  e.drawImage(canvas,-w,0)
  const fade=e.createLinearGradient(0,0,over,0)
  fade.addColorStop(0,'#000');fade.addColorStop(1,'#0000')
  e.globalCompositeOperation='destination-in';e.fillStyle=fade;e.fillRect(0,0,over,h)
  const rest=ctx.createLinearGradient(0,0,over,0)
  rest.addColorStop(0,'#000');rest.addColorStop(1,'#0000')
  ctx.globalCompositeOperation='destination-out';ctx.fillStyle=rest;ctx.fillRect(0,0,over,h)
  ctx.globalCompositeOperation='lighter';ctx.drawImage(end,0,0)
  const out=document.createElement('canvas');out.width=w;out.height=h
  const o=out.getContext('2d')
  o.translate(w,0);o.scale(-1,1);o.drawImage(tile,0,0)
  const picture=o.getImageData(0,0,w,h)
  o.putImageData(streak(picture,blur),0,0)
  return out
}
// A normal picture from the road, to choose the light and the stretch.
async function look(z=0,turn=90,up=1.4,x=0,fov=60){
  await ready
  renderer.setPixelRatio(1);renderer.setSize(1200,675,false)
  const eye=new T.PerspectiveCamera(fov,16/9,.1,400)
  eye.position.set(x,up,z);eye.rotation.set(0,-turn*Math.PI/180,0);eye.updateMatrixWorld()
  scene.background=new T.Color(conditions.fog)
  renderer.shadowMap.autoUpdate=true
  world.update(0,0,eye,'high',null,{time:0},3,true)
  aim(z)
  for(let k=0;k<2;k++)renderer.render(scene,eye)
  const c=document.createElement('canvas');c.width=1200;c.height=675
  c.getContext('2d').drawImage(renderer.domElement,0,0)
  c.style.width='50vw';c.style.display='inline-block'
  document.getElementById('strips').append(c)
}
// Average each point with its neighbours along the road, around the seam.
function streak(picture,n){
  const {width:w,height:h,data}=picture,line=new Float32Array(4*w)
  for(let y=0;y<h;y++){
    const row=4*w*y
    for(let x=0;x<w;x++){
      const k=4*x,a=data[row+k+3]
      for(let c=0;c<3;c++)line[k+c]=data[row+k+c]*a
      line[k+3]=a
    }
    const sum=[0,0,0,0]
    for(let i=0;i<n;i++)for(let c=0;c<4;c++)sum[c]+=line[4*i+c]
    for(let x=0;x<w;x++){
      const at=row+4*((x+(n>>1))%w)
      for(let c=0;c<3;c++)data[at+c]=sum[3]>0?sum[c]/sum[3]+Math.random()*.9:0
      data[at+3]=sum[3]/n
      for(let c=0;c<4;c++)sum[c]+=line[4*((x+n)%w)+c]-line[4*x+c]
    }
  }
  return picture
}
window.strips={from,beam,renderer,ready,layers,look,scene,get sun(){return sun},conditions,world:()=>world,clear(){document.getElementById('strips').innerHTML=''},film:async(name,options)=>{
  const c=await film(name,options)
  name=options?.winter?name+'-snow':name
  c.id=name;document.getElementById(name)?.remove()
  document.getElementById('strips').append(c)
  return [name,c.width,c.height]
},async save(url){
  const done=[]
  for(const winter of [false,true])for(const layer of Object.keys(layers)){
    const name=winter?layer+'-snow':layer
    await window.strips.film(layer,{winter})
    const blob=await new Promise(r=>document.getElementById(name).toBlob(r,'image/png'))
    await fetch(url+name+'.png',{method:'POST',body:blob,mode:'no-cors'})
    done.push([name,Math.round(blob.size/1024)+' KB'])
  }
  return done
}}
