import * as T from 'three'
import {seq,tau,clamp,smooth,texture,material,inset,plateFrame} from '../dacia1300/extSurface.js'
import {noseSweep,noseSlope} from '../dacia1300/bonnet.js'

export const face=(x,y,z,w,h,sign=1)=>(u,v,lift=0)=>[x+sign*w*(u-.5),y+h*(v-.5),z+sign*lift]

// Thin stamped plates, rolled edge and two visible fixed screws.
export function plate(b,m,end,y,z,x=0,w=.487){
  const front=end<0,h=w*.223
  plateFrame(b,m.rubber,[x,y,z],[w+.025,h+.018,.025],end)
  plateFrame(b,m.trim,[x,y,z+end*.012],[w+.007,h+.006,.009],end)
  inset(b,front?m.plate:m.rearPlate,face(x,y,z+end*.018,w,h,end),.016,.054,8,36)
  for(const s of [-1,1])b.cyl(m.steel,[x+s*w*.462,y,z+end*.019],.0038,.003,'z',8)
}

export function numberScript(name,italic=false,background='#131519'){
  const map=texture(512,96,(c,W,H)=>{
    c.fillStyle=background;c.fillRect(0,0,W,H)
    c.fillStyle='#eeeedd';c.textAlign='center';c.textBaseline='middle'
    c.font=(italic?'italic ':'')+'900 79px Arial, sans-serif'
    c.fillText(name,W*.5,H*.536,W-25)
  })
  return material(name+' script',0xf3f4f3,.292,.32,{map})
}
// Cut vinyl on bare paint. Only the glyphs are opaque, so the enamel
// underneath keeps its own colour, dirt and reflections. aspect = w / h.
export function transfer(name,aspect,colour='#eeeeea',font='italic 900'){
  const map=texture(Math.round(128*aspect),128,(c,w,h)=>{
    c.clearRect(0,0,w,h)
    c.fillStyle=colour;c.textAlign='center';c.textBaseline='middle'
    c.font=font+' 112px Arial, sans-serif'
    c.fillText(name,w*.5,h*.54,w-8)
  })
  return material(name+' transfer',0xffffff,.36,.12,{map,transparent:true,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2})
}
export function lettering(b,m,name,x,y,z,w,h,end=1,italic=false,background){
  const mat=numberScript(name,italic,background)
  b.box(m.rubber,[x,y,z],[w+.008,h+.006,.01],.004)
  inset(b,mat,face(x,y,z+end*.0056,w,h,end),.024,.091,3)
}

// Headlamp shells use the same live lamps and damage bits as the light
// projected on the road. The domed glass carries planar coordinates for the
// mirror behind it. The Sport's unit sits bare behind the hole in its mask,
// the 1100's is held by a wide rolled chrome bezel straight on the paint.
export function roundLamp(b,m,x,y,z,r,main=true,bezel=.016){
  const ring=(mat,profile,n=52)=>b.grid(mat,seq(n,0,tau),profile,(a,[q,d])=>[x+Math.cos(a)*q,y+Math.sin(a)*q,z+d])
  if(bezel){
    const w=bezel
    ring(m.seals,[[r+w+.0025,.017],[r+w+.0022,.009],[r+w-.001,.007]])
    ring(m.chrome,[[r+w,.012],[r+w+.0006,.003],[r+w-.0008,-.0035],[r+w-.004,-.0078],[r+w*.5,-.0118],
      [r+w*.24,-.0128],[r+w*.09,-.0119],[r+.0002,-.0086],[r-.0012,-.003]])
    ring(m.grille,[[r+.0001,-.0062],[r-.0022,-.0046],[r-.0026,.002]])
    // Lower retaining clip of the bezel.
    b.box(m.chrome,[x,y-r-w-.0015,z-.001],[.014,.011,.011],.003)
    b.cyl(m.steel,[x,y-r-w-.003,z-.0075],.0028,.003,'z',8)
  }else{
    // Plated reflector lip and the black carrier behind the mask.
    ring(m.grille,[[r+.012,.022],[r+.012,.004],[r+.0012,.0005]])
    ring(m.steel,[[r+.0014,.001],[r+.0006,-.0012],[r-.0012,-.0008]])
  }
  const crown=.255*r
  b.grid(main?m.beam:m.spot,seq(52,0,tau),[0,.16,.32,.47,.6,.71,.8,.87,.93,.97,1],(a,t)=>{
    return [x+Math.cos(a)*r*t,y+Math.sin(a)*r*t,z-.003-crown*(1-t**2.25)]
  },(a,t)=>[.5-.5*Math.cos(a)*t,.5+.5*Math.sin(a)*t])
}

export function indicator(b,m,s,x,y,z,w,h){
  b.box(m.rubber,[s*x,y,z],[w+.009,h+.007,.033],.009)
  // The amber half is the longer one, toward the wing.
  for(const [at,part,lens] of [[.2,.6,m.amber],[-.3,.4,m.clear]]){
    const a=s*(x+w*at)
    b.box(lens,[a,y,z-.017],[w*part-.002,h,.022],.005)
    b.cyl(m.steel,[a+s*Math.sign(at)*w*part*.36,y,z-.0285],.0026,.002,'z',8)
  }
}

export function repeater(b,m,p,s,z,y,lens=m.amber,w=.065,h=.029){
  const x=s*p.sideWidth(z,y)
  b.box(m.rubber,[x,y,z],[.032,h+.011,w+.011],.008)
  b.box(m.trim,[x+.014*s,y,z],[.011,h+.004,w+.009],.005)
  b.box(lens,[x+.019*s,y,z],[.016,h,w],.006)
  for(const t of [-1,1])b.cyl(m.steel,[x+.027*s,y,z+(w/2-.0075)*t],.0027,.002,'x',9)
}

// Chrome horn with a black rubber face, tapered to both ends.
function overrider(b,m,x,y,z,end){
  const rows=[[-.117,.021,.032],[-.112,.024,.052],[-.09,.029,.072],[-.045,.0335,.083],[.01,.035,.087],[.06,.033,.083],[.098,.029,.073],[.112,.026,.06],[.117,.022,.034]]
  const ring=[[-1,-.35],[-1,.62],[-.93,.8],[-.62,.94],[-.5,.955],[.5,.955],[.62,.94],[.93,.8],[1,.62],[1,-.35]]
  b.grid(m.chrome,ring,rows,([u,v],[h,w,d])=>[x+u*w,y+h,z+end*d*v])
  for(const [h,w,d] of [rows[0],rows.at(-1)])b.grid(m.chrome,[-1,-.5,0,.5,1],[-.35,.3,.94],(u,v)=>[x+u*w,y+h,z+end*d*v])
  const pad=[[-.52,.93],[-.5,1.02],[-.36,1.085],[0,1.1],[.36,1.085],[.5,1.02],[.52,.93]]
  const face=[[-.119,.022,.034],...rows.slice(1,-1),[.119,.023,.036]]
  b.grid(m.rubber,pad,face,([u,v],[h,w,d])=>[x+u*w,y+h,z+end*(d*v+.002)])
}

// Swept U-channel with folded returns, independent of the body mounts.
export function rail(b,m,p,end,y,z){
  const sport=p.sport,small=p.eleven
  const w=sport?end<0?.75:.771:small?end<0?.7:.676:.793
  const skin=p.pickup?m.slats:m.bumper
  const scale=p.pickup?1.95:small?1.02:1
  const edge=[[.052,-.026],[.047,.005],[.041,.035],[.034,.046],[.029,.048],[.016,.049],
    [-.024,.045],[-.033,.042],[-.041,.034],[-.044,.023],[-.045,.012],[-.043,-.034],[.052,-.026]]
  const last=sport&&end<0?-.245:-.218
  const arr=[[0,.001],[w*.43,.001],[w-.14,-.001],[w-.081,-.009],[w-.038,-.023],[w-.009,-.058],[w,-.107],[w,-.172],[w,last]]
  const curve=new T.CatmullRomCurve3([...arr.slice(1).reverse().map(([x,a])=>[-x,a]),...arr]
    .map(([x,a])=>new T.Vector3(x,y,z+end*a)))
  // Between the 1100's front over-riders the blade steps up.
  const step=x=>small&&end<0?.051*smooth((.388-Math.abs(x))/.02):0
  const pt=(t,h,r)=>{
    const x=curve.getPoint(t),n=curve.getTangent(t)
    return [x.x-end*n.z*r,y+h*scale+step(x.x),x.z+end*n.x*r]
  }
  b.grid(skin,90,edge,(t,[h,r])=>pt(t,h,r),(t,[h])=>[t,.5+h/.107])
  // Black strip on top of the blade, up against the body.
  if(sport&&end<0)b.grid(m.rubber,seq(60,.09,.91),[[.0585,-.034],[.0585,-.016],[.0565,.004],[.0515,.0105],[.046,.0105]],(t,[h,r])=>pt(t,h,r))
  if(!sport)b.line(p.pickup?m.steel:small?m.trim:m.rubber,seq(89).map(t=>pt(t,-.024,.045)),small?.0028:.0048,6,94)
  for(const s of [-1,1]){
    const x=s*(small?end<0?.377:.333:.43)
    b.box(m.steel,[x,y,z-end*.077],[.072,.061,.17],.004)
    if(!small&&!(sport&&end<0))b.box(m.rubber,[s*w,y,z-end*.212],[.081,.099*scale,.019],.009)
    if(sport&&end<0){
      // Square moulded caps wrap the whole corner, a little proud of the blade.
      const cap=[[.054,-.03],[.0555,.034],[.0535,.047],[.0475,.0545],[.036,.0575],[-.034,.0565],[-.0455,.0535],[-.051,.045],[-.052,.02],[-.049,-.034],[.054,-.03]]
      let from=0,to=.5
      for(let i=0;i<26;i++){const t=(from+to)/2;if(curve.getPoint(t).x<-.688)from=t;else to=t}
      const samples=seq(26,s<0?0:1-to,s<0?to:1)
      b.grid(m.rubber,samples,cap,(t,[h,r])=>pt(t,h,r))
      for(const t of [samples[0],samples.at(-1)])b.grid(m.rubber,cap,t===samples[0]?[0,1]:[1,0],([h,r],k)=>pt(t,h*k,.01+(r-.01)*k))
    }else if(sport){
      const samples=seq(19,s===-1?0:.835,s===-1?.165:1)
      b.grid(m.slats,samples,edge,(t,[h,r])=>pt(t,h*1.065,r*1.09))
    }else if(small){
      overrider(b,m,x,y+(end<0?.012:.022),z,end)
      b.cyl(m.trim,[s*(w-.115),y,z+end*.045],.0075,.013,'z',12)
    }else{
      b.box(m.rubber,[s*.553,y,z+end*.037],[.317,.081,.027],.01)
      b.box(m.grille,[s*.553,y,z+end*.05],[.3,.063,.01],.005)
      for(let j=0;j<3;j++)b.box(m.slats,[s*.553,y+(j-1)*.018,z+end*.056],[.278,.005,.006])
    }
  }
}

export function louvres(b,m,x,y,z,n,w,h,pitch){
  for(let i=0;i<n;i++){
    const a=y+i*pitch
    b.box(m.grille,[x,a,z],[w,h,.01],.004)
    b.box(m.slats,[x,a+h*.31,z-.004],[w-.003,h*.34,.006],0,[.18,0,0])
  }
}

// Bend the wraparound corners and the valance after the individual
// pieces have been made. Transform each normal by the inverse transpose
// of the local map so the reflections follow the stamped panel.
// The Papuc's nose is far rounder in plan than the square cars'.
// The 1410 keeps the 1300's bonnet, and with it the same swept plan.
const bend=(p,front)=>front?p.sweep||(p.sport?[.072,0,.078,.4]:[p.eleven?.082:.095,0,p.eleven?.017:.078,.36]):p.pickup?[.015,0,-.055,.36]:[.067,0,.081,.36]
function valanceAt(p,front,x,y){
  const [round,square,slope]=bend(p,front)
  const cut=(front?.418:.423)+(p.pickup?.094:0)
  const lower=y<cut?(p.pickup?.15:.31):0
  const [far,turn]=front&&p.sport?[noseSweep(x),noseSlope(x)]:[0,0]
  return {depth:round*x*x+square*x**4+far+slope*(.635-y)+lower*(cut-y),dx:2*round*x+4*square*x**3+turn,dy:slope+lower}
}
// How far the finished nose stands back from its flat drawing.
export const noseDepth=(p,x,y)=>valanceAt(p,true,x,y).depth
// Where a part has to be drawn to end up at this place on the finished nose.
export function beforeShaping(p,[x,y,z]){
  const front=z<0,s=front?-1:1,lim=front?p.nose:p.tail,reach=bend(p,front)[3],{depth}=valanceAt(p,front,x,y)
  let q=z
  for(let i=0;i<40;i++)q=.5*(q+z+s*depth*smooth(clamp(1+s*(q-lim)/reach)))
  return [x,y,q]
}
export function shapeEnds(mesh,p){
  const g=mesh.geometry
  if(!g)return
  const {position:a,normal:n}=g.attributes
  for(let i=0;i<a.count;i++){
    const x=a.getX(i),y=a.getY(i),z=a.getZ(i)
    const front=z<0,s=front?-1:1,lim=front?p.nose:p.tail
    const reach=bend(p,front)[3],t=clamp(1+s*(z-lim)/reach)
    if(!t)continue
    const u=smooth(t),{depth,dx,dy}=valanceAt(p,front,x,y)
    const v=-s*depth
    const dz=n.getZ(i)/(1+v*s*6*t*(1-t)/reach)
    n.setXYZ(i,n.getX(i)+s*dx*u*dz,n.getY(i)-s*dy*u*dz,dz)
    a.setZ(i,z+u*v)
  }
  g.normalizeNormals()
}

// Wheel centre and vent patterns differ from the early domed 1300 cap.
export function rims(b,m,lathe){
  const small=m.family==='eleven',truck=m.family==='pickup'
  const vents=small&&m.classic?10:small?8:truck?16:5
  const rim=m.rim
  lathe(rim,[[-.064,.176],[.058,.176],[.072,.174],[.075,.168],[.072,.161],[.059,.157],
    [.049,.149],[.049,.135],[.055,.128],[.069,.107],[.073,.093],[.073,.077],[.066,.058],[.071,.041],[.064,.002]],52)
  lathe(m.trim,[[.068,.176],[.074,.175],[.076,.171],[.073,.169]],48)
  for(let i=0;i<vents;i++){
    const t=(i+.5)*tau/vents
    const r=small?m.classic?.1405:.134:truck?.135:.127
    if(small&&m.classic){
      const a=Math.cos(t),c=Math.sin(t)
      b.blob(m.trim,[.054,r*a,r*c],[.01,.0125,.0245],[t,0,0],16)
      b.blob(m.grille,[.0595,r*a,r*c],[.007,.0092,.021],[t,0,0],16)
      continue
    }
    const a=Math.cos(t),c=Math.sin(t),dz=vents===5?.048:truck?.013:.027
    b.blob(m.trim,[.056,r*a,r*c],[.01,.021,dz+.004],[t,0,0],14)
    b.blob(m.grille,[.061,r*a,r*c],[.007,.016,dz],[t,0,0],14)
    if(!truck&&vents===5)b.blob(m.steel,[.062,(r-.006)*a,(r-.006)*c],[.006,.005,dz*.81],[t,0,0],8)
  }
  if(small&&m.classic){
    lathe(m.cap,[[.073,.107],[.083,.107],[.0905,.1025],[.0935,.094],[.0925,.0865],[.0895,.081],[.0905,.066],[.0925,.04],[.0935,.0225],[.1,.0195],[.1035,.012],[.1045,0]],44)
    return
  }
  const count=truck||m.family==='m461'?5:3
  for(let i=0;i<count;i++){
    const a=i*tau/count,y=.062*Math.cos(a),z=.062*Math.sin(a)
    b.cyl(m.steel,[.071,y,z],.017,.012,'x',14)
    b.cyl(m.trim,[.081,y,z],.011,.016,'x',6)
    b.cyl(m.grille,[.09,y,z],.0045,.002,'x',6)
  }
  b.cyl(m.steel,[.079,0,0],truck?.047:.039,.032,'x',24,.049)
  b.cyl(truck?m.rubber:rim,[.097,0,0],truck?.038:.026,.022,'x',24)
  b.cyl(m.trim,[.109,0,0],.011,.004,'x',6)
  b.cyl(m.rubber,[.079,.147,0],.004,.013,'x',8)
}
