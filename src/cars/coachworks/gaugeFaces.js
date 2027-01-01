import {canvasMap,seeded} from '../dacia1300/cabParts.js'

// One scale definition drives the printing press and the moving needles.
// Positive degrees are clockwise from twelve.
const grad=Math.PI/180
export const scales={
  m461:{kph:[0,120,-136,136,20,5],rpm:[0,6000,-122,124,1000,250]},
  sport:{kph:[0,180,-125,126,20,5],rpm:[0,8000,-122,124,1000,250]},
  eleven:{kph:[0,160,-136,136,20,5],rpm:[0,8000,-119,119,1000,250]},
  pickup:{kph:[0,180,-114,115,20,10],rpm:[0,8000,-122,124,1000,250]}
}
export function reading([lo,hi,a,b],value){
  return grad*(a+(b-a)*Math.max(0,Math.min(1,(value-lo)/(hi-lo))))
}
const ink='#e1ddc6',alert='#c5563a'
export function drawArc(c,r,start,end,w,col){
  c.strokeStyle=col
  c.lineWidth=w
  c.beginPath()
  c.arc(0,0,r,(start-90)*grad,(end-90)*grad)
  c.stroke()
}
export function letters(c,text,x,y,size,color=ink,bold=false){
  c.textAlign='center'
  c.textBaseline='middle'
  c.font=(bold?'bold ':'')+size+'px Arial, sans-serif'
  c.fillStyle=color
  c.fillText(text,x,y)
}

function face(c,early){
  const bg=c.createRadialGradient(0,25,10,0,0,264)
  bg.addColorStop(0,early?'#292724':'#202324')
  bg.addColorStop(.82,early?'#181614':'#131517')
  bg.addColorStop(1,'#060607')
  c.fillStyle=bg
  c.fillRect(-256,-256,512,512)
  const rand=seeded(1408)
  for(let i=0;i<5600;i++){
    c.fillStyle=rand()<.5?'#fff5b811':'#070a0c11'
    c.fillRect(rand()*512-256,rand()*512-256,1,1)
  }
}

function counter(c,key,type){
  const early=key==='eleven'||key==='m461',truck=key==='pickup',revs=type==='rpm'
  const scale=scales[key][type]
  const [lo,hi,start,end,major,step]=scale
  const limit=revs?reading(scale,truck?7110:early?6200:5900)/grad:hi
  if(revs)drawArc(c,226,limit,end,15,alert)
  if(early)drawArc(c,224,start,end,2,'#aa9880')
  for(let value=lo;value<=hi;value+=step){
    const a=reading(scale,value)
    const large=value%major===0
    const radius=large?182:201
    c.save()
    c.rotate(a)
    c.fillStyle=a/grad>=limit&&revs?'#ffcdab':ink
    c.fillRect(large?-3.2:-1.6,-222,large?6.4:3.2,222-radius)
    c.restore()
    if(large){
      const label=revs?value/(truck?1000:100):value
      letters(c,String(label),Math.sin(a)*146,-Math.cos(a)*146,revs&&truck?41:early?30:28,ink,!early)
    }
  }
  if(revs){
    letters(c,truck?'1304 R':'ELECTROPRECIZIA',0,-65,truck?29:15,truck?'#fabe4a':'#bbb494')
    letters(c,'rot/min',0,87,20)
    letters(c,truck?'× 1000':'× 100',0,110,15)
  }else{
    letters(c,'km/h',0,131,19)
    if(!early)letters(c,'Brașov',0,-79,16,'#a59f8f')
  }
}

function conditionPanel(c,key){
  const early=key==='eleven'||key==='m461',truck=key==='pickup'
  if(truck){
    for(const [x,y,a,label] of [[-156,-7,-Math.PI/2,'OIL'],[0,-173,0,'+   −'],[156,-7,Math.PI/2,'TEMP']]){
      c.save()
      c.translate(x,y)
      c.rotate(a)
      c.fillStyle='#622e29'
      c.beginPath()
      c.roundRect(-101,-46,202,92,28)
      c.fill()
      letters(c,label,0,0,25,'#b67d69')
      c.restore()
    }
    letters(c,'⇤   ⇥',0,-18,35,'#84a079')
    letters(c,'4×4',0,59,32,'#996124',true)
  }
  // Opposed sectors on the early combined instrument. The later pickup
  // has only a low fuel quadrant and separate warning lenses.
  const quadrant=(x,y,r,a,b,left,right,warm)=>{
    c.save()
    c.translate(x,y)
    drawArc(c,r,a,b,4,ink)
    drawArc(c,r,warm?b-18:a,warm?b:a+18,11,alert)
    for(let i=0;i<5;i++){
      const angle=(a+(b-a)*i/4)*grad
      c.save()
      c.rotate(angle)
      c.fillStyle=ink
      c.fillRect(-2,-r,4,i%2?10:17)
      c.restore()
    }
    for(const [t,k] of [[left,a],[right,b]]){
      letters(c,t,(r+22)*Math.sin(grad*k),-(r+22)*Math.cos(grad*k),20)
    }
    c.restore()
  }
  if(!truck){
    quadrant(0,-62,122,-52,52,'40','120',true)
    letters(c,'°C',0,-114,23)
  }
  const y=truck?88:60
  quadrant(0,y,117,127,233,'1','0',true)
  letters(c,'L',0,y+54,22)
  if(early)drawArc(c,231,0,360,3,'#b5b39f')
}

export function printDial(key,type){
  return canvasMap(512,512,c=>{
    c.translate(256,256)
    face(c,key==='eleven'||key==='m461')
    if(type==='panel')conditionPanel(c,key)
    else if(type==='name'){
      letters(c,'DACIA',0,-15,71,'#d7cdb5',true)
      for(const s of [-1,1])drawArc(c,62,90*s-3,90*s+3,4,'#888')
    }else counter(c,key,type)
    const vignette=c.createLinearGradient(0,-241,0,167)
    vignette.addColorStop(0,'rgba(3,2,1,.61)')
    vignette.addColorStop(.44,'rgba(2,2,2,.08)')
    vignette.addColorStop(1,'rgba(3,2,1,.04)')
    c.fillStyle=vignette
    c.fillRect(-256,-256,512,512)
  })
}
