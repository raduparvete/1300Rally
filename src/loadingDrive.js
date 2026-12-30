import {roadStrips,shrink} from './roadCamera.js'
import {assetURL} from './assetBytes.js'

// The loading screen: the player's own car on a forest road at night. While a
// stage is built the page itself can stand still for up to a second. So the
// whole picture is made once and then only moved, turned and faded, which the
// browser goes on doing by itself.
const pictures={
  autumn:{far:'/loading/far.webp',middle:'/loading/middle.webp',near:'/loading/near.webp',road:'/loading/road.webp',front:'/loading/front.webp'},
  winter:{far:'/loading/far-snow.webp',middle:'/loading/middle-snow.webp',near:'/loading/near-snow.webp',road:'/loading/road-snow.webp',front:'/loading/front-snow.webp'}
}
// Fetch and unpack the pictures of a season before they are needed.
const fetched={}
export function fetchRoad(winter=false){
  const season=winter?'winter':'autumn'
  return fetched[season]??=Promise.all(Object.values(pictures[season]).map(src=>{
    const image=new Image()
    image.src=assetURL(src)
    return image.decode().catch(()=>{}).then(()=>image)
  }))
}
const speed=15
// The night in metres around the wheels' line and the middle of the car.
const sky={left:-13,right:17,top:7,bottom:-4,px:26}

let scene
export function loadingDrive(){
  if(scene)return scene
  const node=document.createElement('div')
  node.className='drive'
  node.setAttribute('aria-hidden','true')
  const bands={}
  for(const [name,{at,length,top,bottom}] of Object.entries(roadStrips)){
    const band=document.createElement('i')
    band.className='band '+name
    band.style.cssText=`--w:${(length*shrink(at)).toFixed(3)};--top:${top};--tall:${top-bottom};--t:${(length/speed).toFixed(2)}s`
    bands[name]=band
    node.append(band)
  }
  let shown
  const falling=layer('falling'),night=layer('night'),car=layer('ownCar')
  node.append(falling,night,car)
  return scene={node,show(shot,weather=''){
    node.dataset.weather=weather
    const winter=weather==='snow'
    fetchRoad(winter)
    for(const name in bands)bands[name].style.backgroundImage=`url("${assetURL(pictures[winter?'winter':'autumn'][name])}")`
    if(weather&&falling.dataset.kind!==weather){
      falling.dataset.kind=weather
      falling.style.backgroundImage=`url(${flakes(weather)})`
    }
    if(!night.firstChild||shown!==shot){
      shown=shot
      // Without a car the lamps are those of the usual saloon.
      const lamp=shot?.lamp??{x:1.95,y:.6}
      night.replaceChildren(dark(lamp),glow(lamp))
      car.replaceChildren(...(shot?assemble(shot):[]))
    }
    return node
  }}
}
function layer(name,...content){
  const o=document.createElement('div')
  o.className=name
  o.append(...content)
  return o
}
function box(o,left,top,width,height){
  o.style.cssText=`--x:${left.toFixed(4)};--y:${top.toFixed(4)};--wide:${width.toFixed(4)};--high:${height.toFixed(4)}`
  o.classList.add('placed')
  return o
}
function assemble({half,top,ground,body,arch,wheels,mirrored,tail,lamp}){
  const all=o=>box(o,-half,top,2*half,top+ground)
  const mirror=box(mirrored,-half,ground,2*half,top+ground)
  mirror.classList.add('mirror')
  const [front,rear]=[Math.max(...wheels.map(w=>w.x)),Math.min(...wheels.map(w=>w.x))]
  const shade=box(layer('carShade'),rear-.75,.13,front-rear+1.5,.3)
  const turning=wheels.map(({x,y,radius,picture})=>{
    const o=box(picture,x-radius*1.03,y+radius*1.03,radius*2.06,radius*2.06)
    o.classList.add('turning')
    return o
  })
  const red=box(layer('tailGlow'),tail.x-1.15,tail.y+.45,1.7,1.15)
  const flare=box(layer('lampGlow'),lamp.x-.62,lamp.y+.62,1.24,1.24)
  return [mirror,shade,red,layer('riding',all(body)),...turning,layer('riding',all(arch),flare)]
}

const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v))
const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t)}
// What the lamps reach, seen from the side. The trees stand further away than
// the car, so the beam seems to open wide soon after it leaves the lamps.
function lit(x,y,lamp){
  const ahead=x-lamp.x,up=y-lamp.y
  if(ahead<-.6)return 0
  const spread=.42+.33*Math.max(0,ahead)
  const rise=up>0?Math.exp(-((up/(spread*1.5))**2)):Math.exp(-((up/(spread*1.1+.35))**2))
  // On the road the light begins close to the bumper.
  const near=y<.45?smooth(.05,1.7,ahead):smooth(-.2,2.7,ahead)
  return near*rise/(1+(Math.max(0,ahead-1.5)/9.5)**2)
}
function paint(draw){
  const {left,right,top,bottom,px}=sky,canvas=document.createElement('canvas')
  const w=canvas.width=Math.round((right-left)*px),h=canvas.height=Math.round((top-bottom)*px)
  const ctx=canvas.getContext('2d'),picture=ctx.createImageData(w,h)
  for(let j=0,k=0;j<h;j++)for(let i=0;i<w;i++,k+=4){
    const [r,g,b,a]=draw(left+(i+.5)/px,top-(j+.5)/px)
    picture.data[k]=r;picture.data[k+1]=g;picture.data[k+2]=b
    // A little noise keeps the dark from breaking into steps.
    picture.data[k+3]=255*a+Math.random()-.5
  }
  ctx.putImageData(picture,0,0)
  return box(canvas,left,top,right-left,top-bottom)
}
function dark(lamp){
  const o=paint((x,y)=>{
    const moon=.15-.06*smooth(0,5,y)-.05*smooth(4,9,Math.abs(x))
    const front=smooth(-.45,-2.2,y)
    const light=Math.min(.94,moon+lit(x,y,lamp)*(1-.72*front))*(1-.35*front)
    return [4,8,14,1-light]
  })
  o.classList.add('dark')
  return o
}
// The beam itself, where the damp air catches it.
function glow(lamp){
  const o=paint((x,y)=>{
    const ahead=x-lamp.x,up=y-lamp.y+.035*ahead
    if(ahead<0)return [255,226,176,0]
    const thin=.09+.17*ahead
    return [255,226,176,.4*Math.exp(-((up/thin)**2))*Math.exp(-ahead/2.6)*smooth(0,.25,ahead)]
  })
  o.classList.add('beam')
  return o
}
function flakes(kind){
  const canvas=document.createElement('canvas'),size=canvas.width=canvas.height=512
  const ctx=canvas.getContext('2d'),snow=kind==='snow'
  ctx.strokeStyle=ctx.fillStyle='#eef4ff'
  for(let i=0;i<(snow?230:190);i++){
    const x=Math.random()*size,y=Math.random()*size,r=.7+Math.random()**3*3.1
    ctx.globalAlpha=snow?.3+.6*Math.random():.1+.3*Math.random()
    for(const dx of [-size,0,size])for(const dy of [-size,0,size]){
      ctx.beginPath()
      if(snow)ctx.ellipse(x+dx,y+dy,r*1.9,r,-.5,0,7),ctx.fill()
      else ctx.lineWidth=.6+r*.25,ctx.moveTo(x+dx,y+dy),ctx.lineTo(x+dx-17-r*4,y+dy+22+r*5),ctx.stroke()
    }
  }
  return canvas.toDataURL('image/png')
}

// The bar is set by marks that belong to finished work. Between two of them it
// creeps on, slower and slower, so that it never says more than is done by a
// lot, and goes on moving while the page stands still.
const marks=[0,.3,.51,.585,.76,.8,.86,.95,1]
export const nextMark=done=>marks.find(mark=>mark>done+.02)??1
export function loadingProgress(ui,seconds=3.6){
  const bar=ui.querySelector('.loadingBar i')
  let done=0
  const move=(from,to,time,ease)=>{
    bar.style.transition='none'
    bar.style.transform=`scaleX(${from.toFixed(4)})`
    void bar.offsetWidth
    bar.style.transition=`transform ${time.toFixed(2)}s ${ease}`
    bar.style.transform=`scaleX(${to.toFixed(4)})`
  }
  const run=share=>{
    if(!bar||share<done)return
    done=share
    const from=reached(bar),to=done+.8*(nextMark(done)-done)
    if(done===1)move(from,1,.12,'linear')
    else if(to>from)move(from,to,Math.max(.4,(to-from)*seconds*1.3),'cubic-bezier(.2,.7,.5,1)')
  }
  run(0)
  return run
}
function reached(bar){
  const m=/matrix\(([^,]+)/.exec(getComputedStyle(bar).transform)
  return m?+m[1]:0
}
