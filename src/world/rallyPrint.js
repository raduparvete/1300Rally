import {canvas,random} from './core.js'

// Hand-lettered rally graphics in one print sheet. Keep the two faces of
// the fabric in registration so the ink remains legible from either side.
const cream='#f2ecd8',black='#1b1b1b',red='#aa201b',navy='#123658',gold='#e6ac2a'
const stripes=['#184889','#f3be2b','#bf2b20']
export const swatches={
  start:[0,0,2048,236],finish:[0,236,2048,236],
  dacia:[0,472,1024,236],route:[1024,472,1024,236],
  flag:[0,708,475,316],stop:[475,708,316,316],go:[791,708,316,316],
  warning:[1107,708,316,316],ribbon:[1423,708,625,72],club:[1423,780,625,244]
}
export function rallyPrint(track){
  if(!globalThis.document?.createElement)return null
  return canvas(2048,1024,c=>{
    const rect=(x,y,w,h,tint)=>{c.fillStyle=tint;c.fillRect(x,y,w,h)}
    const rand=random(13401)
    function text(t,x,y,width,h,color=black,font='bold 144px "Barlow Condensed", Arial'){
      c.save()
      c.font=font
      const m=c.measureText(t)
      c.textBaseline='alphabetic'
      c.translate(x,y)
      c.scale(width/m.width,h/(m.actualBoundingBoxAscent||113))
      c.fillStyle=color;c.fillText(t,0,0)
      c.restore()
    }
    function check(x,y,w,h,n,m){
      for(let j=0;j<m;j++)for(let i=0;i<n;i++)if((i+j)%2===0)rect(x+w*i/n,y+h*j/m,w/n+.6,h/m+.6,black)
    }
    function tile(name,fill,design){
      const [x,y,w,h]=swatches[name]
      c.save();c.translate(x,y)
      c.beginPath();c.rect(0,0,w,h);c.clip()
      rect(0,0,w,h,fill)
      design(w,h)
      c.strokeStyle='#2d210f69';c.lineWidth=2
      c.strokeRect(4,4,w-8,h-8)
      c.strokeStyle='#ffffff86';c.strokeRect(7,7,w-14,h-14)
      c.strokeStyle='#432e1b70';c.lineWidth=1.6
      c.setLineDash([6,3]);c.strokeRect(12,12,w-24,h-24)
      c.restore()
    }
    const bold='400 134px "Archivo Black", Arial'
    const name=(track.sign||track.name).toLocaleUpperCase('ro-RO')
    for(const finish of [false,true])tile(finish?'finish':'start',cream,(w,h)=>{
      if(track.circuit){
        rect(15,15,486,h-30,navy)
        c.save();c.transform(1,0,-.18,1,29,0)
        text('1300',49,160,227,87,cream,bold)
        text('Rally',276,160,190,87,'#ff5531',bold)
        stripes.forEach((v,i)=>rect(52+133*i,181,134,9,v))
        c.restore()
        for(const x of [541,1417])check(x,28,90,180,2,4)
        text(name,685,183,678,129,black,bold)
        rect(w-502,15,487,h-30,red)
        text('RALLY',w-420,95,330,59,cream,bold)
        text('BATTLE',w-446,186,382,70,cream,bold)
        return
      }
      rect(18,18,462,h-36,navy)
      text('DACIA',46,155,405,85,cream,bold)
      stripes.forEach((v,i)=>rect(29+i*146,h-38,147,10,v))
      for(const x of [515,1443])check(x,28,90,180,2,4)
      text(finish?'SOSIRE':'START',686,190,676,147,black,bold)
      rect(w-480,23,448,11,red)
      text('RALIUL',w-460,101,395,56,red,bold)
      text('CARPAȚILOR',w-468,180,415,63,black)
      rect(w-480,205,448,9,red)
      for(const x of [19,w-19])for(const y of [20,h-20]){
        c.fillStyle='#95663e';c.beginPath();c.arc(x,y,8,0,Math.PI*2);c.fill()
        c.fillStyle='#31231a';c.beginPath();c.arc(x,y,5,0,Math.PI*2);c.fill()
      }
    })
    tile('dacia',navy,()=>{
      text('DACIA',164,165,696,113,cream,bold)
      rect(39,194,949,12,cream)
      rect(39,24,949,11,cream)
    })
    tile('route',cream,()=>{
      rect(21,22,989,12,red)
      text(track.circuit||track.hillclimb?'CUPA':'RALIUL',68,128,255,68,red,bold)
      text(track.circuit?name:'CARPAȚILOR',363,128,591,67,navy,bold)
      rect(68,164,894,6,red)
      rect(68,184,898,10,navy)
    })
    tile('club',cream,()=>{
      rect(14,15,597,211,red)
      text((track.hillclimb?'COASTĂ ':'P.S. ')+track.number,160,84,301,52,cream,bold)
      text(name,33,185,550,78,cream)
    })
    tile('flag',cream,(w,h)=>stripes.forEach((v,i)=>rect(Math.floor(i*w/3),0,w/3+1,h,v)))
    for(const tileName of ['stop','go','warning'])tile(tileName,cream,()=>{
      c.beginPath();c.arc(158,158,135,0,2*Math.PI)
      c.fillStyle=tileName==='warning'?gold:'#ce311e';c.fill()
      c.strokeStyle=black;c.lineWidth=6;c.stroke()
      c.translate(88,78);c.rotate(-.08)
      rect(0,-5,9,174,black)
      if(tileName==='go')rect(5,0,135,89,black)
      else{
        rect(5,0,135,90,'#fff6de')
        check(5,0,135,90,6,4)
        c.strokeRect(5,0,135,90)
      }
    })
    tile('ribbon',cream,(w,h)=>{
      c.transform(1,0,-.52,1,18,0)
      for(let j=0;j<4;j++)rect(w*j/4,0,w/8,h,red)
    })
    // Patchy pigment, sun fade and the occasional dark fibre.
    for(let i=0;i<20690;i++){
      const pale=rand()<.52
      c.globalAlpha=rand()**2*.23
      rect(rand()*2048,rand()*1024,1+rand()**5*17,.6+rand()*2.5,pale?cream:'#543e2a')
    }
    c.globalAlpha=1
  },false)
}
