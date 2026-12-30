import {texture,material} from '../dacia1300/extSurface.js'

// Paintwork and stickers of the rally Logans, in millimetres from the middle of
// the car. Heights count up from the road, stations towards the tail.
const {sin,abs,PI}=Math
const ink='#15181c',paper='#f7f6f0',flag=['#12379c','#f9d21a','#cb1a27']
const step=(a,b,v)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t)}
const span=(n,a,b)=>Array.from({length:n+1},(_,i)=>a+(b-a)*i/n)
const fill=(c,colour,points)=>{
  c.beginPath()
  for(const p of points)c.lineTo(...p)
  c.closePath();c.fillStyle=colour;c.fill()
}
function word(c,text,x,y,w,h,colour,{lean=0,face='900 100px "Archivo Black", Arial, sans-serif'}={}){
  c.save();c.font=face;c.textAlign='center';c.textBaseline='alphabetic'
  const cap=c.measureText('H').actualBoundingBoxAscent||72
  c.translate(x,y);c.transform(1,0,lean,1,0,0)
  c.scale(w/Math.max(1,c.measureText(text).width),h/cap)
  c.fillStyle=colour;c.fillText(text,0,cap/2);c.restore()
}
const tricolour=(c,x,y,w,h)=>{for(const [i,t] of flag.entries()){c.fillStyle=t;c.fillRect(x+w*i/3,y,w/3+.5,h)}}

// ---- Mioveni: white, with a blue sweep that climbs to the tail ----------------
const sweep=z=>292+760*Math.max(0,(z+820)/2560)**2.2
// Seen from above the same edge runs in from both wings to the middle of the lid.
const tailward=x=>1990-310*(x/700)**2

// ---- Draco: the wolf-headed standard of the Dacians, streaming from its pole ----
const neck=-470,length=2440
const flow=t=>{const z=neck+length*t;return [z,556+44*sin(2*PI*(1.32*t+.02))+268*step(330,1240,z)]}
const slack=t=>86*(1-.3*t)*(1-.55*step(.9,1.02,t))
function draco(c,path,e){
  const line=(t,k)=>{
    const [z,y]=flow(t),[a,b]=flow(t-.004),[p,q]=flow(t+.004),l=Math.hypot(p-a,q-b)
    return [z-(q-b)/l*k*slack(t),y+(p-a)/l*k*slack(t)]
  }
  const ribbon=(colour,lo,hi,end,start=0)=>{
    const t=span(70,start,end)
    path(colour,...t.map(v=>line(v,hi)),line(end+.045,(lo+hi)/2),...t.reverse().map(v=>line(v,lo)))
  }
  // Tails of cloth of different lengths, the pale one longest.
  ribbon(e.accent,.36,1,.86);ribbon(e.accent,-1,-.36,.91)
  ribbon(e.detail,-.24,.24,.985)
  // Seams across the windsock, closer together towards the head.
  for(let i=1;i<15;i++){
    const t=.006+.0032*i*i,w=.0028
    for(const [lo,hi] of [[.36,1],[-1,-.36]])
      path(i%2?'#8d1219':e.detail,line(t,hi),line(t+w,hi),line(t+w+.014,(lo+hi)/2),line(t+w,lo),line(t,lo),line(t+.014,(lo+hi)/2))
  }
  const at=([f,h])=>[neck-.84*f,flow(0)[1]+.84*h],head=(colour,...p)=>path(colour,...p.map(at))
  head(e.detail,[-14,98],[30,112],[52,138],[24,214],[92,172],[122,136],[168,116],[232,94],[300,86],[322,72],[320,52],[306,42],[262,38],[214,30],[164,14],[132,-4],
    [178,-20],[226,-24],[264,-14],[284,2],[292,-26],[270,-52],[218,-74],[150,-90],[84,-98],[-14,-98])
  // Gums, teeth, eye and the folds of the neck in the colour of the car.
  head(e.accent,[132,-4],[164,14],[214,30],[262,38],[272,30],[222,16],[176,0],[222,-14],[262,-8],[264,-14],[226,-24],[178,-20])
  for(const f of [286,262,238,214])head(e.detail,[f+9,42-(290-f)*.1],[f-9,40-(290-f)*.14],[f-2,14-(290-f)*.12])
  for(const f of [272,248,224])head(e.detail,[f+8,-8],[f-9,-16],[f+1,10-(272-f)*.16])
  head(e.colour,[146,104],[196,82],[180,72],[150,76]);head(e.accent,[158,93],[176,85],[168,79],[157,83])
  head(e.colour,[300,79],[317,68],[306,58],[296,66])
  for(const f of [6,34,62])head(e.colour,[f,92],[f+8,94],[f-12,0],[f+8,-94],[f,-92],[f-22,0])
  path('#c8a04e',at([-24,108]),at([-4,108]),at([-4,-108]),at([-24,-108]))
}

export function cupFlanks(c,e,s,x,path){
  if(e.id==='mioveni'){
    const t=span(90,-2400,2400),band=(colour,a,b)=>path(colour,...t.map(z=>[z,sweep(z)+a]),...[...t].reverse().map(z=>[z,b==null?0:sweep(z)+b]))
    band(e.accent,0);band(e.detail,38,16)
    word(c,'DACIA',x(-408),-496,520,112,e.accent)
  }else if(e.id==='marisel'){
    path(e.accent,[1716,1132],[1900,1132],[1900,560],[1716,560])
    path(e.accent,[1690,1132],[1700,1132],[1700,560],[1690,560])
    word(c,'DACIA',x(-408),-470,520,112,e.accent)
    // A thread of cream along the sills, broken by the wheels.
    path(e.accent,[-900,284],[900,284],[900,296],[-900,296])
  }else draco(c,path,e)
  word(c,'VICTORIA',x(-902),-402,104,16,e.id==='mioveni'?e.accent:e.detail)
}

export function cupUpper(c,e){
  if(e.id==='mioveni'){
    const xs=span(60,-1000,1000)
    fill(c,e.accent,[...xs.map(x=>[x,tailward(x)]),[1000,2400],[-1000,2400]])
    fill(c,e.detail,[...xs.map(x=>[x,tailward(x)-38]),...[...xs].reverse().map(x=>[x,tailward(x)-16])])
  }else if(e.id==='marisel'){
    c.fillStyle=e.accent
    c.fillRect(-620,-470,1240,1640)
    c.fillRect(-1000,1716,2000,184);c.fillRect(-1000,1690,2000,10)
  }else{
    for(const [a,w,colour] of [[196,74,e.accent],[282,22,e.detail],[316,30,e.accent]]){c.fillStyle=colour;c.fillRect(a,-2400,w,4800)}
  }
  // Rally plate on the bonnet, to be read from in front.
  c.save();c.translate(0,-1560);c.rotate(PI)
  c.fillStyle=ink;c.fillRect(-219,-111,438,222);c.fillStyle=paper;c.fillRect(-215,-107,430,214)
  c.fillStyle='#1c3f86';c.fillRect(-215,-107,430,50)
  word(c,'RALIUL CARPAȚILOR',0,-81,392,25,paper,{face:'800 100px Arial, sans-serif'})
  word(c,e.number,-74,26,190,118,ink)
  tricolour(c,64,-30,118,66)
  word(c,'CUPA LOGAN',123,68,132,20,ink,{face:'800 100px Arial, sans-serif'})
  c.restore()
}

// Bumper and lid from in front, and with their own colours from behind.
export function cupEnds(c,w,h,e,rear){
  c.save();c.scale(w/2000,h/1000);c.translate(1000,1000)
  if(e.id==='mioveni'){
    c.fillStyle=e.accent;c.fillRect(-1000,rear?-1000:-292,2000,rear?1000:292)
    if(!rear){c.fillStyle=e.detail;c.fillRect(-1000,-330,2000,22)}
  }
  c.restore()
}

// ---- Stickers -------------------------------------------------------------------
// Areas of the sheet in pixels: left, top, width, height.
export const sheet=[2048,1024]
export const stickers={banner:[0,0,2048,150],left:[0,160,1024,272],right:[1024,160,1024,272],window:[0,440,720,576],cutOff:[760,440,256,256]}
const orange='#ff5a12',lemon='#eef01c'
export function decals(e){
  const map=texture(...sheet,(c,w,h)=>{
    c.clearRect(0,0,w,h)
    const on=(name,plot)=>{const [x,y,a,b]=stickers[name];c.save();c.beginPath();c.rect(x,y,a,b);c.clip();c.translate(x,y);plot(a,b);c.restore()}
    const [field,ink2]=e.banner
    on('banner',(a,b)=>{
      c.fillStyle=field;c.fillRect(0,0,a,b)
      word(c,'1300RALLY',a/2,b*.5,980,112,ink2,{lean:-.14})
      word(c,'RALIUL CARPAȚILOR',310,b*.5,350,42,ink2,{face:'800 100px Arial, sans-serif'})
      word(c,'CUPA LOGAN',a-310,b*.5,310,42,ink2,{face:'800 100px Arial, sans-serif'})
      for(const x of [40,a-40-72])tricolour(c,x,b*.5-24,72,48)
    })
    // The number stands at the end nearer to the nose.
    for(const [name,front] of [['left',true],['right',false]])on(name,(a,b)=>{
      c.fillStyle=paper;c.fillRect(0,0,a,b)
      const box=288,x=front?14:a-14-box
      c.fillStyle='#17191a';c.fillRect(x,14,box,b-28)
      word(c,e.number,x+box/2,b/2,216,190,lemon,{face:'900 100px Arial, sans-serif'})
      const l=front?x+box+14:14,m=a-box-42
      c.fillStyle='#1c3f86';c.fillRect(l,14,m,150)
      word(c,'RALIUL',l+m*.28,64,m*.42,54,paper,{lean:-.16})
      word(c,'CARPAȚILOR',l+m*.5,122,m*.86,48,lemon,{lean:-.16})
      tricolour(c,l+m-96,34,72,46)
      word(c,'1300RALLY · CUPA LOGAN',l+m/2,212,m*.88,34,ink,{face:'800 100px Arial, sans-serif'})
    })
    on('window',(a,b)=>{
      word(c,e.number,a/2,158,430,268,orange,{face:'900 100px Arial, sans-serif'})
      for(const [i,name] of e.crew.entries()){
        tricolour(c,34,362+i*104,84,56)
        word(c,name,404,390+i*104,Math.min(500,name.length*48),50,'#f8f8f4',{face:'800 100px Arial, sans-serif'})
      }
    })
    on('cutOff',(a,b)=>{
      fill(c,'#f8f8f6',[[a*.5,4],[a-4,b-10],[4,b-10]])
      fill(c,'#1d4fb0',[[a*.5,34],[a-32,b-26],[32,b-26]])
      fill(c,'#e3261f',[[a*.56,b*.3],[a*.4,b*.6],[a*.5,b*.6],[a*.43,b*.84],[a*.62,b*.52],[a*.52,b*.52]])
    })
  })
  map.anisotropy=8
  return material('Rally stickers',0xffffff,.42,0,{map,alphaTest:.5,envMapIntensity:.7,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2})
}
export const patch=(name,u,v)=>{const [x,y,w,h]=stickers[name];return [(x+w*u)/sheet[0],1-(y+h*(1-v))/sheet[1]]}
