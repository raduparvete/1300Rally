// Development page. Fixed long-lens views of one body in neutral light, for
// checking proportions against photographs. ?paint=galben&view=front|rear|side|fq|rq|top
import * as T from 'three'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
import {cars,inLivery} from '../src/cars/index.js'
import {shadowKind} from '../src/world/shadow.js'
const q=new URLSearchParams(location.search)
const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
r.toneMapping=T.ACESFilmicToneMapping
r.shadowMap.enabled=true;r.shadowMap.type=shadowKind
r.setPixelRatio(1)
document.body.append(r.domElement)
const scene=new T.Scene()
scene.background=new T.Color(0xaeb4b8)
scene.environment=new T.PMREMGenerator(r).fromScene(new RoomEnvironment(),.03).texture
scene.environmentIntensity=.75
const sun=new T.DirectionalLight(0xffffff,2.2)
sun.position.set(-3,6,-4);sun.castShadow=true
sun.shadow.normalBias=.03;sun.shadow.mapSize.set(2048,2048)
Object.assign(sun.shadow.camera,{left:-3,right:3,top:3,bottom:-3})
const fill=new T.DirectionalLight(0xffffff,.8);fill.position.set(4,4,5)
const floor=new T.Mesh(new T.PlaneGeometry(40,40),new T.MeshStandardMaterial({color:0x73777a,roughness:.95}))
floor.rotation.x=-Math.PI/2;floor.receiveShadow=true
scene.add(sun,fill,floor)
const angles={front:[0,4],rear:[180,4],side:[-90,2],fq:[-38,8],rq:[-142,9],top:[-60,38]}
const cam=new T.PerspectiveCamera(13,1,.5,60)
let body
async function show(paint=q.get('paint')||'galben',view=q.get('view')||'fq',o={}){
  if(body)scene.remove(body.root)
  const base=cars.find(c=>c.liveries.some(l=>l.id===paint))
  body=await inLivery(base,paint).exterior()
  body.root.traverse(m=>{if(m.isMesh)m.castShadow=m.receiveShadow=true})
  scene.add(body.root)
  frame(view,o)
}
function frame(view,o={}){
  const [a,e]=(angles[view]||view).map(v=>v*Math.PI/180),d=o.d||(['front','rear'].includes(view)?12:19)
  const at=new T.Vector3(...(o.at||[0,.68,0]))
  cam.fov=o.fov||13
  cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()
  cam.position.set(Math.sin(a)*Math.cos(e)*d,Math.sin(e)*d,-Math.cos(a)*Math.cos(e)*d).add(at)
  cam.lookAt(at)
  r.setSize(innerWidth,innerHeight)
  body.update({...o.state})
  r.render(scene,cam)
}
// Several views on one sheet: [view, options] each, in rows of `across`.
function sheet(views,across=2){
  const w=innerWidth,h=innerHeight,c=document.createElement('canvas'),x=c.getContext('2d')
  c.width=w;c.height=h
  const a=Math.floor(w/across),b=Math.floor(h/Math.ceil(views.length/across))
  views.forEach(([view,o={}],i)=>{
    frame(view,o)
    const k=Math.min(w/a,h/b),sw=a*k,sh=b*k
    x.drawImage(r.domElement,(w-sw)/2,(h-sh)/2,sw,sh,i%across*a,Math.floor(i/across)*b,a,b)
  })
  document.querySelector('#sheet')?.remove()
  c.id='sheet';c.style.cssText='position:fixed;inset:0'
  document.body.append(c)
}
window.studio={show,frame,sheet,get body(){return body}}
await show()
document.title='ready'
