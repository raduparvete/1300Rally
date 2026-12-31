import {flanks,upper} from '../raid/paint.js'
import {cupFlanks,cupUpper,cupEnds} from '../logan/cupArt.js'
import {wildFlanks,wildUpper} from '../wild/paint.js'
import {shellFor} from './profiles.js'

const ivory='#fff9e7',ink='#161a20',red='#d32312',blue='#164491',sky='#66bbdf'
function label(c,word,x,y,max,h,colour,bold='900'){
  c.fillStyle=colour;c.textAlign='center';c.textBaseline='middle'
  c.font=bold+' '+h+'px Arial, sans-serif'
  c.fillText(word,x,y,max)
}
function shape(c,colour,points){
  c.beginPath()
  for(const [x,y] of points)c.lineTo(x,y)
  c.closePath()
  c.fillStyle=colour;c.fill()
}
function badge(c,e,x,y,w,circle=true){
  c.save();c.translate(x,y)
  if(circle){
    c.fillStyle=ivory;c.beginPath();c.arc(0,0,w/2,0,Math.PI*2);c.fill()
    c.strokeStyle=ink;c.lineWidth=2;c.stroke()
    label(c,e.number,0,10,w*.78,w*.805,ink)
  }else{
    c.fillStyle=ivory;c.fillRect(-w*.5,-w*.468,w,w*.935)
    c.fillStyle=ink;c.fillRect(-w*.5,-w*.468,w,w*.152)
    label(c,'RALIUL CARPAȚILOR',0,-w*.39,w*.92,w*.091,ivory,'800')
    label(c,e.number,-1,w*.098,w*.832,w*.795,ink,'italic 900')
  }
  c.restore()
}
function shade(c,x,y,rx,ry,alpha){
  c.save();c.translate(x,y);c.scale(rx,ry)
  const g=c.createRadialGradient(0,0,0,0,0,1)
  g.addColorStop(0,`rgba(23,19,18,${alpha})`);g.addColorStop(1,'rgba(27,22,18,0)')
  c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore()
}

// Draw in real millimetres. Neither side gets a mirrored number. The
// stripes pass uninterrupted across the door seams and arch stampings.
export function coatSides(c,w,h,s,e){
  const p=shellFor(e),x=z=>-s*(p.sport?z-100*Math.max(-1,Math.min(1,z/900)):z)
  c.save();c.scale(w/4800,h/1132);c.translate(2400,1132)
  const path=(color,...pts)=>shape(c,color,pts.map(([z,y])=>[x(z),-y]))
  const band=(y,t,color=e.accent)=>{c.fillStyle=color;c.fillRect(-2400,-y-t,4800,t)}
  if(e.raid)flanks(c,e,x,path)
  if(e.cup)cupFlanks(c,e,s,x,path)
  if(e.wild)wildFlanks(c,e,s)
  if(e.id==='brasov'){
    band(325,152);band(489,21,sky)
    for(const [z,color] of [[637,sky],[755,blue],[1027,red]])path(color,[z,468],[z+376,966],[z+485,966],[z+110,468])
    label(c,'BRAȘOV',x(614),-602,323,81,blue,'italic 900')
    label(c,'SPORT',x(614),-399,268,67,ivory,'italic 900')
  }
  if(e.id==='sprint'){
    band(0,383);band(398,11,ivory);band(421,21,'#eba92f')
    path(ink,[466,335],[970,735],[1850,735],[2100,590],[1005,285])
    for(let i=0;i<5;i++){
      const z=666+i*97
      path(i<2?ivory:'#edb640',[z,410],[z+314,690],[z+370,690],[z+52,410])
    }
    label(c,'1410 SPORT',x(531),-339,425,72,ivory,'italic 900')
  }
  if(e.id==='argedava'){
    band(366,55);band(436,18)
    label(c,'ARGEDAVA',x(564),-521,455,71,ivory,'italic 900')
  }
  if(e.id==='vultur'){
    path(red,[-2200,668],[-540,645],[1900,530],[1900,748],[210,698],[-2200,703])
    path(red,[75,429],[1210,457],[1710,677],[1360,640],[768,491])
    label(c,'VULTURUL',x(578),-626,418,63,ivory,'italic 900')
  }
  if(e.id==='asistenta'){
    band(692,156);band(861,13)
    for(let i=0;i<5;i++){
      const z=1640+i*135
      path(red,[z,692],[z+67,692],[z+190,848],[z+123,848])
    }
    label(c,'ASISTENȚĂ',x(1335),-773,566,111,ink,'italic 900')
    label(c,'ECHIPA TEHNICĂ',x(1237),-931,658,61,ivory,'700')
  }
  if(e.id==='bucegi'){
    band(0,559)
    const peaks=[[480,545],[702,726],[755,690],[964,936],[1099,738],[1156,802],[1446,616],[1679,929],[1802,867],[2011,949],[2340,650]]
    for(const [dz,h,color] of [[-60,73,sky],[0,0,blue]]){
      path(color,[410,376],...peaks.map(([z,y])=>[z+dz,y+h]),[2350,371])
    }
    // A solid field above the arch keeps the white lettering off the snow line.
    path(e.accent,[949,719],[1048,846],[1754,846],[1658,719])
    label(c,'BUCEGI',x(1358),-778,555,108,ivory,'italic 900')
    band(456,22,'#f19528')
  }
  if(!e.roadTrim&&!e.cup){
    if(p.ims){
      band(633,76,ivory)
      badge(c,e,x(0),-876,392,true)
    }
    const centre=p.pickup?-373:p.eleven?-316:-187
    if(!p.ims)badge(c,e,x(centre),p.pickup?-671:-526,e.raid?427:p.pickup?355:p.eleven?391:414,p.eleven)
    if(!p.eleven&&!e.raid&&!p.ims){
      const dx=x(p.pickup?-784:-626)
      for(const [i,t] of [blue,'#ffce17',red].entries()){
        c.fillStyle=t;c.fillRect(dx+(i-1)*21-10,-731,21,41)
      }
    }
  }
  for(const z of p.door)shade(c,x(z*1000),-p.handle*1000,123,33,.52)
  for(const z of [-p.axle,p.axle])shade(c,x(z*1000),-p.radius*1000,456,396,.47)
  // Keep the sill shadow in the paint. Wheel spray lives in the road coat.
  const g=c.createLinearGradient(0,-566,0,-205)
  g.addColorStop(0,'rgba(27,27,29,0)');g.addColorStop(.8,'rgba(27,27,29,.055)')
  g.addColorStop(1,'rgba(27,27,29,.38)')
  c.fillStyle=g;c.fillRect(-2400,-566,4800,566)
  c.restore()
}
export function coatTop(c,w,h,e,end){
  const p=shellFor(e)
  c.save()
  if(end){
    if(e.cup)cupEnds(c,w,h,e,end==='rear')
    shade(c,w*.5,h*.402,w*.31,h*.184,.36)
    shade(c,w*.5,h*.625,w,h*.172,.46)
    for(const s of [-1,1])shade(c,w*(.5+s*.292),h*.37,w*.119,h*.12,.348)
    c.restore();return
  }
  c.scale(w/2000,h/4800);c.translate(1000,2400)
  const stripe=(x,width,tint)=>{c.fillStyle=tint;c.fillRect(x,-2400,width,4800)}
  if(e.raid)upper(c,e)
  else if(e.cup)cupUpper(c,e)
  else if(e.wild)wildUpper(c,e)
  else if(e.id==='brasov'){
    stripe(-254,230,blue);stripe(-5,47,sky);stripe(57,21,red)
  }else if(e.id==='sprint'){
    stripe(262,174,ink);stripe(457,22,'#ffbd3e')
    stripe(486,8,ivory)
  }else if(e.id==='argedava'){
    stripe(-372,84,e.accent);stripe(-264,84,e.accent)
  }else if(e.id==='vultur'){
    for(const x of [-1,1])shape(c,red,[[x*510,-1810],[x*582,-1810],[x*510,-904],[x*196,-904]])
  }else if(e.id==='asistenta'||e.id==='bucegi'){
    for(const s of [-1,1]){
      stripe(s*429,83*s,e.accent)
      stripe(s*537,21*s,e.id==='bucegi'?'#f68d23':e.accent)
    }
  }
  if(!e.roadTrim&&!e.cup){
    const mid=(p.front[1]+p.back[1])*500
    c.save();c.translate(e.raid?386:0,mid);c.rotate(Math.PI/2)
    badge(c,e,0,0,e.raid?328:p.pickup?526:617,p.eleven)
    c.restore()
  }
  shade(c,0,p.front[0]*1000-89,762,86,.31)
  if(!p.pickup)shade(c,0,p.back[0]*1000+86,755,81,.24)
  c.restore()
}
