import * as T from 'three'
import {axial,batch,block,canvasMap,group,mesh,ring,seeded,surface,tube} from './cabParts.js'
import {seq,pi,tau,clamp,smooth,mix} from './extSurface.js'
import {shell,arc,width,height,brow,boom,peak} from '../helmet.js'
const {cos,sin}=Math
const makePaint=(color,roughness,metalness=0,clearcoat=.76)=>
  new T.MeshPhysicalMaterial({color,roughness,metalness,clearcoat,clearcoatRoughness:.166})
function enamel(navigator){
  const m=makePaint(0xfffaf3,.336,.039,.48)
  m.map=canvasMap(2048,1024,(ctx,w,h)=>{
    const base=navigator?'#213c62':'#e5decc',band=navigator?'#eee3c7':'#aa261a'
    const ink=navigator?'#ab2a19':'#1a3254'
    const panel=(x,y,w,h,colour)=>{ctx.fillStyle=colour;ctx.fillRect(x,y,w,h)}
    panel(0,0,w,h,base)
    // Double bands with a hairline turn onto the crown without
    // converging to a point. Use physical distances from the centreline.
    let v=1
    for(let i=0;i<h;i++){
      // Use physical height for the artwork, even through the closely
      // spaced rings where the shell turns over the brow.
      while(v>0&&height(v)>.129-.228*(i+.5)/h)v=Math.max(0,v-.00025)
      const radius=width(v)
      const off=x=>Math.asin(clamp(x/radius))*w/tau
      for(const [x,r,col] of [[.0025,.0159,band],[.0187,.0223,ink],[.025,.0259,'#a42219']]){
        ctx.fillStyle=col
        const a=off(x),b=off(r)
        if(a===b)continue
        for(const start of [a,w*.5-b,w*.5+a,w-b])ctx.fillRect(start,i,b-a,1)
      }
    }
    const rand=seeded(709)
    // The paint follows the uncut circumference around the ears.
    for(let i=0;i<w;i++){
      const a=(i/w-.5)*tau
      const y=593-103*cos(a*1.35)
      panel(i,y-24,1,16,ink)
      panel(i,y,1,79,band)
      panel(i,y+86,1,6,ink)
      panel(i,924-45*cos(a),1,170,ink)
    }
    for(let j=0;j<620;j++){
      const x=rand()*w,y=rand()*h
      ctx.strokeStyle=rand()<.51?'#fff5dc5a':'#5b452423'
      ctx.lineWidth=.25+rand()
      ctx.beginPath();ctx.moveTo(x,y)
      ctx.quadraticCurveTo(x+.1+rand()*2,y-2,x+rand()*11-5,y-rand()*12-2)
      ctx.stroke()
    }
    for(let i=0;i<6200;i++)panel(rand()*w,rand()*h,rand()*3,rand()*2,'#67421f22')
  })
  return m
}

function oval(parent,mat,x,y,z,w,h,d){
  const o=mesh(parent,new T.SphereGeometry(1,24,16),mat,x,y,z)
  o.scale.set(w,h,d)
  return o
}

// The cheek must stay inside the roll at the temple when the navigator
// looks down. The nose, bridge and chin project beyond the cheek pads.
function face(head,m,nav){
  const skin=new T.MeshStandardMaterial({color:nav?0xb67c5a:0xbf8a68,roughness:.83})
  const profile=[
    [-.109,.021,.078],[-.103,.039,.102],[-.094,.051,.114],
    [-.081,.059,.113],[-.067,.064,.117],[-.061,.066,.118],
    [-.051,.071,.115],[-.035,.076,.114],[-.022,.08,.113],
    [-.006,.082,.107],[.008,.083,.109],[.021,.084,.116],
    [.04,.084,.111],[.065,.077,.098],[.077,.06,.076]
  ]
  surface(head,skin,60,profile.length-1,(u,v,i,j)=>{
    const [y,w,nose]=profile[j],a=tau*u
    const x=w*sin(a),tip=.026*Math.exp(-((x/.013)**2+((y+.032)/.019)**2))
    const bridge=.011*Math.exp(-((x/.009)**2+((y+.005)/.034)**2))
    return [x,y,cos(a)*(cos(a)>0?.069:nose+tip+bridge)]
  })
  tube(head,m.rubber,.0011,[[-.024,-.065,-.108],[0,-.065,-.118],[.024,-.065,-.108]])
  for(const s of [-1,1]){
    oval(head,m.seam,.091*s,-.039,-.033,.02,.054,.04).rotation.x=.29
    oval(head,m.black,.08*s,-.048,-.048,.019,.042,.044).rotation.x=.18
    // Two small smoked driving lenses, separate rims and wire temples.
    const lens=group(head,s*.036,.002,-.109,0,-.34*s,-.046*s)
    oval(lens,m.bakelite,0,0,0,.035,.021,.008)
    tube(lens,m.graphite,.0018,seq(28,0,tau).map(a=>[.035*cos(a),.021*sin(a),0]),32,6)
    tube(head,m.black,.0026,[[s*.064,.01,-.099],[s*.078,.009,-.071],[s*.085,-.002,-.013]])
    tube(head,m.seam,.008,[[s*.089,-.045,-.015],[s*.065,-.088,-.03],[s*.032,-.114,-.065],[0,-.114,-.068]])
  }
  tube(head,m.graphite,.002,[[-.01,.006,-.119],[0,.008,-.121],[.01,.006,-.119]])
}

function headset(head,m,s){
  const plug=group(head,s*.089,-.053,.066,.28,s*.97,.1)
  axial(plug,m.black,.013,.018,0,0,-.003)
  axial(plug,m.metal,.011,.008,0,0,.006)
  axial(plug,m.bakelite,.008,.021,0,0,.018)
  for(let i=0;i<5;i++)axial(plug,m.black,.007,.0015,0,0,.029+.0026*i)
  const cable=seq(120).map(t=>{
    const angle=t*17*tau,coil=.0055*Math.min(1,t*9,(1-t)*9)
    return [s*(.121+.013*sin(4*t)-.026*t+coil*sin(angle)),
      -.064-.151*t,.087+.109*t+.01*sin(t*pi)+coil*cos(angle)]
  })
  tube(head,m.seam,.00235,cable,190,6)
  // The boom starts inside the ear pad and passes around the cheek.
  tube(head,m.bakelite,.0026,boom(s),32)
  oval(head,m.seam,.019*s,-.063,-.14,.021,.013,.014)
  axial(head,m.graphite,.007,.009,s*.106,-.057,-.04).rotation.y=s*pi/2
}

export function helmet(parent,m,navigator=false){
  const head=group(parent)
  head.name=navigator?'Navigator helmet':'Ivory driver helmet'
  const finish=enamel(navigator)
  const outer=surface(head,finish,96,64,(u,v)=>shell(u,v))
  const uv=outer.geometry.attributes.uv
  for(let i=0;i<uv.count;i++){
    const u=uv.getX(i),v=uv.getY(i)
    uv.setXY(i,.5+(u-.5)*arc(v)/pi,(height(v)+.099)/.228)
  }
  // Padded rim, piping and the wrapped lip around the whole opening.
  surface(head,m.black,48,32,(u,v)=>shell(1-u,v,-.009))
  const lip=d=>[
    ...seq(38,brow,.016).map(v=>shell(0,v,d)),
    ...seq(56).map(u=>shell(u,0,d)),
    ...seq(38,.016,brow).map(v=>shell(1,v,d))
  ]
  tube(head,m.seam,.0105,lip(-.007),138,10)
  tube(head,m.rubber,.004,lip(.001),138)
  const cap=makePaint(navigator?0xe2d7bf:0x9f281a,.36,.02,.48)
  cap.side=T.DoubleSide
  surface(head,cap,44,6,peak)
  surface(head,m.seam,44,4,(u,v)=>{
    const p=peak(1-u,v);p[1]-=.003
    return p
  })
  tube(head,m.bakelite,.0025,seq(44).map(u=>peak(u,1)),52)
  for(const s of [-1,1]){
    for(const [a,v,r] of [[1.82,.474,.006],[1.76,.352,.0049],[1.55,.163,.0043],[1.33,.142,.0043]]){
      const snap=group(head,...shell(.5+s*.5*a/arc(v),v,.001),0,s*a,0)
      axial(snap,m.seam,r+.001,.0035,0,0,-.001)
      axial(snap,m.bright,r,.004,0,0,.0005)
      axial(snap,m.graphite,r*.44,.0046,0,0,.0007)
      block(snap,m.black,r*1.1,.001,.001,0,0,.003,0,0,0,s*.65)
    }
  }
  face(head,m,navigator)
  headset(head,m,navigator?-1:1)
  batch(head)
  return head
}

// The yoke of the jacket is widest at the armhole. Add a raised fold at
// the sleeve seam, tucks feeding into the armpit and a padded epaulette.
export function shoulder(parent,s,cloth,m,yoke,plain=false){
  const section=[
    [-.321,.132,.055,.103,.08],[-.273,.143,.067,.109,.081],
    [-.236,.151,.062,.109,.091],[-.2,.15,.062,.111,.089],
    [-.183,.147,.061,.116,.085],[-.162,.137,.054,.107,.079],
    [-.149,.128,.045,.099,.063],[-.141,.121,.023,.092,.043],
    [-.137,.11,.004,.079,.011]
  ]
  const surfacePoint=(u,v,d=0)=>{
    const a=pi*(u*2-1),k=v*(section.length-1)
    const j=Math.min(section.length-2,Math.floor(k)),t=k-j
    const [y,x,w,z,r]=section[j].map((p,i)=>mix(p,section[j+1][i],t))
    const fold=sin(a*5-v*7.3)*.0028+.0016*cos(a*7+v*9.72)+sin(a*4+v*44)*.0019
    const radius=fold*(1-smooth(v-.5))+d
    return [s*x+sin(a)*(w+radius),y-.012*s*sin(a)*smooth(v),z+(r+radius)*cos(a)]
  }
  surface(parent,cloth,54,32,(u,v)=>surfacePoint(u,v))
  for(const u of [.575,.583,.692])
    tube(parent,cloth,.00134,seq(20,.04,.89).map(t=>surfacePoint(s>0?u:1-u,t,.0009)),24,6)
  surface(parent,yoke,54,15,(u,v)=>surfacePoint(u,.58+.42*v,.0016))
  for(const h of [.58,.605])tube(parent,cloth,.001,seq(54).map(u=>surfacePoint(u,h,.002)),54,5)
  if(plain)return
  // Two seams on the jacket continue under the shoulder belt.
  const pad=group(parent,s*.125,-.149,.087,-.052,.085*s,-.162*s)
  block(pad,yoke,.109,.007,.075,0,0,0,.003)
  block(pad,cloth,.108,.003,.051,0,.004,0,.001)
  axial(pad,m.graphite,.007,.004,-s*.041,.008,0).rotation.x=0
}

// Suited torso, neck roll and two wide red shoulder belts with bound edges.
export function harness(parent,m,suit){
  const shoulders=group(parent)
  shoulders.name='Driver harness'
  const cloth=suit.chest
  const shape=[[-.566,.159,.133,.095],[-.475,.174,.144,.102],[-.328,.186,.142,.094],
    [-.231,.194,.129,.092],[-.177,.179,.104,.094],[-.146,.146,.086,.093],[-.14,.094,.069,.089]]
  surface(shoulders,cloth,48,shape.length-1,(u,v,i,j)=>{
    const [y,w,d,z]=shape[j],a=tau*u
    const ridge=.003*sin(a*7+j*.7)+.0018*sin(a*12-j*.7)
    return [(w+ridge)*sin(a),y,z+(d+ridge)*cos(a)]
  })
  mesh(shoulders,new T.CylinderGeometry(.062,.079,.123,32),m.rubber,0,-.124,.069,-.35)
  mesh(shoulders,new T.CylinderGeometry(.081,.091,.042,32),cloth,0,-.141,.088,-.156)
  ring(shoulders,cloth,.077,.012,0,-.127,.086).rotation.x=1.39
  const strap=suit.webbing
  strap.side=T.DoubleSide
  for(const s of [-1,1]){
    shoulder(shoulders,s,cloth,m,suit.yoke)
    const curve=new T.CatmullRomCurve3([
      [.055,-.512,-.053],[.073,-.393,-.061],[.086,-.27,-.052],
      [.11,-.174,-.013],[.105,-.141,.023],[.105,-.124,.086],[.103,-.131,.161],
      [.104,-.158,.229],[.106,-.181,.283],[.103,-.266,.352],[.096,-.379,.423],
    ].map(([x,y,z])=>new T.Vector3(s*x,y,z)))
    function belt(u,v,d=0){
      const p=curve.getPointAt(v)
      const a=2*u-1
      p.x+=a*.029
      p.y+=d-.006*a*s-.0015*a*a
      p.z-=.006*a*s
      return p.toArray()
    }
    surface(shoulders,strap,6,36,(u,v)=>belt(u,v))
    for(const u of [0,1])tube(shoulders,strap,.002,seq(36).map(v=>belt(u,v)),36,7)
    const lock=group(shoulders,.105*s,-.157,.217,-.419,0,-.064*s)
    for(const y of [-.023,0,.023])block(lock,m.metal,.069,.006,.007,0,0,y,.0018)
    for(const x of [-.033,.033])block(lock,m.graphite,.006,.007,.052,x,0,0,.002)
    block(lock,strap,.057,.009,.027,0,.002,.003,.0014,-.085)
  }
  block(shoulders,m.padded,.433,.518,.117,0,-.44,.244,.045,.112)
  batch(shoulders)
  return shoulders
}
