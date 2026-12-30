import * as T from 'three'
import {batch,mix,pi,seq,smooth,tau} from '../dacia1300/extSurface.js'
import {canvasMap,seeded} from '../dacia1300/cabParts.js'
import {fabric,stitching} from '../dacia1300/drivingSuit.js'

// Traffic militia of the seventies, after an archive photograph of the officer
// beside the patrol car and two colour portraits: white cap with a red band
// and a black peak, dark blue open tunic, red collar tabs, pale shoulder
// boards, white belt and a white strap over the right shoulder.
const {sin,cos}=Math
export const tones={white:0xe9e7df,band:0xa0151b,peak:0x0c0c0e,gold:0xc39a45,cloth:0x28334d,shirt:0xb9c6d6,tie:0x161d30,
  skin:[0xc99c80,0xbf8f72],hair:[0x2b211a,0x1c1816],lips:0x9a5f50,eye:0x1d1916}

// The head without a helmet: height, half width in front and behind, depth to
// the face and to the nape.
const skull=[
  [-.112,.02,.047,.076,.052],[-.103,.039,.053,.1,.06],[-.094,.051,.058,.112,.067],[-.081,.059,.063,.112,.075],
  [-.067,.064,.068,.113,.082],[-.051,.069,.072,.112,.088],[-.035,.073,.074,.111,.092],[-.018,.075,.076,.109,.095],
  [.004,.077,.078,.105,.097],[.022,.078,.079,.11,.098],[.045,.078,.079,.108,.098],[.07,.075,.077,.1,.094],[.085,.07,.072,.092,.088]
]
const between=(rows,y)=>{
  let i=0
  while(i<rows.length-2&&rows[i+1][0]<y)i++
  const t=Math.max(0,Math.min(1,(y-rows[i][0])/(rows[i+1][0]-rows[i][0])))
  return rows[i].map((v,k)=>mix(v,rows[i+1][k],t))
}
// Zero looks forward, along negative z.
function headPoint(a,y,d=0){
  const [,front,back,face,nape]=between(skull,y),c=cos(a)
  const w=mix(front,back,smooth(.5-.5*c))+d,x=w*sin(a)
  let z=(c>0?face:nape)+d
  if(c>0){
    z+=.025*Math.exp(-((x/.0125)**2+((y+.031)/.018)**2))+.011*Math.exp(-((x/.009)**2+((y+.004)/.03)**2))
    // Eye sockets, and the cheeks below them.
    z-=.0075*Math.exp(-(((Math.abs(x)-.031)/.017)**2+((y-.004)/.0115)**2))
    z+=.005*Math.exp(-(((Math.abs(x)-.035)/.02)**2+((y+.031)/.018)**2))
  }
  return [x,y,-z*c]
}

const cap=[
  // height, width, front, back, rise towards the front
  [.045,.0835,.112,.102,.006],[.052,.0855,.114,.104,.007],[.083,.0875,.1165,.1055,.01],
  [.086,.0895,.1185,.1075,.0125],[.0935,.1105,.132,.1175,.0225],[.1035,.127,.143,.1265,.035],[.1115,.133,.1475,.1295,.0415],
  [.1175,.131,.146,.128,.0435],[.1215,.1215,.137,.1195,.0425],[.1255,.09,.1,.09,.032],[.127,.045,.05,.045,.024],[.127,0,0,0,.0215]
]
function capPoint(a,i,d=0){
  const k=Math.min(cap.length-2,Math.floor(i)),t=i-k
  const [y,w,f,b,rise]=cap[k].map((v,j)=>mix(v,cap[k+1][j],t)),c=cos(a),lean=.5+.5*c
  return [(w+d)*sin(a),y+rise*lean+(i>6?d:0),-(c>0?f+d:b+d)*c]
}

export function officerHead(b,f,nav,fine=true){
  const round=fine?64:30
  b.grid(f.skin,seq(round,0,tau),fine?seq(40,-.112,.085):seq(18,-.112,.085),(a,y)=>headPoint(a,y))
  // Short hair below the cap, clipped higher at the sides than behind.
  const edge=a=>{
    const side=Math.abs(((a%tau)+tau)%tau-pi)
    return mix(-.058,-.004,smooth((side-.75)/.6))
  }
  b.grid(f.hair,seq(fine?44:22,.42*pi,1.58*pi),fine?9:5,(a,t)=>{
    const ends=Math.min(1,(a-.42*pi)*7,(1.58*pi-a)*7)
    return headPoint(a,mix(edge(a),.075,t),.0045*Math.min(1,t*6)*ends-.001)
  })
  for(const s of [-1,1]){
    b.blob(f.skin,[s*.0815,-.016,.004],[.0085,.03,.0185],[.12,s*.35,s*-.1],fine?16:9)
    b.blob(f.shade,[s*.0868,-.015,.001],[.0035,.017,.009],[.12,s*.35,s*-.1],fine?12:7)
    b.blob(f.eye,[s*.0312,.0035,-.0985],[.0135,.0052,.006],[0,-s*.26,0],fine?14:8)
    b.line(f.hair,[[s*.0145,.0175,-.1075],[s*.031,.0225,-.106],[s*.0505,.0165,-.0935]],.0031,6,8)
  }
  b.blob(f.lips,[0,-.0665,-.1125],[.021,.0042,.0055],null,fine?14:8)
  if(!nav)b.grid(f.hair,fine?14:8,3,(u,v)=>{
    const x=(u-.5)*.058,drop=x*x*7
    const [,y,z]=headPoint(Math.asin(x/.066),mix(-.0485-drop,-.0585-drop*1.5,v))
    return [x,y,z-.0052*sin(pi*v)-.001]
  })
  peakedCap(b,f,fine)
}

export function peakedCap(b,f,fine=true){
  const n=fine?72:32
  b.grid(f.band,seq(n,0,tau),fine?[0,1,1.5,2,3]:[0,1,2,3],(a,i)=>capPoint(a,i))
  b.grid(f.white,seq(n,0,tau),fine?[3,3.5,4,4.5,5,5.5,6,6.5,7,7.5,8,9,10,11]:[3,4,5,6,7,8,9,11],(a,i)=>{
    // The stiff ring holds the edge. The cloth below it falls in shallow folds.
    const fold=i<5.5&&i>3?.0012*sin(a*11+1)*Math.sin(pi*(i-3)/2.5):0
    return capPoint(a,i,fold)
  })
  b.line(f.piping??f.band,seq(n,0,tau).map(a=>capPoint(a,6.3,.0004)),.0012,5,n,true)
  const reach=1.17
  const visor=(u,v,d=0)=>{
    const a=(u-.5)*2*reach,[x,y,z]=capPoint(a,.15),c=Math.max(0,cos(a*pi/2/reach)),out=.052*v*c**.62
    return [x*(1+.09*v*c),y-.036*v**1.15*c**.7+d,z-out]
  }
  b.grid(f.peak,fine?36:16,fine?7:4,(u,v)=>visor(u,v))
  b.grid(f.shade,fine?36:16,2,(u,v)=>visor(1-u,v,-.0022))
  b.line(f.peak,seq(fine?36:14).map(u=>visor(u,1,-.0008)),.0017,6,fine?44:16)
  // Two strands of gilt cord between the buttons.
  for(const k of [0,1])b.line(f.gold,seq(fine?48:14,-1.19,1.19).map(a=>{
    const [x,y,z]=capPoint(a,.72,.003+.0011*cos(a*46+k*pi))
    return [x,y-.0045*cos(a*1.2)+.0014*sin(a*46+k*pi),z]
  }),fine?.0017:.0023,fine?5:4,fine?90:16)
  for(const s of [-1,1])b.blob(f.gold,capPoint(s*1.21,.8,.003),[.0052,.0052,.0052],null,fine?12:7)
  // Oval crest in a wreath, half on the band and half on the crown.
  const [,y,z]=capPoint(0,3.1),at=(x,h,d)=>[x,y+h,z-.0035-d-Math.max(0,h)*.42]
  b.grid(f.gold,fine?26:12,1,(u,r)=>at(.0165*r*sin(u*tau),.0205*r*cos(u*tau),.0042*(1-r*r)))
  b.blob(f.band,at(0,.001,.004),[.0068,.0088,.0026],null,fine?14:7)
  if(fine)for(const s of [-1,1])for(let i=0;i<7;i++){
    const a=.5+i*.37
    b.blob(f.gold,at(s*.0205*sin(a),-.0225*cos(a),.0008),[.0052,.0024,.0018],[0,0,s*(a+.5)],8)
  }
}

// Torso around the middle of the neck, in the coordinates of the seat rig.
const body=[[-.566,.159,.133,.095],[-.475,.174,.144,.102],[-.328,.186,.142,.094],
  [-.231,.192,.129,.092],[-.19,.18,.111,.093],[-.168,.156,.095,.093],[-.153,.119,.079,.092],[-.141,.074,.063,.088]]
const around=(a,y,d=0)=>{
  const [,w,r,z]=between(body,y)
  return [(w+d)*sin(a),y,z-(r+d)*cos(a)]
}
const chest=(x,y,d=0,behind=false)=>{
  const [,w]=between(body,y),a=Math.asin(Math.max(-.98,Math.min(.98,x/w)))
  return around(behind?pi-a:a,y,d)
}
function strip(b,mat,from,to,width,d,behind,n=18){
  const dx=to[0]-from[0],dy=to[1]-from[1],l=Math.hypot(dx,dy)
  b.grid(mat,[-1,-.86,0,.86,1],n,(u,t)=>chest(mix(from[0],to[0],t)-dy/l*u*width/2,mix(from[1],to[1],t)+dx/l*u*width/2,
    d-(Math.abs(u)===1?.002:0),behind))
}

export function tunicTrim(b,f,fine=true){
  // Neck, shirt collar and the fall collar of the tunic.
  b.grid(f.skin,seq(fine?32:16,0,tau),[0,.5,1],(a,t)=>[(.057+.007*(1-t))*sin(a),mix(-.172,-.078,t),mix(.078,.045,t)-(.059+.006*(1-t))*cos(a)])
  b.grid(f.shirt,seq(fine?36:18,.16,tau-.16),[0,.55,1],(a,t)=>{
    const back=.5-.5*cos(a)
    return [(.069-.004*t)*sin(a),mix(-.165,-.134+.022*back,t),.075-.013*t-(.073-.003*t)*cos(a)]
  })
  b.grid(f.cloth,seq(fine?44:22,.42,tau-.42),[0,.25,.55,.8,.94,1],(a,t)=>{
    const back=.5-.5*cos(a),turn=sin(pi*Math.min(1,t*1.02))
    return [(mix(.1,.0735,t)+.004*turn)*sin(a),mix(-.176,-.141+.023*back,t),mix(.087,.071,t)-(mix(.1,.0785,t)+.004*turn)*cos(a)]
  })
  // Shirt, tie and lapels fill the opening on the chest.
  b.grid(f.shirt,8,10,(u,t)=>{
    const y=mix(-.148,-.318,t)
    return chest((u*2-1)*mix(.056,.006,t),y,.0025)
  })
  b.grid(f.tie,4,12,(u,t)=>{
    const y=mix(-.151,-.316,t),w=t<.1?.0135:mix(.0095,.0195,(t-.1)/.9)
    return chest((u*2-1)*w,y,.0065+.0035*(1-(u*2-1)**2)+(t<.1?.004:0))
  })
  const outer=[[-.148,.082],[-.186,.097],[-.21,.106],[-.216,.089],[-.232,.093],[-.322,.012]]
  for(const s of [-1,1]){
    b.grid(f.cloth,5,fine?26:12,(u,t)=>{
      const y=mix(-.148,-.322,t),inner=mix(.05,.003,t)
      let k=0
      while(k<outer.length-2&&outer[k+1][0]>y)k++
      const edge=mix(outer[k][1],outer[k+1][1],(y-outer[k][0])/(outer[k+1][0]-outer[k][0]))
      return chest(s*mix(inner,edge,u),y,.0075+.0045*sin(pi*u))
    })
    b.grid(f.band,2,3,(u,t)=>chest(s*(mix(.0635,.0885,u)+.006*t),mix(-.158,-.198,t),.0143))
    b.blob(f.pale??f.gold,chest(s*.078,-.178,.0158),[.006,.011,.0018],[0,0,s*.2],8)
    b.grid(f.cloth,6,3,(u,t)=>chest(s*mix(.052,.142,u),-.262-.017*t-.011*t*sin(pi*u),.0055))
    b.blob(f.gold,chest(s*.097,-.281,.0075),[.005,.005,.003],null,8)
  }
  for(const y of [-.345,-.4,-.455])b.blob(f.gold,chest(.004,y,.0025),[.0068,.0068,.0036],null,10)
  // White belt, and the strap from the right shoulder to the left hip.
  b.grid(f.white,seq(fine?48:24,0,tau),[-.545,-.541,-.503,-.499],(a,y)=>around(a,y,y===-.545||y===-.499?.003:.0065))
  b.box(f.gold,chest(0,-.522,.011),[.05,.05,.007],.003)
  strip(b,f.white,[.107,-.163],[-.142,-.5],.036,.0185,false)
  strip(b,f.white,[.107,-.163],[-.142,-.5],.036,.007,true)
  const over=new T.CatmullRomCurve3([chest(.107,-.163,.0185),[.108,-.1425,.022],[.109,-.1335,.07],[.109,-.137,.125],chest(.107,-.163,.007,true)].map(p=>new T.Vector3(...p)))
  b.grid(f.white,[-1,-.86,0,.86,1],14,(u,t)=>{
    const [x,y,z]=over.getPointAt(t).toArray()
    return [x+u*.0175,y-(Math.abs(u)===1?.002:0)-.0028*u,z]
  })
  b.box(f.gold,chest(.062,-.224,.0215),[.026,.028,.004],.002,[0,0,-.61])
}
export function boards(b,f,[x,y,z],tilt=.162){
  for(const s of [-1,1]){
    const q=new T.Quaternion().setFromEuler(new T.Euler(-.052,.085*s,-tilt*s)),p=new T.Vector3()
    const at=(dx,dy,dz)=>p.set(dx*s,dy,dz).applyQuaternion(q).add(new T.Vector3(s*x,y,z)).toArray()
    b.box(f.band,at(0,0,0),[.119,.0055,.051],.0022,q.clone())
    b.box(f.pale??f.gold,at(0,.0026,0),[.116,.0032,.0445],.0014,q.clone())
    b.box(f.band,at(0,.0045,0),[.115,.0012,.0062],0,q.clone())
    for(const dz of [-.0125,.0125])b.cyl(f.gold,at(.034,.0052,dz),.0058,.0024,q.clone(),5)
    b.blob(f.gold,at(-.047,.0056,0),[.0054,.0036,.0054],null,10)
  }
}

export function plainTorso(b,f,fine){
  b.grid(f.cloth,seq(fine?48:24,0,tau),fine?seq(26,-.566,-.141):body.map(r=>r[0]),(a,y)=>{
    const fold=.0028*sin(a*7+y*31)+.0018*sin(a*12-y*40)
    return around(a,y,fold*smooth((-.14-y)/.05))
  })
}

/* The two crew members seen from the seats. */
const wool=fine=>({roughness:.88,metalness:0,bumpMap:fine,bumpScale:.0002})
function twill(w,h,base,draw){
  return canvasMap(w,h,(ctx)=>{
    const rand=seeded(1949)
    ctx.fillStyle=base;ctx.fillRect(0,0,w,h)
    for(let i=0;i<22;i++){
      const x=rand()*w,y=rand()*h,g=ctx.createRadialGradient(x,y,0,x,y,170)
      g.addColorStop(0,i%3?'#10172a40':'#8592ac24');g.addColorStop(1,'#1a233800')
      ctx.fillStyle=g;ctx.fillRect(0,0,w,h)
    }
    draw(ctx,w,h)
    for(let i=0;i<24000;i++){
      ctx.fillStyle=rand()<.55?'#0a0e1c30':'#c4cfe41c'
      ctx.fillRect(rand()*w,rand()*h,rand()*3,rand()*1.6)
    }
  })
}
export function uniformCloth(){
  const grain=fabric(41),props=wool(grain)
  // The cuff is at the top of the sheet, with the shirt just inside it.
  const sleeve=new T.MeshStandardMaterial({...props,vertexColors:true,map:twill(768,1152,'#2a3650',(c,w,h)=>{
    for(const x of [150,536]){stitching(c,x,0,x,h,.9);stitching(c,x+5,0,x+5,h,.7)}
    c.fillStyle='#c9d3de';c.fillRect(0,0,w,15)
    c.fillStyle='#1b2438';c.fillRect(0,15,w,5)
    c.fillStyle='#9d1a20';c.fillRect(0,140,w,7)
    for(const y of [24,137,150])stitching(c,0,y,w,y,1)
    for(const y of [48,80,112]){
      c.fillStyle='#6d5424';c.beginPath();c.arc(560,y+1.5,9.5,0,tau);c.fill()
      c.fillStyle='#d2ab58';c.beginPath();c.arc(560,y,8.5,0,tau);c.fill()
      c.fillStyle='#f3dfa4';c.beginPath();c.arc(557.5,y-2.5,3,0,tau);c.fill()
    }
  })})
  const chest=new T.MeshStandardMaterial({...props,map:twill(768,512,'#2a3650',(c,w,h)=>{
    for(const x of [70,192,576,698])stitching(c,x,0,x,h,.8)
  })})
  return {sleeve,chest,yoke:chest,webbing:chest}
}

// The hand of the driving glove, without the glove.
export function bareSkin(){
  const grain=fabric(311)
  grain.repeat.set(3.5,2.6)
  const map=(w,h,draw)=>canvasMap(w,h,c=>{
    const rand=seeded(88)
    c.fillStyle='#bd8c6e';c.fillRect(0,0,w,h)
    for(let i=0;i<240;i++){
      const x=rand()*w,y=rand()*h,r=14+rand()*46,g=c.createRadialGradient(x,y,0,x,y,r)
      g.addColorStop(0,['#a4543f4a','#e2b99a46','#7d4e3a40'][i%3]);g.addColorStop(1,'#c08a6800')
      c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)
    }
    draw(c,rand)
    for(let i=0;i<9000;i++){
      c.fillStyle=rand()<.55?'#6b3b2818':'#ffe2c61a'
      c.fillRect(rand()*w,rand()*h,rand()*2,rand()*1.5)
    }
  })
  const props={roughness:.58,metalness:0,bumpMap:grain,bumpScale:.0003}
  const back=map(640,512,(c,rand)=>{
    // Tendons, veins and the reddened knuckles over the back of the hand.
    for(let j=0;j<4;j++){
      const x=214+j*70,g=c.createRadialGradient(x,436,2,x,436,34)
      g.addColorStop(0,'#a9553f66');g.addColorStop(1,'#a9553f00');c.fillStyle=g;c.fillRect(x-36,400,72,72)
      for(let k=0;k<4;k++){c.strokeStyle='#7c463440';c.lineWidth=1.4;c.beginPath();c.moveTo(x-17,424+k*7);c.quadraticCurveTo(x,428+k*7,x+17,424+k*7);c.stroke()}
      c.strokeStyle='#e5ba9a2e';c.lineWidth=9;c.beginPath();c.moveTo(x,414);c.lineTo(300+(x-320)*.35,250);c.stroke()
    }
    c.strokeStyle='#6d7a7b2c';c.lineWidth=6
    for(const [x,y,u,v] of [[262,400,306,236],[372,396,330,220],[318,330,352,262]]){c.beginPath();c.moveTo(x,y);c.quadraticCurveTo((x+u)/2+14*(rand()-.5),(y+v)/2,u,v);c.stroke()}
  })
  // Joints and tips of the fingers are a little redder than the rest.
  const fingers=map(256,512,c=>{
    for(const [y,n,r] of [[190,5,52],[322,4,44],[40,0,60]]){
      const g=c.createLinearGradient(0,y-r,0,y+r)
      g.addColorStop(0,'#a4503a00');g.addColorStop(.5,'#a4503a5c');g.addColorStop(1,'#a4503a00');c.fillStyle=g;c.fillRect(0,y-r,256,2*r)
      for(let k=0;k<n;k++){c.strokeStyle='#6d3c2a66';c.lineWidth=2;c.beginPath();c.moveTo(0,y-8+k*6);c.bezierCurveTo(80,y-3+k*6,170,y-13+k*6,256,y-8+k*6);c.stroke()}
    }
  })
  const thumb=map(384,512,c=>{
    for(const [y,n] of [[176,5],[318,4]])for(let k=0;k<n;k++){
      c.strokeStyle='#6d3c2a80';c.lineWidth=2.2;c.beginPath();c.moveTo(112,y+k*7);c.quadraticCurveTo(170,y+5+k*7,226,y+k*7);c.stroke()
    }
    // Nail and cuticle.
    c.fillStyle='#93573f';c.beginPath();c.ellipse(168,56,39,42,0,0,tau);c.fill()
    c.fillStyle='#d9a58d';c.beginPath();c.ellipse(168,54,35,39,0,0,tau);c.fill()
    c.fillStyle='#ecd6c4';c.beginPath();c.ellipse(168,22,33,12,0,0,tau);c.fill()
    c.fillStyle='#f0d2c0a0';c.beginPath();c.ellipse(158,56,6,24,.1,0,tau);c.fill()
  })
  const skin=new T.MeshStandardMaterial({...props,map:fingers}),palm=new T.MeshStandardMaterial({...props,map:back})
  return {bare:true,leather:skin,palm,left:palm,seam:skin,thumb:new T.MeshStandardMaterial({...props,map:thumb}),
    bind:new T.MeshStandardMaterial({color:0xc9d3de,roughness:.8,bumpMap:grain,bumpScale:.0002})}
}

export function crewFinish(suit,nav){
  const flat=(color,roughness=.8,metalness=0,more)=>new T.MeshStandardMaterial({color,roughness,metalness,side:T.DoubleSide,...more})
  return {cloth:suit.chest,white:flat(tones.white,.66),band:flat(tones.band,.78),peak:new T.MeshPhysicalMaterial({color:tones.peak,roughness:.24,clearcoat:.8,side:T.DoubleSide}),
    gold:flat(tones.gold,.34,.78),pale:flat(0xcdb479,.55,.35),shirt:flat(tones.shirt),tie:flat(tones.tie),skin:flat(tones.skin[+nav],.64),
    hair:flat(tones.hair[+nav],.92),lips:flat(tones.lips,.7),eye:flat(tones.eye,.4),shade:flat(0x2a201c,.8)}
}
// Same places and names as the helmet and the harness of the rally crew.
export function capHead(parent,finish,nav=false){
  const b=batch(nav?'Navigator cap':'Driver cap')
  officerHead(b,finish,nav)
  const head=b.finish()
  parent.add(head)
  return head
}
export function tunic(parent,m,finish,shoulder){
  const root=new T.Group(),b=batch('Uniform tunic')
  root.name='Militia tunic'
  plainTorso(b,finish,true)
  tunicTrim(b,finish)
  boards(b,finish,[.13,-.133,.087])
  b.box(m.padded,[0,-.44,.244],[.433,.518,.117],.045,[.112,0,0])
  root.add(b.finish())
  for(const s of [-1,1])shoulder(root,s,finish.cloth,m,finish.cloth,true)
  parent.add(root)
  return root
}
