import * as T from 'three'
import {axial,canvasMap,group,mesh,ring,seeded} from '../dacia1300/cabParts.js'
import {distanceWindow,lensFinish} from '../dacia1300/cabDials.js'
import {drawArc,letters,reading} from '../coachworks/gaugeFaces.js'

// Lowest and highest value, both ends of the sweep in degrees from twelve, then
// the step between numbers and between marks. Faces and needles share them.
export const scales={
  maxi:{rpm:[0,9000,-128,118,1000,250],kph:[0,260,-130,130,20,10],boost:[0,2,-120,120,.5,.1],
    oil:[0,8,-120,120,2,1],temperature:[40,130,-120,120,30,10],fuel:[0,50,-120,120,10,5]},
  varf:{rpm:[0,8000,-128,118,1000,250],kph:[0,260,-130,130,20,10],boost:[0,2.5,-125,125,.5,.1],
    oil:[0,8,-120,120,2,1],temperature:[40,130,-120,120,30,10],fuel:[0,45,-120,120,15,5]},
  coasta:{rpm:[0,9000,-128,118,1000,250],kph:[0,240,-130,130,20,10],
    oil:[0,8,-125,125,2,.5],temperature:[40,130,-120,120,30,10],fuel:[0,40,-120,120,10,5]}
}
const grad=Math.PI/180,ink='#f1eee2',faint='#a8a59a',alert='#d8361c',cream='#f2b23a'
const faces={
  rpm:{title:'TURAȚIE',unit:'rot/min × 1000',label:v=>v/1000,size:54,at:142},
  kph:{title:'VITEZĂ',unit:'km/h',label:v=>v%40?'':v,size:36,at:141},
  boost:{title:'TURBO',unit:'bar',label:v=>v%1?String(v).replace('.',','):v,size:42,at:140},
  oil:{title:'ULEI',unit:'bar',label:v=>v,size:62,at:130},
  temperature:{title:'APĂ',unit:'°C',label:v=>v,size:54,at:122},
  fuel:{title:'BENZINĂ',unit:'litri',label:(v,step)=>step===10&&v%20&&v!==50?'':v,size:54,at:128}
}
// A dull black face of 512 units with white print and a coloured sector.
function print(c,type,scale,zone){
  const {title,unit,label,size,at}=faces[type],[lo,hi,start,end,major,minor]=scale,small=size>50&&type!=='rpm'
  const bg=c.createRadialGradient(0,20,10,0,0,262)
  bg.addColorStop(0,'#1d1e1f');bg.addColorStop(.85,'#131415');bg.addColorStop(1,'#070708')
  c.fillStyle=bg;c.fillRect(-256,-256,512,512)
  const rand=seeded(type.length*71+5)
  for(let i=0;i<2600;i++){c.fillStyle=rand()<.5?'#ffffff0b':'#0000001c';c.fillRect(rand()*512-256,rand()*512-256,1.4,1.4)}
  if(zone)drawArc(c,218,reading(scale,zone[0])/grad,reading(scale,zone[1])/grad,24,alert)
  drawArc(c,232,start,end,3,faint)
  const steps=Math.round((hi-lo)/minor),every=Math.round(major/minor)
  for(let i=0;i<=steps;i++){
    const value=lo+i*minor,a=reading(scale,value),big=i%every===0
    c.save();c.rotate(a);c.fillStyle=ink
    c.fillRect(big?-4:-2,-232,big?8:4,big?small?46:38:small?26:22);c.restore()
    if(big)letters(c,String(label(+value.toFixed(3),major)),Math.sin(a)*at,-Math.cos(a)*at,size,ink,true)
  }
  letters(c,title,0,type==='kph'?-66:small?-44:-58,small?36:25,type==='boost'?cream:faint,true)
  letters(c,unit,0,small?196:type==='kph'?178:102,small?38:type==='rpm'?22:26,faint)
}
const face=(...a)=>canvasMap(512,512,c=>{c.translate(256,256);print(c,...a)})
// The three small dials share one print, a quarter of the sheet each.
const sheetOf=list=>canvasMap(512,512,c=>list.forEach(([type,scale,zone],i)=>{
  c.save();c.translate(128+256*(i%2),128+256*(i>>1));c.scale(.5,.5)
  c.beginPath();c.rect(-256,-256,512,512);c.clip();print(c,type,scale,zone);c.restore()
}))
const plain=color=>new T.MeshBasicMaterial({color,toneMapped:false})

// large: [type,x,y,radius] on `station`; small ones on a second plate. Returns
// the same update call as the other cars' instruments.
export function wildInstruments(fixed,moving,m,{key,large,small,stations,lamps,zones={},shiftAt,distance=1985.4}){
  const scale=scales[key],glass=lensFinish(),enamels=[],needles={}
  const frames=stations.map(([p,r])=>[group(fixed,...p,...r),group(moving,...p,...r)])
  let odometer
  function dial(type,x,y,r,[still,live],map,cell){
    const root=group(still,x,y,0),spin=group(live,x,y,0),size=r/.059
    root.scale.setScalar(size);spin.scale.setScalar(size)
    axial(root,m.black,.0655,.03,0,0,-.006,.0655,40)
    axial(root,m.graphite,.0665,.006,0,0,.009,.069,40)
    ring(root,m.bright,.0635,.0027,0,0,.0165,48)
    ring(root,m.black,.0603,.0021,0,0,.0155,48)
    const plate=new T.CircleGeometry(.0592,56)
    if(cell!==undefined){
      const {uv}=plate.attributes
      for(let i=0;i<uv.count;i++)uv.setXY(i,.5*(uv.getX(i)+cell%2),.5*(uv.getY(i)+1-(cell>>1)))
    }
    mesh(root,plate,map,0,0,.0124)
    const lens=new T.CircleGeometry(.0588,48),{uv}=lens.attributes
    for(let i=0;i<uv.count;i++)uv.setX(i,(uv.getX(i)+(type==='kph'?1:type==='rpm'?0:2))/3)
    mesh(root,lens,glass,0,0,.0205)
    if(type==='kph')odometer=distanceWindow(group(root,0,-.0105,0))
    const hand=group(spin,0,0,.0172),long=cell===undefined?.0475:.041
    hand.name=type+' pointer'
    const cut=new T.Shape()
    for(const [i,[a,b]] of [[-.0023,-.013],[-.0009,long],[.0009,long],[.0023,-.013]].entries())cut[i?'lineTo':'moveTo'](a,b)
    cut.closePath()
    const blade=new T.ShapeGeometry(cut)
    mesh(hand,blade,m.seam,.0008,-.0008,-.0018)
    mesh(hand,blade,plain(type==='boost'?0xffb12e:0xff6a2a))
    axial(root,m.black,.0068,.0045,0,0,.0172,.0078,20)
    axial(root,m.graphite,.0021,.0014,0,0,.0198,.0021,10)
    needles[type]=hand
  }
  const enamel=map=>{const mat=plain(0xffffff);mat.map=map;enamels.push(mat);return mat}
  for(const [type,x,y,r] of large)dial(type,x,y,r,frames[0],enamel(face(type,scale[type],zones[type])))
  const shared=enamel(sheetOf(small.map(([type])=>[type,scale[type],zones[type]])))
  small.forEach(([type,x,y,r],i)=>dial(type,x,y,r,frames[1],shared,i))

  const bulbs={}
  function lamp(name,plate,x,y,color,r){
    const [still,live]=frames[plate],lens=plain(color),o=mesh(live,new T.CircleGeometry(r*.86,18),lens,x,y,.0095)
    o.name=name
    axial(still,m.black,r*1.05,.007,x,y,.004,r*1.12,18)
    ring(still,m.bright,r,.0011,x,y,.0088,20)
    const dark=new T.Color(color).multiplyScalar(.09),lit=new T.Color(color)
    bulbs[name]=on=>lens.color.copy(on?lit:dark)
  }
  for(const [name,...at] of lamps)lamp(name,...at)

  let previous,kph=0,rev=0,bar=0
  return (time,speed,rpm,throttle,roll,metres,lights,handbrake,litres=25,c={},coupled,boost=0)=>{
    const dt=time-previous,jump=!(dt>0&&dt<.5),near=k=>jump?1:1-Math.exp(-k*dt)
    previous=time
    kph+=(speed-kph)*near(13)
    rev+=(rpm-rev)*near(27)
    bar+=(boost-bar)*near(21)
    const pressure=(c.pressure??1)*Math.min(6.4,rpm>40?1.3+rpm/1150:0)
    const values={kph,rpm:rev,boost:bar,oil:pressure,temperature:c.temperature??83,
      fuel:litres+T.MathUtils.clamp(roll,-.12,.12)*scale.fuel[1]*.08}
    for(const type in needles)needles[type].rotation.z=-reading(scale[type],values[type])
    odometer?.(distance+metres*.001)
    for(const mat of enamels)mat.color.setHex(lights?0xffd9a0:0xdfded8)
    bulbs['lights lamp'](lights&&((c.lamps||0)&3)!==3)
    bulbs['oil lamp'](c.pressure<.52||!!c.failure)
    bulbs['temperature lamp'](c.temperature>107)
    bulbs['parking brake lamp'](handbrake||c.linePressure<.6||!!c.corners?.some(w=>w.hose>.84))
    bulbs['Shift light'](rpm>=shiftAt)
  }
}
